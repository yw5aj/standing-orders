// A thumb's tap must always count. Chrome sometimes delivers finger down and finger up but no click (about 1 in 20 on a busy machine),
// so on touch screens a button fires on finger up, and the browser's own late click at that spot is swallowed.
const SLOP = 16;
export function reliableTaps(root, held = () => false) {
  const live = new Map(); let eat = null; const pick = e => e.target.closest && e.target.closest('button:not([data-g]),.cards');
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !root.contains(e.target)) return; const b = pick(e); if (b) live.set(e.pointerId, { b, x: e.clientX, y: e.clientY }); }, true);
  addEventListener('pointermove', e => { const q = live.get(e.pointerId); if (q && Math.hypot(e.clientX - q.x, e.clientY - q.y) > SLOP) live.delete(e.pointerId); }, true);
  addEventListener('pointercancel', e => live.delete(e.pointerId), true);
  addEventListener('pointerup', e => {
    const q = live.get(e.pointerId); live.delete(e.pointerId); if (held(e.pointerId)) return; if (!q || !q.b.isConnected) return; const at = document.elementFromPoint(e.clientX, e.clientY); if (!at || !q.b.contains(at)) return;
    eat = { x: e.clientX, y: e.clientY, t: performance.now() }; q.b === at || q.b.matches('button') ? q.b.click() : at.click();
  });
  addEventListener('click', e => { if (!e.isTrusted || !eat || performance.now() - eat.t > 700 || Math.hypot(e.clientX - eat.x, e.clientY - eat.y) > 30) return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
}
