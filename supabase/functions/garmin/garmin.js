// Garmin Connect Personal API (offiziell, nur lesend, eigener Schlüssel pro Person)
// Vorlage: https://github.com/garmin/connect-personal-api-python
const HOST = 'https://personal.connectapi.garmin.com';
const TOKEN = '/personalapitoken-service/personal-api/personal-api-key/token';

export class GarminError extends Error { constructor(code) { super(code); this.code = code; } }

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);
const round = (v, d = 0) => (v == null ? undefined : Math.round(v * 10 ** d) / 10 ** d);
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
/** "23:12" aus einer Ortszeit, die Garmin mal als Millisekunden, mal als Text schickt. */
const clock = (v) => { const n = typeof v === 'number' ? v : /^\d{11,}$/.test(v || '') ? Number(v) : NaN; return Number.isFinite(n) ? new Date(n).toISOString().slice(11, 16) : /[T ](\d{2}:\d{2})/.exec(v || '')?.[1]; };
const mins = (v) => round(num(v) === undefined ? undefined : v / 60);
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
        set(d, 'battery', num(x.bodyBattery?.maxValue)); set(d, 'batteryMin', num(x.bodyBattery?.minValue)); set(d, 'hrMin', num(x.heartRate?.minValue)); set(d, 'hrMax', num(x.heartRate?.maxValue)); set(d, 'kcal', round(num(x.calories?.burnedActive)));
        const m = num(x.intensityMinutes?.moderate), v = num(x.intensityMinutes?.vigorous);
        if (m !== undefined || v !== undefined) set(d, 'move', (m || 0) + (v || 0));
      } });
      jobs.push(async () => { for (const x of rows(await get('/sleep-service/sleep/dailySleepSummariesByDate', { startDate: a, endDate: b }))) {
        const y = x.dailySleepDTO || x, d = day(y.calendarDate), s = num(y.sleepTimeSeconds);
        if (s) set(d, 'sleep', round(s / 3600, 1));
        if (s) { set(d, 'deep', mins(y.deepSleepSeconds)); set(d, 'light', mins(y.lightSleepSeconds)); set(d, 'rem', mins(y.remSleepSeconds)); set(d, 'awake', mins(y.awakeSleepSeconds)); set(d, 'bed', clock(y.sleepStartTimestampLocal)); set(d, 'up', clock(y.sleepEndTimestampLocal)); set(d, 'sleepHr', round(num(y.avgHeartRate))); }
        const sc = y.sleepScores?.overall; set(d, 'sleepScore', num(typeof sc === 'object' ? sc?.value : sc));
      } });
      jobs.push(async () => { for (const x of rows(await get(`/hrv-service/hrv/daily/${a}/${b}`))) {
        const h = x.hrvSummary || x, d = day(h.calendarDate);
        set(d, 'hrv', num(h.lastNightAvg)); set(d, 'hrvWeek', num(h.weeklyAvg)); set(d, 'hrvLow', num(h.baseline?.balancedLow)); set(d, 'hrvHigh', num(h.baseline?.balancedUpper));
      } });
      jobs.push(async () => { for (const x of rows(await get(`/metrics-service/metrics/maxmet/daily/${a}/${b}`))) { const g = x.generic?.calendarDate ? x.generic : x.cycling || {}; set(day(g.calendarDate), 'vo2', round(num(g.vo2MaxPreciseValue) || num(g.vo2MaxValue) || undefined, 1)); } });
    }
    jobs.push(async () => { const f = await get(`/fitnessage-service/fitnessage/v2/${to}`), v = num(f?.fitnessAge); if (v) { set(to, 'fitAge', round(v)); set(to, 'age', num(f.chronologicalAge)); } });
    jobs.push(async () => { for (const x of rows(await get(`/weight-service/weight/range/${from}/${to}`, { includeAll: 'false' }))) {
      const w = x.latestWeight || x, g = num(w.weight); if (g) set(day(w.calendarDate) || day(x.summaryDate), 'weight', round(g / 1000, 1)); // Garmin rechnet in Gramm
    } });
    jobs.push(async () => { for (const x of rows(await get('/activitylist-service/activities/search/activities', { start: 0, limit: 100, startDate: from, endDate: to }))) {
      const d = day(x.startTimeLocal); if (!d || d < from || d > to || !x.activityId) continue;
      if (num(x.vO2MaxValue) && !at(d).vo2) set(d, 'vo2', round(num(x.vO2MaxValue), 1));
      (at(d).acts ||= []).push({ id: String(x.activityId), name: String(x.activityName || '').slice(0, 80), type: String(x.activityType?.typeKey || ''), km: round((num(x.distance) || 0) / 1000, 2), sec: round(num(x.duration) || 0), hr: num(x.averageHR), max: num(x.maxHR), load: round(num(x.activityTrainingLoad)) });
    } });
    let ok = 0, last = null;
    for (const j of jobs) { // nacheinander, um Garmins Limits zu schonen
      try { await j(); ok++; } catch (e) { last = e; if (e.code === 'garmin_key' || e.code === 'garmin_limit') throw e; }
    }
    if (!ok) throw last;
    return out;
  }
  /** Pulsverlauf eines Tages, auf 5-Minuten-Werte gemittelt: [[Zeitpunkt, Schläge], …] */
  async function heart(date) {
    const r = await get('/wellness-service/wellness/dailyHeartRate', { date }) || {}, col = (k, d) => r.heartRateValueDescriptors?.find((x) => x?.key === k)?.index ?? d, ti = col('timestamp', 0), hi = col('heartrate', 1), bins = new Map();
    for (const v of Array.isArray(r.heartRateValues) ? r.heartRateValues : []) { const t = Number(v?.[ti]), h = num(v?.[hi]); if (!t || !h) continue; const k = Math.floor(t / 3e5) * 3e5, b = bins.get(k) || [0, 0]; bins.set(k, [b[0] + h, b[1] + 1]); }
    return { rest: num(r.restingHeartRate), min: num(r.minHeartRate), max: num(r.maxHeartRate), points: [...bins].sort((a, b) => a[0] - b[0]).map(([t, [x, n]]) => [t, Math.round(x / n)]) };
  }
  return { login, days, heart, session: () => ({ token: bearer, exp }) };
}
/** Die Antworten sind mal eine Liste, mal ein Objekt mit einer Liste darin. */
function rows(r) {
  if (Array.isArray(r)) return r.filter((x) => x && typeof x === 'object');
  if (r && typeof r === 'object') for (const v of Object.values(r)) if (Array.isArray(v) && v.some((x) => x && typeof x === 'object')) return v.filter((x) => x && typeof x === 'object');
  return [];
}
