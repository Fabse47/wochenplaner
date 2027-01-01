// Gym-Daten und Auswertung: Pläne, Trainings, Check-ins und das laufende Training. Alles privat.
import { today, add, monday, day } from './util.js';
import * as S from './store.js';
import { allDays } from './garmin.js';
import { sessions, counts } from './acts.js';
const mine = (k) => S.all(k).filter((i) => i.by === S.myId()).map((i) => ({ id: i.id, ...i.data }));
export const plans = () => mine('gplan').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const works = () => mine('gwork').sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
/** Alle Workouts, neueste zuerst: aus der App und von der Garmin-Uhr. */
export const done = () => sessions(allDays(), works());
/** Tage mit Check-in: von Hand eingecheckt, hier trainiert oder von der Uhr aufgezeichnet. */
export const checked = (l = done()) => new Set([...mine('gday'), ...l.filter(counts)].map((x) => x.date));
export const inWeek = (set, mon) => Array.from({ length: 7 }, (_, i) => add(mon, i)).filter((d) => set.has(d)).length;
export const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? Math.min(n, 9999) : 0; };
export const de = (n) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: n >= 10000 });
export const pl = (n, a, b) => `${de(n)} ${n === 1 ? a : b}`;
export const setText = (s) => (s.w ? `${de(s.w)} kg × ${s.r}` : `${s.r} Wdh.`);
const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ');
/** Alle bekannten Übungen: Kennung zu Name. */
export function exercises() { const m = {}; for (const w of works()) for (const e of w.ex) m[e.id] = e.name; for (const p of plans()) for (const e of p.ex) m[e.id] = e.name; return m; }
/** Gleicher Name heißt gleiche Übung, damit der Verlauf über Pläne hinweg stimmt. */
export function exId(name) { const m = exercises(); for (const k in m) if (norm(m[k]) === norm(name)) return k; return crypto.randomUUID?.() || `x${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`; }
export function lastOf(id, skip) { const ws = works(); for (let i = ws.length; i--;) { if (ws[i].id === skip) continue; const e = ws[i].ex.find((x) => x.id === id); if (e) return { w: ws[i], sets: e.sets }; } return null; }
export const lastBy = () => { const m = {}; for (const w of works()) m[w.planId] = w.date; return m; };
/** Der Plan, der am längsten nicht dran war. */
export const nextPlan = () => { const l = lastBy(); return [...plans()].sort((a, b) => (l[a.id] || '').localeCompare(l[b.id] || ''))[0]; };
export const METRICS = {
  max: ['Gewicht', 'kg', (s) => Math.max(...s.map((x) => x.w))], orm: ['1RM geschätzt', 'kg', (s) => Math.max(...s.map((x) => (x.r > 1 ? x.w * (1 + x.r / 30) : x.r ? x.w : 0)))],
  vol: ['Volumen', 'kg', (s) => s.reduce((a, x) => a + x.w * x.r, 0)], rep: ['Wdh.', '', (s) => Math.max(...s.map((x) => x.r))],
};
export function series(id, m, ws = works()) {
  const by = {}; for (const w of ws) for (const e of w.ex) if (e.id === id && e.sets.length) (by[w.date] ??= []).push(...e.sets);
  return Object.entries(by).map(([d, s]) => ({ d, v: Math.round(METRICS[m][2](s) * 10) / 10 }));
}
export function streak(set) { const m = monday(today()); let k = inWeek(set, m) ? 0 : 1, n = 0; while (inWeek(set, add(m, -7 * k))) { n++; k++; } return n; }

export const newEx = (name = '', sets = 3, reps = 10, weight = 0, rest = 90) => ({ id: '', name, sets, reps, weight, rest });
/** Vorbelegt mit dem letzten Training, außer das Gewicht im Plan wurde danach geändert. */
export function buildSets(e) { const l = lastOf(e.id), fresh = l && l.w.start >= (e.wAt || 0); return Array.from({ length: Math.max(1, e.sets) }, (_, i) => { const s = fresh && (l.sets[i] || l.sets[l.sets.length - 1]); return { w: s ? s.w : e.weight, r: s ? s.r : e.reps, done: false }; }); }

/** Das laufende Training ist ein normaler Eintrag. So geht nach einem Neustart oder auf einem anderen Gerät nichts verloren. */
const AID = () => S.dayId('gactive', 'jetzt');
export const active = () => { const a = S.get(AID())?.data; return a && (a.editing || !S.get(a.work)) ? a : null; };
export const setActive = (a) => S.put('gactive', a, 'private', AID(), true);
export const change = (fn) => { const a = active(); if (!a) return null; const n = JSON.parse(JSON.stringify(a)); fn(n); setActive(n); return n; };
export const dropActive = () => S.remove(AID());
export const restoreActive = () => S.restore(AID());
export function begin(plan, date) {
  const live = !date;
  setActive({ work: `gwork:${S.myId()}:${Date.now().toString(36)}`, date: date || today(), start: live ? Date.now() : +day(date), live, rest: 0, planId: plan?.id || null, planName: plan?.name || 'Freies Training',
    ex: (plan?.ex || []).map((e) => ({ id: e.id, name: e.name, rest: e.rest, plan: `${e.sets} × ${e.reps}${e.weight ? ` mit ${de(e.weight)} kg` : ''}`, sets: buildSets(e) })) });
}
export function edit(id) { const w = S.get(id).data; setActive({ ...w, work: id, editing: true, live: false, rest: 0, ex: w.ex.map((e) => ({ ...e, rest: 0, sets: e.sets.map((s) => ({ ...s, done: true })) })) }); }
/** Speichert abgehakte Sätze und meldet Übungen mit neuem Höchstgewicht. */
export function finish() {
  const a = active(), ex = a.ex.map((e) => ({ id: e.id, name: e.name, sets: e.sets.filter((s) => s.done).map((s) => ({ w: s.w, r: s.r })) })).filter((e) => e.sets.length), ws = works();
  const best = a.editing ? [] : ex.filter((e) => { const o = series(e.id, 'max', ws).map((x) => x.v); return o.length && Math.max(...e.sets.map((s) => s.w)) > Math.max(...o); }).map((e) => e.name);
  S.put('gwork', { date: a.date, start: a.start, end: a.live ? Date.now() : a.end || null, planId: a.planId, planName: a.planName, ex }, 'private', a.work);
  dropActive(); return { a, best, n: ex.reduce((k, e) => k + e.sets.length, 0) };
}
export const TEMPLATE = [['Push', [['Bankdrücken', 4, 8, 120], ['Schrägbankdrücken', 3, 10], ['Schulterdrücken', 3, 10], ['Seitheben', 3, 15, 60], ['Trizepsdrücken am Kabel', 3, 12, 60]]], ['Pull', [['Klimmzüge', 4, 8, 120], ['Langhantelrudern', 3, 10], ['Latzug', 3, 10], ['Face Pulls', 3, 15, 60], ['Bizepscurls', 3, 12, 60]]], ['Beine', [['Kniebeugen', 4, 8, 150], ['Rumänisches Kreuzheben', 3, 10, 120], ['Beinpresse', 3, 12], ['Beinbeuger', 3, 12, 60], ['Wadenheben', 4, 15, 60]]]];
export const COMMON = ['Bankdrücken', 'Schrägbankdrücken', 'Kurzhantel-Bankdrücken', 'Butterfly', 'Dips', 'Schulterdrücken', 'Seitheben', 'Trizepsdrücken am Kabel', 'Klimmzüge', 'Latzug', 'Rudern am Kabel', 'Langhantelrudern', 'Face Pulls', 'Bizepscurls', 'Hammercurls', 'Kreuzheben', 'Kniebeugen', 'Beinpresse', 'Rumänisches Kreuzheben', 'Beinstrecker', 'Beinbeuger', 'Hip Thrust', 'Ausfallschritte', 'Wadenheben', 'Crunches', 'Beinheben'];
export function addTemplate() { const at = Date.now(); TEMPLATE.forEach(([name, x], i) => S.put('gplan', { name, order: at + i, ex: x.map(([a, s, r, p = 90]) => ({ ...newEx(a, s, r, 0, p), id: exId(a) })) })); }

/** Prüft den Plan aus dem Formular und speichert ihn. */
export function savePlan(p) {
  const old = p.id && S.get(p.id)?.data, used = new Set(), ex = [], all = Object.entries(exercises());
  if (!p.name.trim()) throw new Error('Gib dem Plan einen Namen.');
  for (const e of p.ex) {
    if (!e.name.trim()) continue;
    const o = old?.ex.find((x) => x.id === e.id); let id = e.id;
    if (!id || (o && norm(o.name) !== norm(e.name) && all.some(([k, n]) => k !== id && norm(n) === norm(e.name)))) id = exId(e.name);
    if (used.has(id)) throw new Error(`${e.name.trim()} steht doppelt im Plan.`); used.add(id);
    const w = num(e.weight);
    ex.push({ id, name: e.name.trim(), sets: Math.min(20, Math.max(1, Math.round(num(e.sets)))), reps: Math.max(1, Math.round(num(e.reps))), weight: w, rest: Math.round(num(e.rest)), wAt: o && o.weight === w && o.id === id ? o.wAt || 0 : old ? Date.now() : 0 });
  }
  if (!ex.length) throw new Error('Füge mindestens eine Übung hinzu.');
  const d = { name: p.name.trim(), order: p.order ?? Date.now(), ex }; return p.id ? S.patch(p.id, d) : S.put('gplan', d);
}
/** Sicherung aus dem eigenständigen Gym-Tracker lesen. Gleiche Einträge werden nicht doppelt angelegt. */
export function importTracker(o) {
  if (o?.app !== 'gym-tracker' || ![o.plans, o.workouts, o.days].every(Array.isArray)) throw new Error('Das ist keine Sicherung aus dem Gym-Tracker.');
  const me = S.myId(), id = (k, x) => `${k}:${me}:${String(x).slice(0, 60)}`, isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d), str = (s) => String(s ?? '').slice(0, 60), n = { p: 0, w: 0 };
  const put = (k, i, d) => { if (S.get(i)) return 0; S.put(k, d, 'private', i, true); return 1; };
  for (const p of o.plans) n.p += put('gplan', id('gplan', p.id), { name: str(p.name), order: +p.order || 0, ex: (p.ex || []).map((e) => ({ id: str(e.id), name: str(e.name), sets: num(e.sets) || 1, reps: num(e.reps) || 1, weight: num(e.weight), rest: num(e.rest), wAt: +e.wAt || 0 })) });
  for (const w of o.workouts) if (isDay(w.date)) n.w += put('gwork', id('gwork', w.id), { date: w.date, start: +w.start || +day(w.date), end: +w.end || null, planId: w.planId ? id('gplan', w.planId) : null, planName: str(w.planName), ex: (w.ex || []).map((e) => ({ id: str(e.id), name: str(e.name), sets: (e.sets || []).map((s) => ({ w: num(s.w), r: Math.round(num(s.r)) })) })) });
  for (const d of o.days) if (isDay(d.date)) put('gday', S.dayId('gday', d.date), { date: d.date });
  return n;
}
