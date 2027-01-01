// Google-Kalender über die Edge Function "google". Nur lesen, und nur die eigene Person sieht die Termine.
import * as S from './store.js';
import { sb, state as acc } from './sync.js';
import { add, addMonth, today, isoTime } from './util.js';
const ERR = {
  google_link: 'Das ist nicht die richtige Adresse. Sie beginnt mit https://calendar.google.com/calendar/ical/ und endet auf basic.ics.', google_gone: 'Google gibt den Kalender unter dieser Adresse nicht heraus. Vielleicht wurde sie zurückgesetzt, dann bitte neu kopieren.',
  google_error: 'Google hat gerade nicht richtig geantwortet.', google_big: 'Dieser Kalender ist zu groß.', google_many: 'Mehr als fünf Google-Kalender gehen nicht.', no_key: 'Auf dem Server fehlt der Schlüssel CALENDAR_KEY.', offline: 'Die Kalender-Funktion ist nicht erreichbar.', not_signed_in: 'Bitte erst anmelden.',
};
async function call(action, body = {}) {
  if (!sb || !acc.user) throw Object.assign(new Error(ERR.not_signed_in), { code: 'not_signed_in' });
  const { data, error: e } = await sb.functions.invoke('google', { body: { action, ...body } });
  const code = e ? 'offline' : data?.error; if (code) throw Object.assign(new Error(ERR[code] || 'Das hat nicht geklappt.'), { code });
  return data;
}
export const feeds = () => S.kv.google || [];
export let error = null;
let busy = false;
export async function refresh() { try { S.kv.google = (await call('status')).feeds; S.save('google'); ensure(); } catch { /* offline: letzter Stand gilt */ } }
export async function connect(url, name) { const r = await call('add', { url, name }); await refresh(); await ensure(null, true); return r; }
export async function disconnect(id) { await call('remove', { id }); await refresh(); if (!feeds().length) { S.kv.googleEvents = null; S.save('googleEvents'); } else await ensure(null, true); S.changed(); }

const local = (s) => (s.length > 16 ? isoTime(new Date(s)) : s);
/** Holt ein gutes Jahr auf einmal, höchstens alle 10 Minuten. ym: Monat, der gerade zu sehen ist. */
export async function ensure(ym, force) {
  if (!feeds().length || busy) return;
  const c = S.kv.googleEvents, has = !ym || (c && ym >= c.from && ym <= c.to); if (!force && c && has && Date.now() - c.at < 10 * 60e3) return;
  busy = true; const mid = has ? today().slice(0, 7) : ym, from = addMonth(mid, -2), to = addMonth(mid, 10);
  try {
    const r = await call('events', { from: new Date(`${from}-01T00:00`).toISOString(), to: new Date(`${addMonth(to, 1)}-01T00:00`).toISOString() });
    S.kv.googleEvents = { at: Date.now(), from, to, list: r.events.map((e) => ({ ...e, scope: 'private', google: true, recurring: true, start: local(e.start), end: e.allDay ? (e.end > e.start ? add(e.end, -1) : e.start) : local(e.end) })) };
    S.save('googleEvents'); error = r.failed.length ? Object.assign(new Error(`${r.failed.join(', ')}: ${ERR.google_gone}`), { code: 'google_gone' }) : null;
  } catch (e) { error = e; if (c) c.at = Date.now() - 9 * 60e3; else S.kv.googleEvents = { at: Date.now() - 9 * 60e3, from: mid, to: mid, list: [] }; }
  busy = false; S.changed();
}
export const known = () => (feeds().length && S.kv.googleEvents?.list) || [];
