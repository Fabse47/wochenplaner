// Garmin-Werte über die Edge Function "garmin". Der Schlüssel selbst bleibt auf dem Server.
import * as S from './store.js';
import { sb, state as acc, sync } from './sync.js';
import { today, add } from './util.js';
const ERR = {
  garmin_key: 'Garmin nimmt den Schlüssel nicht an. Vielleicht ist er abgelaufen, dann bitte einen neuen erstellen.', garmin_limit: 'Garmin bremst gerade. Bitte in einer Stunde noch einmal.',
  garmin_error: 'Garmin hat gerade nicht richtig geantwortet.', garmin_off: 'Garmin ist nicht verbunden.', no_key: 'Auf dem Server fehlt der Schlüssel CALENDAR_KEY. Bitte einrichten.mjs noch einmal starten.', offline: 'Die Garmin-Funktion ist nicht erreichbar.', not_signed_in: 'Bitte erst anmelden.',
};
export let error = null, busy = false;
async function call(action, body = {}) {
  if (!sb || !acc.user) throw Object.assign(new Error(ERR.not_signed_in), { code: 'not_signed_in' });
  const { data, error: e } = await sb.functions.invoke('garmin', { body: { action, ...body } });
  const code = e ? 'offline' : data?.error;
  if (code) throw Object.assign(new Error(ERR[code] || 'Das hat nicht geklappt.'), { code });
  return data;
}
export const status = () => S.kv.garmin || null;
export async function refresh() { try { S.kv.garmin = await call('status'); S.save('garmin'); } catch { /* offline: letzter Stand gilt */ } }
export async function connect(key) { await call('connect', { key }); await refresh(); pull(true); }
export async function disconnect() { await call('disconnect'); S.kv.garminHeart = null; S.kv.garminYear = false; S.save('garminHeart', 'garminYear'); await refresh(); S.changed(); }
/** Neue Werte holen, höchstens alle 30 Minuten von selbst. */
let tried = false;
export async function pull(force) {
  const st = status(); if (!st?.connected || busy) return;
  // Ältere Tage haben noch keine Schlafphasen und keinen Normalbereich: einmal drei Monate nachladen
  const full = !tried && (!allDays().length || allDays().some((d) => d.date > add(today(), -80) && !(d.v >= 2))); if (full) tried = true;
  if (!force && !full && st.last && Date.now() - Date.parse(st.last) < 30 * 60e3) return;
  busy = true; S.changed();
  try { await call('sync', { today: today(), full }); error = null; await refresh(); await sync(); } catch (e) { error = e; }
  busy = false; S.changed(); if (!error) older();
}
/** Nach und nach ein ganzes Jahr nachladen, damit Wochen- und Monatswerte etwas zeigen. Ein Block von 84 Tagen je Runde. */
let digging = false;
async function older() {
  if (digging || S.kv.garminYear || !status()?.connected) return; digging = true;
  try {
    for (let k = 0; k < 4; k++) {
      const first = allDays().map((d) => d.date).sort()[0]; if (!first) break;
      if (first <= add(today(), -364)) { S.kv.garminYear = true; break; }
      const r = await call('sync', { today: today(), until: add(first, -1) }); if (!r.found) { S.kv.garminYear = true; break; }
      await sync(); await new Promise((ok) => setTimeout(ok, 1500));
    }
    S.save('garminYear');
  } catch { /* beim nächsten Öffnen weiter */ }
  digging = false; S.changed();
}
export const dayOf = (d) => S.get(`garmin:${S.myId()}:${d}`)?.data || {};
export const allDays = () => S.all('garmin').filter((i) => i.by === S.myId()).map((i) => i.data);

/** Pulsverlauf eines Tages. Er wird bei Bedarf geholt und für zwei Wochen auf diesem Gerät gemerkt. */
const loading = new Set();
export const heartOf = (d) => S.kv.garminHeart?.[d] || null;
export async function heart(d) {
  const c = heartOf(d); if (!status()?.connected || loading.has(d) || (c && (d !== today() && c.day > d || Date.now() - c.at < 15 * 60e3))) return;
  loading.add(d); let r;
  try { r = await call('heart', { date: d }); } catch (e) { r = c?.points.length ? c : { points: [], error: e.message }; }
  S.kv.garminHeart = Object.fromEntries(Object.entries({ ...S.kv.garminHeart, [d]: { ...r, at: Date.now(), day: r.error ? '' : today() } }).sort((a, b) => b[1].at - a[1].at).slice(0, 14));
  S.save('garminHeart'); loading.delete(d); S.changed();
}
