// 炮台 THE BATTERY: every star of our half and what falls near, the army at home on whoever comes, and from 6:20 one star after the other thrown into his home, the loose ones first.
import { make, group, mark, ropes, guard, away, berth, dist, sum, toward, stonesFirst, loose, calm, finish, sec } from './lib.js'; import { cannon } from './tide.js';
export const gunPlan = (K = {}) => (m) => {
  const { live, home, rival: r, t } = m; if (K.cannon !== 0) cannon(m, { always: K.cannon !== 1 }); m.buy({ stone: 3.4, needle: 2.6, shard: 2.2, anchor: live.length > 5 ? 0.8 : 0.1 }); m.chores(berth(m, 4)); if (guard(m, 13)) return; ropes(m, { reach: 32, lines: 4 });
  if (finish(m, { odds: K.odds || 1.9, from: K.from || 300, least: 5 })) return; const l = calm(m); if (l.length >= 3) { const g = l.slice(0, 8), b = mark(m, g, { ok: (f) => dist(f, home) < 30, least: 45 }); if (b) { group(m, 82, g, b.at, 'blow'); return; }
    const q = loose(m, 60, sum(g)); if (q && (!r || dist(q, home) < dist(q, r) + 6)) { group(m, 80, stonesFirst(g).slice(0, 4), toward(q, home, 1), 'fell'); return; } } away(m, { bad: 1 }); };
export const createBot = make('g3gun', { floor: 70, ammo: 1 }, gunPlan());
