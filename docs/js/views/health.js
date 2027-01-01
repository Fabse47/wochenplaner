import { html, raw, today, add, relDay, dLong, fmt, diff } from '../util.js';
import * as S from '../store.js';
import * as G from '../garmin.js';
import * as gym from './gym.js';
import { kindOf } from '../acts.js';
import * as K from './koerper.js';
import { drawAll } from '../chart.js';
import { icon, ui, on, energyPick, btn, sheet, f, drop, toast, empty } from '../ui.js';
const MOOD = ['Mies', 'Geht so', 'Okay', 'Gut', 'Super'];
const WATCH = [['steps', 'Schritte', ''], ['move', 'Aktive Minuten', ''], ['battery', 'Body Battery', ''], ['stress', 'Stress', ''], ['kcal', 'Aktiv verbrannt', 'kcal'], ['vo2', 'VO₂max', ''], ['fitAge', 'Fitnessalter', 'Jahre']];
export const log = (d) => S.get(S.dayId('health', d))?.data || {};
export const setLog = (d, x) => S.put('health', { ...log(d), ...x }, 'private', S.dayId('health', d));
/** Wasser trägt man selbst ein, alles andere kommt von Garmin. Ältere eigene Einträge zählen nur, wenn die Uhr für den Tag nichts hat. */
export const healthVal = (d, k) => (k === 'water' ? log(d).water : G.dayOf(d)[k] ?? log(d)[k]);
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

export default {
  title: 'Health',
  render(id) {
    if (id === 'workouts' || id?.startsWith('workouts/')) return gym.render(id.slice(9));
    if (id === 'schlaf') return K.sleepPage(); if (id === 'puls') return K.pulsePage();
    if (id) return detail(id);
    const now = today(), d = (ui.hd ||= now), g = G.dayOf(d), st = G.status(), w = WATCH.filter(([k]) => g[k] != null);
    return html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="h-day" data-n="-1" aria-label="Tag zurück">${icon('chevron-left')}</button><div><h1>Health</h1><p>${d === now ? `Heute, ${dLong(d)}` : dLong(d)}</p></div><button class="ibtn" data-act="h-day" data-n="1" aria-label="Tag vor" ${raw(d >= now ? 'disabled' : '')}>${icon('chevron-right')}</button></div><p class="priv">${icon('lock')}Das hier siehst nur du.</p></header>
    <div class="wrap hv">${K.cards()}${gym.card()}${water(d)}
    <section class="ask"><div class="sub"><h2>Von der Uhr</h2>${st?.connected && html`<button class="lnk" data-act="g-sync">${icon('refresh-cw')}${G.busy ? 'Holt Werte' : 'Neu holen'}</button>`}</div>
      ${w.length ? html`<div class="watch">${w.map(([k, l, u]) => html`<div><span>${l}</span><b>${nf(g[k])}</b>${u && html`<small>${u}</small>`}</div>`)}</div>` : html`<p class="hint">${G.error ? G.error.message : st?.connected ? 'Für diesen Tag hat Garmin noch nichts geschickt.' : 'Mit deinem Garmin-Schlüssel kommen Schritte, Schlaf, Ruhepuls, Body Battery, Gewicht und Läufe von selbst.'}</p>`}
      ${g.acts?.length ? html`<ul class="plain">${g.acts.map((a) => html`<li><span class="act">${icon(kindOf(a.type).icon)}<span><b>${kindOf(a.type).label}</b><small>${[a.km ? `${nf(a.km)} km` : '', a.sec ? dur(a.sec) : '', /run/.test(a.type) ? pace(a) : '', a.hr ? `Puls ${a.hr}${a.max ? `, höchster ${a.max}` : ''}` : ''].filter(Boolean).join(', ')}</small></span></span></li>`)}</ul>` : ''}
      ${!st?.connected ? btn('go', 'Garmin verbinden', 'watch', '', { to: 'einstellungen' }) : ''}</section>
    <section class="ask"><h2>Stimmung</h2>${moodPick(d)}</section><section class="ask"><h2>Energie</h2>${energyPick(d, S.energyOf(d))}</section></div>`;
  },
  after: () => { gym.after(); drawAll(); },
};
/** Die Flasche fasst acht Gläser, also zwei Liter. Der Wasserstand verschiebt sich nur, deshalb läuft er weich nach. */
const GLASS = 0.25, FULL = 8, MAXW = 30;
function water(d) {
  const n = log(d).water || 0, lvl = Math.min(1, n / FULL), body = 'M38 8h34v20c0 9 22 15 22 37v130c0 12-7 19-19 19H35c-12 0-19-7-19-19V65c0-22 22-28 22-37z';
  return html`<section class="bc water" data-key="water"><button class="flasche" data-act="w-add" data-n="1" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 110 220"><defs><clipPath id="w-clip"><path d="${body}"/></clipPath></defs><path class="glas" d="${body}"/>
      <g clip-path="url(#w-clip)"><g class="lvl" style="transform:translateY(${((1 - lvl) * 184 + (n ? 0 : 12)).toFixed(1)}px)"><path class="w2" d="M-60 34q15-9 30 0t30 0 30 0 30 0 30 0 30 0 30 0V240H-60z"/><path class="w1" d="M-60 37q15 9 30 0t30 0 30 0 30 0 30 0 30 0 30 0V240H-60z"/></g></g>
      <path class="rand" d="${body}"/><path class="deckel" d="M35 2h40a3 3 0 0 1 3 3v9H32V5a3 3 0 0 1 3-3z"/><path class="glanz" d="M27 78v92"/>${raw([1, 2, 3].map((k) => `<path class="strich" d="M94 ${219 - k * 46}h-13"/>`).join(''))}</svg></button>
    <div><h2>Wasser</h2><p class="wl"><b>${nf(n * GLASS)}</b> Liter</p><p class="hint">${n === 1 ? '1 Glas' : `${nf(n)} Gläser`}${n >= FULL ? ', die Flasche ist voll!' : n ? `, noch ${nf(FULL - n)} bis sie voll ist` : ', tipp auf die Flasche oder auf Glas'}</p>
      <div class="btns"><button class="ibtn" data-act="w-add" data-n="-1" aria-label="Ein Glas weniger" ${raw(n ? '' : 'disabled')}>${icon('minus')}</button>${btn('w-add', 'Glas', 'plus', 'pri', { n: 1 })}</div></div></section>`;
}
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
function valSheet(m, i) {
  const x = i?.data || { date: ui.route === 'health' && ui.hd || today() }, run = m.data.type === 'lauf';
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
    title: 'Rubrik bearbeiten', body: html`${f.text('name', 'Name', m.data.name, 'maxlength="40"')}${m.data.type === 'lauf' ? '' : f.text('unit', 'Einheit, wenn es eine gibt', m.data.unit, 'maxlength="12"')}`,
    extra: btn('m-del', 'Löschen', 'trash-2', 'ghost', { id: m.id }),
    onSave: (d) => { const name = d.name.trim(); if (!name) throw new Error('Bitte einen Namen eingeben.'); S.patch(m.id, { name, unit: (d.unit ?? m.data.unit ?? '').trim() }); },
  });
}
on({
  'h-day': (el) => { ui.hd = add(ui.hd, +el.dataset.n); S.changed(); },
  'w-add': (el) => { const d = ui.hd, n = Math.max(0, Math.min(MAXW, (log(d).water || 0) + +el.dataset.n)); setLog(d, { water: n }); },
  'h-mood': (el) => { const v = +el.dataset.v; setLog(el.dataset.d, { mood: log(el.dataset.d).mood === v ? null : v }); },
  'm-one': (el) => metricSheet(S.get(el.dataset.id)),
  'm-span': (el) => { ui.span = +el.dataset.n; S.changed(); },
  'm-del': (el) => { const id = el.dataset.id; if (ui.route !== 'health') ui.go('health'); drop(id, 'Rubrik gelöscht'); },
  'v-new': (el) => valSheet(S.get(el.dataset.id)), 'v-edit': (el) => { const i = S.get(el.dataset.id); valSheet(S.get(i.data.m), i); },
  'v-del': (el) => drop(el.dataset.id, 'Eintrag gelöscht'), 'v-garmin': () => toast('Dieser Wert kommt von Garmin. Trag für den Tag einen eigenen ein, dann gilt der.'),
  'g-sync': () => G.pull(true),
});
