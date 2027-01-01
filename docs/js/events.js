// Termine: eigene und die aus Apple und Google
import { html, raw, today, add, addMonth, isoTime, diff, day, iso, dShort } from './util.js';
import * as S from './store.js';
import * as A from './apple.js';
import * as Goo from './google.js';
import { icon, by, sheet, f, scopeField, on, toast, closeSheet, btn, ui } from './ui.js';

const next = (d, rep, n) => {
  if (rep === 'daily') return add(d, n);
  if (rep === 'weekly') return add(d, 7 * n);
  const x = day(d), dd = x.getDate(), y = rep === 'yearly' ? n : 0, m = rep === 'monthly' ? n : 0;
  const r = new Date(x.getFullYear() + y, x.getMonth() + m, dd, 12);
  return r.getDate() === dd ? iso(r) : null; // 31. gibt es nicht in jedem Monat
};
function occurrences(e, from, to) {
  const s = e.start.slice(0, 10), len = diff(s, e.end.slice(0, 10));
  if (!e.repeat) return s <= to && add(s, len) >= from ? [e] : [];
  const out = [];
  const skip = e.repeat === 'daily' ? Math.max(0, diff(s, from) - len) : e.repeat === 'weekly' ? Math.max(0, Math.floor((diff(s, from) - len) / 7)) : 0;
  for (let n = skip; n < skip + 1500; n++) {
    const d = next(s, e.repeat, n);
    if (!d) continue;
    if (d > to || (e.until && d > e.until)) break;
    if (add(d, len) >= from) out.push({ ...e, start: d + e.start.slice(10), end: add(d, len) + e.end.slice(10) });
  }
  return out;
}
/** Alle Termine im Zeitraum; Apple-Einträge, die wir selbst dort angelegt haben, erscheinen nur einmal. */
export function eventsBetween(from, to, scope = 'alle') {
  const out = [], own = new Set(), seen = new Set();
  for (const i of S.items.values()) {
    if (i.kind !== 'event') continue;
    own.add(i.id);
    if (i.deleted || (scope !== 'alle' && i.scope !== scope)) continue;
    for (const o of occurrences(i.data, from, to)) out.push({ ...o, id: i.id, scope: i.scope, by: i.by });
  }
  for (const e of [...A.known(), ...Goo.known()]) {
    if (own.has(e.uid) || (scope !== 'alle' && e.scope !== scope)) continue;
    // Derselbe Termin in zwei verbundenen Kalendern
    const k = `${e.uid}|${e.start}`; if (e.google && seen.has(k)) continue; seen.add(k);
    if (e.start.slice(0, 10) <= to && e.end.slice(0, 10) >= from) out.push({ ...e, native: true });
  }
  return out.sort((a, b) => a.start.slice(0, 10).localeCompare(b.start.slice(0, 10)) || !!b.allDay - !!a.allDay || a.start.localeCompare(b.start));
}
export const onDay = (list, d) => list.filter((e) => e.start.slice(0, 10) <= d && e.end.slice(0, 10) >= d);
const color = (e) => e.native ? (e.scope === 'shared' ? 'var(--ink2)' : S.kv.me.color) : S.person(e.by).color;
export const evStyle = (e) => { const c = color(e); return raw(`style="--c:${/^(#[0-9a-f]{6}|var\(--ink2\))$/i.test(c) ? c : '#999999'}"`); };
const time = (e, d) => e.allDay ? 'ganztägig' : e.start.slice(0, 10) < d ? `bis ${e.end.slice(11, 16)}` : e.start.slice(11, 16);
export const eventRow = (e, d) => html`<li><button class="ev" data-act="ev-open" data-id="${e.id || ''}" data-uid="${e.uid || ''}" data-start="${e.start}" ${evStyle(e)}><time>${time(e, d)}</time><span class="evt"><b>${e.title}</b><small>${e.loc && html`<span>${e.loc}</span>`}${e.scope === 'shared' ? (e.native ? html`<span>Gemeinsam, aus Apple</span>` : by(e)) : ''}${e.scope === 'private' && e.native && html`<span>aus ${e.google ? 'Google' : 'Apple'}</span>`}${e.apple?.state === 'pending' && html`<span class="hot">noch nicht in Apple</span>`}</small></span>${e.scope === 'private' ? icon('lock') : ''}</button></li>`;

export async function afterPush(id, wasRepeat) {
  const i = S.get(id); if (!i || !A.linked(i.scope)) return;
  try { await A.pushEvent(id, wasRepeat); toast('Steht jetzt auch im Apple-Kalender'); }
  catch (e) { toast(e.code === 'offline' ? 'Gespeichert. Kommt in den Apple-Kalender, sobald du online bist.' : `Hier gespeichert, aber nicht in Apple: ${e.message}`); }
}
const REP = [['', 'Einmalig'], ['daily', 'Täglich'], ['weekly', 'Wöchentlich'], ['monthly', 'Monatlich'], ['yearly', 'Jährlich']];
export function eventSheet(e, def = {}, done) {
  const now = new Date(), h = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.min(22, now.getHours() + 1));
  const d = e || { start: `${def.date || today()}T${def.start || isoTime(h).slice(11)}`, end: `${def.date || today()}T${def.end || (def.start ? def.start : isoTime(new Date(+h + 36e5)).slice(11))}`, scope: 'private', ...def.x, title: def.title, allDay: def.allDay };
  const i = e?.id && S.get(e.id), src = i ? i.data : d;
  const locked = e?.native && e.recurring;
  const to = e?.scope || d.scope;
  sheet({
    title: e ? 'Termin' : 'Neuer Termin',
    body: html`${locked && html`<p class="hint">${e.google ? 'Termin aus Google.' : 'Serientermin aus Apple.'} Ändern geht dort, hier siehst du ihn nur.</p>`}
      ${f.text('title', 'Was?', src.title, 'maxlength="200"')}
      ${f.check('allDay', 'Ganztägig', src.allDay)}
      ${f.row(f.text('sd', 'Von', src.start.slice(0, 10), 'type="date"'), f.text('st', 'Uhrzeit', src.start.slice(11, 16) || '09:00', 'type="time"'))}
      ${f.row(f.text('ed', 'Bis', src.end.slice(0, 10), 'type="date"'), f.text('et', 'Uhrzeit', src.end.slice(11, 16) || '10:00', 'type="time"'))}
      ${!e?.native && f.row(f.select('repeat', 'Wiederholen', src.repeat || '', REP), f.text('until', 'Endet am', src.until, 'type="date"'))}
      ${f.text('loc', 'Ort', src.loc)}${f.area('note', 'Notiz', src.note, 2)}
      ${e?.native ? html`<input type="hidden" name="scope" value="${e.scope}">` : e?.apple?.state === 'ok' ? html`<input type="hidden" name="scope" value="${e.scope}"><p class="hint">${e.scope === 'shared' ? 'Gemeinsamer' : 'Privater'} Termin von ${S.person(e.by).name || 'dir'}, steht auch im Apple-Kalender.</p>` : scopeField(i, to)}
      ${!e && (A.linked('private') || A.linked('shared')) && html`<p class="hint">Wird auch in den passenden Apple-Kalender geschrieben.</p>`}`,
    extra: e && !locked ? html`${btn('ev-del', 'Löschen', 'trash-2', 'ghost')}${!e.native && !A.linked(e.scope) ? btn('ev-ics', 'Als .ics', 'download', 'ghost') : ''}` : '',
    onSave: locked ? null : async (v) => {
      if (!v.title.trim()) throw new Error('Bitte einen Titel eingeben.');
      const all = !!v.allDay;
      if (!v.sd || (!all && (!v.st || !v.et))) throw new Error('Bitte Datum und Uhrzeit angeben.');
      const n = { title: v.title.trim(), allDay: all, start: all ? v.sd : `${v.sd}T${v.st}`, end: all ? v.ed || v.sd : `${v.ed || v.sd}T${v.et}`, loc: v.loc, note: v.note };
      if (n.end < n.start) throw new Error('Das Ende liegt vor dem Anfang.');
      if (e?.native) { await A.editNative(e, n); return; }
      Object.assign(n, { repeat: v.repeat || '', until: v.repeat && v.until ? v.until : null });
      const saved = i ? S.patch(i.id, n, { scope: v.scope }) : S.put('event', { ...def.data, ...n }, v.scope);
      done?.(saved.id); ui.sel = n.start.slice(0, 10); S.changed();
      afterPush(saved.id, !!i?.data.repeat);
    },
  });
  current = e;
  const form = document.getElementById('sheet-form'), sync = () => { for (const k of ['st', 'et']) form.elements[k].closest('label').hidden = form.elements.allDay.checked; if (form.elements.until) form.elements.until.closest('label').hidden = !form.elements.repeat.value; };
  let last = form.elements.sd.value;
  form.addEventListener('change', (x) => {
    if (x.target.name === 'sd' && x.target.value) { if (form.elements.ed.value) form.elements.ed.value = add(form.elements.ed.value, diff(last, x.target.value)); last = x.target.value; }
    sync();
  });
  if (locked) for (const x of form.querySelectorAll('input,textarea,select')) x.disabled = true;
  sync();
}
let current = null;
const icsText = (s) => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
function ics(e) {
  const z = (s) => new Date(s).toISOString().replace(/[-:]|\.\d{3}/g, ''), d = (s) => s.slice(0, 10).replace(/-/g, '');
  const rule = e.repeat ? `RRULE:FREQ=${e.repeat.toUpperCase()}${e.until ? `;UNTIL=${e.allDay ? d(e.until) : z(e.until + 'T23:59:59')}` : ''}\r\n` : '';
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Wochenplaner//DE\r\nBEGIN:VEVENT\r\nUID:${e.id}\r\nDTSTAMP:${z(new Date())}\r\n${e.allDay ? `DTSTART;VALUE=DATE:${d(e.start)}\r\nDTEND;VALUE=DATE:${d(add(e.end, 1))}` : `DTSTART:${z(e.start)}\r\nDTEND:${z(e.end)}`}\r\n${rule}SUMMARY:${icsText(e.title)}\r\nLOCATION:${icsText(e.loc)}\r\nDESCRIPTION:${icsText(e.note)}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
}
export function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30e3);
}
on({
  'ev-open': (el) => {
    const { id, uid, start } = el.dataset;
    const i = id && S.get(id);
    if (i) return eventSheet({ ...i.data, id: i.id, scope: i.scope, by: i.by });
    const n = [...A.known(), ...Goo.known()].find((x) => x.uid === uid && x.start === start);
    if (n) eventSheet({ ...n, native: true });
  },
  'ev-new': (el) => eventSheet(null, { date: el.dataset.date || ui.sel || today(), x: { scope: el.dataset.scope || 'private' } }),
  'ev-del': async () => {
    const e = current; if (!e) return;
    closeSheet();
    if (e.native) { try { await A.dropEvent(e.uid, e.scope, e.href); S.changed(); toast('Aus dem Apple-Kalender gelöscht'); } catch (x) { toast(x.message); } return; }
    const i = S.get(e.id); S.remove(e.id);
    toast('Termin gelöscht', () => { S.restore(e.id); if (i.data.apple) afterPush(e.id); });
    if (i.data.apple?.href) A.dropEvent(e.id, i.scope, i.data.apple.href).catch(() => {});
  },
  'ev-ics': () => { const i = current && S.get(current.id); if (i) download('Termin.ics', ics({ ...i.data, id: i.id }), 'text/calendar'); },
  'task-cal': (el) => {
    const i = S.get(el.dataset.id); if (!i) return;
    eventSheet(null, { title: i.data.title, date: i.data.day || i.data.due || today(), x: { scope: i.scope, note: i.data.note } }, () => S.patch(i.id, { fix: true }));
  },
});
