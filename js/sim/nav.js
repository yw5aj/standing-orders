// Navigation: one flow field per destination cell and cost table, shared by everyone who goes there.
// Fields are pure functions of (map, table, cell), so the cache never touches determinism.
import { C } from './data.js';

export const NAV = { ground: 0, wade: 1, tideborn: 2, hover: 3, hoverDry: 4, flood: 5 };
export const flies = (kind) => kind === 3 || kind === 4;
// step cost per terrain [low, high, deep]; 0 = closed. 'wade' is the flood map of Ebb's enemies,
// 'tideborn' the flood map of Ebb, 'hoverDry' light craft while the deep lanes are drained, 'flood' = 'ground' at
// flood with no Ebb about. Fourth column: a ford while it is that tide (75 = through the fire, only if there is no other way).
const COST = [[20, 20, 0, 20], [29, 20, 0, 75], [18, 21, 0, 75], [18, 20, 16, 16], [20, 20, 48, 20], [20, 20, 0, 75]];
const PACE = 31;                                          // units per tick of an average squad, for the price of a current
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
const FAR = 65535;

export function makeNav(map) {
  if (map._nav) return map._nav;
  const { w, h, terrain } = map, n = w * h;
  const cost = COST.map((row) => {
    const c = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const t = terrain[i]; c[i] = t === 2 ? 0 : row[map.ford && map.ford[i] ? 3 : t === 3 ? 2 : t]; }
    const out = c.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { // keep off the walls
      const i = y * w + x;
      if (c[i] && (!c[i - 1] || !c[i + 1] || !c[i - w] || !c[i + w])) out[i] = c[i] + 5;
    }
    return out;
  });
  const cover = new Uint8Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (terrain[i] < 2 && (terrain[i - 1] === 2 || terrain[i + 1] === 2 || terrain[i - w] === 2 || terrain[i + w] === 2)) cover[i] = 1;
  }
  // with a current every cell has eight prices: cheaper downstream, dearer upstream
  const drift = !map.flow ? null : cost.map((c) => {
    const o = new Uint8Array(n * 8);
    for (let i = 0; i < n; i++) if (c[i]) for (let k = 0; k < 8; k++) { // k as in the search below, which runs backwards
      let along = -(map.flow.x[i] * DX[k] + map.flow.y[i] * DY[k]); if (k > 3) along = Math.trunc(along * 5 / 7);
      const s = Math.trunc(c[i] * PACE / (PACE + Math.max(-15, Math.min(45, along)))), z = k > 3 ? Math.trunc(s * 7 / 5) : s;
      o[i * 8 + k] = Math.max(4, Math.min(120, z));
    }
    return o;
  });
  // connected areas, for ground and for hover
  const area = [0, 3].map((k) => {
    const a = new Int16Array(n), st = []; let id = 0;
    for (let s = 0; s < n; s++) {
      if (!cost[k][s] || a[s]) continue;
      a[s] = ++id; st.push(s);
      while (st.length) {
        const c = st.pop();
        for (const d of [1, -1, w, -w]) { const q = c + d; if (q >= 0 && q < n && cost[k][q] && !a[q]) { a[q] = id; st.push(q); } }
      }
    }
    return a;
  });
  const nav = { w, h, n, cost, drift, cover, area, cache: new Map(), free: [], prof: null, buckets: Array.from({ length: 128 }, () => []), built: 0 };
  Object.defineProperty(map, '_nav', { value: nav });
  return nav;
}

const LIMIT = 72;
// Callers must not keep a field between steps: buffers are recycled.
export function field(nav, kind, cell) {
  const key = kind * 8192 + cell;
  let f = nav.cache.get(key);
  if (f) return f;
  if (nav.cache.size >= LIMIT) { // forget the oldest third
    let k = LIMIT / 3;
    for (const [q, old] of nav.cache) { nav.free.push(old); nav.cache.delete(q); if (--k <= 0) break; }
  }
  const P = nav.prof; if (P) P.start('path');
  f = nav.free.pop() || new Uint16Array(nav.n);
  f.fill(FAR); nav.built++;
  const { w, cost: all, buckets } = nav, cost = all[kind], dir = nav.drift && nav.drift[kind];
  let live = 1; f[cell] = 0; buckets[0].push(cell);
  for (let d = 0; live > 0; d++) {
    const b = buckets[d & 127];
    for (let i = 0; i < b.length; i++) {
      const c = b[i]; live--;
      if (f[c] !== d) continue;
      for (let k = 0; k < 8; k++) {
        const q = c + DX[k] + DY[k] * w, s = cost[q];
        if (!s) continue;                                 // the frame of cliffs keeps q on the map
        if (k > 3 && (!cost[c + DX[k]] || !cost[c + DY[k] * w])) continue;
        const nd = d + (dir ? dir[q * 8 + k] : k > 3 ? (s * 7 / 5) | 0 : s);
        if (nd < f[q]) { f[q] = nd; buckets[nd & 127].push(q); live++; }
      }
    }
    b.length = 0;
  }
  nav.cache.set(key, f);
  if (P) P.stop('path');
  return f;
}

export const walk = (nav, kind, x, y) => {
  const cx = x >> 8, cy = y >> 8;
  return cx >= 0 && cy >= 0 && cx < nav.w && cy < nav.h && nav.cost[kind][cy * nav.w + cx] > 0;
};
// can a body go straight from a to b? Two parallel rays, sampled every third of a cell.
export function clear(nav, kind, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, m = Math.max(Math.abs(dx), Math.abs(dy));
  const n = Math.ceil(m / 85) || 1, cost = nav.cost[kind], w = nav.w;
  const ox = m ? ((-dy * 56) / m) | 0 : 0, oy = m ? ((dx * 56) / m) | 0 : 0;
  for (let i = 1; i <= n; i++) {
    const x = ax + ((dx * i / n) | 0), y = ay + ((dy * i / n) | 0);
    if (!cost[((y + oy) >> 8) * w + ((x + ox) >> 8)] || !cost[((y - oy) >> 8) * w + ((x - ox) >> 8)]) return false;
  }
  return true;
}
// where to steer from (x,y) to follow the field: the farthest of the next cells in plain sight
const out = { x: 0, y: 0, d: 0 };
export function steer(nav, kind, f, x, y) {
  const w = nav.w, cost = nav.cost[kind];
  let c = (y >> 8) * w + (x >> 8), d = f[c];
  out.d = d; out.x = x; out.y = y;
  if (d === FAR) { // pushed into a pocket: head for any open neighbour
    for (let k = 0; k < 8; k++) { const q = c + DX[k] + DY[k] * w; if (cost[q] && f[q] < d) { d = f[q]; out.x = ((q % w) << 8) + 128; out.y = (((q / w) | 0) << 8) + 128; } }
    return out;
  }
  for (let step = 0; step < 6 && d > 0; step++) {
    let bq = -1, bd = d;
    for (let k = 0; k < 8; k++) {
      const q = c + DX[k] + DY[k] * w;
      if (!cost[q] || f[q] >= bd) continue;
      if (k > 3 && (!cost[c + DX[k]] || !cost[c + DY[k] * w])) continue;
      bd = f[q]; bq = q;
    }
    if (bq < 0) break;
    const tx = ((bq % w) << 8) + 128, ty = (((bq / w) | 0) << 8) + 128;
    if (step > 0 && !clear(nav, kind, x, y, tx, ty)) break;
    out.x = tx; out.y = ty; c = bq; d = bd;
  }
  return out;
}
// nearest open cell to a point that can be reached from (fx,fy); returns a point
export function snap(nav, kind, x, y, fx, fy) {
  const { w, h } = nav, a = nav.area[flies(kind) ? 1 : 0], cost = nav.cost[kind];
  const cx = Math.min(w - 2, Math.max(1, x >> 8)), cy = Math.min(h - 2, Math.max(1, y >> 8));
  const from = fx === undefined ? 0 : a[(fy >> 8) * w + (fx >> 8)];
  const ok = (i) => cost[i] > 0 && (from === 0 || a[i] === from);
  if (ok(cy * w + cx)) return { x: Math.min((w - 1) * C - 1, Math.max(C, x)), y: Math.min((h - 1) * C - 1, Math.max(C, y)) };
  for (let r = 1; r < Math.max(w, h); r++) {
    let best = -1, bd = 1e12;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += (Math.abs(j) === r ? 1 : 2 * r)) {
      const qx = cx + i, qy = cy + j;
      if (qx < 1 || qy < 1 || qx >= w - 1 || qy >= h - 1) continue;
      const q = qy * w + qx;
      if (!ok(q)) continue;
      const ex = qx * C + 128 - x, ey = qy * C + 128 - y, e = ex * ex + ey * ey;
      if (e < bd) { bd = e; best = q; }
    }
    if (best >= 0) return { x: (best % w) * C + 128, y: ((best / w) | 0) * C + 128 };
  }
  return { x: fx, y: fy };
}
