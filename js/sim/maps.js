// Fields: circles full of dead stars. Every seat sees the same field, turned.
import { D, CORE } from './data.js';
import { isqrt } from './fx.js';
// one seat's share of the stars: [kind, x, y] in cells, seat at the left (-38, 0). Everything is turned for the others.
const HOME = [['iron', -34, 6], ['iron', -34, -6], ['white', -27, 1]];
const MAPS_ = {
  pair: { seats: 2, share: [...HOME, ['neutron', -2, 5], ['neutron', -15, -9], ['white', -20, 17], ['white', -19, -19], ['white', -14, 2],
    ['iron', -27, 13], ['iron', -28, -13], ['iron', -10, 24], ['iron', -8, -27], ['iron', -6, 18]] },
  ring: { seats: 2, share: [...HOME, ['neutron', -4, 3.5], ['neutron', -17, 8], ['white', -21, -14], ['white', -10, -21], ['white', -8, -5],
    ['iron', -26, 13], ['iron', -28, -14], ['iron', -18, 23], ['iron', -14, -31], ['iron', -7, 14]] },
  bridge: { seats: 2, share: [...HOME, ['neutron', 0.5, 5.5], ['neutron', -15, -4], ['white', -22, 14], ['white', -21, -13], ['white', -6, -17],
    ['iron', -28, 13], ['iron', -29, -12], ['iron', -14, 26], ['iron', -13, -27], ['iron', -11, 14]] },
  three: { seats: 3, share: [...HOME, ['neutron', -7, 0], ['white', -21, 15], ['white', -20, -10], ['white', -13, 25],
    ['iron', -28, 12], ['iron', -29, -11], ['iron', -14, 9], ['iron', -7, -11], ['iron', -34, 20]] },
};
// The fourth star of every share is the heavy one beside the lamp. The others' stand 9 to 12 cells away: in sight of each other from the first minute.
export const SKIRMISH_MAPS = ['pair', 'ring', 'bridge', 'three'];
export const MAPS = Object.keys(MAPS_);
const turn = (seats, i, x, y) => { // by 180 or 120 degrees, in integers
  if (seats === 2) return i ? [-x, -y] : [x, y];
  const c = [1024, -512, -512][i], s = [0, 887, -887][i];
  return [Math.round((x * c - y * s) / 1024), Math.round((x * s + y * c) / 1024)];
};
export function getMap(id) {
  if (id && typeof id === 'object') return id;
  const m = MAPS_[id]; if (!m) throw new Error('unknown map ' + id);
  const cores = [], stars = [];
  for (let i = 0; i < m.seats; i++) {
    const [x, y] = turn(m.seats, i, -CORE.at, 0); cores.push({ x, y });
    m.share.forEach(([kind, a, b], k) => { const [u, v] = turn(m.seats, i, D(a), D(b)); stars.push({ kind, x: u, y: v, home: k < 3 ? i : -1 }); });
  }
  return { id, seats: m.seats, cores, stars };
}
export { isqrt };
