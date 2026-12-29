import { html, raw, today, monday, weekDays, add, dShort, wd, kw, fmt, dLong } from '../util.js';
import * as S from '../store.js';
import { icon, energyPick, empty, btn, by, ui, on, onForm, tabs, tabOf, newScope, sheet, f, scopeField, toast, drop, closeSheet } from '../ui.js';
import { weekTasks, taskRow, quickTask } from '../tasks.js';
import { eventsBetween, onDay, eventRow, eventSheet } from '../events.js';
import { capOf, loadOf } from '../planner.js';
import { parseWhen } from '../when.js';

const IDEAS = [['Wäsche waschen', 2], ['Einkaufen', 2], ['Putzen', 3], ['Müll rausbringen', 1], ['Kochen vorbereiten', 2], ['Post und Papierkram', 1]];
const fits = (tab, i) => tab === 'alle' || i.scope === tab;
/** Wochenteil des Kalenders. Woche und Tag kommen aus der gemeinsamen Auswahl ui.sel. */
export function weekBody(tab) {
    const now = today(), cur = monday(now), week = ui.week, days = weekDays(week);
    const every = weekTasks(week), tasks = every.filter((i) => fits(tab, i)), evs = eventsBetween(days[0], days[6], tab);
    const load = (d) => loadOf(every.filter((i) => i.scope === 'private' || i.t.who === S.myId()).map((i) => ({ ...i.t })), d);
    const pool = tasks.filter((i) => !i.t.day), notes = S.all('wnote', tab).filter((i) => i.data.week === week || (!i.data.done && i.data.week < week && week === cur)).sort((a, b) => !!a.data.done - !!b.data.done || a.at.localeCompare(b.at));
    const tpl = S.all('template', tab), has = (t) => every.some((i) => i.t.title === t);
    return html`<section class="wrap ask"><h2>${ui.day === now ? 'Energie heute' : `Energie am ${dLong(ui.day)}`}</h2>${energyPick(ui.day, S.energyOf(ui.day))}
      <div class="btns">${btn('spread', 'Woche neu verteilen', 'sparkles', '')}<p class="hint">Viel Energie holt Aufgaben in den Tag, wenig schiebt sie auf später.</p></div></section>
    <section class="wrap board">${days.map((d) => {
      const l = load(d), c = capOf(S.energyOf(d)), t = tasks.filter((i) => i.t.day === d), e = onDay(evs, d);
      return html`<div class="dcol ${d === ui.day ? 'sel' : ''} ${d === now ? 'now' : ''} ${d < now ? 'past' : ''}" data-drop="${d}">
        <button class="dh" data-act="day" data-d="${d}" aria-pressed="${d === ui.day}"><span>${wd(d)}</span><b>${+d.slice(8)}</b><span class="load ${l > c ? 'over' : ''}" title="${l} von ${c} Kraftpunkten"><i style="width:${Math.min(100, l / c * 100)}%"></i></span><em>${t.filter((i) => !i.t.done).length + e.length || ''}</em></button>
        <div class="dbody">${e.length ? html`<ul class="evs">${e.map((x) => eventRow(x, d))}</ul>` : ''}${t.length ? html`<ul class="tasks">${t.map((i) => taskRow(i))}</ul>` : !e.length && html`<p class="free">Frei</p>`}
        <button class="addl" data-act="task-new" data-day="${d}" data-scope="${newScope('kalender')}">${icon('plus')}<span>Aufgabe</span></button></div></div>`;
    })}</section>
    <div class="wrap cols two">
      <section data-drop=""><h2>Aufgaben der Woche</h2>
        <form class="quick" data-form="q-task"><input id="q-task" name="t" placeholder="Was steht an?" aria-label="Neue Aufgabe" autocomplete="off" enterkeyhint="done"><button class="btn pri" aria-label="Aufgabe hinzufügen">${icon('plus')}</button></form>
        ${pool.length ? html`<ul class="tasks">${pool.map((i) => taskRow(i))}</ul>` : html`<p class="hint">Alles hat einen Tag. Neues landet erst hier und kommt je nach Energie in den Plan.</p>`}
        <div class="sub"><h3>Typische Aufgaben</h3><button class="lnk" data-act="tpl-edit">Bearbeiten</button></div>
        <div class="chips">${(tpl.length ? tpl.map((i) => [i.data.title, i.data.effort, i.id]) : tab === 'shared' ? [] : IDEAS).map(([t, e, id]) => html`<button class="chip" data-act="tpl-add" data-t="${t}" data-e="${e}" data-id="${id || ''}" ${raw(has(t) ? 'disabled' : '')}>${icon(has(t) ? 'check' : 'plus')}${t}</button>`)}</div>
        ${tpl.length > 1 && !tpl.every((i) => has(i.data.title)) ? btn('tpl-all', 'Alle für diese Woche', 'repeat', 'ghost') : ''}</section>
      <section><h2>Notizen für den Kalender</h2>
        <form class="quick" data-form="q-note"><input id="q-note" name="t" placeholder="z. B. Do 18 Uhr Zahnarzt" aria-label="Neue Notiz" autocomplete="off" enterkeyhint="done"><button class="btn pri" aria-label="Notiz hinzufügen">${icon('plus')}</button></form>
        ${notes.length ? html`<ul class="notes">${notes.map((i) => { const p = parseWhen(i.data.text, week, now); return html`<li class="${i.data.done ? 'done' : ''}"><button class="tx" data-act="note-edit" data-id="${i.id}"><b>${i.data.text}</b><small>${i.data.done ? html`<span>steht im Kalender</span>` : p.found ? html`<span>${p.date ? dShort(p.date) : 'Tag offen'}${p.start ? `, ${p.start}` : ''}</span>` : ''}${by(i)}</small></button>${!i.data.done && html`<button class="btn" data-act="note-cal" data-id="${i.id}">${icon('calendar-plus')}<span>Eintragen</span></button>`}</li>`; })}</ul>` : html`<p class="hint">Schreib einfach drauflos. Tag und Uhrzeit erkenne ich, mit „Eintragen“ wird daraus ein Termin.</p>`}</section>
    </div>`;
}
on({
  day: (el) => { ui.sel = el.dataset.d; S.changed(); },
  'tpl-add': (el) => quickTask(el.dataset.t, { effort: +el.dataset.e }, el.dataset.id ? S.get(el.dataset.id).scope : newScope('kalender')),
  'tpl-all': () => { const have = weekTasks(ui.week).map((i) => i.t.title); for (const i of S.all('template', tabOf('kalender'))) if (!have.includes(i.data.title)) quickTask(i.data.title, { effort: i.data.effort }, i.scope); },
  'tpl-edit': () => tplSheet(),
  'tpl-del': (el) => { S.remove(el.dataset.id); tplSheet(); },
  'note-cal': (el) => {
    const i = S.get(el.dataset.id), p = parseWhen(i.data.text, ui.week, today());
    eventSheet(null, { title: p.title, date: p.date || ui.day || today(), start: p.start, end: p.end, allDay: !!p.date && !p.start, x: { scope: i.scope } }, (id) => S.patch(i.id, { done: true, event: id }));
  },
  'note-edit': (el) => {
    const i = S.get(el.dataset.id);
    sheet({ title: 'Notiz', body: html`${f.area('text', 'Text', i.data.text)}${scopeField(i)}`, extra: html`${btn('note-del', 'Löschen', 'trash-2', 'ghost', { id: i.id })}${btn('note-task', 'Zur Aufgabe', 'list-todo', 'ghost', { id: i.id })}`, onSave: (d) => { if (d.text.trim()) S.patch(i.id, { text: d.text.trim() }, { scope: d.scope }); } });
  },
  'note-del': (el) => drop(el.dataset.id, 'Notiz gelöscht'),
  'note-task': (el) => { const i = S.get(el.dataset.id), p = parseWhen(i.data.text, ui.week, today()); quickTask(p.title, {}, i.scope); S.remove(i.id); closeSheet(); toast('Ist jetzt eine Aufgabe'); },
});
onForm({
  'q-task': (d) => { if (d.t.trim()) quickTask(d.t.trim(), {}, newScope('kalender')); },
  'q-note': (d) => { if (d.t.trim()) S.put('wnote', { text: d.t.trim(), week: ui.week }, newScope('kalender')); },
});
function tplSheet() {
  const tab = tabOf('kalender'), list = S.all('template', tab);
  sheet({
    title: 'Typische Aufgaben', save: 'Hinzufügen',
    body: html`<p class="hint">Dinge, die fast jede Woche anfallen. Ein Tipp holt sie in die Woche.</p>${list.length ? html`<ul class="plain">${list.map((i) => html`<li><span>${i.data.title} ${by(i)}</span><button type="button" class="ibtn" data-act="tpl-del" data-id="${i.id}" aria-label="${i.data.title} entfernen">${icon('trash-2')}</button></li>`)}</ul>` : ''}
      ${f.text('title', 'Neue typische Aufgabe', '', 'maxlength="120"')}${f.seg('effort', 'Wie anstrengend?', 2, [[1, 'leicht'], [2, 'mittel'], [3, 'anstrengend']])}${scopeField(null, newScope('kalender'))}`,
    onSave: (d) => {
      if (!d.title.trim()) throw new Error('Bitte einen Titel eingeben.');
      if (!S.all('template').length && d.scope === 'private') IDEAS.forEach(([title, effort]) => S.put('template', { title, effort }));
      S.put('template', { title: d.title.trim(), effort: +d.effort }, d.scope); tplSheet(); return false;
    },
  });
}
