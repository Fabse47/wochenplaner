// Gleicht den Bildschirm an neues HTML an, ohne vorhandene Elemente neu zu bauen.
// So bleiben Fokus, Tastatur, Eingaben, Scrollposition und laufende Animationen erhalten.
const key = (n) => n.nodeType === 1 ? n.id || n.dataset.key || null : null;
export function morph(a, b) {
  const keyed = new Map(); for (const n of a.children) { const k = key(n); if (k) keyed.set(k, n); }
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = key(n);
    let m = k ? keyed.get(k) : cur && !key(cur) && cur.nodeType === n.nodeType ? cur : null;
    if (m && m.nodeName !== n.nodeName) m = null;
    if (!m) { a.insertBefore(n, cur); continue; }
    if (m === cur) cur = cur.nextSibling; else a.insertBefore(m, cur);
    patch(m, n);
  }
  while (cur) { const x = cur.nextSibling; cur.remove(); cur = x; }
}
function patch(m, n) {
  if (m.nodeType !== 1) { if (m.nodeValue !== n.nodeValue) m.nodeValue = n.nodeValue; return; }
  if (m.hasAttribute('data-keep')) return;
  const input = m.nodeName === 'INPUT', text = m.nodeName === 'TEXTAREA', busy = m === document.activeElement;
  if (input && !busy && m.type !== 'file' && m.getAttribute('value') !== n.getAttribute('value')) m.value = n.getAttribute('value') ?? '';
  if (text) { if (!busy && m.defaultValue !== n.defaultValue) m.value = n.defaultValue; m.defaultValue = n.defaultValue; }
  for (const { name } of [...m.attributes]) if (!n.hasAttribute(name)) m.removeAttribute(name);
  for (const { name, value } of n.attributes) if (m.getAttribute(name) !== value) m.setAttribute(name, value);
  if (input && /radio|checkbox/.test(m.type)) m.checked = n.hasAttribute('checked');
  if (!text) morph(m, n);
}
