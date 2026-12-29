import { html, raw, okUrl, today, relDay, diff } from '../util.js';
import * as S from '../store.js';
import { icon, ui, on, onForm, btn, empty, by, sheet, f, scopeField, drop, toast, closeSheet, tone } from '../ui.js';
import { taskRow } from '../tasks.js';
import { eventSheet, eventRow } from '../events.js';
const ICO = [['folder', 'Ordner'], ['graduation-cap', 'Uni'], ['house', 'Zuhause'], ['flag', 'Projekt'], ['smile', 'Freizeit'], ['heart-pulse', 'Gesundheit']];
const SEC = [['task', 'To-dos und Fristen'], ['grade', 'Noten'], ['exam', 'Prüfungen und Termine'], ['note', 'Notizen'], ['link', 'Links']];
export const uniId = () => S.dayId('folder', 'uni');
export const folders = () => S.all('folder').sort((a, b) => a.at.localeCompare(b.at));
export const folderIcon = (i) => ICO.some(([k]) => k === i.data.icon) ? i.data.icon : 'folder';
export const sections = (o) => o.data.sec || (o.data.icon === 'graduation-cap' ? SEC.map((s) => s[0]) : ['task', 'note', 'link']);
const inside = (id, k) => S.all(k).filter((i) => i.data.folder === id).sort((a, b) => b.at.localeCompare(a.at));
export const openTasks = (id) => inside(id, 'task').filter((i) => !i.data.done).sort((a, b) => (a.data.due || '9').localeCompare(b.data.due || '9'));

const gr = (n) => (Math.floor(n * 10 + 1e-6) / 10).toFixed(1).replace('.', ','); // Noten werden abgeschnitten, nicht gerundet
/** Schnitt nach ECTS gewichtet. Unbenotetes und Nichtbestandenes zählt nicht in den Schnitt. */
export function gradeStats(list) {
  const pass = list.filter((i) => typeof i.data.grade === 'number' && i.data.grade <= 4), w = pass.reduce((a, i) => a + (i.data.ects || 0), 0);
  const plain = pass.length && !w, sum = pass.reduce((a, i) => a + i.data.grade * (plain ? 1 : i.data.ects || 0), 0);
  return { avg: pass.length ? gr(sum / (plain ? pass.length : w) ) : null, ects: w + list.filter((i) => i.data.grade === 'b').reduce((a, i) => a + (i.data.ects || 0), 0) };
}
export const gradesOf = (id) => inside(id, 'grade');
export const nextExam = (id) => inside(id, 'event').filter((i) => i.data.start.slice(0, 10) >= today()).sort((a, b) => a.data.start.localeCompare(b.data.start))[0];
const inDays = (d) => { const n = diff(today(), d.slice(0, 10)); return n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`; };

export default {
  title: 'Ordner',
  render(id) {
    const o = S.get(id); if (!o) return html`<div class="wrap">${empty('Diesen Ordner gibt es nicht mehr.', btn('go', 'Zur Startseite', 'house', '', { to: 'home' }))}</div>`;
    const sec = sections(o), P = { task: tasks, grade: grades, exam: exams, note: notes, link: links }, left = ['task', 'exam', 'link'].filter((s) => sec.includes(s)), right = ['grade', 'note'].filter((s) => sec.includes(s));
    const st = gradeStats(gradesOf(id)), ex = nextExam(id), open = openTasks(id).length;
    return html`<header class="top wrap"><div><h1>${o.data.name}</h1><p>${o.scope === 'shared' ? html`Gemeinsamer Ordner ${by(o)}` : 'Nur für dich'}</p></div>${btn('fo-edit', 'Ordner bearbeiten', 'pencil', '', { id })}</header>
    ${sec.includes('grade') ? html`<div class="wrap"><div class="figs four"><div><span>Schnitt</span><b>${st.avg || '–'}</b></div><div><span>ECTS</span><b>${String(st.ects).replace('.', ',')}</b></div><div><span>Offene To-dos</span><b>${open}</b></div><div><span>Nächste Prüfung</span><b>${ex ? inDays(ex.data.start) : '–'}</b></div></div></div>` : ''}
    <div class="wrap cols ${left.length && right.length ? 'two' : 'one'}">${left.length ? html`<section>${left.map((s) => P[s](id))}</section>` : ''}${right.length ? html`<section>${right.map((s) => P[s](id))}</section>` : ''}</div>`;
  },
};
const tasks = (id) => { const l = inside(id, 'task').sort((a, b) => !!a.data.done - !!b.data.done || (a.data.due || '9').localeCompare(b.data.due || '9')); return html`<div class="part"><h2>To-dos und Fristen</h2>
  <form class="quick" data-form="fo-task" data-id="${id}"><input id="fo-task" name="t" placeholder="Neues To-do" aria-label="Neues To-do" autocomplete="off" enterkeyhint="done"><button class="btn pri" aria-label="Hinzufügen">${icon('plus')}</button></form>
  ${l.length ? html`<ul class="tasks">${l.map((i) => taskRow(i, { showDay: true, inFolder: true }))}</ul>` : html`<p class="hint">Tippe ein To-do an, um eine Frist zu setzen oder es in die Woche zu holen.</p>`}</div>`; };
const exams = (id) => { const l = inside(id, 'event').filter((i) => i.data.end.slice(0, 10) >= today() || i.data.repeat).sort((a, b) => a.data.start.localeCompare(b.data.start)); return html`<div class="part"><div class="sub"><h2>Prüfungen und Termine</h2>${btn('fo-exam', 'Termin', 'plus', '', { id })}</div>
  ${l.length ? html`<ul class="evs">${l.map((i) => html`${!i.data.repeat && html`<li class="dl">${relDay(i.data.start.slice(0, 10))}, ${inDays(i.data.start)}</li>`}${eventRow({ ...i.data, id: i.id, scope: i.scope, by: i.by }, i.data.start.slice(0, 10))}`)}</ul>` : html`<p class="hint">Was du hier einträgst, steht auch im Kalender.</p>`}</div>`; };
const grades = (id) => {
  const l = gradesOf(id), sems = [...new Set(l.map((i) => i.data.sem || 0))].sort((a, b) => b - a), show = (g) => (g === 'b' ? 'best.' : g == null ? 'offen' : String(g.toFixed(1)).replace('.', ','));
  return html`<div class="part"><div class="sub"><h2>Noten</h2>${btn('gr-new', 'Note', 'plus', '', { id })}</div>${l.length ? sems.map((s) => { const x = l.filter((i) => (i.data.sem || 0) === s).sort((a, b) => a.data.name.localeCompare(b.data.name, 'de')), st = gradeStats(x); return html`<h3 class="sem"><span>${s ? `${s}. Semester` : 'Ohne Semester'}</span>${st.avg && html`<span>Schnitt ${st.avg}</span>`}</h3><ul class="plain grades">${x.map((i) => html`<li><button data-act="gr-edit" data-id="${i.id}"><span><b>${i.data.name}</b><small>${i.data.ects ? `${String(i.data.ects).replace('.', ',')} ECTS` : ''} ${by(i)}</small></span><b class="g ${i.data.grade == null ? 'open' : i.data.grade > 4 ? 'fail' : ''}">${show(i.data.grade)}</b></button></li>`)}</ul>`; }) : html`<p class="hint">Trag deine Module ein, auch die ohne Note. Der Schnitt rechnet nach ECTS.</p>`}</div>`;
};
const notes = (id) => { const l = inside(id, 'note'); return html`<div class="part"><div class="sub"><h2>Notizen</h2>${btn('no-new', 'Notiz', 'plus', '', { folder: id })}</div>
  ${l.length ? html`<div class="sticky">${l.map((i) => html`<button class="note" ${tone(i)} data-act="no-open" data-id="${i.id}">${i.data.title && html`<b>${i.data.title}</b>`}<p>${i.data.text}</p>${by(i)}</button>`)}</div>` : html`<p class="hint">Noch keine Notizen.</p>`}</div>`; };
const links = (id) => { const l = inside(id, 'link'); return html`<div class="part"><h2>Links</h2><form class="quick" data-form="fo-link" data-id="${id}"><input id="fo-link" name="t" placeholder="Adresse einfügen" aria-label="Neuer Link" inputmode="url" autocomplete="off" autocapitalize="off"><button class="btn pri" aria-label="Link hinzufügen">${icon('plus')}</button></form>
  ${l.length ? html`<ul class="plain">${l.map((i) => html`<li><a href="${okUrl(i.data.url) || '#'}" target="_blank" rel="noopener noreferrer">${icon('link')}${i.data.title}</a>${by(i)}<button class="ibtn" data-act="link-del" data-id="${i.id}" aria-label="Link löschen">${icon('trash-2')}</button></li>`)}</ul>` : ''}</div>`; };

function folderSheet(o) {
  const cur = o ? sections(o) : ['task', 'note', 'link'];
  sheet({
    title: o ? 'Ordner bearbeiten' : 'Neuer Ordner', save: o ? 'Speichern' : 'Anlegen',
    body: html`${f.text('name', 'Name', o?.data.name, 'maxlength="40"')}${f.seg('icon', 'Symbol', o?.data.icon || 'folder', ICO.map(([k, l]) => [k, html`${icon(k)}<span class="vh">${l}</span>`]))}
      <fieldset class="fld"><legend>Was soll drin sein?</legend><div class="seg">${SEC.map(([k, l]) => html`<label><input type="checkbox" name="s-${k}" ${raw(cur.includes(k) ? 'checked' : '')}><span>${l}</span></label>`)}</div></fieldset>${scopeField(o)}`,
    extra: o && o.by === S.myId() ? btn('fo-del', 'Löschen', 'trash-2', 'ghost', { id: o.id }) : '',
    onSave: (d) => {
      const name = d.name.trim(); if (!name) throw new Error('Bitte einen Namen eingeben.');
      const sec = SEC.map((s) => s[0]).filter((k) => d['s-' + k]); if (!sec.length) throw new Error('Bitte mindestens einen Bereich wählen.');
      if (o) {
        S.patch(o.id, { name, icon: d.icon, sec }, { scope: d.scope });
        // Inhalte folgen dem Ordner. Umstellen kann jeder nur, was er selbst angelegt hat. Termine behalten ihren Kalender.
        for (const i of [...S.items.values()]) if (i.data.folder === o.id && i.kind !== 'event' && i.scope !== d.scope && i.by === S.myId()) S.patch(i.id, {}, { scope: d.scope });
      } else ui.go(`ordner/${S.put('folder', { name, icon: d.icon, sec }, d.scope).id}`);
    },
  });
}
function noteSheet(i, folder) {
  sheet({ title: i ? 'Notiz' : 'Neue Notiz', body: html`${f.text('title', 'Titel', i?.data.title)}${f.area('text', 'Text', i?.data.text, 8)}`, extra: i ? btn('no-del', 'Löschen', 'trash-2', 'ghost', { id: i.id }) : '',
    onSave: (d) => { if (!d.title.trim() && !d.text.trim()) throw new Error('Die Notiz ist noch leer.'); if (i) S.patch(i.id, d); else S.put('note', { ...d, folder }, S.get(folder).scope); } });
}
function gradeSheet(i, folder) {
  const g = i?.data || { sem: Math.max(0, ...gradesOf(folder).map((x) => x.data.sem || 0)) || 1 }, num = (s) => parseFloat(String(s).replace(',', '.'));
  sheet({
    title: i ? 'Note' : 'Neue Note',
    body: html`${f.text('name', 'Modul oder Fach', g.name, 'maxlength="80"')}${f.row(f.text('grade', 'Note, leer = noch offen', typeof g.grade === 'number' ? g.grade.toFixed(1).replace('.', ',') : '', 'inputmode="decimal" placeholder="1,7"'), f.text('ects', 'ECTS', g.ects ? String(g.ects).replace('.', ',') : '', 'inputmode="decimal" placeholder="5"'))}
      ${f.check('pass', 'Unbenotet bestanden', g.grade === 'b')}${f.select('sem', 'Semester', g.sem || 0, [[0, 'Ohne'], ...Array.from({ length: 14 }, (_, n) => [n + 1, `${n + 1}. Semester`])])}`,
    extra: i ? btn('gr-del', 'Löschen', 'trash-2', 'ghost', { id: i.id }) : '',
    onSave: (d) => {
      if (!d.name.trim()) throw new Error('Bitte ein Modul eingeben.');
      const v = d.pass ? 'b' : d.grade.trim() ? num(d.grade) : null, e = d.ects.trim() ? num(d.ects) : 0;
      if (typeof v === 'number' && !(v >= 1 && v <= 5)) throw new Error('Die Note muss zwischen 1,0 und 5,0 liegen.');
      if (!(e >= 0 && e <= 60)) throw new Error('Die ECTS passen so nicht.');
      const data = { name: d.name.trim(), grade: v, ects: e, sem: +d.sem };
      if (i) S.patch(i.id, data); else S.put('grade', { ...data, folder }, S.get(folder).scope);
    },
  });
}
on({
  'fo-new': () => folderSheet(), 'fo-edit': (el) => folderSheet(S.get(el.dataset.id)),
  'fo-del': (el) => {
    const id = el.dataset.id, kids = [...S.items.values()].filter((i) => !i.deleted && i.data.folder === id && i.kind !== 'event').map((i) => i.id), all = [id, ...kids];
    all.forEach((x) => S.remove(x)); closeSheet(); ui.go('home'); toast(kids.length ? `Ordner mit ${kids.length} Einträgen gelöscht, Termine bleiben` : 'Ordner gelöscht', () => { all.forEach((x) => S.restore(x)); ui.go(`ordner/${id}`); });
  },
  'fo-exam': (el) => { const o = S.get(el.dataset.id); eventSheet(null, { date: today(), start: '09:00', end: '10:30', x: { scope: o.scope }, data: { folder: o.id } }); },
  'gr-new': (el) => gradeSheet(null, el.dataset.id), 'gr-edit': (el) => gradeSheet(S.get(el.dataset.id)), 'gr-del': (el) => drop(el.dataset.id, 'Note gelöscht'),
  'no-new': (el) => noteSheet(null, el.dataset.folder), 'no-open': (el) => noteSheet(S.get(el.dataset.id)),
  'no-del': (el) => drop(el.dataset.id, 'Notiz gelöscht'), 'link-del': (el) => drop(el.dataset.id, 'Link gelöscht'),
});
onForm({
  'fo-task': (d, el) => { const o = S.get(el.dataset.id); if (d.t.trim()) S.put('task', { title: d.t.trim(), effort: 2, folder: o.id }, o.scope); },
  'fo-link': (d, el) => { const o = S.get(el.dataset.id), url = okUrl(d.t.trim()); if (!d.t.trim()) return; if (!url) return toast('Das sieht nicht nach einer Adresse aus.'); const u = new URL(url); S.put('link', { url, title: (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, '').slice(0, 60), folder: o.id }, o.scope); },
});
