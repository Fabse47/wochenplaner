// Prüft die Garmin-Brücke gegen nachgebaute Antworten.
import assert from 'node:assert/strict';
import http from 'node:http';
import { garminClient } from '../supabase/functions/garmin/garmin.js';
const jwt = 'eyJhbGciOiJub25lIn0.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 86400 })).toString('base64url') + '.x';
let logins = 0, expire = false, broken = false; const seen = [];
const R = {
  '/usersummary-service/v2/dailysummaries': [{ calendarDate: '2026-12-28', movement: { steps: 9120 }, heartRate: { restingValue: 52, minValue: 46, maxValue: 171 }, stress: { avgLevel: -1 }, bodyBattery: { maxValue: 88, minValue: 21 }, calories: { burnedActive: 512.4 }, intensityMinutes: { moderate: 20, vigorous: 15 } }],
  '/sleep-service/sleep/dailySleepSummariesByDate': [{ calendarDate: '2026-12-28', sleepTimeSeconds: 27000, deepSleepSeconds: 5400, lightSleepSeconds: 15000, remSleepSeconds: 6600, awakeSleepSeconds: 900, sleepStartTimestampLocal: Date.UTC(2026, 11, 27, 23, 12), sleepEndTimestampLocal: '2026-12-28T06:57:00.0', avgHeartRate: 53.4, sleepScores: { overall: { value: 81 } } }],
  '/weight-service/weight/range/2026-12-01/2026-12-29': { dailyWeightSummaries: [{ summaryDate: '2026-12-27', latestWeight: { calendarDate: '2026-12-27', weight: 74250 } }] },
  '/activitylist-service/activities/search/activities': [{ activityId: 7, activityName: 'Lauf am Kanal', startTimeLocal: '2026-12-28 07:10:00', activityType: { typeKey: 'running' }, distance: 10042.3, duration: 3011.7, averageHR: 151, maxHR: 178, activityTrainingLoad: 142.6 }],
  '/hrv-service/hrv/daily/2026-12-01/2026-12-28': { hrvSummaries: [{ calendarDate: '2026-12-28', lastNightAvg: 61, weeklyAvg: 58, baseline: { balancedLow: 51, balancedUpper: 69 } }] },
  '/metrics-service/metrics/maxmet/daily/2026-12-01/2026-12-28': [{ generic: { calendarDate: '2026-12-28', vo2MaxPreciseValue: 51.27, vo2MaxValue: 51 } }, { cycling: {} }],
  '/fitnessage-service/fitnessage/v2/2026-12-29': { fitnessAge: 20.4, chronologicalAge: 23 },
  '/wellness-service/wellness/dailyHeartRate': { restingHeartRate: 52, minHeartRate: 45, maxHeartRate: 175, heartRateValueDescriptors: [{ index: 0, key: 'timestamp' }, { index: 1, key: 'heartrate' }], heartRateValues: [[3e5, 60], [42e4, 63], [6e5, null], [9e5, 80]] },
};
const s = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.endsWith('/token')) { logins++; if (q.method !== 'POST' || q.headers.authorization !== 'ApiKey richtig-1234') { r.writeHead(401); return r.end('no'); } r.writeHead(200, { 'content-type': 'text/plain' }); return r.end(jwt); }
  if (q.headers.authorization !== 'Bearer ' + jwt || expire) { expire = false; r.writeHead(401); return r.end(); }
  seen.push(u.pathname); if (broken && /^\/(hrv|metrics|fitnessage)/.test(u.pathname)) { r.writeHead(400); return r.end(); } // Uhr ohne HRV
  r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(R[u.pathname] ?? []));
}).listen(0);
const base = `http://127.0.0.1:${s.address().port}`;
await assert.rejects(garminClient({ key: 'falsch-1234', base }).login(), { code: 'garmin_key' });
const c = garminClient({ key: 'richtig-1234', base }); expire = true;
const d = await c.days('2026-12-01', '2026-12-29');
assert.deepEqual(d['2026-12-28'], { steps: 9120, rhr: 52, battery: 88, batteryMin: 21, hrMin: 46, hrMax: 171, kcal: 512, move: 35, sleep: 7.5, deep: 90, light: 250, rem: 110, awake: 15, bed: '23:12', up: '06:57', sleepHr: 53, sleepScore: 81, hrv: 61, hrvWeek: 58, hrvLow: 51, hrvHigh: 69, vo2: 51.3, acts: [{ id: '7', name: 'Lauf am Kanal', type: 'running', km: 10.04, sec: 3012, hr: 151, max: 178, load: 143 }] });
assert.deepEqual(d['2026-12-27'], { weight: 74.3 }); assert.deepEqual(d['2026-12-29'], { fitAge: 20, age: 23 });
assert.deepEqual(await c.heart('2026-12-28'), { rest: 52, min: 45, max: 175, points: [[3e5, 62], [9e5, 80]] });
// Uhr ohne HFV und VO2max: der Rest kommt trotzdem
delete R['/hrv-service/hrv/daily/2026-12-01/2026-12-28']; broken = true; assert.equal((await c.days('2026-12-01', '2026-12-29'))['2026-12-28'].sleep, 7.5); broken = false;
assert.equal(seen.filter((x) => x.includes('dailysummaries')).length, 4, 'in 28-Tage-Stücken'); assert.equal(logins, 3);
s.close(); console.log('Garmin: alles in Ordnung');
