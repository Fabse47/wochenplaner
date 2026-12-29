import { html, raw, today, add, dLong, fmt, relDay, okImg } from '../util.js';
import * as S from '../store.js';
import { icon, ui, on, onChange, btn, img, shrink, toast, confirmSheet } from '../ui.js';
import { moodPick, log } from './health.js';
const ASK = ['Was war heute schön?', 'Was hat dich heute beschäftigt?', 'Wofür bist du dankbar?', 'Was hast du heute gelernt?', 'Wen hast du heute getroffen?', 'Was nimmst du mit in morgen?', 'Worüber hast du gelacht?'];
const MOOD = ['', 'Mies', 'Geht so', 'Okay', 'Gut', 'Super'];
const idOf = (d) => S.dayId('diary', d);
export const entry = (d) => S.get(idOf(d))?.data;
export const entries = () => S.all('diary').filter((i) => i.by === S.myId()).map((i) => i.data).sort((a, b) => b.date.localeCompare(a.date));
/** Speichert beim Tippen, ohne die Seite neu zu zeichnen. */
function save(d, x, quiet) {
  const old = entry(d), n = { date: d, text: '', ...old, ...x };
  if (!n.text.trim() && !n.img) { if (old) S.remove(idOf(d)); return; }
  S.put('diary', n, 'private', idOf(d), quiet);
}
export default {
  title: 'Tagebuch',
  render() {
    const now = today(), d = (ui.dd ||= now), e = entry(d), q = (ui.dq || '').toLowerCase(), all = entries(), list = all.filter((x) => x.date !== d && (!q || x.text.toLowerCase().includes(q)));
    const back = entry(`${+d.slice(0, 4) - 1}${d.slice(4)}`), months = [...new Set(list.map((x) => x.date.slice(0, 7)))];
    return html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="d-go" data-n="-1" aria-label="Tag zurück">${icon('chevron-left')}</button><div><h1>Tagebuch</h1><p>${d === now ? 'Heute, ' : ''}${dLong(d)}</p></div><button class="ibtn" data-act="d-go" data-n="1" aria-label="Tag vor" ${raw(d >= now ? 'disabled' : '')}>${icon('chevron-right')}</button></div><p class="priv">${icon('lock')}Dein Tagebuch siehst nur du.</p></header>
    <div class="wrap cols diary"><section><textarea class="page" id="dia-${d}" data-input="dia" data-d="${d}" aria-label="Tagebuch ${dLong(d)}" placeholder="${ASK[+d.slice(8) % ASK.length]}">${e?.text || ''}</textarea>
      <p class="hint" id="dia-ok" data-keep></p>
      ${e?.img ? html`<div class="pic">${img(e.img, 'Foto des Tages')}</div>` : ''}
      <div class="btns"><label class="btn file">${icon('image')}${e?.img ? 'Anderes Foto' : 'Foto dazu'}<input type="file" id="dia-img" accept="image/*" data-change="dia-img"></label>${e?.img && btn('d-noimg', 'Foto entfernen', '', 'ghost')}${e && btn('d-del', 'Eintrag löschen', 'trash-2', 'ghost')}</div>
      <h3>Wie war der Tag?</h3>${moodPick(d)}
      ${back ? html`<button class="note" data-act="d-open" data-d="${back.date}" style="--c:${S.kv.me.color}"><b>Heute vor einem Jahr</b><p>${back.text.slice(0, 220)}</p></button>` : ''}</section>
    <section><div class="sub"><h2>Frühere Einträge</h2><small>${all.length === 1 ? '1 Eintrag' : `${all.length} Einträge`}</small></div>
      ${all.length > 3 || q ? html`<label class="quick find">${icon('search')}<input id="dia-q" type="text" value="${ui.dq || ''}" data-input="dia-q" placeholder="Suchen" aria-label="Tagebuch durchsuchen" autocomplete="off"></label>` : ''}
      ${list.length ? months.map((m) => html`<h3>${fmt(m + '-01', { month: 'long', year: 'numeric' })}</h3><ul class="dlist">${list.filter((x) => x.date.startsWith(m)).map((x) => html`<li><button data-act="d-open" data-d="${x.date}"><time><b>${+x.date.slice(8)}</b>${fmt(x.date, { weekday: 'short' })}</time><span><p>${x.text.slice(0, 150) || 'Foto'}</p>${log(x.date).mood && html`<small>${MOOD[log(x.date).mood]}</small>`}</span>${okImg(x.img) && html`<img src="${okImg(x.img)}" alt="">`}</button></li>`)}</ul>`) : html`<p class="hint">${q ? 'Dazu habe ich nichts gefunden.' : 'Hier sammeln sich deine Tage. Ein Satz reicht.'}</p>`}</section></div>`;
  },
};
let t = null;
export const inputs = {
  dia: (el) => { const ok = document.getElementById('dia-ok'), d = el.dataset.d; clearTimeout(t); ok.textContent = ''; t = setTimeout(() => { save(d, { text: el.value }, true); ok.textContent = el.value.trim() ? 'Gespeichert' : ''; }, 500); el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 4}px`; },
  'dia-q': (el) => { ui.dq = el.value; S.changed(); },
};
onChange({
  dia: (el) => { clearTimeout(t); save(el.dataset.d, { text: el.value }); },
  'dia-img': async (el) => { const d = ui.dd; if (el.files[0]) try { save(d, { img: await shrink(el.files[0]) }); } catch (e) { toast(e.message); } },
});
const flush = () => { const a = document.querySelector('textarea.page'); if (a && t) { clearTimeout(t); t = null; if (a.value !== (entry(a.dataset.d)?.text || '')) save(a.dataset.d, { text: a.value }, true); } };
addEventListener('pagehide', flush);
on({
  'd-go': (el) => { flush(); ui.dd = add(ui.dd, +el.dataset.n); S.changed(); },
  'd-open': (el) => { flush(); ui.dd = el.dataset.d; S.changed(); scrollTo(0, 0); },
  'd-noimg': () => save(ui.dd, { img: null }),
  'd-del': () => { const id = idOf(ui.dd); S.remove(id); toast('Eintrag gelöscht', () => S.restore(id)); },
});
