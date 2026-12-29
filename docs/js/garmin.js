// Garmin-Werte über die Edge Function "garmin". Der Schlüssel selbst bleibt auf dem Server.
import * as S from './store.js';
import { sb, state as acc, sync } from './sync.js';
import { today } from './util.js';
const ERR = {
  garmin_key: 'Garmin nimmt den Schlüssel nicht an. Vielleicht ist er abgelaufen, dann bitte einen neuen erstellen.', garmin_limit: 'Garmin bremst gerade. Bitte in einer Stunde noch einmal.',
  garmin_error: 'Garmin hat gerade nicht richtig geantwortet.', no_key: 'Auf dem Server fehlt der Schlüssel CALENDAR_KEY. Bitte einrichten.mjs noch einmal starten.', offline: 'Die Garmin-Funktion ist nicht erreichbar.', not_signed_in: 'Bitte erst anmelden.',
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
export async function disconnect() { await call('disconnect'); await refresh(); S.changed(); }
/** Neue Werte holen, höchstens alle 30 Minuten von selbst. */
export async function pull(force) {
  const st = status(); if (!st?.connected || busy) return;
  if (!force && st.last && Date.now() - Date.parse(st.last) < 30 * 60e3) return;
  busy = true; S.changed();
  try { await call('sync', { today: today() }); error = null; await refresh(); await sync(); } catch (e) { error = e; }
  busy = false; S.changed();
}
export const dayOf = (d) => S.get(`garmin:${S.myId()}:${d}`)?.data || {};
export const allDays = () => S.all('garmin').filter((i) => i.by === S.myId()).map((i) => i.data);
