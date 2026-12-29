import { html, raw, today, addMonth, monthName, eur, cents, relDay, add } from '../util.js';
import * as S from '../store.js';
import { icon, tabs, tabOf, ui, on, btn, empty, by, sheet, f, scopeField, drop, tone } from '../ui.js';
const CATS = ['Miete', 'Einkauf', 'Essen gehen', 'Mobilität', 'Uni', 'Freizeit', 'Kleidung', 'Gesundheit', 'Abos', 'Geschenke', 'Sonstiges'];
const sum = (l) => l.reduce((a, i) => a + i.data.amount, 0);
const val = (c) => (c ? (c / 100).toFixed(2).replace('.', ',') : '');
export default {
  title: 'Finanzen',
  render() {
    const tab = tabOf('finanzen', 'shared'), ym = (ui.fin ||= today().slice(0, 7)), p = S.partner();
    const all = S.all('money', tab).filter((i) => i.data.date.startsWith(ym)).sort((a, b) => b.data.date.localeCompare(a.data.date) || b.at.localeCompare(a.at));
    const out = all.filter((i) => i.data.type !== 'ein'), inn = all.filter((i) => i.data.type === 'ein'), buds = S.all('budget', tab);
    const cats = [...new Set([...out.map((i) => i.data.cat), ...buds.map((b) => b.data.cat)])].map((c) => ({ c, s: sum(out.filter((i) => i.data.cat === c)), b: buds.find((b) => b.data.cat === c)?.data.amount })).sort((a, b) => b.s - a.s);
    const max = Math.max(1, ...cats.map((x) => Math.max(x.s, x.b || 0)));
    const paid = (id) => sum(out.filter((i) => (i.data.paid || i.by) === id)), d = p ? Math.round((paid(S.myId()) - paid(p.id)) / 2) : 0;
    const save = S.all('saving', tab);
    return html`<header class="top wrap"><div class="nav"><button class="ibtn" data-act="fin-m" data-n="-1" aria-label="Monat zurück">${icon('chevron-left')}</button><div><h1>Finanzen</h1><p>${monthName(ym)}</p></div><button class="ibtn" data-act="fin-m" data-n="1" aria-label="Monat vor">${icon('chevron-right')}</button></div>${tabs('finanzen', { alle: false })}</header>
    <div class="wrap"><div class="figs"><div><span>Ausgegeben</span><b>${eur(sum(out))}</b></div><div><span>Eingenommen</span><b>${eur(sum(inn))}</b></div><div><span>Übrig</span><b>${eur(sum(inn) - sum(out))}</b></div></div>
    ${tab === 'shared' && p && out.length ? html`<p class="split">${d === 0 ? 'Ihr habt diesen Monat gleich viel bezahlt.' : d > 0 ? `${p.name} gibt dir ${eur(d)}, dann habt ihr halbe-halbe gemacht.` : `Du gibst ${p.name} ${eur(-d)}, dann habt ihr halbe-halbe gemacht.`}</p>` : ''}
    <div class="btns">${btn('mon-new', 'Ausgabe', 'plus', 'pri', { type: 'aus' })}${btn('mon-new', 'Einnahme', 'plus', '', { type: 'ein' })}${btn('bud-new', 'Budget', 'wallet', '')}${btn('sav-new', 'Sparziel', 'piggy-bank', '')}</div></div>
    <div class="wrap cols two"><section><h2>Wofür</h2>${cats.length ? html`<ul class="bars">${cats.map((x) => html`<li><button data-act="bud-new" data-cat="${x.c}"><span>${x.c}</span><span>${eur(x.s)}${x.b ? ` von ${eur(x.b)}` : ''}</span><i class="${x.b && x.s > x.b ? 'over' : ''}"><u style="width:${x.s / max * 100}%"></u>${x.b && html`<s style="left:${x.b / max * 100}%"></s>`}</i></button></li>`)}</ul>` : html`<p class="hint">Sobald ihr etwas eintragt, seht ihr hier, wohin das Geld geht.</p>`}
      ${save.length ? html`<h2>Sparziele</h2>${save.map((i) => { const s = i.data; return html`<div class="save" ${tone(i)}><button class="tx" data-act="sav-edit" data-id="${i.id}"><b>${s.name}</b><small><span>${eur(s.saved || 0)} von ${eur(s.goal)}</span>${by(i)}</small></button>${btn('sav-add', 'Einzahlen', 'plus', '', { id: i.id })}<div class="prog"><i style="width:${Math.min(100, (s.saved || 0) / s.goal * 100)}%"></i></div></div>`; })}` : ''}</section>
      <section><h2>Buchungen</h2>${all.length ? html`<ul class="plain money">${all.map((i) => html`<li><button data-act="mon-edit" data-id="${i.id}"><span><b>${i.data.note || i.data.cat}</b><small>${relDay(i.data.date)}${i.data.note && i.data.type !== 'ein' && html`<span>${i.data.cat}</span>`}${i.data.paid && i.scope === 'shared' && i.data.paid !== i.by && html`<span>bezahlt von ${S.person(i.data.paid).name}</span>`}${by(i)}</small></span><b class="${i.data.type === 'ein' ? 'plus' : ''}">${i.data.type === 'ein' ? '+' : ''}${eur(i.data.amount)}</b></button></li>`)}</ul>` : html`<p class="hint">In diesem Monat ist noch nichts eingetragen.</p>`}</section></div>`;
  },
};
const def = () => tabOf('finanzen', 'shared');
const need = (s) => { const c = cents(s); if (!c) throw new Error('Bitte einen Betrag eingeben.'); return c; };
const amt = (v, l = 'Betrag in Euro') => f.text('amount', l, val(v), 'inputmode="decimal" placeholder="0,00"');
function monSheet(i, type) {
  const m = i?.data || { type, date: today().startsWith(ui.fin) ? today() : ui.fin + '-01', cat: 'Einkauf', paid: S.myId() }, out = m.type !== 'ein';
  sheet({
    title: out ? 'Ausgabe' : 'Einnahme',
    body: html`${amt(m.amount)}${out && f.select('cat', 'Wofür?', m.cat, [...new Set([...CATS, m.cat])].map((c) => [c, c]))}${f.text('note', 'Notiz', m.note, 'maxlength="100"')}${f.row(f.text('date', 'Datum', m.date, 'type="date"'), out && S.partner() ? f.select('paid', 'Bezahlt von', m.paid || i?.by, [[S.myId(), 'Mir'], [S.partner().id, S.partner().name]]) : '')}${scopeField(i, def())}`,
    extra: i ? btn('mon-del', 'Löschen', 'trash-2', 'ghost', { id: i.id }) : '',
    onSave: (d) => { const data = { type: m.type, amount: need(d.amount), cat: d.cat || 'Einnahme', note: d.note.trim(), date: d.date || today(), paid: d.paid || S.myId() }; if (i) S.patch(i.id, data, { scope: d.scope }); else S.put('money', data, d.scope); },
  });
}
on({
  'fin-m': (el) => { ui.fin = addMonth(ui.fin, +el.dataset.n); S.changed(); },
  'mon-new': (el) => monSheet(null, el.dataset.type), 'mon-edit': (el) => monSheet(S.get(el.dataset.id)), 'mon-del': (el) => drop(el.dataset.id, 'Buchung gelöscht'),
  'bud-new': (el) => {
    const cat = el.dataset.cat || 'Einkauf', cur = (c) => S.all('budget', def()).find((b) => b.data.cat === c);
    sheet({ title: 'Monatsbudget', body: html`${f.select('cat', 'Wofür?', cat, [...new Set([...CATS, cat])].map((c) => [c, c]))}${amt(cur(cat)?.data.amount, 'Höchstens pro Monat, leer = kein Budget')}`,
      onSave: (d) => { const b = cur(d.cat), a = cents(d.amount); if (b && !a) S.remove(b.id); else if (b) S.patch(b.id, { amount: a }); else if (a) S.put('budget', { cat: d.cat, amount: a }, def()); } });
  },
  'sav-new': () => savSheet(), 'sav-edit': (el) => savSheet(S.get(el.dataset.id)), 'sav-del': (el) => drop(el.dataset.id, 'Sparziel gelöscht'),
  'sav-add': (el) => { const i = S.get(el.dataset.id); sheet({ title: i.data.name, body: amt(0, 'Wie viel kommt dazu?'), save: 'Einzahlen', onSave: (d) => { S.patch(i.id, { saved: (S.get(i.id).data.saved || 0) + need(d.amount) }); } }); },
});
function savSheet(i) {
  sheet({ title: i ? 'Sparziel' : 'Neues Sparziel', body: html`${f.text('name', 'Wofür spart ihr?', i?.data.name, 'maxlength="60"')}${amt(i?.data.goal, 'Ziel in Euro')}${i && f.text('saved', 'Schon gespart', val(i.data.saved), 'inputmode="decimal"')}${scopeField(i, def())}`,
    extra: i ? btn('sav-del', 'Löschen', 'trash-2', 'ghost', { id: i.id }) : '',
    onSave: (d) => { const data = { name: d.name.trim() || 'Sparziel', goal: need(d.amount), saved: i ? cents(d.saved) : 0 }; if (i) S.patch(i.id, data, { scope: d.scope }); else S.put('saving', data, d.scope); } });
}
