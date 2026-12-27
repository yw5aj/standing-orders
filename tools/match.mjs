// One whole headless match between scripted players; `node tools/match.mjs man man normal greed 7` prints its story.
import { createGame, step, view } from '../js/sim/index.js';
import { player } from './players.mjs';
export function playMatch({ f = ['man', 'man'], styles = [], seed = 1, map, options, onTick } = {}) {
  const g = createGame({ seed, map, players: f.map((faction) => ({ faction })), options }), bots = f.map((_, i) => player({ style: styles[i], seed: seed * 10 + i }));
  while (!g.result && g.tick < 20000) { const cmds = []; bots.forEach((b, p) => { for (const c of b.think(view(g, p))) cmds.push({ ...c, p }); }); if (onTick) onTick(g, cmds, bots); step(g, cmds); }
  return g;
}
export const clock = (t) => `${Math.floor(t / 1200)}:${String(Math.floor(t / 20) % 60).padStart(2, '0')}`;
if (process.argv[1] && process.argv[1].endsWith('match.mjs')) {
  const [, , a = 'man', b = 'man', sa = 'normal', sb = 'normal', seed = 1] = process.argv, L = [], rej = {}, T = clock;
  const g = playMatch({ f: [a, b], styles: [sa, sb], seed: +seed, onTick: (g, cmds, bots) => {
    for (const c of cmds) if (g.tick < 1600 && c.type !== 'buy') L.push(`${T(g.tick)} P${c.p} ${c.type} ${c.star || c.squad || (c.squads || []).length || c.act || ''}`);
    for (const q of g.pend) if (q.e.tick === g.tick && !q.said && ['squadLost', 'starIn', 'starOut', 'hookOn', 'hookOff', 'coreOut', 'cutOff', 'tookBack', 'winchStop'].includes(q.e.type)) { q.said = 1; const e = q.e; L.push(`${T(g.tick)}    ${e.type} owner ${e.owner} ${e.unit || e.mass || e.why || ''}`); }
    for (const I of g.inbox) for (const e of I) if (e.type === 'rejected') rej[e.cmd + ':' + e.reason] = (rej[e.cmd + ':' + e.reason] || 0) + 1;
    if (g.tick % 600 === 0) L.push(`${T(g.tick)} ---- power ${g.rec.power[g.rec.power.length - 1].slice(1)}  mass ${g.players.map((q) => q.pulled.reduce((s, z) => s + z.mass, 0))}  grip ${g.cores.map((c) => Math.round(c.grip / 20))}  money ${g.players.map((q) => Math.round(q.money / 100))} guess ${T(Math.max(0, g.players[0].guess.a))}-${T(g.players[0].guess.b)} ${bots.map((q) => q.mode)}`);
  } });
  console.log(L.join('\n')); const r = g.result, z = r.record; console.log(JSON.stringify({ winner: r.winner, reason: r.reason, apparent: r.apparent, end: T(g.tick), door: z.doorTick && T(z.doorTick), first: T(z.firstShot), hooks: z.hooks }), rej, g.players.map((q) => q.orders));
}
