// Bausteine: Icons, Dialog, Hinweis, Reiter, Autor-Schild, Formularfelder
import { html, raw, esc, okImg } from './util.js';
import { ICONS } from './icons.js';
import * as S from './store.js';
import { EFFORT, LEVELS } from './planner.js';

export const icon = (n) => raw(`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`);
export const actions = {}, forms = {}, changes = {};
export const on = (o) => Object.assign(actions, o);
export const onForm = (o) => Object.assign(forms, o);
export const onChange = (o) => Object.assign(changes, o);

export const ui = { route: 'home', tab: {}, week: null, month: null, sel: null, day: null, moves: null, demo: false };
export const tabOf = (view, def = 'alle') => ui.tab[view] || def;
export const newScope = (view, def) => (tabOf(view, def) === 'shared' ? 'shared' : 'private');
const pair = () => S.partner() ? html`<i class="duo" style="--a:${S.kv.me.color};--b:${S.partner().color}"></i>` : icon('users');
export const tabs = (view, { alle = true, shared = 'Gemeinsam', priv = 'Privat' } = {}) => {
  const cur = tabOf(view, alle ? 'alle' : 'shared');
  const b = (v, l, i) => html`<button role="tab" aria-selected="${cur === v}" data-act="tab" data-view="${view}" data-v="${v}">${i}${l}</button>`;
  return html`<div class="tabs" role="tablist">${alle && b('alle', 'Alle', '')}${b('shared', shared, pair())}${b('private', priv, icon('lock'))}</div>`;
};
on({ tab: (el) => { ui.tab[el.dataset.view] = el.dataset.v; S.changed(); } });

/** Wer hat das geschrieben? Nur bei Gemeinsamem. */
export const by = (i) => i.scope === 'shared' ? html`<span class="by" style="--c:${S.person(i.by).color}">${S.person(i.by).name || 'Ich'}</span>` : '';
export const tone = (i) => raw(`style="--c:${esc(S.person(i.by).color)}"`);
export const dots = (n) => html`<span class="eff" title="${EFFORT[n]}" aria-label="${EFFORT[n]}">${[1, 2, 3].map((k) => html`<i class="${k <= n ? 'on' : ''}"></i>`)}</span>`;
export const empty = (t, btn) => html`<div class="empty"><p>${t}</p>${btn || ''}</div>`;
export const img = (src, alt = '') => okImg(src) ? html`<img src="${src}" alt="${alt}" loading="lazy">` : '';
export const btn = (act, label, ic, cls = '', data = {}) => html`<button type="button" class="btn ${cls}" data-act="${act}" ${raw(Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' '))}>${ic && icon(ic)}${label}</button>`;
export const energyPick = (date, lvl) => html`<div class="energy" role="group" aria-label="Energie">${LEVELS.map((l) => html`<button type="button" data-act="energy" data-date="${date}" data-v="${l.v}" aria-pressed="${lvl === l.v}"><span class="cell">${[5, 4, 3, 2, 1].map((k) => html`<i class="${k <= l.v ? 'on' : ''}"></i>`)}</span>${l.name}</button>`)}</div>`;

// Formularfelder
export const f = {
  text: (n, l, v = '', x = '') => html`<label class="fld"><span>${l}</span><input id="f-${n}" name="${n}" value="${v}" autocomplete="off" ${raw(x)}></label>`,
  area: (n, l, v = '', rows = 3) => html`<label class="fld"><span>${l}</span><textarea id="f-${n}" name="${n}" rows="${rows}">${v}</textarea></label>`,
  select: (n, l, v, opts, x = '') => html`<label class="fld"><span>${l}</span><select id="f-${n}" name="${n}" ${raw(x)}>${opts.map(([k, t]) => html`<option value="${k}" ${raw(String(k) === String(v ?? '') ? 'selected' : '')}>${t}</option>`)}</select></label>`,
  check: (n, l, v) => html`<label class="chk"><input type="checkbox" id="f-${n}" name="${n}" ${raw(v ? 'checked' : '')}><span>${l}</span></label>`,
  seg: (n, l, v, opts) => html`<fieldset class="fld"><legend>${l}</legend><div class="seg">${opts.map(([k, t]) => html`<label><input type="radio" name="${n}" value="${k}" ${raw(String(k) === String(v ?? '') ? 'checked' : '')}><span>${t}</span></label>`)}</div></fieldset>`,
  row: (...a) => html`<div class="row">${a}</div>`,
};
/** Privat/Gemeinsam. Umstellen darf nur, wer es angelegt hat. */
export const scopeField = (i, def = 'private') => i && i.by !== S.myId()
  ? html`<input type="hidden" name="scope" value="${i.scope}"><p class="hint">Gemeinsam, angelegt von ${S.person(i.by).name}.</p>`
  : f.seg('scope', 'Für wen?', i?.scope || def, [['private', 'Nur ich'], ['shared', S.partner() ? 'Wir beide' : 'Gemeinsam']]);

const dlg = () => document.getElementById('sheet');
let submit = null;
/** Dialog öffnen. onSave bekommt die Formulardaten; gibt es false zurück, bleibt der Dialog offen. */
export function sheet({ title, body, onSave, save = 'Speichern', extra = '' }) {
  const d = dlg(); submit = onSave;
  d.innerHTML = html`<form id="sheet-form" method="dialog" novalidate><header><h2>${title}</h2><button type="button" class="ibtn" data-act="close" aria-label="Schließen">${icon('x')}</button></header>
    <div class="sbody">${body}<p class="err" id="sheet-err" role="alert" hidden></p></div>
    <footer>${extra}<span class="grow"></span>${onSave && html`<button class="btn pri" type="submit">${save}</button>`}</footer></form>`.s;
  if (!d.open) d.showModal();
  if (matchMedia('(hover:hover)').matches) d.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),textarea')?.focus();
}
export const closeSheet = () => { const d = dlg(); if (d.open) d.close(); submit = null; };
export const sheetErr = (m) => { const e = document.getElementById('sheet-err'); if (e) { e.textContent = m; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); } };
export async function submitSheet(form) {
  if (!submit) return;
  const b = form.querySelector('[type=submit]'), d = Object.fromEntries(new FormData(form)), fn = submit;
  b.disabled = true;
  try { if ((await fn(d, form)) !== false && submit === fn) closeSheet(); } catch (e) { sheetErr(e.message || 'Das hat nicht geklappt.'); }
  b.disabled = false;
}
on({ close: closeSheet });
export const confirmSheet = (title, text, label, fn) => sheet({ title, body: html`<p>${text}</p>`, save: label, onSave: fn });

let tt = null, undoFn = null;
export function toast(msg, undo) {
  const t = document.getElementById('toast'); undoFn = undo;
  t.innerHTML = html`<span>${msg}</span>${undo && html`<button data-act="undo">Rückgängig</button>`}`.s;
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 3500);
}
on({ undo: () => { document.getElementById('toast').hidden = true; undoFn?.(); undoFn = null; } });
export const drop = (id, msg) => { S.remove(id); closeSheet(); toast(msg, () => S.restore(id)); };

/** Foto verkleinern, damit es in den Abgleich passt */
export async function shrink(file, max = 900) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = () => no(new Error('Dieses Bild kann ich nicht lesen.')); x.src = url; });
    for (let m = max, q = 0.78; ; m *= 0.8, q -= 0.08) {
      const k = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      const s = c.toDataURL('image/jpeg', q);
      if (s.length < 350000 || m < 400) return s;
    }
  } finally { URL.revokeObjectURL(url); }
}
