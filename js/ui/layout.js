// Where everything stands on the deck. One pure function: no DOM, no colours, nothing about when a thing is there (when.js) or how it looks (the skin: deck.js, css/deck.css).
// All in CSS pixels, origin top left. x y w h = what is drawn (40 at least where it can be pressed); tx ty tw th = what a finger may hit (44 at least).
// The art director's limits: wings at most .30 of the height, the middle at most .15; middles of the cells 28 px or more above the edge of the screen (Android's own gesture lives there).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SIDE = 26, MIN = 44, R = Math.round;
export const sizeOf = (W, H) => clamp(Math.min(W / 880, (H * 0.15 - 6) / 48), 1, 1.6);
/** o: {faction, lefty, foes (1 | 2; 0 in a mission without rivals), mission, ask (how many answers to choose from: they take the place of the yard)}. One row: the squads and "all" on the left, the orders in the middle, the yard on the right. In the raised corners the stores (left) and what is being built (right). */
export function layout(W, H, o = {}) {
  const k = sizeOf(W, H), F = o.faction || 'man', nB = 5, hc = R(H * 0.15), hs = R(H * 0.3), S = [], lip = x => H - (hc + (hs - hc) * Math.abs(2 * x / W - 1) ** 1.6);
  const add = (id, kind, x, y, w, h, more = {}) => { x = R(x); y = R(y); w = R(w); h = R(h); const look = more.look || kind === 'holo' || id === 'res' || id === 'ruler' || id === 'line', tw = look ? w : Math.max(MIN, w), th = look ? h : Math.max(MIN, h), q = { id, kind, x, y, w, h, tx: R(x - (tw - w) / 2), ty: R(clamp(y - (th - h) / 2, 0, H - th)), tw, th, ...more }; S.push(q); return q; };
  const step = W < 780 ? 45 : 46 * k, cw = step - 4 * k, ch = 40 * k, y = H - Math.max(28, 28 * k) - ch / 2;
  let x = SIDE; for (let i = 0; i < nB; i++) { add('b' + i, 'berth', x, y, cw, ch, i ? {} : { first: true }); x += step; } if (F !== 'fall') { add('all', 'key', x, y, cw, ch); x += step; } const wing = x;
  // the orders, and the yard with what is left of the width
  const n = F === 'man' ? 3 : F === 'slow' ? 5 : 0, room = W - SIDE - wing, ruler = F === 'fall' ? Math.min(430 * k, room - 4 * 52 - 24 * k) : 0, mid = n ? n * step : ruler, seen = F === 'fall' || W < 780 ? 0 : 112 * k /* room for the picture of who is chosen */, bw = clamp((room - mid - seen - 14 * k) / 4 - 4 * k, 42, 78 * k), X = W - SIDE - 4 * (bw + 4 * k) + 4 * k;
  for (let i = 0; i < 4; i++) add('u' + i, 'key', X + i * (bw + 4 * k), y, bw, ch, { wide: bw >= 60 });
  if (F === 'fall') add('ruler', 'well', wing + (X - wing - ruler) / 2, y, ruler, ch); else { const a0 = X - 8 * k - mid; for (let i = 0; i < n; i++) add('a' + i, 'key', a0 + i * step, y, cw, ch, { act: true }); const free = a0 - wing - 6 * k; if (free > 70) add('holo', 'holo', wing + 2 * k, y, Math.min(free, 200 * k), ch); }
  const yard = 4 * bw + 12 * k, oN = o.ask || 0; for (let i = 0; i < oN; i++) { const w = Math.min(110 * k, (yard + 4 * k) / oN - 4 * k); add('q' + i, 'key', W - SIDE - (oN - i) * (w + 4 * k) + 4 * k, y, w, ch, { answer: true }); }
  if (o.mission) { const w = Math.min(Math.max(yard, 230 * k), 300 * k); add('askline', 'well', W - SIDE - w, lip(W - SIDE - w) - 38 * k, w, 30 * k, { loose: true, look: true }); } // what is asked stands over its answers, just above the edge
  // the corners: as wide as the bow leaves room for
  const wide = h => { let w = 70; while (w < 210 * k && lip(SIDE + w + 6) + 4 < y - 5 - h) w += 4; return w; }, rh = wide(28 * k) >= 140 ? 28 * k : 22 * k, ry = y - 5 - rh, rw = wide(rh); /* a small phone has only a low corner */ add('res', 'well', SIDE, ry, rw, rh); add('line', 'rack', W - SIDE - rw, ry, rw, rh); { const q = S.find(q => q.id === 'res'), m = Math.min(16 * k, rh - 6), y0 = ry + (rh - m) / 2, u = F === 'fall' && rw < 140 ? 0.36 : rw < 140 ? 0.36 : 0.4; q.marks = [{ act: 'money', x: SIDE + 5 * k, y: y0, w: m, h: m }, { act: 'power', x: SIDE + rw * u, y: y0, w: m, h: m }]; }
  if (F === 'man') add('recall', 'key', W / 2 - 124 * k, H - hc - 50 * k, 84 * k, 42 * k, { act: true, loose: true }); // an order can be called back only while its light is on the way
  add('stand', 'key', W / 2 + 40 * k, H - hc - 50 * k, 84 * k, 42 * k, { act: true, loose: true }); // the one lever nobody hopes to pull stands above the edge
  // above
  const d = Math.max(88, 92 * k), dx = W - SIDE + 14 - d; add('mini', 'dial', dx, 6, d, d); const px = dx - 8 * k - cw; add('pause', 'key', px, 6, cw, ch); for (let i = 0; i < (o.foes ?? 1); i++) add('foe' + i, 'slit', px - 6 * k - 118 * k, 8 + i * Math.max(46, 34 * k), 118 * k, 32 * k);
  if (o.mission) { add('num', 'well', SIDE, 6, 278 * k, 48 * k, { look: true }); add('asks', 'lamps', SIDE + 128 * k, 6 + 29 * k, 140 * k, 14 * k, { look: true, loose: true }); add('goal', 'slit', px - 6 * k - 176 * k, 8 + (o.foes || 0) * Math.max(46, 34 * k), 176 * k, 36 * k, { look: true }); } else add('sum', 'well', SIDE, 6, 278 * k, 48 * k);
  if (o.lefty) for (const q of S) if (!/^(mini|pause|foe|sum|num|asks|goal)/.test(q.id)) { q.x = W - q.x - q.w; q.tx = W - q.tx - q.tw; for (const m of q.marks || []) m.x += q.x - (W - q.x - q.w); }
  // inside a cell the picture and the words each have their own room; neither may lie on the other
  for (const q of S) {
    const m = 4 * k; if (q.kind === 'berth') { q.art = { x: q.x + 3, y: q.y + 3, w: q.w - 6, h: q.h - 17 }; q.text = { x: q.x + 4, y: q.y + q.h - 14, w: q.w - 8, h: 11 }; }
    else if (q.id[0] === 'u') { q.art = q.wide ? { x: q.x + m, y: q.y + m, w: q.w * 0.41 - m, h: q.h - 2 * m } : { x: q.x + 3, y: q.y + 3, w: q.w - 6, h: q.h - 20 }; q.text = q.wide ? { x: q.x + q.w * 0.42, y: q.y + m, w: q.w * 0.58 - 3, h: q.h - 2 * m } : { x: q.x + 2, y: q.y + q.h - 17, w: q.w - 4, h: 15 }; }
    else if (q.answer) { q.art = { x: q.x + 4, y: q.y + 3, w: q.w - 8, h: q.h - 21 }; q.text = { x: q.x + 2, y: q.y + q.h - 18, w: q.w - 4, h: 16 }; }
    else if (q.kind === 'key' && q.id !== 'pause') { q.art = { x: q.x + 3, y: q.y + 3, w: q.w - 6, h: q.h - 21 }; q.text = { x: q.x + 1, y: q.y + q.h - 18, w: q.w - 2, h: 15 }; }
    else if (q.kind === 'holo') { q.art = { x: q.x, y: q.y - 22 * k, w: q.w * 0.54, h: q.h + 20 * k }; q.text = { x: q.x + q.w * 0.54, y: q.y + 3, w: q.w * 0.46 - 6, h: q.h - 6 }; } /* the picture rises out of its well */
  }
  const at = Object.fromEntries(S.map(q => [q.id, q]));
  return { W, H, k, hs, hc, lip, slots: S, at, berths: nB, /* the picture free of the deck */ inset: { left: 0, top: 0, right: 0, bottom: hc }, free: { x0: 60 * k, x1: W - 60 * k, y0: 58 * k, y1: R(lip(W * 0.16)) - 8 }, foot: { x: W / 2, y: H - hc - 8, w: Math.min(W - 40, 520 * k) } };
}
