// Google-Kalender nur lesen, über die "Privatadresse im iCal-Format". Die Adresse bleibt verschlüsselt auf dem Server.
import { admin, AppError, seal, serve, unseal } from '../_shared/common.ts';
import { feedEvents, feedName, feedUrl } from './feed.js';

async function load(url: string) {
  let res: Response;
  try { res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Wochenplaner/1.0' } }); } catch { throw new AppError('google_error'); }
  if (!res.ok) { await res.body?.cancel(); throw new AppError(res.status >= 500 || res.status === 429 ? 'google_error' : 'google_gone'); }
  if (Number(res.headers.get('content-length')) > 25e6) { await res.body?.cancel(); throw new AppError('google_big'); }
  const ics = await res.text();
  if (!ics.startsWith('BEGIN:VCALENDAR')) throw new AppError('google_gone');
  return ics;
}
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');

serve(async (uid, b) => {
  const { data: feeds, error } = await admin.from('google_feeds').select('*').eq('user_id', uid).order('created_at');
  if (error) throw error;
  switch (b.action) {
    case 'status': return { feeds: feeds.map((x) => ({ id: x.id, name: x.name })) };
    case 'add': {
      const url = feedUrl(b.url);
      if (!url) throw new AppError('google_link');
      const hash = await sha(url);
      if (feeds.length >= 5 && !feeds.some((x) => x.hash === hash)) throw new AppError('google_many');
      const ics = await load(url), name = (String(b.name ?? '').trim() || feedName(ics) || 'Google').slice(0, 60);
      const { error } = await admin.from('google_feeds').upsert({ user_id: uid, name, secret: await seal(url), hash }, { onConflict: 'user_id,hash' });
      if (error) throw error;
      return { name };
    }
    case 'remove': {
      const { error } = await admin.from('google_feeds').delete().eq('user_id', uid).eq('id', String(b.id));
      if (error) throw error;
      return {};
    }
    case 'events': {
      const from = new Date(b.from), to = new Date(b.to);
      if (!(+to > +from) || +to - +from > 420 * 864e5) throw new AppError('range');
      const failed: string[] = [];
      const lists = await Promise.all(feeds.map(async (x) => { try { return feedEvents(await load(await unseal(x.secret)), from, to); } catch { failed.push(x.name); return []; } }));
      return { events: lists.flat().slice(0, 5000), failed };
    }
  }
  throw new AppError('unknown_action');
});
