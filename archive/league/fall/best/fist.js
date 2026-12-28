// B 流星锤 THE FIST: one army at home. Every star that falls in is a meeting: let him start to pull, then all of us on his head with one order, a stone takes the rope, home again.
import { make, group, mark, ropes, late, guard, away, finish, berth, dist, toward, sum, sec, unlast, stonesFirst, loose, calm } from './lib.js';
export function fistPlan(m) {
  const { t, live } = m; m.buy({ stone: 4, shard: 2.4, needle: 2.4, anchor: live.length > 5 ? 0.8 : 0.1 }); m.chores(berth(m));
  unlast(m); if (guard(m)) return; late(m); ropes(m, { reach: t < sec(25) ? 40 : 26 });
  if (finish(m)) return; const l = calm(m);
  if (l.length >= Math.min(4, Math.max(2, live.length * 0.4))) {
    const g = l.sort((a, b) => dist(a, m.home) - dist(b, m.home)).slice(0, 7), b = m.left > 25 && mark(m, g, { tiedOnly: t < sec(20), least: 70 }); if (b) { group(m, 82, g, b.at, 'blow'); return; }
    const q = m.left > 90 && loose(m, 50, sum(g)); if (q) { group(m, 80, stonesFirst(g).slice(0, m.foeAt(q, 9, 300) > 60 ? 7 : 3), toward(q, m.home, 1), 'fell'); return; }
  }
  away(m);
}
export const createBot = make('fist', { floor: 100 }, fistPlan);
