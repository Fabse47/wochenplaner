import { html, raw, today } from '../util.js';
import * as S from '../store.js';
import * as Y from '../sync.js';
import * as A from '../apple.js';
import * as G from '../garmin.js';
import * as Goo from '../google.js';
import * as P from '../people.js';
import { icon, ui, actions, on, onForm, onChange, btn, f, sheet, closeSheet, confirmSheet, toast } from '../ui.js';
import { download } from '../events.js';
export const COLORS = [['#f4a3bf', 'Rosa'], ['#e98a6d', 'Koralle'], ['#f0c24b', 'Honig'], ['#8fbf8a', 'Salbei'], ['#5fb3b3', 'Petrol'], ['#7ea6e8', 'Himmel'], ['#a596e6', 'Lavendel'], ['#b98a6a', 'Kakao']];
export const colorPick = (cur) => html`<fieldset class="fld"><legend>Deine Farbe</legend><div class="cols8">${COLORS.map(([c, n]) => html`<label title="${n}" style="--c:${c}"><input type="radio" name="color" value="${c}" ${raw(c === cur ? 'checked' : '')} data-change="color"><span class="vh">${n}</span><i></i></label>`)}<label title="Eigene Farbe" class="own" style="--c:${cur}"><input type="color" id="own-color" value="${cur}" data-change="color" aria-label="Eigene Farbe"><i>${icon('pencil')}</i></label></div></fieldset>`;
export const accountForm = (mode = 'in') => html`<form data-form="account" data-mode="${mode}" class="acct">${f.text('email', 'E-Mail', ui.mail || '', 'type="email" autocomplete="username" autocapitalize="off" required')}${f.text('password', 'Passwort', '', `type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" minlength="8" required`)}<p class="err" id="acct-err" role="alert" hidden></p><button class="btn pri">${mode === 'up' ? 'Konto anlegen' : 'Anmelden'}</button>${mode === 'in' && html`<button type="button" class="lnk" data-act="acct-forgot">Passwort vergessen</button>`}</form>`;
const ago = (t) => { if (!t) return ''; const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : `am ${new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}`; };
function persons() {
  const l = P.list(), me = S.kv.me, p = S.partner();
  const rows = l?.people || [{ ...me, email: Y.state.user.email }, ...(p ? [p] : [])], other = rows.length > 1;
  return html`<ul class="people">${rows.map((x) => html`<li style="--c:${x.id === me.id ? me.color : x.color}"><i>${(x.name || '?').slice(0, 1).toUpperCase()}</i><span><b>${x.name || 'Noch ohne Namen'}${x.id === me.id && html` <small>(du)</small>`}</b><small>${x.email}</small>${x.id !== me.id && l && html`<small>${x.start ? (x.last ? 'Angemeldet, noch mit Startpasswort' : 'Hat sich noch nicht angemeldet') : x.last ? `Zuletzt angemeldet ${ago(x.last)}` : ''}</small>`}</span></li>
      ${x.start && x.id !== me.id && html`<li class="sub2">${btn('p-reset', 'Neues Startpasswort', 'refresh-cw', '', { id: x.id, name: x.name })}${btn('p-cancel', 'Konto löschen', 'trash-2', 'ghost', { id: x.id, name: x.name })}</li>`}`)}</ul>
    ${other ? html`<p class="hint">Unter „Gemeinsam“ seht ihr beide alles, mit Name und Farbe. Privates bleibt privat.</p>${btn('hh-leave', 'Verbindung trennen', '', 'ghost')}` : html`<p>Leg hier das Konto für die zweite Person an. Sie meldet sich damit auf dem eigenen Gerät an, und ihr seid sofort verbunden.</p>${btn('p-new', 'Person anlegen', 'users', 'pri')}<button class="lnk" data-act="hh-code">Die Person hat schon ein Konto</button>`}`;
}
export default {
  title: 'Einstellungen',
  render() {
    const me = S.kv.me, p = S.partner(), u = Y.state.user, st = A.status(), n = Object.keys(S.kv.dirty).length;
    return html`<header class="top wrap"><h1>Einstellungen</h1></header><div class="wrap cols two sets">
    <section><h2>Personen</h2>${!u ? html`<p class="hint">Sobald du angemeldet bist, legst du hier die zweite Person an.</p>` : persons()}
      <h2>Abgleich</h2>${!Y.configured ? html`<p>Die App läuft gerade nur auf diesem Gerät. Damit ihr sie zu zweit auf euren eigenen Geräten nutzen könnt, richtet ihr einmal den gemeinsamen Speicher ein, die Schritte stehen in der README.</p>` : u ? html`<p class="syn ${Y.state.error ? 'bad' : ''}">${Y.state.busy ? 'Gleicht gerade ab.' : Y.state.error ? `${Y.explain(Y.state.error)} Änderungen bleiben hier gespeichert und gehen später raus.` : n ? `${n === 1 ? '1 Änderung wartet' : `${n} Änderungen warten`} noch.` : `Alles abgeglichen${Y.state.last ? `, zuletzt ${ago(Y.state.last)}` : ''}.`}</p><p class="hint">Du kannst dich auf mehreren Geräten gleichzeitig anmelden, zum Beispiel auf Handy und Laptop. Überall steht dasselbe.</p>${btn('sync-now', 'Jetzt abgleichen', 'refresh-cw')}
        <h2>Mein Konto</h2><p>${u.email}</p><div class="btns">${btn('acct-pw', 'Passwort ändern', 'lock')}${btn('sign-out', 'Abmelden', '')}${btn('acct-del', 'Konto löschen', 'trash-2', 'ghost')}</div>` : accountForm('in')}</section>
    <section><h2>Ich</h2><form data-form="me">${f.text('name', 'Name', me.name, 'maxlength="40" data-change="name"')}${colorPick(me.color)}</form>
      ${f.seg('mode', 'Aussehen', S.kv.ui.mode || 'auto', [['auto', 'Wie das Handy'], ['light', 'Hell'], ['dark', 'Dunkel']])}
      <h2>Apple-Kalender</h2>${!u ? html`<p class="hint">Dafür musst du angemeldet sein.</p>` : st?.email ? html`<p>Verbunden mit ${st.email}.</p><div class="btns">${btn('ap-choose', 'Kalender auswählen', 'calendar-days')}${btn('ap-off', 'Trennen', '', 'ghost')}</div>` : html`<p>${st?.shared ? `Der gemeinsame Kalender läuft schon über ${p?.name || 'deinen Partner'}. Für deinen privaten Kalender verbinde dich hier.` : 'Termine laufen dann in beide Richtungen.'}</p>${btn('ap-on', 'Apple-Kalender verbinden', 'calendar-plus', 'pri')}`}
      <h2>Google-Kalender</h2>${!u ? html`<p class="hint">Dafür musst du angemeldet sein.</p>` : html`${Goo.feeds().length ? html`<ul class="plain">${Goo.feeds().map((x) => html`<li><span>${x.name}</span>${btn('go-off', 'Trennen', '', 'ghost', { id: x.id, name: x.name })}</li>`)}</ul>${Goo.error && html`<p class="err">${Goo.error.message}</p>`}` : html`<p>Deine Termine aus Gmail erscheinen dann unter „Privat“. Nur du siehst sie, ändern geht weiter in Google.</p>`}${Goo.feeds().length < 5 ? btn('go-on', Goo.feeds().length ? 'Weiteren Kalender verbinden' : 'Google-Kalender verbinden', 'calendar-plus', Goo.feeds().length ? '' : 'pri') : ''}`}
      <h2>Garmin</h2>${!u ? html`<p class="hint">Dafür musst du angemeldet sein.</p>` : G.status()?.connected ? html`<p>${G.busy ? 'Holt gerade neue Werte.' : G.error ? G.error.message : G.status().last ? `Verbunden, zuletzt geholt am ${new Date(G.status().last).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : 'Verbunden.'}</p><div class="btns">${btn('g-sync', 'Jetzt holen', 'refresh-cw')}${btn('g-on', 'Neuer Schlüssel', 'pencil', 'ghost')}${btn('g-off', 'Trennen', '', 'ghost')}</div>` : html`<p>Schlaf, Schritte, Ruhepuls, Gewicht und Läufe kommen dann von selbst in deinen Health-Bereich.</p>${btn('g-on', 'Garmin-Schlüssel eintragen', 'watch', 'pri')}`}
      <h2>Sicherung</h2><div class="btns">${btn('backup', 'Daten speichern', 'download')}<label class="btn file">Daten laden<input type="file" id="restore" accept="application/json,.json" data-change="restore"></label></div></section></div>`;
  },
};
const err = (id, m) => { const e = document.getElementById(id); if (e) { e.textContent = m; e.hidden = false; } };
export function setColor(c) { if (!/^#[0-9a-f]{6}$/i.test(c)) return; S.kv.me = { ...(S.kv.me || { id: 'local', name: '' }), color: c }; S.save('me'); S.changed(); Y.saveProfile().catch(() => {}); }
onChange({
  color: (el) => { if (S.kv.me?.name) setColor(el.value); else { ui.obColor = el.value; S.changed(); } },
  name: (el) => { if (el.value.trim()) { S.kv.me = { ...S.kv.me, name: el.value.trim() }; S.save('me'); S.changed(); Y.saveProfile().catch(() => {}); } },
  mode: (el) => { S.kv.ui = { ...S.kv.ui, mode: el.value }; S.save('ui'); S.changed(); },
  restore: async (el) => {
    try {
      const d = JSON.parse(await el.files[0].text()); if (!Array.isArray(d.items)) throw 0;
      let n = 0; for (const i of d.items) if (i?.id && i.kind && i.data && !S.get(i.id)) { S.put(i.kind, i.data, i.scope === 'shared' ? 'shared' : 'private', String(i.id)); n++; }
      toast(`${n} Einträge geladen`);
    } catch { toast('Diese Datei passt nicht.'); }
  },
});
onForm({
  me: () => {},
  account: async (d, el) => {
    const email = d.email.trim();
    if (!email || d.password.length < 8) return err('acct-err', 'Bitte E-Mail und ein Passwort mit mindestens 8 Zeichen eingeben.');
    try {
      if (el.dataset.mode === 'up') { await P.call('first', { name: S.kv.me.name, color: S.kv.me.color, email, password: d.password }); ui.first = false; }
      await Y.signIn(email, d.password);
    } catch (e) { if (e.code === 'closed') { ui.first = false; S.changed(); } err('acct-err', e.code in { closed: 1, email_exists: 1, offline: 1, email_invalid: 1 } ? e.message : Y.explain(e)); }
  },
});
on({
  'acct-forgot': async () => { const m = document.getElementById('f-email')?.value.trim(); if (!m) return err('acct-err', 'Bitte erst deine E-Mail eintragen.'); try { await Y.forgot(m); toast('Mail zum Zurücksetzen ist unterwegs.'); } catch (e) { err('acct-err', Y.explain(e)); } },
  'sync-now': () => Y.sync(),
  'sign-out': () => confirmSheet('Abmelden?', Object.keys(S.kv.dirty).length ? 'Achtung: Einige Änderungen sind noch nicht abgeglichen und gehen auf diesem Gerät verloren.' : 'Deine Daten bleiben im Konto. Auf diesem Gerät werden sie entfernt.', 'Abmelden', async () => { await Y.signOut(); location.reload(); }),
  'acct-pw': () => sheet({ title: 'Passwort ändern', body: f.text('pw', 'Neues Passwort, mindestens 8 Zeichen', '', 'type="password" autocomplete="new-password"'), onSave: async (d) => { if (d.pw.length < 8) throw new Error('Mindestens 8 Zeichen, bitte.'); try { await Y.newPassword(d.pw); } catch (e) { throw new Error(Y.explain(e)); } toast('Passwort geändert'); } }),
  'acct-del': () => sheet({ title: 'Konto löschen?', save: 'Endgültig löschen', body: html`<p>Dein Konto und alles, was du angelegt hast, wird vom Server gelöscht, auch deine gemeinsamen Einträge. Das lässt sich nicht rückgängig machen. Speichere vorher unter „Sicherung“ deine Daten, wenn du sie behalten willst.</p>${f.text('ok', 'Zum Bestätigen LÖSCHEN eintippen', '', 'autocapitalize="characters"')}`,
    onSave: async (d) => { if (d.ok.trim().toUpperCase() !== 'LÖSCHEN') throw new Error('Bitte LÖSCHEN eintippen.'); await P.call('delete_me'); await Y.signOut(); location.reload(); } }),
  'p-new': () => sheet({
    title: 'Person anlegen', save: 'Anlegen',
    body: html`${f.text('name', 'Name', '', 'maxlength="40"')}${f.text('email', 'E-Mail zum Anmelden', '', 'type="email" autocapitalize="off"')}<fieldset class="fld"><legend>Farbe, kann die Person später ändern</legend><div class="cols8">${COLORS.filter(([c]) => c !== S.kv.me.color).map(([c, n], i) => html`<label title="${n}" style="--c:${c}"><input type="radio" name="color" value="${c}" ${raw(c === '#7ea6e8' || (S.kv.me.color === '#7ea6e8' && !i) ? 'checked' : '')}><span class="vh">${n}</span><i></i></label>`)}</div></fieldset><p class="hint">Es wird keine Mail verschickt. Du bekommst gleich ein Startpasswort und gibst es selbst weiter.</p>`,
    onSave: async (d) => { const p = await P.call('create', d); await Y.sync(); await P.refresh(); access(p); return false; },
  }),
  'p-reset': async (el) => { try { access({ ...(await P.call('reset', { id: el.dataset.id })), name: el.dataset.name }); } catch (e) { toast(e.message); P.refresh(); } },
  'p-cancel': (el) => confirmSheet(`${el.dataset.name} löschen?`, 'Das Konto wurde noch nicht übernommen. Danach kannst du es neu anlegen, zum Beispiel mit der richtigen E-Mail.', 'Löschen', async () => { await P.call('cancel', { id: el.dataset.id }); await Y.sync(); await P.refresh(); }),
  'p-copy': async () => { try { await navigator.clipboard.writeText(lastInvite); toast('Kopiert'); } catch { toast('Kopieren ging nicht, bitte abschreiben.'); } },
  'p-share': async () => { try { await navigator.share({ text: lastInvite }); } catch { /* abgebrochen */ } },
  'hh-code': () => sheet({ title: 'Mit Code verbinden', save: 'Verbinden', body: html`<p>Beide Konten gibt es schon? Dann erstellt eine Person den Code, die andere gibt ihn ein.</p>${S.kv.code ? html`<p class="code">${S.kv.code.match(/.{1,4}/g).join(' ')}</p>${btn('hh-copy', 'Code kopieren', 'share')}` : html`${btn('hh-new', 'Code erstellen', 'users')}`}${f.text('code', 'Code der anderen Person', '', 'autocapitalize="characters"')}`,
    onSave: async (d) => { if (!d.code.trim()) throw new Error('Bitte den Code eingeben.'); try { if (S.kv.code && !S.partner()) await Y.household('leave'); await Y.household('join', d.code); } catch (e) { throw new Error(Y.explain(e)); } await A.refreshStatus(); await P.refresh(); toast('Verbunden'); } }),
  'hh-new': async () => { try { await Y.household('create'); actions['hh-code'](); } catch (e) { toast(Y.explain(e)); } },
  'hh-copy': async () => { try { await navigator.clipboard.writeText(S.kv.code); toast('Code kopiert'); } catch { toast('Kopieren ging nicht, bitte abtippen.'); } },
  'hh-leave': () => confirmSheet('Verbindung trennen?', 'Ihr seht dann nur noch, was ihr jeweils selbst angelegt habt.', 'Trennen', async () => { await Y.household('leave'); await A.refreshStatus(); A.reset(); await P.refresh(); S.changed(); }),
  'ap-on': () => sheet({
    title: 'Apple-Kalender verbinden', save: 'Verbinden',
    body: html`<p>Apple gibt Apps im Browser keinen direkten Zugriff. Dafür gibt es ein eigenes Passwort nur für diese App:</p><ol><li>Auf <a href="https://account.apple.com" target="_blank" rel="noopener">account.apple.com</a> anmelden</li><li>„Anmeldung und Sicherheit“, dann „App-spezifische Passwörter“</li><li>Eins für „Wochenplaner“ erzeugen und hier einsetzen</li></ol>
      ${f.text('email', 'Apple-Account (E-Mail)', '', 'type="email" autocapitalize="off"')}${f.text('password', 'App-spezifisches Passwort', '', 'type="password" autocomplete="off" placeholder="xxxx-xxxx-xxxx-xxxx"')}<p class="hint">Es wird verschlüsselt auf eurem Supabase-Server gespeichert. Du kannst es bei Apple jederzeit widerrufen.</p>`,
    onSave: async (d) => { const { calendars } = await A.call('connect', { email: d.email, password: d.password }); await A.refreshStatus(); choose(calendars); return false; },
  }),
  'ap-choose': async () => { try { choose((await A.call('calendars')).calendars); } catch (e) { toast(e.message); } },
  'ap-off': () => confirmSheet('Apple-Kalender trennen?', 'Das gespeicherte Passwort wird gelöscht. Deine Termine bleiben in Apple und hier erhalten.', 'Trennen', async () => { await A.call('disconnect'); A.reset(); await A.refreshStatus(); S.changed(); }),
  'go-on': () => sheet({
    title: 'Google-Kalender verbinden', save: 'Verbinden',
    body: html`<p>Google hat dafür eine geheime Adresse. Die Seite geht nur am Rechner, in der Google-App gibt es sie nicht.</p><ol><li><a href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noopener">Einstellungen von Google Kalender</a> öffnen</li><li>Links unter „Einstellungen für meine Kalender“ deinen Kalender anklicken</li><li>Bis „Kalender integrieren“ scrollen und „Privatadresse im iCal-Format“ kopieren</li><li>Hier einsetzen</li></ol>
      ${f.text('url', 'Privatadresse im iCal-Format', '', 'type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://calendar.google.com/calendar/ical/…"')}${f.text('name', 'Name, wenn du magst', '', 'maxlength="40" placeholder="z. B. Gmail"')}<p class="hint">Wer die Adresse kennt, kann den Kalender lesen. Sie wird verschlüsselt auf eurem Supabase-Server gespeichert. In Google kannst du sie jederzeit zurücksetzen.</p>`,
    onSave: async (d) => { if (!d.url.trim()) throw new Error('Bitte die Adresse einsetzen.'); const r = await Goo.connect(d.url.trim(), d.name.trim()); S.changed(); toast(`${r.name} ist verbunden`); },
  }),
  'go-off': (el) => confirmSheet(`${el.dataset.name} trennen?`, 'Die gespeicherte Adresse wird gelöscht. In Google ändert sich nichts.', 'Trennen', () => Goo.disconnect(el.dataset.id)),
  'g-on': () => sheet({
    title: 'Garmin verbinden', save: 'Verbinden',
    body: html`<ol><li>Am Rechner in Garmin Connect die Seite <a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noopener">Personal API Key</a> öffnen</li><li>„Create Key“ wählen, als Laufzeit am besten ein Jahr</li><li>Den Schlüssel gleich hier einsetzen, Garmin zeigt ihn nur einmal</li></ol>
      ${f.text('key', 'Garmin-Schlüssel', '', 'type="password" autocomplete="off" autocapitalize="off" spellcheck="false"')}<p class="hint">Er wird verschlüsselt auf eurem Supabase-Server gespeichert und kann nur lesen. Jeder trägt seinen eigenen ein, die Werte sieht nur die jeweilige Person.</p>`,
    onSave: async (d) => { if (!d.key.trim()) throw new Error('Bitte den Schlüssel einsetzen.'); await G.connect(d.key.trim()); toast('Garmin verbunden, die Werte kommen gleich'); },
  }),
  'g-off': () => confirmSheet('Garmin trennen?', 'Der gespeicherte Schlüssel wird gelöscht. Bereits geholte Werte bleiben.', 'Trennen', () => G.disconnect()),
  backup: () => download(`Wochenplaner ${today()}.json`, JSON.stringify({ app: 'wochenplaner', items: [...S.items.values()].filter((i) => !i.deleted) }), 'application/json'),
});
let lastInvite = '';
/** Zugangsdaten zeigen. Das Startpasswort steht nur hier, der Server speichert es nicht lesbar. */
function access(p) {
  lastInvite = P.invite(p);
  sheet({ title: `Zugang für ${p.name}`, body: html`<p>Schick das am besten direkt weiter. Beim ersten Anmelden wählt ${p.name} ein eigenes Passwort, ab dann kennst du es nicht mehr.</p><div class="cred"><small>E-Mail</small><b>${p.email}</b><small>Startpasswort</small><b class="code">${p.password}</b></div><div class="btns">${navigator.share ? btn('p-share', 'Weiterschicken', 'share', 'pri') : ''}${btn('p-copy', 'Alles kopieren', '', navigator.share ? '' : 'pri')}</div>`, extra: btn('close', 'Fertig', 'check', '') });
}
function choose(list) {
  const st = A.status() || {}, o = [['', 'Keiner'], ...list.filter((c) => c.writable).map((c) => [c.url, c.name])];
  const mine = st.sharedVia === 'own' ? st.shared : '';
  sheet({
    title: 'Welcher Kalender ist welcher?', body: html`${f.select('private', 'Privat', st.private || '', o)}${f.select('shared', 'Gemeinsam', mine || '', o)}<p class="hint">Den gemeinsamen Kalender siehst nicht nur du: Alles darin erscheint auch bei der Person, mit der du verbunden bist. Am besten legt ihr in der Apple-Kalender-App einen neuen Kalender an und teilt ihn miteinander.</p>`,
    onSave: async (d) => {
      if (d.private && d.private === d.shared) throw new Error(A.ERR.same_calendar);
      await A.call('choose', { private: d.private, shared: d.shared }); await A.refreshStatus(); A.reset();
      // Bisherige Termine in den gewählten Kalender nachtragen
      for (const i of S.all('event')) if (!i.data.apple && i.by === S.myId() && A.linked(i.scope) && i.data.end.slice(0, 10) >= today()) S.patch(i.id, { apple: { state: 'pending', by: S.myId(), href: '' } });
      S.changed(); A.retry(); toast('Apple-Kalender verbunden');
    },
  });
}
