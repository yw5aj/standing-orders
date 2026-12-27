// Pure geometry used by input, overlay and tests. No DOM.
export const CELL = 256;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Signed largest distance of a polyline from its own chord, with where it happens. */
export function bulge(pts) {
  const a = pts[0], b = pts[pts.length - 1], len = dist(a, b);
  if (len < 1) return { d: 0, len, at: 0.5, nx: 0, ny: 0 };
  const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
  let best = 0, at = 0.5;
  for (const p of pts) {
    const c = ux * (p.y - a.y) - uy * (p.x - a.x);
    if (Math.abs(c) > Math.abs(best)) { best = c; at = (ux * (p.x - a.x) + uy * (p.y - a.y)) / len; }
  }
  return { d: best, len, at: Math.max(0.2, Math.min(0.8, at)), nx: -uy, ny: ux };
}

// A thumb pivoting at its base draws an arc by itself, so the bar for "meant to be curved" is high.
export const CURVE_RATIO = 0.22, CURVE_MIN = 34;
export function isCurved(pts) { const b = bulge(pts); return Math.abs(b.d) > CURVE_MIN && Math.abs(b.d) > CURVE_RATIO * b.len; }

/** Route from S to B that swings to the same screen side as the finger did. Points are screen px. */
export function flankRoute(finger, S, B) {
  const g = bulge(finger), L = dist(S, B);
  if (L < 1) return [B];
  const vx = g.nx * g.d, vy = g.ny * g.d;
  let nx = -(B.y - S.y) / L, ny = (B.x - S.x) / L;
  if (nx * vx + ny * vy < 0) { nx = -nx; ny = -ny; }
  const h = Math.min(0.75, Math.abs(g.d) / Math.max(g.len, 1)) * L;
  const out = [];
  for (const u of [0.25, 0.5, 0.75, 1]) {
    const k = Math.sin(Math.PI * u) * h;
    out.push({ x: S.x + (B.x - S.x) * u + nx * k, y: S.y + (B.y - S.y) * u + ny * k });
  }
  return out;
}

/** Ramer-Douglas-Peucker, then capped. */
export function simplify(pts, eps, max = 8) {
  const keep = new Set([0, pts.length - 1]);
  (function rec(i, j) {
    let m = 0, k = -1; const a = pts[i], b = pts[j], L = dist(a, b) || 1;
    for (let q = i + 1; q < j; q++) {
      const c = Math.abs((b.x - a.x) * (pts[q].y - a.y) - (b.y - a.y) * (pts[q].x - a.x)) / L;
      if (c > m) { m = c; k = q; }
    }
    if (m > eps && k > 0) { keep.add(k); rec(i, k); rec(k, j); }
  })(0, pts.length - 1);
  let out = [...keep].sort((a, b) => a - b).map(i => pts[i]);
  while (out.length > max) out = out.filter((_, i) => i === 0 || i === out.length - 1 || i % 2 === 0);
  return out;
}

export const inLinks = (p, links) => links.some(l => (p.x - l.x) ** 2 + (p.y - l.y) ** 2 <= l.r * l.r);
/** First point along a route where every own link circle has been left for good, or null. */
export function linkExit(route, links) {
  if (!links.length || inLinks(route[route.length - 1], links)) return null;
  for (let i = route.length - 1; i > 0; i--) {
    const a = route[i - 1], b = route[i], n = Math.max(1, Math.ceil(dist(a, b) / 128));
    for (let k = n; k >= 0; k--) {
      const p = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n };
      if (inLinks(p, links)) return { ...p, seg: i - 1 };
    }
  }
  return { ...route[0], seg: 0 };
}
export const mmss = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
