// Personen verwalten: erstes Konto, zweite Person anlegen, Startpasswort, Konto löschen
import { admin, AppError, serve } from '../_shared/common.ts';

const MAX = 2;
const ABC = 'abcdefghijkmnpqrstuvwxyz23456789'; // ohne l, o, 0, 1
const startPassword = () => {
  const r = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(r, (n, i) => (i && i % 4 === 0 ? '-' : '') + ABC[n % ABC.length]).join('');
};
const clean = (b: any) => {
  const name = String(b.name ?? '').trim().slice(0, 40), email = String(b.email ?? '').trim().toLowerCase();
  if (!name) throw new AppError('name_missing');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('email_invalid');
  return { name, email, color: /^#[0-9a-fA-F]{6}$/.test(b.color) ? b.color : '#7ea6e8' };
};
const must = (r: { data: any; error: any }): any => { if (r.error) throw r.error; return r.data; };
const household = async (uid: string): Promise<string | null> => must(await admin.from('profiles').select('household_id').eq('id', uid).maybeSingle())?.household_id ?? null;
const isFirst = async () => must(await admin.auth.admin.listUsers({ page: 1, perPage: 1 })).users.length === 0;

async function createAccount(b: any, password: string, start: boolean, household_id: string | null) {
  const p = clean(b);
  const { data, error } = await admin.auth.admin.createUser({ email: p.email, password, email_confirm: true, app_metadata: { start } });
  if (error || !data.user) throw new AppError((error as any)?.code === 'email_exists' ? 'email_exists' : (error as any)?.code === 'weak_password' ? 'weak_password' : 'server');
  const { error: e } = await admin.from('profiles').upsert({ id: data.user.id, name: p.name, color: p.color, household_id });
  if (e) { await admin.auth.admin.deleteUser(data.user.id); throw e; }
  return { email: p.email, name: p.name };
}
/** Person aus demselben Bereich, die ihr Startpasswort noch nie geändert hat. Danach hat niemand außer ihr Zugriff. */
async function fresh(uid: string, id: unknown) {
  const h = await household(uid);
  if (typeof id !== 'string' || id === uid || !h || (await household(id)) !== h) throw new AppError('not_allowed');
  const { user } = must(await admin.auth.admin.getUserById(id));
  if (!user?.app_metadata?.start) throw new AppError('already_active');
  return user;
}

serve(async (uid, b) => {
  switch (b.action) {
    case 'state': return { first: await isFirst() };
    case 'first': {
      if (!(await isFirst())) throw new AppError('closed');
      const password = String(b.password ?? '');
      if (password.length < 8) throw new AppError('weak_password');
      return await createAccount(b, password, false, null);
    }
    case 'list': {
      const h = await household(uid);
      const rows = h ? must(await admin.from('profiles').select('id,name,color').eq('household_id', h)) : must(await admin.from('profiles').select('id,name,color').eq('id', uid));
      const people = await Promise.all((rows ?? []).map(async (r: any) => {
        const { data } = await admin.auth.admin.getUserById(r.id);
        return { ...r, email: data.user?.email ?? '', last: data.user?.last_sign_in_at ?? null, start: !!data.user?.app_metadata?.start };
      }));
      return { people, free: MAX - people.length };
    }
    case 'create': {
      let h = await household(uid);
      if (h) {
        if (must(await admin.from('profiles').select('id').eq('household_id', h))!.length >= MAX) throw new AppError('household_full');
      }
      clean(b);
      const password = startPassword();
      if (!h) {
        h = must(await admin.from('households').insert({ code: crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase() }).select('id').single())!.id as string;
        must(await admin.from('profiles').update({ household_id: h }).eq('id', uid));
      }
      const p = await createAccount(b, password, true, h);
      // Bisher Gemeinsames der einladenden Person dem Bereich zuordnen
      must(await admin.from('items').update({ scope: 'shared' }).eq('created_by', uid).eq('scope', 'shared'));
      return { ...p, password };
    }
    case 'reset': {
      const u = await fresh(uid, b.id), password = startPassword();
      must(await admin.auth.admin.updateUserById(u.id, { password }));
      return { email: u.email, password };
    }
    case 'cancel': {
      const u = await fresh(uid, b.id);
      must(await admin.auth.admin.deleteUser(u.id));
      return {};
    }
    case 'claimed':
      must(await admin.auth.admin.updateUserById(uid, { app_metadata: { start: false } }));
      return {};
    case 'delete_me':
      must(await admin.auth.admin.deleteUser(uid));
      return {};
  }
  throw new AppError('unknown_action');
}, ['state', 'first']);
