// Brücke zwischen der App und dem Apple-Kalender (iCloud, CalDAV).
// Das app-spezifische Passwort wird verschlüsselt gespeichert und verlässt den Server nur Richtung Apple.
import { admin, seal, serve, unseal } from '../_shared/common.ts';
import { calClient, CalError } from './caldav.js';

const account = async (id: string) => {
  const { data, error } = await admin.from('apple_accounts').select('*').eq('user_id', id).maybeSingle();
  if (error) throw error;
  return data;
};

/** Eigener Kalender, sonst (nur bei "gemeinsam") der, den der Partner dafür freigegeben hat. */
async function resolve(uid: string, scope: string) {
  const mine = await account(uid);
  const col = scope === 'shared' ? 'shared_url' : 'private_url';
  if (mine?.[col]) return { acc: mine, url: mine[col] as string, via: 'own' };
  if (scope !== 'shared') return null;
  const { data: me } = await admin.from('profiles').select('household_id').eq('id', uid).maybeSingle();
  if (!me?.household_id) return null;
  const { data: mates } = await admin.from('profiles').select('id').eq('household_id', me.household_id).neq('id', uid);
  for (const m of mates ?? []) {
    const a = await account(m.id);
    if (a?.shared_url) return { acc: a, url: a.shared_url as string, via: 'partner' };
  }
  return null;
}
const clientFor = async (acc: { email: string; secret: string }) => calClient({ email: acc.email, password: await unseal(acc.secret) });

async function handle(uid: string, b: any) {
  const scope = b.scope === 'shared' ? 'shared' : 'private';
  switch (b.action) {
    case 'status': {
      const [mine, p, s] = await Promise.all([account(uid), resolve(uid, 'private'), resolve(uid, 'shared')]);
      return { email: mine?.email ?? null, private: p?.url ?? null, shared: s?.url ?? null, sharedVia: s?.via ?? null };
    }
    case 'connect': {
      const email = String(b.email ?? '').trim(), password = String(b.password ?? '').trim();
      if (!email || !password) throw new CalError('apple_login');
      const calendars = await calClient({ email, password }).calendars();
      const { error } = await admin.from('apple_accounts').upsert({ user_id: uid, email, secret: await seal(password), private_url: null, shared_url: null, updated_at: new Date().toISOString() });
      if (error) throw error;
      return { calendars };
    }
    case 'calendars': {
      const a = await account(uid);
      if (!a) throw new CalError('not_connected');
      return { calendars: await (await clientFor(a)).calendars() };
    }
    case 'choose': {
      const a = await account(uid);
      if (!a) throw new CalError('not_connected');
      const urls = (await (await clientFor(a)).calendars()).map((c: { url: string }) => c.url);
      const ok = (u: unknown) => (urls.includes(u as string) ? u : null);
      if (b.private && b.private === b.shared) throw new CalError('same_calendar');
      const { error } = await admin.from('apple_accounts').update({ private_url: ok(b.private), shared_url: ok(b.shared) }).eq('user_id', uid);
      if (error) throw error;
      return {};
    }
    case 'disconnect':
      await admin.from('apple_accounts').delete().eq('user_id', uid);
      return {};
    case 'events': {
      if (Date.parse(b.to) - Date.parse(b.from) > 100 * 864e5) throw new CalError('range');
      const out: Record<string, unknown> = {};
      for (const s of ['private', 'shared']) {
        const r = await resolve(uid, s);
        if (r) out[s] = await (await clientFor(r.acc)).events(r.url, b.from, b.to);
      }
      return { events: out };
    }
  }
  const r = await resolve(uid, scope);
  if (!r) throw new CalError('not_connected');
  const c = await clientFor(r.acc);
  const ref = { uid: String(b.uid), href: b.href ? String(b.href) : undefined };
  if (b.action === 'put') return await c.put(r.url, { ...ref, fields: b.fields });
  if (b.action === 'delete') { await c.del(r.url, ref); return {}; }
  if (b.action === 'exists') return { exists: !!(await c.get(r.url, ref)) };
  throw new CalError('unknown_action');
}

serve(handle);
