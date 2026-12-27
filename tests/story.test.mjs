import test from 'node:test';
import assert from 'node:assert/strict';
import { i18n, missions } from '../js/story/index.js';
import { play, PLANS, text } from './story_play.mjs';
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? flat(v, p + k + '.') : [p + k]));
test('both languages say the same things', () => assert.deepEqual(flat(i18n.zh).sort(), flat(i18n.en).sort()));
for (const m of missions) {
  test(`${m.id}: every key it uses exists`, () => {
    const keys = new Set(); const walk = (x) => { if (typeof x === 'string') { if (/^story\.[\w.]+$/.test(x)) keys.add(x); } else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
    walk(m); for (const k of keys) for (const d of [i18n.zh, i18n.en]) assert.ok(typeof text(k, d) === 'string', k);
  });
  test(`${m.id}: played with sense it is won, the same way twice`, () => {
    const r = play(m, PLANS[m.id]()); assert.equal(r.winner, 0, `ended ${r.seconds} s`); assert.ok(r.bad.length < 5, `refused after all: ${JSON.stringify(r.bad)}`);
    assert.equal(play(m, PLANS[m.id]()).hash, r.hash, 'the same twice');
  });
  test(`${m.id}: left alone it ends`, () => { const r = play(m, () => []); assert.notEqual(r.winner, null); });
}

const plans = PLANS;
for (const [id, pick] of [['m3', 'deal_yes'], ['m4', 'let'], ['m5', 'noship'], ['m6', 'cr_fling'], ['m9', 'o_leave'], ['m9', 'o_letgo'], ['m9', null]]) test(`${id}: the other choice (${pick}) also reaches its end`, () => { const r = play(missions.find((m) => m.id === id), plans[id](pick)); assert.equal(r.winner, 0, `ended ${r.seconds} s`); });
const with_ = (id, flags) => play(missions.find((m) => m.id === id), plans[id](), { flags });
test('what was chosen earlier is felt later', () => {
  assert.ok(with_('m7', { ship: 1 }).keys.includes('twelve')); assert.ok(with_('m8', { ship: 1, rest_free: 1 }).keys.includes('arrive'));
  const a = with_('m9', { rest_free: 1, ship: 1 }); for (const k of ['going', 'letter12', 'bright12']) assert.ok(a.keys.includes(k), k); assert.ok(!a.keys.includes('letter'));
});
test('m9 keeps the clock: door, rim, answer, end, and nothing shows the door', () => {
  const m = missions.find((q) => q.id === 'm9'), r = play(m, plans.m9()), at = (k) => r.said.find((e) => e[2].endsWith('.' + k))[0];
  assert.ok(Math.abs(at('gone') - 599.7) < 0.3, `answer at ${at('gone')}`); assert.ok(Math.abs(r.seconds - 601.3) < 0.3);
  const near = r.said.filter((e) => Math.abs(e[0] - 558.5) < 0.6).map((e) => e[2]); assert.deepEqual(near.filter((k) => !k.endsWith('.report')), []);
  assert.ok(!play(m, plans.m9(null)).keys.some((k) => ['gone', 'days', 'loose'].includes(k)));
});
