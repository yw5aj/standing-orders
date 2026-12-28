// node tools/play.mjs A B [n=20] [seed0=1] [touchA=30] [touchB=30]   sides are swapped every other match. --json one line per match, --watch SEED minute by minute
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { resolve } from 'node:path';
import { Sim, DT } from '../js/sim.js'; import { View } from '../js/view.js';
const load = async n => (await import(n.includes('/') ? resolve(n) : `../js/bots/${n}.js`)).default;
export async function match(a, b, seed, { ta = 30, tb = 30, watch } = {}) {
  const swap = seed % 2, N = swap ? [b, a] : [a, b], T = swap ? [tb, ta] : [ta, tb]; const s = new Sim(seed), V = [0, 1].map(p => new View(s, p, T[p])), Bt = []; for (const n of N) Bt.push(new (await load(n))());
  while (s.winner < 0 && s.t < 1800) { s.step(); for (let p = 0; p < 2; p++) if (s.tick % 5 === 0) { V[p].refresh(); Bt[p].think(V[p]); } if (watch && s.tick % 150 === 0) watch(s, N); }
  const S = s.log.series, lead = S.filter(r => r[0] > 60).map(r => r[1] / (r[1] + r[2])); let ch = 0, side = 0; for (const x of lead) { const n = x > .53 ? 1 : x < .47 ? -1 : 0; if (n && side && n !== side) ch++; if (n) side = n; }
  const h = lead[lead.length >> 1] > .5 ? 0 : 1; let dec = s.t; for (let i = S.length - 1; i >= 0; i--) { const x = S[i][1] / (S[i][1] + S[i][2]); if ((s.winner ? 1 - x : x) < .55) { dec = S[i][0]; break; } }
  const mins = new Map(); for (const [k, q] of s.log.heat) { if (q < 25) continue; const [m, x, y] = k.split(':').map(Number); if (!mins.has(m)) mins.set(m, []); mins.get(m).push([x * 229, y * 206]); }
  let two = 0, tot = 0; for (let m = 3; m < s.t / 60 - 1; m++) { tot++; const L = mins.get(m) || []; if (L.some(a => L.some(b => Math.abs(a[0] - b[0]) > 915 || Math.abs(a[1] - b[1]) > 824))) two++; }
  const who = p => swap ? 1 - p : p, idle = p => Math.max(...S.filter(r => r[0] > 60).map(r => r[3 + p] / r[5 + p])), hk = p => s.log.kills.filter(k => k[3] === p && k[4] === 'hauler').length, idx = p => (swap ? 1 - p : p);
  return { seed, w: who(s.winner), t: Math.round(s.t), end: s.end, ch, half: who(h), dec, two, tot, idle: [idle(idx(0)), idle(idx(1))], hk: [hk(idx(0)), hk(idx(1))], earned: [s.P[idx(0)].earned, s.P[idx(1)].earned].map(Math.round), lost: [s.P[idx(0)].lost, s.P[idx(1)].lost], touch: [V[idx(0)].used, V[idx(1)].used].map(x => +(x / s.t * 60).toFixed(1)), max: Math.max(...S.map(r => Math.max(r[1], r[2]))) };
}
if (!isMainThread) { const o = []; for (const s of workerData.seeds) o.push(await match(workerData.a, workerData.b, s, workerData.o)); parentPort.postMessage(o); }
else if (process.argv[1]?.endsWith('play.mjs')) {
  const f = process.argv.slice(2).filter(x => !x.startsWith('--')), [a, b, n = 20, s0 = 1, ta = 30, tb = 30] = f, o = { ta: +ta, tb: +tb };
  if (process.argv.includes('--watch')) { const m = await match(a, b, +s0, { ...o, watch: (s, N) => { const c = p => { const q = {}; for (const u of s.U) if (u.p === p) q[u.k] = (q[u.k] || 0) + 1; return `${N[p]} $${s.P[p].money | 0}/${s.P[p].earned | 0} hp${s.P[p].home.hp | 0} ` + ['hauler', 'post', 'line', 'gun', 'raider', 'eye'].map(k => k[0] + (q[k] || 0)).join(' ') + ' ' + s.P[p].groups.filter(g => g.us.length).map(g => `[${g.g}:${g.us.length} ${g.o.type}${g.flee ? '!' : ''}${g.fight ? '*' : ''} ${g.cx | 0},${g.cy | 0}>${g.o.x | 0},${g.o.y | 0}]`).join(''); }; console.log((s.t | 0) + 's', s.worth(0), s.worth(1), '\n  ', c(0), '\n  ', c(1)); } }); console.log(m); }
  else {
    const seeds = Array.from({ length: +n }, (_, i) => +s0 + i), W = [seeds.filter((_, i) => i % 4 < 2), seeds.filter((_, i) => i % 4 >= 2)].filter(x => x.length);
    const r = (await Promise.all(W.map(seeds => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { a, b, seeds, o } }); w.on('message', ok); w.on('error', no); })))).flat().sort((x, y) => x.seed - y.seed);
    if (process.argv.includes('--json')) r.forEach(x => console.log(JSON.stringify(x))); const N = r.length, av = f => r.reduce((s, x) => s + f(x), 0) / N, pc = x => Math.round(x * 100) + '%', med = L => L.sort((x, y) => x - y)[L.length >> 1];
    console.log(`${a} v ${b}: ${r.filter(x => x.w === 0).length} of ${N} | min ${(med(r.map(x => x.t)) / 60).toFixed(1)} [${(Math.min(...r.map(x => x.t)) / 60).toFixed(1)}-${(Math.max(...r.map(x => x.t)) / 60).toFixed(1)}] net ${r.filter(x => x.end === 'net').length} | lead changes in ${pc(av(x => x.ch > 0))}, half leader wins ${pc(av(x => x.half === x.w))}, decided ${(med(r.map(x => x.dec)) / 60).toFixed(1)} | 2+ places ${pc(r.reduce((s, x) => s + x.two, 0) / Math.max(1, r.reduce((s, x) => s + x.tot, 0)))} | idle max ${av(x => x.idle[0]).toFixed(2)}/${av(x => x.idle[1]).toFixed(2)} | haulers lost ${av(x => x.hk[0]).toFixed(1)}/${av(x => x.hk[1]).toFixed(1)} | earned ${av(x => x.earned[0]) | 0}/${av(x => x.earned[1]) | 0} | touches ${av(x => x.touch[0]).toFixed(0)}/${av(x => x.touch[1]).toFixed(0)}`);
  }
}
