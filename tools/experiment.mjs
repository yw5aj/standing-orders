// Many settings of the numbers at once, the same seeds for each, one line of JSON a match (owner: bots and balance).
// node tools/experiment.mjs --design design.json --out runs.jsonl [--n 36] [--seed 9000] [--workers 2]     goes on where it stopped
// design.json: {knobs:{name:{at:[paths], mode:'set'|'mul'}}, settings:[{id, name: value ...}]}. A path is written as in data.js: WINCH.rate.man, UNITS.mote.hp, CORE.thinTo.0
// Per setting and pairing n matches: match i uses seed + 37 i, map i/2 mod 3, sides swapped with i, styles from a fixed square, so that every setting meets the same ones.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import * as DATA from '../js/sim/data.js';
import { playGame } from './balance.mjs';
import { PERSONAS } from '../js/bot/index.js';
const find = (path) => { const k = path.split('.'), last = k.pop(); let o = DATA; for (const q of k) o = o[q]; if (o === undefined || o[last] === undefined) throw new Error('no such number: ' + path); return [o, last]; };
export function apply(knobs, setting) { // sets the numbers, gives back the way to undo it
  const undo = []; for (const name in knobs) if (knobs[name].always) { const [o, k] = find(knobs[name].at[0]), old = o[k]; undo.push(() => { o[k] = old; }); o[k] = knobs[name].always; }
  for (const name in knobs) { if (setting[name] === undefined) continue; for (const p of knobs[name].at) { const [o, k] = find(p), old = o[k]; undo.push(() => { o[k] = old; }); o[k] = knobs[name].mode === 'thick' ? [setting[name], 100, 50, 25] : knobs[name].mode === 'mul' ? Math.max(1, Math.round(old * setting[name])) : setting[name]; } }
  return () => undo.reverse().forEach((f) => f());
}
if (!isMainThread) parentPort.on('message', (j) => {
  if (!j) { process.exit(0); return; } let r; const undo = apply(j.knobs, j.setting);
  try { const g = playGame(j.job), a = j.first; r = { s: j.setting.id, pair: j.pair, i: j.i, seed: j.job.seed, map: j.job.map, side: a, pa: g.personas[a], pb: g.personas[1 - a], oa: g.opens[a], ob: g.opens[1 - a], w: g.winner < 0 ? null : g.winner === a ? 1 : 0, why: g.reason, tick: g.tick, door: g.door, first: g.first, fh: g.firstHook, outs: g.outs, last: g.tipper < 0 ? null : g.tipper === a ? 1 : 0, by: g.by, ahead: g.ahead === null ? null : g.ahead === a ? 1 : 0, dec: g.tick - g.open, behind: g.behind, idle: [g.idle[a], g.idle[1 - a]], course: [g.course[a], g.course[1 - a]] }; } catch (e) { r = { crash: String(e.stack).slice(0, 400), s: j.setting.id, pair: j.pair, i: j.i }; }
  undo(); parentPort.postMessage(r);
});
if (isMainThread && process.argv[1] && process.argv[1].endsWith('experiment.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, D = JSON.parse(fs.readFileSync(arg('design'))), out = arg('out'), n = +arg('n', 36), seed0 = +arg('seed', 9000), P = Object.keys(PERSONAS), maps = ['pair', 'ring', 'bridge'], pairs = arg('pairs', 'man:slow,man:fall,slow:fall').split(',').map((q) => q.split(':'));
  const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => { const r = JSON.parse(l); return r.crash ? '' : [r.s, r.pair, r.i].join(); }) : []), jobs = [];
  for (let i = 0; i < n; i++) for (const setting of D.settings) for (const [a, b] of pairs) { // every setting gets its i-th match before anybody gets the next: it may be stopped at any time
    const pair = a + ' v ' + b; if (done.has([setting.id, pair, i].join())) continue; const first = i & 1, I = i + (setting.shift || 0), A = { f: a, persona: P[Math.floor(i / 2) % 3] }, B = { f: b, persona: P[Math.floor(i / 6) % 3] };
    jobs.push({ knobs: D.knobs, setting, pair, i, first, job: { seed: seed0 + I * 37 + (pairs.findIndex((q) => q[0] === a && q[1] === b)) * 5, map: maps[(Math.floor(i / 2) + Math.floor(i / 6) + Math.floor(i / 18)) % 3], p: first ? [B, A] : [A, B] } });
  }
  const t0 = Date.now(); let k = 0, bad = 0, left = jobs.length; console.log(`${jobs.length} matches to play, ${done.size} there already`);
  await Promise.all(Array.from({ length: Math.min(+arg('workers', 2), jobs.length) }, () => new Promise((ok, fail) => { const w = new Worker(new URL(import.meta.url)), next = () => { if (k >= jobs.length) { w.postMessage(null); ok(); return; } w.postMessage(jobs[k++]); }; w.on('message', (r) => { if (r.crash && bad++ < 3) console.log(r.crash); fs.appendFileSync(out, JSON.stringify(r) + '\n'); if (--left % 200 === 0) console.log(`${left} left, ${(60000 * (jobs.length - left) / (Date.now() - t0)).toFixed(0)} a minute`); next(); }); w.on('error', fail); next(); })));
  console.log(`done, ${bad} crashes, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
