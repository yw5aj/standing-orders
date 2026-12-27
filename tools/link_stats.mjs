// How a rule set plays out over many scripted matches: length, winners, time out of link, stuck squads. Two workers.
// node tools/link_stats.mjs [n=36] [maps=crest,ford,disc] [style=mixed] [first seed=300]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { playMatch } from './match.mjs';
const PAIRS = [['ebb', 'wane'], ['ebb', 'chord'], ['wane', 'chord'], ['wane', 'ebb'], ['chord', 'ebb'], ['chord', 'wane']];
if (!isMainThread) {
  const { jobs } = workerData;
  for (const j of jobs) {
    const g = playMatch({ a: j.a, b: j.b, seed: j.seed, map: j.map, styles: [j.style, j.style] });
    parentPort.postMessage({ ...j, tick: g.tick, where: g._stuck, done: !!g.result, win: g.result ? g.result.winner : -2, why: g.result ? g.result.reason : 'none', s: g.players.map((p) => ({ f: p.faction, ...p.stats })) });
  }
} else {
  const n = parseInt(process.argv[2], 10) || 36, maps = (process.argv[3] || 'crest,ford,disc').split(','), style = process.argv[4] || 'mixed', jobs = [];
  for (let i = 0; i < n; i++) jobs.push({ a: PAIRS[i % 6][0], b: PAIRS[i % 6][1], seed: (parseInt(process.argv[5], 10) || 300) + i, map: maps[Math.floor(i / 6) % maps.length], style });
  const out = [], t0 = performance.now();
  await Promise.all([0, 1].map((k) => new Promise((r, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { jobs: jobs.filter((_, i) => i % 2 === k) } }); w.on('message', (m) => out.push(m)); w.on('error', no); w.on('exit', r); })));
  const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; }, pct = (a, b) => (100 * a / Math.max(1, b)).toFixed(0) + ' %';
  for (const map of [...maps, 'all']) {
    const m = out.filter((o) => map === 'all' || o.map === map); if (!m.length) continue;
    const mins = m.map((o) => o.tick / 1200), why = {}, win = {}, lost = {}; for (const o of m) { why[o.why] = (why[o.why] || 0) + 1; o.s.forEach((s, i) => { (win[s.f] ||= [0, 0])[1]++; if (o.win === i) win[s.f][0]++; (lost[s.f] ||= [0, 0]); lost[s.f][0] += s.lostTicks; lost[s.f][1] += s.liveTicks; }); }
    console.log(`${map.padEnd(6)} ${m.length} matches, unfinished ${m.filter((o) => !o.done).length}, stuck ${m.reduce((a, o) => a + o.s[0].stuck + o.s[1].stuck, 0)}, minutes min ${Math.min(...mins).toFixed(1)} median ${med(mins).toFixed(1)} max ${Math.max(...mins).toFixed(1)}, side 0 won ${m.filter((o) => o.win === 0).length}, ends ${JSON.stringify(why)}`);
    if (map !== 'all') for (const o of m) for (const w of o.where || []) console.log(`       stuck: seed ${o.seed} ${o.a}-${o.b} tick ${w[0]} ${w[1]} at ${(w[2] / 256).toFixed(1)},${(w[3] / 256).toFixed(1)} going to ${(w[4] / 256).toFixed(1)},${(w[5] / 256).toFixed(1)}`);
    console.log(`       out of link: ${Object.keys(lost).map((f) => f + ' ' + pct(...lost[f])).join(', ')}; won: ${Object.keys(win).map((f) => f + ' ' + pct(...win[f])).join(', ')}`);
  }
  console.log(((performance.now() - t0) / 1000).toFixed(0) + ' s');
}
