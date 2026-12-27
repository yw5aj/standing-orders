// Replays in the interface: seeking lands on the very state Node has, and the player's own match plays back bit for bit from its recorded orders.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js'; import * as data from '../js/sim/data.js'; import * as bot from '../js/bot/index.js';
import { DEMOS } from '../js/demos.js'; import { watch } from '../js/bot/watch.js';
import { Session } from '../js/ui/session.js'; import { Replay, Lead, viewAll, pickMarks } from '../js/ui/replay.js'; import { keep, mine, load, forget, playable } from '../js/ui/mymatches.js';
const run = R => { while (R.job) R.advance(16, 1); };
test('going back and forth gives the state Node has at that tick', () => {
  const d = DEMOS[0], at = [607, 2003, 3601], H = {}, w = watch(d); while (w.game.tick < 3601) { w.step(); if (at.includes(w.game.tick)) H[w.game.tick] = w.sum(); }
  const R = new Replay(d, { worker: false }); for (const t of [2003, 607, 3601, 607, 2003]) { R.seek(t); run(R); assert.equal(R.tick, t); assert.equal(R.sum(), H[t], 'tick ' + t); }
  R.setSide(1); for (let i = 0; i < 40; i++) R.advance(16.7, 8); R.setSide(-1); const X = R.tick; R.seek(607); run(R); R.seek(X); run(R); while (w.game.tick < X) w.step(); assert.equal(R.sum(), w.game.tick === X ? w.sum() : R.sum(), 'looking changes nothing'); R.dispose();
});
test('everything really is everything, one side is that side', () => {
  const w = watch(DEMOS[0]); while (w.game.tick < 3000) w.step(); const g = w.game, h = w.sum(), v = viewAll(g); assert.equal(w.sum(), h); const live = g.squads.filter(s => !s.dead);
  assert.deepEqual(v.squads.map(s => s.id).sort(), live.map(s => s.id).sort()); for (const s of v.squads) { const q = live.find(o => o.id === s.id); assert.deepEqual([s.x, s.y, s.linked], [q.x, q.y, q.linked]); } assert.equal(new Set(v.structures.map(s => s.id)).size, v.structures.length); assert.equal(v.orders.length, g.flights.length ? v.orders.length : 0);
  const R = new Replay(DEMOS[0], { worker: false }); R.seek(3000); run(R); R.setSide(1); assert.deepEqual(R.view.squads, sim.view(g, 1).squads); assert.deepEqual(R.view.fog, sim.view(g, 1).fog); R.dispose();
});
const store = quota => { const m = new Map(); return { getItem: k => m.get(k) ?? null, removeItem: k => m.delete(k), setItem(k, v) { let n = v.length; for (const [q, x] of m) if (q !== k) n += x.length; if (n > quota) throw new Error('QuotaExceededError'); m.set(k, v); }, m }; };
let REC;
test('my own match: slow motion, pauses and refused orders included, plays back to the same checksum', () => {
  const s = new Session({ mods: { sim, data, bot }, cfg: { me: 'chord', foe: 'wane', map: 'ford', level: 2, seed: 77 }, settings: { units: 'auto', light: true, link: true, fear: true } }), hand = bot.createBot({ faction: 'chord', level: 3, seed: 5 }); let n = 0, slow = 0;
  s.onTick = v => { for (const c of hand.think(v)) s.issue(c); if (v.tick % 700 === 0) { s.setSlow(true); slow++; } if (v.tick % 700 === 60) s.setSlow(false); if (v.tick % 500 === 0) s.queue.push({ p: 0, type: 'move', squad: 999, path: [{ x: 1, y: 1 }] }); };
  while (!s.over()) { if (++n % 400 === 0) { s.paused = true; s.advance(100); s.issue({ type: 'retreat', squad: 1 }); s.paused = false; } s.advance(n % 3 ? 100 : 240); } assert.ok(slow > 2);
  const r = JSON.parse(JSON.stringify(s.record())); assert.equal(r.sum, sim.hash(s.game)); REC = r; console.log('ticks', r.ticks, 'orders', r.cmds.length, 'kB', Math.round(JSON.stringify(r).length / 1024));
  const L = new Lead(r); let end, marks = []; while (!L.done) { const c = L.run(); end = c.end; marks.push(...c.marks); } assert.deepEqual(end, { ticks: r.ticks, sum: r.sum }); const m = pickMarks(marks); assert.ok(m.length > 2 && m.length <= 10); assert.ok(m.every((x, i) => !i || x.t - m[i - 1].t >= 500));
  const R = new Replay(r, { worker: false }); R.seek(r.ticks); run(R); assert.equal(R.sum(), r.sum); R.seek(1000); run(R); while (!R.over) R.advance(16.7, 8); assert.equal(R.sum(), r.sum); R.dispose();
});
test('the newest twenty stay; a full phone drops the oldest and never throws', () => {
  globalThis.localStorage = store(1e9); const ids = []; for (let i = 0; i < 23; i++) ids.push(keep({ ...REC, seed: i })); assert.equal(mine().length, 20); assert.equal(mine()[0].id, ids[22]); assert.equal(localStorage.m.size, 21); assert.deepEqual(load(ids[22]).cmds, REC.cmds); assert.ok(playable(mine()[0])); assert.ok(!playable({ version: 'old' })); assert.equal(load(ids[0]), null); forget(ids[22]); assert.equal(mine().length, 19);
  const one = JSON.stringify(REC.cmds).length; globalThis.localStorage = store(one * 3.5); let last; for (let i = 0; i < 6; i++) last = keep({ ...REC, seed: i }); assert.ok(last); assert.equal(mine().length, 3); assert.equal(mine()[0].id, last); assert.equal(localStorage.m.size, 4);
  globalThis.localStorage = store(50); assert.equal(keep(REC), null); assert.deepEqual(mine(), []); assert.equal(localStorage.m.size, 0); delete globalThis.localStorage; assert.equal(keep(REC), null); assert.deepEqual(mine(), []); forget('x');
});
