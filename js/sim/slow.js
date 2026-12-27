// The Slow: one thought at a time, the same instant for everybody, and what is too far away becomes somebody else.
import { MIND, LIGHT, UNITS, STRAY, BEATS, S } from './data.js';
import { eyeOf, gap } from './light.js';
import { squadOf, near, hostile, emit, hurt, dist, d2, idiv } from './core.js';
// light has to cross the circle, and before that to come from the middle of the body to its far side. far = distance from view.eye to the centre of the circle
export const willDelay = (r, far = 0) => Math.ceil(Math.max(2 * r, far + r) / LIGHT);
// whom the circle takes in, as the mind believes them to stand
export const inCircle = (g, p, q) => { const K = g.players[p].know.squads; return Object.keys(K).filter((id) => K[id].p === p && near(K[id], q, q.r)).map(Number); };
export function think(g, p, c) {
  const ids = inCircle(g, p, c), L = ids.map((id) => squadOf(g, id)).filter((s) => s && s.p === p && !s.dead), t0 = g.tick, t1 = t0 + (g.opt.light ? willDelay(c.r, gap(eyeOf(g, p), c)) : 1);
  g.players[p].will = { x: c.x, y: c.y, r: c.r, act: c.act, tx: c.tx, ty: c.ty, t0, t1, ids, n: ++g.players[p].thought };
  for (const s of L) s.think = true;
  emit(g, 'willStart', { x: c.x, y: c.y, r: c.r, act: c.act, t1, owner: p }, 'at');
}
export function drop(g, p) { const w = g.players[p].will; if (!w) return; for (const id of w.ids) { const s = squadOf(g, id); if (s) s.think = false; } g.players[p].will = null; g.thoughts.push({ x: w.x, y: w.y, r: w.r, t0: w.t0, t1: w.t1, n: w.n, p, end: g.tick }); } // whoever is far away still sees it: its light is under way
const HEX = [[0, 0], [840, 0], [-840, 0], [420, 727], [-420, -727], [-420, 727], [420, -727], [1680, 0], [-1680, 0], [0, 1454], [0, -1454], [1260, 727], [-1260, -727], [-1260, 727], [1260, -727]]; // the body keeps 3.3 cells between its limbs
function places(L, w) { const m = new Map(), free = HEX.slice(0, Math.max(L.length, 1)); L.slice().sort((a, b) => a.id - b.id).forEach((s, i) => { let b = 0, bd = Infinity; free.forEach((h, k) => { const d = d2(s.x - w.x, s.y - w.y, h[0], h[1]); if (d < bd) { bd = d; b = k; } }); const h = free.length ? free.splice(b, 1)[0] : HEX[i % 15]; m.set(s.id, { x: h[0], y: h[1] }); }); return m; }
function act(g, p, w) {
  const L = w.ids.map((id) => squadOf(g, id)).filter((s) => s && !s.dead && s.p === p), sync = L.length >= MIND.sync, t = g.tick, slot = w.act === 'go' ? places(L, w) : null;
  let n = 0; const tied = (s) => s.star && s.st === 'winch', some = L.some((s) => !tied(s));
  for (const s of L) {
    if (some && tied(s) && (w.act === 'go' || w.act === 'close')) continue;
    s.trig = 0;
    if (w.act === 'strike') {
      if (s.chargeAt > t) continue; const U = UNITS[s.unit];
      if (dist(s.x, s.y, w.tx, w.ty) > U.range + MIND.strikeReach) continue;
      let best = null, bd = MIND.strikeR ** 2; for (const q of g.squads) if (!q.dead && !q.fly && hostile(g, p, q.p) && q.p !== STRAY) { let d = d2(q.x, q.y, w.tx, w.ty); if (BEATS[U.cls] === UNITS[q.unit].cls) d *= 0.7; if (d <= bd) { bd = d; best = q; } }
      s.chargeAt = t + MIND.strikeCd; s.cd = t + S(2); n++;
      emit(g, 'strike', { squad: s.id, owner: p, x: s.x, y: s.y, x1: best ? best.x : w.tx, y1: best ? best.y : w.ty });
      if (best) { let d = idiv(s.n * U.dmg * MIND.strike * 24, U.cd * 10); if (sync) d = idiv(d * MIND.syncDmg, 100); hurt(g, best, d, p, s.unit); }
      continue;
    }
    n++; s.star = 0;
    if (w.act === 'hold') s.ord = { type: 'hold', x: s.x, y: s.y };
    if (w.act === 'close') { s.close = t + MIND.close; s.ord = { type: 'close', x: w.tx + idiv(s.x - w.x, 4), y: w.ty + idiv(s.y - w.y, 4) }; s.home = { x: s.ord.x, y: s.ord.y }; }
    if (w.act === 'go') { const k = slot.get(s.id); s.ord = { type: 'go', x: w.tx + k.x, y: w.ty + k.y }; s.home = { x: s.x, y: s.y }; s.then = 'fight'; if (sync) s.sync = t + S(12); }
  }
  emit(g, 'willDone', { act: w.act, n, sync, x: w.x, y: w.y, r: w.r, owner: p }, 'at');
}
export function updateSlow(g) {
  const t = g.tick;
  for (const pl of g.players) { if (pl.will && t >= pl.will.t1) { const w = pl.will; drop(g, pl.i); act(g, pl.i, w); } }
  if (t % 10) return;
  for (const s of g.squads) {
    if (s.dead) continue;
    if (s.p === STRAY) { // it stays where it is. Two of the old body beside it for five seconds, and it is taken back
      let n = 0; if (s.from !== undefined && !g.cores[s.from].out) for (const q of g.squads) if (q.p === s.from && !q.dead && near(q, s, MIND.backR)) n++;
      s.backT = n >= 2 ? s.backT + 10 : 0;
      if (s.backT >= MIND.back) { s.p = s.from; s.backT = 0; s.cutT = 0; s.ord = null; s.home = { x: s.x, y: s.y }; emit(g, 'tookBack', { squad: s.id, owner: s.p, x: s.x, y: s.y }); }
      continue;
    }
    if (g.players[s.p].faction !== 'slow' || UNITS[s.unit].faction !== 'slow' || g.opt.cut === false || s.ai) continue;
    const R = (q) => (s.unit === 'root' || (q && q.unit === 'root') ? MIND.root : MIND.link), c = g.cores[s.p];
    const safe = near(c, s, R(null)) || g.squads.some((q) => q !== s && q.p === s.p && !q.dead && near(q, s, R(q)));
    if (safe) { s.cutT = 0; continue; }
    s.cutT += 10; if (s.cutT === MIND.weak) emit(g, 'linkWeak', { squad: s.id, ticksLeft: MIND.cut - s.cutT, x: s.x, y: s.y }, s.p);
    if (s.cutT >= MIND.cut) cutOff(g, s);
  }
}
function cutOff(g, s) { s.from = s.p; s.p = STRAY; s.ord = null; s.star = 0; s.cutT = 0; s.think = false; s.home = { x: s.x, y: s.y }; emit(g, 'cutOff', { squad: s.id, owner: s.from, x: s.x, y: s.y }, 'at'); }
export function linksOf(squads) { // the threads, for the eye: each body to its nearest two
  const out = [], seen = new Set(), R = (a, b) => (a.unit === 'root' || b.unit === 'root' ? MIND.root : MIND.link);
  for (const s of squads) {
    const L = squads.filter((q) => q.id !== s.id && q.owner === s.owner).map((q) => ({ q, d: dist(q.x, q.y, s.x, s.y) })).filter((o) => o.d <= R(s, o.q)).sort((a, b) => a.d - b.d || a.q.id - b.q.id).slice(0, 2);
    for (const { q, d } of L) { const k = Math.min(s.id, q.id) * 100000 + Math.max(s.id, q.id); if (seen.has(k)) continue; seen.add(k); out.push({ a: s.id, b: q.id, x0: s.x, y0: s.y, x1: q.x, y1: q.y, weak: L.length < 2 && d > R(s, q) * 0.8, owner: s.owner }); }
  }
  return out;
}
