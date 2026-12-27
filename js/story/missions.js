// The campaign, in order. Each mission is a sim object (grammar: top of js/sim/mission.js) plus the fields the UI reads (docs/INTERFACES.md, "Story contract").
import m1 from './m1.js';
import m2 from './m2.js';
import m3 from './m3.js';
import m4 from './m4.js';
import m5 from './m5.js';
import m6 from './m6.js';
import m7 from './m7.js';
import m8 from './m8.js';
import m9 from './m9.js';
// Every squad carries the name the story gives it (names: tag -> story.label.*; foe: what the other side is called). mission.labels has them all by tag.
for (const m of [m1, m2, m3, m4, m5, m6, m7, m8, m9]) {
  m.labels = {};
  const name = (q) => { const n = (m.names && m.names[q.tag]) || (q.p === 1 ? m.foe : ''); if (!n) return; q.label = `story.label.${n}`; if (q.tag) m.labels[q.tag] = q.label; };
  const walk = (x) => { if (!x || typeof x !== 'object') return; if (x.unit && x.p !== undefined) { name(x); return; } for (const k in x) if (k !== 'labels') walk(x[k]); };
  walk(m.start); walk(m.triggers); for (const t in m.names) m.labels[t] ||= `story.label.${m.names[t]}`;
}
export const missions = [m1, m2, m3, m4, m5, m6, m7, m8, m9];
export default missions;
