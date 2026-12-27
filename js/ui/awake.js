// Time that counts only while somebody can look, and the light of the screen while there is something to look at without touching it.
const D = typeof document === 'undefined' ? null : document; let gone = 0, since = D && D.hidden ? performance.now() : 0;
if (D) D.addEventListener('visibilitychange', () => { const n = performance.now(); if (D.hidden) since ||= n; else if (since) { gone += n - since; since = 0; } });
/** Seconds the page has been in sight. Stands still behind a call, another app, a locked phone. The audio clock stands still with it (suspend), so what is heard and what is written stay together. */
export const seen = () => ((since || performance.now()) - gone) / 1000;
/** Like setTimeout, in seconds of seen(). Returns the function that calls it off. */
export function after(sec, fn) {
  const due = seen() + sec; let id = 0, on = true; const off = () => { on = false; clearTimeout(id); D && D.removeEventListener('visibilitychange', arm); };
  const arm = () => { clearTimeout(id); if (!on || (D && D.hidden)) return; const left = due - seen(); if (left > 0.004) id = setTimeout(arm, left * 1000); else { off(); fn(); } };
  D && D.addEventListener('visibilitychange', arm); id = setTimeout(arm, Math.max(0, sec) * 1000); return off;
}
let want = false, lock = null, asking = false;
async function ask() {
  if (!want || lock || asking || !D || D.hidden || !navigator.wakeLock) return; asking = true;
  try { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); if (!want) drop(); } catch { /* battery saver, or not allowed: the phone decides */ } asking = false;
}
function drop() { const l = lock; lock = null; if (l) l.release().catch(() => {}); }
/** Keep the screen lit (films, cards, the ending, a running match), or let it sleep (menus, pause). The phone takes the lock away whenever the page is hidden: asked for again on every return. */
export function stayAwake(on) { want = !!on; want ? ask() : drop(); }
if (D) D.addEventListener('visibilitychange', () => { if (!D.hidden) ask(); });
