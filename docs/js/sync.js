// Konto und Abgleich über Supabase. Ohne Konfiguration bleibt alles lokal.
import * as S from './store.js';
import { merge } from './merge.js';
const cfg = globalThis.WP_CONFIG || {};
export let configured = !!(cfg.supabaseUrl && cfg.supabaseKey);
export const sb = configured && globalThis.supabase ? globalThis.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey) : null;
export const state = { user: null, busy: false, error: null, last: null };
/** Nur für die Vorschau mit Beispieldaten */
export const pretend = (u) => { configured = true; state.user = u; state.last = Date.now(); };
let timer = null, again = false, channel = null, hooks = {};

const MSG = {
  invalid_credentials: 'E-Mail oder Passwort stimmt nicht.', email_not_confirmed: 'Bitte erst den Link in der Bestätigungsmail antippen.',
  user_already_exists: 'Zu dieser E-Mail gibt es schon ein Konto. Bitte anmelden.', weak_password: 'Das Passwort ist zu kurz oder zu einfach.',
  same_password: 'Bitte ein anderes Passwort als bisher nehmen.', over_email_send_rate_limit: 'Zu viele Mails in kurzer Zeit. Bitte später noch einmal.',
  code_unknown: 'Diesen Code gibt es nicht. Bitte prüfen.', household_full: 'Dieser Bereich hat schon zwei Personen.', already_linked: 'Du bist schon verbunden.',
};
export const explain = (e) => MSG[e?.code] || MSG[e?.message] || (/fetch|network|load failed/i.test(e?.message) ? 'Keine Verbindung.' : e?.message || 'Das hat nicht geklappt.');
const must = async (q) => { const { data, error } = await q; if (error) throw error; return data; };

export async function start(h) {
  hooks = h;
  if (!sb) return;
  sb.auth.onAuthStateChange((ev, session) => {
    // Supabase rät davon ab, im Callback direkt weitere Aufrufe zu machen.
    setTimeout(() => {
      if (ev === 'PASSWORD_RECOVERY') hooks.recovery?.();
      if (session?.user && state.user?.id !== session.user.id) signedIn(session.user);
      if (!session && state.user) { state.user = null; S.changed(); }
    });
  });
  addEventListener('online', () => sync());
  setInterval(() => { if (!document.hidden) sync(); }, 120e3); // falls die Live-Verbindung mal hängt
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
}
async function signedIn(user) {
  state.user = user;
  if (S.kv.me?.id && S.kv.me.id !== 'local' && S.kv.me.id !== user.id) await S.wipe();
  S.adopt(user.id);
  await sync();
  channel?.unsubscribe();
  channel = sb.channel('live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, () => soon(400))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => soon(400))
    .subscribe();
  hooks.signedIn?.();
}
export const signIn = (email, password) => must(sb.auth.signInWithPassword({ email, password }));
/** Nach einer Änderung am Konto das Anmelde-Token erneuern */
export async function reloadUser() { const d = await must(sb.auth.refreshSession()); if (d.user) state.user = d.user; }
export const forgot = (email) => must(sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] }));
export const newPassword = (password) => must(sb.auth.updateUser({ password }));
export async function signOut() { state.user = null; channel?.unsubscribe(); await S.wipe(true); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); }
/** Name und Farbe hochladen. Klappt es gerade nicht, holt der nächste Abgleich es nach. */
export async function saveProfile() {
  S.kv.meDirty = true; S.save('meDirty');
  if (!sb || !state.user) return;
  await must(sb.rpc('save_profile', { p_name: S.kv.me.name || '', p_color: S.kv.me.color }));
  S.kv.meDirty = false; S.save('meDirty');
}
export async function household(action, code) {
  await must(action === 'join' ? sb.rpc('join_household', { p_code: code }) : sb.rpc(action === 'leave' ? 'leave_household' : 'create_household'));
  await sync();
}

export function soon(ms = 700) { if (!sb || !state.user) return; clearTimeout(timer); timer = setTimeout(sync, ms); }

export async function sync() {
  if (!sb || !state.user) return;
  if (navigator.onLine === false) { state.error = new Error('network'); hooks.status?.(); return; }
  if (state.busy) { again = true; return; }
  state.busy = true; hooks.status?.();
  try {
    await people();
    await push();
    await pull();
    state.error = null; state.last = Date.now();
  } catch (e) { state.error = e; }
  state.busy = false; hooks.status?.();
  if (again) { again = false; soon(200); } else if (!state.error && Object.keys(S.kv.dirty).length) soon(300);
  if (!state.error) hooks.synced?.();
}
async function people() {
  if (S.kv.meDirty && S.kv.me?.name) await saveProfile();
  const rows = await must(sb.from('profiles').select('id,name,color'));
  const before = JSON.stringify([S.kv.me, S.kv.people, S.kv.code]);
  const mine = rows.find((r) => r.id === state.user.id);
  if (mine?.name) S.kv.me = { ...S.kv.me, ...mine }; else if (S.kv.me?.name) await saveProfile();
  S.kv.people = Object.fromEntries(rows.filter((r) => r.id !== state.user.id).map((r) => [r.id, r]));
  S.kv.code = (await must(sb.from('households').select('code')))[0]?.code || null;
  if (JSON.stringify([S.kv.me, S.kv.people, S.kv.code]) !== before) { S.save('me', 'people', 'code'); S.changed(); }
}
async function push() {
  const ids = Object.keys(S.kv.dirty);
  for (let n = 0; n < ids.length; n += 20) {
    const part = ids.slice(n, n + 20).filter((id) => S.items.has(id)), ver = part.map((id) => S.kv.dirty[id]);
    await combine(part);
    if (!part.length) { ids.slice(n, n + 20).forEach((id) => delete S.kv.dirty[id]); continue; }
    const row = (id) => { const i = S.items.get(id); return { id, kind: i.kind, scope: i.scope, data: i.data, deleted: i.deleted }; };
    const { error } = await sb.from('items').upsert(part.map(row));
    let bad = [];
    if (error) {
      if (!error.code) throw error;
      // Einzeln versuchen, damit ein abgelehnter Eintrag nicht alles blockiert.
      for (const id of part) { const r = await sb.from('items').upsert(row(id)); if (r.error && !r.error.code) throw r.error; if (r.error) bad.push(id); }
    }
    part.forEach((id, k) => { if (S.kv.dirty[id] === ver[k]) delete S.kv.dirty[id]; });
    // Abgelehnt heißt: gehört uns nicht (mehr). Der folgende Abgleich holt den Serverstand oder entfernt ihn.
    bad.forEach((id) => { const i = S.items.get(id); if (i) i.rev = null; });
  }
  S.save('dirty');
}
/** Hat die andere Person (oder ein anderes Gerät) denselben Eintrag inzwischen geändert? Dann erst zusammenführen. */
async function combine(ids) {
  const known = ids.filter((id) => S.items.get(id).rev); if (!known.length) return;
  for (const r of await must(sb.from('items').select('id,data,scope,deleted,updated_at').in('id', known))) {
    const i = S.items.get(r.id); if (r.updated_at === i.rev) continue;
    const b = i.base || { data: {}, scope: i.scope, deleted: false };
    S.hold({ ...i, data: merge(b.data, i.data, r.data), scope: i.scope === b.scope ? r.scope : i.scope, deleted: i.deleted === b.deleted ? r.deleted : i.deleted, rev: r.updated_at, base: { data: r.data, scope: r.scope, deleted: r.deleted } });
  }
}
async function pull() {
  const server = new Map();
  for (let at = 0; ; at += 1000) {
    const rows = await must(sb.from('items').select('id,updated_at').order('id').range(at, at + 999));
    rows.forEach((r) => server.set(r.id, r.updated_at));
    if (rows.length < 1000) break;
  }
  const dirty = (id) => id in S.kv.dirty;
  const need = [...server].filter(([id, rev]) => !dirty(id) && S.items.get(id)?.rev !== rev).map(([id]) => id);
  const got = [];
  for (let n = 0; n < need.length; n += 40) {
    const rows = await must(sb.from('items').select('*').in('id', need.slice(n, n + 40)));
    for (const r of rows) if (!dirty(r.id)) got.push({ id: r.id, kind: r.kind, scope: r.scope, by: r.created_by, at: r.created_at, deleted: r.deleted, data: r.data, rev: r.updated_at });
  }
  S.accept(got.filter((i) => !dirty(i.id)), [...S.items.keys()].filter((id) => !server.has(id) && !dirty(id)));
}
