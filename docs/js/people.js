// Personen und Konten über die Edge Function "personen"
import * as S from './store.js';
import { sb, state as acc } from './sync.js';
const ERR = {
  closed: 'Das erste Konto gibt es schon. Bitte melde dich an oder lass dir eins anlegen.', email_exists: 'Zu dieser E-Mail gibt es schon ein Konto. Verbindet euch dann mit dem Code.', email_invalid: 'Die E-Mail sieht nicht richtig aus.',
  name_missing: 'Bitte einen Namen eingeben.', weak_password: 'Das Passwort ist zu kurz oder zu einfach.', household_full: 'Ihr seid schon zu zweit.', already_active: 'Diese Person nutzt schon ihr eigenes Passwort. Nur sie selbst kann es ändern.',
  not_allowed: 'Das geht nur bei Personen aus eurem Bereich.', offline: 'Keine Verbindung zum Server.', not_signed_in: 'Bitte erst anmelden.',
};
export async function call(action, body = {}) {
  if (!sb) throw Object.assign(new Error(ERR.offline), { code: 'offline' });
  const { data, error } = await sb.functions.invoke('personen', { body: { action, ...body } });
  const code = error ? 'offline' : data?.error;
  if (code) throw Object.assign(new Error(ERR[code] || 'Das hat nicht geklappt.'), { code });
  return data;
}
export const list = () => S.kv.persons || null;
export async function refresh() {
  if (!sb || !acc.user) return;
  try { S.kv.persons = await call('list'); S.save('persons'); S.changed(); } catch { /* offline: letzter Stand gilt */ }
}
export const appUrl = () => location.href.split('#')[0].replace(/index\.html$/, '');
export const invite = (p) => `Hallo ${p.name}, hier ist unser Wochenplaner:\n${appUrl()}#/anmelden/${encodeURIComponent(p.email)}\n\nE-Mail: ${p.email}\nStartpasswort: ${p.password}\n\nAuf dem iPhone in Safari öffnen, dann Teilen und „Zum Home-Bildschirm“. Beim ersten Anmelden suchst du dir ein eigenes Passwort aus.`;
