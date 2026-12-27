// Balance runs. node tools/balance.mjs [--n 10] [--workers 1] [--level 3] [--maps crest,ford,disc] [--pairs ebb:wane,...] [--sa style --sb style]
//   [--mode mix|styles|nasty|level|off|vs] [--what vortex,...] [--json file] [--log dir] [--quiet]
// mix: random style each game. styles: style against style matrix. nasty: one-trick bots against the good styles.
// level: L3-L2-L1-novice ladder. off: a full bot against the same bot without one thing (--what).
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import { createGame, step, view, SKIRMISH_MAPS } from '../js/sim/index.js';
import { UNITS, ROSTER } from '../js/sim/data.js';
import { createBot, STYLES, NASTY } from '../js/bot/index.js';

const OTHER = {}; // older versions of the bot, to see whether a lesson helped
export const load = async (src) => { if (src && !OTHER[src]) OTHER[src] = (await import(src)).createBot; };
export function playGame(job) {
  const g = createGame({ seed: job.seed, map: job.map, players: job.p.map((q) => ({ faction: q.f })), options: job.options || {} });
  const bots = job.p.map((q, i) => (q.src ? OTHER[q.src] : createBot)({ faction: q.f, level: q.level || 3, style: q.style, seed: job.seed * 2 + i, apm: q.apm, off: q.off || [] }));
  const used = [{}, {}], bought = [{}, {}], cmds = [0, 0], rej = [{}, {}], deadOut = [0, 0], dead = [0, 0], lead = [], trace = [];
  while (!g.result && g.tick < 16000) {
    const out = [];
    for (let p = 0; p < 2; p++) for (const c of bots[p].think(view(g, p))) { out.push({ ...c, p }); cmds[p]++; if (job.trace) trace.push([g.tick, p, c.type, c.squad || c.well || c.unit || c.lane || c.target || '', c.path ? c.path.map((q) => (q.x >> 8) + ',' + (q.y >> 8)).join('>') : c.x ? (c.x >> 8) + ',' + (c.y >> 8) : '', c.mode || c.choice || ''].join(' ')); }
    step(g, out);
    for (const e of g.events) {
      const p = e.owner;
      if (e.type === 'abilityCast') used[p][e.ability] = (used[p][e.ability] || 0) + 1;
      else if (e.type === 'trained') { const q = e._mask - 1; if (!e.rebuilt) bought[q][e.unit] = (bought[q][e.unit] || 0) + 1; }
      else if (e.type === 'rejected') { const q = e._mask - 1, k = e.cmd + ':' + e.reason; rej[q][k] = (rej[q][k] || 0) + 1; }
      if (job.trace && !['shot', 'hit', 'death', 'rejected', 'report', 'queued', 'queueRun'].includes(e.type)) trace.push([g.tick, '--', e.type, e._mask, e.owner ?? '', e.unit || e.kind || e.ability || '', e.x ? (e.x >> 8) + ',' + (e.y >> 8) : '', e.reason || e.stolen || ''].join(' '));
      if (job.trace && e.type === 'rejected') trace.push([g.tick, '-- rejected', e._mask, e.cmd, e.reason].join(' '));
    }
    for (const c of out) if (c.type === 'faction') { const k = ['earlyTide,fallBack', 'burnDown,sacrifice', 'sling,overload'][['ebb', 'wane', 'chord'].indexOf(job.p[c.p].f)].split(',')[c.slot]; used[c.p][k] = (used[c.p][k] || 0) + 1; } else if (['strike', 'cutLine', 'tideOrder', 'flag', 'pickup', 'buildRelay', 'keep', 'repair'].includes(c.type) || c.mode === 'burn') { const k = c.mode === 'burn' ? 'burnMode' : c.type; used[c.p][k] = (used[c.p][k] || 0) + 1; }
    if (g.tick % 600 === 0) { const pw = [0, 1].map((p) => g.squads.reduce((a, s) => a + (s.p === p ? UNITS[s.unit].power * [1, 1.5, 2][s.level - 1] * s.units.length / s.max : 0), 0)); const wl = [0, 1].map((p) => g.structs.filter((s) => s.kind === 'well' && s.p === p).length); lead.push([Math.round(pw[0]), Math.round(pw[1]), wl[0], wl[1], ...g.players.map((q, p) => Math.round(g.structs.find((s) => s.kind === 'core' && s.p === p)?.hp / 420) || 0)]); }
  }
  for (const e of g.log) if (e.type === 'squadLost') { dead[e.p]++; if (!e.linked) deadOut[e.p]++; }
  const w = g.result ? g.result.winner : -1; let behind = 0; // comeback: the winner once had less than 65 % of the other's army after 2:00
  if (w >= 0) for (let i = 3; i < lead.length; i++) if (lead[i][w] < lead[i][1 - w] * 0.65) behind = 1;
  return { job, winner: w, reason: g.result ? g.result.reason : 'time', tick: g.tick, styles: bots.map((b) => b.style), used, bought, cmds, rej, dead, deadOut, behind, lead, trace, stats: g.players.map((q) => q.stats), army: lead.length ? lead[lead.length - 1].slice(0, 2) : [0, 0] };
}
if (!isMainThread) { parentPort.on('message', async (j) => { if (!j) process.exit(0); for (const q of j.p) await load(q.src); let r; try { r = playGame(j); } catch (e) { r = { crash: String(e.stack).slice(0, 600), job: j }; } parentPort.postMessage(r); }); }

export async function run(jobs, workers = 1, onDone = null) {
  const res = new Array(jobs.length); let k = 0, left = jobs.length;
  await new Promise((ok, fail) => {
    for (let i = 0; i < Math.min(workers, jobs.length); i++) {
      const w = new Worker(new URL(import.meta.url)); let cur = -1;
      const next = () => { if (k >= jobs.length) { w.postMessage(null); return; } cur = k++; w.postMessage(jobs[cur]); };
      w.on('message', (r) => { res[cur] = r; if (onDone) onDone(r, cur); if (--left === 0) ok(); next(); }); w.on('error', fail); next();
    }
  });
  return res;
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(0) : '-').padStart(3);
const med = (l) => { l = l.slice().sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 0; };
const mmss = (t) => `${Math.floor(t / 1200)}:${String(Math.floor(t / 20) % 60).padStart(2, '0')}`;
export function rate(res, key) { const m = {}; for (const r of res) for (let p = 0; p < 2; p++) { const k = key(r, p); if (k === null) continue; const q = m[k] || (m[k] = { n: 0, w: 0 }); q.n++; if (r.winner === p) q.w++; else if (r.winner < 0) q.w += 0.5; } return m; }
export function report(res, log = console.log) {
  const F = (r, p) => r.job.p[p].f;
  log('\npairing            games  first wins   median   core/drain/both');
  const pairs = {}; for (const r of res) { const flip = F(r, 0) > F(r, 1), a = flip ? 1 : 0, k = F(r, a) + ' v ' + F(r, 1 - a); const q = pairs[k] || (pairs[k] = { n: 0, w: 0, t: [], why: {} }); q.n++; q.w += r.winner < 0 ? 0.5 : r.winner === a ? 1 : 0; q.t.push(r.tick); q.why[r.reason] = (q.why[r.reason] || 0) + 1; }
  for (const k of Object.keys(pairs).sort()) { const q = pairs[k]; log(`${k.padEnd(18)} ${String(q.n).padStart(5)}   ${pct(q.w, q.n)} %      ${mmss(med(q.t))}    ${q.why.core || 0}/${q.why.drain || 0}/${(q.why.both || 0) + (q.why.time || 0)}`); }
  const pm = {}; for (const r of res) { const a = F(r, 0) > F(r, 1) ? 1 : 0, k = F(r, a) + ' v ' + F(r, 1 - a), q = ((pm[r.job.map] ||= {})[k] ||= { n: 0, w: 0, t: [] }); q.n++; q.w += r.winner < 0 ? 0.5 : r.winner === a ? 1 : 0; q.t.push(r.tick); }
  for (const m in pm) log(m.padEnd(8) + Object.keys(pm[m]).sort().map((k) => `${k} ${pct(pm[m][k].w, pm[m][k].n)} % (${pm[m][k].n}, ${mmss(med(pm[m][k].t))})`).join('   '));
  const line = (name, m) => log(name + ' ' + Object.keys(m).sort().map((k) => `${k} ${pct(m[k].w, m[k].n).trim()}% (${m[k].n})`).join(', '));
  line('faction:', rate(res, F)); line('style:', rate(res, (r, p) => F(r, p) + '/' + r.styles[p])); line('side:', rate(res, (r, p) => (p ? 'right' : 'left'))); line('map x faction:', rate(res, (r, p) => r.job.map + '/' + F(r, p)));
  const n = {}, us = {}, by = {}; let dead = 0, out = 0, back = 0, won = 0, cmd = 0, tk = 0, lost = 0, lv = 0;
  for (const r of res) { won += r.winner >= 0; back += r.behind; tk += r.tick; for (let p = 0; p < 2; p++) { const f = F(r, p); n[f] = (n[f] || 0) + 1; for (const k in r.used[p]) { const m = us[f] || (us[f] = {}); m[k] = (m[k] || 0) + r.used[p][k]; } for (const k in r.bought[p]) { const m = by[f] || (by[f] = {}); m[k] = (m[k] || 0) + r.bought[p][k]; } dead += r.dead[p]; out += r.deadOut[p]; cmd += r.cmds[p]; lost += r.stats[p].lostTicks; lv += r.stats[p].liveTicks; } }
  const ec = {}; for (const r of res) for (let p = 0; p < 2; p++) { const q = ec[F(r, p)] || (ec[F(r, p)] = [0, 0, 0, 0, 0]); q[0]++; q[1] += r.stats[p].income / 100 / (r.tick / 1200); q[2] += r.stats[p].lost / (r.tick / 1200); q[3] += r.stats[p].killed / (r.tick / 1200); q[4] += r.stats[p].raids; }
  for (const f in ec) log(`${f}: money/min ${(ec[f][1] / ec[f][0]).toFixed(0)}, power lost/min ${(ec[f][2] / ec[f][0]).toFixed(0)}, killed/min ${(ec[f][3] / ec[f][0]).toFixed(0)}, raids ${(ec[f][4] / ec[f][0]).toFixed(1)}`);
  for (const f in us) log(`${f} per game: casts ${Object.keys(us[f]).sort().map((k) => k + ' ' + (us[f][k] / n[f]).toFixed(1)).join(', ')} | bought ${ROSTER[f].map((u) => u + ' ' + ((by[f] && by[f][u] || 0) / n[f]).toFixed(1)).join(', ')}`);
  log(`length median ${mmss(med(res.map((r) => r.tick)))}, 10-90 %: ${mmss(res.map((r) => r.tick).sort((a, b) => a - b)[Math.floor(res.length * 0.1)])}-${mmss(res.map((r) => r.tick).sort((a, b) => a - b)[Math.floor(res.length * 0.9)])}; commands/min ${(cmd / 2 / (tk / 1200)).toFixed(1)}; squads lost out of link ${pct(out, dead)} %; time out of link ${pct(lost, lv)} %; comebacks ${pct(back, won)} %`);
  const rj = {}; for (const r of res) for (let p = 0; p < 2; p++) for (const k in r.rej[p]) rj[k] = (rj[k] || 0) + r.rej[p][k]; log('refused per game: ' + Object.entries(rj).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ' ' + (v / res.length).toFixed(1)).join(', '));
}
if (isMainThread && process.argv[1] && process.argv[1].endsWith('balance.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const n = +arg('n', 10), mode = arg('mode', 'mix'), level = +arg('level', 3), maps = arg('maps', SKIRMISH_MAPS.join(',')).split(','), seed0 = +arg('seed', 1000), jobs = [];
  const pairs = arg('pairs', 'ebb:wane,ebb:chord,wane:chord').split(',').map((s) => s.split(':'));
  const pairNo = (a, b) => ['ebb', 'wane', 'chord'].indexOf(a) * 3 + ['ebb', 'wane', 'chord'].indexOf(b); // same seeds for every variant: fairer comparisons
  const add = (a, b, i) => { const sw = i & 1; jobs.push({ seed: seed0 + i * 37 + pairNo(a.f, b.f), map: maps[(i >> 1) % maps.length], p: sw ? [b, a] : [a, b] }); };
  if (mode === 'mix') for (let i = 0; i < n; i++) for (const [a, b] of pairs) add({ f: a, level, style: arg('sa') }, { f: b, level, style: arg('sb') }, i);
  if (mode === 'styles') for (let i = 0; i < n; i++) for (const [a, b] of pairs) for (const x of Object.keys(STYLES[a])) for (const y of Object.keys(STYLES[b])) add({ f: a, level, style: x }, { f: b, level, style: y }, i);
  const nas = arg('nasty', NASTY.join(',')).split(',');
  if (mode === 'nasty') for (let i = 0; i < n; i++) for (const x of nas) for (const f of ['ebb', 'wane', 'chord']) for (const e of ['ebb', 'wane', 'chord']) if (e !== f) add({ f, level, style: x, nasty: 1 }, { f: e, level }, i);
  if (mode === 'level') for (let i = 0; i < n; i++) for (const [a, b] of [[3, 2], [2, 1]]) for (const [x, y] of pairs) add({ f: i & 2 ? y : x, level: a }, { f: i & 2 ? x : y, level: b }, i);
  if (mode === 'vs') for (let i = 0; i < n; i++) for (const a of ['ebb', 'wane', 'chord']) for (const b of [a]) add({ f: a, level, now: 1 }, { f: b, level, src: arg('old') }, i);
  if (mode === 'off') for (let i = 0; i < n; i++) for (const w of arg('what', '').split(',')) for (const f of ['ebb', 'wane', 'chord']) if (!arg('f') || arg('f') === f) for (const e of ['ebb', 'wane', 'chord']) if (e !== f) add({ f, level, off: [w] }, { f: e, level }, i);
  const t0 = Date.now(); let k = 0; const every = +arg('part', 0), done = [];
  const all = await run(jobs, +arg('workers', 1), (r) => { if (!r.crash) done.push(r); if (every && ++k % every === 0) { console.log(`--- ${k} of ${jobs.length}`); report(done); } }), res = all.filter((r) => !r.crash);
  for (const r of all) if (r.crash) console.log('CRASH', JSON.stringify(r.job), r.crash);
  if (mode === 'nasty') { const m = rate(res, (r, p) => (r.job.p[p].nasty ? r.styles[p] : null)), k2 = rate(res, (r, p) => (r.job.p[p].nasty ? r.styles[p] + '/' + r.job.p[p].f : null)); console.log('one-trick bot      win rate   by faction'); for (const k of nas) if (m[k]) console.log(k.padEnd(14), pct(m[k].w, m[k].n), '%  (', m[k].n, ')', ['ebb', 'wane', 'chord'].map((f) => f + ' ' + pct(k2[k + '/' + f].w, k2[k + '/' + f].n)).join('  ')); }
  else if (mode === 'styles') { const m = rate(res, (r, p) => r.job.p[p].f + '/' + r.styles[p] + ' > ' + r.job.p[1 - p].f + '/' + r.styles[1 - p]); for (const k of Object.keys(m).sort()) console.log(k.padEnd(28), pct(m[k].w, m[k].n), '%', m[k].n); report(res); }
  else if (mode === 'level') { const m = rate(res, (r, p) => 'L' + r.job.p[p].level + ' v L' + r.job.p[1 - p].level); for (const k in m) console.log(k, pct(m[k].w, m[k].n), '%', m[k].n); }
  else if (mode === 'vs') { const m = rate(res, (r, p) => (r.job.p[p].now ? 'new ' + r.job.p[p].f : null)); let w = 0, k = 0; for (const x in m) { console.log(x.padEnd(12), pct(m[x].w, m[x].n), '%', m[x].n); w += m[x].w; k += m[x].n; } console.log('new against old', pct(w, k), '%', k); }
  else if (mode === 'off') { const m = rate(res, (r, p) => (r.job.p[p].off ? 'without ' + r.job.p[p].off[0] + ' ' + r.job.p[p].f : null)); for (const k in m) console.log(k.padEnd(30), pct(m[k].w, m[k].n), '%', m[k].n); }
  else report(res);
  console.log(`${res.length} games in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(res.map((r) => ({ ...r, trace: undefined }))));
}
