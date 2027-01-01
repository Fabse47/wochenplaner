// Kleine Helfer: sicheres HTML, Datum, Bilder
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const raw = (s) => new Safe(s);
const part = (v) => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : v === false || v == null || v === true ? '' : esc(v);
/** Template-Tag: alles Eingesetzte wird escaped, außer es kommt selbst aus html`` */
export const html = (s, ...v) => new Safe(s.reduce((a, x, i) => a + x + (i >= v.length ? '' : typeof v[i] === 'boolean' && /(aria-[a-z]+)="$/.test(x) ? String(v[i]) : part(v[i])), ''));

const p2 = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const isoTime = (d) => `${iso(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const day = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const today = () => iso(new Date());
export const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
export const monday = (s) => add(s, -((day(s).getDay() + 6) % 7));
export const weekDays = (mon) => Array.from({ length: 7 }, (_, i) => add(mon, i));
export const diff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
export const kw = (s) => { const d = day(add(monday(s), 3)); return 1 + Math.round((d - day(monday(`${d.getFullYear()}-01-04`)) ) / 6048e5 - 3 / 7); };
export const addMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1, 12); return iso(d).slice(0, 7); };
export const fmt = (s, o) => new Intl.DateTimeFormat('de-DE', o).format(day(s));
export const dShort = (s) => fmt(s, { weekday: 'short', day: 'numeric', month: 'numeric' });
export const dLong = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
export const wd = (s) => fmt(s, { weekday: 'short' }).replace('.', '');
export const relDay = (s) => { const n = diff(today(), s); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : dShort(s); };
export const monthName = (ym) => fmt(ym + '-01', { month: 'long', year: 'numeric' });
export const eur = (c) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0 }).format(c / 100);
export const cents = (s) => { let t = String(s ?? '').replace(/[^\d.,]/g, ''); if (/[.,]\d{1,2}$/.test(t)) t = t.replace(/[.,](?=.*[.,])/g, '').replace(',', '.'); else t = t.replace(/[.,]/g, ''); return Math.round(parseFloat(t) * 100) || 0; };
export const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
export const okUrl = (u) => { try { const x = new URL(/^[a-z]+:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
export const okImg = (u) => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : null;
