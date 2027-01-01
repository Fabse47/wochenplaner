// Sportarten und Workouts: was Garmin aufgezeichnet hat, zusammen mit den Trainings aus dem Gym-Bereich
const KINDS = [[/strength|weight/, 'gym', 'Gym', 'dumbbell'], [/cycl|ride|bik|bmx/, 'rad', 'Fahrrad', 'bike'], [/run|treadmill/, 'lauf', 'Laufen', 'person-running'], [/soccer|football/, 'fussball', 'Fußball', 'soccer'], [/swim/, 'schwimmen', 'Schwimmen', 'person-swimming'],
  [/walk/, 'gehen', 'Spaziergang', 'footprints'], [/hik|mountaineer|climb|boulder/, 'berg', 'Wandern', 'mountain'], [/ski|snow|skat/, 'winter', 'Wintersport', 'snowflake'], [/yoga|pilates|stretch|breath|meditat/, 'yoga', 'Yoga', 'flower-2'],
  [/tennis|padel|badminton|squash|pickle|racket/, 'schlaeger', 'Tennis und Co.', 'tennis-ball'], [/basket|volley|handball|rugby|hockey/, 'ball', 'Ballsport', 'volleyball'], [/cardio|hiit|elliptical|stair|row|rope|box/, 'cardio', 'Cardio', 'activity']];
export function kindOf(type) { const t = String(type || ''), k = KINDS.find((x) => x[0].test(t)); return k ? { k: k[1], label: k[1] === 'berg' && /climb|boulder/.test(t) ? 'Klettern' : k[1] === 'rad' && /virtual|indoor/.test(t) ? 'Fahrrad, drinnen' : k[2], icon: k[3] } : { k: 'sport', label: 'Sport', icon: 'activity' }; }
/** Zählt als Workout: ab 10 Minuten. Spaziergänge erkennt die Uhr oft von selbst, sie werden nur angezeigt. */
export const counts = (s) => s.k !== 'gehen' && s.min >= 10;
/** days: Garmin-Tage mit acts, works: eigene Trainings. Ein Krafttraining der Uhr gehört zum Training, das am selben Tag in der App steht. */
export function sessions(days, works) {
  const out = [], by = new Map(); for (const w of works) by.set(w.date, [...(by.get(w.date) || []), w]);
  for (const d of days) for (const a of d.acts || []) {
    const s = { id: a.id, date: d.date, ...kindOf(a.type), name: a.name, min: Math.round((a.sec || 0) / 60), km: a.km || 0, hr: a.hr, garmin: true };
    if (s.k === 'gym') { const w = by.get(d.date)?.shift(); if (w) Object.assign(s, { work: w.id, name: w.planName }); }
    out.push(s);
  }
  for (const l of by.values()) for (const w of l) out.push({ id: w.id, work: w.id, date: w.date, ...kindOf('strength'), name: w.planName, min: w.end ? Math.max(10, Math.round((w.end - w.start) / 6e4)) : 10, km: 0, guess: !w.end });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
/** "2× Gym, Fußball" als Liste [{ icon, label, n }] */
export function summary(list) { const m = new Map(); for (const s of list) { const x = m.get(s.k) || { icon: s.icon, label: s.label.replace(/, drinnen$/, ''), n: 0 }; x.n++; m.set(s.k, x); } return [...m.values()].sort((a, b) => b.n - a.n); }
