// Prüft die Garmin-Brücke gegen nachgebaute Antworten.
import assert from 'node:assert/strict';
import http from 'node:http';
import { garminClient } from '../supabase/functions/garmin/garmin.js';
const jwt = 'eyJhbGciOiJub25lIn0.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 86400 })).toString('base64url') + '.x';
let logins = 0, expire = false; const seen = [];
const R = {
  '/usersummary-service/v2/dailysummaries': [{ calendarDate: '2026-12-28', movement: { steps: 9120 }, heartRate: { restingValue: 52 }, stress: { avgLevel: -1 }, bodyBattery: { maxValue: 88 }, calories: { burnedActive: 512.4 }, intensityMinutes: { moderate: 20, vigorous: 15 } }],
  '/sleep-service/sleep/dailySleepSummariesByDate': [{ calendarDate: '2026-12-28', sleepTimeSeconds: 27000, sleepScores: { overall: { value: 81 } } }],
  '/weight-service/weight/range/2026-12-01/2026-12-29': { dailyWeightSummaries: [{ summaryDate: '2026-12-27', latestWeight: { calendarDate: '2026-12-27', weight: 74250 } }] },
  '/activitylist-service/activities/search/activities': [{ activityId: 7, activityName: 'Lauf am Kanal', startTimeLocal: '2026-12-28 07:10:00', activityType: { typeKey: 'running' }, distance: 10042.3, duration: 3011.7, averageHR: 151 }],
};
const s = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.endsWith('/token')) { logins++; if (q.method !== 'POST' || q.headers.authorization !== 'ApiKey richtig-1234') { r.writeHead(401); return r.end('no'); } r.writeHead(200, { 'content-type': 'text/plain' }); return r.end(jwt); }
  if (q.headers.authorization !== 'Bearer ' + jwt || expire) { expire = false; r.writeHead(401); return r.end(); }
  seen.push(u.pathname); if (u.pathname.startsWith('/hrv')) { r.writeHead(400); return r.end(); } // Uhr ohne HRV
  r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(R[u.pathname] ?? []));
}).listen(0);
const base = `http://127.0.0.1:${s.address().port}`;
await assert.rejects(garminClient({ key: 'falsch-1234', base }).login(), { code: 'garmin_key' });
const c = garminClient({ key: 'richtig-1234', base }); expire = true;
const d = await c.days('2026-12-01', '2026-12-29');
assert.deepEqual(d['2026-12-28'], { steps: 9120, rhr: 52, battery: 88, kcal: 512, move: 35, sleep: 7.5, sleepScore: 81, acts: [{ id: '7', name: 'Lauf am Kanal', type: 'running', km: 10.04, sec: 3012, hr: 151 }] });
assert.deepEqual(d['2026-12-27'], { weight: 74.3 });
assert.equal(seen.filter((x) => x.includes('dailysummaries')).length, 2, 'in 28-Tage-Stücken'); assert.equal(logins, 3);
s.close(); console.log('Garmin: alles in Ordnung');
