// Fitness aus den eigenen Werten der letzten sieben Tage. Garmins "Training Readiness" gibt es nicht über die Schnittstelle, deshalb eine eigene, nachvollziehbare Regel.
import { add } from './util.js';
const avg = (l) => l.reduce((a, x) => a + x, 0) / l.length, r0 = (n) => String(Math.round(n)), r1 = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
/** list: Tage mit Garmin-Werten. Jeder Teil mit v zählt +1, 0 oder -1. Verglichen wird mit den vier Wochen davor. */
export function fitness(list, date) {
  const cut = add(date, -7), far = add(date, -35), inW = (k) => list.filter((x) => x.date > cut && x.date <= date && x[k] != null).map((x) => x[k]), past = (k) => list.filter((x) => x.date <= cut && x.date > far && x[k] != null).map((x) => x[k]), parts = [];
  const last = (k) => list.filter((x) => x[k] != null && x.date <= date).sort((a, b) => b.date.localeCompare(a.date));
  const vo = last('vo2'), fa = last('fitAge')[0], age = fa ? `Fitnessalter ${fa.fitAge}` : '', o = vo.find((x) => x.date <= add(vo[0].date, -21));
  parts.push(vo.length ? { k: 'VO₂max', big: r1(vo[0].vo2), t: [age, o && (Math.abs(vo[0].vo2 - o.vo2) < 0.5 ? 'stabil' : vo[0].vo2 > o.vo2 ? 'steigt' : 'sinkt')].filter(Boolean).join(', ') || 'zuletzt gemessen' } : { k: 'VO₂max', big: '–', t: [age, 'noch kein Wert von Garmin'].filter(Boolean).join(', ') });
  const sc = inW('sleepScore'), sl = inW('sleep');
  if (sc.length >= 3) parts.push({ k: 'Schlaf', v: avg(sc) >= 77 ? 1 : avg(sc) >= 60 ? 0 : -1, t: `Score ${r0(avg(sc))}${sl.length ? `, ${r1(avg(sl))} Std. pro Nacht` : ''}` });
  else if (sl.length >= 3) parts.push({ k: 'Schlaf', v: avg(sl) >= 7 ? 1 : avg(sl) >= 6 ? 0 : -1, t: `${r1(avg(sl))} Std. pro Nacht` });
  const h = inW('hrv'), hp = past('hrv'), b = last('hrvLow').find((x) => x.date > cut);
  if (h.length >= 3 && b?.hrvHigh) { const m = avg(h); parts.push({ k: 'Herzfrequenzvariabilität', v: m < b.hrvLow * 0.9 ? -1 : m >= b.hrvLow && m <= b.hrvHigh * 1.1 ? 1 : 0, t: `${r0(m)} ms, üblich ${r0(b.hrvLow)} bis ${r0(b.hrvHigh)}` }); }
  else if (h.length >= 3 && hp.length >= 7) { const m = avg(h), q = avg(hp); parts.push({ k: 'Herzfrequenzvariabilität', v: m < q * 0.85 ? -1 : m < q * 0.95 ? 0 : 1, t: `${r0(m)} ms, davor ${r0(q)}` }); }
  const r = inW('rhr'), rp = past('rhr'); if (r.length >= 3 && rp.length >= 7) { const d = avg(r) - avg(rp); parts.push({ k: 'Ruhepuls', v: d <= 1 ? 1 : d <= 3 ? 0 : -1, t: `${r0(avg(r))}, davor ${r0(avg(rp))}`, low: 'erhöht' }); }
  const bb = inW('battery'), st = inW('stress'); if (bb.length >= 3) parts.push({ k: 'Body Battery und Stress', v: avg(bb) >= 70 ? 1 : avg(bb) >= 50 ? 0 : -1, t: `lädt bis ${r0(avg(bb))}${st.length ? `, Stress ${r0(avg(st))}` : ''}` });
  const n = parts.filter((p) => p.v != null), s = n.length ? avg(n.map((p) => p.v)) : 0;
  return { parts, verdict: n.length < 2 ? null : s >= 0.5 ? 1 : s > -0.3 ? 0 : -1 };
}
export const word = (p) => (p.v > 0 ? 'gut' : p.v === 0 ? 'okay' : p.low || 'niedrig');
export const TITLE = { 1: 'Fit', 0: 'Ganz okay', '-1': 'Braucht Erholung' };
export const HINT = { 1: 'Dein Körper ist gut erholt. Hartes Training passt.', 0: 'Normales Training passt, übertreib es nicht.', '-1': 'Dein Körper holt noch auf. Gönn dir ein paar lockere Tage.' };
/** Mittlere Uhrzeit, auch wenn sie um Mitternacht herum liegt. */
export function midTime(l) { if (!l.length) return null; const m = l.map((s) => { const [h, x] = s.split(':').map(Number); return (h * 60 + x + 720) % 1440; }), a = (Math.round(avg(m)) + 720) % 1440; return `${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`; }
