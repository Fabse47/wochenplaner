// Führt Änderungen zusammen, wenn beide denselben Eintrag bearbeitet haben, bevor abgeglichen wurde.
// base = letzter gemeinsamer Stand, mine = hier geändert, theirs = auf dem Server
const same = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const steps = (x) => Array.isArray(x) && x.every((s) => s && typeof s === 'object' && 't' in s);
export function merge(base = {}, mine = {}, theirs = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    let v;
    if (same(mine[k], base[k])) v = theirs[k];
    else if (same(theirs[k], base[k])) v = mine[k];
    else if (k === 'saved') v = (theirs[k] || 0) + (mine[k] || 0) - (base[k] || 0); // beide haben eingezahlt
    else if (steps(mine[k]) && steps(theirs[k])) v = mergeSteps(base[k] || [], mine[k], theirs[k]);
    else v = mine[k];
    if (v !== undefined) out[k] = v;
  }
  if (steps(out.steps) && out.steps.length && 'done' in out) out.done = out.steps.every((s) => s.done);
  return out;
}
function mergeSteps(b, m, t) {
  const at = (l, x) => l.find((s) => s.t === x.t), out = [];
  for (const s of t) { const mine = at(m, s), old = at(b, s); if (mine) out.push({ ...s, done: old && mine.done !== old.done ? mine.done : s.done || (!old && mine.done) }); else if (!old) out.push(s); }
  for (const s of m) if (!at(t, s) && !at(b, s)) out.push(s);
  return out;
}
