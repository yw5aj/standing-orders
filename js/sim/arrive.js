// The stars that keep coming. Where and when follows from the seed alone, never from what anybody does, and never from the door.
import { ARRIVE, D } from './data.js';
import { FULL, rate } from './stars.js';
import { rnd, emit, radiusAt, shareAt, idiv } from './core.js';

export const landsAt = (n) => (n ? ARRIVE.first + (n - 1) * ARRIVE.every : ARRIVE.open.land); // tick of landing of number n; 0 is the opening
const seenFor = (n) => (n ? ARRIVE.seen : ARRIVE.open.seen), single = (n) => n === 0 || n % 2 === 1;
export const massAt = (n) => (n ? Math.min(ARRIVE.most, 2 * idiv(ARRIVE.mass0 + ARRIVE.grow * (n - 1) + 1, 2)) : ARRIVE.open.mass); // of all that lands then
// what of it counts from the landing on, whoever takes it
export const halfAt = (n, seats) => { const M = massAt(n), m = Math.max(2, 2 * idiv(M + 2, 4)); return single(n) ? idiv(M, 2) : seats * idiv(m, 2); };
// ticks until the door from tick t on, if nobody pulls anything any more and the stars go on falling in as they do. May be negative
export function doorFrom(g, prog, mass, t) {
  let need = FULL - prog, M = mass, at = t; if (g.opt.arrivals) for (let n = t < ARRIVE.open.land ? 0 : Math.max(1, 1 + Math.ceil((t + 1 - ARRIVE.first) / ARRIVE.every)); n < 60; n++) { const r = rate(g, 2 * M), dt = landsAt(n) - at; if (need <= r * dt) break; need -= r * dt; at += dt; M += halfAt(n, g.players.length); }
  return at - t + Math.ceil(need / rate(g, 2 * M));
}
const kindOf = (m) => (m >= 8 ? 'neutron' : m >= 4 ? 'white' : 'iron');
export function updateArrivals(g) {
  if (!g.opt.arrivals) return; const t = g.tick, N = g.players.length;
  if (t === landsAt(g.came) - seenFor(g.came)) {
    const n = g.came++, k = shareAt(landsAt(n) + g.clock) , at = (c) => Math.round(D(c) * k), M = massAt(n), put = (x, y, m) => {
      const R = Math.max(1, Math.sqrt(x * x + y * y)), E = radiusAt(t + g.clock), w = g.addStar({ kind: kindOf(m), mass: m, x: Math.round(x / R * E), y: Math.round(y / R * E), prog: 0, falling: true });
      w.tx = Math.round(x / shareAt(landsAt(n) + g.clock) * shareAt(t + g.clock)); w.ty = Math.round(y / shareAt(landsAt(n) + g.clock) * shareAt(t + g.clock)); w.land = landsAt(n); w.half = 0; w.max = m * ARRIVE.pull * 100;
    };
    if (N === 2) { // one that is equally far from both, or a pair
      const s = rnd(g, 2) ? 1 : -1; if (n === 0) put(0, at(s * (10 + rnd(g, 6))), M); else if (single(n)) put(at(rnd(g, 5) - 2), at(s * (8 + rnd(g, 20))), M); else { const x = at(-(6 + rnd(g, 16))), y = at(s * (6 + rnd(g, 18))), m = Math.max(2, 2 * idiv(M + 2, 4)); put(x, y, m); put(-x, -y, m); }
    } else if (n === 0) put(0, 0, M); else if (single(n)) put(at(rnd(g, 5) - 2), at(rnd(g, 5) - 2), M); else { // one between every two neighbours
      const r = 10 + rnd(g, 16), m = Math.max(2, 2 * idiv(M + 2, 4)); for (let i = 0; i < 3; i++) { const c = [512, 512, -1024][i], q = [887, -887, 0][i]; put(-idiv(at(r) * -c, 1024), idiv(at(r) * q, 1024), m); }
    }
  }
  for (const w of g.stars) if (w.st === 'falling') {
    const left = w.land - t + 1; w.x += idiv(w.tx - w.x, left); w.y += idiv(w.ty - w.y, left);
    if (t < w.land) continue; w.x = w.tx; w.y = w.ty; w.st = 'free'; w.half = idiv(w.mass, 2); g.base += w.half; g.dirtySum = true; g.rec.pulls.push({ tick: t, p: -1, star: w.id, mass: w.mass, kind: 'fell', sooner: 0 });
    emit(g, 'starFell', { star: w.id, mass: w.mass, dm: w.half, x: w.x, y: w.y }, 'all');
  }
}
