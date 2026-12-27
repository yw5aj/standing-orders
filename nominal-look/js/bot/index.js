// The computer players of All Nominal: three hands on the lever, four characters, three levels. They see only view().
import { Mind, PERSONAS, NASTY, LEVELS } from './mind.js';
import { man } from './man.js';
import { slow } from './slow.js';
import { fall } from './fall.js';
const PLAY = { man, slow, fall };
export { PERSONAS, NASTY, LEVELS };
/** {faction, level: 1|2|3, persona: greedy|careful|spiteful|trusting (or style; default by seed), seed, apm} */
export function createBot(o = {}) {
  const m = new Mind(o);
  return { think: (v) => m.think(v, PLAY[v.me.faction] || PLAY[o.faction] || man), persona: m.persona, style: m.persona, level: m.level, faction: o.faction, debug: () => m };
}
