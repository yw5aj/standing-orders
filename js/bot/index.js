// The computer players of All Nominal: three hands on the lever, three characters, three levels. They see only view().
import { Mind, PERSONAS, NASTY, LEVELS, OPENINGS } from './mind.js';
import { man } from './man.js';
import { slow } from './slow.js';
import { fall } from './fall.js';
const PLAY = { man, slow, fall };
export { PERSONAS, NASTY, LEVELS, OPENINGS };
/** {faction, level: 1|2|3 (4 = for test tables), persona: greedy|careful|thief (or style; default by seed), seed, apm} */
export function createBot(o = {}) {
  const m = new Mind(o);
  return { due: (t) => m.due(t), flush: (t) => m.flush(t), think: (v) => m.think(v, PLAY[v.me.faction] || PLAY[o.faction] || man), persona: m.persona, opening: m.opening, style: m.persona, level: m.level, faction: o.faction, debug: () => m };
}
