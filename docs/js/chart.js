// Verlaufskurve mit Achse, Antippen und optionalem Normalbereich
import { fmt } from './util.js';
export const de = (n) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: n >= 10000 });
/** plots[id] = () => ({ pts: [{ x, v, t }], ticks: [[x, Text]], unit, band: [{ x, lo, hi }], shade: [x1, x2], gap, dots, line: [Anfang, Ende] }) für <div class="gchart" data-plot="id"> */
export const plots = {};
export const box = (id, label, cls = '') => `<div class="gchart ${cls}" id="plot-${id}" data-plot="${id}" data-keep><svg role="img" aria-label="${label}"></svg></div>`;
export function drawAll() { for (const el of document.querySelectorAll('[data-plot]')) { const o = plots[el.dataset.plot]?.(); if (o?.pts.length) plot(el, o); else el.querySelector('svg').innerHTML = ''; } }
addEventListener('resize', drawAll);
const line = (x1, x2, y1, y2, c = '') => `<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" ${c && `class="${c}"`}/>`;
function plot(el, { pts, ticks, unit = '', band, shade, gap = Infinity, dots = pts.length <= 20, from, to, line: tl }) {
  const svg = el.querySelector('svg'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const all = [...pts.map((p) => p.v), ...(band || []).flatMap((b) => [b.lo, b.hi])]; let lo = Math.min(...all), hi = Math.max(...all);
  const step = Math.max(hi - lo, hi * 0.1, 4) / 3, mag = 10 ** Math.floor(Math.log10(step)), st = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= step);
  lo = Math.max(0, Math.floor(lo / st - 0.01) * st); hi = Math.ceil(hi / st + 0.01) * st;
  const a = from ?? pts[0].x, z = to ?? pts[pts.length - 1].x, one = z === a, L = de(hi).length * 8 + 12, R = W - 14, T = 30, B = H - 26, X = (x) => (one ? (L + R) / 2 : L + 10 + (x - a) / (z - a) * (R - L - 10)), Y = (v) => B - (v - lo) / (hi - lo) * (B - T);
  let g = ''; if (shade) g += `<rect class="sh" x="${X(Math.max(a, shade[0]))}" width="${Math.max(0, X(Math.min(z, shade[1])) - X(Math.max(a, shade[0])))}" y="${T}" height="${B - T}"/>`;
  for (let v = lo; v <= hi + st / 9; v += st) g += `${line(L, W, Y(v), Y(v))}<text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${de(v)}</text>`;
  if (band?.length) g += `<path class="bd" d="M${band.map((b) => `${X(b.x)} ${Y(b.hi)}`).join('L')}L${[...band].reverse().map((b) => `${X(b.x)} ${Y(b.lo)}`).join('L')}Z"/>`;
  if (tl) g += `<line class="td" x1="${X(tl[0].x)}" x2="${X(tl[1].x)}" y1="${Y(tl[0].v)}" y2="${Y(tl[1].v)}"/>`;
  const q = pts.map((p) => [X(p.x), Y(p.v)]);
  ticks.forEach(([x, t], i) => { const n = ticks.length, px = X(x); g += `<text x="${n > 1 && i === n - 1 ? Math.min(px + 12, W - 2) : n > 1 && !i ? px - 6 : px}" y="${H - 6}" text-anchor="${n < 2 ? 'middle' : !i ? 'start' : i === n - 1 ? 'end' : 'middle'}">${t}</text>`; });
  let d = ''; q.forEach((c, i) => { d += `${!i || pts[i].x - pts[i - 1].x > gap ? 'M' : 'L'}${c[0].toFixed(1)} ${c[1].toFixed(1)}`; });
  g += `<path class="ln2" d="${d}"/>${(dots ? q : [q[q.length - 1]]).map((c) => `<circle cx="${c[0]}" cy="${c[1]}" r="4.5"/>`).join('')}<g></g>`; svg.innerHTML = g;
  const hov = svg.querySelector('g'), off = () => { el.querySelector('.gtip')?.remove(); hov.innerHTML = ''; }; off();
  svg.onpointermove = svg.onpointerdown = (e) => {
    const x = e.clientX - svg.getBoundingClientRect().left; let b = 0; q.forEach((c, i) => { if (Math.abs(c[0] - x) < Math.abs(q[b][0] - x)) b = i; }); off();
    hov.innerHTML = `${line(q[b][0], q[b][0], T, B, 'cr')}<circle cx="${q[b][0]}" cy="${q[b][1]}" r="6.5"/>`;
    const t = document.createElement('div'); t.className = 'gtip'; t.textContent = `${de(pts[b].v)}${unit && ` ${unit}`}, ${pts[b].t}`; el.append(t); t.style.left = `${Math.max(0, Math.min(W - t.offsetWidth, q[b][0] - t.offsetWidth / 2))}px`;
  };
  svg.onpointerleave = off;
}
const D = (d) => Date.parse(`${d}T12:00`);
/** Kurve über Tage aus [{ d: 'JJJJ-MM-TT', v }] */
export const overDays = (l, unit, more = {}) => ({ pts: l.map((p) => ({ x: D(p.d), v: p.v, t: fmt(p.d, { day: 'numeric', month: 'short', year: 'numeric' }) })), ticks: (l.length < 2 ? l : [l[0], l[l.length - 1]]).map((p) => [D(p.d), fmt(p.d, { day: 'numeric', month: 'short' })]), unit, ...more, band: more.band?.map((b) => ({ x: D(b.d), lo: b.lo, hi: b.hi })), line: more.line?.map((p) => ({ x: D(p.d), v: p.v })) });
