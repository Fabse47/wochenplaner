// Werte nach Tag, Woche oder Monat zusammenfassen und prüfen, ob sich wirklich etwas bewegt
import { add, addMonth, monday, diff } from './util.js';
/** up: ist Steigen gut (1), schlecht (-1) oder neutral (0)? */
export const KEYS = [['sleep', 'Schlafdauer', 'Std.', 1, 1], ['sleepScore', 'Schlafscore', '', 1, 0], ['rhr', 'Ruhepuls', 'bpm', -1, 0], ['hrv', 'HFV', 'ms', 1, 0], ['battery', 'Body Battery', '', 1, 0], ['stress', 'Stress', '', -1, 0], ['vo2', 'VO₂max', '', 1, 1], ['steps', 'Schritte', '', 1, 0], ['move', 'Aktive Minuten', 'Min.', 1, 0], ['weight', 'Gewicht', 'kg', 0, 1]].map(([k, label, unit, up, dig]) => ({ k, label, unit, up, dig }));
export const UNITS = { tag: 'Tag', woche: 'Woche', monat: 'Monat' };
const avg = (l) => l.reduce((a, x) => a + x, 0) / l.length;
/** [{ d, v, n }], älteste zuerst. Tag: 30 Tage, Woche: 26 Wochen, Monat: 12 Monate. */
export function buckets(list, k, unit, now) {
  const key = unit === 'tag' ? (d) => d : unit === 'woche' ? monday : (d) => `${d.slice(0, 7)}-01`, from = unit === 'tag' ? add(now, -29) : unit === 'woche' ? add(monday(now), -7 * 25) : `${addMonth(now.slice(0, 7), -11)}-01`, m = new Map();
  for (const x of list) if (x[k] != null && x.date >= from && x.date <= now) { const b = key(x.date); m.set(b, [...(m.get(b) || []), x[k]]); }
  return [...m].map(([d, v]) => ({ d, v: avg(v), n: v.length })).sort((a, b) => a.d.localeCompare(b.d));
}
/** Ausgleichsgerade. Ein Trend gilt nur, wenn er sich klar vom normalen Auf und Ab abhebt und mehr als drei Prozent ausmacht. */
export function trend(p, unit) {
  const min = { tag: 10, woche: 5, monat: 4 }[unit]; if (p.length < min) return null;
  const x = p.map((q) => diff(p[0].d, q.d)), y = p.map((q) => q.v), n = p.length, mx = avg(x), my = avg(y), sxx = x.reduce((a, v) => a + (v - mx) ** 2, 0), b = x.reduce((a, v, i) => a + (v - mx) * (y[i] - my), 0) / sxx, a = my - b * mx;
  const sse = y.reduce((s, v, i) => s + (v - a - b * x[i]) ** 2, 0), se = Math.sqrt(sse / (n - 2) / sxx), t = se ? Math.abs(b) / se : b ? 99 : 0, end = x[n - 1], change = b * end;
  return { dir: t >= (n < 8 ? 3.2 : 2.6) && Math.abs(change) >= Math.abs(my) * 0.03 ? Math.sign(b) : 0, change, mean: my, line: [{ d: p[0].d, v: a }, { d: p[n - 1].d, v: a + change }] };
}
