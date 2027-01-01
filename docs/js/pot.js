// Gemeinsamer Topf: Startbetrag, monatliche Rate, Zusatzzahlungen, Auszahlungen. Beträge in Cent.
import { add, addMonth, iso } from './util.js';
/** Der Zahltag im Monat, am 31. notfalls der letzte Tag. */
export const payday = (ym, d) => { const [y, m] = ym.split('-').map(Number), x = new Date(y, m - 1, Math.min(d, new Date(y, m, 0).getDate()), 12); return iso(x); };
const rateAt = (p, d) => p.rates.filter((r) => r.from <= d).sort((a, b) => b.from.localeCompare(a.from))[0];
/** Alle Raten bis einschließlich until. Eine geänderte Rate gilt erst ab ihrem Datum, und jeder Monat zahlt höchstens einmal. */
export function credits(p, until) {
  const out = []; let ym = p.date.slice(0, 7);
  for (let k = 0; k < 1200 && ym <= until.slice(0, 7); k++, ym = addMonth(ym, 1)) for (const r of p.rates) { const d = payday(ym, r.day); if (d > p.date && d <= until && rateAt(p, d) === r) { if (r.amount > 0) out.push({ type: 'rate', date: d, amount: r.amount }); break; } }
  return out;
}
export function state(p, moves, now) {
  const list = [{ type: 'start', date: p.date, amount: p.start }, ...credits(p, now), ...moves].sort((a, b) => b.date.localeCompare(a.date) || (b.at || '').localeCompare(a.at || ''));
  const sum = (f) => list.filter(f).reduce((a, x) => a + x.amount, 0), out = sum((x) => x.type === 'aus'), bal = sum((x) => x.type !== 'aus') - out, r = rateAt(p, add(now, 1)) || p.rates[p.rates.length - 1];
  const nx = r?.amount > 0 ? [0, 1, 2].map((k) => payday(addMonth(now.slice(0, 7), k), r.day)).find((d) => d > now && d > p.date && !credits(p, now).some((c) => c.date.slice(0, 7) === d.slice(0, 7))) : null;
  return { bal, out, list, rate: r, next: nx };
}
/** Ziel oder, ohne Ziel, die nächste runde Summe. */
const STEPS = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 1e6].map((x) => x * 100);
export const aim = (p, bal) => p.goal || STEPS.find((x) => x > bal) || bal * 2;
/** Monat, in dem das Ziel mit der jetzigen Rate erreicht ist. */
export function reached(p, s, now) { if (!p.goal || s.bal >= p.goal || !s.rate?.amount || !s.next) return null; const n = Math.ceil((p.goal - s.bal) / s.rate.amount); return n > 600 ? null : payday(addMonth(s.next.slice(0, 7), n - 1), s.rate.day); }
