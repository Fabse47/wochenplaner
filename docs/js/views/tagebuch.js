import { html, raw, today, add, dLong, fmt, okImg } from '../util.js';
import * as S from '../store.js';
import { icon, ui, on, onChange, btn, toast } from '../ui.js';
import { shots, addShots, shotGrid, lists, dropShot } from '../photos.js';
import { moodPick, log } from './health.js';
const ASK = ['Was war heute schön?', 'Was hat dich heute beschäftigt?', 'Wofür bist du dankbar?', 'Was hast du heute gelernt?', 'Wen hast du heute getroffen?', 'Was nimmst du mit in morgen?', 'Worüber hast du gelacht?'];
const MOOD = ['', 'Mies', 'Geht so', 'Okay', 'Gut', 'Super'];
const idOf = (d) => S.dayId('diary', d);
export const entry = (d) => S.get(idOf(d))?.data;
export const entries = () => S.all('diary').filter((i) => i.by === S.myId()).map((i) => i.data).sort((a, b) => b.date.localeCompare(a.date));
/** Bilder eines Tages. Ältere Einträge haben ihr Foto noch direkt dabei. */
const pics = (d, all = shots('dphoto')) => { const o = okImg(entry(d)?.img); return [...(o ? [{ id: 'alt', date: d, img: o }] : []), ...all.filter((p) => p.date === d)]; };
/** Offen ist ein Eintrag, bis jemand auf "Fertig" tippt. Ältere ohne Angabe gelten als fertig. */
const editing = (d) => ui.dedit === d || entry(d)?.done === false;
lists.diary = (d) => ({ list: pics(d), del: editing(d) && ((id) => (id === 'alt' ? noOld(d) : dropShot(id))) });
const noOld = (d) => { const im = entry(d).img; save(d, { img: null, done: false }); toast('Foto gelöscht', () => save(d, { img: im })); };
/** Speichert beim Tippen, ohne die Seite neu zu zeichnen. */
function save(d, x, quiet) {
  const old = entry(d), n = { date: d, text: '', ...old, ...x };
  if (!n.text.trim() && !n.img && !pics(d).length) { if (old) S.remove(idOf(d)); return; }
  S.put('diary', n, 'private', idOf(d), quiet);
}
const page = (d, e, ph) => html`<div class="btns fin"><span class="ok">${icon('check')}Abgeschlossen</span>${btn('d-edit', 'Bearbeiten', 'pencil')}</div>
  ${e.text.trim() ? html`<article class="read">${e.text.trim()}</article>` : ''}${ph.length ? shotGrid(ph, `diary|${d}`) : ''}`;
const blank = (d) => html`<button class="read new" data-act="d-edit"><span>${ASK[+d.slice(8) % ASK.length]}</span></button>${btn('d-edit', 'Bearbeiten', 'pencil', 'pri')}`;
const write = (d, e, ph) => html`<textarea class="page" id="dia-${d}" data-input="dia" data-d="${d}" aria-label="Tagebuch ${dLong(d)}" placeholder="${ASK[+d.slice(8) % ASK.length]}">${e?.text || ''}</textarea>
  <p class="hint" id="dia-ok" data-keep></p>${ph.length ? shotGrid(ph, `diary|${d}`) : ''}
  <div class="btns">${btn('d-done', 'Fertig', 'check', 'pri')}<label class="btn file">${icon('image')}${ph.length ? 'Mehr Fotos' : 'Fotos dazu'}<input type="file" id="dia-img" accept="image/*" multiple data-change="dia-img"></label>${e && btn('d-del', 'Eintrag löschen', 'trash-2', 'ghost')}</div>`;
export default {
  title: 'Tagebuch',
  render() {
    const now = today(), d = (ui.dd ||= now), e = entry(d), q = (ui.dq || '').toLowerCase(), all = entries(), list = all.filter((x) => x.date !== d && (!q || x.text.toLowerCase().includes(q)));
    const back = entry(`${+d.slice(0, 4) - 1}${d.slice(4)}`), months = [...new Set(list.map((x) => x.date.slice(0, 7)))], ph = shots('dphoto'), mine = pics(d, ph);
    const row = (x) => { const p = pics(x.date, ph); return html`<li data-key="d-${x.date}"><button data-act="d-open" data-d="${x.date}"><time><b>${+x.date.slice(8)}</b>${fmt(x.date, { weekday: 'short' })}</time><span><p>${x.text.slice(0, 150) || (p.length > 1 ? `${p.length} Fotos` : p.length ? 'Ein Foto' : 'Noch leer')}</p><small>${[x.done === false && 'Noch offen', MOOD[log(x.date).mood]].filter(Boolean).join(', ')}</small></span>${p.length ? html`<i class="th"><img src="${p[0].img}" alt="">${p.length > 1 && html`<em>+${p.length - 1}</em>`}</i>` : ''}</button></li>`; };
    return html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="d-go" data-n="-1" aria-label="Tag zurück">${icon('chevron-left')}</button><div><h1>Tagebuch</h1><p>${d === now ? 'Heute, ' : ''}${dLong(d)}</p></div><button class="ibtn" data-act="d-go" data-n="1" aria-label="Tag vor" ${raw(d >= now ? 'disabled' : '')}>${icon('chevron-right')}</button></div><p class="priv">${icon('lock')}Dein Tagebuch siehst nur du.</p></header>
    <div class="wrap cols diary"><section data-key="e-${d}-${editing(d) ? 'w' : e ? 'r' : 'n'}">${editing(d) ? write(d, e, mine) : e || mine.length ? page(d, e || { text: '' }, mine) : blank(d)}
      <h3>Wie war der Tag?</h3>${moodPick(d)}
      ${back ? html`<button class="note" data-act="d-open" data-d="${back.date}" style="--c:${S.kv.me.color}"><b>Heute vor einem Jahr</b><p>${back.text.slice(0, 220)}</p></button>` : ''}</section>
    <section data-key="dlist"><div class="sub"><h2>Frühere Einträge</h2><small>${all.length === 1 ? '1 Eintrag' : `${all.length} Einträge`}</small></div>
      ${all.length > 3 || q ? html`<label class="quick find">${icon('search')}<input id="dia-q" type="text" value="${ui.dq || ''}" data-input="dia-q" placeholder="Suchen" aria-label="Tagebuch durchsuchen" autocomplete="off"></label>` : ''}
      ${list.length ? months.map((m) => html`<h3>${fmt(m + '-01', { month: 'long', year: 'numeric' })}</h3><ul class="dlist">${list.filter((x) => x.date.startsWith(m)).map(row)}</ul>`) : html`<p class="hint">${q ? 'Dazu habe ich nichts gefunden.' : 'Hier sammeln sich deine Tage. Ein Satz reicht.'}</p>`}</section></div>`;
  },
};
let t = null;
const grow = (el) => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 4}px`; };
export const inputs = {
  dia: (el) => { const ok = document.getElementById('dia-ok'), d = el.dataset.d; ui.dedit = d; clearTimeout(t); ok.textContent = ''; t = setTimeout(() => { save(d, { text: el.value, done: false }, true); ok.textContent = el.value.trim() ? 'Gespeichert' : ''; }, 500); grow(el); },
  'dia-q': (el) => { ui.dq = el.value; S.changed(); },
};
onChange({
  dia: (el) => { clearTimeout(t); if (el.value !== (entry(el.dataset.d)?.text || '')) save(el.dataset.d, { text: el.value, done: false }); },
  'dia-img': async (el) => { const d = ui.dd, l = [...el.files]; el.value = ''; if (!l.length) return; flush(); ui.dedit = d; if (await addShots('dphoto', d, l)) save(d, { done: false }); },
});
const flush = () => { const a = document.querySelector('textarea.page'); if (a && t) { clearTimeout(t); t = null; if (a.value !== (entry(a.dataset.d)?.text || '')) save(a.dataset.d, { text: a.value, done: false }, true); } };
addEventListener('pagehide', flush);
const open = (d) => { flush(); ui.dedit = null; ui.dd = d; S.changed(); };
on({
  'd-go': (el) => open(add(ui.dd, +el.dataset.n)),
  'd-open': (el) => { open(el.dataset.d); scrollTo(0, 0); },
  'd-edit': () => { ui.dedit = ui.dd; ui.now(); const a = document.querySelector('textarea.page'); grow(a); a.focus(); a.setSelectionRange(a.value.length, a.value.length); },
  'd-done': () => { const d = ui.dd; flush(); ui.dedit = null; if (entry(d)) save(d, { done: true }); else S.changed(); },
  'd-del': () => { const d = ui.dd, ids = [idOf(d), ...shots('dphoto').filter((p) => p.date === d).map((p) => p.id)]; clearTimeout(t); t = null; ui.dedit = null; ids.forEach((i) => S.remove(i)); toast('Eintrag gelöscht', () => ids.forEach((i) => S.restore(i))); },
});
