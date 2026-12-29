// Apple-Kalender über die Edge Function "apple-calendar"
import * as S from './store.js';
import { sb, state as acc } from './sync.js';
import { add, isoTime, addMonth, today } from './util.js';
export const ERR = {
  apple_login: 'Apple hat die Anmeldung abgelehnt. Bitte das app-spezifische Passwort nehmen, nicht das normale.',
  no_key: 'Auf dem Server fehlt der Schlüssel CALENDAR_KEY. Bitte einrichten.mjs noch einmal starten.', not_connected: 'Noch kein Apple-Kalender verbunden.',
  read_only: 'Dieser Apple-Kalender ist schreibgeschützt.', series: 'Serientermine bitte im Apple-Kalender ändern.',
  conflict: 'Der Termin wurde gerade in Apple geändert. Bitte noch einmal versuchen.', offline: 'Die Kalender-Funktion ist nicht erreichbar.',
  same_calendar: 'Bitte zwei verschiedene Kalender wählen.', apple_error: 'Apple hat gerade nicht richtig geantwortet.', server: 'Fehler auf dem Server.',
};
export class AppleError extends Error { constructor(c) { super(ERR[c] || 'Das hat nicht geklappt.'); this.code = c; } }
export async function call(action, body = {}) {
  if (!sb || !acc.user) throw new AppleError('not_connected');
  const { data, error } = await sb.functions.invoke('apple-calendar', { body: { action, ...body } });
  if (error) throw new AppleError('offline');
  if (data?.error) throw new AppleError(data.error);
  return data;
}
const months = () => (S.kv.appleMonths ||= {});
export const status = () => S.kv.apple || null;
export const linked = (scope) => !!S.kv.apple?.[scope];
export let error = null;
const loading = new Set();

export async function refreshStatus() {
  try { S.kv.apple = await call('status'); error = null; } catch (e) { if (e.code !== 'offline') S.kv.apple = null; }
  S.save('apple');
}
export function reset() { S.kv.appleMonths = {}; S.save('appleMonths'); }

const local = (s) => (s.length > 16 ? isoTime(new Date(s)) : s);
export async function ensure(ym, force) {
  if (!linked('private') && !linked('shared')) return;
  const m = months()[ym];
  if (loading.has(ym) || (!force && m && Date.now() - m.at < 5 * 60e3)) return;
  loading.add(ym);
  const t0 = Date.now();
  try {
    const first = new Date(+ym.slice(0, 4), +ym.slice(5) - 1, 1), last = new Date(first.getFullYear(), first.getMonth() + 1, 1);
    const { events } = await call('events', { from: first.toISOString(), to: last.toISOString() });
    const list = [];
    for (const scope of Object.keys(events)) for (const e of events[scope]) {
      list.push({ ...e, scope, start: local(e.start), end: e.allDay ? (e.end > e.start ? add(e.end, -1) : e.start) : local(e.end) });
    }
    months()[ym] = { at: t0, list, scopes: Object.keys(events) };
    // Alte Monate nicht ewig aufheben
    for (const k of Object.keys(months())) if (k < addMonth(today().slice(0, 7), -4)) delete months()[k];
    S.save('appleMonths'); error = null;
    await reconcile(ym, t0);
  } catch (e) { error = e; months()[ym] = { ...(m || { list: [], scopes: [] }), at: t0 - 4 * 60e3 }; }
  loading.delete(ym); S.changed();
}
export const known = () => { const seen = new Map(); for (const m of Object.values(months())) for (const e of m.list) seen.set(`${e.uid}|${e.start}`, e); return [...seen.values()]; };
const hrefOf = (id, scope) => known().find((e) => e.uid === id && e.scope === scope)?.href;

/** Änderungen, die in Apple gemacht wurden, in unsere Termine übernehmen. */
async function reconcile(ym, t0) {
  const m = months()[ym];
  for (const i of S.all('event')) {
    const a = i.data.apple;
    if (a?.state !== 'ok' || a.at > t0 || !m.scopes.includes(i.scope)) continue;
    const e = m.list.find((x) => x.uid === i.id && x.scope === i.scope);
    if (e) {
      if (i.data.repeat || e.recurring) continue;
      const n = { title: e.title, start: e.start, end: e.end, allDay: e.allDay, loc: e.loc, note: e.note };
      if (Object.keys(n).some((k) => (n[k] || '') !== (i.data[k] || ''))) S.patch(i.id, n);
    } else if (a.by === S.myId() && i.data.start.startsWith(ym) && a.href.startsWith(S.kv.apple?.[i.scope] || '\0')) {
      const { exists } = await call('exists', { scope: i.scope, uid: i.id, href: a.href });
      if (!exists) S.remove(i.id);
    }
  }
}

export async function pushEvent(id, wasRepeat) {
  const i = S.get(id);
  if (!i || !linked(i.scope)) return;
  const d = i.data, tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const fields = {
    title: d.title, loc: d.loc, note: d.note, allDay: d.allDay, repeat: d.repeat, until: d.until, wasRepeat, tz, start: d.start,
    end: d.allDay ? add(d.end || d.start, 1) : d.end,
    ...(d.allDay ? {} : { startUtc: new Date(d.start).toISOString(), endUtc: new Date(d.end).toISOString(), untilUtc: d.until && new Date(`${d.until}T23:59:59`).toISOString() }),
  };
  try {
    const { href } = await call('put', { scope: i.scope, uid: id, href: hrefOf(id, i.scope), fields });
    S.patch(id, { apple: { state: 'ok', href, by: S.myId(), at: Date.now() } });
    ensureAround(d.start);
  } catch (e) {
    S.patch(id, { apple: { state: 'pending', by: S.myId(), href: d.apple?.href || '' } });
    throw e;
  }
}
export async function dropEvent(id, scope, href) {
  if (!linked(scope)) return;
  const job = { id, scope, href: hrefOf(id, scope) || href };
  for (const m of Object.values(months())) m.list = m.list.filter((e) => !(e.uid === id && e.scope === scope));
  S.save('appleMonths');
  try { await call('delete', { scope, uid: id, href: job.href }); } catch (e) { if (e.code === 'offline') { S.kv.applePending.push(job); S.save('applePending'); } throw e; }
}
const ensureAround = (d) => ensure(d.slice(0, 7), true);

/** Einen Termin ändern, der nur in Apple existiert */
export async function editNative(ev, d) {
  await call('put', { scope: ev.scope, uid: ev.uid, href: ev.href, fields: {
    ...d, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, end: d.allDay ? add(d.end || d.start, 1) : d.end,
    ...(d.allDay ? {} : { startUtc: new Date(d.start).toISOString(), endUtc: new Date(d.end).toISOString() }) } });
  await Promise.all([ensureAround(ev.start), ensureAround(d.start)]);
}
let retrying = false;
export async function retry() {
  if (retrying || !status()) return;
  retrying = true;
  const jobs = S.kv.applePending.splice(0); S.save('applePending');
  for (const j of jobs) await dropEvent(j.id, j.scope, j.href).catch(() => {});
  for (const i of S.all('event')) if (i.data.apple?.state === 'pending' && i.data.apple.by === S.myId()) await pushEvent(i.id).catch(() => {});
  retrying = false;
}
