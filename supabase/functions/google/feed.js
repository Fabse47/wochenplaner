// Liest einen Google-Kalender aus seiner iCal-Adresse. Läuft in Deno und zum Testen in Node.
import ICAL from 'ical.js';

/** Nur echte Google-Adressen, sonst könnte man den Server beliebige Seiten abrufen lassen. */
export function feedUrl(s) {
  let u; try { u = new URL(String(s ?? '').trim().replace(/^webcal:/i, 'https:')); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.port || !['calendar.google.com', 'www.google.com'].includes(u.hostname)) return null;
  return /^\/calendar\/ical\/[^/]+\/(private-[\w-]+|public)\/(basic|full)\.ics$/i.test(u.pathname) ? u.origin + u.pathname : null;
}
export const feedName = (ics) => (/^X-WR-CALNAME:(.*)$/m.exec(ics.replace(/\r?\n[ \t]/g, ''))?.[1] ?? '').replace(/\\([,;\\])/g, '$1').trim();

const ymd = (d, n = 0) => new Date(+d + n * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
const stamp = (t) => t.isDate ? t.toString().slice(0, 10) : t.zone && t.zone !== ICAL.Timezone.localTimezone ? t.toJSDate().toISOString() : t.toString().slice(0, 16);
const row = (ev, s, e) => ({ uid: ev.uid, title: ev.summary || '(ohne Titel)', loc: (ev.location || '').slice(0, 300), note: (ev.description || '').slice(0, 1000), allDay: s.isDate, start: stamp(s), end: stamp(e) });

/** Wirft weg, was sicher nicht in den Zeitraum fällt. Das Einlesen ist teuer, alte Kalender haben tausende Termine. */
function pick(ics, from, to) {
  const lo = ymd(from, -62), hi = ymd(to, 2), blocks = ics.match(/BEGIN:VEVENT\r?\n[\s\S]*?\r?\nEND:VEVENT/g) ?? [], keep = [], moved = [], series = new Set(), heads = new Set();
  for (const b of blocks) {
    const uid = /^UID:(.*)/m.exec(b)?.[1], start = /^DTSTART[^:\n]*:(\d{8})/m.exec(b)?.[1] ?? '0';
    if (/^RECURRENCE-ID/m.test(b)) { moved.push([uid, start, b]); continue; }
    heads.add(uid);
    if (/^(RRULE|RDATE)/m.test(b)) { const until = /^RRULE:.*UNTIL=(\d{8})/m.exec(b.replace(/\r?\n[ \t]/g, ''))?.[1]; if (start <= hi && (!until || until >= lo)) { keep.push(b); series.add(uid); } }
    else if (start <= hi && ((/^DTEND[^:\n]*:(\d{8})/m.exec(b)?.[1] ?? start) >= lo || start >= lo)) keep.push(b);
  }
  for (const [uid, start, b] of moved) if (series.has(uid) || (!heads.has(uid) && start >= lo && start <= hi)) keep.push(b);
  return keep;
}
function expand(zones, blocks, from, to) {
  const root = new ICAL.Component(ICAL.parse(['BEGIN:VCALENDAR', 'VERSION:2.0', ...zones, ...blocks, 'END:VCALENDAR'].join('\r\n')));
  const all = root.getAllSubcomponents('vevent'), out = [], lo = new Date(+from - 62 * 864e5).toISOString().slice(0, 10), moved = new Map();
  const gone = (v) => v.getFirstPropertyValue('status') === 'CANCELLED', hit = (s, e) => { const a = s.toJSDate(), b = e.toJSDate(); return a < to && (b > from || (+a === +b && a >= from)); };
  for (const v of all) if (v.hasProperty('recurrence-id')) { const u = v.getFirstPropertyValue('uid'); moved.set(u, [...(moved.get(u) ?? []), v]); }
  for (const v of all) {
    if (v.hasProperty('recurrence-id') || gone(v)) continue;
    const uid = v.getFirstPropertyValue('uid'), ev = new ICAL.Event(v, { exceptions: moved.get(uid) ?? [] }); moved.delete(uid);
    if (!ev.isRecurring()) { if (hit(ev.startDate, ev.endDate)) out.push(row(ev, ev.startDate, ev.endDate)); continue; }
    const it = ev.iterator();
    for (let n = 0, t; n < 20000 && (t = it.next()); n++) {
      const k = t.toString(); if (k.slice(0, 10) < lo && !ev.exceptions[k]) continue;
      if (t.toJSDate() >= to) break;
      const o = ev.getOccurrenceDetails(t); if (!gone(o.item.component) && hit(o.startDate, o.endDate)) out.push(row(o.item, o.startDate, o.endDate));
    }
  }
  // Einladung zu nur einem Termin einer fremden Serie
  for (const v of [...moved.values()].flat()) { const ev = new ICAL.Event(v); if (!gone(v) && hit(ev.startDate, ev.endDate)) out.push(row(ev, ev.startDate, ev.endDate)); }
  return out;
}
export function feedEvents(ics, from, to) {
  const zones = ics.match(/BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE/g) ?? [], blocks = pick(ics, from, to); if (!blocks.length) return [];
  try { return expand(zones, blocks, from, to); } catch { /* ein kaputter Termin soll nicht den ganzen Kalender blockieren */ }
  const by = new Map(); for (const b of blocks) { const u = /^UID:(.*)/m.exec(b)?.[1]; by.set(u, [...(by.get(u) ?? []), b]); }
  return [...by.values()].flatMap((l) => { try { return expand(zones, l, from, to); } catch { return []; } });
}
