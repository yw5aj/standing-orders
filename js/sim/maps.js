// Maps: {id, w, h, terrain, wells, gates, centre, starts, relays, techSites, sym}
// terrain cells: 0 low, 1 high, 2 cliff, 3 deep. All points in units (256 = 1 cell).
// Optional, one entry per cell:
//   ford  Uint8Array  1 = dry at ebb, under fire at flood (slow, burns whoever is not a light craft)
//   flow  {x, y} Int8Array  current in units per tick; carries whoever stands or fights on it
//   bank  Uint8Array  side of the river; at flood no link circle reaches from one bank (1, 2, 3 = isle) to another (0 = open)
import { C } from './data.js';
import { isqrt } from './fx.js';

const LOW = 0, HIGH = 1, CLIFF = 2, DEEP = 3;
const U = (v) => Math.round(v * C);

function canvas(w, h, sym) {
  const t = new Uint8Array(w * h);
  const set = (x, y, v) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    t[y * w + x] = v;
    if (sym) t[(h - 1 - y) * w + (w - 1 - x)] = v;
  };
  const rect = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
  const oval = (cx, cy, rx, ry, v, rim = -1) => {        // doubled coordinates keep it integer
    const X = Math.round(cx * 2), Y = Math.round(cy * 2);
    const inside = (x, y, ax, ay) => { const dx = 2 * x + 1 - X, dy = 2 * y + 1 - Y; return dx * dx * ay * ay + dy * dy * ax * ax <= 4 * ax * ax * ay * ay; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (inside(x, y, rx, ry)) set(x, y, v);
      else if (rim >= 0 && inside(x, y, rx + 1, ry + 1)) set(x, y, rim);
    }
  };
  const frame = () => { rect(0, 0, w - 1, 0, CLIFF); rect(0, h - 1, w - 1, h - 1, CLIFF); rect(0, 0, 0, h - 1, CLIFF); rect(w - 1, 0, w - 1, h - 1, CLIFF); };
  return { t, set, rect, oval, frame };
}
const pt = (x, y, extra) => ({ x: U(x), y: U(y), ...extra });
const both = (w, h, list) => list.concat(list.map((p) => {
  const q = { ...p, x: U(w) - p.x, y: U(h) - p.y };
  if ('main' in p) q.main = 1 - p.main;
  return q;
}));

// ------------------------------------------------------------ skirmish: The Narrows, 96 x 54, turned 180 degrees
function narrows() {
  const w = 96, h = 54, k = canvas(w, h, true);
  // deep lane along the top edge (and, turned, along the bottom)
  k.rect(12, 1, 83, 3, DEEP);
  k.rect(14, 4, 81, 4, CLIFF);
  k.rect(24, 4, 28, 4, LOW); k.rect(57, 4, 62, 4, LOW);       // landings next to the raided wells
  // home ridge: three ways out
  k.rect(18, 14, 19, 20, CLIFF); k.rect(18, 33, 19, 39, CLIFF);
  // northern shelf (high well) with its ramp to the west and a second one to the south-east
  k.oval(28, 11, 6, 4, HIGH, CLIFF);
  k.rect(20, 9, 22, 13, HIGH); k.rect(31, 14, 34, 16, HIGH); k.rect(24, 5, 28, 7, HIGH);
  // middle ridge: the choke in front of the centre
  k.rect(34, 18, 35, 22, CLIFF); k.rect(34, 31, 35, 36, CLIFF);
  // centre hill, open to west and east, walls north and south
  k.oval(48, 27, 8, 5, HIGH);
  k.rect(43, 20, 52, 20, CLIFF); k.rect(43, 21, 44, 21, CLIFF);
  // gate surrounds
  k.rect(41, 9, 42, 12, CLIFF); k.rect(54, 13, 55, 16, CLIFF);
  // flank route behind a long wall in the south (and, turned, in the north)
  k.rect(21, 46, 31, 46, CLIFF); k.rect(23, 38, 24, 42, CLIFF);
  k.frame();
  const wells = both(w, h, [pt(8, 16, { main: 0 }), pt(16, 43.5), pt(28, 11), pt(37, 43)]);
  wells.push(pt(48, 27));
  return {
    w, h, terrain: k.t, wells, gates: [pt(48, 11), pt(48, 43)], centre: pt(48, 27),
    starts: [pt(8, 27), pt(88, 27)],
    relays: both(w, h, [pt(22, 27), pt(31, 27), pt(24, 44), pt(32, 14.5)]),
    techSites: [[pt(4, 23), pt(4, 31)], [pt(92, 31), pt(92, 23)]], sym: 'turn',
  };
}

// ------------------------------------------------------------ skirmish: Broken Shelf, 96 x 54, more open, two hills
function shelf() {
  const w = 96, h = 54, k = canvas(w, h, true);
  k.rect(16, 25, 40, 27, DEEP);                              // a canal that points at each base
  k.rect(16, 24, 38, 24, CLIFF); k.rect(16, 28, 36, 28, CLIFF);
  k.rect(25, 24, 28, 24, LOW); k.rect(25, 28, 28, 28, LOW);
  k.oval(30, 14, 8, 5, HIGH, CLIFF);
  k.rect(20, 12, 23, 16, HIGH); k.rect(36, 12, 40, 16, HIGH); k.rect(27, 17, 32, 20, HIGH);
  k.rect(14, 38, 15, 47, CLIFF);
  k.oval(26, 42, 4, 3, CLIFF);
  k.oval(48, 27, 6, 5, HIGH);
  k.rect(46, 20, 49, 21, CLIFF);
  k.rect(40, 5, 41, 9, CLIFF); k.rect(52, 14, 53, 16, CLIFF);
  k.frame();
  const wells = both(w, h, [pt(9, 18, { main: 0 }), pt(9, 42), pt(30, 14), pt(33, 41)]);
  wells.push(pt(48, 27));
  return {
    w, h, terrain: k.t, wells, gates: [pt(48, 8), pt(48, 46)], centre: pt(48, 27),
    starts: [pt(8, 29), pt(88, 25)],
    relays: both(w, h, [pt(20, 20), pt(20, 34), pt(33, 34), pt(42, 18)]),
    techSites: [[pt(4, 25), pt(4, 34)], [pt(92, 29), pt(92, 20)]], sym: 'turn',
  };
}

// ------------------------------------------------------------ mission 1 "Taking the Tide": a basin between two shelves
function basin() {
  const w = 64, h = 40, k = canvas(w, h, false);
  k.rect(1, 1, 62, 12, HIGH); k.rect(1, 28, 62, 38, HIGH);   // shelves
  k.rect(13, 12, 50, 12, CLIFF); k.rect(13, 28, 50, 28, CLIFF);
  k.rect(24, 12, 28, 12, LOW); k.rect(35, 28, 39, 28, LOW);  // ramps into the basin
  k.rect(44, 18, 45, 22, CLIFF);
  k.oval(32, 20, 3, 2, DEEP);
  k.frame();
  return {
    w, h, terrain: k.t,
    wells: [pt(9, 13.5, { main: 0 }), pt(55, 26.5, { main: 1 }), pt(22, 20), pt(38, 24), pt(26, 8), pt(38, 32)],
    gates: [pt(32, 6), pt(32, 34)], centre: pt(32, 16),
    starts: [pt(7, 20), pt(57, 20)], relays: [pt(18, 20), pt(28, 16), pt(46, 14)],
    techSites: [[pt(4, 16), pt(4, 24)], [pt(60, 16), pt(60, 24)]], sym: 'none',
  };
}

// ------------------------------------------------------------ mission 3 "Third Crevice": wells down a dead-end crevice
function crevice() {
  const w = 80, h = 48, k = canvas(w, h, false);
  // the crevice: a low trench from the west base to the east, walled, with a deep channel along its floor
  k.rect(16, 14, 60, 15, CLIFF); k.rect(16, 32, 60, 33, CLIFF);
  k.rect(18, 23, 66, 25, DEEP);
  k.rect(27, 14, 30, 15, LOW); k.rect(47, 32, 50, 33, LOW);  // side doors the attackers use
  k.rect(27, 23, 30, 25, LOW); k.rect(47, 23, 50, 25, LOW);  // fords
  k.rect(16, 2, 62, 11, HIGH); k.rect(16, 36, 62, 45, HIGH);
  k.rect(34, 12, 44, 12, CLIFF); k.rect(34, 35, 42, 35, CLIFF);
  k.frame();
  return {
    w, h, terrain: k.t,
    wells: [pt(9, 15, { main: 0 }), pt(70, 33, { main: 1 }), pt(22, 19), pt(34, 28.5), pt(40, 19), pt(56, 28.5), pt(56, 19), pt(38, 7), pt(38, 41)],
    gates: [pt(24, 6), pt(24, 41)], centre: pt(38.5, 21),
    starts: [pt(7, 24), pt(73, 24)], relays: [pt(18, 21), pt(29, 21), pt(45, 28), pt(51, 21)],
    techSites: [[pt(4, 20), pt(4, 28)], [pt(76, 20), pt(76, 28)]], sym: 'none',
  };
}

// ------------------------------------------------------------ mission 5 "Looks Like Eight": wide front, ridges that hide you
function ridges() {
  const w = 96, h = 54, k = canvas(w, h, false);
  k.rect(30, 6, 31, 18, CLIFF); k.rect(30, 24, 31, 32, CLIFF); k.rect(30, 38, 31, 48, CLIFF);
  k.rect(60, 1, 61, 12, CLIFF); k.rect(60, 19, 61, 26, CLIFF); k.rect(60, 33, 61, 44, CLIFF);
  k.oval(45, 14, 7, 5, HIGH); k.oval(45, 40, 7, 5, HIGH);
  k.rect(41, 26, 50, 28, CLIFF);
  k.rect(64, 50, 88, 52, DEEP); k.rect(66, 49, 84, 49, CLIFF);
  k.frame();
  return {
    w, h, terrain: k.t,
    wells: [pt(8, 17, { main: 0 }), pt(88, 37, { main: 1 }), pt(20, 9), pt(20, 45), pt(45, 14), pt(45, 40), pt(74, 9), pt(74, 44), pt(36, 27)],
    gates: [pt(45, 5), pt(45, 49)], centre: pt(54, 27),
    starts: [pt(8, 27), pt(88, 27)], relays: [pt(22, 21), pt(22, 35), pt(34, 21), pt(56, 21)],
    techSites: [[pt(4, 23), pt(4, 31)], [pt(92, 23), pt(92, 31)]], sym: 'none',
  };
}

// ============================================================ the three battlefields over the river of fire
const W = 96, H = 54;
const flowOf = (fn) => { // fn(X, Y, x, y) -> [vx, vy]; X, Y = doubled distance from the middle, odd under a half turn
  const f = { x: new Int8Array(W * H), y: new Int8Array(W * H) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = fn(2 * x + 1 - W, 2 * y + 1 - H, x, y); if (v) { f.x[y * W + x] = v[0]; f.y[y * W + x] = v[1]; } }
  return f;
};
const neutral = (list) => { const w = both(W, H, list); w.push(pt(48, 27)); return w; };

// 火尖 The Crest: the river runs between the bases and cuts the field in two; everything falls away from the line in the middle.
function crest() {
  const k = canvas(W, H, true);
  k.rect(38, 1, 57, 52, HIGH);                                // the crest itself, a broad back
  k.rect(17, 25, 47, 28, DEEP);                               // the river, one arm down each side
  k.rect(29, 25, 32, 28, LOW);                                // a wreck across it: the only ground way between the banks at home
  k.oval(48, 27, 5, 5, HIGH);                                 // the dam's stump, the only one in the middle
  k.rect(46, 12, 49, 15, CLIFF); k.rect(47, 1, 48, 3, CLIFF); // dam towers: three passes on each bank
  k.oval(24, 14, 3, 2, CLIFF); k.oval(35, 9, 1.5, 3, CLIFF); k.oval(22, 40, 2, 3, CLIFF); k.oval(35, 43, 3, 1.5, CLIFF);
  k.rect(17, 20, 18, 23, CLIFF); k.rect(17, 30, 18, 33, CLIFF);
  k.frame();
  return {
    w: W, h: H, terrain: k.t, sym: 'turn',
    wells: neutral([pt(8, 16, { main: 0 }), pt(17, 46), pt(29, 9), pt(41.5, 35)]),
    gates: [pt(48, 8), pt(48, 46)], centre: pt(48, 27), starts: [pt(8, 27), pt(88, 27)],
    relays: both(W, H, [pt(23, 21), pt(33, 21), pt(25, 34), pt(37, 32)]),
    techSites: [[pt(4, 23), pt(4, 31)], [pt(92, 31), pt(92, 23)]],
    flow: flowOf((X, Y, x, y) => { const a = Math.abs(X), s = X < 0 ? -1 : 1, t = k.t[y * W + x]; return t === DEEP ? [s * 20, 0] : t === HIGH && a > 1 ? [s * (a < 12 ? 12 : 8), 0] : null; }),
  };
}

// 渡口 The Ford: a river between the players. At ebb three fords; at flood a wall of fire that also swallows the signals.
const BEND = [0, 1, 2, 3, 4, 4, 5, 5, 6, 6, 6, 6, 6, 6, 6, 5, 5, 4, 4, 3, 2, 2, 1, 1, 0, 0, 0];
const midX = (y) => (y < 27 ? 96 + 2 * BEND[y] : 96 - 2 * BEND[53 - y]); // doubled
function ford() {
  const k = canvas(W, H, true), wet = new Uint8Array(W * H), bank = new Uint8Array(W * H);
  k.oval(32, 27, 5, 4, HIGH);                                 // bluffs that look down on the middle ford
  k.oval(38, 11, 3, 3, HIGH);
  k.rect(20, 12, 21, 19, CLIFF); k.rect(20, 34, 21, 40, CLIFF); k.oval(30, 17, 3, 1.5, CLIFF); k.oval(29, 38, 2, 2.5, CLIFF);
  k.rect(36, 19, 37, 22, CLIFF); k.rect(35, 33, 36, 35, CLIFF);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = 2 * x + 1 - midX(y), a = Math.abs(d), i = y * W + x, cross = (y >= 8 && y <= 12) || (y >= 41 && y <= 45) || (y >= 24 && y <= 29);
    bank[i] = a <= (y >= 21 && y <= 32 ? 17 : 13) ? 0 : d < 0 ? 1 : 2;
    if (a > (y >= 21 && y <= 32 ? 17 : 13)) continue;
    k.t[i] = a <= 5 && !cross ? DEEP : LOW; wet[i] = k.t[i] === LOW ? 1 : 0;
  }
  const X = (x) => 2 * x + 1 - W, Y = (y) => 2 * y + 1 - H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (X(x) * X(x) * 9 + Y(y) * Y(y) * 16 <= 576) { const i = y * W + x; k.t[i] = HIGH; wet[i] = 0; bank[i] = 3; }
  k.frame();
  return {
    w: W, h: H, terrain: k.t, ford: wet, bank, sym: 'turn',
    wells: neutral([pt(8, 16, { main: 0 }), pt(17, 45), pt(30, 8), pt(31.5, 27)]),
    gates: [pt(44, 10), pt(52, 44)], centre: pt(48, 27), starts: [pt(8, 27), pt(88, 27)],
    relays: both(W, H, [pt(20, 26), pt(30, 21), pt(24, 43), pt(34, 40)]),
    techSites: [[pt(4, 23), pt(4, 31)], [pt(92, 31), pt(92, 23)]],
  };
}

// 火盘 The Disc: rings around the dwarf, all turning one way, the inner ones faster. The innermost carries only light craft.
function disc() {
  const k = canvas(W, H, true), R = (X, Y) => isqrt(4 * X * X + 9 * Y * Y); // 4 x the radius in cells, heights stretched by 1.5
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = 2 * x + 1 - W, Y = 2 * y + 1 - H, r = R(X, Y), ax = Math.abs(X), ay = Math.abs(Y), i = y * W + x;
    if (r < 24) k.t[i] = HIGH;
    else if (r < 46) k.t[i] = ax <= 5 ? LOW : DEEP;             // two spokes lead in, from the north and the south
    else if (r >= 80 && r < 88 && !(ay <= 7 || ax <= 9 || Math.abs(ax - 31) <= 5)) k.t[i] = CLIFF; // a broken wall of wrecks with eight gaps
  }
  k.oval(33.5, 30.5, 2.5, 2.5, HIGH); k.oval(12, 46, 4, 3, HIGH); k.oval(17, 11, 2, 2, CLIFF); k.oval(16, 35, 1.5, 2, CLIFF);
  k.frame();
  return {
    w: W, h: H, terrain: k.t, sym: 'turn',
    wells: neutral([pt(8, 16, { main: 0 }), pt(20.5, 41.5), pt(26, 8), pt(33.5, 30.5)]),
    gates: [pt(48, 9), pt(48, 45)], centre: pt(48, 27), starts: [pt(8, 27), pt(88, 27)],
    relays: both(W, H, [pt(18, 25), pt(28, 26), pt(26, 36), pt(27, 17)]),
    techSites: [[pt(4, 23), pt(4, 31)], [pt(92, 31), pt(92, 23)]],
    flow: flowOf((X, Y, x, y) => {
      const r = R(X, Y), t = k.t[y * W + x], v = t === CLIFF || r < 24 || r >= 126 ? 0 : r < 46 ? 30 : r < 80 ? 15 : 6;
      if (!v) return null;
      const tx = -9 * Y, ty = 4 * X, l = isqrt(tx * tx + ty * ty) || 1; // clockwise on the screen
      return [Math.trunc(tx * v / l), Math.trunc(ty * v / l)];
    }),
  };
}

const BUILD = { crest, ford, disc, narrows, shelf, basin, crevice, ridges };
export const MAPS = Object.keys(BUILD);
export const SKIRMISH_MAPS = ['crest', 'ford', 'disc'];     // the others stay for tests
const cache = {};
export function getMap(id) {
  if (typeof id === 'object' && id) return finish(id);
  if (!BUILD[id]) throw new Error('unknown map ' + id);
  return cache[id] || (cache[id] = finish({ id, ...BUILD[id]() }));
}
function finish(m) {
  if (m._done) return m;
  const hi = (p) => m.terrain[(p.y >> 8) * m.w + (p.x >> 8)] === HIGH;
  // clear a pad under every point of interest, on its own height
  const pad = (p, r) => {
    const v = hi(p) ? HIGH : LOW, cx = p.x >> 8, cy = p.y >> 8;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x < 1 || y < 1 || x >= m.w - 1 || y >= m.h - 1) continue;
      const t = m.terrain[y * m.w + x];
      if (t === CLIFF || t === DEEP) m.terrain[y * m.w + x] = v;
      if (m.ford) m.ford[y * m.w + x] = 0;
    }
  };
  const calm = (p) => { if (m.flow) for (let y = (p.y >> 8) - 2; y <= (p.y >> 8) + 2; y++) for (let x = (p.x >> 8) - 2; x <= (p.x >> 8) + 2; x++) if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.flow.x[y * m.w + x] = m.flow.y[y * m.w + x] = 0; };
  m.gates = m.gates || []; m.relays = m.relays || []; m.techSites = m.techSites || [[], []];
  for (const p of m.wells) { pad(p, 1); p.high = hi(p); }
  for (const p of m.gates) pad(p, 1);
  if (m.centre) pad(m.centre, 1);
  for (const p of m.starts) pad(p, 2);
  for (const l of m.techSites) for (const p of l) pad(p, 1);
  for (const p of [...m.wells, ...m.gates, ...m.starts, ...m.relays, ...m.techSites.flat(), ...(m.centre ? [m.centre] : [])]) calm(p); // still water at every place that matters
  if (m.sym === 'turn') for (let i = 0, j = m.terrain.length - 1; i < j; i++, j--) { // the clearings may sit one cell off: make both halves equal again
    m.terrain[i] = m.terrain[j] = Math.min(m.terrain[i], m.terrain[j]);
    if (m.ford && !(m.ford[i] && m.ford[j])) m.ford[i] = m.ford[j] = 0;
    if (m.flow && !((m.flow.x[i] || m.flow.y[i]) && (m.flow.x[j] || m.flow.y[j]))) m.flow.x[i] = m.flow.y[i] = m.flow.x[j] = m.flow.y[j] = 0;
  }
  Object.defineProperty(m, '_done', { value: true });
  return m;
}
