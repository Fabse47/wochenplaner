// Gemeinsames für alle Edge Functions: Anmeldung prüfen, Zugangsdaten verschlüsseln, antworten
import { createClient } from '@supabase/supabase-js';

export class AppError extends Error { code: string; constructor(code: string) { super(code); this.code = code; } }

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } });

const named = (dict: string, legacy: string) => {
  try { const d = JSON.parse(Deno.env.get(dict) ?? ''); return d.default ?? Object.values(d)[0]; } catch { return Deno.env.get(legacy); }
};
export const admin = createClient(
  Deno.env.get('SUPABASE_URL')!, named('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const b64 = (b: Uint8Array) => { let s = ''; for (const c of b) s += String.fromCharCode(c); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function key() {
  const raw = Deno.env.get('CALENDAR_KEY');
  if (!raw || raw.length < 32) throw new AppError('no_key');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function seal(s: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(s));
  return `${b64(iv)}.${b64(new Uint8Array(c))}`;
}
export async function unseal(s: string) {
  const [iv, c] = s.split('.').map(unb64);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(), c));
}

/** Startet die Funktion. handle bekommt eine geprüfte Nutzer-ID, nur Aktionen aus "open" laufen ohne Anmeldung. */
export function serve(handle: (uid: string, body: any) => Promise<unknown>, open: string[] = []) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    try {
      const body = await req.json();
      if (open.includes(body?.action)) return reply(await handle('', body));
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return reply({ error: 'not_signed_in' });
      return reply(await handle(data.user.id, body));
    } catch (e) {
      const code = (e as any)?.code;
      if (typeof code === 'string' && /^[a-z_]+$/.test(code)) return reply({ error: code });
      console.error((e as Error)?.message);
      return reply({ error: 'server' });
    }
  });
}
