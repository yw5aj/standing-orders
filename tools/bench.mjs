// Real speed of the headless game. node tools/bench.mjs [matches=16] [--map narrows] [--units stance]
// Full matches between scripted players (tools/scriptbot.mjs): sim step + two view() + two think() per tick.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { PerformanceObserver } from 'node:perf_hooks';
import os from 'node:os';
import { createGame, step, view } from '../js/sim/index.js';
import { scriptBot } from './scriptbot.mjs';

const PAIRS = [['ebb', 'wane'], ['ebb', 'chord'], ['wane', 'chord'], ['wane', 'ebb'], ['chord', 'ebb'], ['chord', 'wane']];
const job = (i) => ({ a: PAIRS[i % 6][0], b: PAIRS[i % 6][1], seed: 100 + i });
class Prof { // exclusive time per section; a nested section is not counted twice
  constructor() { this.t = {}; this.stack = []; this.at = 0; }
  start(k) { const n = performance.now(); if (this.stack.length) this.t[this.stack[this.stack.length - 1]] += n - this.at; this.t[k] ??= 0; this.stack.push(k); this.at = n; }
  stop() { const n = performance.now(); this.t[this.stack.pop()] += n - this.at; this.at = n; }
}
function play({ a, b, seed }, map, units, prof, steps) {
  const g = createGame({ seed, map, players: [{ faction: a }, { faction: b }], options: { units } }); g._prof = prof; g._nav.prof = prof;
  const bots = [scriptBot({ seed: seed * 2 + 1, map }), scriptBot({ seed: seed * 2 + 2, map })]; let sim = 0, seen = 0, think = 0, bodies = 0;
  while (!g.result && g.tick < 14400) {
    const c = [];
    for (let p = 0; p < 2; p++) { const t0 = performance.now(), v = view(g, p), t1 = performance.now(); for (const q of bots[p].think(v)) c.push({ ...q, p }); seen += t1 - t0; think += performance.now() - t1; }
    if (prof) prof.start('other step work'); const t = performance.now(); step(g, c); const d = performance.now() - t; if (prof) prof.stop(); sim += d; bodies += g._un.size; if (steps) steps.push(d);
  }
  g._nav.prof = null; return { ticks: g.tick, sim, seen, think, bodies };
}
if (!isMainThread) {
  const { map, units, me, of, n } = workerData; for (let i = 0; i < 3; i++) play(job(i), map, units); // warm
  parentPort.postMessage('ready'); parentPort.once('message', () => { let ticks = 0, k = 0; for (let i = me; i < n; i += of) { ticks += play(job(i), map, units).ticks; k++; } parentPort.postMessage({ ticks, k }); });
} else {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const n = parseInt(process.argv[2], 10) || 16, map = arg('map', 'narrows'), units = arg('units', 'stance'), load = () => os.loadavg().map((x) => x.toFixed(2)).join(' '), f = (x, k = 3) => x.toFixed(k);
  let gcs = 0, gcMs = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) { gcs++; gcMs += e.duration; } }).observe({ entryTypes: ['gc'] });
  console.log(`${os.cpus()[0].model}, ${os.cpus().length} cpus, node ${process.version}, map ${map}, units ${units}\nload average before: ${load()}`);
  for (let i = 0; i < 3; i++) play(job(i), map, units); // warm up the compiler
  const steps = []; let ticks = 0, sim = 0, seen = 0, think = 0, bodies = 0; await new Promise((r) => setTimeout(r, 0)); gcs = gcMs = 0; const t0 = performance.now(), cpu0 = process.cpuUsage();
  for (let i = 0; i < n; i++) { const r = play(job(i), map, units, null, steps); ticks += r.ticks; sim += r.sim; seen += r.seen; think += r.think; bodies += r.bodies; }
  const wall = performance.now() - t0, cu = process.cpuUsage(cpu0), cpu = (cu.user + cu.system) / 1000; await new Promise((r) => setTimeout(r, 5)); steps.sort((a, b) => a - b); const q = (p) => steps[Math.min(steps.length - 1, Math.floor(steps.length * p))];
  console.log(`\n1 process: ${n} full matches, ${ticks} steps (${f(ticks / n / 1200, 2)} game minutes each), ${f(bodies / ticks, 0)} units on the field on average`);
  console.log(`step():  mean ${f(sim / ticks)} ms   p50 ${f(q(0.5))}   p99 ${f(q(0.99))}   max ${f(q(1), 1)}   -> ${Math.round(1000 * ticks / sim)} steps/s`);
  console.log(`with 2 view() (${f(seen / ticks / 2)} ms each) and 2 think() (${f(think / ticks / 2)} ms each): ${f(wall / ticks)} ms per tick -> ${Math.round(1000 * ticks / wall)} ticks/s`);
  console.log(`10-minute match (12000 steps): ${f(12 * sim / ticks, 2)} s sim only, ${f(12 * wall / ticks, 2)} s with view and scripts`);
  console.log(`CPU time ${f(cpu / 1000, 1)} s against ${f(wall / 1000, 1)} s on the clock (${f(100 * cpu / wall, 0)} %): ${cpu < wall * 0.95 ? 'other programs held this process back; undisturbed it would take about ' + f(12 * cpu / ticks, 2) + ' s per 10-minute match' : 'the core was ours'}`);
  console.log(`garbage collection: ${gcs} runs, ${f(gcMs, 0)} ms = ${f(100 * gcMs / wall, 1)} % of the time`);
  const one = 3.6e6 * n / wall; console.log(`matches per hour, 1 core: ${Math.round(one)} as played, ${Math.round(3.6e6 / (12000 * wall / ticks))} if all lasted 10 minutes`);
  console.log(`load average after: ${load()}`);
  const prof = new Prof(); let pt = 0; for (let i = 0; i < Math.min(n, 12); i++) pt += play(job(i), map, units, prof).ticks;
  const T = prof.t, sum = Object.values(T).reduce((a, b) => a + b); const name = { ai: 'unit and squad AI', path: 'pathfinding (flow fields)', combat: 'combat (shooting)', move: 'movement and avoidance', rules: 'rules, link, economy, damage', sight: 'fog and sensors', view: 'view() for 2 players' };
  console.log('\nsplit (timer overhead included):'); for (const k of Object.keys(T).sort((a, b) => T[b] - T[a])) console.log(`  ${(name[k] || k).padEnd(30)} ${f(T[k] / pt)} ms/tick  ${f(100 * T[k] / sum, 1).padStart(5)} %`);
  // two cores
  const m = n * 2, ws = [0, 1].map((me) => new Worker(new URL(import.meta.url), { workerData: { map, units, me, of: 2, n: m } }));
  await Promise.all(ws.map((w) => new Promise((r) => w.once('message', r)))); const t1 = performance.now(), cpu1 = process.cpuUsage();
  const res = await Promise.all(ws.map((w) => new Promise((r) => { w.once('message', r); w.postMessage('go'); }))); const w2 = performance.now() - t1, c2 = process.cpuUsage(cpu1), cp = (c2.user + c2.system) / 1000, tk = res.reduce((a, r) => a + r.ticks, 0); await Promise.all(ws.map((w) => w.terminate()));
  console.log(`\n2 worker_threads: ${m} matches in ${f(w2 / 1000, 1)} s -> ${Math.round(3.6e6 * m / w2)} matches/hour as played, ${Math.round(3.6e6 / (12000 * w2 / tk))} if all lasted 10 minutes (x${f((3.6e6 * m / w2) / one, 2)} of one core)`);
  console.log(`  they got ${f(cp / w2, 2)} of 2 cores; per core-hour of CPU: ${Math.round(3.6e6 * m / cp)} matches`);
  console.log(`load average at the end: ${load()}`);
}
