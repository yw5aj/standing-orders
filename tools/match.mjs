// One whole headless match between two scripted players.
import { createGame, step, view, hash } from '../js/sim/index.js';
import { scriptBot } from './scriptbot.mjs';
export function playMatch({ a = 'ebb', b = 'wane', seed = 1, map = 'narrows', max = 14400, options = {}, styles = [], onTick = null, prof = null } = {}) {
  const g = createGame({ seed, map, players: [{ faction: a }, { faction: b }], options });
  if (prof) { g._prof = prof; g._nav.prof = prof; }
  const bots = [scriptBot({ seed: seed * 2 + 1, map, style: styles[0] }), scriptBot({ seed: seed * 2 + 2, map, style: styles[1] })];
  while (!g.result && g.tick < max) {
    const cmds = [];
    for (let p = 0; p < 2; p++) { const v = view(g, p); if (prof) prof.start('bot'); for (const c of bots[p].think(v)) cmds.push({ ...c, p }); if (prof) prof.stop('bot'); }
    if (prof) prof.start('step'); step(g, cmds); if (prof) prof.stop('step');
    if (onTick) onTick(g, cmds);
  }
  g._nav.prof = null;
  return g;
}
export { hash };
