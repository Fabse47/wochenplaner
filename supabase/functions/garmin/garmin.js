// Garmin Connect Personal API (offiziell, nur lesend, eigener Schlüssel pro Person)
// Vorlage: https://github.com/garmin/connect-personal-api-python
const HOST = 'https://personal.connectapi.garmin.com';
const TOKEN = '/personalapitoken-service/personal-api/personal-api-key/token';

export class GarminError extends Error { constructor(code) { super(code); this.code = code; } }

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);
const round = (v, d = 0) => (v == null ? undefined : Math.round(v * 10 ** d) / 10 ** d);
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const plus = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export function garminClient({ key, token = '', tokenExp = 0, base = HOST }) {
  let bearer = token, exp = tokenExp;

  /** Schlüssel gegen ein Zugriffstoken tauschen (gilt 24 Stunden, kommt als reiner Text). */
  async function login(force) {
    if (!force && bearer && exp - Date.now() > 36e5) return;
    const r = await fetch(base + TOKEN, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${key}` } });
    const text = (await r.text()).trim();
    if (r.status === 429) throw new GarminError('garmin_limit');
    if (r.status >= 500) throw new GarminError('garmin_error');
    if (!r.ok || !text.startsWith('eyJ')) throw new GarminError('garmin_key');
    bearer = text;
    try { exp = JSON.parse(atob(text.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { exp = Date.now() + 23 * 36e5; }
  }
  async function get(path, params, again = true) {
    await login();
    const q = params ? `?${new URLSearchParams(params)}` : '';
    const r = await fetch(base + path + q, { headers: { Accept: 'application/json', Authorization: `Bearer ${bearer}` } });
    if (r.status === 401 && again) { await r.body?.cancel(); await login(true); return get(path, params, false); }
    const text = await r.text();
    if (r.status === 429) throw new GarminError('garmin_limit');
    if (r.status === 401) throw new GarminError('garmin_key');
    if (!r.ok) throw new GarminError('garmin_error');
    return text ? JSON.parse(text) : null;
  }

  /** Alle Werte im Zeitraum, nach Tagen sortiert. Fehlt ein Bereich (Uhr kann es nicht), kommen die anderen trotzdem. */
  async function days(from, to) {
    const out = {}, at = (d) => (out[d] ||= {}), set = (d, k, v) => { if (d && v !== undefined && d >= from && d <= to) at(d)[k] = v; };
    const jobs = [];
    for (let a = from; a <= to; a = plus(a, 28)) {
      const b = plus(a, 27) < to ? plus(a, 27) : to;
      jobs.push(async () => { for (const x of rows(await get('/usersummary-service/v2/dailysummaries', { startDate: a, endDate: b }))) {
        const d = day(x.calendarDate);
        set(d, 'steps', num(x.movement?.steps)); set(d, 'rhr', num(x.heartRate?.restingValue)); set(d, 'stress', num(x.stress?.avgLevel));
        set(d, 'battery', num(x.bodyBattery?.maxValue)); set(d, 'kcal', round(num(x.calories?.burnedActive)));
        const m = num(x.intensityMinutes?.moderate), v = num(x.intensityMinutes?.vigorous);
        if (m !== undefined || v !== undefined) set(d, 'move', (m || 0) + (v || 0));
      } });
      jobs.push(async () => { for (const x of rows(await get('/sleep-service/sleep/dailySleepSummariesByDate', { startDate: a, endDate: b }))) {
        const y = x.dailySleepDTO || x, d = day(y.calendarDate), s = num(y.sleepTimeSeconds);
        if (s) set(d, 'sleep', round(s / 3600, 1));
        const sc = y.sleepScores?.overall; set(d, 'sleepScore', num(typeof sc === 'object' ? sc?.value : sc));
      } });
    }
    jobs.push(async () => { for (const x of rows(await get(`/hrv-service/hrv/daily/${from}/${to}`))) set(day(x.calendarDate), 'hrv', num(x.lastNightAvg ?? x.hrvSummary?.lastNightAvg)); });
    jobs.push(async () => { for (const x of rows(await get(`/weight-service/weight/range/${from}/${to}`, { includeAll: 'false' }))) {
      const w = x.latestWeight || x, g = num(w.weight); if (g) set(day(w.calendarDate) || day(x.summaryDate), 'weight', round(g / 1000, 1)); // Garmin rechnet in Gramm
    } });
    jobs.push(async () => { for (const x of rows(await get('/activitylist-service/activities/search/activities', { start: 0, limit: 100, startDate: from, endDate: to }))) {
      const d = day(x.startTimeLocal); if (!d || d < from || d > to || !x.activityId) continue;
      (at(d).acts ||= []).push({ id: String(x.activityId), name: String(x.activityName || '').slice(0, 80), type: String(x.activityType?.typeKey || ''), km: round((num(x.distance) || 0) / 1000, 2), sec: round(num(x.duration) || 0), hr: num(x.averageHR) });
    } });
    let ok = 0, last = null;
    for (const j of jobs) { // nacheinander, um Garmins Limits zu schonen
      try { await j(); ok++; } catch (e) { last = e; if (e.code === 'garmin_key' || e.code === 'garmin_limit') throw e; }
    }
    if (!ok) throw last;
    return out;
  }
  return { login, days, session: () => ({ token: bearer, exp }) };
}
/** Die Antworten sind mal eine Liste, mal ein Objekt mit einer Liste darin. */
function rows(r) {
  if (Array.isArray(r)) return r.filter((x) => x && typeof x === 'object');
  if (r && typeof r === 'object') for (const v of Object.values(r)) if (Array.isArray(v) && v.some((x) => x && typeof x === 'object')) return v.filter((x) => x && typeof x === 'object');
  return [];
}
