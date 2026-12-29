import { html, raw, okImg, monday, today } from '../util.js';
import * as S from '../store.js';
import { icon, tabs, tabOf, newScope, ui, on, onChange, btn, empty, by, sheet, f, scopeField, drop, img, shrink, sheetErr, toast, tone } from '../ui.js';
import { quickTask } from '../tasks.js';
const AREAS = ['Wir', 'Uni', 'Arbeit', 'Körper', 'Reisen', 'Zuhause', 'Geld', 'Freude'];
const YEAR = 2027;
export default {
  title: 'Vision 2027',
  render() {
    const tab = tabOf('vision', 'shared'), list = S.all('vision', tab).sort((a, b) => b.at.localeCompare(a.at));
    const goals = list.filter((i) => i.data.type === 'ziel'), done = goals.filter((i) => i.data.done).length;
    return html`<header class="top wrap"><div><h1>Vision ${YEAR}</h1><p>${tab === 'shared' ? 'Was wir zusammen wollen' : 'Was ich für mich will'}${goals.length ? `, ${done} von ${goals.length} Zielen geschafft` : ''}</p></div>${tabs('vision', { alle: false, shared: 'Gemeinsame Ziele', priv: 'Meine Ziele' })}</header>
    <div class="wrap"><div class="btns">${btn('vis-new', 'Bild', 'image', 'pri', { type: 'bild' })}${btn('vis-new', 'Ziel', 'target', 'pri', { type: 'ziel' })}${btn('vis-new', 'Satz', 'quote', 'pri', { type: 'satz' })}</div>
    ${list.length ? html`<div class="vb">${list.map(card)}</div>` : empty(tab === 'shared' ? 'Euer Board ist noch leer. Fangt mit einem Foto von einem Ort an, an den ihr wollt.' : 'Dein Board ist noch leer. Womit soll 2027 anfangen?')}</div>`;
  },
};
const card = (i) => {
  const v = i.data, st = v.steps || [], n = st.filter((s) => s.done).length;
  const foot = html`<footer>${v.area && html`<span>${v.area}</span>`}${by(i)}</footer>`;
  if (v.type === 'satz') return html`<article class="vc satz" ${tone(i)}><button data-act="vis-open" data-id="${i.id}"><b>${v.title}</b></button>${foot}</article>`;
  return html`<article class="vc ${v.done ? 'won' : ''}" ${tone(i)}><button data-act="vis-open" data-id="${i.id}">${img(v.img)}<b>${v.title}</b>${v.text && html`<p>${v.text}</p>`}</button>
    ${st.length ? html`<div class="prog" role="img" aria-label="${n} von ${st.length} Schritten"><i style="width:${n / st.length * 100}%"></i></div><ul class="steps">${st.map((s, k) => html`<li><button role="checkbox" aria-checked="${!!s.done}" class="${s.done ? 'on' : ''}" data-act="vis-step" data-id="${i.id}" data-k="${k}"><span class="box">${icon('check')}</span>${s.t}</button>${!s.done && html`<button class="ibtn" data-act="vis-week" data-id="${i.id}" data-k="${k}" aria-label="${s.t} in diese Woche übernehmen" title="In diese Woche">${icon('list-todo')}</button>`}</li>`)}</ul>` : ''}${foot}</article>`;
};
let pic = null;
function visSheet(i, type) {
  const v = i?.data || { type }; pic = okImg(v.img);
  const t = v.type;
  sheet({
    title: i ? 'Bearbeiten' : { bild: 'Neues Bild', ziel: 'Neues Ziel', satz: 'Neuer Satz' }[t],
    body: html`${t === 'satz' ? f.area('title', 'Dein Satz', v.title) : f.text('title', t === 'ziel' ? 'Was ist das Ziel?' : 'Titel', v.title, 'maxlength="160"')}
      ${t !== 'satz' && html`<div class="pic" id="pic">${pic ? html`<img src="${pic}" alt="">` : ''}</div><label class="btn file">${icon('image')}Foto wählen<input type="file" id="vis-file" accept="image/*" data-change="vis-file"></label>`}
      ${t === 'ziel' && html`${f.area('text', 'Warum ist es dir wichtig?', v.text, 2)}${f.area('steps', 'Schritte, einer pro Zeile', (v.steps || []).map((s) => s.t).join('\n'), 4)}${i && f.check('done', 'Geschafft', v.done)}`}
      ${f.select('area', 'Bereich', v.area, [['', 'Ohne'], ...AREAS.map((a) => [a, a])])}${scopeField(i, newScope('vision', 'shared'))}`,
    extra: i ? btn('vis-del', 'Löschen', 'trash-2', 'ghost', { id: i.id }) : '',
    onSave: (d) => {
      const title = d.title.trim(); if (!title && !pic) throw new Error('Bitte etwas eintragen oder ein Foto wählen.');
      const old = v.steps || [], data = { ...v, title: title || 'Ohne Titel', area: d.area, img: pic };
      if (t === 'ziel') Object.assign(data, { text: d.text, done: !!d.done, steps: d.steps.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => ({ t: s, done: !!old.find((o) => o.t === s)?.done })) });
      if (i) S.patch(i.id, data, { scope: d.scope }); else S.put('vision', data, d.scope);
      ui.tab.vision = d.scope; S.changed();
    },
  });
}
on({
  'vis-new': (el) => visSheet(null, el.dataset.type),
  'vis-open': (el) => visSheet(S.get(el.dataset.id)),
  'vis-del': (el) => drop(el.dataset.id, 'Von der Vision entfernt'),
  'vis-step': (el) => { const i = S.get(el.dataset.id), steps = i.data.steps.map((s, k) => (k === +el.dataset.k ? { ...s, done: !s.done } : s)); S.patch(i.id, { steps, done: steps.every((s) => s.done) }); },
  'vis-week': (el) => { const i = S.get(el.dataset.id), t = i.data.steps[+el.dataset.k].t; const x = quickTask(t, { week: monday(today()) }, i.scope); toast('Steht jetzt in dieser Woche', () => S.remove(x.id)); },
});
onChange({ 'vis-file': async (el) => { if (!el.files[0]) return; try { pic = await shrink(el.files[0]); document.getElementById('pic').innerHTML = html`<img src="${okImg(pic)}" alt="">`.s; } catch (e) { sheetErr(e.message); } } });
