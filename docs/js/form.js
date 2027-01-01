// Tagesform aus den eigenen Werten. Garmins "Training Readiness" gibt es nicht über die Schnittstelle, deshalb eine eigene, nachvollziehbare Regel.
import { add } from './util.js';
const avg = (l) => l.reduce((a, x) => a + x, 0) / l.length, r0 = (n) => String(Math.round(n));
export const WORDS = { 1: 'gut', 0: 'okay', '-1': 'niedrig' };
/** list: Tage mit Garmin-Werten. Jeder Teil zählt +1, 0 oder -1, verglichen mit den 28 Tagen davor. */
export function form(list, date) {
  const t = list.find((x) => x.date === date), from = add(date, -28), past = (k) => list.filter((x) => x.date < date && x.date >= from && x[k] != null).map((x) => x[k]), parts = [];
  if (!t) return { parts, verdict: null };
  if (t.sleepScore != null) parts.push({ k: 'Schlaf', v: t.sleepScore >= 80 ? 1 : t.sleepScore >= 60 ? 0 : -1, t: `${r0(t.sleepScore)} von 100` });
  else if (t.sleep != null) parts.push({ k: 'Schlaf', v: t.sleep >= 7 ? 1 : t.sleep >= 6 ? 0 : -1, t: `${String(t.sleep).replace('.', ',')} Std.` });
  if (t.hrv != null) {
    const p = past('hrv');
    if (t.hrvLow && t.hrvHigh) parts.push({ k: 'Herzfrequenzvariabilität', v: t.hrv < t.hrvLow * 0.9 ? -1 : t.hrv >= t.hrvLow && t.hrv <= t.hrvHigh * 1.1 ? 1 : 0, t: `${r0(t.hrv)} ms, üblich ${r0(t.hrvLow)} bis ${r0(t.hrvHigh)}` });
    else if (p.length >= 7) { const m = avg(p); parts.push({ k: 'Herzfrequenzvariabilität', v: t.hrv < m * 0.8 ? -1 : t.hrv < m * 0.93 ? 0 : 1, t: `${r0(t.hrv)} ms, dein Schnitt ${r0(m)}` }); }
  }
  if (t.rhr != null) { const p = past('rhr'); if (p.length >= 7) { const m = avg(p), d = t.rhr - m; parts.push({ k: 'Ruhepuls', v: d <= 1.5 ? 1 : d <= 4 ? 0 : -1, t: `${r0(t.rhr)}, dein Schnitt ${r0(m)}` }); } }
  if (t.battery != null) parts.push({ k: 'Body Battery', v: t.battery >= 75 ? 1 : t.battery >= 50 ? 0 : -1, t: `bis ${r0(t.battery)} aufgeladen` });
  const night = parts.some((p) => p.k !== 'Body Battery' && p.k !== 'Ruhepuls'), s = parts.length ? avg(parts.map((p) => p.v)) : 0;
  return { parts, verdict: parts.length < 2 || !night ? null : s >= 0.5 ? 1 : s > -0.3 ? 0 : -1 };
}
export const TITLE = { 1: 'Fit', 0: 'Ganz okay', '-1': 'Lieber ruhig' };
export const HINT = { 1: 'Gute Bedingungen für ein hartes Training.', 0: 'Normales Training passt, übertreib es nicht.', '-1': 'Dein Körper holt noch auf. Heute eher locker oder Pause.' };
/** Mittlere Uhrzeit, auch wenn sie um Mitternacht herum liegt. */
export function midTime(l) { if (!l.length) return null; const m = l.map((s) => { const [h, x] = s.split(':').map(Number); return (h * 60 + x + 720) % 1440; }), a = (Math.round(avg(m)) + 720) % 1440; return `${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`; }
