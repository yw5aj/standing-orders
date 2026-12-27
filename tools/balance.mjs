// Balance runs for All Nominal (owner: bots). node tools/balance.mjs [--mode mix|personas|nasty|level|three|vs|off|newcomer|person] [--n 10] [--workers 1] [--level 3]
//   [--maps ..] [--pairs man:slow,..] [--pa persona --pb persona] [--nasty a,b] [--what x,y] [--old /path/js/bot/index.js] [--seed 1] [--part 100] [--json file]
// Same seeds for every variant. Bots see only view(). A crash is reported, never hidden.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import * as SIM from '../js/sim/index.js';
import { createBot, PERSONAS, NASTY } from '../js/bot/index.js';
import { newcomer } from './newcomer.mjs';
const { createGame, step, view, getMap, SKIRMISH_MAPS } = SIM, F3 = ['man', 'slow', 'fall'], LIMIT = 20 * 60 * 16;
const OTHER = {}; const load = async (src) => { if (src && !OTHER[src]) OTHER[src] = (await import(src)).createBot; };

export function playGame(job, onTick) {
  const g = createGame({ seed: job.seed, map: job.map, players: job.p.map((q, i) => ({ faction: q.f, controller: 'bot', team: i })), options: job.options || {} });
  const bots = job.p.map((q, i) => (q.new ? newcomer(q.f, job.seed * 3 + i) : (q.src ? OTHER[q.src] : createBot)({ faction: q.f, level: q.level || 3, persona: q.persona, opening: q.opening, seed: job.seed * 3 + i, apm: q.apm, off: q.off || [] })));
  const n = job.p.length, cmds = Array(n).fill(0), early = Array(n).fill(0), used = job.p.map(() => ({})), rej = job.p.map(() => ({})), idle = Array(n).fill(0), lastCmd = Array(n).fill(0), gaps = job.p.map(() => []), t0 = Date.now(); let v = [], shot = 0; const held = Array.from({ length: n }, () => []); // news waits until the bot thinks again: a view for every tick would cost half the match
  while (!g.result && g.tick < LIMIT) {
    const out = [], put = (p, L) => { for (const c of L) { out.push({ ...c, p }); cmds[p]++; { const G = gaps[p], a = lastCmd[p]; for (let k = Math.floor(a / 1200); k <= Math.floor(g.tick / 1200); k++) G[k] = Math.max(G[k] || 0, Math.min(g.tick, k * 1200 + 1200) - Math.max(a, k * 1200)); lastCmd[p] = g.tick; } if (g.tick < 1200) early[p]++; const k = c.type === 'will' ? 'will ' + c.act : c.type === 'move' && c.then ? 'move ' + c.then : c.type === 'buy' ? 'buy ' + c.unit : c.type; used[p][k] = (used[p][k] || 0) + 1; } };
    for (let p = 0; p < n; p++) { if (!onTick && bots[p].due && g.tick !== 6000 && !bots[p].due(g.tick)) { if (g.inbox[p].length) held[p].push(...g.inbox[p]); const F = bots[p].flush(g.tick); if (F.length) put(p, F); continue; } v[p] = view(g, p); if (held[p].length) { v[p].events = held[p].concat(v[p].events); held[p] = []; } if (g.tick === 6000) idle[p] = v[p].me.money; for (const e of v[p].events) if (e.type === 'rejected') { const k = e.cmd + ':' + e.reason; rej[p][k] = (rej[p][k] || 0) + 1; } else if (!shot && e.type === 'shot') shot = e.tick; put(p, bots[p].think(v[p])); }
    step(g, out); if (onTick) onTick(g, out, v, bots);
  }
  const R = view(g, 0).result || { winner: -1, reason: 'time', apparent: -1, record: { doorTick: null, power: [], pulls: [], mass: [] } }, rec = R.record || {};
  let behind = 0; if (R.winner >= 0) for (const q of rec.power || []) if (q[0] > 1800) { const o = Math.max(...job.p.map((_, i) => (i === R.winner ? 0 : q[1 + i] || 0))); if (o > 150 && q[1 + R.winner] < o * 0.65) behind = 1; }
  const course = job.p.map((_, i) => [1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const at = (L, d) => { let v = null; for (const q of L || []) if (q[0] <= k * 1200) v = q[1 + i]; return g.tick >= k * 1200 ? v || 0 : null; }; return [at(rec.power), at(rec.mass)]; }));
  const lever = Math.max(0, ...(rec.pulls || []).filter((q) => q.p >= 0 && q.kind !== 'gone' && q.tick < g.tick - 60).map((q) => q.tick)); let open = 0; if (R.winner >= 0) for (const q of rec.power || []) { const o = Math.max(...job.p.map((_, i) => (i === R.winner ? 0 : q[1 + i] || 0))); if (o > q[1 + R.winner] * 0.4) open = q[0]; }
  return { job, winner: R.winner, reason: R.reason, apparent: R.apparent, tick: g.tick, door: rec.doorTick || null, first: rec.firstShot || shot, flings: rec.flings || 0, hooks: rec.hooks || 0, pulls: job.p.map((_, i) => (rec.pulls || []).filter((q) => q.p === i && q.kind === 'in').reduce((a, q) => a + q.mass, 0)), behind, lever, open, course, gaps: gaps.map((G) => G.slice(0, Math.floor(g.tick / 1200))), personas: bots.map((b) => b.persona || 'newcomer'), opens: bots.map((b, i) => job.p[i].f + ' ' + (b.opening || '-')), cmds, early, idle, used, rej, ms: Date.now() - t0 };
}
if (!isMainThread) parentPort.on('message', async (j) => { if (!j) { process.exit(0); return; } let r; try { for (const q of j.p) await load(q.src); r = playGame(j); } catch (e) { r = { crash: String(e.stack).slice(0, 700), job: j }; } parentPort.postMessage(r); });
export async function run(jobs, workers = 1, onDone = null, skip = null) {
  const res = new Array(jobs.length); let k = 0, left = jobs.length;
  if (jobs.length) await new Promise((ok, fail) => { for (let i = 0; i < Math.min(workers, jobs.length); i++) { const w = new Worker(new URL(import.meta.url)); let cur = -1; const next = () => { while (skip && k < jobs.length && skip(jobs[k])) { k++; left--; } if (k >= jobs.length) { w.postMessage(null); if (left === 0) ok(); return; } cur = k++; w.postMessage(jobs[cur]); }; w.on('message', (r) => { res[cur] = r; if (onDone) onDone(r); if (--left === 0) ok(); next(); }); w.on('error', fail); next(); } });
  return res;
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(0) : '-').padStart(3), med = (l) => { l = l.slice().sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 0; }, q = (l, x) => { l = l.slice().sort((a, b) => a - b); return l[Math.floor((l.length - 1) * x)] || 0; };
export const mmss = (t) => `${Math.floor(t / 1200)}:${String(Math.floor(t / 20) % 60).padStart(2, '0')}`;
// share of decided games; games without a record are counted apart
export function rate(res, key) { const m = {}; for (const r of res) r.job.p.forEach((_, p) => { const k = key(r, p); if (k === null || k === undefined) return; const x = m[k] || (m[k] = { n: 0, w: 0, none: 0 }); x.n++; if (r.winner === p) x.w++; else if (r.winner < 0) x.none++; }); return m; }
const show = (m, log = console.log, pad = 30) => { for (const k of Object.keys(m).sort()) log(`${k.padEnd(pad)} ${pct(m[k].w, m[k].n - m[k].none)} % of decided   no record ${pct(m[k].none, m[k].n)} %   (${m[k].n})`); };
export function report(res, log = console.log) {
  const f = (r, p) => r.job.p[p].f, two = res.filter((r) => r.job.p.length === 2);
  const pm = {}; for (const r of two) { if (f(r, 0) === f(r, 1)) continue; const a = F3.indexOf(f(r, 0)) < F3.indexOf(f(r, 1)) ? 0 : 1, k = f(r, a) + ' v ' + f(r, 1 - a); for (const key of [k + '  all', k + '  ' + r.job.map]) { const x = pm[key] || (pm[key] = { n: 0, w: 0, none: 0, t: [] }); x.n++; x.t.push(r.tick); if (r.winner < 0) x.none++; else if (r.winner === a) x.w++; } }
  for (const k of Object.keys(pm).sort()) log(`${k.padEnd(24)} first wins ${pct(pm[k].w, pm[k].n - pm[k].none)} %   no record ${pct(pm[k].none, pm[k].n)} %   median ${mmss(med(pm[k].t))}   (${pm[k].n})`);
  const line = (n, m) => log(n + ' ' + Object.keys(m).sort().map((k) => `${k} ${pct(m[k].w, m[k].n - m[k].none).trim()}% nr ${pct(m[k].none, m[k].n).trim()}% (${m[k].n})`).join(', '));
  line('faction:', rate(res, f)); line('persona:', rate(res, (r, p) => r.personas[p])); if (res.some((r) => r.opens && r.opens.some((o) => !o.endsWith('-')))) line('opening:', rate(res, (r, p) => r.opens[p])); line('seat:', rate(res, (r, p) => String(p)));
  const t = res.map((r) => r.tick), why = {}; for (const r of res) why[r.reason] = (why[r.reason] || 0) + 1; const dec = res.filter((r) => r.winner >= 0), mean = (fn, d = 1) => (res.reduce((a, r) => a + fn(r), 0) / (res.length || 1)).toFixed(d), per = (l) => l.reduce((x, y) => x + y, 0) / l.length;
  log(`length median ${mmss(med(t))}, 10-90 %: ${mmss(q(t, 0.1))}-${mmss(q(t, 0.9))}; ends ${JSON.stringify(why)}; door median ${mmss(med(res.filter((r) => r.door).map((r) => r.door)))} (closed in ${pct(res.filter((r) => r.door).length, res.length)} %); first shot median ${mmss(med(res.map((r) => r.first)))}`);
  log(`mass pulled per seat ${mean((r) => per(r.pulls))}; flings ${mean((r) => r.flings, 2)}; hooks ${mean((r) => r.hooks)}; comebacks ${pct(dec.filter((r) => r.behind).length, dec.length)} %; orders in the first minute ${mean((r) => per(r.early))}; money unspent at 5:00 ${mean((r) => per(r.idle), 0)}; ms per game ${mean((r) => r.ms, 0)}`);
  const G = res.flatMap((r) => r.gaps.flat()), ci = (k, m) => { const p = m ? k / m : 0, z = 1.96, d = 1 + z * z / (m || 1), c = (p + z * z / 2 / (m || 1)) / d, h = z * Math.sqrt(p * (1 - p) / (m || 1) + z * z / 4 / (m || 1) / (m || 1)) / d; return `${(100 * (c - h)).toFixed(0)}-${(100 * (c + h)).toFixed(0)} %`; };
  log(`no record ${pct(res.filter((r) => r.winner < 0).length, res.length)} % (95 %: ${ci(res.filter((r) => r.winner < 0).length, res.length)}); longest silence per minute: median ${(med(G) / 20).toFixed(1)} s, 90 % ${(q(G, 0.9) / 20).toFixed(1)} s; share of match after the last pull or fling ${mean((r) => 100 * (r.tick - r.lever) / r.tick, 0)} %; after it was decided (loser under 40 %) ${(dec.reduce((a, r) => a + 100 * (r.tick - r.open) / r.tick, 0) / (dec.length || 1)).toFixed(0)} %, median ${mmss(med(dec.map((r) => r.tick - r.open)))}`);
  if (two.length) for (const k of new Set(two.map((r) => [f(r, 0), f(r, 1)].sort((a, b) => F3.indexOf(a) - F3.indexOf(b)).join(' v ')))) { const L = two.filter((r) => [f(r, 0), f(r, 1)].sort((a, b) => F3.indexOf(a) - F3.indexOf(b)).join(' v ') === k); log('course ' + k + ': ' + [1, 2, 3, 4, 5, 6, 7, 8].map((_, i) => { const m = (fa, w) => { const v = L.flatMap((r) => r.job.p.map((x, p) => (x.f === fa ? r.course[p][i][w] : null))).filter((x) => x !== null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-'; }, [a, b] = k.split(' v '); return `${i + 1}:00 ${m(a, 0)}:${m(b, 0)} (${m(a, 1)}:${m(b, 1)})`; }).join('  ')); }
  const us = {}, rj = {}, n = {}; for (const r of res) r.job.p.forEach((x, p) => { n[x.f] = (n[x.f] || 0) + 1; for (const k in r.used[p]) { (us[x.f] ||= {})[k] = (us[x.f][k] || 0) + r.used[p][k]; } for (const k in r.rej[p]) { const z = x.f + ' ' + k; rj[z] = (rj[z] || 0) + r.rej[p][k]; } });
  for (const x in us) log(`${x} per game: ` + Object.keys(us[x]).sort().map((k) => k + ' ' + (us[x][k] / n[x]).toFixed(1)).join(', '));
  log('refused per game: ' + Object.entries(rj).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => k + ' ' + (v / n[k.split(' ')[0]]).toFixed(1)).join(', '));
}
if (isMainThread && process.argv[1] && process.argv[1].endsWith('balance.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, n = +arg('n', 10), mode = arg('mode', 'mix'), level = +arg('level', 3), seed0 = +arg('seed', 1000), jobs = [];
  const seats = (id) => getMap(id).seats || 2, maps = arg('maps', SKIRMISH_MAPS.filter((id) => seats(id) === (mode === 'three' ? 3 : 2)).join(',')).split(','), pairs = arg('pairs', 'man:slow,man:fall,slow:fall').split(',').map((s) => s.split(':'));
  const add = (a, b, i) => jobs.push({ seed: seed0 + i * 37 + F3.indexOf(a.f) * 3 + F3.indexOf(b.f), map: maps[(i >> 1) % maps.length], p: i & 1 ? [b, a] : [a, b] });
  const cross = arg('pairs') ? pairs : []; if (!cross.length) for (const a of F3) for (const b of F3) if (a !== b) cross.push([a, b]); const nas = arg('nasty', Object.keys(NASTY).join(',')).split(',');
  if (mode === 'mix') for (let i = 0; i < n; i++) for (const [a, b] of pairs) add({ f: a, level, persona: arg('pa') }, { f: b, level, persona: arg('pb') }, i);
  if (mode === 'personas') for (let i = 0; i < n; i++) for (const x of Object.keys(PERSONAS)) for (const y of Object.keys(PERSONAS)) if (x !== y) { const [a, b] = cross[i % cross.length]; add({ f: a, level, persona: x }, { f: b, level, persona: y }, i); }
  if (mode === 'nasty') for (let i = 0; i < n; i++) for (const x of nas) for (const [a, b] of cross) add({ f: a, level, persona: x, k: x }, { f: b, level }, i);
  if (mode === 'level') for (let i = 0; i < n; i++) for (const [hi, lo] of [[3, 2], [2, 1]]) for (const [a, b] of cross) add({ f: a, level: hi, k: `L${hi} v L${lo}` }, { f: b, level: lo }, i);
  if (mode === 'newcomer') for (let i = 0; i < n; i++) for (const lv of [1, 2]) for (const [a, b] of cross) add({ f: a, new: 1, k: 'newcomer v L' + lv }, { f: b, level: lv }, i);
  if (mode === 'person') for (let i = 0; i < n; i++) for (const lv of [2, 3]) for (const [a, b] of cross) add({ f: a, level: 'person', k: 'person v L' + lv }, { f: b, level: lv }, i);
  if (mode === 'vs') for (let i = 0; i < n; i++) for (const a of F3) add({ f: a, level, k: 'new ' + a }, { f: a, level, src: arg('old') }, i);
  if (mode === 'off') for (let i = 0; i < n; i++) for (const w of arg('what', 'none').split(',')) for (const [a, b] of cross) if (!arg('f') || arg('f') === a) add({ f: a, level, off: [w], k: 'without ' + w + ' ' + a }, { f: b, level }, i);
  if (mode === 'three') for (let i = 0; i < n; i++) { const o = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][i % 6]; jobs.push({ seed: seed0 + i * 37, map: maps[i % maps.length], p: o.map((k) => ({ f: F3[k], level })) }); }
  // --stop: a pairing whose rate stands surely outside 35 to 65 (95 %) after 16 decided matches is not played on. Its rate is then a little too extreme: say so
  const tally = {}, keyOf = (j) => j.p.map((q) => q.f + (q.k || '')).sort().join(' '), over = (x) => { if (!x || x.w + x.l < 16) return false; const m = x.w + x.l, a = x.w / m, z = 1.96, d = 1 + z * z / m, c = (a + z * z / 2 / m) / d, h = z * Math.sqrt(a * (1 - a) / m + z * z / 4 / m / m) / d; return c - h > 0.65 || c + h < 0.35; };
  const skip = process.argv.includes('--stop') ? (j) => over(tally[keyOf(j)]) : null, note = (r) => { if (r.winner < 0) return; const k = keyOf(r.job), f0 = r.job.p.map((q) => q.f + (q.k || '')).sort()[0], w = r.job.p[r.winner], x = tally[k] ||= { w: 0, l: 0 }; if (w.f + (w.k || '') === f0) x.w++; else x.l++; };
  const t0 = Date.now(), done = [], every = +arg('part', 0); let k = 0, bad = 0;
  await run(jobs, +arg('workers', 1), (r) => { k++; if (r.crash) { if (bad++ < 4) console.log('CRASH', JSON.stringify(r.job), r.crash); } else { done.push(r); note(r); } if (every && k % every === 0) { console.log(`--- ${k} of ${jobs.length}`); report(done); } }, skip);
  if (['nasty', 'level', 'newcomer', 'person', 'vs', 'off'].includes(mode)) { show(rate(done, (r, p) => r.job.p[p].k)); if (['nasty', 'newcomer', 'person'].includes(mode) && cross.length > 1) show(rate(done, (r, p) => (r.job.p[p].k ? r.job.p[p].k + ' ' + r.job.p[p].f : null))); }
  report(done); console.log(`${done.length} games of ${jobs.length}, ${bad} crashes, ${((Date.now() - t0) / 1000).toFixed(0)} s`); if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(done));
}
