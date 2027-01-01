// Tagesform: verständliche Regel aus eigenen Werten
import assert from 'node:assert/strict';
import { form, midTime } from '../docs/js/form.js';
import { add } from '../docs/js/util.js';
const D = '2027-01-01', past = Array.from({ length: 20 }, (_, i) => ({ date: add(D, -i - 1), rhr: 50 + i % 3, hrv: 58 + i % 5, sleep: 7, sleepScore: 75 }));
const f = (t) => form([...past, { date: D, ...t }], D);
assert.equal(f({ sleepScore: 86, hrv: 61, hrvLow: 50, hrvHigh: 70, rhr: 50, battery: 90 }).verdict, 1);
assert.equal(f({ sleepScore: 70, hrv: 48, hrvLow: 50, hrvHigh: 70, rhr: 51, battery: 64 }).verdict, 0);
assert.equal(f({ sleepScore: 41, hrv: 38, hrvLow: 50, hrvHigh: 70, rhr: 59, battery: 35 }).verdict, -1);
assert.equal(f({ rhr: 50, battery: 90 }).verdict, null, 'ohne Nacht kein Urteil'); assert.equal(f({ sleepScore: 90 }).verdict, null, 'ein Wert reicht nicht');
assert.equal(form(past, D).verdict, null); assert.equal(form([], D).verdict, null);
assert.equal(f({ sleepScore: 86, hrv: 40, rhr: 50 }).parts[1].v, -1, 'ohne Garmin-Bereich zählt der eigene Schnitt');
assert.equal(form([{ date: D, sleep: 7.5, rhr: 50, battery: 80 }], D).parts.length, 2, 'Ruhepuls erst ab sieben Vergleichstagen');
assert.equal(midTime(['23:30', '00:30']), '00:00'); assert.equal(midTime(['22:50', '23:10']), '23:00'); assert.equal(midTime([]), null);
console.log('Tagesform: alles in Ordnung');
