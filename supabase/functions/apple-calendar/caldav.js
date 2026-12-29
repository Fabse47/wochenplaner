// CalDAV für iCloud: Kalender finden, Termine lesen, anlegen, ändern, löschen.
// Läuft in Deno (Supabase Edge Function) und zum Testen auch in Node.
import ICAL from 'ical.js';
import { XMLParser } from 'fast-xml-parser';

const LIST = ['response', 'propstat', 'comp', 'privilege'];
const xml = new XMLParser({
  removeNSPrefix: true, ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false,
  isArray: (name) => LIST.includes(name),
});
const NS = 'xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:A="http://apple.com/ns/ical/"';
const text = (v) => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v)).trim();

export class CalError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

const icloudHost = (h) => h === 'icloud.com' || h.endsWith('.icloud.com');

export function calClient({ email, password, base = 'https://caldav.icloud.com/', allowHost = icloudHost }) {
  const bytes = new TextEncoder().encode(`${email}:${password}`);
  const auth = 'Basic ' + btoa(String.fromCharCode(...bytes));

  async function req(method, url, { body, headers = {} } = {}, hop = 0) {
    const u = new URL(url, base);
    // Das Passwort geht ausschließlich an Apple-Server.
    if (!allowHost(u.hostname)) throw new CalError('host_blocked');
    const res = await fetch(u, {
      method, body, redirect: 'manual',
      headers: { Authorization: auth, 'User-Agent': 'Wochenplaner/1.0', ...headers },
    });
    if ([301, 302, 307, 308].includes(res.status) && hop < 4) {
      const to = res.headers.get('location');
      await res.body?.cancel();
      return req(method, new URL(to, u), { body, headers }, hop + 1);
    }
    if (res.status === 401) { await res.body?.cancel(); throw new CalError('apple_login'); }
    return { status: res.status, url: u.href, headers: res.headers, text: await res.text() };
  }

  async function dav(method, url, depth, body) {
    const r = await req(method, url, {
      body: `<?xml version="1.0" encoding="utf-8"?>${body}`,
      headers: { Depth: String(depth), 'Content-Type': 'application/xml; charset=utf-8' },
    });
    if (r.status !== 207) throw new CalError('apple_error', `${method} ${r.status}`);
    const doc = xml.parse(r.text);
    return (doc.multistatus?.response ?? []).map((x) => ({
      href: new URL(text(x.href), r.url).href,
      prop: Object.assign({}, ...(x.propstat ?? []).filter((p) => /\b200\b/.test(text(p.status))).map((p) => p.prop || {})),
    }));
  }

  async function calendars() {
    const [root] = await dav('PROPFIND', base, 0, `<D:propfind ${NS}><D:prop><D:current-user-principal/></D:prop></D:propfind>`);
    const principal = text(root?.prop['current-user-principal']?.href);
    if (!principal) throw new CalError('apple_error', 'principal');
    const [p] = await dav('PROPFIND', new URL(principal, base).href, 0, `<D:propfind ${NS}><D:prop><C:calendar-home-set/></D:prop></D:propfind>`);
    const home = text(p?.prop['calendar-home-set']?.href);
    if (!home) throw new CalError('apple_error', 'home');
    const list = await dav('PROPFIND', new URL(home, p.href).href, 1,
      `<D:propfind ${NS}><D:prop><D:resourcetype/><D:displayname/><A:calendar-color/><C:supported-calendar-component-set/><D:current-user-privilege-set/></D:prop></D:propfind>`);
    return list.filter(({ prop }) => {
      if (!prop.resourcetype || typeof prop.resourcetype !== 'object' || !('calendar' in prop.resourcetype)) return false;
      const comps = prop['supported-calendar-component-set']?.comp;
      return !comps || comps.some((c) => c['@name'] === 'VEVENT');
    }).map(({ href, prop }) => {
      const priv = prop['current-user-privilege-set']?.privilege;
      return {
        url: href, name: text(prop.displayname) || 'Kalender', color: text(prop['calendar-color']).slice(0, 7),
        writable: !priv || priv.some((x) => 'write' in x || 'all' in x || 'write-content' in x),
      };
    });
  }

  async function events(calUrl, from, to) {
    const z = (iso) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const rows = await dav('REPORT', calUrl, 1,
      `<C:calendar-query ${NS}><D:prop><D:getetag/><C:calendar-data/></D:prop><C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter name="VEVENT"><C:time-range start="${z(from)}" end="${z(to)}"/></C:comp-filter></C:comp-filter></C:filter></C:calendar-query>`);
    const out = [];
    for (const { href, prop } of rows) {
      const ics = text(prop['calendar-data']);
      if (!ics) continue;
      try { out.push(...expand(ics, new Date(from), new Date(to)).map((e) => ({ ...e, href }))); }
      catch { /* ein kaputter Termin soll nicht den ganzen Kalender blockieren */ }
    }
    return out;
  }

  const inside = (calUrl, href) => {
    const u = new URL(href, calUrl).href;
    if (!u.startsWith(calUrl) || u.length <= calUrl.length || u.includes('..')) throw new CalError('bad_href');
    return u;
  };
  const fileFor = (calUrl, uid) => new URL(encodeURIComponent(uid) + '.ics', calUrl).href;

  async function get(calUrl, { href, uid }) {
    const u = href ? inside(calUrl, href) : fileFor(calUrl, uid);
    const r = await req('GET', u);
    if (r.status === 404 || r.status === 410) return null;
    if (r.status !== 200) throw new CalError('apple_error', `GET ${r.status}`);
    return { href: u, ics: r.text, etag: r.headers.get('etag') };
  }

  async function put(calUrl, { uid, href, fields }) {
    const old = await get(calUrl, { href, uid });
    const url = old?.href ?? fileFor(calUrl, uid);
    const headers = { 'Content-Type': 'text/calendar; charset=utf-8' };
    if (old?.etag) headers['If-Match'] = old.etag; else if (!old) headers['If-None-Match'] = '*';
    const r = await req('PUT', url, { body: buildIcs(uid, fields, old?.ics), headers });
    if (r.status === 412) throw new CalError('conflict');
    if (r.status === 403) throw new CalError('read_only');
    if (r.status < 200 || r.status > 299) throw new CalError('apple_error', `PUT ${r.status}`);
    return { href: url };
  }

  async function del(calUrl, { uid, href }) {
    const r = await req('DELETE', href ? inside(calUrl, href) : fileFor(calUrl, uid));
    if (r.status === 403) throw new CalError('read_only');
    if (![200, 202, 204, 404, 410].includes(r.status)) throw new CalError('apple_error', `DELETE ${r.status}`);
  }

  return { calendars, events, get, put, del };
}

const stamp = (t) => t.isDate ? t.toString().slice(0, 10)
  : t.zone && t.zone !== ICAL.Timezone.localTimezone ? t.toJSDate().toISOString()
  : t.toString().slice(0, 16); // ohne Zeitzone: gilt als Ortszeit

function row(ev, start, end, recurring) {
  return {
    uid: ev.uid, title: ev.summary || '(ohne Titel)', loc: ev.location || '', note: ev.description || '',
    allDay: start.isDate, start: stamp(start), end: stamp(end), recurring,
  };
}

/** Termine (auch Serien mit Ausnahmen) in einem Zeitraum auflösen. */
export function expand(ics, from, to) {
  const root = new ICAL.Component(ICAL.parse(ics));
  const all = root.getAllSubcomponents('vevent');
  const exceptions = all.filter((v) => v.hasProperty('recurrence-id'));
  const masters = all.filter((v) => !v.hasProperty('recurrence-id'));
  const hit = (s, e) => {
    const a = s.toJSDate(), b = e.toJSDate();
    return a < to && (b > from || (+a === +b && a >= from));
  };
  const out = [];
  for (const v of masters) {
    if (v.getFirstPropertyValue('status') === 'CANCELLED') continue;
    const ev = new ICAL.Event(v, { exceptions: exceptions.filter((x) => x.getFirstPropertyValue('uid') === v.getFirstPropertyValue('uid')) });
    if (!ev.isRecurring()) { if (hit(ev.startDate, ev.endDate)) out.push(row(ev, ev.startDate, ev.endDate, false)); continue; }
    const it = ev.iterator();
    for (let n = 0, t; n < 20000 && (t = it.next()); n++) {
      if (t.toJSDate() >= to) break;
      const o = ev.getOccurrenceDetails(t);
      if (o.item.component.getFirstPropertyValue('status') !== 'CANCELLED' && hit(o.startDate, o.endDate)) out.push(row(o.item, o.startDate, o.endDate, true));
    }
  }
  // Einzelne Ausnahmen ohne Serienkopf (z. B. Einladung zu nur einem Termin)
  if (!masters.length) for (const x of exceptions) {
    const ev = new ICAL.Event(x);
    if (hit(ev.startDate, ev.endDate)) out.push(row(ev, ev.startDate, ev.endDate, true));
  }
  return out;
}

const BERLIN = `BEGIN:VTIMEZONE
TZID:Europe/Berlin
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19810329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19961027T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`.replace(/\n/g, '\r\n');

const FREQ = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' };

/** Neuen Termin schreiben oder einen bestehenden ändern, ohne Erinnerungen und andere Felder zu verlieren. */
export function buildIcs(uid, f, oldIcs) {
  let root;
  if (oldIcs) root = new ICAL.Component(ICAL.parse(oldIcs));
  else {
    root = new ICAL.Component('vcalendar');
    root.updatePropertyWithValue('version', '2.0');
    root.updatePropertyWithValue('prodid', '-//Wochenplaner//DE');
    const v = new ICAL.Component('vevent');
    v.updatePropertyWithValue('uid', uid);
    root.addSubcomponent(v);
  }
  const v = root.getAllSubcomponents('vevent').find((x) => !x.hasProperty('recurrence-id'));
  if (!v || (oldIcs && v.getFirstPropertyValue('uid') !== uid && v.hasProperty('rrule'))) throw new CalError('series');
  if (oldIcs && !f.repeat && v.hasProperty('rrule') && !f.wasRepeat) throw new CalError('series');

  const berlin = f.tz === 'Europe/Berlin' && !f.allDay;
  if (berlin && !root.getAllSubcomponents('vtimezone').some((z) => z.getFirstPropertyValue('tzid') === 'Europe/Berlin')) {
    const wrap = new ICAL.Component(ICAL.parse(`BEGIN:VCALENDAR\r\n${BERLIN}\r\nEND:VCALENDAR`));
    root.addSubcomponent(wrap.getFirstSubcomponent('vtimezone'));
  }
  const set = (name, local, utc) => {
    v.removeAllProperties(name);
    const p = new ICAL.Property(name, v);
    if (f.allDay) { p.resetType('date'); p.setValue(ICAL.Time.fromDateString(local.slice(0, 10))); }
    else if (berlin) { p.setParameter('tzid', 'Europe/Berlin'); p.setValue(ICAL.Time.fromDateTimeString(`${local.slice(0, 16)}:00`)); }
    else p.setValue(ICAL.Time.fromJSDate(new Date(utc), true));
    v.addProperty(p);
  };
  v.removeAllProperties('duration');
  set('dtstart', f.start, f.startUtc);
  set('dtend', f.end, f.endUtc);
  const str = (name, val) => val ? v.updatePropertyWithValue(name, String(val).slice(0, 8000)) : v.removeAllProperties(name);
  str('summary', f.title); str('location', f.loc); str('description', f.note);
  v.removeAllProperties('rrule');
  if (FREQ[f.repeat]) {
    const rule = { freq: FREQ[f.repeat] };
    if (f.until) rule.until = f.allDay ? ICAL.Time.fromDateString(f.until) : ICAL.Time.fromJSDate(new Date(f.untilUtc), true);
    v.updatePropertyWithValue('rrule', new ICAL.Recur(rule));
  }
  const now = ICAL.Time.fromJSDate(new Date(), true);
  v.updatePropertyWithValue('dtstamp', now);
  v.updatePropertyWithValue('last-modified', now);
  v.updatePropertyWithValue('sequence', (Number(v.getFirstPropertyValue('sequence')) || 0) + (oldIcs ? 1 : 0));
  return root.toString() + '\r\n';
}
