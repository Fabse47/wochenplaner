// Start, Navigation, Zeichnen
import { html, raw } from './util.js';
import * as S from './store.js';
import * as Y from './sync.js';
import * as A from './apple.js';
import { icon, ui, actions, forms, changes, on, onForm, submitSheet, sheet, f, btn, toast } from './ui.js';
import home from './views/home.js';
import tagebuch, { inputs as diary } from './views/tagebuch.js';
import { inputs as gym, solo } from './views/gym.js';
import * as Goo from './google.js';
import * as G from './garmin.js';
import * as P from './people.js';
import { morph } from './morph.js';
import { paint } from './sky.js';
import kalender from './views/kalender.js';
import vision from './views/vision.js';
import ordner, { folders, folderIcon, uniId } from './views/ordner.js';
import routinen from './views/routinen.js';
import finanzen from './views/finanzen.js';
import health from './views/health.js';
import einstellungen, { colorPick, accountForm, COLORS } from './views/einstellungen.js';

const V = { home, kalender, vision, ordner, routinen, finanzen, health, tagebuch, einstellungen };
const inputs = { ...diary, ...gym };
const root = document.documentElement, app = document.getElementById('app');
const DEMO = !!globalThis.WP_DEMO;
let open = false, obStep = 'ich';

ui.go = (r) => { if (r === 'einstellungen') P.refresh(); open = false; if (DEMO) { ui.route = r; draw(true); } else if (location.hash === `#/${r}`) draw(true); else location.hash = `#/${r}`; };
const link = (to, ic, label, x = '') => { const cur = ui.route === to || (to !== 'home' && ui.route.startsWith(to + '/')); return html`<a href="#/${to}" data-act="go" data-to="${to}" ${raw(cur ? 'aria-current="page"' : '')} title="${label}">${icon(ic)}<span>${label}</span>${x}</a>`; };
const folder = (o) => link(`ordner/${o.id}`, folderIcon(o), o.data.name, o.scope === 'shared' ? html`<i class="dot" style="--c:${S.person(o.by).color}" title="Gemeinsam"></i>` : '');
const rail = () => html`<nav class="rail ${open ? 'open' : ''}" aria-label="Bereiche"><button class="ibtn burger" data-act="rail" aria-expanded="${open}" aria-label="Leiste ${open ? 'einklappen' : 'ausklappen'}">${icon(open ? 'x' : 'menu')}</button>
  ${link('home', 'house', 'Home')}${link('kalender', 'calendar-days', 'Kalender')}${link('vision', 'sparkles', 'Vision 2027')}${folders().filter((o) => o.id === uniId()).map(folder)}
  ${link('routinen', 'repeat', 'Routinen und Habits')}${link('finanzen', 'rainbow', 'Finanzplaner')}${link('health', 'heart-pulse', 'Health')}${link('tagebuch', 'book-open', 'Tagebuch')}${link('einstellungen', 'settings', 'Einstellungen')}
  ${Y.configured && Y.state.user && Y.state.error ? html`<button data-act="sync-now" title="Nicht abgeglichen">${icon('cloud-off')}<span>Offline</span></button>` : ''}
  <hr>${folders().filter((o) => o.id !== uniId()).map(folder)}<button class="add" data-act="fo-new" title="Neuer Ordner">${icon('folder-plus')}<span>Neuer Ordner</span></button></nav>`;

const newbie = () => !!Y.state.user?.app_metadata?.start;
function start() {
  const c = ui.obColor || S.kv.me?.color || COLORS[0][0], card = (x) => html`<main class="start" id="main"><div class="card">${x}</div></main>`;
  if (newbie()) return card(html`<h1>Willkommen, ${S.kv.me?.name}</h1><p>Such dir ein eigenes Passwort aus. Das Startpasswort gilt danach nicht mehr.</p><form data-form="ob-pw">${f.text('pw', 'Eigenes Passwort, mindestens 8 Zeichen', '', 'type="password" autocomplete="new-password"')}${colorPick(c)}<p class="err" id="ob-err" role="alert" hidden></p><button class="btn pri big">Los geht's</button></form>`);
  if (Y.configured && !Y.state.user && (obStep === 'konto' || ui.first === false)) return ui.first && S.kv.me?.name
    ? card(html`<h1>Dein Konto</h1><p>Du richtest den Planer gerade ein, deins ist das erste Konto. Die zweite Person legst du danach in den Einstellungen an.</p>${accountForm('up')}<button class="lnk" data-act="ob-back">Zurück</button>`)
    : card(html`<h1>Anmelden</h1><p>Nimm deine E-Mail und dein Passwort oder das Startpasswort, das du bekommen hast.</p>${accountForm('in')}${S.kv.me?.name ? html`<button class="lnk" data-act="ob-skip">Erst mal nur auf diesem Gerät</button>` : ''}`);
  return card(html`<h1>Schön, dass du da bist</h1><p>Wie heißt du, und welche Farbe gehört dir? Beides steht später an allem, was du mit jemandem teilst.</p><form data-form="ob">${f.text('name', 'Dein Name', S.kv.me?.name || '', 'maxlength="40" autocomplete="given-name"')}${colorPick(c)}<button class="btn pri big">Los geht's</button></form>${Y.configured && !Y.state.user ? html`<button class="lnk" data-act="ob-login">Ich habe schon ein Konto</button>` : ''}`);
}
const waiting = () => newbie() || !S.kv.me?.name || (obStep === 'konto' && !Y.state.user);

let queued = false;
export const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
/** Sofort zeichnen, damit ein Feld noch im selben Tipp den Fokus bekommt. Nur dann öffnet das iPhone die Tastatur. */
ui.now = () => draw();
let shown = null;
function draw(top) {
  theme();
  let out, where, view;
  if (waiting()) { out = start(); where = 'start'; } else {
    const [v, id] = route2(ui.route); view = V[v] || home; where = ui.route;
    document.title = v === 'home' ? 'Wochenplaner' : `${v === 'ordner' ? S.get(id)?.data.name || 'Ordner' : view.title}, Wochenplaner`;
    out = html`${rail()}${open && html`<div class="scrim" id="scrim" data-act="rail"></div>`}<main id="main" class="v-${v}" data-key="m-${where}" tabindex="-1">${view.render(id)}</main>`;
  }
  const t = document.createElement('template'); t.innerHTML = out.s;
  const old = document.getElementById('main'); if (old && where !== shown) old.removeAttribute('id'); // andere Seite: frisch aufbauen
  morph(app, t.content); app.classList.toggle('solo', where !== 'start' && solo(where));
  shown = where; view?.after?.();
  if (top) scrollTo(0, 0);
}
/** Alte Adresse "woche" zeigt weiter auf den Kalender. */
const route2 = (r) => { const [v, ...id] = r.split('/'); return [v === 'woche' ? 'kalender' : v, id.join('/')]; };
function theme() {
  const host = root.dataset.theme, m = S.kv.ui?.mode || 'auto', c = S.kv.me?.name ? S.kv.me.color : ui.obColor || S.kv.me?.color || COLORS[0][0];
  const dark = m === 'auto' ? (host ? host === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches) : m === 'dark';
  root.dataset.mode = dark ? 'dark' : 'light'; root.style.setProperty('--acc', c);
  const p = S.partner(); root.style.setProperty('--other', p?.color || c);
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = c;
}

on({
  go: (el) => ui.go(el.dataset.to), rail: () => { open = !open; draw(); },
  'ob-login': () => { ui.first = false; obStep = 'konto'; draw(true); },
  'ob-skip': () => { obStep = 'fertig'; seed(); ui.go('home'); }, 'ob-back': () => { obStep = 'ich'; draw(true); },
});
onForm({ 'ob-pw': async (d) => {
  const bad = (m) => { const e = document.getElementById('ob-err'); e.textContent = m; e.hidden = false; };
  if (d.pw.length < 8) return bad('Mindestens 8 Zeichen, bitte.');
  try {
    await Y.newPassword(d.pw); await P.call('claimed'); await Y.reloadUser();
    if (ui.obColor) { S.kv.me = { ...S.kv.me, color: ui.obColor }; S.save('me'); await Y.saveProfile(); }
    obStep = 'fertig'; ui.route = 'home'; seed(); draw(true); P.refresh();
  } catch (e) { bad(e.code === 'offline' ? e.message : Y.explain(e)); }
}, ob: (d) => {
  if (!d.name.trim()) return toast('Wie dürfen wir dich nennen?');
  S.kv.me = { id: S.kv.me?.id || 'local', color: ui.obColor || COLORS[0][0], name: d.name.trim() }; S.save('me');
  if (Y.configured && !Y.state.user) { obStep = 'konto'; draw(true); } else { obStep = 'fertig'; Y.saveProfile().catch(() => {}); seed(); draw(true); P.refresh(); }
} });
/** Der Ordner "Uni" ist von Anfang an da (kann gelöscht werden). */
function seed() { const id = S.dayId('folder', 'uni'); if (!S.items.has(id)) S.put('folder', { name: 'Uni', icon: 'graduation-cap' }, 'private', id); }

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.tagName === 'A') { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); }
  actions[el.dataset.act]?.(el, e);
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id === 'sheet-form') return submitSheet(e.target);
  const fn = forms[e.target.dataset.form]; if (!fn) return;
  const d = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('button.pri');
  if (e.target.classList.contains('quick')) { const i = e.target.querySelector('input'); i.value = ''; i.focus(); }
  if (b) b.disabled = true;
  try { await fn(d, e.target); } finally { if (b) b.disabled = false; }
});
document.addEventListener('change', (e) => { const k = e.target.dataset.change || (e.target.name === 'mode' && 'mode'); if (k) changes[k]?.(e.target); });
document.addEventListener('input', (e) => { const k = e.target.dataset?.input; if (k === 'clock') { ui.clock = +e.target.value; paint(); } else if (k) inputs[k]?.(e.target); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { open = false; draw(); } });
// Aufgaben am Rechner auf einen anderen Tag ziehen
let drag = null;
document.addEventListener('dragstart', (e) => { const t = e.target.closest?.('[data-drag]'); drag = t?.dataset.drag; if (drag) e.dataTransfer.setData('text/plain', drag); });
document.addEventListener('dragover', (e) => { if (drag && e.target.closest('[data-drop]')) e.preventDefault(); });
document.addEventListener('drop', (e) => { const z = e.target.closest('[data-drop]'); if (!drag || !z) return; e.preventDefault(); if (S.get(drag)?.kind === 'task') S.patch(drag, { day: z.dataset.drop || null, week: ui.week }); drag = null; });

const route = () => { if (location.hash.startsWith('#/')) ui.route = decodeURIComponent(location.hash.slice(2)) || 'home'; open = false; draw(true); };
addEventListener('hashchange', route);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => draw());
new MutationObserver(() => draw()).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

(async () => {
  if (DEMO) globalThis.WP_DEMO({ S, A, Y, ui }); else await S.open();
  S.listen(redraw, () => Y.soon());
  if (S.kv.me?.name) obStep = 'fertig';
  // Link aus der Einladung: #/anmelden/name@mail.de
  const inv = !DEMO && location.hash.match(/^#\/anmelden\/?(.*)/); if (inv) { ui.mail = decodeURIComponent(inv[1]); history.replaceState(null, '', location.pathname + location.search); if (!S.kv.me?.name) { ui.first = false; obStep = 'konto'; } }
  else if (!DEMO && Y.configured && !S.kv.me?.name) P.call('state').then((r) => { ui.first = r.first; if (!Y.state.user) draw(); }).catch(() => {});
  if (DEMO) ui.demo = true;
  if (!DEMO && location.hash.startsWith('#/')) ui.route = decodeURIComponent(location.hash.slice(2)) || 'home';
  draw(true);
  if (DEMO) return;
  // Nach Mitternacht oder nach längerer Pause mit dem richtigen Tag weitermachen
  let last = new Date().toDateString();
  document.addEventListener('visibilitychange', () => { const n = new Date().toDateString(); if (!document.hidden && n !== last) { last = n; ui.day = ui.sel = ui.hd = ui.gs = ui.dd = ui.week = ui.month = null; draw(); } if (!document.hidden) { paint(); G.pull(); Goo.ensure(); } });
  await Y.start({
    status: () => { if (ui.route === 'einstellungen' || Y.state.error) redraw(); },
    signedIn: async () => {
      if (newbie()) obStep = 'fertig'; else if (S.kv.me?.name) { obStep = 'fertig'; seed(); } else obStep = 'ich';
      draw(true); await A.refreshStatus(); redraw(); A.retry(); await G.refresh(); await Goo.refresh(); redraw(); G.pull(); P.refresh();
    },
    synced: () => A.retry(),
    recovery: () => sheet({ title: 'Neues Passwort', body: f.text('pw', 'Neues Passwort', '', 'type="password" autocomplete="new-password" minlength="8"'), onSave: async (d) => { if (d.pw.length < 8) throw new Error('Mindestens 8 Zeichen, bitte.'); try { await Y.newPassword(d.pw); } catch (e) { throw new Error(Y.explain(e)); } toast('Passwort geändert'); } }),
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
