// Fitness, Trends und Topf: nachvollziehbare Regeln
import assert from 'node:assert/strict';
import { fitness, midTime, word } from '../docs/js/form.js';
import { buckets, trend } from '../docs/js/trends.js';
import { credits, state, aim, reached } from '../docs/js/pot.js';
import { add, eur, cents } from '../docs/js/util.js';
const D = '2027-01-01', mk = (now, old) => Array.from({ length: 35 }, (_, i) => ({ date: add(D, -i), ...(i < 7 ? now : old) }));
const old = { rhr: 52, hrv: 60, hrvLow: 52, hrvHigh: 70, sleep: 7.2, sleepScore: 78, battery: 78, stress: 28 }, f = (x) => fitness(mk({ ...old, ...x }, old), D);
assert.equal(f({}).verdict, 1); assert.equal(f({ sleepScore: 65, hrv: 49, rhr: 54, battery: 60 }).verdict, 0);
const bad = f({ sleepScore: 48, hrv: 40, rhr: 58, battery: 38 }); assert.equal(bad.verdict, -1); assert.equal(word(bad.parts.find((p) => p.k === 'Ruhepuls')), 'erhöht');
assert.equal(f({}).parts[0].k, 'VO₂max'); assert.equal(f({}).parts[0].big, '–'); assert.equal(f({ vo2: 47.26, fitAge: 21 }).parts[0].big, '47,3'); assert.equal(fitness([], D).verdict, null); assert.equal(fitness([{ date: D, vo2: 50 }], D).verdict, null);
assert.equal(midTime(['23:30', '00:30']), '00:00'); assert.equal(midTime([]), null);
// Trends
const noise = (i) => ((i * 7919) % 11) / 11 - 0.5, L = Array.from({ length: 300 }, (_, i) => ({ date: add(D, i - 299), rhr: 60 - i * 0.02 + noise(i) * 3, hrv: 60 + noise(i) * 12 }));
for (const u of ['tag', 'woche', 'monat']) { const p = buckets(L, 'rhr', u, D); assert.equal(p.length, { tag: 30, woche: 26, monat: 11 }[u]); if (u !== 'tag') { const t = trend(p, u); assert.equal(t.dir, -1, u); assert.ok(t.change < -2); } assert.equal(trend(buckets(L, 'hrv', u, D), u).dir, 0, `Rauschen ist kein Trend: ${u}`); }
assert.equal(trend(buckets(L.slice(-20), 'rhr', 'woche', D), 'woche'), null, 'zu wenig Wochen');
assert.ok(Math.abs(buckets([{ date: '2026-12-28', x: 1 }, { date: D, x: 3 }], 'x', 'woche', D)[0].v - 2) < 1e-9);
// Topf
const p = { date: '2026-10-05', start: 50000, goal: 200000, rates: [{ from: '2026-10-05', amount: 10000, day: 31 }] };
assert.deepEqual(credits(p, '2027-03-01').map((c) => c.date), ['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28']);
assert.deepEqual(credits({ ...p, date: '2026-10-31' }, '2026-11-30').map((c) => c.date), ['2026-11-30'], 'am Starttag selbst nicht');
const q = { ...p, rates: [{ from: '2026-10-05', amount: 10000, day: 1 }, { from: '2026-12-10', amount: 20000, day: 15 }] };
assert.deepEqual(credits(q, '2027-01-20').map((c) => [c.date, c.amount]), [['2026-11-01', 10000], ['2026-12-01', 10000], ['2027-01-15', 20000]], 'neuer Zahltag bucht im selben Monat nicht doppelt');
const mv = [{ type: 'ein', date: '2026-11-11', amount: 5000 }, { type: 'aus', date: '2026-12-24', amount: 30000 }], s = state(q, mv, D);
assert.equal(s.bal, 50000 + 20000 + 5000 - 30000); assert.equal(s.out, 30000); assert.equal(s.next, '2027-01-15'); assert.equal(s.rate.amount, 20000); assert.equal(s.list[0].type, 'aus');
assert.equal(aim(q, s.bal), 200000); assert.equal(aim({ ...q, goal: 0 }, 45000), 50000); assert.equal(aim({ goal: 0 }, 50000), 100000);
assert.equal(reached(q, s, D), '2027-08-15'); assert.equal(reached({ ...q, goal: 0 }, s, D), null);
assert.equal(state({ ...q, rates: [...q.rates, { from: '2027-01-02', amount: 0, day: 15 }] }, mv, D).next, null, 'Rate pausiert');
assert.deepEqual(['12,50', '1.234,56', '1.200', '7', '12.5', ''].map(cents), [1250, 123456, 120000, 700, 1250, 0]); assert.match(eur(120000), /^1\.200\s€$/); assert.match(eur(1250), /^12,50\s€$/);
console.log('Fitness, Trends, Topf: alles in Ordnung');
