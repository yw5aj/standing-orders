// The Falling: a squad is thrown, falls through the pull of the dead stars, and lands where nobody can change it any more.
import { PLEDGE, MIND, THROW, UNITS, S, D } from './data.js';
import { spawnSquad, near, hostile, emit, hurt, drifter, carry, radiusAt, idiv, face32 } from './core.js';
// one tick of flight. f = {X, Y, vx, vy} in sixteenths of a unit; stars = [{x, y, mass}]
export function flyStep(f, stars) {
  let ax = 0, ay = 0; const x = f.X / 16, y = f.Y / 16;
  for (const w of stars) { const dx = w.x - x, dy = w.y - y, q = dx * dx + dy * dy; if (q > 14000000) continue; const e = q + THROW.soft, a = THROW.g * w.mass / (e * Math.sqrt(e)); ax += dx * a; ay += dy * a; }
  f.vx += Math.round(ax * 16); f.vy += Math.round(ay * 16);
  f.X += f.vx; f.Y += f.vy;
}
export const pullers = (stars) => stars.filter((w) => { const s = w.st || w.state; return s === 'free' || s === 'winched'; });
export function launch(g, s, c) {
  s.star = 0; s.ord = null;
  s.fly = { X: s.x * 16, Y: s.y * 16, vx: Math.round(c.vx), vy: Math.round(c.vy), t0: g.tick, t1: g.tick + Math.round(c.ticks) - 1 }; s.face = face32(c.vx, c.vy);
  emit(g, 'launch', { squad: s.id, unit: s.unit, owner: s.p, x: s.x, y: s.y, vx: c.vx, vy: c.vy });
}
export function updateThrows(g) {
  const P = pullers(g.stars), t = g.tick; g.lands = g.lands.filter((q) => t - q.t <= S(1));
  for (const s of g.squads) {
    if (!s.fly || s.dead) continue; const f = s.fly;
    flyStep(f, P); s.x = Math.round(f.X / 16); s.y = Math.round(f.Y / 16); s.face = face32(f.vx, f.vy);
    const R = radiusAt(t + g.clock); if (s.x * s.x + s.y * s.y > R * R) { const k = R / Math.sqrt(s.x * s.x + s.y * s.y); s.x = Math.trunc(s.x * k); s.y = Math.trunc(s.y * k); f.t1 = t; }
    if (t >= f.t1) land(g, s, t - f.t0);
  }
}
// the threads of the Slow carry a blow on to the others: whoever is tied to two of its own takes less of a landing
const shared = (g, q) => { if (UNITS[q.unit].faction !== 'slow') return false; let n = 0; for (const o of g.squads) if (o !== q && o.p === q.p && !o.dead && near(o, q, idiv((o.unit === 'root' || q.unit === 'root' ? MIND.root : MIND.link) * (g.players[q.p] && g.players[q.p].road === 'long' ? PLEDGE.long : 100), 100))) n++; return n > 1; };
// an empty hull: it flies like the squad beside which it was made, and is nothing when it comes down
export function shell(g, s, c) { const q = spawnSquad(g, s.p, s.unit, s.x, s.y, { n: s.n }); q.shell = true; launch(g, q, c); }
function land(g, s, ticks) {
  if (s.shell) { s.fly = null; s.dead = true; g.anyDead = true; emit(g, 'shell', { squad: s.id, unit: s.unit, owner: s.p, x: s.x, y: s.y }); return; }
  const U = UNITS[s.unit], t = g.tick; s.fly = null; s.home = { x: s.x, y: s.y }; s.trig = 0; s.landAt = t; s.cd = t + 8;
  let k = 0; for (const q of g.lands) if (q.p === s.p && near(q, s, THROW.r)) k++;
  g.lands.push({ t, p: s.p, x: s.x, y: s.y }); k = Math.min(2, k);
  let dmg = idiv(U.blast * s.n * Math.min(THROW.full, ticks), U.n * THROW.full); dmg = idiv(dmg * THROW.more[k], 100); let sum = 0;
  g.zones.push({ id: ++g.seq * 4 + 3, kind: 'burst', x: s.x, y: s.y, r: THROW.r, t0: t, t1: t + 16, owner: s.p });
  for (const q of g.squads) if (!q.dead && !q.fly && hostile(g, s.p, q.p) && near(q, s, THROW.r)) sum += hurt(g, q, shared(g, q) ? idiv(dmg * MIND.share, 100) : dmg, s.p, s.unit, true);
  if (sum && !g.firstShot) g.firstShot = t;
  let food = 0; for (const w of pullers(g.stars)) if (near(w, s, THROW.feedR)) food = Math.max(food, w.kind === 'neutron' ? 2 : 1); const c = g.cores[s.p]; if (c && !c.out && near(c, s, D(8))) food = Math.max(food, 1);
  if (food && !s.dead) { const M = U.hp * U.n, add = Math.min(M - s.hp, idiv(M * THROW.feed * food * Math.min(THROW.full, ticks), 100 * THROW.full)); if (add > 0) { s.hp += add; s.n = Math.min(U.n, idiv(s.hp + U.hp - 1, U.hp)); emit(g, 'fed', { squad: s.id, owner: s.p, hp: add, x: s.x, y: s.y }); } }
  if (s.unit === 'anchor') for (const q of g.squads) if (!q.dead && !q.fly && hostile(g, s.p, q.p) && near(q, s, THROW.holdR)) q.held = t + THROW.holdT;
  emit(g, 'land', { squad: s.id, unit: s.unit, owner: s.p, dmg: sum, together: k + 1, x: s.x, y: s.y });
}
// ---- the player's own arithmetic: from what he sees to where it goes
function setup(v, id) {
  const s = v.squads.find((q) => q.id === id); if (!s) return null; const wait = (s.eta || 0) + 1, t0 = v.tick + v.clock, at = (o, age) => (v.still ? [o.x, o.y] : [carry(o.x, t0 - age, t0 + wait), carry(o.y, t0 - age, t0 + wait)]);
  const [x, y] = at(s, s.age); return { s, wait, t: t0 + wait, x, y, stars: pullers(v.stars).map((w) => { const [a, b] = at(w, w.age); return { x: a, y: b, mass: w.mass }; }) };
}
export function trace(v, c) {
  const q = setup(v, c.squad); if (!q) return null; const f = { X: q.x * 16, Y: q.y * 16, vx: Math.round(c.vx), vy: Math.round(c.vy) }, path = [{ x: q.x, y: q.y, t: 0 }], W = q.stars.map((w) => ({ ...w }));
  let i = 1; for (; i <= c.ticks; i++) {
    if (!v.still) { const d = drifter(q.t + i); for (const w of W) { w.x = d(w.x); w.y = d(w.y); } f.X = d(Math.round(f.X / 16)) * 16; f.Y = d(Math.round(f.Y / 16)) * 16; }
    flyStep(f, W); if (i % 5 === 0 || i >= c.ticks) path.push({ x: Math.round(f.X / 16), y: Math.round(f.Y / 16), t: i });
    const R = radiusAt(q.t + i); if (f.X * f.X + f.Y * f.Y > R * R * 256) break;
  }
  const e = path[path.length - 1]; return { path, x: e.x, y: e.y, ticks: Math.min(i, c.ticks), wait: q.wait };
}
// Slow starts are for short hops only (the pull of a star does the rest); nobody hangs in the air for long, and nobody hops on the spot
export const SPOT = D(2);
export const hangs = (vx, vy, ticks) => Math.sqrt(vx * vx + vy * vy) / 16 < THROW.min * 0.7 && ticks > THROW.minTicks * 1.2;
// the sky as player pl knows it, for one of his squads that stands at `at`; enough for trace and aim
export const skyOf = (g, pl, id, at) => ({ tick: g.tick, clock: g.clock, still: g.still, squads: [{ id, x: at.x, y: at.y, age: 0, eta: 0 }], stars: g.stars.filter((w) => pl.know.seen[w.id] && !pl.know.in[w.id]).map((w) => { const m = pl.know.seen[w.id]; return { x: m.x, y: m.y, age: Math.max(0, g.tick - m.t), mass: w.mass, state: m.st }; }) });
export function aim(v, c) { // a throw that lands on (x, y), a place that drifts in with the field meanwhile
  const q = setup(v, c.squad); if (!q) return null;
  const speed = Math.max(THROW.min, Math.min(THROW.max, c.speed || THROW.max)), d = Math.sqrt((c.x - q.x) ** 2 + (c.y - q.y) ** 2), ticks = c.ticks || Math.max(THROW.minTicks, Math.round(d / speed));
  if (ticks > THROW.maxTicks || d > THROW.reach || d < SPOT) return null;
  const t0 = v.tick + v.clock, T = q.t + ticks, X = v.still ? c.x : carry(c.x, t0, T), Y = v.still ? c.y : carry(c.y, t0, T);
  let vx = Math.round((X - q.x) * 16 / ticks), vy = Math.round((Y - q.y) * 16 / ticks), best = null, bd = Infinity;
  for (let i = 0; i < 7; i++) {
    const r = trace(v, { squad: c.squad, vx, vy, ticks }), ex = X - r.x, ey = Y - r.y, e = ex * ex + ey * ey;
    if (e < bd) { bd = e; best = { vx, vy, ticks, miss: Math.round(Math.sqrt(e)) }; } if (e < 900) break;
    vx += Math.round(ex * 13 / ticks); vy += Math.round(ey * 13 / ticks);
  }
  if (hangs(best.vx, best.vy, ticks)) return c.ticks ? null : aim(v, { ...c, ticks: Math.max(THROW.minTicks, Math.trunc(ticks * 0.8)) }); // the stars pull it along: a shorter way through the air
  return Math.sqrt(best.vx ** 2 + best.vy ** 2) / 16 > THROW.max * 1.35 || bd > D(2) ** 2 ? null : best;
}
