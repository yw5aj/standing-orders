// Integer maths. Everything here gives the same bits on every machine.
export function isqrt(n) {
  if (n <= 0) return 0;
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}
export const d2 = (ax, ay, bx, by) => { const x = ax - bx, y = ay - by; return x * x + y * y; };
export const dist = (ax, ay, bx, by) => isqrt(d2(ax, ay, bx, by));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const idiv = (a, b) => Math.trunc(a / b) + 0;

// xorshift32; the state lives in game.rng so that it is hashed
export function rnd(game, n) {
  let s = game.rng | 0;
  s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
  game.rng = s | 0;
  return (s >>> 0) % n;
}
export function seedRng(seed) {
  const s = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ 0x5bd1e995;
  return s === 0 ? 1 : s | 0;
}

// 32 headings, x and y scaled to 1024. Literal table: no float trig anywhere.
const Q = [0, 200, 392, 569, 724, 851, 946, 1004, 1024];
export const DIR32 = [];
for (let i = 0; i < 32; i++) {
  const q = i >> 3, k = i & 7;
  const s = Q[k], c = Q[8 - k];
  DIR32.push(q === 0 ? [c, s] : q === 1 ? [-s, c] : q === 2 ? [-c, -s] : [s, -c]);
}
export function face32(dx, dy) { // nearest of the 32 headings
  let best = 0, bv = -Infinity;
  for (let i = 0; i < 32; i++) {
    const v = DIR32[i][0] * dx + DIR32[i][1] * dy;
    if (v > bv) { bv = v; best = i; }
  }
  return best;
}
// squared distance from a point to a segment
export function segDist2(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
  if (l2 === 0) return d2(px, py, ax, ay);
  const t = clamp(idiv(((px - ax) * vx + (py - ay) * vy) * 1024, l2), 0, 1024);
  return d2(px, py, ax + idiv(vx * t, 1024), ay + idiv(vy * t, 1024));
}

// FNV-1a over any plain structure. Keys starting with '_' and functions are skipped.
export function hashState(v) {
  let h = 0x811c9dc5 | 0;
  const num = (n) => {
    const lo = n | 0, hi = Math.floor(n / 4294967296) | 0;
    h = Math.imul(h ^ (lo & 0xffff), 0x01000193); h = Math.imul(h ^ (lo >>> 16), 0x01000193);
    if (hi) h = Math.imul(h ^ hi, 0x01000193);
  };
  const str = (s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); };
  const walk = (x) => {
    switch (typeof x) {
      case 'number': num(x); return;
      case 'boolean': num(x ? 7 : 3); return;
      case 'string': str(x); return;
      case 'object':
        if (x === null) { num(11); return; }
        if (ArrayBuffer.isView(x)) { for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x[i], 0x01000193); return; }
        if (Array.isArray(x)) { num(x.length); for (let i = 0; i < x.length; i++) walk(x[i]); return; }
        for (const k in x) if (k.charCodeAt(0) !== 95 && typeof x[k] !== 'function') { str(k); walk(x[k]); }
        return;
      default: num(13);
    }
  };
  walk(v);
  return h >>> 0;
}
