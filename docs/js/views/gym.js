// Workouts im Health-Bereich: Heute, Plan, Fortschritt, Kalender, dazu Training und Planeditor in voller Breite
import { html, raw, today, add, addMonth, monday, weekDays, day, wd, fmt, dLong, monthName } from '../util.js';
import * as S from '../store.js';
import * as Gym from '../gym.js';
import { icon, ui, on, onChange, btn, sheet, closeSheet, confirmSheet, f, toast } from '../ui.js';
import { shots, addShots, shotGrid, lists, dropShot } from '../photos.js';
const { de, pl, setText } = Gym, B = 'health/workouts';
const short = (d, o = { day: 'numeric', month: 'short' }) => fmt(d, o), inp = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const TABS = [['', 'Heute'], ['plan', 'Plan'], ['fortschritt', 'Fortschritt'], ['kalender', 'Kalender']];
export const solo = (r) => /^health\/workouts\/(training|bearbeiten)$/.test(r);

const PL = ['#d3222a', '#f2b705', '#1b9e4b', '#f4f4f4', '#3a404b', '#d3222a', '#f2b705'], PH = [150, 150, 132, 112, 96, 82, 70];
/** Langhantel: eine Scheibe je Seite für jeden Check-in der Woche. */
function barbell(n) {
  let s = '', x = 0;
  for (let i = 0; i < Math.min(n, 7); i++) { const h = PH[i], w = i < 3 ? 22 : 17; for (const X of [196 - x - w, 484 + x]) s += `<rect x="${X}" y="${80 - h / 2}" width="${w}" height="${h}" rx="5" fill="${PL[i]}"/><rect x="${X}" y="${80 - h / 2}" width="${w * 0.32}" height="${h}" rx="4" fill="#fff" opacity=".22"/>`; x += w + 3; }
  return html`<svg class="hantel" viewBox="0 0 680 160" role="img" aria-label="Langhantel mit ${pl(n, 'Scheibe', 'Scheiben')} je Seite, eine pro Check-in diese Woche">${raw(`<rect x="20" y="70" width="180" height="20" rx="4" fill="#b9c1cd"/><rect x="480" y="70" width="180" height="20" rx="4" fill="#b9c1cd"/><rect x="200" y="74" width="280" height="12" fill="#e4e8ee"/><path d="M250 74v12M255 74v12M260 74v12M265 74v12M415 74v12M420 74v12M425 74v12M430 74v12" stroke="#929cab" stroke-width="2"/><rect x="198" y="60" width="13" height="40" rx="3" fill="#cdd4de"/><rect x="469" y="60" width="13" height="40" rx="3" fill="#cdd4de"/>${s}`)}</svg>`;
}
const go = (to) => ({ to: to ? `${B}/${to}` : B });
const nums = (n) => (n ? `${pl(n, 'Check-in', 'Check-ins')} diese Woche` : 'Diese Woche noch kein Check-in');
/** Karte für die Health-Übersicht */
export function card() {
  const a = Gym.active(), n = Gym.inWeek(Gym.checked(), monday(today()));
  return html`<section class="gf" data-key="gym"><div class="sub"><h2>Workouts</h2>${btn('go', 'Übersicht', '', 'soft', go(''))}</div><p>${nums(n)}</p>${barbell(n)}
    ${a ? btn('go', a.editing ? 'Weiter bearbeiten' : 'Training fortsetzen', 'play', 'white', go('training')) : btn('g-pick', 'Gym-Session starten', 'play', 'white')}</section>`;
}
const head = (v) => html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="go" data-to="health" aria-label="Zurück zu Health">${icon('arrow-left')}</button><div><h1>Workouts</h1></div></div><div class="tabs gt" role="tablist">${TABS.map(([k, l]) => html`<button role="tab" aria-selected="${k === v}" data-act="go" data-to="${k ? `${B}/${k}` : B}">${l}</button>`)}</div></header>`;
export function render(sub) {
  const v = V[sub] ? sub : '';
  if (v === 'training' && !Gym.active()) { setTimeout(() => ui.go(B)); return ''; }
  if (v === 'bearbeiten' && !ui.gp) { setTimeout(() => ui.go(`${B}/plan`)); return ''; }
  return solo(`${B}/${v}`) ? html`<div class="wrap gym">${V[v]()}</div>` : html`${head(v)}<div class="wrap gym">${V[v]()}</div>`;
}
const none = () => html`<section class="empty"><h2>Leg zuerst deinen Trainingsplan fest</h2><p>Ein Plan ist ein Trainingstag mit Übungen, Sätzen und Gewicht. Danach startest du ihn mit einem Tipp.</p><div class="btns">${btn('gp-new', 'Eigenen Plan anlegen', 'plus')}${btn('gp-tpl', 'Vorlage Push, Pull, Beine')}</div></section>`;
const V = {
  '': () => {
    const c = Gym.checked(), t = today(), n = Gym.inWeek(c, monday(t)), ps = Gym.plans(), last = Gym.lastBy(), a = Gym.active(), next = Gym.nextPlan();
    return html`<section class="gf"><h2>${nums(n)}</h2>${barbell(n)}
      <div class="gw">${weekDays(monday(t)).map((d) => html`<div>${wd(d)}<i class="${c.has(d) ? 'on' : ''} ${d === t ? 'now' : ''}">${c.has(d) && html`<span class="vh">Check-in </span>`}${+d.slice(8)}</i></div>`)}</div>
      <div class="btns">${a ? btn('go', a.editing ? 'Weiter bearbeiten' : 'Training fortsetzen', 'play', 'white', go('training')) : next ? btn('g-start', `${next.name} starten`, 'play', 'white', { id: next.id }) : btn('g-start', 'Freies Training starten', 'play', 'white', { id: '' })}${!c.has(t) && btn('g-in', 'Nur einchecken', 'check', 'go', { d: t })}</div></section>
    ${ps.length ? html`<section><h2>Trainingsplan</h2><ul class="plain">${ps.map((p) => html`<li data-key="${p.id}"><span class="gn"><b>${p.name}</b><small>${pl(p.ex.length, 'Übung', 'Übungen')}, ${last[p.id] ? `zuletzt ${short(last[p.id])}` : 'noch nie trainiert'}</small></span>${btn('g-start', 'Starten', '', '', { id: p.id })}</li>`)}<li><span class="gn"><b>Freies Training</b><small>Ohne festen Plan</small></span>${btn('g-start', 'Starten', '', '', { id: '' })}</li></ul></section>` : none()}`;
  },
  plan: () => {
    const ps = Gym.plans();
    return html`${ps.length ? html`${ps.map((p, i) => html`<section class="gplan" data-key="${p.id}"><div class="sub"><h2>${p.name}</h2><span class="btns"><button class="ibtn" data-act="gp-up" data-id="${p.id}" aria-label="${p.name} nach oben" ${raw(i ? '' : 'disabled')}>${icon('chevron-up')}</button>${btn('gp-edit', 'Ändern', 'pencil', '', { id: p.id })}</span></div>
      <table class="gtab"><tbody>${p.ex.map((e) => html`<tr><td>${e.name}</td><td>${e.sets} × ${e.reps}</td><td>${e.weight ? `${de(e.weight)} kg` : 'ohne'}</td></tr>`)}</tbody></table></section>`)}${btn('gp-new', 'Neuer Plan', 'plus', 'pri')}` : none()}
    <details><summary>Aus dem Gym-Tracker übernehmen</summary><p class="hint">Im Gym-Tracker unter „Plan“ die Sicherung speichern und hier laden. Pläne, Trainings und Fotos kommen dazu, doppelt wird nichts.</p><label class="btn file">${icon('download')}Sicherung laden<input type="file" id="g-import" accept=".json,application/json" data-change="g-import"></label></details>`;
  },
  bearbeiten: () => {
    const p = ui.gp, box = (i, k, l, m) => html`<label class="fld"><span>${l}</span><input id="ge${i}-${k}" data-input="gp" data-i="${i}" data-f="${k}" inputmode="${m}" class="sel" value="${p.ex[i][k]}" autocomplete="off"></label>`;
    return html`<div class="gbar"><button class="ibtn" data-act="gp-cancel" aria-label="Abbrechen">${icon('x')}</button><h1>${p.id ? 'Plan ändern' : 'Neuer Plan'}</h1>${btn('gp-save', 'Speichern', '', 'pri')}</div>
    <label class="fld"><span>Name</span><input id="ge-name" data-input="gp" data-f="name" value="${p.name}" placeholder="z. B. Push" maxlength="40" autocomplete="off"></label>
    ${p.ex.map((e, i) => html`<section class="gex"><label class="fld"><span>Übung ${i + 1}</span><input id="ge${i}-name" data-input="gp" data-i="${i}" data-f="name" list="g-names" value="${e.name}" placeholder="z. B. Bankdrücken" maxlength="60" autocomplete="off"></label>
      <div class="four">${box(i, 'sets', 'Sätze', 'numeric')}${box(i, 'reps', 'Wdh.', 'numeric')}${box(i, 'weight', 'kg', 'decimal')}${box(i, 'rest', 'Pause s', 'numeric')}</div>
      <div class="gmv"><button class="ibtn" data-act="ge-move" data-i="${i}" data-n="-1" aria-label="Nach oben" ${raw(i ? '' : 'disabled')}>${icon('chevron-up')}</button><button class="ibtn" data-act="ge-move" data-i="${i}" data-n="1" aria-label="Nach unten" ${raw(i < p.ex.length - 1 ? '' : 'disabled')}>${icon('chevron-down')}</button><span class="grow"></span><button class="ibtn" data-act="ge-del" data-i="${i}" aria-label="Übung entfernen">${icon('trash-2')}</button></div></section>`)}
    ${btn('ge-add', 'Übung hinzufügen', 'plus', 'wide')}${p.id ? btn('gp-del', 'Plan löschen', 'trash-2', 'ghost') : ''}${names()}`;
  },
  training: () => {
    const a = Gym.active(), all = a.ex.flatMap((e) => e.sets);
    return html`<div class="gbar"><button class="ibtn" data-act="go" data-to="${B}" aria-label="Zurück, Training läuft weiter">${icon('arrow-left')}</button><div><h1>${a.planName}</h1><p class="hint">${a.live ? html`<span id="g-clock" data-keep>${clock(a)}</span> · ${all.filter((s) => s.done).length} von ${all.length} Sätzen` : dLong(a.date)}</p></div>${btn('g-finish', a.editing ? 'Speichern' : 'Beenden', '', 'go')}</div>
    ${a.ex.length ? '' : html`<p class="empty">Füg deine erste Übung hinzu, dann geht es los.</p>`}
    ${a.ex.map((e, i) => { const l = Gym.lastOf(e.id, a.work); return html`<section class="gex" data-key="x-${e.id}"><h2>${e.name}</h2><p class="hint">${l ? `Zuletzt ${short(l.w.date)}: ${l.sets.map(setText).join(', ')}` : e.plan ? `Plan: ${e.plan}` : 'Noch keine Werte'}</p>
      <div class="gset h"><span></span><span>kg</span><span>Wdh.</span><span>Fertig</span></div>
      ${e.sets.map((s, j) => html`<div class="gset ${s.done ? 'done' : ''}"><b>${j + 1}</b><div class="gst"><button data-act="g-step" data-i="${i}" data-j="${j}" data-n="-2.5" aria-label="2,5 kg weniger">−</button><input id="gw${i}-${j}" class="sel" data-input="g-set" data-i="${i}" data-j="${j}" data-f="w" inputmode="decimal" value="${inp(s.w)}" aria-label="Gewicht Satz ${j + 1}" autocomplete="off"><button data-act="g-step" data-i="${i}" data-j="${j}" data-n="2.5" aria-label="2,5 kg mehr">+</button></div><input id="gr${i}-${j}" class="sel" data-input="g-set" data-i="${i}" data-j="${j}" data-f="r" inputmode="numeric" value="${s.r}" aria-label="Wiederholungen Satz ${j + 1}" autocomplete="off"><button class="gck" data-act="g-tick" data-i="${i}" data-j="${j}" aria-pressed="${!!s.done}" aria-label="Satz ${j + 1} fertig">${icon('check')}</button></div>`)}
      <div class="btns">${btn('g-more', 'Satz', 'plus', 'ghost', { i })}${e.sets.length > 1 ? btn('g-less', 'Letzten Satz entfernen', '', 'ghost', { i }) : ''}</div></section>`; })}
    ${btn('g-ex', a.ex.length ? 'Weitere Übung' : 'Übung hinzufügen', 'plus', 'wide')}${btn('g-drop', a.editing ? 'Änderungen verwerfen' : 'Training verwerfen', '', 'ghost')}
    <div id="g-rest" class="grest" data-keep hidden><span>Pause <b id="g-left"></b></span><button data-act="g-rest15">+15 s</button><button data-act="g-restskip">Weiter</button></div>`;
  },
  fortschritt: () => {
    const c = Gym.checked(), m = monday(today()), ws = Gym.works(), ex = Gym.exercises(), st = Gym.streak(c);
    const ids = Object.keys(ex).filter((id) => ws.some((w) => w.ex.some((e) => e.id === id && e.sets.length))).sort((a, b) => ex[a].localeCompare(ex[b], 'de'));
    if (!ids.includes(ui.gx)) ui.gx = ws[ws.length - 1]?.ex[0]?.id || ids[0];
    const weeks = Array.from({ length: 12 }, (_, i) => { const w = add(m, -7 * (11 - i)); return { w, n: Gym.inWeek(c, w) }; }), mx = Math.max(1, ...weeks.map((w) => w.n)), k = ui.gm ||= 'max', r = ui.gr ??= 0;
    let body = html`<p class="hint">Sobald du dein erstes Training beendet hast, siehst du hier, wie sich dein Gewicht je Übung entwickelt.</p>`;
    if (ids.length) {
      const p = points(), mt = Gym.METRICS[k], a = p[0], l = p[p.length - 1], df = l && l.v - a.v;
      body = html`${f.select('gx', 'Übung', ui.gx, ids.map((i) => [i, ex[i]]), 'data-change="gx"')}
      <div class="span seg">${Object.entries(Gym.METRICS).map(([x, v]) => html`<button data-act="g-metric" data-k="${x}" aria-pressed="${x === k}">${x === 'orm' ? '1RM' : v[0]}</button>`)}</div>
      ${l ? html`<p class="gbig"><b>${de(l.v)} ${mt[1] || 'Wdh.'}</b><span class="hint">${p.length > 1 ? `${df > 0 ? '+' : df < 0 ? '−' : '±'}${de(Math.abs(df))} seit ${short(a.d, { day: 'numeric', month: 'short', year: 'numeric' })}` : `am ${short(l.d)}`}</span></p><div class="gchart" id="g-chart" data-keep><svg role="img" aria-label="${mt[0]} im Verlauf"></svg></div>` : html`<p class="hint gap">In diesem Zeitraum gibt es keine Einträge.</p>`}
      <div class="span seg">${[[90, '3 Monate'], [365, '1 Jahr'], [0, 'Alles']].map(([d, t]) => html`<button data-act="g-range" data-n="${d}" aria-pressed="${d === r}">${t}</button>`)}</div>
      ${k === 'orm' && html`<p class="hint">1RM ist das geschätzte Maximum für eine Wiederholung (Epley-Formel).</p>`}
      <details><summary>Werte als Tabelle</summary><table class="gtab"><thead><tr><th>Tag</th><th>${mt[0]}</th></tr></thead><tbody>${[...p].reverse().map((x) => html`<tr><td>${short(x.d, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${de(x.v)} ${mt[1]}</td></tr>`)}</tbody></table></details>`;
    }
    return html`<div class="figs"><div><span>Diesen Monat</span><b>${[...c].filter((d) => d.startsWith(today().slice(0, 7))).length}</b></div><div><span>Check-ins gesamt</span><b>${c.size}</b></div><div><span>Wochen in Folge</span><b>${st}</b></div></div>
    <section><h2>Gewicht je Übung</h2>${body}</section>
    <section><h2>Check-ins pro Woche</h2><div class="gcols">${weeks.map((w) => html`<div title="Woche ab ${short(w.w)}: ${w.n}">${w.n || ''}<i style="height:${w.n / mx * 115}px"></i></div>`)}</div><div class="gends"><span>Woche ab ${short(weeks[0].w)}</span><span>Diese Woche</span></div></section>`;
  },
  kalender: () => {
    const c = Gym.checked(), t = today(), s = (ui.gs ||= t), ym = s.slice(0, 7), first = ym + '-01', n = day(add(addMonth(ym, 1) + '-01', -1)).getDate(), off = (day(first).getDay() + 6) % 7, ph = shots('gphoto'), pd = new Set(ph.map((p) => p.date));
    const ws = Gym.works().filter((w) => w.date === s), mine = ph.filter((p) => p.date === s), hand = S.get(S.dayId('gday', s));
    return html`<section><div class="sub"><div><h2>${monthName(ym)}</h2><small>${pl([...c].filter((d) => d.startsWith(ym)).length, 'Check-in', 'Check-ins')}</small></div><span><button class="ibtn" data-act="g-month" data-n="-1" aria-label="Voriger Monat">${icon('chevron-left')}</button><button class="ibtn" data-act="g-month" data-n="1" aria-label="Nächster Monat" ${raw(ym >= t.slice(0, 7) ? 'disabled' : '')}>${icon('chevron-right')}</button></span></div>
      <div class="gcal">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((x) => html`<span>${x}</span>`)}${Array.from({ length: off }, () => html`<b></b>`)}${Array.from({ length: n }, (_, i) => { const d = add(first, i); return html`<button data-act="g-sel" data-d="${d}" class="${c.has(d) ? 'on' : ''} ${d === t ? 'now' : ''}" aria-pressed="${d === s}" ${raw(d > t ? 'disabled' : '')} aria-label="${dLong(d)}${c.has(d) ? ', Check-in' : ''}${pd.has(d) ? ', mit Foto' : ''}">${i + 1}${pd.has(d) ? icon('camera') : ''}</button>`; })}</div></section>
    <section><h2>${dLong(s)}</h2><div class="btns">${ws.length ? '' : hand ? btn('g-out', 'Check-in entfernen', '', '', { d: s }) : btn('g-in', 'Einchecken', 'check', 'go', { d: s })}<label class="btn file">${icon('camera')}Formfotos dazu<input type="file" id="g-photo" accept="image/*" multiple data-change="g-photo"></label></div>
      ${mine.length ? shotGrid(mine, `gym|${s}`) : ''}
      ${ws.map((w) => html`<div class="gwo" data-key="${w.id}"><div class="sub"><div><h3>${w.planName}</h3>${w.end && html`<small>${pl(Math.max(1, Math.round((w.end - w.start) / 6e4)), 'Minute', 'Minuten')}</small>`}</div><span><button class="ibtn" data-act="g-edit" data-id="${w.id}" aria-label="Training ändern">${icon('pencil')}</button><button class="ibtn" data-act="g-del" data-id="${w.id}" aria-label="Training löschen">${icon('trash-2')}</button></span></div><table class="gtab"><tbody>${w.ex.map((e) => html`<tr><td>${e.name}</td><td>${e.sets.map((x) => html`<div>${setText(x)}</div>`)}</td></tr>`)}</tbody></table></div>`)}
      ${s < t && Gym.plans().length ? html`<details><summary>Training nachtragen</summary><div class="btns">${Gym.plans().map((p) => btn('g-start', p.name, '', '', { id: p.id, d: s }))}</div></details>` : ''}</section>
    ${ph.length ? html`<section><h2>Alle Formfotos</h2>${shotGrid([...ph].reverse(), 'gym|', (p) => short(p.date, { day: 'numeric', month: 'short', year: '2-digit' }))}</section>` : ''}`;
  },
};
const names = () => html`<datalist id="g-names">${[...new Set([...Object.values(Gym.exercises()), ...Gym.COMMON])].map((n) => html`<option value="${n}"></option>`)}</datalist>`;
lists.gym = (d) => ({ list: d ? shots('gphoto').filter((p) => p.date === d) : shots('gphoto').reverse(), del: dropShot });
const points = () => { const p = Gym.series(ui.gx, ui.gm), min = ui.gr && add(today(), -ui.gr); return min ? p.filter((x) => x.d >= min) : p; };

/** Verlaufskurve mit Achse und Werten zum Antippen */
function chart() {
  const box = document.getElementById('g-chart'); if (!box) return;
  const svg = box.querySelector('svg'), p = points(), W = svg.clientWidth, H = svg.clientHeight, unit = Gym.METRICS[ui.gm][1]; if (!p.length || !W) return;
  let lo = Math.min(...p.map((x) => x.v)), hi = Math.max(...p.map((x) => x.v)); const step = Math.max(hi - lo, hi * 0.1, 4) / 3, mag = 10 ** Math.floor(Math.log10(step)), st = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= step);
  lo = Math.max(0, Math.floor(lo / st - 0.01) * st); hi = Math.ceil(hi / st + 0.01) * st;
  const L = de(hi).length * 8 + 12, R = W - 14, T = 30, Bt = H - 26, a = +day(p[0].d), z = +day(p[p.length - 1].d), X = (x) => (p.length < 2 ? (L + R) / 2 : L + 10 + (+day(x.d) - a) / (z - a) * (R - L - 10)), Y = (v) => Bt - (v - lo) / (hi - lo) * (Bt - T);
  let g = ''; for (let v = lo; v <= hi + st / 9; v += st) g += `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${de(v)}</text>`;
  const q = p.map((x) => [X(x), Y(x.v)]), dots = p.length <= 20 ? q : [q[q.length - 1]];
  g += `<text x="${p.length < 2 ? (L + R) / 2 : L + 4}" y="${H - 6}" ${p.length < 2 ? 'text-anchor="middle"' : ''}>${short(p[0].d)}</text>${p.length > 1 ? `<text x="${W - 2}" y="${H - 6}" text-anchor="end">${short(p[p.length - 1].d)}</text>` : ''}`;
  svg.innerHTML = `${g}<polyline points="${q.map((x) => x.join()).join(' ')}"/>${dots.map((x) => `<circle cx="${x[0]}" cy="${x[1]}" r="4.5"/>`).join('')}<g></g>`;
  const hov = svg.querySelector('g'), off = () => { box.querySelector('.gtip')?.remove(); hov.innerHTML = ''; }; off();
  svg.onpointermove = svg.onpointerdown = (e) => {
    const x = e.clientX - svg.getBoundingClientRect().left; let b = 0; q.forEach((c, i) => { if (Math.abs(c[0] - x) < Math.abs(q[b][0] - x)) b = i; }); off();
    hov.innerHTML = `<line x1="${q[b][0]}" x2="${q[b][0]}" y1="${T}" y2="${Bt}"/><circle cx="${q[b][0]}" cy="${q[b][1]}" r="6.5"/>`;
    const t = document.createElement('div'); t.className = 'gtip'; t.textContent = `${de(p[b].v)} ${unit || 'Wdh.'}, ${short(p[b].d, { day: 'numeric', month: 'short', year: 'numeric' })}`; box.append(t); t.style.left = `${Math.max(0, Math.min(W - t.offsetWidth, q[b][0] - t.offsetWidth / 2))}px`;
  };
  svg.onpointerleave = off;
}
export function after() { if (ui.route === `${B}/fortschritt`) chart(); else if (ui.route === `${B}/training`) tick(); }
addEventListener('resize', after);

// Uhr, Pause, Ton, Bildschirm wach halten
const p2 = (n) => String(n).padStart(2, '0');
const clock = (a) => { const s = Math.max(0, Math.floor((Date.now() - a.start) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${p2(m)}:${p2(s % 60)}` : `${m}:${p2(s % 60)}`; };
let ac = null, lock = null;
function beep() {
  try { for (const t of [0, 0.25, 0.5]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.25; o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.14); } } catch { /* ohne Ton */ }
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* kein Vibrieren */ }
}
function tick() {
  const a = Gym.active(), c = document.getElementById('g-clock'), r = document.getElementById('g-rest'); if (!a) { if (r) r.hidden = true; return; }
  if (c) c.textContent = clock(a);
  const l = a.rest ? Math.ceil((a.rest - Date.now()) / 1000) : 0;
  if (a.rest && l <= 0) { if (l > -3) { beep(); toast('Pause vorbei, nächster Satz'); } Gym.change((x) => { x.rest = 0; }); }
  if (r) { r.hidden = l <= 0; if (l > 0) document.getElementById('g-left').textContent = `${Math.floor(l / 60)}:${p2(l % 60)}`; }
}
setInterval(() => { if (Gym.active()) tick(); }, 500);
const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht erlaubt */ } };
const sleep = () => { lock?.release?.().catch(() => {}); lock = null; };
document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.route === `${B}/training` && Gym.active()?.live) wake(); });
document.addEventListener('focusin', (e) => { if (e.target.classList?.contains('sel')) setTimeout(() => { try { e.target.select(); } catch { /* egal */ } }); });

const mut = (fn) => { Gym.change(fn); S.changed(); };
const at = (a, el) => a.ex[+el.dataset.i].sets[+el.dataset.j];
function start(id, d) {
  closeSheet();
  if (Gym.active()) { toast('Beende zuerst dein laufendes Training'); return ui.go(`${B}/training`); }
  const p = id && S.get(id); Gym.begin(p && { id, ...p.data }, d); if (!d) wake(); ui.go(`${B}/training`);
}
function done() {
  const { a, best, n } = Gym.finish(); sleep();
  if (a.editing || a.date !== today()) { ui.gs = a.date; ui.go(`${B}/kalender`); } else ui.go(B);
  toast(best.length ? `Neues Höchstgewicht: ${best.join(', ')}` : `${pl(n, 'Satz', 'Sätze')} gespeichert${a.editing ? '' : ', Tag ist grün'}`);
}
/** Ohne Attribut würde der Abgleich mit dem neuen HTML eine getippte Zahl für unverändert halten. */
const typed = (el) => el.setAttribute('value', el.value);
export const inputs = {
  'g-set': (el) => { typed(el); Gym.change((a) => { const s = at(a, el), v = Gym.num(el.value); if (el.dataset.f === 'w') { s.w = v; s.touched = true; } else s.r = Math.round(v); }); },
  gp: (el) => { typed(el); (el.dataset.i == null ? ui.gp : ui.gp.ex[+el.dataset.i])[el.dataset.f] = el.value; },
};
onChange({
  gx: (el) => { ui.gx = el.value; S.changed(); },
  'g-photo': async (el) => { const l = [...el.files]; el.value = ''; if (l.length) await addShots('gphoto', ui.gs, l); },
  'g-import': async (el) => {
    const file = el.files[0]; el.value = ''; if (!file) return;
    try {
      const o = JSON.parse(await file.text()), n = Gym.importTracker(o), seen = new Set(S.all('gphoto').map((i) => i.data.src)); let k = 0;
      for (const p of Array.isArray(o.photos) ? o.photos : []) if (!seen.has(p.id) && /^\d{4}-\d{2}-\d{2}$/.test(p.date)) {
        const b = Uint8Array.from(atob(String(p.data).split(',')[1] || ''), (c) => c.charCodeAt(0)); k += await addShots('gphoto', p.date, [new Blob([b], { type: 'image/jpeg' })], { src: String(p.id) });
      }
      S.changed(); toast(`Übernommen: ${pl(n.w, 'Training', 'Trainings')}, ${pl(n.p, 'Plan', 'Pläne')}, ${pl(k, 'Foto', 'Fotos')}`);
    } catch (e) { S.changed(); toast(/Gym-Tracker/.test(e.message) ? e.message : 'Diese Datei konnte ich nicht vollständig lesen.'); }
  },
});
const swap = (l, i, j) => { [l[i], l[j]] = [l[j], l[i]]; };
const edit = (p) => { for (const e of p.ex) e.weight = inp(e.weight); ui.gp = p; ui.gp0 = JSON.stringify(p); ui.go(`${B}/bearbeiten`); };
on({
  'g-pick': () => { const ps = Gym.plans(), nx = Gym.nextPlan(), l = Gym.lastBy(); sheet({ title: 'Gym-Session starten', body: html`<ul class="plain">${[...ps].sort((a, b) => (b.id === nx.id) - (a.id === nx.id)).map((p) => html`<li><span class="gn"><b>${p.name}</b><small>${pl(p.ex.length, 'Übung', 'Übungen')}${l[p.id] ? `, zuletzt ${short(l[p.id])}` : ''}</small></span>${btn('g-start', 'Starten', '', p.id === nx.id ? 'pri' : '', { id: p.id })}</li>`)}<li><span class="gn"><b>Freies Training</b><small>Ohne festen Plan</small></span>${btn('g-start', 'Starten', '', ps.length ? '' : 'pri', { id: '' })}</li></ul>${ps.length ? '' : html`<p class="hint">Mit einem Plan sind Übungen, Sätze und Gewichte schon eingetragen.</p>${btn('gp-new', 'Plan anlegen', 'plus')}`}` }); },
  'g-start': (el) => start(el.dataset.id, el.dataset.d),
  'g-in': (el) => { const d = el.dataset.d; S.put('gday', { date: d }, 'private', S.dayId('gday', d)); toast('Eingecheckt'); },
  'g-out': (el) => { const id = S.dayId('gday', el.dataset.d); S.remove(id); toast('Check-in entfernt', () => S.restore(id)); },
  'g-step': (el) => mut((a) => { const s = at(a, el); s.w = Math.max(0, Math.round((s.w + +el.dataset.n) * 100) / 100); s.touched = true; }),
  'g-tick': (el) => {
    try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { /* ohne Ton */ }
    mut((a) => { const e = a.ex[+el.dataset.i], s = at(a, el); s.done = !s.done; if (!s.done) return; for (const n of e.sets.slice(+el.dataset.j + 1)) if (!n.done && !n.touched) n.w = s.w; if (a.live && e.rest) a.rest = Date.now() + e.rest * 1000; });
  },
  'g-more': (el) => mut((a) => { const l = a.ex[+el.dataset.i].sets, s = l[l.length - 1]; l.push({ w: s.w, r: s.r, done: false }); }),
  'g-less': (el) => mut((a) => { a.ex[+el.dataset.i].sets.pop(); }),
  'g-rest15': () => { Gym.change((a) => { a.rest += 15000; }); tick(); }, 'g-restskip': () => { Gym.change((a) => { a.rest = 0; }); tick(); },
  'g-ex': () => sheet({
    title: 'Übung hinzufügen', save: 'Hinzufügen', body: html`${f.text('name', 'Name der Übung', '', 'maxlength="60" list="g-names"')}${names()}`,
    onSave: (d) => {
      const n = d.name.trim(); if (!n) throw new Error('Bitte eine Übung eingeben.'); const id = Gym.exId(n);
      if (Gym.active().ex.some((e) => e.id === id)) throw new Error('Diese Übung ist schon dabei.');
      mut((a) => a.ex.push({ id, name: Gym.exercises()[id] || n, rest: 90, sets: Gym.buildSets({ id, sets: 3, reps: 10, weight: 0 }) }));
    },
  }),
  'g-drop': () => { const a = Gym.active(); confirmSheet(a.editing ? 'Änderungen verwerfen?' : 'Training verwerfen?', a.editing ? 'Das gespeicherte Training bleibt, wie es war.' : 'Die eingetragenen Sätze werden nicht gespeichert.', 'Verwerfen', () => { Gym.dropActive(); sleep(); ui.go(B); }); },
  'g-finish': () => {
    const all = Gym.active().ex.flatMap((e) => e.sets), open = all.filter((s) => !s.done).length; if (open === all.length) return toast('Hake zuerst mindestens einen Satz ab');
    if (!open) return done();
    confirmSheet('Training beenden?', `${pl(open, 'Satz ist', 'Sätze sind')} nicht abgehakt und ${open === 1 ? 'wird' : 'werden'} nicht gespeichert.`, 'Beenden', () => done());
  },
  'g-edit': (el) => { if (Gym.active()) return toast('Beende zuerst dein laufendes Training'); Gym.edit(el.dataset.id); ui.go(`${B}/training`); },
  'g-del': (el) => { const id = el.dataset.id; S.remove(id); toast('Training gelöscht', () => S.restore(id)); },
  'g-metric': (el) => { ui.gm = el.dataset.k; S.changed(); }, 'g-range': (el) => { ui.gr = +el.dataset.n; S.changed(); },
  'g-month': (el) => { const m = addMonth(ui.gs.slice(0, 7), +el.dataset.n), t = today(); ui.gs = t.startsWith(m) ? t : m + '-01'; S.changed(); },
  'g-sel': (el) => { ui.gs = el.dataset.d; S.changed(); },
  'gp-new': () => { closeSheet(); edit({ id: null, name: '', ex: [Gym.newEx()] }); },
  'gp-tpl': () => { Gym.addTemplate(); ui.go(`${B}/plan`); toast('Vorlage angelegt. Trag jetzt deine Gewichte ein.'); },
  'gp-edit': (el) => edit(JSON.parse(JSON.stringify({ ...S.get(el.dataset.id).data, id: el.dataset.id }))),
  'gp-up': (el) => { const l = Gym.plans(), i = l.findIndex((p) => p.id === el.dataset.id); if (i < 1) return; swap(l, i, i - 1); S.patchMany(l.map((p, k) => [p.id, { order: k }])); },
  'gp-cancel': () => { const out = () => { ui.gp = null; ui.go(`${B}/plan`); }; if (JSON.stringify(ui.gp) === ui.gp0) return out(); confirmSheet('Ohne Speichern schließen?', 'Deine Änderungen am Plan gehen verloren.', 'Schließen', out); },
  'gp-save': () => { try { Gym.savePlan(ui.gp); } catch (e) { return toast(e.message); } ui.gp = null; ui.go(`${B}/plan`); toast('Plan gespeichert'); },
  'gp-del': () => { const id = ui.gp.id; ui.gp = null; S.remove(id); ui.go(`${B}/plan`); toast('Plan gelöscht, deine Trainings bleiben', () => S.restore(id)); },
  'ge-add': () => { const l = ui.gp.ex, e = l[l.length - 1]; l.push(Gym.newEx('', e?.sets, e?.reps, 0, e?.rest)); ui.now(); document.getElementById(`ge${l.length - 1}-name`)?.focus(); },
  'ge-del': (el) => { ui.gp.ex.splice(+el.dataset.i, 1); S.changed(); }, 'ge-move': (el) => { const i = +el.dataset.i; swap(ui.gp.ex, i, i + +el.dataset.n); S.changed(); },
});
