// Small pure helpers for the hand and the screen. No DOM here, so tests can run them in Node.
export const C = 256;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Room for the wheel's plate on a screen, and a place for it beside the small map m = {x, y, w, h}: there is no room for four directions up in the corner, so the finger slides over to it. */
export const besideMap = (m, W) => ({ x: m.x > W / 2 ? m.x - 126 : m.x + m.w + 126, y: Math.max(118, m.y + m.h / 2 + 62) });
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Where a plate of a given size goes that speaks of the thing at {x, y, r}: beside it, else above or below, never on it; of the places left the one that covers the fewest other plates. */
export function beside(at, size, st, others = []) {
  const { w, h } = size, r = at.r + 12, m = 8, fitX = x => clamp(x, m, st.w - w - m), fitY = y => clamp(y, m, st.h - h - m), cut = (a, b) => Math.max(0, Math.min(a.x + w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + h, b.y + b.h) - Math.max(a.y, b.y)), box = { x: at.x - at.r, y: at.y - at.r, w: 2 * at.r, h: 2 * at.r };
  const P = [[at.x + r, at.y - h / 2], [at.x - r - w, at.y - h / 2], [at.x - w / 2, at.y - r - h], [at.x - w / 2, at.y + r], [m, m + 46], [st.w - w - m, m + 46], [m, st.h - h - m], [st.w - w - m, st.h - h - m]].map(([x, y], i) => { const a = { x: fitX(x), y: fitY(y) }; return { ...a, s: cut(a, box) * 1000 + others.reduce((n, o) => n + cut(a, o), 0) + i * (i > 3 ? 400 : 1) }; });
  const b = P.sort((a, b) => a.s - b.s)[0]; return { x: b.x, y: b.y };
}
export const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Which petal of the wheel the thumb is on: 0 up, 1 right, 2 down, 3 left; null = still in the middle, -1 = pulled right out of the wheel. */
export function petal(dx, dy, inner = 34, outer = 124) { const d = Math.hypot(dx, dy); if (d < inner) return null; if (d > outer) return -1; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; }
/** Pull of the sling, px from the first touch: which way and how hard. Back inside `dead` = no throw. */
export function sling(dx, dy, dead = 24, full = 120) { const d = Math.hypot(dx, dy); if (d < dead) return null; const k = clamp((d - dead) / (full - dead), 0, 1); return { ux: -dx / d, uy: -dy / d, k }; }
/** The mark on the landing ruler a throw can still meet: arrivals in ticks from now, reachable window lo..hi. The one nearest to `want`, or null. */
export function meet(marks, lo, hi, want) { let b = null; for (const m of marks) if (m >= lo && m <= hi && (b === null || Math.abs(m - want) < Math.abs(b - want))) b = m; return b; }
/** The honest band: seconds until the door, as far as this eye can know. `any` once it could be any moment. Nothing here knows whether it has closed. */
export function band(sum) { if (!sum || sum.etaLo === undefined) return null; return { lo: Math.max(0, sum.etaLo) / 20, hi: Math.max(0, sum.etaHi) / 20, any: sum.etaLo <= 0 }; }
/** Seconds the door moves later when a mass is thrown out (the square-root law of the match). */
export function laterBy(sum, mass) { if (!sum || sum.etaLo <= 0) return null; const mid = (sum.etaLo + sum.etaHi) / 2; return Math.max(0, mid * (Math.sqrt(sum.mass / Math.max(1, sum.mass - mass)) - 1) / 20); }
/** Where the thumb was a moment before it left: a lifting finger always slips a little. */
export function settled(trail, end, ms = 60) { if (!trail.length) return null; for (let i = trail.length - 1; i >= 0; i--) if (end - trail[i].t >= ms) return trail[i]; return trail[0]; }
