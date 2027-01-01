// Holt Gesundheitswerte über Garmins Personal API und legt sie als private Einträge ab.
import { admin, AppError, seal, serve, unseal } from '../_shared/common.ts';
import { garminClient } from './garmin.js';

const valid = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

serve(async (uid, b) => {
  const { data: acc, error } = await admin.from('garmin_accounts').select('*').eq('user_id', uid).maybeSingle();
  if (error) throw error;
  switch (b.action) {
    case 'status': return { connected: !!acc, last: acc?.last_sync ?? null };
    case 'disconnect': {
      await admin.from('garmin_accounts').delete().eq('user_id', uid);
      return {};
    }
    case 'connect': {
      const key = String(b.key ?? '').trim();
      if (key.length < 10 || /\s/.test(key)) throw new AppError('garmin_key');
      const c = garminClient({ key });
      await c.login(true);
      const s = c.session();
      const { error } = await admin.from('garmin_accounts').upsert({ user_id: uid, secret: await seal(key), token: await seal(s.token!), token_exp: Math.round(s.exp), last_sync: null });
      if (error) throw error;
      return {};
    }
    case 'sync': {
      if (!acc) throw new AppError('garmin_off');
      if (!valid(b.today)) throw new AppError('range');
      // Beim ersten Mal drei Monate, danach die letzten Tage (die Uhr liefert oft nach).
      const gap = acc.last_sync && !b.full ? Math.ceil((Date.now() - Date.parse(acc.last_sync)) / 864e5) + 2 : 83;
      // until: älteren Block nachladen, 84 Tage bis zu diesem Datum
      const old84 = valid(b.until) && b.until < b.today, to = old84 ? b.until : b.today, from = plus(to, old84 ? -83 : -Math.min(83, Math.max(2, gap)));
      const c = garminClient({ key: await unseal(acc.secret), token: acc.token ? await unseal(acc.token) : undefined, tokenExp: Number(acc.token_exp) || 0 });
      const days = await c.days(from, to);
      // Vorhandene Werte bleiben stehen, wenn Garmin diesmal etwas nicht geliefert hat. Unverändertes wird nicht neu geschrieben.
      const ids = Object.keys(days).map((date) => `garmin:${uid}:${date}`), { data: old, error: e0 } = await admin.from('items').select('id,data').in('id', ids);
      if (e0) throw e0;
      const had = new Map((old ?? []).map((x) => [x.id, x.data])), flat = (o: any): string => JSON.stringify(o ?? null, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
      const rows = Object.entries(days).map(([date, v]) => ({ id: `garmin:${uid}:${date}`, kind: 'garmin', scope: 'private', created_by: uid, data: { ...had.get(`garmin:${uid}:${date}`), date, ...(v as object), v: 2 }, deleted: false })).filter((r) => flat(r.data) !== flat(had.get(r.id)));
      if (rows.length) { const { error } = await admin.from('items').upsert(rows); if (error) throw error; }
      const s = c.session();
      await admin.from('garmin_accounts').update({ token: await seal(s.token!), token_exp: Math.round(s.exp), ...(old84 ? {} : { last_sync: new Date().toISOString() }) }).eq('user_id', uid);
      return { days: rows.length, found: Object.values(days).filter((v: any) => v.rhr !== undefined || v.sleep !== undefined || v.steps).length };
    }
    case 'heart': {
      if (!acc) throw new AppError('garmin_off');
      if (!valid(b.date)) throw new AppError('range');
      const c = garminClient({ key: await unseal(acc.secret), token: acc.token ? await unseal(acc.token) : undefined, tokenExp: Number(acc.token_exp) || 0 });
      const r = await c.heart(b.date), s = c.session();
      if (s.exp !== Number(acc.token_exp)) await admin.from('garmin_accounts').update({ token: await seal(s.token!), token_exp: Math.round(s.exp) }).eq('user_id', uid);
      return r;
    }
  }
  throw new AppError('unknown_action');
});
