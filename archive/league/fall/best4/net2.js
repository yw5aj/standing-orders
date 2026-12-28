// D2 THE NET, richer: with setting 400 the army is full by 2:30 and money piles up (1500 to 2500 unused in the long games). Then a squad costs only the seconds of building it: so trade, all the time, the bolder the more money lies there.
import { make, group, mark, ropes, late, guard, away, finish, berth, near, dist, toward, unlast, stonesFirst, covered, calm, clamp, sec, sum } from './lib.js';
export const netPlan = (K = {}) => (m) => {
  const { t, live, home, me } = m, nA = live.filter((s) => s.unit === 'anchor').length, rich = K.rich === false ? 0 : clamp((me.money - 200) / 600, 0, 1); m.buy({ shard: 3.2, needle: 2.4, stone: 2, anchor: nA < (live.length > 6 ? 3 : 2) ? 2 : 0.1 }); m.chores(berth(m, 7)); unlast(m);
  if (guard(m)) return; late(m); if (K.house && t > sec(200) && m.rival && m.v.players[m.rival.owner].faction === 'man' && !(m.v.tide && t > m.v.tide.from && m.v.tide.mine < m.v.tide.his)) { const L = m.fit.filter((s) => near(s, home, 11)).sort((a, b) => (b.unit === 'stone') - (a.unit === 'stone') || a.id - b.id).slice(0, K.house); m.fit = m.fit.filter((s) => !L.includes(s)); } // dark pickets come round the side: so many never leave
  ropes(m, { reach: K.reach || 20, lines: K.lines || (live.length > 5 ? 3 : 2) }); if (finish(m, { odds: (K.odds || 1.5) - 0.35 * rich, from: (K.from || 200) - 80 * rich })) return;
  const ripe = (f) => m.stars.some((q) => q.state === 'winched' && q.by !== m.p && near(q, f, 4.5) && q.prog > (q.progMax || 1) * 0.3);
  for (let band = 0; band < 3; band++) {
    const l = calm(m), anc = l.filter((s) => s.unit === 'anchor').sort((a, b) => b.hp - a.hp)[0], rest = l.filter((s) => s !== anc && s.unit !== 'anchor'); if (rest.length < 2) break;
    const c = anc || rest[0], big = rich > 0.5 && !band ? 2 : 0, g = [c, ...rest.filter((s) => s !== c).sort((a, b) => dist(a, c) - dist(b, c)).slice(0, (anc ? 3 : 2) + big)];
    const b = mark(m, g, { tiedOnly: true, ok: ripe, odds: 1.2 + 0.5 * rich, least: 35 }) || mark(m, g, { ok: (f) => rich > 0.3 || f.unit === 'tug' || f.unit === 'flagship' || f.unit === 'root', odds: 0.9 + 0.5 * rich, least: 45 });
    if (b) group(m, 82, g, b.at, 'net'); else break;
  }
  if (m.left > 90) { const l = calm(m), q = m.stars.filter((x) => (x.land || (x.prog > (x.progMax || 1) * 0.5 && x.mass >= 4)) && x.by !== m.p && !x.sent && m.foeAt(x, 8, 260) < 60 && dist(x, home) < 50 && !covered(m, x) && m.mayPull(x.mass, !!x.land)).sort((a, b) => b.mass - a.mass)[0]; if (q && l.length > 1) group(m, 79, stonesFirst(l).slice(0, K.fell || 2), toward(q, home, 1), 'fell'); }
  away(m, { bad: 1.1 - 0.5 * rich });
};
export const createBot = make('net2', { floor: 90 }, netPlan());
