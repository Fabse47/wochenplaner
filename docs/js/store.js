// Lokaler Speicher (IndexedDB). Die App liest und schreibt immer hier, der Abgleich läuft im Hintergrund.
import { uid } from './util.js';
export const items = new Map();
export const kv = { me: null, people: {}, code: null, dirty: {}, ui: {}, applePending: [] };
let db = null, onChange = () => {}, onDirty = () => {};
export const listen = (a, b) => { onChange = a; onDirty = b; };
export const changed = () => onChange();

const tx = (store, fn) => {
  if (!db) return;
  try { fn(db.transaction(store, 'readwrite').objectStore(store)); } catch { /* Speicher gesperrt: läuft im Arbeitsspeicher weiter */ }
};
export const save = (...keys) => tx('kv', (s) => keys.forEach((k) => s.put(kv[k], k)));

export async function open() {
  try {
    db = await new Promise((ok, no) => {
      const r = indexedDB.open('wochenplaner', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    const get = (s, m) => new Promise((ok, no) => { const r = db.transaction(s).objectStore(s)[m](); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    for (const i of await get('items', 'getAll')) items.set(i.id, i);
    const [ks, vs] = [await get('kv', 'getAllKeys'), await get('kv', 'getAll')];
    ks.forEach((k, i) => { kv[k] = vs[i]; });
    navigator.storage?.persist?.();
  } catch { db = null; }
}

export const myId = () => kv.me?.id || 'local';
export const person = (id) => (id === myId() ? kv.me : kv.people[id]) || { name: 'Früher', color: '#9a9a9a' };
export const partner = () => Object.values(kv.people)[0] || null;
export const get = (id) => { const i = items.get(id); return i && !i.deleted ? i : null; };
export const all = (kind, scope) => [...items.values()].filter((i) => i.kind === kind && !i.deleted && (!scope || scope === 'alle' || i.scope === scope));

function write(i, quiet) {
  // Letzten gemeinsamen Stand merken, um Änderungen von beiden Geräten zusammenführen zu können
  const old = items.get(i.id);
  if (old && !i.rev) i.rev = old.rev;
  if (old?.rev && !kv.dirty[i.id]) i.base = { data: old.data, scope: old.scope, deleted: old.deleted }; else if (old?.base) i.base = old.base;
  items.set(i.id, i); kv.dirty[i.id] = (kv.dirty[i.id] || 0) + 1;
  tx('items', (s) => s.put(i)); save('dirty');
  if (!quiet) { onChange(); onDirty(); }
}
export function put(kind, data, scope = 'private', id = uid(), quiet = false) {
  const old = items.get(id);
  const i = { id, kind, scope, by: old?.by || myId(), at: old?.at || new Date().toISOString(), deleted: false, data };
  write(i, quiet); if (quiet) onDirty(); return i;
}
export function patch(id, data, more = {}) {
  const old = items.get(id); if (!old) return null;
  const i = { ...old, ...more, data: { ...old.data, ...data } };
  write(i); return i;
}
export function patchMany(list) { list.forEach(([id, d]) => { const o = items.get(id); if (o) write({ ...o, data: { ...o.data, ...d } }, true); }); onChange(); onDirty(); }
export const remove = (id) => patch(id, {}, { deleted: true });
export const restore = (id) => patch(id, {}, { deleted: false });

/** Zusammengeführten Stand ablegen, bleibt zum Hochladen vorgemerkt */
export function hold(i) { items.set(i.id, i); tx('items', (s) => s.put(i)); }
/** Vom Server übernehmen, ohne erneut hochzuladen */
export function accept(rows, gone = []) {
  for (const i of rows) { items.set(i.id, i); tx('items', (s) => s.put(i)); }
  for (const id of gone) { items.delete(id); tx('items', (s) => s.delete(id)); }
  if (rows.length || gone.length) onChange();
}
/** Tagesbezogene Einträge haben feste IDs, damit zwei Geräte nicht doppelt anlegen. */
export const dayId = (kind, date, extra = '') => `${kind}:${extra ? extra + ':' : ''}${myId()}:${date}`;
export const energyOf = (date) => get(dayId('energy', date))?.data.level;

/** Nach der ersten Anmeldung: lokal Angelegtes dem Konto zuordnen. */
export function adopt(id) {
  if (kv.me?.id === id) return;
  for (const i of [...items.values()]) {
    if (i.by !== 'local') continue;
    const n = { ...i, by: id, id: i.id.replace(':local:', `:${id}:`), data: { ...i.data } };
    for (const k of ['who', 'doneBy', 'paid']) if (n.data[k] === 'local') n.data[k] = id;
    if (n.id !== i.id) { items.delete(i.id); delete kv.dirty[i.id]; tx('items', (s) => s.delete(i.id)); }
    write(n, true);
  }
  kv.me = { ...kv.me, id }; save('me', 'dirty');
}
/** Alles auf diesem Gerät entfernen. end: danach nichts mehr speichern, auch nicht aus einem laufenden Abgleich. */
export async function wipe(end) {
  items.clear();
  Object.assign(kv, { me: null, people: {}, code: null, dirty: {}, applePending: [], apple: null, appleMonths: null, garmin: null, garminHeart: null, garminYear: false, google: null, googleEvents: null, persons: null, meDirty: false });
  const d = db; if (end) db = null;
  if (d) await new Promise((ok) => { try { const t = d.transaction(['items', 'kv'], 'readwrite'); t.objectStore('items').clear(); t.objectStore('kv').clear(); t.oncomplete = t.onerror = t.onabort = ok; } catch { ok(); } });
}
