// Wochenplanung nach Energie. Reine Funktionen, siehe tests/planner.test.mjs
export const LEVELS = [
  { v: 1, name: 'Leer', cap: 1 }, { v: 2, name: 'Müde', cap: 3 }, { v: 3, name: 'Okay', cap: 5 },
  { v: 4, name: 'Gut', cap: 8 }, { v: 5, name: 'Voll da', cap: 12 },
];
export const EFFORT = ['', 'leicht', 'mittel', 'anstrengend'];
export const capOf = (lvl) => LEVELS[(lvl || 3) - 1].cap;
const eff = (t) => t.effort || 2;
export const loadOf = (tasks, date) => tasks.filter((t) => t.day === date).reduce((s, t) => s + eff(t), 0);
const movable = (t) => !t.done && !t.fix && t.mine;
const byDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999');

/** Energie für einen Tag wurde gesetzt: Tag füllen oder entlasten. Liefert [{id, to}] (to = Datum oder null). */
export function adaptDay({ tasks, date, days, energy }) {
  const list = tasks.map((t) => ({ ...t })), moves = new Map();
  const lvl = energy[date] || 3, cap = capOf(lvl);
  const move = (t, to) => { t.day = to; moves.set(t.id, to); };
  let load = loadOf(list, date);
  const later = days.filter((d) => d > date);

  if (load > cap) {
    // Zuerst weg: was am längsten Zeit hat, davon das Anstrengendste.
    const out = list.filter((t) => t.day === date && movable(t) && !(t.due && t.due <= date)).sort((a, b) => byDue(b, a) || eff(b) - eff(a));
    for (const t of out) {
      if (load <= cap) break;
      const to = later.find((d) => (!t.due || d <= t.due) && loadOf(list, d) + eff(t) <= capOf(energy[d]));
      if (t.due && !to) continue; // Frist diese Woche und sonst nirgends Platz: bleibt stehen
      load -= eff(t); move(t, to ?? null);
    }
  } else {
    const heavy = lvl >= 4 ? -1 : 1;
    const order = (a, b) => byDue(a, b) || heavy * (eff(a) - eff(b));
    const pool = list.filter((t) => t.day == null && movable(t)).sort(order);
    // Bei viel Energie auch Aufgaben von späteren Tagen vorziehen.
    const next = lvl >= 4 ? later.flatMap((d) => list.filter((t) => t.day === d && movable(t)).sort(order)) : [];
    for (const t of [...pool, ...next]) {
      if (lvl <= 2 && eff(t) === 3) continue;
      if (load + eff(t) <= cap) { load += eff(t); move(t, date); }
    }
  }
  return [...moves].map(([id, to]) => ({ id, to }));
}

/** Alle beweglichen Aufgaben neu auf die übrigen Tage der Woche verteilen. */
export function spread({ tasks, days, energy }) {
  const free = tasks.filter((t) => movable(t) && (t.day == null || days.includes(t.day)));
  const ids = new Set(free.map((t) => t.id));
  const load = Object.fromEntries(days.map((d) => [d, loadOf(tasks.filter((t) => !ids.has(t.id)), d)]));
  const res = [];
  for (const t of [...free].sort((a, b) => byDue(a, b) || eff(b) - eff(a))) {
    const fit = days.filter((d) => (!t.due || d <= t.due || t.due < days[0]) && load[d] + eff(t) <= capOf(energy[d]))
      .filter((d) => !(eff(t) === 3 && (energy[d] || 3) <= 2));
    const to = fit.sort((a, b) => load[a] / capOf(energy[a]) - load[b] / capOf(energy[b]) || a.localeCompare(b))[0] ?? null;
    if (to) load[to] += eff(t);
    if (to !== (t.day ?? null)) res.push({ id: t.id, to });
  }
  return res;
}
