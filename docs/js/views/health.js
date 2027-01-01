import { html, raw, today, add, relDay, wd, dLong, fmt, diff } from '../util.js';
import * as S from '../store.js';
import * as G from '../garmin.js';
import * as gym from './gym.js';
import * as K from './koerper.js';
import { drawAll } from '../chart.js';
import { icon, ui, on, energyPick, btn, sheet, f, drop, toast, empty } from '../ui.js';
const M = [
  { k: 'sleep', l: 'Schlaf', ic: 'moon', step: 0.5, max: 14, u: 'Std.', top: 10 },
  { k: 'water', l: 'Wasser', ic: 'droplet', step: 1, max: 20, u: 'Gläser', top: 10 },
  { k: 'move', l: 'Bewegung', ic: 'footprints', step: 10, max: 600, u: 'Min.', top: 90 },
];
const MOOD = ['Mies', 'Geht so', 'Okay', 'Gut', 'Super'];
const WATCH = [['steps', 'Schritte', ''], ['battery', 'Body Battery', ''], ['stress', 'Stress', ''], ['kcal', 'Aktiv verbrannt', 'kcal'], ['vo2', 'VO₂max', ''], ['fitAge', 'Fitnessalter', 'Jahre']];
/** Vorlagen für eigene Rubriken. src: dieser Wert kann auch von Garmin kommen. */
const TPL = [['Gewicht', 'kg', 'weight'], ['Besondere Läufe', '', '', 'lauf'], ['Ruhepuls', 'bpm', 'rhr'], ['Schritte', '', 'steps'], ['HFV', 'ms', 'hrv'], ['Blutdruck oben', 'mmHg'], ['Klimmzüge', 'Stück'], ['Koffein', 'Tassen']];
export const log = (d) => S.get(S.dayId('health', d))?.data || {};
export const setLog = (d, x) => S.put('health', { ...log(d), ...x }, 'private', S.dayId('health', d));
export const healthVal = (d, k) => log(d)[k] ?? (k === 'water' ? undefined : G.dayOf(d)[k]);
export const nf = (v, d = 2) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: d }).format(v);
export const dur = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(Math.round(s % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const pace = (e) => (e.km && e.sec ? `${dur(e.sec / e.km)} /km` : '');

export const metrics = () => S.all('metric').sort((a, b) => a.at.localeCompare(b.at));
/** Alle Werte einer Rubrik, älteste zuerst. Selbst Eingetragenes geht vor Garmin. */
export function values(m) {
  const own = S.all('mval').filter((i) => i.data.m === m.id).map((i) => ({ id: i.id, ...i.data })), has = new Set(own.map((x) => x.date));
  const g = m.data.src ? G.allDays().filter((d) => d[m.data.src] != null && !has.has(d.date)).map((d) => ({ date: d.date, v: d[m.data.src], garmin: true })) : [];
  return [...own, ...g].sort((a, b) => a.date.localeCompare(b.date));
}
/** Verlaufslinie. Die Skala folgt den Werten, damit kleine Änderungen sichtbar bleiben. */
export function line(v, cls = 'sl') {
  if (v.length < 2) return '';
  const lo = Math.min(...v.map((x) => x.v)), hi = Math.max(...v.map((x) => x.v)), pad = (hi - lo || 1) * 0.12, t0 = v[0].date, span = Math.max(1, diff(t0, v[v.length - 1].date));
  const p = v.map((x) => [diff(t0, x.date) / span * 100, 100 - (x.v - lo + pad) / (hi - lo + 2 * pad || 1) * 100]), last = p[p.length - 1];
  return html`<div class="${cls}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${raw(`<path class="ar" d="M${p.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}V100H0z"/><path class="ln" d="M${p.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}"/>`)}</svg><i style="left:${last[0]}%;top:${last[1].toFixed(1)}%"></i></div>`;
}
export function metricHead(m) {
  const v = values(m), l = v[v.length - 1]; if (!l) return { big: '–', sub: 'Noch nichts eingetragen', v };
  return m.data.type === 'lauf' ? { big: `${nf(l.km)} km`, sub: `${l.name || 'Lauf'}, ${relDay(l.date)}`, v: v.map((x) => ({ ...x, v: x.km })) } : { big: `${nf(l.v)}${m.data.unit ? ` ${m.data.unit}` : ''}`, sub: relDay(l.date) + (l.garmin ? ', Garmin' : ''), v };
}
const hidden = () => S.get(S.dayId('layout', 'health'))?.data.off || [];

export default {
  title: 'Health',
  render(id) {
    if (id === 'workouts' || id?.startsWith('workouts/')) return gym.render(id.slice(9));
    if (id === 'schlaf') return K.sleepPage(); if (id === 'puls') return K.pulsePage();
    if (id) return detail(id);
    const now = today(), d = (ui.hd ||= now), h = log(d), g = G.dayOf(d), st = G.status(), days = Array.from({ length: 7 }, (_, i) => add(d, i - 6)), off = hidden(), ms = metrics();
    const w = WATCH.filter(([k]) => g[k] != null), show = M.filter((m) => !off.includes(m.k) && !(m.k === 'sleep' && h.sleep == null && g.sleep != null)) /* Schlaf von der Uhr hat eine eigene Karte */;
    return html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="h-day" data-n="-1" aria-label="Tag zurück">${icon('chevron-left')}</button><div><h1>Health</h1><p>${d === now ? `Heute, ${dLong(d)}` : dLong(d)}</p></div><button class="ibtn" data-act="h-day" data-n="1" aria-label="Tag vor" ${raw(d >= now ? 'disabled' : '')}>${icon('chevron-right')}</button></div><p class="priv">${icon('lock')}Das hier siehst nur du.</p></header>
    <div class="wrap hv">${K.cards()}${gym.card()}<section class="ask"><div class="sub"><h2>Meine Rubriken</h2>${btn('m-edit', 'Rubriken', 'pencil', '')}</div>
      ${ms.length ? html`<div class="mcards">${ms.map((m) => { const x = metricHead(m); return html`<div class="mc" data-key="${m.id}"><button class="mo" data-act="go" data-to="health/${m.id}"><small>${m.data.name}</small><b>${x.big}</b><small>${x.sub}</small></button><button class="ibtn" data-act="v-new" data-id="${m.id}" aria-label="${m.data.name} eintragen">${icon('plus')}</button>${line(x.v.slice(-20))}</div>`; })}</div>` : html`<p class="hint">Leg fest, was du verfolgen willst. Ein Tipp genügt:</p><div class="chips">${TPL.slice(0, 5).map(([n], k) => html`<button class="chip" data-act="m-tpl" data-k="${k}">${icon('plus')}${n}</button>`)}<button class="chip" data-act="m-new">${icon('pencil')}Eigene</button></div>`}</section>
    ${show.length ? html`<section class="ask"><h2>Tag für Tag</h2><div class="mets">${show.map((m) => { const v = healthVal(d, m.k); return html`<div class="met"><h3>${icon(m.ic)}${m.l}${h[m.k] == null && v != null && html`<small>${icon('watch')}Garmin</small>`}</h3><div class="stp"><button class="ibtn" data-act="h-step" data-k="${m.k}" data-n="-1" aria-label="${m.l} weniger">${icon('minus')}</button><b>${v == null ? '–' : nf(v)}<small>${m.u}</small></b><button class="ibtn" data-act="h-step" data-k="${m.k}" data-n="1" aria-label="${m.l} mehr">${icon('plus')}</button></div>
      <div class="spark">${days.map((x) => { const y = healthVal(x, m.k); return html`<span title="${wd(x)}: ${y == null ? 'nichts eingetragen' : `${nf(y)} ${m.u}`}"><i style="height:${y ? Math.max(4, Math.min(100, y / m.top * 100)) : 0}%" class="${x === d ? 'on' : ''}"></i><em>${wd(x)}</em></span>`; })}</div></div>`; })}</div></section>` : ''}
    <section class="ask"><div class="sub"><h2>Von der Uhr</h2>${st?.connected && html`<button class="lnk" data-act="g-sync">${icon('refresh-cw')}${G.busy ? 'Holt Werte' : 'Neu holen'}</button>`}</div>
      ${w.length ? html`<div class="watch">${w.map(([k, l, u]) => html`<div><span>${l}</span><b>${nf(g[k])}</b>${u && html`<small>${u}</small>`}</div>`)}</div>` : html`<p class="hint">${G.error ? G.error.message : st?.connected ? 'Für diesen Tag hat Garmin noch nichts geschickt.' : 'Mit deinem Garmin-Schlüssel kommen Schritte, Schlaf, Ruhepuls, Body Battery, Gewicht und Läufe von selbst.'}</p>`}
      ${g.acts?.length ? html`<ul class="plain">${g.acts.map((a, k) => html`<li><span class="act">${icon('activity')}<span><b>${a.name || 'Training'}</b><small>${[a.km ? `${nf(a.km)} km` : '', a.sec ? dur(a.sec) : '', /run/.test(a.type) ? pace(a) : '', a.hr ? `Puls ${a.hr}${a.max ? `, höchster ${a.max}` : ''}` : ''].filter(Boolean).join(', ')}</small></span></span>${/run/.test(a.type) && html`<button class="btn" data-act="g-keep" data-d="${d}" data-k="${k}">${icon('trophy')}Merken</button>`}</li>`)}</ul>` : ''}
      ${!st?.connected ? btn('go', 'Garmin verbinden', 'watch', '', { to: 'einstellungen' }) : ''}</section>
    <section class="ask"><h2>Stimmung</h2>${moodPick(d)}</section><section class="ask"><h2>Energie</h2>${energyPick(d, S.energyOf(d))}</section></div>`;
  },
  after: () => { gym.after(); drawAll(); },
};
export const moodPick = (d) => html`<div class="seg mood">${MOOD.map((l, i) => html`<button data-act="h-mood" data-d="${d}" data-v="${i + 1}" aria-pressed="${log(d).mood === i + 1}">${l}</button>`)}</div>`;
const SPAN = [[28, '4 Wochen'], [91, '3 Monate'], [365, '1 Jahr'], [0, 'Alles']];
function detail(id) {
  const m = S.get(id); if (!m) return html`<div class="wrap">${empty('Diese Rubrik gibt es nicht mehr.', btn('go', 'Zurück zu Health', 'arrow-left', '', { to: 'health' }))}</div>`;
  const run = m.data.type === 'lauf', all = values(m), n = ui.span ?? 91, v = n ? all.filter((x) => x.date >= add(today(), -n)) : all, u = m.data.unit ? ` ${m.data.unit}` : '';
  const pts = v.map((x) => ({ ...x, v: run ? x.km : x.v })), lo = Math.min(...pts.map((x) => x.v)), hi = Math.max(...pts.map((x) => x.v)), d = pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : 0;
  const far = run && all.length ? all.reduce((a, b) => (b.km > a.km ? b : a)) : null, fast = run ? all.filter((x) => x.km >= 1 && x.sec).sort((a, b) => a.sec / a.km - b.sec / b.km)[0] : null;
  const figs = run ? [['Läufe', String(all.length)], ['Längster', far ? `${nf(far.km)} km` : '–'], ['Schnellster', fast ? pace(fast) : '–']] : [['Zuletzt', all.length ? nf(all[all.length - 1].v) + u : '–'], ['Veränderung', pts.length > 1 ? `${d > 0 ? '+' : ''}${nf(d)}${u}` : '–'], ['Spanne', pts.length ? `${nf(lo)} bis ${nf(hi)}` : '–']];
  return html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="go" data-to="health" aria-label="Zurück zu Health">${icon('arrow-left')}</button><div><h1>${m.data.name}</h1></div></div><div class="btns">${btn('v-new', 'Eintragen', 'plus', 'pri', { id })}${btn('m-one', 'Bearbeiten', 'pencil', '', { id })}</div></header>
  <div class="wrap"><div class="figs">${figs.map(([l, x]) => html`<div><span>${l}</span><b>${x}</b></div>`)}</div>
  <div class="seg span">${SPAN.map(([k, l]) => html`<button data-act="m-span" data-n="${k}" aria-pressed="${n === k}">${l}</button>`)}</div>
  ${pts.length > 1 ? html`<figure class="chart"><div class="ax"><span>${nf(hi)}</span><span>${nf(lo)}</span></div>${line(pts, 'big')}<div class="dx"><span>${fmt(pts[0].date, { day: 'numeric', month: 'short' })}</span><span>${fmt(pts[pts.length - 1].date, { day: 'numeric', month: 'short' })}</span></div></figure>` : html`<p class="hint gap">Ab zwei Einträgen siehst du hier den Verlauf.</p>`}
  ${v.length ? html`<ul class="plain money">${[...v].reverse().map((x) => html`<li><button data-act="${x.garmin ? 'v-garmin' : 'v-edit'}" data-id="${x.id || ''}"><span><b>${run ? x.name || 'Lauf' : dLong(x.date)}</b><small>${run && html`<span>${relDay(x.date)}</span>`}${x.garmin && html`<span>von Garmin</span>`}${x.note && html`<span>${x.note}</span>`}</small></span><b>${run ? html`${nf(x.km)} km<small>${[x.sec ? dur(x.sec) : '', pace(x)].filter(Boolean).join(', ')}</small>` : nf(x.v) + u}</b></button></li>`)}</ul>` : ''}</div>`;
}
const num = (s) => { const n = parseFloat(String(s).replace(',', '.')); if (!Number.isFinite(n) || n < 0) throw new Error('Bitte eine Zahl eingeben.'); return n; };
const secs = (s) => { if (!s.trim()) return 0; const p = s.trim().split(':').map(Number); if (p.some((x) => !Number.isFinite(x) || x < 0) || p.length > 3) throw new Error('Bitte die Zeit so schreiben: 48:30 oder 1:45:00.'); return p.length === 1 ? p[0] * 60 : p.reduce((a, x) => a * 60 + x, 0); };
function valSheet(m, i, def = {}) {
  const x = i?.data || { date: ui.route === 'health' && ui.hd || today(), ...def }, run = m.data.type === 'lauf';
  sheet({
    title: m.data.name,
    body: html`${run ? html`${f.text('name', 'Welcher Lauf?', x.name, 'maxlength="80" placeholder="z. B. Stadtlauf"')}${f.row(f.text('km', 'Kilometer', x.km ? nf(x.km) : '', 'inputmode="decimal" placeholder="10"'), f.text('time', 'Zeit', x.sec ? dur(x.sec) : '', 'placeholder="48:30"'))}` : f.text('v', m.data.unit ? `Wert in ${m.data.unit}` : 'Wert', x.v != null ? String(x.v).replace('.', ',') : '', 'inputmode="decimal"')}${f.text('date', 'Datum', x.date, `type="date" max="${today()}"`)}${f.text('note', 'Notiz', x.note, 'maxlength="140"')}`,
    extra: i ? btn('v-del', 'Löschen', 'trash-2', 'ghost', { id: i.id }) : '',
    onSave: (d) => {
      const base = { m: m.id, date: d.date || today(), note: d.note.trim() }, data = run ? { ...base, name: d.name.trim(), km: num(d.km), sec: secs(d.time) } : { ...base, v: num(d.v) };
      if (i) S.patch(i.id, data); else S.put('mval', data);
    },
  });
}
function metricSheet(m) {
  sheet({
    title: m ? 'Rubrik bearbeiten' : 'Eigene Rubrik', body: html`${f.text('name', 'Name', m?.data.name, 'maxlength="40"')}${m?.data.type === 'lauf' ? '' : f.text('unit', 'Einheit, wenn es eine gibt', m?.data.unit, 'maxlength="12" placeholder="kg, Min., Stück"')}${m ? '' : f.seg('type', 'Was trägst du ein?', 'zahl', [['zahl', 'Eine Zahl'], ['lauf', 'Strecke und Zeit']])}`,
    extra: m ? btn('m-del', 'Löschen', 'trash-2', 'ghost', { id: m.id }) : '',
    onSave: (d) => { const name = d.name.trim(); if (!name) throw new Error('Bitte einen Namen eingeben.'); if (m) S.patch(m.id, { name, unit: (d.unit ?? m.data.unit ?? '').trim() }); else S.put('metric', { name, unit: d.type === 'lauf' ? '' : d.unit.trim(), type: d.type }); },
  });
}
function editSheet() {
  const off = hidden(), have = metrics();
  sheet({
    title: 'Rubriken', save: 'Fertig',
    body: html`${have.length ? html`<ul class="plain">${have.map((m) => html`<li><span>${m.data.name}</span><button type="button" class="ibtn" data-act="m-one" data-id="${m.id}" aria-label="${m.data.name} bearbeiten">${icon('pencil')}</button></li>`)}</ul>` : ''}
      <div class="chips">${TPL.map(([n], k) => !have.some((m) => m.data.name === n) && html`<button type="button" class="chip" data-act="m-tpl" data-k="${k}">${icon('plus')}${n}</button>`)}<button type="button" class="chip" data-act="m-new">${icon('pencil')}Eigene</button></div>
      <fieldset class="fld"><legend>Tag für Tag anzeigen</legend>${M.map((m) => f.check('d-' + m.k, m.l, !off.includes(m.k)))}</fieldset>`,
    onSave: (d) => { S.put('layout', { off: M.map((m) => m.k).filter((k) => !d['d-' + k]) }, 'private', S.dayId('layout', 'health')); },
  });
}
const addTpl = (k) => { const [name, unit, src, type] = TPL[k]; return metrics().find((m) => m.data.name === name) || S.put('metric', { name, unit, src: src || '', type: type || 'zahl' }); };
on({
  'h-day': (el) => { ui.hd = add(ui.hd, +el.dataset.n); S.changed(); },
  'h-step': (el) => { const m = M.find((x) => x.k === el.dataset.k), v = healthVal(ui.hd, m.k), n = +el.dataset.n; setLog(ui.hd, { [m.k]: v == null ? (m.k === 'sleep' ? 7 : m.step) : Math.max(0, Math.min(m.max, n > 0 ? Math.floor(v / m.step + 1e-9) * m.step + m.step : Math.ceil(v / m.step - 1e-9) * m.step - m.step)) }); },
  'h-mood': (el) => { const v = +el.dataset.v; setLog(el.dataset.d, { mood: log(el.dataset.d).mood === v ? null : v }); },
  'm-edit': editSheet, 'm-new': () => metricSheet(), 'm-one': (el) => metricSheet(S.get(el.dataset.id)),
  'm-tpl': (el) => { const m = addTpl(+el.dataset.k); valSheet(m); },
  'm-span': (el) => { ui.span = +el.dataset.n; S.changed(); },
  'm-del': (el) => { const id = el.dataset.id; if (ui.route !== 'health') ui.go('health'); drop(id, 'Rubrik gelöscht'); },
  'v-new': (el) => valSheet(S.get(el.dataset.id)), 'v-edit': (el) => { const i = S.get(el.dataset.id); valSheet(S.get(i.data.m), i); },
  'v-del': (el) => drop(el.dataset.id, 'Eintrag gelöscht'), 'v-garmin': () => toast('Dieser Wert kommt von Garmin. Trag für den Tag einen eigenen ein, dann gilt der.'),
  'g-sync': () => G.pull(true),
  'g-keep': (el) => { const a = G.dayOf(el.dataset.d).acts[+el.dataset.k]; valSheet(addTpl(1), null, { name: a.name, km: a.km, sec: a.sec, date: el.dataset.d }); },
});
