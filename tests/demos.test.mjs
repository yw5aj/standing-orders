// The matches to watch must still be the matches the words were written about. After a change to the sim or the bots:
// node tools/make_demos.mjs scan, log, then rewrite tools/demos_text.mjs, then write.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMOS } from '../js/demos.js';
import { watch, replay } from '../js/bot/watch.js';
import { getMap, SKIRMISH_MAPS } from '../js/sim/index.js';

for (const d of DEMOS) test(`demo ${d.id}: same length, winner and end state as when it was chosen`, () => {
  const r = replay(d); assert.deepEqual([r.ticks, r.winner, r.sum], [d.ticks, d.winner, d.sum]);
});
test('demos: nine, every pairing on every map, three wins for each people', () => {
  assert.equal(DEMOS.length, 9); assert.equal(new Set(DEMOS.map((d) => d.id)).size, 9);
  assert.equal(new Set(DEMOS.map((d) => d.map + d.players.map((p) => p.faction).sort())).size, 9);
  for (const f of ['ebb', 'wane', 'chord']) assert.equal(DEMOS.filter((d) => d.players[d.winner].faction === f).length, 3, f);
});
test('demos: moments in order, inside the match and the map, in both languages', () => {
  for (const d of DEMOS) {
    const m = getMap(d.map); assert.ok(SKIRMISH_MAPS.includes(d.map)); assert.ok(d.ticks >= 6 * 1200 && d.ticks <= 11 * 1200); assert.ok(d.moments.length >= 5 && d.moments.length <= 10, d.id);
    let last = 0; for (const q of d.moments) { assert.ok(q.t > last && q.t < d.ticks, `${d.id} ${q.t}`); last = q.t; assert.ok(q.x > 0 && q.y > 0 && q.x < m.w && q.y < m.h); }
    for (const q of [d.title, d.why, ...d.moments]) for (const l of ['zh', 'en']) { assert.ok(q[l] && q[l].trim() === q[l], d.id); assert.ok(!/[—–]/.test(q[l]), `${d.id}: ${q[l]}`); }
  }
});
test('demos: watching from both sides changes nothing', () => {
  const d = DEMOS[0], a = watch(d), b = watch(d); for (let i = 0; i < 1500; i++) { a.step(); b.step(); if (i % 3 === 0) { b.view(0); b.view(1); b.sum(); } } assert.equal(a.sum(), b.sum());
});
