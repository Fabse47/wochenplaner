import assert from 'node:assert/strict';
import { merge } from '../docs/js/merge.js';
assert.deepEqual(merge({ title: 'A', due: null }, { title: 'A', due: '2027-01-05' }, { title: 'B', due: null }), { title: 'B', due: '2027-01-05' }, 'verschiedene Felder');
assert.deepEqual(merge({ title: 'A' }, { title: 'M' }, { title: 'T' }), { title: 'M' }, 'gleiches Feld: letzte Änderung gewinnt');
const b = { done: false, steps: [{ t: '1', done: false }, { t: '2', done: false }, { t: '3', done: false }] };
assert.deepEqual(merge(b, { done: false, steps: [{ t: '1', done: true }, { t: '2', done: false }, { t: '4', done: false }] }, { done: false, steps: [{ t: '1', done: false }, { t: '2', done: true }, { t: '3', done: false }] }).steps, [{ t: '1', done: true }, { t: '2', done: true }, { t: '4', done: false }], 'Schritte einzeln');
assert.equal(merge({ saved: 100 }, { saved: 150 }, { saved: 130 }).saved, 180, 'beide Einzahlungen zählen');
assert.deepEqual(merge({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2 }), { a: 1 }, 'entferntes Feld bleibt weg');
console.log('Zusammenführen: alles in Ordnung');
