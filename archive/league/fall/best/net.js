// D 锚网偷绳 THE NET: he pulls, we reap. Two bands, each with an anchor (it holds what is near for 8 s: he cannot walk off). A band lands on a rope of his that is well begun, kills whoever holds it, and finishes the pull itself: the work already done stays.
import { make, group, mark, ropes, late, guard, away, finish, berth, near, dist, toward, unlast, stonesFirst, covered, calm } from './lib.js';
export const createBot = make('net', { floor: 90 }, (m) => {
  const { live, home } = m, nA = live.filter((s) => s.unit === 'anchor').length; m.buy({ shard: 3.2, needle: 2.4, stone: 2, anchor: nA < (live.length > 6 ? 3 : 2) ? 2 : 0.1 }); m.chores(berth(m, 7)); unlast(m);
  if (guard(m)) return; late(m); ropes(m, { reach: 20, lines: live.length > 5 ? 3 : 2 }); if (finish(m, { odds: 1.5, from: 200 })) return;
  const ripe = (f) => m.stars.some((q) => q.state === 'winched' && q.by !== m.p && near(q, f, 4.5) && q.prog > (q.progMax || 1) * 0.3);
  for (let band = 0; band < 2; band++) {
    const l = calm(m), anc = l.filter((s) => s.unit === 'anchor').sort((a, b) => b.hp - a.hp)[0], rest = l.filter((s) => s !== anc && s.unit !== 'anchor'); if (rest.length < 2) break;
    const c = anc || rest[0], g = [c, ...rest.filter((s) => s !== c).sort((a, b) => dist(a, c) - dist(b, c)).slice(0, anc ? 3 : 2)];
    const b = mark(m, g, { tiedOnly: true, ok: ripe, odds: 1.2, least: 35 }) || mark(m, g, { ok: (f) => f.unit === 'tug' || f.unit === 'flagship' || f.unit === 'root', odds: 0.9, least: 45 });
    if (b) group(m, 82, g, b.at, 'net'); else break;
  }
  if (m.left > 90) { const l = calm(m), q = m.stars.filter((x) => (x.land || (x.prog > (x.progMax || 1) * 0.5 && x.mass >= 4)) && x.by !== m.p && !x.sent && m.foeAt(x, 8, 260) < 60 && dist(x, home) < 50 && !covered(m, x) && m.mayPull(x.mass, !!x.land)).sort((a, b) => b.mass - a.mass)[0]; if (q && l.length > 1) group(m, 79, stonesFirst(l).slice(0, 2), toward(q, home, 1), 'fell'); }
  away(m, { bad: 1.1 });
});
