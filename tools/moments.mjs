// node tools/moments.mjs [m9 ...]  - for the art gate: the busiest second of every mission, found by playing it with the scripts of tests/story_play.mjs. Prints JSON {m1: {busy: tick}, ...}.
import { PLANS, play } from '../tests/story_play.mjs'; import * as S from '../js/story/index.js';
const want = process.argv.slice(2), out = {};
for (const m of S.missions) {
  if (want.length && !want.includes(m.id)) continue; const script = PLANS[m.id](), at = {}; let best = -1;
  // what the eye has to sort: squads in sight, those that fight twice more, stones on their way, a question, a clock
  play(m, (v, s, g) => { if (v.tick % 20 === 0 && s > 10) { const M = v.mission || {}, q = v.squads.filter(k => k.visible !== false), n = q.length + 2 * q.filter(k => k.state === 'fight').length + 2 * (M.rain || []).length + (M.ask ? 6 : 0) + 2 * (M.timers || []).length; if (n > best) { best = n; at.busy = v.tick; } } return script(v, s, g); }, { flags: { signed: 1, seen: 1 } });
  out[m.id] = at;
}
console.log(JSON.stringify(out));
