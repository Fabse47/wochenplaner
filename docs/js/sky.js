// Das große Widget auf der Startseite: eine Landschaft, die dem echten Sonnenstand folgt
import { html, raw, dLong, today } from './util.js';
import * as S from './store.js';
import { ui } from './ui.js';
const R = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Sonnenhöhe in Grad, ungefähr für Mitteleuropa (ohne Standortabfrage). */
export function sun(date, hour) {
  const y = date.getFullYear(), n = (date - new Date(y, 0, 0)) / 864e5, std = -Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset()) / 60;
  const dst = -date.getTimezoneOffset() / 60 - std, lat = 49.5 * R, dec = -23.44 * Math.cos(2 * Math.PI * (n + 10) / 365) * R, b = 2 * Math.PI * (n - 81) / 364;
  const eot = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60, st = hour - dst - 1 / 3 + eot;
  const elev = (h) => Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h * R)) / R;
  const H0 = Math.acos(clamp(-Math.tan(lat) * Math.tan(dec), -1, 1)) / R;
  // Im Winter geht die Sonne hier spätestens um halb sieben auf, damit der Morgen auch nach Morgen aussieht.
  let H = 15 * (st - 12); if (-H0 > -88 && H < 0) H = H > -88 ? H * H0 / 88 : -H0 - (-88 - H) * (180 - H0) / 92;
  const day = Math.abs(H) < H0;
  const hn = H > 0 ? H - H0 : H + 360 - H0;
  return { elev: elev(H), noon: elev(0), up: day, p: day ? (H + H0) / (2 * H0) : clamp(hn / (360 - 2 * H0)), morning: H < 0 };
}
const SKY = [ // Sonnenhöhe, Himmel oben, Himmel unten morgens, Himmel unten abends
  [-18, '#0a0f2e', '#1b2350', '#1b2350'], [-10, '#141a45', '#3c3a78', '#41336f'], [-5, '#2d3270', '#c58aa6', '#a4527f'], [-1, '#5b70b4', '#f9c0a6', '#f2875c'],
  [4, '#86b0e4', '#ffe0c2', '#ffc584'], [11, '#7cb8ef', '#e3f1fb', '#fbe6cf'], [30, '#56a5ec', '#cfe9fb', '#d8ecf9'],
];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => `rgb(${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t)).join(' ')})`;
function sky(e, morning) {
  const x = clamp(e, -18, 30), i = Math.max(1, SKY.findIndex((k) => k[0] >= x)), a = SKY[i - 1], b = SKY[i], t = (x - a[0]) / (b[0] - a[0]), c = morning ? 2 : 3;
  return [mix(a[1], b[1], t), mix(a[c], b[c], t)];
}
export const greeting = (h) => (h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17.5 ? 'Guten Tag' : 'Guten Abend');

const cloud = (c) => raw(`<svg class="cl ${c}" viewBox="0 0 120 44"><path d="M14 44a13 13 0 0 1-1-26 21 21 0 0 1 40-8 16 16 0 0 1 25 6 14 14 0 0 1 24 7 11 11 0 0 1 3 21z"/></svg>`);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stars = Array.from({ length: 58 }, (_, i) => `<circle cx="${(rnd() * 800).toFixed(0)}" cy="${(rnd() * 230).toFixed(0)}" r="${(0.7 + rnd() * 1.2).toFixed(1)}"${i % 4 ? '' : ` class="tw" style="--d:${(rnd() * 5).toFixed(1)}s"`}/>`).join('');

// Die vier Landschaften. p() malt eine Fläche, deren Farbe nachts von selbst dunkler wird.
// Auf dem Handy ist etwa x 245 bis 555 zu sehen, unter y 235 steht die Begrüßung.
const p = (d, c, x = '') => `<path class="f ${x}" d="${d}" style="--f:${c}"/>`, o = (x, y, r, c) => `<circle class="f" cx="${x}" cy="${y}" r="${r}" style="--f:${c}"/>`;
const at = (x, y, s, inner, d) => `<g transform="translate(${x} ${y}) scale(${s})">${d == null ? inner : `<g class="sway" style="--d:${d}s">${inner}</g>`}</g>`;
const land = (inner, up) => `<svg class="land" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice"><g transform="translate(0 ${-up})">${inner}</g></svg>`;
const flakes = (n, cls) => Array.from({ length: n }, (_, i) => `<i class="fl ${cls} v${i % 4}" style="left:${(rnd() * 104 - 4).toFixed(1)}%;--d:${(rnd() * 16).toFixed(1)}s;--t:${(9 + rnd() * 9).toFixed(1)}s;--x:${(rnd() * 22 - 6).toFixed(0)}cqw;--s:${(0.6 + rnd() * 0.8).toFixed(2)}"></i>`).join('');

const ME = 'oklch(from var(--acc) .84 min(c,.11) h)', ME2 = 'oklch(from var(--acc) .74 min(c,.14) h)';
const blossom = (x, y, s, d) => at(x, y, s, p('M-4 0C-2-18-4-26-13-40l4-2C-4-32-1-30 0-26 1-36 6-42 14-48l3 3C7-36 4-22 5 0z', '#7a5548') + o(-16, -46, 17, ME2) + o(15, -50, 18, ME2) + o(0, -64, 20, ME) + o(-24, -58, 12, ME) + o(25, -62, 12, ME) + o(4, -44, 13, ME) + o(-6, -72, 5, '#fff') + o(18, -56, 4, '#fff') + o(-18, -50, 4, '#fff'), d);
const flower = (x, y, c, d) => at(x, y, 1, p('M-1 0h2v-15h-2z', '#4f9a62') + o(-3.6, -17, 3.2, c) + o(3.6, -17, 3.2, c) + o(0, -20.6, 3.2, c) + o(0, -13.4, 3.2, c) + o(0, -17, 2.3, '#ffd45e'), d);
const tree = (x, y, s, c, c2, d) => at(x, y, s, p('M-4 0-2-34h4L4 0z', '#5f3d30') + o(-14, -44, 17, c) + o(14, -44, 17, c) + o(0, -62, 20, c) + o(-6, -66, 9, c2) + o(12, -50, 7, c2) + o(-16, -46, 6, c2), d);
const tier = (a, b, w, c) => { const y = a + (b - a) * 0.56, h = w * 0.56; return p(`M0 ${a}L${w} ${b}Q0 ${b + 5}-${w} ${b}z`, c) + p(`M0 ${a}L${h} ${y}L${h * 0.5} ${y - 4}L${h * 0.2} ${y + 2}L${-h * 0.25} ${y - 4}L${-h * 0.6} ${y + 2}L${-h} ${y}z`, '#fbfdff'); };
const fir = (x, y, s, d) => at(x, y, s, p('M-3 0h6v-10h-6z', '#5b4438') + tier(-46, -7, 27, '#2f6a60') + tier(-62, -26, 21, '#37776b') + tier(-78, -46, 15, '#418576'), d);
const shade = (x, y, s) => at(x, y, s, p('M0-74 14-48H8l13 21h-7L27-4H-27l13-23h-7L-8-48h-6z', '#27495a'));
const palm = (x, y, s) => at(x, y, s, p('M-5 0C2-34 4-66 18-100l6 3C12-66 10-34 6 0z', '#8a6146') + `<g transform="translate(21 -100)"><g class="sway big" style="--d:1s">${['M0 0C-18-22-44-20-60 2-42-8-20-8 0 0z', 'M0 0C-8-28-34-40-56-32-34-28-14-16 0 0z', 'M0 0C4-28 28-42 52-34 30-28 12-16 0 0z', 'M0 0C20-20 48-16 60 8 42-6 20-8 0 0z', 'M0 0C16 0 34 16 34 38 26 20 14 8 0 0z', 'M0 0C-16 2-34 18-32 38-24 20-14 8 0 0z'].map((d, i) => p(d, i % 2 ? '#2f8f63' : '#3fa772')).join('')}</g></g>`);

const LAND = {
  fruehling: () => land(p('M0 168c90-44 160-34 250-8 80 23 150-34 250-30 110 5 190 46 300 28v142H0z', '#bfe0b4') + p('M0 206c100-46 180-26 290-8 120 20 190-42 300-34 90 6 150 30 210 22v114H0z', '#8fc987')
    + blossom(296, 203, 0.86, 0) + blossom(498, 186, 1.05, 1.4) + blossom(108, 196, 1, 0.7) + blossom(668, 182, 1.2, 2) + blossom(610, 178, 0.6, 1) + blossom(210, 192, 0.55, 2.4)
    + p('M0 236c120-26 210-14 330-6 170 11 300-32 470-4v110H0z', '#2c6a4b') + [[20, 238], [58, 232], [130, 226], [178, 226], [262, 230], [284, 231], [330, 234], [372, 236], [420, 235], [452, 233], [508, 226], [540, 223], [600, 217], [652, 215], [706, 217], [760, 222]].map(([x, y], i) => flower(x, y + 1, ['#fff', ME, '#ffe08a', '#c9b6ff'][i % 4], i % 5)).join(''), 14) + flakes(12, 'petal'),
  sommer: () => land(p('M560 166c30-30 66-34 100-22 40-20 90-8 140 22z', '#8fbfae') + p('M0 166h800v90H0z', '#36a3c6') + p('M0 184h800v72H0z', '#2c93ba') + `<g class="wave w1">${p('M-60 190q15-6 30 0t30 0 30 0 30 0V192H-60zM300 186q15-6 30 0t30 0 30 0 30 0v2H300zM520 196q15-6 30 0t30 0 30 0 30 0v2H520z', '#bfe8f2')}</g>`, 30)
    + '<i class="glit"></i>' + raw('<svg class="boat" viewBox="0 0 40 40"><path class="f" style="--f:#fff" d="M19 3v24H5z"/><path class="f" style="--f:oklch(from var(--acc) .72 min(c,.15) h)" d="M21 8l13 19H21z"/><path class="f" style="--f:#7b4a35" d="M3 30h34l-6 8H9z"/></svg>').s
    + land(`<g class="wave w2">${p('M-40 226c120-8 200 14 330 2 150-14 240-34 560-34v60H-40z', '#d9f3f7')}</g>` + p('M0 234c130-10 210 10 330-2 150-15 260-34 470-32v100H0z', '#f4d7a4') + p('M0 246c140-10 220 6 340-4 150-13 260-28 460-26v84H0z', '#edc88c')
      + palm(292, 238, 0.98) + palm(694, 214, 1.15) + palm(90, 244, 0.9)
      + at(478, 224, 1, p('M-1.6 6h3.2v-62h-3.2z', '#fff7ec') + p('M-40-34C-36-62-16-72 0-72s36 10 40 38c-7-5-13-5-20 0-6-5-13-5-20 0-7-5-13-5-20 0-7-5-13-5-20 0z', ME2) + p('M-20-34C-18-58-8-72 0-72s18 14 20 38c-6-5-13-5-20 0-7-5-13-5-20 0z', '#fff') + p('M8 4 50 0l8 6-44 5z', '#4f7fb5') + p('M20 3l8-1 7 6-8 1z', '#fff'))
      + at(400, 232, 1, o(0, 0, 8, '#fff') + p('M0-8a8 8 0 0 1 7 4L0 0zM7 4a8 8 0 0 1-7 4V0zM-7 4a8 8 0 0 1 0-8L0 0z', '#f2553d'))
      + p('M0 256c130-24 230-12 350-14 170-3 280-26 450-10v110H0z', '#8f5238'), 30),
  herbst: () => land(p('M0 170q20-34 46-20 14-34 44-14 24-32 52-6 22-30 52-6 26-30 54-2 20-28 50-4 26-34 56-4 24-30 52-2 26-28 54-2 24-30 54 0 26-30 52-2 26-28 54 0 24-28 52 0 26-24 52 0 28-22 76 4v158H0z', '#e9bd83')
    + p('M0 200q24-36 56-16 24-30 56-4 26-34 60-4 28-30 60-2 24-34 58-6 30-28 60 0 26-34 60-4 28-30 58-2 26-32 60-4 28-30 60 0 28-30 60-2 26-28 58 0 28-26 94 4v144H0z', '#d08a4c')
    + '<defs><linearGradient id="mg" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect class="mist" x="-60" y="160" width="920" height="62" fill="url(#mg)"/>'
    + tree(300, 236, 1.15, '#e2832f', '#f3ad4e', 0) + tree(388, 232, 0.86, '#c44a2c', '#e2703f', 1.6) + tree(470, 230, 1.3, '#e9a93a', '#f7ca62', 0.8) + tree(540, 226, 0.9, '#b23c29', '#d95d3a', 2.2)
    + tree(60, 240, 1.3, '#c44a2c', '#e2703f', 1) + tree(150, 236, 1, '#e9a93a', '#f7ca62', 2) + tree(226, 236, 1.2, '#b23c29', '#d95d3a', 0.4) + tree(626, 222, 1.35, '#e2832f', '#f3ad4e', 1.2) + tree(716, 224, 1.05, '#c44a2c', '#e2703f', 0.2) + tree(780, 226, 1.3, '#e9a93a', '#f7ca62', 1.9)
    + p('M0 240c130-20 220-8 340-8 170 0 290-26 460-8v110H0z', '#52302a') + [[270, 238, '#e2832f'], [284, 236, '#c44a2c'], [345, 233, '#e9a93a'], [430, 232, '#b9482e'], [446, 231, '#e2832f'], [516, 227, '#e9a93a'], [90, 235, '#c44a2c'], [190, 232, '#e9a93a'], [650, 221, '#e2832f'], [740, 224, '#c44a2c']].map(([x, y, c]) => p(`M${x} ${y}q7-9 15-3-3 9-15 3z`, c)).join('')
    + at(412, 234, 1, p('M-2.5 0h5v-9h-5z', '#f6e7d2') + p('M-10-8C-9-20 9-20 10-8z', '#d1402b') + o(-3, -13, 1.6, '#fff') + o(4, -11.5, 1.4, '#fff')) + at(425, 234, 0.7, p('M-2.5 0h5v-9h-5z', '#f6e7d2') + p('M-10-8C-9-20 9-20 10-8z', '#d1402b') + o(1, -13, 1.8, '#fff')), 18) + flakes(16, 'leaf'),
  winter: () => land(p('M0 176 90 96l52 42 74-72 82 78 60-50 76 66 70-84 88 88 60-46 148 96v108H0z', '#c9d8ea') + p('M216 66l82 78-34-14-22 12-26-24-30 26-44-6zM504 76l88 88-40-16-20 10-26-26-24 22-24-2zM90 96l52 42-26-6-22 10-34-18z', '#f7fafe')
    + p('M0 202c90-40 170-30 262-8 100 24 170-26 280-30 100-3 180 34 258 26v110H0z', '#e2ecf7') + fir(268, 206, 0.8, 0) + fir(302, 214, 1.1, 1.3) + fir(508, 194, 1, 0.6) + fir(540, 200, 0.72, 2) + fir(466, 200, 0.58, 1) + fir(100, 206, 1.1, 0.4) + fir(140, 212, 0.8, 1.8) + fir(640, 196, 1.2, 1) + fir(690, 204, 0.85, 0.2) + fir(376, 214, 0.5, 1.5)
    + p('M0 226c130-28 220-10 330-6 170 6 300-30 470-6v86H0z', '#f4f8fd') + p('M0 246c140-20 230-8 340-6 170 3 290-24 460-6v110H0z', '#27495a') + [20, 74, 170, 234, 344, 420, 566, 610, 730, 772].map((x, i) => shade(x, 262 - (i % 3) * 3, 0.5 + (i % 3) * 0.12)).join(''), 22) + flakes(26, 'snow'),
};
export const SEASONS = { fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst', winter: 'Winter' };
/** Meteorologische Jahreszeiten: ab März, Juni, September, Dezember */
export const season = (d = new Date()) => ui.season || ['winter', 'fruehling', 'sommer', 'herbst'][Math.floor(((d.getMonth() + 1) % 12) / 3)];
const markup = (s) => html`<div class="glow"></div>${raw(`<svg class="stars" viewBox="0 0 800 300" preserveAspectRatio="xMidYMin slice">${stars}</svg>`)}<i class="shoot"></i><i class="orb sunny"></i><i class="orb moon"></i>
  ${cloud('c1')}${cloud('c2')}${cloud('c3')}${s === 'winter' ? '' : raw('<svg class="birds" viewBox="0 0 60 26"><path d="M2 12q6-7 11 0 5-7 11 0M30 20q5-6 9 0 4-6 9 0M34 6q4-5 7 0 3-5 7 0"/></svg>')}
  ${raw(LAND[s]())}<div class="say"><h1></h1><p></p></div>`;

let el = null, timer = null, shown = null;
export function mountSky() {
  const n = document.getElementById('sky'); if (!n) { clearInterval(timer); timer = null; el = null; return; }
  if (n !== el) {
    el = n; shown = season(); el.innerHTML = markup(shown).s; el.dataset.s = shown; el.style.setProperty('--off', `${-(performance.now() / 1000).toFixed(1)}s`);
    el.style.setProperty('--sy', '88%'); el.style.setProperty('--my', '88%'); el.offsetWidth; // Sonne geht beim Öffnen auf
    clearInterval(timer); timer = setInterval(paint, 30e3);
  }
  paint();
}
export function paint() {
  if (!el) return;
  if (shown !== season()) { shown = season(); el.innerHTML = markup(shown).s; el.dataset.s = shown; }
  const now = new Date(), h = ui.clock ?? now.getHours() + now.getMinutes() / 60, s = sun(now, h), [a, b] = sky(s.elev, s.morning);
  const set = (k, v) => el.style.setProperty(k, v), x = `${(9 + 82 * s.p).toFixed(1)}%`, arc = Math.sin(Math.PI * s.p);
  set('--a', a); set('--b', b); set('--n', clamp((3 - s.elev) / 12).toFixed(3)); set('--st', clamp((-5 - s.elev) / 7).toFixed(2));
  set('--sx', s.up ? x : s.morning ? '9%' : '91%'); set('--sy', s.up ? `${(54 - 38 * arc).toFixed(1)}%` : '88%');
  set('--mx', s.up ? (s.p < 0.5 ? '91%' : '9%') : x); set('--my', s.up ? '88%' : `${(50 - 32 * arc).toFixed(1)}%`);
  el.querySelector('h1').textContent = `${greeting(h)}, ${S.kv.me.name}`; el.querySelector('p').textContent = dLong(today());
}
