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
  test(`${m.id}: played with sense it is won, every line readable, nothing refused`, () => {
    const r = play(m, PLANS[m.id]()); assert.equal(r.winner, 0, `ended ${r.seconds} s`); assert.deepEqual(r.bad, []);
    assert.equal(play(m, PLANS[m.id]()).hash, r.hash, 'the same twice');
  });
  test(`${m.id}: left alone it ends`, () => { const r = play(m, () => []); assert.notEqual(r.winner, null); });
}
