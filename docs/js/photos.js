// Fotos zu einem Tag. Jedes liegt als eigener Eintrag, denn einer darf höchstens 900 kB groß sein.
import { html, dLong, okImg } from './util.js';
import * as S from './store.js';
import { icon, on, btn, sheet, closeSheet, toast, shrink } from './ui.js';
export const shots = (kind) => S.all(kind).filter((i) => i.by === S.myId() && okImg(i.data.img)).sort((a, b) => a.data.date.localeCompare(b.data.date) || a.at.localeCompare(b.at)).map((i) => ({ id: i.id, date: i.data.date, img: i.data.img }));
export async function addShots(kind, date, files, more) {
  const l = [...files]; let n = 0;
  if (l.length > 1) toast(`${l.length} Fotos werden vorbereitet …`);
  for (const f of l) try { S.put(kind, { date, img: await shrink(f), ...more }); n++; } catch (e) { toast(e.message); }
  if (n > 1) toast(`${n} Fotos gespeichert`);
  return n;
}
/** set: Name der Bilderliste, unter dem der Betrachter sie wiederfindet (siehe lists). */
export const shotGrid = (l, set, cap) => html`<div class="shots n${Math.min(l.length, 4)}">${l.map((p, k) => html`<button data-key="p-${p.id}" data-act="ph-open" data-set="${set}" data-id="${p.id}" aria-label="Foto ${k + 1} vom ${dLong(p.date)} öffnen"><img src="${p.img}" alt="" loading="lazy">${cap && html`<span>${cap(p)}</span>`}</button>`)}</div>`;
/** lists[name](rest) liefert { list, del } – del fehlt, wenn gerade nichts gelöscht werden darf. */
export const lists = {};
let cur = null;
function show() {
  const { list, del } = cur.get(), i = list.findIndex((p) => p.id === cur.id), p = list[i]; if (!p) return closeSheet();
  cur.list = list; cur.i = i;
  sheet({ title: dLong(p.date), body: html`<div class="shot"><img src="${p.img}" alt="Foto vom ${dLong(p.date)}"></div>`, extra: html`${list.length > 1 && html`<button type="button" class="ibtn" data-act="ph-go" data-n="-1" aria-label="Voriges Foto">${icon('chevron-left')}</button><span class="hint">${i + 1} von ${list.length}</span><button type="button" class="ibtn" data-act="ph-go" data-n="1" aria-label="Nächstes Foto">${icon('chevron-right')}</button>`}<span class="grow"></span>${del && btn('ph-del', 'Foto löschen', 'trash-2', 'ghost')}` });
}
on({
  'ph-open': (el) => { const [n, x] = el.dataset.set.split('|'); cur = { id: el.dataset.id, get: () => lists[n](x) }; show(); },
  'ph-go': (el) => { cur.id = cur.list[(cur.i + +el.dataset.n + cur.list.length) % cur.list.length].id; show(); },
  'ph-del': () => { const { del } = cur.get(); closeSheet(); del?.(cur.id); },
});
export const dropShot = (id) => { S.remove(id); toast('Foto gelöscht', () => S.restore(id)); };
