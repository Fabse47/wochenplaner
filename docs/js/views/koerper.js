// Fitness, Schlaf, Puls und Verläufe aus Garmin
import { html, raw, today, add, monday, dLong, fmt, relDay } from '../util.js';
import * as S from '../store.js';
import * as G from '../garmin.js';
import { icon, ui, on, btn } from '../ui.js';
import { fitness, word, TITLE, HINT, midTime } from '../form.js';
import { KEYS, UNITS, buckets, trend as line } from '../trends.js';
import { plots, box, overDays, de } from '../chart.js';
const STAGES = [['deep', 'Tief'], ['light', 'Leicht'], ['rem', 'REM'], ['awake', 'Wach']];
const hm = (min) => `${Math.floor(Math.round(min) / 60)}:${String(Math.round(min) % 60).padStart(2, '0')}`;
const avg = (l) => (l.length ? l.reduce((a, x) => a + x, 0) / l.length : null);
const day = () => (ui.hd ||= today()), phases = (g) => STAGES.filter(([k]) => g[k] > 0), staged = (g) => g.deep != null || g.rem != null;
const sleepMin = (g) => (staged(g) ? (g.deep || 0) + (g.light || 0) + (g.rem || 0) : (g.sleep || 0) * 60);
export const todayForm = () => fitness(G.allDays(), today()).verdict;
export const formWord = (v) => TITLE[v];

const bar = (g) => html`<div class="stg" role="img" aria-label="${phases(g).map(([k, l]) => `${l} ${hm(g[k])}`).join(', ')}">${phases(g).map(([k]) => html`<i class="s-${k}" style="flex:${g[k]}"></i>`)}</div>`;
export function cards() {
  const d = day(), g = G.dayOf(d), list = G.allDays(); if (!list.length) return '';
  const f = fitness(list, today()); G.heart(d); const h = G.heartOf(d);
  plots.mini = () => pulse(d);
  return html`<section class="form v${f.verdict ?? 'x'}" data-key="form"><div class="sub"><h2>Fitness</h2>${f.verdict != null && html`<span class="vd">${icon(f.verdict > 0 ? 'check' : f.verdict ? 'moon' : 'minus')}${TITLE[f.verdict]}</span>`}</div>
      <p>${f.verdict != null ? HINT[f.verdict] : 'Sobald deine Uhr ein paar Tage Werte geschickt hat, steht hier, wie fit du bist.'}</p>
      <ul class="fp">${f.parts.map((p) => html`<li class="${p.v == null ? 'pv' : `p${p.v}`}"><span><b>${p.k}</b><small>${p.t}</small></span><em>${p.big || word(p)}</em></li>`)}</ul>
      <div class="syn2"><small>${G.busy ? 'Holt gerade neue Werte' : G.error ? G.error.message : 'Schnitt der letzten 7 Tage'}</small><button class="lnk" data-act="g-sync">${icon('refresh-cw')}Neu holen</button></div></section>
    <div class="two-up"><section class="bc" data-key="schlaf"><button class="mo" data-act="go" data-to="health/schlaf"><small>${icon('moon')}Schlaf</small><b>${g.sleep != null ? html`${hm(sleepMin(g))}<span>Std.</span>` : '–'}</b><small>${g.sleep != null ? [g.bed && g.up && `${g.bed} bis ${g.up} Uhr`, g.sleepScore != null && `Score ${g.sleepScore}`].filter(Boolean).join(', ') : 'Keine Nacht aufgezeichnet'}</small></button>${staged(g) ? bar(g) : ''}</section>
    <section class="bc" data-key="puls"><button class="mo" data-act="go" data-to="health/puls"><small>${icon('heart-pulse')}Puls</small><b>${g.rhr != null ? html`${g.rhr}<span>Ruhepuls</span>` : '–'}</b><small>${g.hrMin != null && g.hrMax != null ? `heute zwischen ${g.hrMin} und ${g.hrMax}`.replace('heute', d === today() ? 'heute' : 'an dem Tag') : 'Kein Verlauf'}</small></button>${h?.points.length ? raw(box('mini', 'Pulsverlauf des Tages', 'mini')) : ''}</section></div>`;
}
const num = (k, v) => de(Math.round(v * 10 ** k.dig) / 10 ** k.dig), withU = (k, v) => `${num(k, v)}${k.unit && ` ${k.unit}`}`;
const good = (k, t) => (!t?.dir || !k.up ? 0 : t.dir === k.up ? 1 : -1);
/** Ein Wert als Kurve nach Tag, Woche oder Monat, dazu der Befund. */
export function history() {
  const list = G.allDays(), keys = KEYS.filter((k) => list.filter((x) => x[k.k] != null).length >= 3); if (!keys.length) return '';
  const k = keys.find((x) => x.k === ui.tk) || keys[0], u = (ui.tu ||= 'woche'), pts = buckets(list, k.k, u, today()), t = trend_(k, pts, u), v = pts.map((p) => p.v), lb = (d) => (u === 'monat' ? fmt(d, { month: 'long', year: 'numeric' }) : u === 'woche' ? `Woche ab ${fmt(d, { day: 'numeric', month: 'short' })}` : fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }));
  plots.verlauf = () => { const o = overDays(pts.map((p) => ({ d: p.d, v: Math.round(p.v * 100) / 100 })), k.unit, { dots: pts.length <= 31, line: t.r?.dir ? t.r.line : null }); o.pts.forEach((p, i) => { p.t = lb(pts[i].d); p.v = Math.round(p.v * 10 ** k.dig) / 10 ** k.dig; }); if (u === 'monat') o.ticks = o.ticks.map(([x], i) => [x, fmt(pts[i ? pts.length - 1 : 0].d, { month: 'short', year: '2-digit' })]); return o; };
  const all = keys.map((x) => { const p = buckets(list, x.k, 'woche', today()); return { k: x, r: p.length ? line(p, 'woche') : null }; }).filter((x) => x.r?.dir);
  return html`<section class="bc verl" data-key="verlauf"><div class="sub"><h2>Verlauf und Trends</h2></div>
    <div class="seg span un">${Object.entries(UNITS).map(([x, l]) => html`<button data-act="k-unit" data-u="${x}" aria-pressed="${x === u}">${l}</button>`)}</div>
    <div class="chipr">${keys.map((x) => html`<button class="chip" data-act="k-key" data-k="${x.k}" aria-pressed="${x.k === k.k}">${x.label}</button>`)}</div>
    ${v.length ? html`<p class="gbig"><b>${withU(k, v[v.length - 1])}</b><span class="hint">${u === 'tag' ? `am ${fmt(pts[pts.length - 1].d, { day: 'numeric', month: 'short' })}` : `${u === 'woche' ? 'diese Woche' : 'dieser Monat'}`.replace(/^dies.*/, (x) => (pts[pts.length - 1].d === (u === 'woche' ? monday(today()) : `${today().slice(0, 7)}-01`) ? x : lb(pts[pts.length - 1].d)))}, Schnitt ${num(k, avg(v))}</span></p>${raw(box('verlauf', `${k.label} im Verlauf`))}` : html`<p class="hint">In diesem Zeitraum gibt es keine Werte.</p>`}
    <p class="bef g${t.g}">${t.r?.dir ? icon(t.r.dir > 0 ? 'trending-up' : 'trending-down') : ''}<span>${t.text}</span></p>
    ${all.length ? html`<div class="tl2"><h3>Trends der letzten 6 Monate</h3><ul class="fp">${all.map((x) => html`<li class="p${good(x.k, x.r)}"><button data-act="k-key" data-k="${x.k.k}" data-u="woche"><span><b>${x.k.label}</b><small>${x.r.change > 0 ? '+' : '−'}${withU(x.k, Math.abs(x.r.change))}</small></span><em>${x.r.dir > 0 ? 'steigt' : 'sinkt'}</em></button></li>`)}</ul></div>` : html`<p class="hint">Über die letzten Monate hebt sich bei keinem Wert ein klarer Trend ab.</p>`}</section>`;
}
function trend_(k, p, u) {
  const r = p.length ? line(p, u) : null, g = good(k, r);
  if (!r) return { r, g, text: `Für einen Trend sind es noch zu wenige ${{ tag: 'Tage', woche: 'Wochen', monat: 'Monate' }[u]}. Die App lädt ältere Werte nach und nach.` };
  return { r, g, text: r.dir ? `${k.label} ${r.dir > 0 ? 'steigt' : 'sinkt'}, rund ${withU(k, Math.abs(r.change))} im gezeigten Zeitraum.${g > 0 ? ' Das ist ein gutes Zeichen.' : g < 0 ? ' Behalt das im Blick.' : ''}` : 'Kein klarer Trend. Was du siehst, ist das normale Auf und Ab.' };
}
/** Kurve eines Tages von 0 bis 24 Uhr, die Nacht ist hinterlegt. */
function pulse(d) {
  const h = G.heartOf(d), g = G.dayOf(d), a = new Date(`${d}T00:00`).getTime(), z = new Date(`${add(d, 1)}T00:00`).getTime(), at = (t, x) => new Date(`${x}T${t}`).getTime(), p2 = (n) => String(n).padStart(2, '0');
  return { pts: (h?.points || []).map(([x, v]) => { const t = new Date(x); return { x, v, t: `${p2(t.getHours())}:${p2(t.getMinutes())} Uhr` }; }), from: a, to: z, gap: 20 * 6e4, dots: false, ticks: [[a, '0 Uhr'], [a + 432e5, '12'], [z, '24 Uhr']], shade: g.bed && g.up ? [g.bed > g.up ? a : at(g.bed, d), at(g.up, d)] : null };
}
const head = (t, d) => html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="go" data-to="health" aria-label="Zurück zu Health">${icon('arrow-left')}</button><div><h1>${t}</h1></div></div><div class="nav dn"><button class="ibtn" data-act="h-day" data-n="-1" aria-label="Tag zurück">${icon('chevron-left')}</button><span>${d === today() ? 'Heute' : relDay(d)}</span><button class="ibtn" data-act="h-day" data-n="1" aria-label="Tag vor" ${raw(d >= today() ? 'disabled' : '')}>${icon('chevron-right')}</button></div></header>`;
const SPAN = [[14, '2 Wochen'], [28, '4 Wochen'], [84, '3 Monate']], seg = () => html`<div class="seg span">${SPAN.map(([n, l]) => html`<button data-act="k-span" data-n="${n}" aria-pressed="${(ui.kspan ||= 28) === n}">${l}</button>`)}</div>`;
const figs = (l) => html`<div class="figs">${l.map(([a, b]) => html`<div><span>${a}</span><b>${b}</b></div>`)}</div>`;
const noGarmin = (t) => html`${head(t, day())}<div class="wrap"><div class="empty"><p>Dafür brauche ich deine Uhr. Mit dem Garmin-Schlüssel kommen die Werte von selbst.</p>${btn('go', 'Garmin verbinden', 'watch', '', { to: 'einstellungen' })}</div></div>`;
const since = () => add(today(), -(ui.kspan || 28) + 1), within = (k) => G.allDays().filter((x) => x.date >= since() && x[k] != null).sort((a, b) => a.date.localeCompare(b.date));
/** Vergleich der letzten 7 Werte mit denen davor, nur wenn genug da ist. */
function shift(l, unit, lower) { if (l.length < 12) return ''; const a = avg(l.slice(-7)), b = avg(l.slice(0, -7)), d = a - b; return Math.abs(d) < b * 0.02 ? 'In den letzten 7 Tagen unverändert.' : `In den letzten 7 Tagen im Schnitt ${de(Math.abs(Math.round(d)) || 1)} ${unit} ${d > 0 ? 'höher' : 'niedriger'} als davor${(d < 0) === lower ? ', meist ein gutes Zeichen' : ''}.`; }

export function sleepPage() {
  const d = day(), g = G.dayOf(d); if (!G.allDays().length) return noGarmin('Schlaf');
  const l = within('sleep'), weeks = (ui.kspan || 28) > 28, cols = weeks ? [...l.reduce((m, x) => { const w = monday(x.date); return m.set(w, [...(m.get(w) || []), x]); }, new Map())].map(([w, n]) => ({ date: w, n: n.length, ...Object.fromEntries([...STAGES.map((s) => s[0]), 'sleep'].map((k) => [k, avg(n.filter((x) => x[k] != null).map((x) => x[k]))])) })) : Array.from({ length: ui.kspan || 28 }, (_, i) => G.dayOf(add(since(), i)).date ? G.dayOf(add(since(), i)) : { date: add(since(), i) });
  const top = Math.max(9, Math.ceil(Math.max(0, ...cols.map((c) => (sleepMin(c) + (c.awake || 0)) / 60)))), tot = phases(g).reduce((a, [k]) => a + g[k], 0), bt = midTime(l.filter((x) => x.bed).map((x) => x.bed)), sc = avg(l.filter((x) => x.sleepScore != null).map((x) => x.sleepScore));
  return html`${head('Schlaf', d)}<div class="wrap gym body">
    <section class="bc"><p class="gbig"><b>${g.sleep != null ? `${hm(sleepMin(g))} Std.` : 'Keine Daten'}</b><span class="hint">${g.sleepScore != null ? `Score ${g.sleepScore} von 100` : g.sleep == null ? 'Für diese Nacht hat Garmin nichts geschickt.' : ''}</span></p>
      ${g.bed && g.up && html`<p>${g.bed} bis ${g.up} Uhr${g.sleepHr ? `, Puls im Schlaf ${g.sleepHr}` : ''}</p>`}
      ${staged(g) ? html`${bar(g)}<ul class="lg">${STAGES.filter(([k]) => g[k] != null).map(([k, n]) => html`<li><i class="s-${k}"></i><span>${n}</span><b>${hm(g[k])}</b><small>${tot ? Math.round(g[k] / tot * 100) : 0} %</small></li>`)}</ul>` : ''}</section>
    <section><h2>Verlauf</h2>${seg()}${l.length ? html`${figs([['Schnitt', `${hm(avg(l.map(sleepMin)))} Std.`], ['Ins Bett', bt || '–'], ['Score', sc != null ? String(Math.round(sc)) : '–']])}
      <div class="nights"><div class="ny">${[0, 3, 6, 9].filter((x) => x <= top).map((x) => html`<span style="bottom:${x / top * 100}%">${x}</span>`)}</div><div class="nc">${[3, 6, 9].filter((x) => x <= top).map((x) => html`<u style="bottom:${x / top * 100}%"></u>`)}${cols.map((c) => { const t = c.sleep == null ? 'keine Daten' : `${hm(sleepMin(c))} Std.${staged(c) ? `, ${phases(c).map(([k, n]) => `${n} ${hm(c[k])}`).join(', ')}` : ''}`, name = weeks ? `Woche ab ${fmt(c.date, { day: 'numeric', month: 'short' })}, Schnitt` : dLong(c.date); return html`<button data-act="${weeks ? 'k-none' : 'k-day'}" data-d="${c.date}" aria-pressed="${!weeks && c.date === d}" aria-label="${name}: ${t}" title="${name}: ${t}">${c.sleep == null ? '' : staged(c) ? [...STAGES].reverse().map(([k]) => c[k] > 0 && html`<i class="s-${k}" style="height:${c[k] / 60 / top * 100}%"></i>`) : html`<i class="s-all" style="height:${c.sleep / top * 100}%"></i>`}</button>`; })}</div></div>
      <div class="gends nx"><span>${fmt(cols[0].date, { day: 'numeric', month: 'short' })}</span><span>${weeks ? 'Schnitt in Stunden' : 'Stunden pro Nacht'}</span><span>${weeks ? 'Diese Woche' : 'Heute'}</span></div>
      <details><summary>Werte als Tabelle</summary><div class="scr"><table class="gtab"><thead><tr><th>${weeks ? 'Woche ab' : 'Nacht auf'}</th>${STAGES.map(([, n]) => html`<th>${n}</th>`)}<th>Schlaf</th></tr></thead><tbody>${[...cols].reverse().filter((c) => c.sleep != null).map((c) => html`<tr><td>${fmt(c.date, { day: 'numeric', month: 'numeric' })}</td>${STAGES.map(([k]) => html`<td>${c[k] != null ? hm(c[k]) : '–'}</td>`)}<td>${hm(sleepMin(c))}</td></tr>`)}</tbody></table></div></details>` : html`<p class="hint">In diesem Zeitraum gibt es keine Nächte.</p>`}</section></div>`;
}
const trend = (id, t, k, unit, text, more) => { const l = within(k); if (l.length < 2) return ''; plots[id] = () => overDays(within(k).map((x) => ({ d: x.date, v: x[k] })), unit, more?.()); const v = l.map((x) => x[k]); return html`<section><h2>${t}</h2><p class="gbig"><b>${de(v[v.length - 1])}${unit && ` ${unit}`}</b><span class="hint">Schnitt ${de(Math.round(avg(v) * 10) / 10)}</span></p>${raw(box(id, `${t} im Verlauf`))}<p class="hint">${text(v)}</p></section>`; };
export function pulsePage() {
  const d = day(), g = G.dayOf(d); if (!G.allDays().length) return noGarmin('Puls'); G.heart(d);
  const h = G.heartOf(d), list = G.allDays().sort((a, b) => a.date.localeCompare(b.date)), last = (k) => [...list].reverse().find((x) => x[k] != null), vo = last('vo2'), fa = last('fitAge');
  plots.tag = () => pulse(d);
  return html`${head('Puls', d)}<div class="wrap gym body">
    <section><h2>${d === today() ? 'Heute' : dLong(d)}</h2>${figs([['Ruhepuls', g.rhr ?? h?.rest ?? '–'], ['Niedrigster', g.hrMin ?? h?.min ?? '–'], ['Höchster', g.hrMax ?? h?.max ?? '–']])}
      ${h?.points.length ? html`${raw(box('tag', 'Pulsverlauf von 0 bis 24 Uhr'))}${g.bed && g.up && html`<p class="hint">Hinterlegt ist dein Schlaf. Tipp auf die Kurve, um einzelne Werte zu sehen.</p>`}` : html`<p class="hint">${h?.error ? h.error : h ? 'Für diesen Tag gibt es keinen Verlauf.' : 'Der Verlauf wird geladen …'}</p>`}</section>
    <section><h2>Über die Zeit</h2>${seg()}</section>
    ${trend('rhr', 'Ruhepuls', 'rhr', 'bpm', (v) => shift(v, 'Schläge', true) || 'Sinkt er über Wochen, wirst du meist fitter. Steigt er plötzlich, steckt oft Stress, wenig Schlaf oder ein Infekt dahinter.')}
    ${trend('hrv', 'Herzfrequenz\u00advariabilität', 'hrv', 'ms', (v) => `${shift(v, 'ms', false)} ${within('hrvLow').length > 1 ? 'Hinterlegt ist dein üblicher Bereich laut Garmin.' : ''}`.trim() || 'Höher heißt meist besser erholt. Vergleich dich nur mit dir selbst.', () => { const b = within('hrvLow').filter((x) => x.hrv != null); return b.length > 1 ? { band: b.map((x) => ({ d: x.date, lo: x.hrvLow, hi: x.hrvHigh })) } : {}; })}
    ${vo || fa ? html`<section><h2>Ausdauer</h2>${figs([...(vo ? [['VO₂max', de(vo.vo2)]] : []), ...(fa ? [['Fitnessalter', String(fa.fitAge)], ...(fa.age ? [['Echtes Alter', String(fa.age)]] : [])] : [])])}<p class="hint">Geschätzt von Garmin${vo ? `, VO₂max zuletzt ${relDay(vo.date).replace(/^(Heute|Gestern)$/, (x) => x.toLowerCase())}` : ''}.</p></section>${trend('vo2', 'VO₂max', 'vo2', '', () => 'Je höher, desto besser ist deine Ausdauer.')}` : ''}
    </div>`;
}
on({
  'k-span': (el) => { ui.kspan = +el.dataset.n; S.changed(); },
  'k-unit': (el) => { ui.tu = el.dataset.u; S.changed(); }, 'k-key': (el) => { ui.tk = el.dataset.k; if (el.dataset.u) ui.tu = el.dataset.u; S.changed(); },
  'k-day': (el) => { ui.hd = el.dataset.d; S.changed(); }, 'k-none': () => {},
});
