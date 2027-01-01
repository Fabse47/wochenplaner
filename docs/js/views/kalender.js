// Ein Kalender, zwei Blicke: Woche (planen) und Monat (überblicken). Beide teilen sich den gewählten Tag.
import { html, raw, today, monday, add, addMonth, monthName, dLong, wd, kw, fmt, weekDays } from '../util.js';
import * as S from '../store.js';
import * as A from '../apple.js';
import * as Goo from '../google.js';
import { icon, tabs, tabOf, newScope, ui, on, btn } from '../ui.js';
import { eventsBetween, onDay, eventRow, evStyle } from '../events.js';
import { weekTasks, taskRow } from '../tasks.js';
import { weekBody } from './woche.js';

const mode = () => S.kv.ui?.cal || 'woche';
const setMode = (m) => { S.kv.ui = { ...S.kv.ui, cal: m }; S.save('ui'); };
export default {
  title: 'Kalender',
  render() {
    const now = today(), m = mode(), tab = tabOf('kalender');
    ui.sel ||= now; ui.week = monday(ui.sel); ui.day = ui.sel; ui.month = ui.sel.slice(0, 7);
    const days = weekDays(ui.week), months = new Set([days[0].slice(0, 7), days[6].slice(0, 7), ui.month]);
    if (m === 'monat') { const f = monday(ui.month + '-01'); months.add(f.slice(0, 7)); months.add(add(addMonth(ui.month, 1) + '-01', 6).slice(0, 7)); }
    setTimeout(() => months.forEach((x) => { A.ensure(x); Goo.ensure(x); }));
    const title = m === 'monat' ? monthName(ui.month) : ui.week === monday(now) ? 'Diese Woche' : ui.week === add(monday(now), 7) ? 'Nächste Woche' : `Woche ${kw(ui.week)}`;
    const sub = m === 'monat' ? '' : `KW ${kw(ui.week)}, ${fmt(days[0], { day: 'numeric', month: 'short' })} bis ${fmt(days[6], { day: 'numeric', month: 'short' })}`;
    const seg = (v, l) => html`<button role="tab" aria-selected="${m === v}" data-act="cal-mode" data-v="${v}">${l}</button>`;
    return html`<header class="top wrap calh"><div class="nav"><button class="ibtn" data-act="cal-go" data-n="-1" aria-label="Zurück">${icon('chevron-left')}</button><div><h1>${title}</h1>${sub && html`<p>${sub}</p>`}</div><button class="ibtn" data-act="cal-go" data-n="1" aria-label="Vor">${icon('chevron-right')}</button></div>
      <div class="btns">${ui.sel !== now && html`<button class="lnk" data-act="cal-now">Heute</button>`}<div class="tabs mode" role="tablist">${seg('woche', 'Woche')}${seg('monat', 'Monat')}</div>${tabs('kalender')}</div></header>
    ${m === 'monat' ? month(tab) : weekBody(tab)}<div class="wrap">${apple()}</div>`;
  },
};
function month(tab) {
  const now = today(), ym = ui.month, from = monday(ym + '-01'), last = add(addMonth(ym, 1) + '-01', -1), weeks = [];
  for (let w = from; w <= last; w = add(w, 7)) weeks.push(w);
  const evs = eventsBetween(from, add(weeks[weeks.length - 1], 6), tab), sel = onDay(evs, ui.sel);
  const tasks = new Map(weeks.map((w) => [w, weekTasks(w, tab)])), selT = tasks.get(ui.week).filter((i) => i.t.day === ui.sel);
  return html`<div class="wrap cal"><section class="month"><div class="mh"><span>KW</span>${weekDays(from).map((d) => html`<span>${wd(d)}</span>`)}</div><div class="mg">${weeks.map((w) => html`<button class="kw" data-act="cal-week" data-d="${w}" aria-label="Woche ${kw(w)} planen">${kw(w)}</button>${weekDays(w).map((d) => {
    const e = onDay(evs, d), n = tasks.get(w).filter((i) => i.t.day === d && !i.t.done).length;
    return html`<button data-act="day" data-d="${d}" aria-pressed="${d === ui.sel}" aria-label="${dLong(d)}, ${e.length} Termine, ${n} Aufgaben" class="${d.slice(0, 7) !== ym ? 'off' : ''} ${d === now ? 'now' : ''}"><b>${+d.slice(8)}</b>${e.slice(0, 3).map((x) => html`<i ${evStyle(x)}>${x.title}</i>`)}${e.length > 3 && html`<em>+${e.length - 3}</em>`}${n > 0 && html`<s><span>${n === 1 ? '1 Aufgabe' : `${n} Aufgaben`}</span></s>`}</button>`;
  })}`)}</div></section>
  <section class="agenda"><h2>${ui.sel === now ? 'Heute' : dLong(ui.sel)}</h2>${sel.length ? html`<ul class="evs">${sel.map((e) => eventRow(e, ui.sel))}</ul>` : html`<p class="hint">Keine Termine an diesem Tag.</p>`}
    ${selT.length ? html`<h3>Aufgaben</h3><ul class="tasks">${selT.map((i) => taskRow(i))}</ul>` : ''}
    <div class="btns">${btn('ev-new', 'Termin eintragen', 'calendar-plus', 'pri', { date: ui.sel, scope: newScope('kalender') })}${btn('cal-week', 'Woche planen', 'list-todo', '', { d: ui.sel })}</div></section></div>`;
}
function apple() {
  const st = A.status(), ap = st?.private || st?.shared, g = Goo.feeds();
  const t = [ap && (A.error ? A.error.message : `Apple-Kalender verbunden: ${[st.private && 'privat', st.shared && (st.sharedVia === 'partner' ? `gemeinsam über ${S.partner()?.name || 'Partner'}` : 'gemeinsam')].filter(Boolean).join(', ')}`), g.length && (Goo.error ? Goo.error.message : `Google verbunden: ${g.map((x) => x.name).join(', ')}`)].filter(Boolean);
  return html`<div class="apple">${t.length ? html`${t.map((x) => html`<p>${x}</p>`)}<button class="lnk" data-act="cal-reload">${icon('refresh-cw')}Neu laden</button>` : html`<p>Noch ist kein Apple- oder Google-Kalender verbunden.</p><button class="lnk" data-act="go" data-to="einstellungen">Verbinden</button>`}</div>`;
}
on({
  'cal-mode': (el) => { setMode(el.dataset.v); S.changed(); },
  'cal-week': (el) => { ui.sel = weekDays(monday(el.dataset.d)).includes(ui.sel) ? ui.sel : el.dataset.d; setMode('woche'); S.changed(); scrollTo(0, 0); },
  'cal-now': () => { ui.sel = today(); S.changed(); },
  'cal-go': (el) => {
    const n = +el.dataset.n, t = today();
    if (mode() === 'woche') { const w = add(ui.week, 7 * n); ui.sel = w === monday(t) ? t : w; } else { const m = addMonth(ui.month, n); ui.sel = t.startsWith(m) ? t : m + '-01'; }
    S.changed();
  },
  'cal-reload': () => { A.ensure(ui.month, true); Goo.ensure(ui.month, true); },
});
