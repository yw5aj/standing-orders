// How each people starts a skirmish: its two squads and its own first move. Missions set their own starts and never come here.
import { UNITS, ECON, D } from './data.js';
import { spawnSquad, newStruct } from './core.js';
import { putFlag } from './light.js';

export const OPENING = {
  // The Swell: a transport and the caster it can drop on somebody's tugs, on a rising river
  ebb: { squads: [['ferry', 1], ['caller', 1]] },
  // Wheatport: one old flagship with the flag already aboard, a gun line, and the fullest purse (ECON.start)
  wane: { squads: [['hulk', 2], ['thrower', 1]], flag: 0 },
  // The Reef: ranged and fast, and a third beacon already growing (map.relays, own third place), so the net opens a second line
  chord: { squads: [['arbalest', 1], ['glider', 1]], beacon: 2 },
};
export function openGame(g, p, s, kit) { // kit = own list of unit ids, replaces the opening
  const side = s.x < g.map.w * 128 ? 1 : -1, O = OPENING[g.players[p].faction], own = (kit ? kit.map((u) => [u, 1]) : O.squads).slice(0, ECON.maxSquads);
  const born = own.map(([u, level], k) => spawnSquad(g, p, u, level, s.x + side * D(4), s.y + side * (k * D(4) - D(2))));
  if (kit) return;
  if (O.flag !== undefined && g.opt.light) putFlag(g, p, born[O.flag].id);
  const half = g.map.relays.length >> 1;
  if (O.beacon !== undefined && g.map.sym !== 'none' && O.beacon < half) { const r = g.map.relays[p * half + O.beacon]; newStruct(g, 'relay', p, r.x, r.y, { done: false }); }
}
export { UNITS };
