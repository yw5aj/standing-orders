// Many settings of the numbers at once, the same seeds for each, one line of JSON a match (owner: bots and balance).
// node tools/experiment.mjs --design design.json --out runs.jsonl [--n 36] [--seed 9000] [--workers 2]     goes on where it stopped
// Bots from files: --pairs man=/path/trap.mjs:fall=/path/gen2.js,man:slow (a side without a file is the ordinary bot), or --bots man=/path/a.mjs,slow=/path/b.js for every pair. A file exports createBot.
//   It plays on this tree whatever copy it names. The lines carry ba, bb (folder/name, '-' = ordinary) and the pair is called 'man:best/trap v slow'. Seeds are those of the same peoples without files. A changed file needs a new --out
// design.json: {knobs:{name:{at:[paths], mode:'set'|'mul'}}, settings:[{id, name: value ...}]}. A path is written as in data.js: WINCH.rate.man, UNITS.mote.hp, CORE.thinTo.0
// Per setting and pairing n matches: match i uses seed + 37 i, map i/2 mod 3, sides swapped with i, styles from a fixed square, so that every setting meets the same ones.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import * as DATA from '../js/sim/data.js';
import path from 'node:path';
import { playGame, load } from './balance.mjs';
import { PERSONAS } from '../js/bot/index.js';
const find = (path) => { const k = path.split('.'), last = k.pop(); let o = DATA; for (const q of k) o = o[q]; if (o === undefined || o[last] === undefined) throw new Error('no such number: ' + path); return [o, last]; };
export function apply(knobs, setting) { // sets the numbers, gives back the way to undo it
  const undo = []; for (const name in knobs) if (knobs[name].always) { const [o, k] = find(knobs[name].at[0]), old = o[k]; undo.push(() => { o[k] = old; }); o[k] = knobs[name].always; }
  for (const name in knobs) { if (setting[name] === undefined) continue; for (const p of knobs[name].at) { const [o, k] = find(p), old = o[k]; undo.push(() => { o[k] = old; }); o[k] = knobs[name].mode === 'thick' ? [setting[name], 100, 50, 25] : knobs[name].mode === 'mul' ? Math.max(1, Math.round(old * setting[name])) : setting[name]; } }
  return () => undo.reverse().forEach((f) => f());
}
if (!isMainThread) parentPort.on('message', async (j) => {
  if (!j) { process.exit(0); return; } let r; try { for (const q of j.job.p) await load(q.src); } catch (e) { parentPort.postMessage({ crash: String(e.stack).slice(0, 400), s: j.setting.id, pair: j.pair, i: j.i }); return; } const undo = apply(j.knobs, j.setting);
  try { const g = playGame(j.job), a = j.first; r = { s: j.setting.id, pair: j.pair, ...(j.ba && { ba: j.ba, bb: j.bb }), i: j.i, seed: j.job.seed, map: j.job.map, side: a, pa: g.personas[a], pb: g.personas[1 - a], oa: g.opens[a], ob: g.opens[1 - a], w: g.winner < 0 ? null : g.winner === a ? 1 : 0, why: g.reason, tick: g.tick, door: g.door, first: g.first, fh: g.firstHook, outs: g.outs, last: g.tipper < 0 ? null : g.tipper === a ? 1 : 0, by: g.by, ahead: g.ahead === null ? null : g.ahead === a ? 1 : 0, dec: g.tick - g.open, behind: g.behind, idle: [g.idle[a], g.idle[1 - a]], course: [g.course[a], g.course[1 - a]] }; } catch (e) { r = { crash: String(e.stack).slice(0, 400), s: j.setting.id, pair: j.pair, i: j.i }; }
  undo(); parentPort.postMessage(r);
});
if (isMainThread && process.argv[1] && process.argv[1].endsWith('experiment.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, D = JSON.parse(fs.readFileSync(arg('design'))), out = arg('out'), n = +arg('n', 36), seed0 = +arg('seed', 9000), P = Object.keys(PERSONAS), maps = ['pair', 'ring', 'bridge'], FILE = Object.fromEntries(arg('bots', '').split(',').filter(Boolean).map((q) => q.split('='))), pairs = arg('pairs', 'man:slow,man:fall,slow:fall').split(',').map((q) => q.split(':').map((z) => { const [f, own] = z.split('='), file = own || FILE[f]; return { f, src: file && file !== '-' ? path.resolve(file) : undefined }; }));
  const nameOf = (q) => (q.src ? path.basename(path.dirname(q.src)) + '/' + path.basename(q.src).replace(/\.m?js$/, '') : '-'), kinds = [...new Set(pairs.map(([a, b]) => a.f + ':' + b.f))]; for (const q of pairs.flat()) if (q.src && !fs.existsSync(q.src)) throw new Error('no such bot: ' + q.src);
  { const at = {}; for (const q of pairs.flat()) if (q.src) { const n = nameOf(q); if (at[n] && at[n] !== q.src) throw new Error(`two bots are called ${n}: ${at[n]} and ${q.src}`); at[n] = q.src; } }
  const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => { const r = JSON.parse(l); return r.crash ? '' : [r.s, r.pair, r.i].join(); }) : []), jobs = [];
  for (let i = 0; i < n; i++) for (const setting of D.settings) for (const [x, y] of pairs) { // every setting gets its i-th match before anybody gets the next: it may be stopped at any time
    const a = x.f, b = y.f, ba = nameOf(x), bb = nameOf(y), files = x.src || y.src, pair = a + (x.src ? ':' + ba : '') + ' v ' + b + (y.src ? ':' + bb : ''); if (done.has([setting.id, pair, i].join())) continue; const first = i & 1, I = i + (setting.shift || 0), A = { f: a, persona: P[Math.floor(i / 2) % 3], ...(x.src && { src: x.src }) }, B = { f: b, persona: P[Math.floor(i / 6) % 3], ...(y.src && { src: y.src }) };
    jobs.push({ knobs: D.knobs, setting, pair, ...(files && { ba, bb }), i, first, job: { seed: seed0 + I * 37 + kinds.indexOf(a + ':' + b) * 5, map: maps[(Math.floor(i / 2) + Math.floor(i / 6) + Math.floor(i / 18)) % 3], p: first ? [B, A] : [A, B] } });
  }
  const t0 = Date.now(); let k = 0, bad = 0, left = jobs.length; console.log(`${jobs.length} matches to play, ${done.size} there already`);
  await Promise.all(Array.from({ length: Math.min(+arg('workers', 2), jobs.length) }, () => new Promise((ok, fail) => { const w = new Worker(new URL(import.meta.url)), next = () => { if (k >= jobs.length) { w.postMessage(null); ok(); return; } w.postMessage(jobs[k++]); }; w.on('message', (r) => { if (r.crash && bad++ < 3) console.log(r.crash); fs.appendFileSync(out, JSON.stringify(r) + '\n'); if (--left % 200 === 0) console.log(`${left} left, ${(60000 * (jobs.length - left) / (Date.now() - t0)).toFixed(0)} a minute`); next(); }); w.on('error', fail); next(); })));
  console.log(`done, ${bad} crashes, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
