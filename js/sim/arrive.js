// The stars that keep coming. Where and when follows from the seed alone, never from what anybody does, and never from the door.
import { ARRIVE, FIELD, CORE, D } from './data.js';
import { rnd, emit, radiusAt, shareAt, idiv } from './core.js';

export const landsAt = (n) => ARRIVE.first + n * ARRIVE.every; // tick of landing of number n
export const massAt = (n) => Math.min(ARRIVE.most, 2 * idiv(ARRIVE.mass0 + ARRIVE.grow * n + 1, 2)); // of all that lands then
const kindOf = (m) => (m >= 8 ? 'neutron' : m >= 4 ? 'white' : 'iron');
export function updateArrivals(g) {
  if (!g.opt.arrivals) return; const t = g.tick, N = g.players.length;
  if (t === landsAt(g.came) - ARRIVE.seen) {
    const n = g.came++, k = shareAt(landsAt(n) + g.clock) , at = (c) => Math.round(D(c) * k), M = massAt(n), put = (x, y, m) => {
      const R = Math.max(1, Math.sqrt(x * x + y * y)), E = radiusAt(t + g.clock), w = g.addStar({ kind: kindOf(m), mass: m, x: Math.round(x / R * E), y: Math.round(y / R * E), prog: 0, falling: true });
      w.tx = Math.round(x / shareAt(landsAt(n) + g.clock) * shareAt(t + g.clock)); w.ty = Math.round(y / shareAt(landsAt(n) + g.clock) * shareAt(t + g.clock)); w.land = landsAt(n); w.half = 0; w.max = m * ARRIVE.pull * 100;
    };
    if (N === 2) { // one that is equally far from both, or a pair
      const s = rnd(g, 2) ? 1 : -1; if (n % 2 === 0) put(at(rnd(g, 5) - 2), at(s * (8 + rnd(g, 20))), M); else { const x = at(-(6 + rnd(g, 16))), y = at(s * (6 + rnd(g, 18))), m = Math.max(2, 2 * idiv(M + 2, 4)); put(x, y, m); put(-x, -y, m); }
    } else if (n % 2 === 0) put(at(rnd(g, 5) - 2), at(rnd(g, 5) - 2), M); else { // one between every two neighbours
      const r = 10 + rnd(g, 16), m = Math.max(2, 2 * idiv(M + 2, 4)); for (let i = 0; i < 3; i++) { const c = [512, 512, -1024][i], q = [887, -887, 0][i]; put(-idiv(at(r) * -c, 1024), idiv(at(r) * q, 1024), m); }
    }
  }
  for (const w of g.stars) if (w.st === 'falling') {
    const left = w.land - t + 1; w.x += idiv(w.tx - w.x, left); w.y += idiv(w.ty - w.y, left);
    if (t < w.land) continue; w.x = w.tx; w.y = w.ty; w.st = 'free'; w.half = idiv(w.mass, 2); g.base += w.half; g.dirtySum = true; g.rec.pulls.push({ tick: t, p: -1, star: w.id, mass: w.mass, kind: 'fell', sooner: 0 });
    emit(g, 'starFell', { star: w.id, mass: w.mass, dm: w.half, x: w.x, y: w.y }, 'all');
  }
}
export { FIELD, CORE };
