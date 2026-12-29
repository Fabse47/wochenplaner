// Versteht Notizen wie "Di 18 Uhr Zahnarzt" oder "12.2. 14:30-16 Uhr Kaffee mit Oma"
import { add, monday, day } from './util.js';
const WD = { mo: 0, di: 1, mi: 2, do: 3, fr: 4, sa: 5, so: 6 };
const L = '(?<![\\p{L}\\d])', R = '(?![\\p{L}\\d])';
export function parseWhen(text, week, now) {
  let t = ` ${text} `, date = null, start = null, end = null;
  const take = (re, fn) => { const m = t.match(re); if (m && fn(m) !== false) { t = t.replace(m[0], ' '); return true; } };
  const p2 = (n) => String(n).padStart(2, '0');
  take(new RegExp(`${L}(?:am\\s+)?(\\d{1,2})\\.\\s?(\\d{1,2})\\.(\\d{4}|\\d{2})?(?!\\d)`, 'u'), (m) => {
    const d = +m[1], mo = +m[2]; let y = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : +now.slice(0, 4);
    if (mo < 1 || mo > 12 || d < 1 || d > new Date(y, mo, 0).getDate()) return false;
    date = `${y}-${p2(mo)}-${p2(d)}`;
    if (!m[3] && date < now) date = `${y + 1}-${p2(mo)}-${p2(d)}`;
  });
  if (!date) take(new RegExp(`${L}(heute|übermorgen|morgen(?!s))${R}`, 'iu'), (m) => { date = add(now, { heute: 0, morgen: 1, übermorgen: 2 }[m[1].toLowerCase()]); });
  if (!date) take(new RegExp(`${L}(?:am\\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so)${R}\\.?`, 'iu'), (m) => {
    // "so" und "do" klein geschrieben sind meist keine Wochentage
    if (/^(so|do|mi|di)$/.test(m[1])) return false;
    const mon = week > now ? week : monday(now);
    date = add(mon, WD[m[1].slice(0, 2).toLowerCase()]);
    if (date < now) date = add(date, 7);
  });
  const ok = (h, m) => +h < 24 && +(m || 0) < 60;
  const hm = (h, m) => `${p2(+h)}:${p2(+(m || 0))}`;
  take(new RegExp(`${L}(?:von\\s+|um\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s?(?:uhr)?\\s?(?:-|–|bis)\\s?(\\d{1,2})(?:[:.](\\d{2}))?\\s?(uhr|h)?${R}`, 'iu'), (m) => {
    if (!(m[2] || m[4] || m[5]) || !ok(m[1], m[2]) || !ok(m[3], m[4])) return false;
    start = hm(m[1], m[2]); end = hm(m[3], m[4]);
  }) || take(new RegExp(`${L}(?:um\\s+|ab\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s?(?:uhr|h)${R}|${L}(?:um\\s+)?(\\d{1,2}):(\\d{2})${R}|${L}um\\s+(\\d{1,2})${R}`, 'iu'), (m) => {
    const h = m[1] ?? m[3] ?? m[5], mi = m[2] ?? m[4];
    if (!ok(h, mi)) return false;
    start = hm(h, mi);
  });
  const title = t.replace(/\s+/g, ' ').replace(/^[\s,:-]+|[\s,:-]+$/g, '');
  if (start && (!end || end <= start)) { const h = +start.slice(0, 2) + 1; end = h > 23 ? '23:59' : p2(h) + start.slice(2); }
  return { date, start, end, title: title || text.trim(), found: !!(date || start) };
}
