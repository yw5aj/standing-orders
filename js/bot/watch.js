// Bot matches to watch. A demo is a recipe (map, seed, two bots); playing it again gives the same match, tick for tick.
// Seeds and order of thought are those of tools/balance.mjs. No clock and no Math.random here.
import { createGame, step as tick, view, hash } from '../sim/index.js';
import { createBot } from './index.js';

export function watch(demo) {
  const game = createGame({ seed: demo.seed, map: demo.map, players: demo.players.map((p) => ({ faction: p.faction, controller: 'bot' })) });
  const bots = demo.players.map((p, i) => createBot({ faction: p.faction, level: p.level || 3, style: p.style, seed: demo.seed * 2 + i }));
  return {
    game, bots,
    /** Both bots think, then one tick (1/20 s). Returns the orders just given; does nothing once the match is over. */
    step() {
      if (game.result) return [];
      const out = [];
      for (let p = 0; p < 2; p++) for (const c of bots[p].think(view(game, p))) out.push({ ...c, p });
      tick(game, out);
      return out;
    },
    view: (p) => view(game, p),
    get over() { return !!game.result; },
    /** Checksum of the state now; at the end it must equal demo.sum. */
    sum: () => hash(game),
  };
}
/** Run to the end without pictures: what the tests and the UI's self-check compare with the demo. */
export function replay(demo, onTick) {
  const w = watch(demo);
  while (!w.over && w.game.tick < 16000) { const orders = w.step(); if (onTick) onTick(w.game, orders); }
  return { ticks: w.game.tick, winner: w.game.result ? w.game.result.winner : -1, reason: w.game.result ? w.game.result.reason : 'time', sum: w.sum() };
}
