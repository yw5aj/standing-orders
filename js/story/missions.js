// The campaign, in order. Grammar of a mission: top of js/sim/mission.js. Fields the UI reads: docs/world/story_needs.md.
import m1 from './m1.js';
import m2 from './m2.js';
import m3 from './m3.js';
import m4 from './m4.js';
import m5 from './m5.js';
import m6 from './m6.js';
import m7 from './m7.js';
import m8 from './m8.js';
import m9 from './m9.js';
import { aboard } from './kit.js';
export const missions = [m1, m2, m3, m4, m5, m6, m7, m8, m9].map(aboard);
// labels: tag -> i18n key of the name the story gives a squad
for (const m of missions) { m.labels = {}; for (const t in m.names || {}) m.labels[t] = `story.label.${m.names[t]}`; }
// the UI looks a goal's words up as story.<mission>.goal_<id>
const word = (d, k) => k.split('.').reduce((o, q) => o && o[q], d);
export const withGoals = (d) => { for (const m of missions) for (const g of m.goals || []) d.story[m.id]['goal_' + g.id] = word(d, g.key); return d; };
export default missions;
