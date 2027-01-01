// Workouts aus Garmin und App zusammenführen
import assert from 'node:assert/strict';
import { sessions, kindOf, counts, summary } from '../docs/js/acts.js';
const k = (t) => kindOf(t).label;
assert.deepEqual(['strength_training', 'virtual_ride', 'road_biking', 'soccer', 'trail_running', 'treadmill_running', 'lap_swimming', 'walking', 'hiking', 'bouldering', 'resort_skiing', 'padelball', 'indoor_cardio', 'kitesurfing'].map(k), ['Gym', 'Fahrrad, drinnen', 'Fahrrad', 'Fußball', 'Laufen', 'Laufen', 'Schwimmen', 'Spaziergang', 'Wandern', 'Klettern', 'Wintersport', 'Tennis und Co.', 'Cardio', 'Sport']);
const A = (id, type, sec, km) => ({ id, type, sec, km });
const l = sessions([{ date: '2027-01-01', acts: [A('1', 'strength_training', 3600), A('2', 'soccer', 4800, 6.2)] }, { date: '2026-12-31', acts: [A('3', 'walking', 3000, 4), A('4', 'running', 300, 1)] }, { date: '2026-12-30' }],
  [{ id: 'w1', date: '2027-01-01', planName: 'Push', start: 0, end: 3e6 }, { id: 'w2', date: '2026-12-29', planName: 'Beine', start: 0, end: 27e5 }]);
assert.deepEqual(l.map((s) => s.id), ['1', '2', '3', '4', 'w2'], 'Krafttraining vom selben Tag nur einmal');
assert.equal(l[0].name, 'Push'); assert.equal(l[0].work, 'w1'); assert.deepEqual(l.filter(counts).map((s) => s.id), ['1', '2', 'w2']);
assert.deepEqual(summary(l.filter(counts)).map((x) => [x.label, x.n]), [['Gym', 2], ['Fußball', 1]]);
assert.equal(sessions([{ date: 'd', acts: [A('1', 'strength_training', 900), A('2', 'strength_training', 900)] }], [{ id: 'w', date: 'd', start: 0, end: 1 }]).length, 2);
console.log('Aktivitäten: alles in Ordnung');
