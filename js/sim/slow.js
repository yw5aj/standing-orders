// The Slow: one thought at a time, the same instant for everybody, and what is too far away becomes somebody else.
import { PLEDGE, MIND, LIGHT, UNITS, STRAY, BEATS, S } from './data.js';
import { delay, eyeOf, gap } from './light.js';
import { depart } from './squads.js';
import { giveBack } from './stars.js';
import { squadOf, near, hostile, emit, hurt, dist, d2, idiv } from './core.js';
// light has to cross the circle, and before that to come from the middle of the body to its far side. far = distance from view.eye to the centre of the circle
const reachOf = (long) => (long ? PLEDGE.long : 100);
export const willDelay = (r, far = 0) => Math.ceil(Math.max(2 * r, far + r) / LIGHT);
// whom the circle takes in, as the mind believes them to stand
export const inCircle = (g, p, q) => { const pl = g.players[p], K = pl.know.squads, busy = [pl.will, pl.will2].flatMap((w) => (w ? w.ids : [])); return Object.keys(K).filter((id) => K[id].p === p && near(K[id], q, q.r)).map(Number).filter((id) => !busy.includes(id)); }; // nobody is in two thoughts
export function think(g, p, c) {
  const ids = inCircle(g, p, c), L = ids.map((id) => squadOf(g, id)).filter((s) => s && s.p === p && !s.dead), t0 = g.tick, t1 = t0 + (g.opt.light ? willDelay(c.r, gap(eyeOf(g, p), c)) : 1);
  const slot = g.players[p].will ? 'will2' : 'will'; g.players[p][slot] = { x: c.x, y: c.y, r: c.r, act: c.act, tx: c.tx, ty: c.ty, t0, t1, ids, n: ++g.players[p].thought };
  const w = g.players[p][slot], eye = eyeOf(g, p), way = (q) => (g.opt.light ? delay(eye, q) : 0); w.lit = Math.min(t1, t0 + way(w)); for (const s of L) { s.think = t0 + way(s); s.thinkOff = 0; } // the mind knows at once, its bodies when it gets to them
  const e = { x: c.x, y: c.y, r: c.r, act: c.act, t1, owner: p }; emit(g, 'willStart', e, p); emit(g, 'willStart', { ...e, tick: w.lit }, 'others');
}
const over = (g, p, w, end) => g.thoughts.push({ x: w.x, y: w.y, r: w.r, t0: w.lit, t1: w.t1, n: w.n, p, end }); // whoever is far away still sees it: its light is under way
export function drop(g, p, slot = 'will') { const w = g.players[p][slot]; if (!w) return; for (const id of w.ids) { const s = squadOf(g, id); if (s) s.think = 0; } g.players[p][slot] = null; over(g, p, w, g.tick); }
// To think better of it: the mind is free at once, but the word has to catch up with the thought. Whoever it does not reach before the moment itself acts all the same
export function unthink(g, p, slot) {
  const pl = g.players[p], w = pl[slot]; if (!w) return; const eye = eyeOf(g, p), t = g.tick, way = (q) => (g.opt.light ? delay(eye, q) : 0); pl[slot] = null; pl.tails.push({ ...w, off: t, x0: eye.x, y0: eye.y }); let late = 0;
  for (const id of w.ids) { const s = squadOf(g, id), k = pl.know.squads[id]; if (s) s.thinkOff = t + way(s); if (k && t + way(k) > w.t1) late++; } over(g, p, w, Math.min(w.t1, t + way(w))); emit(g, 'unwilled', { late, x: w.x, y: w.y }, p);
}
function act(g, p, w, caught = []) { // caught = those the word has called back in time; the others cannot know that
  const L = w.ids.map((id) => squadOf(g, id)).filter((s) => s && !s.dead && s.p === p), sync = L.length >= MIND.sync, t = g.tick;
  const tied = (s) => s.star && s.st === 'winch', some = L.some((s) => !tied(s)); let n = 0;
  for (const s of L) {
    if (caught.includes(s.id)) continue;
    if (some && tied(s) && (w.act === 'go' || w.act === 'close')) continue; // whoever holds a rope keeps it, unless the thought is for ropes alone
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
    n++; if (s.ord && s.ord.paid) { giveBack(g, s, s.ord.paid, s.p); s.ord.paid = 0; } s.star = 0;
    if (w.act === 'hold') { cutOff(g, s, true); continue; }
    if (w.act === 'close') { s.close = t + MIND.close; s.ord = { type: 'close', x: w.tx + idiv(s.x - w.x, 4), y: w.ty + idiv(s.y - w.y, 4) }; s.home = { x: s.ord.x, y: s.ord.y }; }
    if (w.act === 'go') { const ox = (s.x - w.x) * 3 / 5, oy = (s.y - w.y) * 3 / 5, k = Math.min(1, MIND.body / Math.max(1, Math.sqrt(ox * ox + oy * oy))); s.ord = { type: 'go', x: w.tx + Math.trunc(ox * k), y: w.ty + Math.trunc(oy * k) }; s.home = { x: s.x, y: s.y }; s.then = 'fight'; depart(g, s); if (sync) s.sync = t + S(12); }
  }
  emit(g, 'willDone', { act: w.act, n, sync, x: w.x, y: w.y, r: w.r, owner: p }, 'at');
}
export function updateSlow(g) {
  const t = g.tick;
  for (const pl of g.players) for (const slot of ['will', 'will2']) { const w = pl[slot]; if (w && t >= w.t1) { drop(g, pl.i, slot); act(g, pl.i, w); } }
  for (const pl of g.players) if (pl.tails.length) { for (const w of pl.tails) if (t >= w.t1) { const run = (w.t1 - w.off) * LIGHT; const back = w.ids.filter((id) => { const s = squadOf(g, id); if (!s) return true; const x = s.x - w.x0, y = s.y - w.y0, hit = !g.opt.light || x * x + y * y <= run * run; if (s.think <= w.t1) s.think = 0; return hit; }); if (back.length < w.ids.length && !pl.gone) act(g, pl.i, w, back); } pl.tails = pl.tails.filter((w) => t < w.t1); }
  if (t % 10) return;
  for (const s of g.squads) {
    if (s.dead) continue;
    if (s.p === STRAY) { // it stays where it is. Two of the old body beside it for five seconds, and it is taken back
      let n = 0; if (s.from !== undefined && !(s.stayT > t) && !g.cores[s.from].out) for (const q of g.squads) if (q.p === s.from && !q.dead && near(q, s, MIND.backR)) n++;
      s.backT = n >= 2 ? s.backT + 10 : 0;
      if (s.backT >= MIND.back) { s.p = s.from; s.backT = 0; s.cutT = 0; s.ord = null; s.home = { x: s.x, y: s.y }; emit(g, 'tookBack', { squad: s.id, owner: s.p, x: s.x, y: s.y }); }
      continue;
    }
    if (g.players[s.p].faction !== 'slow' || UNITS[s.unit].faction !== 'slow' || g.opt.cut === false || s.ai) continue;
    const R = (q) => idiv((s.unit === 'root' || (q && q.unit === 'root') ? MIND.root : MIND.link) * reachOf(g.players[s.p].road === 'long'), 100), c = g.cores[s.p];
    const safe = near(c, s, R(null)) || g.squads.some((q) => q !== s && q.p === s.p && !q.dead && near(q, s, R(q)));
    if (safe) { s.cutT = 0; continue; }
    s.cutT += 10; if (s.cutT === MIND.weak) emit(g, 'linkWeak', { squad: s.id, ticksLeft: MIND.cut - s.cutT, x: s.x, y: s.y }, s.p);
    if (s.cutT >= MIND.cut) cutOff(g, s);
  }
}
function cutOff(g, s, left) { s.from = s.p; s.p = STRAY; s.stayT = left ? g.tick + MIND.stay : 0; s.backT = 0; s.trig = 0; s.ord = null; s.star = 0; s.cutT = 0; s.think = 0; s.home = { x: s.x, y: s.y }; emit(g, 'cutOff', { squad: s.id, owner: s.from, unit: s.unit, left: !!left, x: s.x, y: s.y }, 'at'); }
export function linksOf(squads, own = -1) { // own = whose threads are known to be long // the threads, for the eye: each body to its nearest two
  const out = [], seen = new Set(), R = (a, b) => idiv((a.unit === 'root' || b.unit === 'root' ? MIND.root : MIND.link) * reachOf(a.owner === own), 100);
  for (const s of squads) {
    const L = squads.filter((q) => q.id !== s.id && q.owner === s.owner).map((q) => ({ q, d: dist(q.x, q.y, s.x, s.y) })).filter((o) => o.d <= R(s, o.q)).sort((a, b) => a.d - b.d || a.q.id - b.q.id).slice(0, 2);
    for (const { q, d } of L) { const k = Math.min(s.id, q.id) * 100000 + Math.max(s.id, q.id); if (seen.has(k)) continue; seen.add(k); out.push({ a: s.id, b: q.id, x0: s.x, y0: s.y, x1: q.x, y1: q.y, weak: L.length < 2 && d > R(s, q) * 0.8, owner: s.owner }); }
  }
  return out;
}
