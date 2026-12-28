// A 开局砸家 THE DIVE: the first order of the match throws all four at his core, against the Slow round the side (their body stands in the middle). Nobody goes home hurt, whoever is bought goes after them.
// If it has not worked it is called off and an ordinary game takes over.
import { make, group, ropes, near, dist, toward, sec, worth } from './lib.js';
import { fistPlan } from './fist.js';
export const divePlan = (after = fistPlan, K = {}) => (m) => {
  const { t, live, rival: r, home } = m; if (!r) return after(m); const f = m.v.players[r.owner].faction, side = f === 'slow' || (K.side && f === 'man');
  if (!m.over) { const there = m.ourAt(r, 9), way = live.some((s) => /^dive|^side/.test(m.job(s).sig) && t - m.job(s).at < 420 && !near(s, r, 9) && s.state === 'fly'), low = r.grip < r.gripMax * 0.5;
    m.over = (t > sec(40) && there < 60 && !way && r.grip > r.gripMax * 0.55) || (t > sec(110) && !low && !(K.press && m.power > m.foePower(r.owner) * 1.05)) || t > sec(200); if (m.over && m.told) m.want(99, { type: 'care', on: true }); }
  if (m.over) return after(m);
  if (!m.told && t > sec(3) && live.every((s) => s.state === 'fly' || (K.anchor && s.unit === 'anchor'))) { m.told = true; m.want(94, { type: 'care', on: false }); } // not before: an order on its way to a squad makes the whole group 'busy'
  m.buy({ shard: 3, stone: 2 }, K.buy || ['shard', 'shard', 'stone']); const men = m.idle.filter((s) => !near(s, r, 6) && s.hp > s.hpMax * 0.25 && !(K.anchor && s.unit === 'anchor')), alone = K.single && t < sec(K.single) ? 1 : 2;
  if (K.anchor && t > sec(K.anchor)) { const keep = m.fit; m.fit = m.fit.filter((s) => s.unit === 'anchor'); const d = m.down; m.down = d.filter((s) => s.unit === 'anchor'); ropes(m, { reach: 14, lines: 1 }); m.fit = keep; m.down = d; }
  const post = { x: (r.y - home.y) * 0.29, y: (r.x - home.x) * 0.29 }; // 22 cells beside the lamp, 44 from either core
  if (side && !m.gone1) { const seen = [...m.foes.values()].filter((q) => q.owner === r.owner), away = seen.filter((q) => dist(q, r) > 15).reduce((a, q) => a + worth(q), 0), here = men.filter((s) => dist(s, r) <= 50); // on the stop beside the lamp there is time to look: is their body in the middle, or at home?
    if (here.length > 1) { m.gone1 = true; if (K.look !== false && away < 150) { m.over = true; if (m.told) m.want(99, { type: 'care', on: true }); return after(m); } } }
  if (side) { const start = men.filter((s) => dist(s, r) > 50), go = men.filter((s) => dist(s, r) <= 50); if (start.length && (t < 30 || start.length >= alone || r.grip < r.gripMax * 0.8)) group(m, 95, start, post, 'side'); if (go.length && (go.length >= alone || r.grip < r.gripMax * 0.8)) group(m, 96, go, toward(r, home, 2), 'dive'); return; }
  if (t < 30 ? men.length : men.length >= alone || (men.length && r.grip < r.gripMax * 0.7)) group(m, 95, men, toward(r, home, K.near || 2.5), 'dive');
};
export const createBot = make('dive', { floor: 100 }, divePlan());
