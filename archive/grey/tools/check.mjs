// node tools/check.mjs   small physical experiments: is anything grossly broken? No verdict on fun.
import { Sim, CFG, dist } from '../js/sim.js'; import { match } from './play.mjs';
const bare = seed => { const s = new Sim(seed); s.U = s.U.filter(u => u.k === 'home'); s.byId = new Map(s.U.map(u => [u.id, u])); return s; };
const put = (s, p, g, list, x, y, o) => { let i = 0; for (const k in list) for (let n = 0; n < list[k]; n++, i++) { const u = s.add(p, k, x + (i % 6) * 26 - 65, y + (i / 6 | 0) * 26); u.g = g; } const G = s.P[p].groups[g]; G.x = G.cx = x; G.y = G.cy = y; G.o = { n: 99, ...o }; };
const left = (s, p) => s.U.filter(u => u.p === p && u.d.sp && u.d.dmg).reduce((a, u) => a + u.d.cost * u.hp / u.d.hp, 0);
function duel(A, B, { ready = 0, n = 20, gap = 700, at = [2450, 550] } = {}) { let w = 0, l = 0, r = 0; for (let i = 0; i < n; i++) { const s = bare(i + 1), y = at[1]; put(s, 0, 0, A, at[0] - gap / 2, y, { type: 'hold', x: at[0] - gap / 2, y }); for (let k = 0; k < ready * 5; k++) s.step(); put(s, 1, 0, B, at[0] + gap / 2, y, { type: 'hold', x: at[0] - gap / 2, y }); for (let k = 0; k < 600 && left(s, 0) && left(s, 1); k++) s.step(); if (left(s, 0) > left(s, 1)) w++; l += left(s, 0); r += left(s, 1); } return `${w}/${n}  cost left ${l / n | 0} : ${r / n | 0}`; }
const say = (a, b) => console.log(a.padEnd(66), b);
say('6 lines v 6 lines, one waits', duel({ line: 6 }, { line: 6 }));
say('4 guns DUG IN +1 eye +3 lines (940) v 9 lines (900)', duel({ gun: 4, eye: 1, line: 3 }, { line: 9 }, { ready: 6 }));
say('same v 14 lines (1400)', duel({ gun: 4, eye: 1, line: 3 }, { line: 14 }, { ready: 6 }));
say('same v 18 lines (1800)', duel({ gun: 4, eye: 1, line: 3 }, { line: 18 }, { ready: 6 }));
say('4 guns dug in, no eye, 3 lines v 14 lines', duel({ gun: 4, line: 3 }, { line: 14 }, { ready: 6 }));
say('4 guns caught moving v 6 lines (equal cost, at 250 u)', duel({ gun: 4 }, { line: 6 }, { gap: 250 }));
say('4 guns dug in alone v 10 raiders (equal cost)', duel({ gun: 4 }, { raider: 10 }, { ready: 6 }));
say('6 lines v 10 raiders (equal cost)', duel({ line: 6 }, { raider: 10 }));
// raid of 3 on the second field of side 1, worked by 8; the answer stands 700 u away at the near field
function raid(i, dly, on) { const s = new Sim(i + 1), f = s.F[3], po = s.add(1, 'post', ...s.postXY(1, f)); po.f = 3; for (let k = 0; k < 8; k++) { const u = s.add(1, 'hauler', f.x, f.y); u.f = 3; }
  if (on) put(s, 0, 1, { raider: 3 }, f.x - 700, f.y + 250, { type: 'raid', x: f.x, y: f.y }); put(s, 1, 0, { line: 4 }, 4960, 500, { type: 'hold', x: 4960, y: 500 });
  let done = 0; for (let t = 0; t < 60 * 5; t++) { s.step(); if (s.t >= dly + 4 && !done) { done = 1; s.cmd(1, { type: 'group', g: 0, o: { type: 'hold', x: f.x, y: f.y } }); }
    if (on && s.t > 6 && s.P[0].groups[1].us.length && s.U.some(u => u.p === 1 && u.k === 'line' && dist(u.x, u.y, f.x, f.y) < 330) && !s.ran) { s.ran = 1; s.cmd(0, { type: 'group', g: 1, o: { type: 'go', x: 3300, y: 1000 } }); } }
  return [s.P[1].earned, s.P[0].killed, s.P[0].lost]; }
for (const [name, dly] of [['unanswered', 1e9], ['answered at once by 4 lines', 0], ['answered after 6 s', 6], ['answered after 12 s', 12]]) { let pay = 0, k = 0, m = 0, c = 0; const N = 40; for (let i = 0; i < N; i++) { const [e0] = raid(i, 1e9, false), [e1, kill, cost] = raid(i, dly, true); if (kill + e0 - e1 > cost) pay++; k += kill; m += e0 - e1; c += cost; } say(`raid of 3 (180), 60 s, leaves when lines are near (order from home), ${name}`, `pays ${pay}/${N}  killed ${k / N | 0} income lost ${m / N | 0} cost ${c / N | 0}`); }
{ const s = bare(1); put(s, 0, 0, { line: 8 }, 380, 1150, { type: 'go', x: 5120, y: 500 }); s.P[1].home.d = { ...s.P[1].home.d, dmg: 0 }; while (s.P[0].groups[0].x < 4900 && s.t < 200) s.step(); say('a body from home to home', s.t.toFixed(0) + ' s'); say('light home to home', (dist(...CFG.homes[0], ...CFG.homes[1]) / CFG.c).toFixed(1) + ' s'); }
{ const s = bare(1); put(s, 0, 0, { line: 2 }, 4000, 700, { type: 'hold', x: 4000, y: 700 }); s.step(); s.cmd(0, { type: 'group', g: 0, o: { type: 'go', x: 3000, y: 300 } }); const t0 = s.t; while (s.P[0].groups[0].o.type === 'hold') s.step(); say('order to 3650 u away arrives after', (s.t - t0).toFixed(1) + ' s'); }
{ const a = JSON.stringify(await match('bodyside', 'onebody', 5)), b = JSON.stringify(await match('bodyside', 'onebody', 5)); say('same seed, same match', a === b ? 'yes' : 'NO'); }
