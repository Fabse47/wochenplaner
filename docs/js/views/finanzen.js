// Gemeinsamer Finanzplaner: ein Goldtopf am Ende des Regenbogens
import { html, raw, today, add, fmt, eur, cents, uid } from '../util.js';
import * as S from '../store.js';
import { icon, ui, on, btn, f, sheet, closeSheet, toast, by } from '../ui.js';
import * as P from '../pot.js';
export const pot = () => S.all('pot', 'shared').sort((a, b) => a.at.localeCompare(b.at))[0] || null;
const moves = (p) => S.all('potmove', 'shared').filter((i) => i.data.p === p.id).map((i) => ({ ...i.data, id: i.id, by: i.by, at: i.at }));
export function summary() { const p = pot(); if (!p) return null; const s = P.state(p.data, moves(p), today()); return { ...s, goal: P.aim(p.data, s.bal), own: !!p.data.goal }; }
const when = (d, o = { day: 'numeric', month: 'long' }) => fmt(d, d.slice(0, 4) === today().slice(0, 4) ? o : { ...o, year: 'numeric' });

const BANDS = ['#e8524a', '#f4933b', '#f8cf46', '#57b56a', '#4a9fe0', '#8a63c9'];
const coin = (x, y, r = 11, c = '') => `<g ${c && `class="${c}"`} transform="translate(${x} ${y})"><ellipse rx="${r}" ry="${r * 0.62}" cy="${r * 0.28}" fill="#b97a10"/><ellipse rx="${r}" ry="${r * 0.62}" fill="#ffd24a"/><ellipse rx="${r * 0.62}" ry="${r * 0.36}" fill="none" stroke="#d99a1c" stroke-width="1.6"/></g>`;
const KESSEL = 'M232 178C214 196 208 222 214 244c7 27 36 42 82 42s75-15 82-42c6-22 0-48-18-66z', INNEN = 'M241 180c-15 17-20 38-15 57 6 22 31 35 70 35s64-13 70-35c5-19 0-40-15-57z';
/** lvl 0 bis 1: Das Gold verschiebt sich nur, deshalb steigt es weich. Ab 1 liegt ein Haufen obenauf. */
export function scene(lvl, drop) {
  const l = Math.max(0, Math.min(1, lvl)), rows = []; for (let r = 0; r < 7; r++) for (let k = 0; k < 9; k++) rows.push(coin(216 + k * 20 + (r % 2) * 10, 188 + r * 15, 11.5));
  const heap = [[262, 168], [282, 168], [302, 168], [322, 168], [338, 169], [252, 170], [272, 158], [292, 157], [312, 157], [328, 160], [283, 147], [303, 146], [293, 137]].map(([x, y]) => coin(x, y, 12)).join('');
  return html`<svg class="bogen" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="fh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="h1"/><stop offset="1" class="h2"/></linearGradient><clipPath id="fk"><path d="${INNEN}"/></clipPath></defs>${raw(`
    <rect width="400" height="300" fill="url(#fh)"/><g class="wolke"><ellipse cx="74" cy="62" rx="30" ry="13"/><ellipse cx="94" cy="54" rx="22" ry="14"/><ellipse cx="112" cy="64" rx="24" ry="11"/></g><g class="wolke w2"><ellipse cx="338" cy="44" rx="26" ry="10"/><ellipse cx="354" cy="37" rx="18" ry="11"/></g>
    <g fill="none" stroke-width="10.5">${BANDS.map((c, i) => `<path d="M${14 + i * 10} 262V190a${152 - i * 10} ${152 - i * 10} 0 0 1 ${2 * (152 - i * 10)} 0" stroke="${c}"/>`).join('')}</g>
    <path class="hg2" d="M0 236c50-26 120-24 190 2s150 20 210-6v68H0z"/>
    <g><path d="M226 268l-9 24h18l8-16zM366 268l9 24h-18l-8-16z" fill="#2a2a33"/><path d="${KESSEL}" fill="#3a3a46"/><path d="${INNEN}" fill="#1f1d27"/></g>
    <g clip-path="url(#fk)"><g class="gold" style="transform:translateY(${((1 - l) * 96).toFixed(1)}px)"><rect x="205" y="190" width="190" height="200" fill="#e2a521"/>${rows.join('')}</g></g>
    <g class="heap ${l >= 1 ? 'on' : ''}">${heap}</g>
    <path d="${KESSEL}" fill="none" stroke="#14131a" stroke-width="4"/><path d="M224 244c8 22 32 33 62 34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".16"/>
    <rect x="222" y="169" width="148" height="17" rx="8.5" fill="#4a4a58" stroke="#14131a" stroke-width="3"/><rect x="234" y="173" width="70" height="4" rx="2" fill="#fff" opacity=".22"/>
    <path class="hg1" d="M0 268c60-18 130-8 200 8s140 10 200-4v30H0z"/>${drop ? [0, 1, 2, 3, 4, 5].map((k) => `<g class="faellt" style="animation-delay:${k * 0.13}s">${coin(262 + (k * 37) % 72, 150, 11)}</g>`).join('') : ''}`)}</svg>`;
}
const KIND = { start: 'Startbetrag', rate: 'Monatliche Rate', ein: 'Zusatzzahlung', aus: 'Auszahlung' };
function row(x) {
  const out = x.type === 'aus', own = x.type === 'ein' || out, body = html`<span class="gi ${out ? 'out' : ''}">${icon(x.type === 'rate' ? 'repeat' : out ? 'gift' : 'coins')}</span><span class="gn"><b>${x.note || KIND[x.type]}</b><small>${when(x.date)}${x.note ? `, ${KIND[x.type]}` : ''}${own ? html` ${by({ scope: 'shared', by: x.by })}` : ''}</small></span><b class="amt ${out ? 'neg' : ''}">${out ? '−' : '+'}${eur(x.amount)}</b>`;
  return html`<li data-key="m-${x.id || x.type + x.date}">${own ? html`<button data-act="pot-move" data-id="${x.id}">${body}</button>` : body}</li>`;
}
export default {
  title: 'Finanzplaner',
  render() {
    const p = pot(), drop = ui.coins && Date.now() - ui.coins < 2200, head = html`<header class="top wrap"><div><h1>Finanzplaner</h1><p>${S.partner() ? `Der Topf gehört dir und ${S.partner().name}` : 'Euer gemeinsamer Topf'}</p></div>${p && btn('pot-edit', 'Bearbeiten', 'pencil')}</header>`;
    if (!p) return html`${head}<div class="wrap fin2"><section class="topf">${scene(0)}</section><section class="empty"><h2>Am Ende des Regenbogens steht ein leerer Topf</h2><p>Legt fest, womit ihr startet und wie viel jeden Monat dazukommt. Den Rest rechnet die App selbst mit.</p>${btn('pot-edit', 'Topf anlegen', 'plus', 'pri')}</section></div>`;
    const d = p.data, s = P.state(d, moves(p), today()), goal = P.aim(d, s.bal), pct = Math.max(0, s.bal / goal), at = P.reached(d, s, today()), outs = s.list.filter((x) => x.type === 'aus'), open = outs.filter((x) => !x.note), show = ui.potall ? s.list : s.list.slice(0, 8);
    return html`${head}<div class="wrap fin2"><section class="topf">${scene(pct, drop)}<div class="stand"><p><b>${eur(s.bal)}</b><span>${d.goal ? (s.bal >= d.goal ? 'Ziel erreicht, der Topf läuft über!' : `von ${eur(d.goal)}, das sind ${Math.floor(pct * 100)} %`) : `auf dem Weg zu ${eur(goal)}`}</span></p></div></section>
      <div class="btns two">${btn('pot-in', 'Zusatzzahlung', 'plus', 'pri')}${btn('pot-out', 'Auszahlen', 'gift')}</div>
      <section class="bc plan"><p>${s.rate?.amount ? html`<b>${eur(s.rate.amount)}</b> jeden Monat${s.next ? `, das nächste Mal am ${when(s.next)}` : ''}` : 'Gerade läuft keine monatliche Rate.'}</p>${at ? html`<p>Mit dieser Rate ist das Ziel im <b>${fmt(at, { month: 'long', year: 'numeric' })}</b> erreicht.</p>` : s.rate?.amount ? html`<p>In einem Jahr sind das <b>${eur(s.bal + s.rate.amount * 12)}</b>.</p>` : ''}</section>
      ${open.map((x) => html`<button class="note ask2" data-act="pot-move" data-id="${x.id}" data-key="o-${x.id}"><b>Wofür habt ihr ${eur(x.amount)} ausgegeben?</b><p>Ausgezahlt am ${when(x.date)}. Tipp hier und schreib es dazu.</p></button>`)}
      ${outs.length ? html`<section><div class="sub"><h2>Das habt ihr euch gegönnt</h2><small>${eur(s.out)} insgesamt</small></div><ul class="plain fli">${outs.filter((x) => x.note).map(row)}</ul></section>` : ''}
      <section><h2>Verlauf</h2><ul class="plain fli">${show.map(row)}</ul>${s.list.length > 8 ? btn('pot-all', ui.potall ? 'Weniger zeigen' : `Alle ${s.list.length} zeigen`, '', 'ghost') : ''}</section></div>`;
  },
};
const money = (v, must) => { const c = cents(v); if (must && c <= 0) throw new Error('Bitte einen Betrag eingeben.'); if (c > 1e10) throw new Error('So viel Gold passt nicht in den Topf.'); return c; };
const show = (c) => (c ? String(c / 100).replace('.', ',') : '');
/** Münzen fallen lassen; danach einmal neu zeichnen, damit sie wieder verschwinden. */
const rain = () => { ui.coins = Date.now(); S.changed(); setTimeout(() => S.changed(), 2300); };
function setup() {
  const p = pot(), d = p?.data, r = d && (P.state(d, [], today()).rate);
  sheet({
    title: p ? 'Topf bearbeiten' : 'Topf anlegen', body: html`${f.text('start', 'Startbetrag in Euro', d ? show(d.start) : '', 'inputmode="decimal" placeholder="500"')}${f.row(f.text('rate', 'Monatliche Sparrate', r ? show(r.amount) : '', 'inputmode="decimal" placeholder="200"'), f.text('day', 'Am wievielten?', r?.day || 1, 'inputmode="numeric" maxlength="2"'))}${f.text('goal', 'Sparziel, wenn ihr eins habt', d ? show(d.goal) : '', 'inputmode="decimal" placeholder="5000"')}
      <p class="hint">${p ? 'Eine neue Rate gilt ab morgen, bisherige Raten bleiben, wie sie waren. Mit 0 macht sie Pause.' : `Die Rate kommt jeden Monat von selbst dazu, das erste Mal am nächsten Zahltag. ${S.partner() ? `${S.partner().name} sieht und bearbeitet alles mit.` : ''}`} Die App rechnet nur mit, überweisen müsst ihr selbst.</p>`,
    extra: p ? btn('pot-del', 'Löschen', 'trash-2', 'ghost') : '',
    onSave: (v) => {
      const start = money(v.start), amount = money(v.rate), goal = money(v.goal), dy = Math.round(+v.day); if (!(dy >= 1 && dy <= 31)) throw new Error('Der Tag muss zwischen 1 und 31 liegen.');
      if (!p) { if (!start && !amount) throw new Error('Bitte einen Startbetrag oder eine Rate eingeben.'); S.put('pot', { date: today(), start, goal, rates: [{ from: today(), amount, day: dy }] }, 'shared', `pot:${uid()}`); return rain(); }
      const same = r && r.amount === amount && r.day === dy, from = add(today(), 1);
      S.patch(p.id, { start, goal, rates: same ? d.rates : [...d.rates.filter((x) => x.from < from), { from, amount, day: dy }] });
    },
  });
}
function moveSheet(type, i) {
  const p = pot(), x = i?.data, out = type === 'aus'; if (!p) return;
  sheet({
    title: i ? KIND[type] : out ? 'Auszahlen' : 'Zusatzzahlung', save: i ? 'Speichern' : out ? 'Auszahlen' : 'In den Topf',
    body: html`${f.text('amount', 'Betrag in Euro', x ? show(x.amount) : '', 'inputmode="decimal"')}${out ? f.text('note', 'Wofür ausgegeben?', x?.note, 'maxlength="120" placeholder="z. B. Wochenende in Hamburg"') : f.text('note', 'Notiz, wenn du magst', x?.note, 'maxlength="120" placeholder="z. B. Weihnachtsgeld"')}${f.text('date', 'Datum', x?.date || today(), `type="date" max="${today()}"`)}${out && !i ? html`<p class="hint">Wofür es war, könnt ihr auch später noch eintragen.</p>` : ''}`,
    extra: i ? btn('pot-mdel', 'Löschen', 'trash-2', 'ghost', { id: i.id }) : '',
    onSave: (v) => {
      const amount = money(v.amount, true), bal = P.state(p.data, moves(p).filter((m) => m.id !== i?.id), today()).bal;
      if (out && amount > bal) throw new Error(`So viel ist nicht im Topf. Gerade sind es ${eur(bal)}.`);
      const data = { p: p.id, type, amount, note: v.note.trim(), date: v.date && v.date <= today() ? v.date : today() };
      if (i) S.patch(i.id, data); else S.put('potmove', data, 'shared', `potmove:${uid()}`);
      if (!out && !i) rain();
    },
  });
}
const gone = (id, msg) => { S.remove(id); closeSheet(); toast(msg, () => S.restore(id)); };
on({
  'pot-edit': setup, 'pot-in': () => moveSheet('ein'), 'pot-out': () => moveSheet('aus'), 'pot-all': () => { ui.potall = !ui.potall; S.changed(); },
  'pot-move': (el) => { const i = S.get(el.dataset.id); if (i) moveSheet(i.data.type, i); },
  'pot-mdel': (el) => gone(el.dataset.id, 'Buchung gelöscht'), 'pot-del': () => gone(pot().id, 'Topf gelöscht'),
});
