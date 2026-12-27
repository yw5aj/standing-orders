// Where everything stands on the deck. One pure function: no DOM, no colours, nothing about when a thing is there (when.js) or how it looks (the skin: deck.js, css/deck.css).
// All in CSS pixels, origin top left. x y w h = what is drawn; tx ty tw th = what a finger may hit (44 at least, may reach beyond the drawing).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SIDE = 26, MIN = 44;
export const sizeOf = (W, H) => clamp(Math.min(W / 915, H / 412), 0.87, 1.5);
/** o: {faction, lefty, foes (1 | 2), berths (squads the wing holds), keys (kinds one can build)}. */
export function layout(W, H, o = {}) {
  const k = sizeOf(W, H), F = o.faction || 'man', nB = 5, hc = Math.round(70 * k), hs = Math.round(Math.min(H * 0.39, 160 * k)), S = [], R = Math.round;
  // the upper edge of the deck: a shallow bow, low in the middle where the fight is
  const lip = x => H - (hc + (hs - hc) * Math.abs(2 * x / W - 1) ** 1.6), under = (x0, x1) => Math.max(lip(x0), lip(x1)) + 5 * k;
  const add = (id, kind, x, y, w, h, more = {}) => { x = R(x); y = R(y); w = R(w); h = R(h); const tw = Math.max(MIN, w), th = Math.max(MIN, h), q = { id, kind, x, y, w, h, tx: R(x - (tw - w) / 2), ty: R(clamp(y - (th - h) / 2, 0, H - th)), tw, th, ...more }; S.push(q); return q; };
  const pitch = Math.max(MIN + 1, 43 * k), gap = 3 * k, rowH = 38 * k, low = H - 4 - rowH, kw = Math.max(MIN, 46 * k);
  // ---- the wing with the squads: the flagship's (or first) berth is the largest, the others follow the bow
  const big = 60 * k; add('b0', 'berth', SIDE, Math.min(under(SIDE, SIDE + big), low - gap - 52 * k), big, 52 * k, { big: true });
  let x = SIDE + big + gap; for (let i = 1; i < nB; i++) { const w = kw - 2; add('b' + i, 'berth', x, Math.min(under(x, x + w), H - 6 - rowH), w, rowH); x += kw; }
  const wing = x, all = F === 'fall' ? 0 : 50 * k; if (all) add('all', 'key', SIDE, low, all, rowH); add('res', 'well', SIDE + (all ? all + gap : 0), low, (F === 'fall' ? 150 : 100) * k, rowH);
  // ---- the wing for building: two by two
  const bw = Math.max(76, 88 * k), X = W - SIDE - 2 * bw - gap; for (let i = 0; i < 4; i++) add('u' + i, 'key', X + (i % 2) * (bw + gap), low - (i < 2 ? pitch : 0), bw, rowH);
  // ---- the middle: who is chosen, and what he can be told
  const m0 = wing + 4 * k, m1 = X - 6 * k, aw = Math.max(MIN, 48 * k), n = F === 'man' ? 4 : F === 'slow' ? 5 : 0, A = F === 'fall' ? Math.min(430 * k, m1 - m0) : n * (aw + 2) - 2, a0 = F === 'fall' ? m0 + (m1 - m0 - A) / 2 : m1 - A, holo = a0 - m0 - gap; // the ruler of the Falling takes the whole middle
  if (F === 'fall') add('ruler', 'well', a0, low, A, rowH); else for (let i = 0; i < n; i++) add('a' + i, 'key', a0 + i * (aw + 2), low, aw, rowH, { act: true });
  if (F !== 'fall' && holo > 48) add('holo', 'holo', m0, low - 4 * k, Math.min(holo, 200 * k), rowH + 4 * k);
  add('stand', 'key', W / 2 + 40 * k, lip(W / 2) - 50 * k, 84 * k, 40 * k, { act: true, loose: true }); // the one lever nobody hopes to pull stands above the edge
  // ---- the corners above
  const d = Math.max(88, 92 * k), dx = W - SIDE + 14 - d; add('mini', 'dial', dx, 6, d, d); const px = dx - 8 * k - kw; add('pause', 'key', px, 6, kw, 40 * k); for (let i = 0; i < (o.foes || 1); i++) add('foe' + i, 'slit', px - 6 * k - 132 * k, 8 + i * 44, 132 * k, 28 * k);
  add('sum', 'well', SIDE, 6, 222 * k, 46 * k);
  if (o.lefty) for (const q of S) if (/^(b|u|all|res|a\d|holo|ruler)/.test(q.id)) { q.x = W - q.x - q.w; q.tx = W - q.tx - q.tw; }
  const at = Object.fromEntries(S.map(q => [q.id, q]));
  return { W, H, k, hs, hc, lip, slots: S, at, berths: nB, /* the picture free of the deck */ inset: { left: 0, top: 0, right: 0, bottom: hc }, free: { x0: 70 * k, x1: W - 70 * k, y0: 62 * k, y1: R(lip(W * 0.16)) - 8 }, foot: { x: W / 2, y: R(lip(W / 2)) - 8, w: Math.min(W - 40, 520 * k) } };
}
