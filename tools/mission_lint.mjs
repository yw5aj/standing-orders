// Finds words in js/story missions that the sim does not know, then plays each mission untouched for a while. node tools/mission_lint.mjs [ticks=2400]
import { createGame, step, view } from '../js/sim/index.js';
import { UNITS } from '../js/sim/data.js';
const { missions } = await import('../js/story/index.js');
const W = (s) => new Set(s.split(' '));
const COND = W('any all not at flag is fired since timer tide money rescued core side dead wiped fewer linked lost keeps asleep hp idle towing flagOn well gate relay area prop left out event');
const ACT = W('say who kind ms vars x y look ask flag value goal win reason timer timerOff tide spawn order command ai keep release mute unmute sleep wake remove give hurt heal kill flagTo control p money well gate relay ruin prop propOff exit exitOff reveal wave terrain');
const SQ = W('p unit level x y tag n hpPct stance order aboard linked keep mute sleep ai aiOff label'), TR = W('id if do delay repeat times until');
const START = W('standard tide players squads wells gates relays tech flags flag props exits timers control carry'), arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
let bad = 0;
for (const m of missions) {
  const tags = new Set(), ids = new Set(), use = [], say = (w) => { bad++; console.log(`${m.id}: ${w}`); }, keys = (o, set, w) => { for (const k in o) if (!set.has(k)) say(`${w}: unknown word "${k}"`); };
  const squad = (q, w) => { keys(q, SQ, w + ' squad'); if (!UNITS[q.unit]) say(`${w}: no unit "${q.unit}"`); if (q.tag) tags.add(q.tag); };
  const cond = (c, w) => { if (!c || typeof c === 'function') return; keys(c, COND, w + ' if'); for (const q of [...arr(c.any), ...arr(c.all), ...arr(c.not)]) cond(q, w); for (const k of ['dead', 'linked', 'lost', 'keeps', 'asleep', 'idle', 'towing', 'out']) if (c[k]) use.push([c[k], w]); if (c.area && c.area.tag) use.push([c.area.tag, w]); if (c.fired) use.push(['#' + c.fired, w]); if (c.since) use.push(['#' + c.since[0], w]); };
  const act = (a, w) => { if (!a || typeof a === 'function') return; keys(a, ACT, w + ' do'); for (const q of arr(a.spawn)) squad(q, w); for (const q of arr(a.order)) if (q.tag) use.push([q.tag, w]); for (const k of ['keep', 'release', 'mute', 'unmute', 'remove', 'kill', 'flagTo']) if (a[k] && a[k] !== 'core') use.push([a[k], w]); };
  keys(m.start, START, 'start'); for (const q of arr(m.start && m.start.squads)) squad(q, 'start'); for (const c of arr(m.start && m.start.carry)) { for (const t of c.tags || []) tags.add(t); for (const q of arr(c.fallback)) squad(q, 'carry'); }
  arr(m.triggers).forEach((t, i) => { const w = t.id || 't' + i; if (ids.has(w)) say(`trigger id "${w}" used twice: only the first will ever fire`); ids.add(w); keys(t, TR, w); cond(t.if, w); cond(t.until, w); for (const a of arr(t.do)) act(a, w); });
  cond(m.win, 'win'); cond(m.lose, 'lose'); for (const g of arr(m.goals)) cond(g.if, 'goal ' + g.id);
  for (const [t, w] of use) if (t[0] === '#' ? !ids.has(t.slice(1)) : !tags.has(t)) say(`${w}: nobody is called "${t}"`);
  try { const g = createGame({ seed: 1, mission: m, players: m.players }), n = +process.argv[2] || 2400; let refused = {}; while (g.tick < n && !g.result) { step(g, []); for (const e of g.events) if (e.type === 'rejected') refused[e.cmd + ':' + e.reason] = (refused[e.cmd + ':' + e.reason] || 0) + 1; if (g.tick % 40 === 0) view(g, 0); } console.log(`${m.id}: ran ${g.tick} ticks, ${g.result ? 'ended: ' + JSON.stringify(g.result) : 'still open'}, squads ${g.squads.length}, triggers fired ${Object.keys(g.mission.fired).length}/${arr(m.triggers).length}${Object.keys(refused).length ? ', refused ' + JSON.stringify(refused) : ''}`); } catch (e) { say('crashed: ' + e.stack.split('\n').slice(0, 3).join(' ')); }
}
console.log(bad ? bad + ' problems' : 'no unknown words');
