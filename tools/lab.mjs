// Small experiments shared by tests and tuning: open field duels, marches, a big battle.
import { createGame, step } from '../js/sim/index.js';
import { UNITS, ROSTER, C } from '../js/sim/data.js';
export const cell = (v) => Math.round(v * C);
const FIELD = { id: 'field', w: 64, h: 40, terrain: (() => { const t = new Uint8Array(64 * 40); for (let i = 0; i < t.length; i++) { const x = i % 64, y = (i / 64) | 0; if (!x || !y || x === 63 || y === 39) t[i] = 2; } return t; })(), wells: [], gates: [], centre: null, starts: [{ x: cell(4), y: cell(20) }, { x: cell(60), y: cell(20) }], relays: [], techSites: [[], []], sym: 'none' };
export function field(facA, facB, squads, options = {}, seed = 1) {
  return createGame({ seed, players: [{ faction: facA }, { faction: facB }], mission: { id: 'lab', map: FIELD, options: { link: false, light: false, strike: false, tech: false, endgame: false, ...options }, start: { tide: { live: false }, squads } } });
}
export const left = (g, p) => g.squads.reduce((a, s) => a + (s.p === p ? s.units.reduce((b, u) => b + u.hp, 0) : 0), 0);
// two squads walk into each other; returns seconds from first shot to the end
export function duel(a, b, opt = {}, seed = 1) {
  const g = field(UNITS[a].faction, UNITS[b].faction, [{ p: 0, unit: a, x: cell(24), y: cell(20) }, { p: 1, unit: b, x: cell(40), y: cell(20) }], { fear: false, ...opt }, seed);
  const go = (p, x) => ({ p, type: 'move', squad: 'all', path: [{ x: cell(x), y: cell(20) }] });
  let first = 0; const h0 = [left(g, 0), left(g, 1)];
  for (let i = 0; i < 1600; i++) {
    step(g, i === 0 ? [go(0, 32), go(1, 32)] : []);
    if (!first && g.events.some((e) => e.type === 'shot')) first = g.tick;
    const n = [0, 1].map((p) => g.squads.filter((s) => s.p === p).length);
    if (!n[0] || !n[1]) return { win: n[0] ? 0 : n[1] ? 1 : -1, sec: (g.tick - first) / 20, hp: Math.round(100 * Math.max(left(g, 0) / h0[0], left(g, 1) / h0[1])), g };
  }
  return { win: -2, sec: 80, hp: 0, g };
}
export function battle(perSide = 5, opt = {}) {
  const sq = [], A = ['slinger', 'warden', 'slinger', 'warden', 'caller'], B = ['tinder', 'thrower', 'tinder', 'thrower', 'hulk'];
  for (let i = 0; i < perSide; i++) { sq.push({ p: 0, unit: A[i], level: 2, x: cell(20), y: cell(8 + i * 6) }, { p: 1, unit: B[i], level: 2, x: cell(44), y: cell(8 + i * 6) }); }
  return field('ebb', 'wane', sq, opt);
}
export { ROSTER, UNITS };
