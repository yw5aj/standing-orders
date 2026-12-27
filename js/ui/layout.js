// Where everything stands on the deck. One pure function: no DOM, no colours, nothing about when a thing is there (when.js) or how it looks (the skin: deck.js, css/deck.css).
// All in CSS pixels, origin top left. x y w h = what is drawn (40 at least where it can be pressed); tx ty tw th = what a finger may hit (44 at least).
// The art director's limits: wings at most .30 of the height, the middle at most .15; middles of the cells 28 px or more above the edge of the screen (Android's own gesture lives there).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SIDE = 26, MIN = 44, R = Math.round;
export const sizeOf = (W, H) => clamp(Math.min(W / 880, (H * 0.15 - 6) / 48), 1, 1.6);
/** o: {faction, lefty, foes (1 | 2)}. One row: the squads and "all" on the left, the orders in the middle, the yard on the right. In the raised corners the stores (left) and what is being built (right). */
export function layout(W, H, o = {}) {
  const k = sizeOf(W, H), F = o.faction || 'man', nB = 5, hc = R(H * 0.15), hs = R(H * 0.3), S = [], lip = x => H - (hc + (hs - hc) * Math.abs(2 * x / W - 1) ** 1.6);
  const add = (id, kind, x, y, w, h, more = {}) => { x = R(x); y = R(y); w = R(w); h = R(h); const look = kind === 'holo' || id === 'res' || id === 'ruler' || id === 'line', tw = look ? w : Math.max(MIN, w), th = look ? h : Math.max(MIN, h), q = { id, kind, x, y, w, h, tx: R(x - (tw - w) / 2), ty: R(clamp(y - (th - h) / 2, 0, H - th)), tw, th, ...more }; S.push(q); return q; };
  const step = W < 780 ? 45 : 46 * k, cw = step - 4 * k, ch = 40 * k, y = H - Math.max(28, 28 * k) - ch / 2;
  let x = SIDE; for (let i = 0; i < nB; i++) { add('b' + i, 'berth', x, y, cw, ch, i ? {} : { first: true }); x += step; } if (F !== 'fall') { add('all', 'key', x, y, cw, ch); x += step; } const wing = x;
  // the orders, and the yard with what is left of the width
  const n = F === 'man' ? 4 : F === 'slow' ? 5 : 0, room = W - SIDE - wing, ruler = F === 'fall' ? Math.min(430 * k, room - 4 * 52 - 24 * k) : 0, mid = n ? n * step : ruler, bw = clamp((room - mid - 14 * k) / 4 - 4 * k, 42, 78 * k), X = W - SIDE - 4 * (bw + 4 * k) + 4 * k;
  for (let i = 0; i < 4; i++) add('u' + i, 'key', X + i * (bw + 4 * k), y, bw, ch, { wide: bw >= 60 });
  if (F === 'fall') add('ruler', 'well', wing + (X - wing - ruler) / 2, y, ruler, ch); else { const a0 = X - 8 * k - mid; for (let i = 0; i < n; i++) add('a' + i, 'key', a0 + i * step, y, cw, ch, { act: true }); const free = a0 - wing - 6 * k; if (free > 70) add('holo', 'holo', wing + 2 * k, y, Math.min(free, 200 * k), ch); }
  // the corners: as wide as the bow leaves room for
  const rh = 22 * k, ry = y - 5 - rh; let rw = 80; while (rw < 210 * k && lip(SIDE + rw + 6) + 4 < ry) rw += 4; add('res', 'well', SIDE, ry, rw, rh); add('line', 'rack', W - SIDE - rw, ry, rw, rh);
  add('stand', 'key', W / 2 + 40 * k, H - hc - 50 * k, 84 * k, 42 * k, { act: true, loose: true }); // the one lever nobody hopes to pull stands above the edge
  // above
  const d = Math.max(88, 92 * k), dx = W - SIDE + 14 - d; add('mini', 'dial', dx, 6, d, d); const px = dx - 8 * k - cw; add('pause', 'key', px, 6, cw, ch); for (let i = 0; i < (o.foes || 1); i++) add('foe' + i, 'slit', px - 6 * k - 118 * k, 8 + i * Math.max(46, 34 * k), 118 * k, 30 * k);
  add('sum', 'well', SIDE, 6, 236 * k, 46 * k);
  if (o.lefty) for (const q of S) if (!/^(mini|pause|foe|sum)/.test(q.id)) { q.x = W - q.x - q.w; q.tx = W - q.tx - q.tw; }
  const at = Object.fromEntries(S.map(q => [q.id, q]));
  return { W, H, k, hs, hc, lip, slots: S, at, berths: nB, /* the picture free of the deck */ inset: { left: 0, top: 0, right: 0, bottom: hc }, free: { x0: 60 * k, x1: W - 60 * k, y0: 58 * k, y1: R(lip(W * 0.16)) - 8 }, foot: { x: W / 2, y: H - hc - 8, w: Math.min(W - 40, 520 * k) } };
}
