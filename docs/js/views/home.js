// Startseite: Landschaft oben, darunter frei anordenbare Kacheln
import { html, raw, today, monday, add, relDay, diff, okImg, eur, fmt } from '../util.js';
import * as S from '../store.js';
import { icon, energyPick, btn, by, ui, on, sheet, dots } from '../ui.js';
import { weekTasks } from '../tasks.js';
import { eventsBetween, onDay, evStyle } from '../events.js';
import { dueHabits, did } from './routinen.js';
import { folders, folderIcon, uniId, sections, openTasks, gradeStats, gradesOf, nextExam } from './ordner.js';
import { metrics, metricHead, line, healthVal, nf } from './health.js';
import * as G from '../garmin.js';
import { entry, entries } from './tagebuch.js';
import { mountSky, paint, SEASONS, season } from '../sky.js';

const BASE = { energie: ['Energie', 'battery', ['m']], heute: ['Aufgaben heute', 'list-todo', ['l', 'm']], kalender: ['Kalender', 'calendar-days', ['s', 'm', 'l']], tagebuch: ['Tagebuch', 'book-open', ['s', 'm']], vision: ['Vision 2027', 'sparkles', ['s', 'm', 'l']],
  routinen: ['Routinen', 'repeat', ['m', 's', 'l']], health: ['Health', 'heart-pulse', ['s', 'm']], finanzen: ['Finanzen', 'wallet', ['s', 'm']], neu: ['Neu', 'users', ['m', 'l']] };
const ITEM = { folder: ['s', 'm'], metric: ['s', 'm'], saving: ['s', 'm'], vision: ['s', 'm', 'l'] };
const layId = () => S.dayId('layout', 'home');
const item = (k) => k.startsWith('i:') ? S.get(k.slice(2)) : null;
const sizes = (k) => BASE[k]?.[2] || ITEM[item(k)?.kind] || ['s'];
/** Reihenfolge und Größen. Neue Ordner und Rubriken kommen von selbst dazu, bis man sie entfernt. */
function layout() {
  const l = S.get(layId())?.data, off = new Set(l?.off || []), uni = `i:${uniId()}`;
  const list = (l?.tiles || [['energie', 'm'], ['heute', 'l'], ['kalender', 's'], [uni, 's'], ['tagebuch', 's'], ['vision', 's'], ['routinen', 'm'], ['health', 's'], ['finanzen', 's']]).filter(([k]) => BASE[k] || item(k));
  const has = new Set(list.map((x) => x[0]));
  for (const k of [...folders(), ...metrics()].map((i) => `i:${i.id}`)) if (!has.has(k) && !off.has(k)) list.push([k, 's']);
  if (S.partner() && !has.has('neu') && !off.has('neu')) list.push(['neu', 'm']);
  return { list: list.map(([k, s]) => [k, sizes(k).includes(s) ? s : sizes(k)[0]]), off: [...off] };
}
const store = (list, off) => S.put('layout', { tiles: list, off }, 'private', layId());

const row = (i) => html`<li class="${i.t.done ? 'done' : ''}" style="--c:${S.person(i.by).color}"><button class="box" role="checkbox" aria-checked="${!!i.t.done}" aria-label="${i.t.title} erledigt" data-act="task-done" data-id="${i.id}">${icon('check')}</button><button class="tt" data-act="task-edit" data-id="${i.id}">${i.t.title}</button></li>`;
const ev = (e, d) => html`<li class="te" ${evStyle(e)}><time>${d && e.start.slice(0, 10) !== today() ? relDay(e.start.slice(0, 10)).replace(/,.*/, '') : ''} ${e.allDay ? '' : e.start.slice(11, 16)}</time><span>${e.title}</span></li>`;
const ring = (a, b) => html`<span class="ring" style="--p:${b ? a / b * 100 : 0}%"><b>${a}<small>/${b}</small></b></span>`;
const NAMES = { task: 'Aufgabe', event: 'Termin', vision: 'Vision', folder: 'Ordner', note: 'Notiz', link: 'Link', habit: 'Routine', wnote: 'Notiz', money: 'Finanzen', saving: 'Sparziel', grade: 'Note' };

const T = {
  energie: () => ({ to: 'kalender', body: html`<div class="up">${energyPick(today(), S.energyOf(today()))}</div>`, title: 'Wie viel Energie hast du heute?' }),
  heute: (s) => {
    const all = weekTasks(monday(today())), l = all.filter((i) => i.t.day === today()), max = s === 'l' ? 5 : 2, open = l.filter((i) => !i.t.done).length, pool = all.filter((i) => !i.t.day && !i.t.done).length;
    return { to: 'kalender', body: l.length ? html`<ul class="tk up">${l.slice(0, max).map(row)}</ul>${l.length > max && html`<small>und ${l.length - max} weitere</small>`}${s === 'l' && l.length < 4 ? html`<ul class="tev">${onDay(eventsBetween(today(), today()), today()).slice(0, 4 - l.length).map((e) => ev(e))}</ul>` : ''}` : html`<p>${pool ? `Nichts für heute. ${pool === 1 ? 'Eine Aufgabe wartet' : `${pool} Aufgaben warten`} noch in der Woche.` : 'Heute ist nichts eingeplant.'}</p>`, title: open ? `Heute, noch ${open}` : l.length ? 'Heute, alles geschafft' : 'Heute', foot: html`<button class="tplus up" data-act="task-new" data-day="${today()}" aria-label="Aufgabe für heute">${icon('plus')}</button>` };
  },
  kalender: (s) => {
    const n = today(), e = eventsBetween(n, add(n, 14)), t = new Date(), hm = `${n}T${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`, next = e.filter((x) => (x.allDay ? x.end.slice(0, 10) >= n : x.end > hm)), max = { s: 1, m: 3, l: 7 }[s];
    return { to: 'kalender', cls: 'white', title: null, body: html`<div class="cd ${s}"><div class="date"><b>${fmt(n, { weekday: 'long' })}</b><strong>${+n.slice(8)}</strong></div>${next.length ? html`<ul>${next.slice(0, max).map((x) => ev(x, true))}</ul>` : html`<p>Nichts vor</p>`}</div>` };
  },
  tagebuch: (s) => { const e = entry(today()), m = entries().filter((x) => x.date.startsWith(today().slice(0, 7))).length; return { to: 'tagebuch', cls: 'acc', body: html`<strong class="q">${e ? 'Für heute geschrieben' : 'Wie war dein Tag?'}</strong>${m > 0 && html`<small>${m === 1 ? '1 Eintrag' : `${m} Einträge`} im ${fmt(today(), { month: 'long' })}</small>`}` }; },
  vision: () => { const v = S.all('vision'), p = v.filter((i) => okImg(i.data.img)), l = p.length ? p : v, i = l.length ? l[Math.abs(diff('2026-01-01', today())) % l.length] : null; return i ? { ...visTile(i), to: 'vision' } : { to: 'vision', cls: 'deep', body: html`<strong class="q">Womit fängt 2027 an?</strong>` }; },
  routinen: (s) => { const h = dueHabits(today()), n = h.filter((x) => did(x, today())).length, max = s === 'l' ? 6 : 2; return { to: 'routinen', body: html`<div class="ro">${ring(n, h.length)}${s !== 's' && html`<ul class="tk up">${[...h].sort((a, b) => did(a, today()) - did(b, today())).slice(0, max).map((x) => html`<li class="${did(x, today()) ? 'done' : ''}" style="--c:${S.person(x.by).color}"><button class="box" role="checkbox" aria-checked="${did(x, today())}" aria-label="${x.data.title}" data-act="hab-check" data-id="${x.id}" data-d="${today()}">${icon('check')}</button><span class="tt">${x.data.title}</span></li>`)}</ul>`}</div>` }; },
  health: (s) => {
    const d = today(), g = G.dayOf(d), sl = healthVal(d, 'sleep'), w = healthVal(d, 'water'), mv = healthVal(d, 'move');
    const f = [sl != null && [nf(sl), 'Std. Schlaf'], g.steps != null && [nf(g.steps), 'Schritte'], g.battery != null && [nf(g.battery), 'Body Battery'], w != null && [nf(w), 'Gläser Wasser'], mv != null && [nf(mv), 'Min. bewegt']].filter(Boolean).slice(0, s === 's' ? 2 : 4);
    return { to: 'health', cls: 'white', body: f.length ? html`<div class="hf ${s}">${f.map(([b, l]) => html`<div><strong>${b}</strong><small>${l}</small></div>`)}</div>` : html`<p>Heute noch nichts eingetragen</p>` };
  },
  finanzen: (s) => {
    const sc = S.partner() ? 'shared' : 'private', l = S.all('money', sc).filter((i) => i.data.date.startsWith(today().slice(0, 7)) && i.data.type !== 'ein'), sum = l.reduce((a, i) => a + i.data.amount, 0), c = {};
    l.forEach((i) => { c[i.data.cat] = (c[i.data.cat] || 0) + i.data.amount; }); const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { to: 'finanzen', body: html`<div class="fi"><div><strong>${eur(Math.round(sum / 100) * 100).replace(/,00/, '')}</strong><small>${sc === 'shared' ? 'gemeinsam ' : ''}im ${fmt(today(), { month: 'long' })}</small></div>${s === 'm' && top.length ? html`<ul class="mb">${top.map(([k, v]) => html`<li><span>${k}</span><i style="width:${v / top[0][1] * 100}%"></i></li>`)}</ul>` : ''}</div>` };
  },
  neu: (s) => { const p = S.partner(), l = p ? [...S.items.values()].filter((i) => !i.deleted && i.by === p.id && NAMES[i.kind]).sort((a, b) => b.at.localeCompare(a.at)).slice(0, s === 'l' ? 6 : 3) : []; return { cls: 'other', title: p ? `Neu von ${p.name}` : 'Zu zweit', to: p ? 'home' : 'einstellungen', body: l.length ? html`<ul class="nw">${l.map((i) => html`<li><span>${i.data.title || i.data.name || i.data.text || i.data.note || i.data.cat}</span><small>${NAMES[i.kind]}</small></li>`)}</ul>` : html`<p>${p ? 'Gerade nichts Neues' : 'Verbinde dich mit einer zweiten Person'}</p>` }; },
};
function visTile(i) {
  const v = i.data, st = v.steps || [], n = st.filter((x) => x.done).length, im = okImg(v.img);
  if (im) return { to: 'vision', cls: 'photo', title: ' ', body: html`<img src="${im}" alt=""><strong class="q">${v.title}</strong>` };
  return { to: 'vision', cls: 'deep', body: html`<strong class="q">${v.title}</strong>${st.length ? html`<div class="prog"><i style="width:${n / st.length * 100}%"></i></div>` : ''}` };
}
function itemTile(i, s) {
  const d = i.data;
  if (i.kind === 'vision') return visTile(i);
  if (i.kind === 'saving') return { to: 'finanzen', title: d.name, ic: 'piggy-bank', body: html`<div class="fi"><div><strong>${Math.round((d.saved || 0) / d.goal * 100)} %</strong><small>${eur(d.saved || 0)} gespart</small></div></div><div class="prog"><i style="width:${Math.min(100, (d.saved || 0) / d.goal * 100)}%"></i></div>` };
  if (i.kind === 'metric') { const h = metricHead(i); return { to: `health/${i.id}`, title: d.name, ic: d.type === 'lauf' ? 'trophy' : 'activity', cls: 'white mt', body: html`<div class="fi"><div><strong>${h.big}</strong><small>${h.sub}</small></div></div>${line(h.v.slice(-20))}` }; }
  const open = openTasks(i.id), st = sections(i).includes('grade') ? gradeStats(gradesOf(i.id)) : null, ex = nextExam(i.id);
  const big = st?.avg ? [st.avg, 'Notenschnitt'] : [open.length, open.length === 1 ? 'offenes To-do' : 'offene To-dos'];
  return { to: `ordner/${i.id}`, title: d.name, ic: folderIcon(i), cls: i.id === uniId() ? 'deep' : 'fold', style: `--c:${S.person(i.by).color}`, body: html`<div class="fi"><div><strong>${big[0]}</strong><small>${big[1]}</small>${st?.avg && open.length > 0 && html`<small>${open.length} To-dos offen</small>`}</div>${s === 'm' ? html`<ul class="nw">${ex && html`<li><span>${ex.data.title}</span><small>${relDay(ex.data.start.slice(0, 10))}</small></li>`}${open.slice(0, ex ? 2 : 3).map((t) => html`<li><span>${t.data.title}</span>${t.data.due && html`<small>bis ${relDay(t.data.due)}</small>`}</li>`)}</ul>` : ''}</div>` };
}
const nameOf = (k) => BASE[k]?.[0] || item(k)?.data.name || item(k)?.data.title || 'Kachel';
const LBL = { s: 'klein', m: 'breit', l: 'groß' };
function tile([k, s]) {
  const i = item(k), t = i ? itemTile(i, s) : T[k](s), name = t.title === undefined ? BASE[k][0] : t.title, ic = t.ic || BASE[k]?.[1], many = sizes(k).length > 1;
  return html`<div class="tile ${s} ${t.cls || ''} ${name && name !== ' ' ? '' : 'nt'}" data-key="t-${k}" data-k="${k}" ${raw(t.style ? `style="${t.style}"` : '')}><button class="tl" data-act="go" data-to="${t.to}" aria-label="${nameOf(k)} öffnen" ${raw(ui.edit ? 'tabindex="-1"' : '')}>${name && name !== ' ' && html`${icon(ic)}<span>${name}</span>`}</button><div class="tb">${t.body}</div>${t.foot || ''}
    ${ui.edit && html`<div class="ed"><button class="off" data-act="t-off" data-k="${k}" aria-label="${nameOf(k)} entfernen">${icon('minus')}</button><button class="grip" data-grip="${k}" aria-label="${nameOf(k)} verschieben, auch mit den Pfeiltasten">${icon('grip-vertical')}</button>${many && html`<button class="siz" data-act="t-size" data-k="${k}" aria-label="${nameOf(k)}: Größe ändern, jetzt ${LBL[s]}">${icon('maximize-2')}</button>`}</div>`}</div>`;
}
export default {
  title: 'Home',
  render() {
    const { list } = layout();
    return html`<div class="home"><section id="sky" class="sky" data-keep></section>
      ${ui.demo && html`<label class="democlock"><span>Tageszeit ausprobieren</span><input id="clock" type="range" min="0" max="23.75" step="0.25" value="${ui.clock ?? new Date().getHours()}" data-input="clock"></label><div class="seg demos">${Object.entries(SEASONS).map(([k, l]) => html`<button data-act="demo-season" data-v="${k}" aria-pressed="${season() === k}">${l}</button>`)}</div>`}
      <div class="tiles ${ui.edit ? 'edit' : ''}" id="tiles">${list.map(tile)}</div>
      <div class="btns tend">${ui.edit ? html`${btn('t-add', 'Kachel dazu', 'plus', '')}${btn('t-reset', 'Zurücksetzen', '', 'ghost')}${btn('t-edit', 'Fertig', 'check', 'pri')}` : btn('t-edit', 'Kacheln anpassen', 'layout-grid', '')}</div></div>`;
  },
  after: mountSky,
};

function addSheet() {
  const has = new Set(layout().list.map((x) => x[0])), it = (kind) => S.all(kind).map((i) => `i:${i.id}`).filter((k) => !has.has(k));
  const grp = [['Bereiche', Object.keys(BASE).filter((k) => !has.has(k) && (k !== 'neu' || S.partner()))], ['Ordner', it('folder')], ['Health-Rubriken', it('metric')], ['Vision', it('vision')], ['Sparziele', it('saving')]].filter((g) => g[1].length);
  sheet({ title: 'Kachel dazu', body: grp.length ? html`${grp.map(([t, l]) => html`<div><h3>${t}</h3><div class="chips">${l.map((k) => html`<button type="button" class="chip" data-act="t-on" data-k="${k}">${icon('plus')}${nameOf(k)}</button>`)}</div></div>`)}` : html`<p>Alles, was du angelegt hast, liegt schon auf der Startseite.</p>` });
}
on({
  'demo-season': (el) => { ui.season = el.dataset.v; paint(); S.changed(); },
  't-edit': () => { ui.edit = !ui.edit; S.changed(); },
  't-off': (el) => { const { list, off } = layout(); store(list.filter((x) => x[0] !== el.dataset.k), [...off, el.dataset.k]); },
  't-on': (el) => { const { list, off } = layout(), k = el.dataset.k; store([...list, [k, sizes(k)[0]]], off.filter((x) => x !== k)); el.remove(); },
  't-size': (el) => { const { list, off } = layout(), k = el.dataset.k, z = sizes(k); store(list.map((x) => (x[0] === k ? [k, z[(z.indexOf(x[1]) + 1) % z.length]] : x)), off); },
  't-add': addSheet,
  't-reset': () => { const i = S.get(layId()); if (i) S.remove(layId()); },
});

// Verschieben: beim Ziehen ändert sich nur die CSS-Reihenfolge, gespeichert wird beim Loslassen
let drag = null;
const nodes = () => [...document.querySelectorAll('#tiles .tile')];
function arrange(order) {
  const el = nodes(), from = new Map(el.map((n) => [n, n.getBoundingClientRect()]));
  el.forEach((n) => { n.style.order = order.indexOf(n.dataset.k); });
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (const n of el) { const a = from.get(n), b = n.getBoundingClientRect(); if (a.x !== b.x || a.y !== b.y) n.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); }
}
const commit = (order) => { const { list, off } = layout(), m = new Map(list); nodes().forEach((n) => { n.style.order = ''; }); store(order.map((k) => [k, m.get(k)]), off); };
addEventListener('pointerdown', (e) => {
  const g = e.target.closest?.('[data-grip]');
  if (g) { e.preventDefault(); drag = { k: g.dataset.grip, order: nodes().map((n) => n.dataset.k), at: 0 }; g.closest('.tile').classList.add('lift'); g.setPointerCapture(e.pointerId); return; }
  // Lange drücken wie auf dem iPhone
  const t = e.target.closest?.('#tiles .tile'); if (!t || ui.edit) return;
  const x = e.clientX, y = e.clientY, stop = () => { clearTimeout(h); removeEventListener('pointermove', mv); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); };
  const mv = (m) => { if (Math.hypot(m.clientX - x, m.clientY - y) > 9) stop(); };
  const h = setTimeout(() => { stop(); ui.edit = true; navigator.vibrate?.(12); const eat = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, true); addEventListener('pointerup', () => setTimeout(() => removeEventListener('click', eat, true), 60), { once: true }); S.changed(); }, 550);
  addEventListener('pointermove', mv); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (e.clientY < 90) scrollBy(0, -10); else if (e.clientY > innerHeight - 90) scrollBy(0, 10);
  const over = document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest?.('#tiles .tile')).find((n) => n && n.dataset.k !== drag.k);
  if (!over || Date.now() - drag.at < 230) return;
  const o = drag.order.filter((k) => k !== drag.k), i = drag.order.indexOf(drag.k), j = drag.order.indexOf(over.dataset.k); o.splice(j, 0, drag.k);
  if (i === j) return; drag.order = o; drag.at = Date.now(); arrange(o);
});
const end = () => { if (!drag) return; nodes().forEach((n) => n.classList.remove('lift')); const d = drag; drag = null; commit(d.order); };
addEventListener('pointerup', end); addEventListener('pointercancel', end);
addEventListener('keydown', (e) => {
  const g = e.target.closest?.('[data-grip]'), n = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!g || !n) return;
  e.preventDefault(); const o = nodes().map((x) => x.dataset.k), i = o.indexOf(g.dataset.grip), j = i + n; if (j < 0 || j >= o.length) return;
  o.splice(j, 0, ...o.splice(i, 1)); commit(o);
});
