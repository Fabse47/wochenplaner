import { html, raw, today, monday, weekDays, add, day, wd } from '../util.js';
import * as S from '../store.js';
import { icon, tabs, tabOf, newScope, ui, on, btn, empty, by, sheet, f, scopeField, drop, tone } from '../ui.js';
const SLOTS = [['ganztags', 'Ganztägig', 'sun-moon'], ['morgens', 'Morgens', 'sunrise'], ['tags', 'Tagsüber', 'sun'], ['abends', 'Abends', 'sunset']];
const DAYS = [['1', 'Mo'], ['2', 'Di'], ['3', 'Mi'], ['4', 'Do'], ['5', 'Fr'], ['6', 'Sa'], ['0', 'So']];
const due = (h, d) => !h.data.days?.length || h.data.days.includes(String(day(d).getDay()));
export const did = (h, d, who = S.myId()) => !!S.get(`check:${h.id}:${who}:${d}`)?.data.on;
export const dueHabits = (d) => S.all('habit').filter((h) => due(h, d)).sort((a, b) => SLOTS.findIndex((s) => s[0] === a.data.slot) - SLOTS.findIndex((s) => s[0] === b.data.slot) || a.at.localeCompare(b.at));
function streak(h) {
  let n = 0, d = today(); if (!did(h, d)) d = add(d, -1);
  for (let k = 0; k < 730; k++, d = add(d, -1)) { if (!due(h, d)) continue; if (!did(h, d)) break; n++; }
  return n;
}
export const habitLine = (h, d) => html`<li class="task ${did(h, d) ? 'done' : ''}" ${tone(h)}><button class="box" role="checkbox" aria-checked="${did(h, d)}" aria-label="${h.data.title}" data-act="hab-check" data-id="${h.id}" data-d="${d}">${icon('check')}</button><button class="tx" data-act="hab-edit" data-id="${h.id}"><b>${h.data.title}</b><small>${icon(SLOTS.find((s) => s[0] === h.data.slot)?.[2] || 'sun')}${by(h)}${S.partner() && h.scope === 'shared' && did(h, d, S.partner().id) && html`<span>${S.partner().name} hat's geschafft</span>`}</small></button></li>`;
export default {
  title: 'Routinen und Habits',
  render() {
    const tab = tabOf('routinen'), list = S.all('habit', tab), now = today(), days = weekDays(monday(now)), p = S.partner();
    const t = list.filter((h) => due(h, now)), ok = t.filter((h) => did(h, now)).length;
    return html`<header class="top wrap"><div><h1>Routinen und Habits</h1><p>${t.length ? `Heute ${ok} von ${t.length} geschafft` : 'Kleine Dinge, die wiederkommen'}</p></div>${tabs('routinen')}</header>
    <div class="wrap">${list.length ? SLOTS.map(([k, l, ic]) => { const s = list.filter((h) => (h.data.slot || 'tags') === k).sort((a, b) => a.at.localeCompare(b.at)); return s.length ? html`<section class="slot"><h2>${icon(ic)}${l}</h2>${s.map((h) => html`<div class="habit" ${tone(h)}><button class="tx" data-act="hab-edit" data-id="${h.id}"><b>${h.data.title}</b><small>${streak(h) > 1 && html`<span>${streak(h)} Mal in Folge</span>`}${by(h)}</small></button>
        <div class="hw">${days.map((d) => html`<button data-act="hab-check" data-id="${h.id}" data-d="${d}" role="checkbox" aria-checked="${did(h, d)}" aria-label="${h.data.title}, ${wd(d)}" ${raw(d > now || !due(h, d) ? 'disabled' : '')} class="${d === now ? 'now' : ''}"><span>${wd(d)}</span><i>${icon('check')}</i>${p && h.scope === 'shared' && html`<u class="${did(h, d, p.id) ? 'on' : ''}" style="--c:${p.color}" title="${p.name}"></u>`}</button>`)}</div></div>`)}</section>` : ''; }) : empty('Noch keine Routine. Eine kleine reicht für den Anfang, etwa ein Glas Wasser nach dem Aufstehen.')}
      ${btn('hab-new', 'Neue Routine', 'plus', 'pri')}</div>`;
  },
};
function habSheet(h) {
  sheet({
    title: h ? 'Routine' : 'Neue Routine',
    body: html`${f.text('title', 'Was?', h?.data.title, 'maxlength="100"')}${f.seg('slot', 'Wann am Tag?', h?.data.slot || 'morgens', SLOTS.map(([k, l]) => [k, l]))}
      <fieldset class="fld"><legend>An welchen Tagen?</legend><div class="seg">${DAYS.map(([k, l]) => html`<label><input type="checkbox" name="d${k}" ${raw(!h?.data.days?.length || h.data.days.includes(k) ? 'checked' : '')}><span>${l}</span></label>`)}</div></fieldset>${scopeField(h, newScope('routinen'))}`,
    extra: h ? btn('hab-del', 'Löschen', 'trash-2', 'ghost', { id: h.id }) : '',
    onSave: (d) => {
      if (!d.title.trim()) throw new Error('Bitte einen Titel eingeben.');
      const days = DAYS.map((x) => x[0]).filter((k) => d['d' + k]); if (!days.length) throw new Error('Bitte mindestens einen Tag wählen.');
      const data = { title: d.title.trim(), slot: d.slot, days: days.length === 7 ? [] : days };
      if (h) S.patch(h.id, data, { scope: d.scope }); else S.put('habit', data, d.scope);
    },
  });
}
on({
  'hab-new': () => habSheet(), 'hab-edit': (el) => habSheet(S.get(el.dataset.id)), 'hab-del': (el) => drop(el.dataset.id, 'Routine gelöscht'),
  'hab-check': (el) => { const h = S.get(el.dataset.id), d = el.dataset.d; S.put('check', { on: !did(h, d) }, h.scope, S.dayId('check', d, h.id)); },
});
