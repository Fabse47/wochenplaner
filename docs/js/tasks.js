// Aufgaben: gemeinsame Logik für Woche, Startseite und Ordner
import { html, raw, today, monday, weekDays, add, dShort, relDay, wd, diff } from './util.js';
import * as S from './store.js';
import { icon, by, dots, sheet, f, scopeField, on, toast, closeSheet, drop, btn, ui } from './ui.js';
import { adaptDay, spread, EFFORT } from './planner.js';

const mine = (i) => i.scope === 'private' || i.data.who === S.myId();
/** Aufgaben einer Woche. Offenes aus alten Wochen und von gestern rutscht von selbst in "ohne Tag". */
export function weekTasks(week, scope = 'alle') {
  const now = today(), cur = monday(now), out = [];
  for (const i of S.all('task', scope)) {
    const t = i.data; if (!t.week) continue;
    const w = !t.done && t.week < cur ? cur : t.week; if (w !== week) continue;
    const late = !t.done && !!t.day && t.day < now;
    out.push({ ...i, t: { ...t, day: late ? null : t.day || null }, late: late || w !== t.week });
  }
  return out.sort((a, b) => !!a.t.done - !!b.t.done || (a.t.due || '9').localeCompare(b.t.due || '9') || a.at.localeCompare(b.at));
}
const forPlan = (week) => weekTasks(week).map((i) => ({ id: i.id, effort: i.t.effort, day: i.t.day, due: i.t.due, fix: i.t.fix, done: i.t.done, mine: mine(i) }));
const energies = (days) => Object.fromEntries(days.map((d) => [d, S.energyOf(d)]).filter((x) => x[1]));
function applyMoves(moves, week, note) {
  if (!moves.length) return;
  const before = moves.map(({ id }) => { const d = S.get(id).data; return [id, { day: d.day || null, week: d.week }]; });
  S.patchMany(moves.map(({ id, to }) => [id, { day: to, week }]));
  toast(note, () => S.patchMany(before));
}
export function setEnergy(date, level) {
  const id = S.dayId('energy', date), same = S.energyOf(date) === level;
  S.put('energy', { date, level }, 'private', id);
  if (date < today()) return;
  const week = monday(date), days = weekDays(week).filter((d) => d >= today());
  const moves = adaptDay({ tasks: forPlan(week), date, days, energy: energies(days) });
  const inn = moves.filter((m) => m.to === date).length, out = moves.length - inn, name = relDay(date).toLowerCase();
  const n = (k) => (k === 1 ? '1 Aufgabe' : `${k} Aufgaben`);
  if (inn) applyMoves(moves, week, `${n(inn)} für ${name} dazugenommen`);
  else if (out) applyMoves(moves, week, `${n(out)} von ${name} weggeschoben`);
  else if (!same) toast('Gemerkt. Dein Plan passt schon dazu.');
}
export function spreadWeek(week) {
  const days = weekDays(week).filter((d) => d >= today());
  if (!days.length) return toast('Diese Woche ist schon vorbei.');
  const moves = spread({ tasks: forPlan(week), days, energy: energies(days) });
  if (moves.length) applyMoves(moves, week, 'Aufgaben neu verteilt'); else toast('Ist schon gut verteilt.');
}

export const taskRow = (i, { showDay, inFolder } = {}) => {
  const t = i.t || i.data, folder = !inFolder && t.folder && S.get(t.folder);
  return html`<li class="task ${t.done ? 'done' : ''}" draggable="true" data-drag="${i.id}" ${raw(`style="--c:${S.person(i.by).color}"`)}>
    <button class="box" role="checkbox" aria-checked="${!!t.done}" aria-label="${t.title} erledigt" data-act="task-done" data-id="${i.id}">${icon('check')}</button>
    <button class="tx" data-act="task-edit" data-id="${i.id}"><b>${t.title}</b><small>${dots(t.effort || 2)}${t.fix && icon('pin')}${showDay && t.day && html`<span>${relDay(t.day)}</span>`}${t.due && !t.done && html`<span class="${t.due <= today() ? 'hot' : ''}">bis ${relDay(t.due)}</span>`}${i.late && !t.done && html`<span>noch offen</span>`}${folder && html`<span>${folder.data.name}</span>`}${by(i)}${i.scope === 'shared' && t.who && html`<span>macht ${t.who === S.myId() ? 'ich' : S.person(t.who).name}</span>`}${t.done && i.scope === 'shared' && t.doneBy && html`<span>erledigt: ${S.person(t.doneBy).name}</span>`}</small></button></li>`;
};

export function taskSheet(i, def = {}) {
  const t = i?.data || def, week = ui.week || monday(today()), cur = monday(today());
  const base = t.week && t.week > cur ? t.week : def.week || (t.week ? cur : week);
  const days = weekDays(base).filter((d) => d >= today() || d === t.day);
  sheet({
    title: i ? 'Aufgabe' : 'Neue Aufgabe',
    body: html`${f.text('title', 'Was?', t.title, 'required maxlength="200" enterkeyhint="done"')}
      ${f.seg('effort', 'Wie anstrengend?', t.effort || 2, [1, 2, 3].map((n) => [n, EFFORT[n]]))}
      ${f.seg('day', 'Wann?', t.week || !t.folder ? t.day && days.includes(t.day) ? t.day : '' : 'none', [...(t.folder ? [['none', 'Nicht planen']] : []), ['', 'Irgendwann diese Woche'], ...days.map((d) => [d, wd(d)])])}
      ${f.row(f.text('due', 'Spätestens bis', t.due, 'type="date"'), S.partner() ? f.select('who', 'Wer macht das?', t.who || '', [['', 'Egal'], [S.myId(), 'Ich'], [S.partner().id, S.partner().name]]) : '')}
      ${f.check('fix', 'Festhalten: die Energie-Planung darf das nicht verschieben', t.fix)}
      ${f.area('note', 'Notiz', t.note, 2)}
      ${t.folder ? html`<input type="hidden" name="scope" value="${i?.scope || def.scope || 'private'}">` : scopeField(i, def.scope)}`,
    extra: i ? html`${btn('task-del', 'Löschen', 'trash-2', 'ghost', { id: i.id })}${btn('task-cal', 'In den Kalender', 'calendar-plus', 'ghost', { id: i.id })}` : '',
    onSave: (d) => {
      if (!d.title.trim()) throw new Error('Bitte einen Titel eingeben.');
      const plan = d.day === 'none' ? { day: null, week: null } : { day: d.day || null, week: base };
      const data = { ...t, title: d.title.trim(), effort: +d.effort, ...plan, due: d.due || null, who: d.scope === 'shared' ? d.who || '' : '', fix: !!d.fix, note: d.note };
      delete data.scope;
      if (i) S.patch(i.id, data, { scope: d.scope }); else S.put('task', data, d.scope);
    },
  });
}
on({
  'task-done': (el) => {
    const i = S.get(el.dataset.id); if (!i) return; const done = !i.data.done;
    const p = done ? { done, doneAt: today(), doneBy: S.myId(), ...(i.data.week ? { week: i.data.week < monday(today()) ? monday(today()) : i.data.week, day: !i.data.day || i.data.day < today() ? (i.data.week <= monday(today()) ? today() : i.data.day) : i.data.day } : {}) } : { done, doneAt: null, doneBy: null };
    S.patch(i.id, p);
  },
  'task-edit': (el) => { const i = S.get(el.dataset.id); if (i) taskSheet(i); },
  'task-new': (el) => { const { day, scope, folder } = el.dataset; taskSheet(null, { day: day || null, scope: scope || 'private', folder: folder || undefined, week: day ? monday(day) : folder ? undefined : ui.week || monday(today()) }); },
  'task-del': (el) => drop(el.dataset.id, 'Aufgabe gelöscht'),
  energy: (el) => setEnergy(el.dataset.date, +el.dataset.v),
  spread: () => spreadWeek(ui.week),
});
export const quickTask = (title, x = {}, scope = 'private') => S.put('task', { title, effort: 2, day: null, week: ui.week || monday(today()), ...x }, scope);
