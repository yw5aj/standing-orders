import test from 'node:test';
import assert from 'node:assert/strict';
import { i18n, missions } from '../js/story/index.js';
import { squadOf } from '../js/sim/core.js';
import { play, PLANS, text, without, order } from './story_play.mjs';
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? flat(v, p + k + '.') : [p + k]));
test('both languages say the same things', () => assert.deepEqual(flat(i18n.zh).sort(), flat(i18n.en).sort()));
for (const m of missions) {
  test(`${m.id}: every key it uses exists`, () => {
    const keys = new Set(); const walk = (x) => { if (typeof x === 'string') { if (/^story\.[\w.]+$/.test(x)) keys.add(x); } else if (x && (typeof x === 'object' || x.line)) Object.values(x).forEach(walk); };
    walk(m); for (const k of keys) for (const d of [i18n.zh, i18n.en]) assert.ok(typeof text(k, d) === 'string', k);
  });
  test(`${m.id}: played with sense it is won, the same way twice`, () => {
    const r = play(m, PLANS[m.id]()); assert.equal(r.winner, 0, `ended ${r.seconds} s`); assert.deepEqual(r.ghosts, []); assert.ok(r.bad.length < 5, `refused after all: ${JSON.stringify(r.bad)}`);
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
  assert.ok(Math.abs(r.seconds - at('gone') - 3) < 0.15, `the answer stands ${r.seconds - at('gone')} s`); assert.ok(Math.abs(r.seconds - 602.4) < 0.3 && r.g.day0 / 10 + r.seconds * 0.6 < 3248, 'still day 3247');
  const l = play(m, plans.m9('o_leave')); assert.ok(Math.abs(l.seconds - l.said.find((e) => e[2].endsWith('.days'))[0] - 1.6) < 0.15);
  const near = r.said.filter((e) => Math.abs(e[0] - 558.5) < 0.6).map((e) => e[2]); assert.deepEqual(near.filter((k) => !k.endsWith('.report')), []);
  assert.ok(!play(m, plans.m9(null)).keys.some((k) => ['gone', 'days', 'loose'].includes(k)));
});

// Whoever dies, and whenever: the mission goes on to an end that can be seen coming, never to its time limit with nothing left to do. STORY=full: every tag at six moments, and every set of flags.
const FULL = process.env.STORY === 'full', limit = (m) => ((m.lose.any || []).find((c) => c && c.at) || { at: Infinity }).at / 20;
for (const m of missions) test(`${m.id}: any named squad may die at any time`, () => {
  const base = play(m, PLANS[m.id]()), own = m.start.squads.filter((q) => q.p === 0).map((q) => q.tag), all = Object.keys(base.g.mission.tags), few = own.filter((t) => t !== m.start.flag);
  const cases = FULL ? all.flatMap((t) => [0, 0.15, 0.3, 0.45, 0.6, 0.8].map((f) => [[t], f])) : [...own, ...m.start.squads.filter((q) => q.p).map((q) => q.tag)].map((t, i) => [[t], [0, 0.3, 0.6][i % 3]]);
  for (const [tags, f] of [...cases, [few, 0], [few, 0.4]]) { const r = play(m, without(PLANS[m.id](), tags, f * base.seconds)); assert.ok(r.winner !== null && r.seconds < limit(m), `without ${tags} from ${Math.round(f * base.seconds)} s: ended ${r.winner} at ${r.seconds} s`); assert.deepEqual(r.ghosts, [], `without ${tags} from ${Math.round(f * base.seconds)} s: nobody speaks after his ship is lost`); }
});
// what earlier missions leave, given in the way js/ui/main.js does it: a mission's own keepFlags taken out
const sets = (L) => L.reduce((o, l) => o.flatMap((a) => l.map((b) => ({ ...a, ...b }))), [{ signed: 1 }]);
const LEFT = { m3: [{}, { deal_yes: 1 }, { deal_yes: 1, deal_broke: 1 }], m4: [{ rest_free: 1 }, { joined: 1 }], m5: [{}, { ship: 1 }], m6: [{ engage: 1, cr_pull: 1 }, { engage: 1, cr_fling: 1 }] };
const NEEDS = { m6: { way: (F) => F.rest_free, eastdoor: (F) => F.deal_yes && !F.deal_broke }, m7: { drink: (F) => F.rest_free, passing: (F) => F.rest_free, twelve: (F) => F.ship }, m8: { three: (F) => F.rest_free, metoo: (F) => F.rest_free, arrive: (F) => F.ship }, m9: { going: (F) => F.rest_free, letter: (F) => !F.ship, letter12: (F) => F.ship, bright: (F) => !F.ship, bright12: (F) => F.ship } };
for (const id of ['m6', 'm7', 'm8', 'm9']) test(`${id}: wins, and says the right lines, with ${FULL ? 'every' : 'the first and the last'} set of earlier choices`, () => {
  const m = missions.find((q) => q.id === id), S = sets([LEFT.m3, LEFT.m4, LEFT.m5, ...(id === 'm6' ? [] : [LEFT.m6])]);
  for (const F0 of FULL ? S : [S[0], S[S.length - 1]]) { const F = { ...F0 }; for (const k of m.keepFlags || []) delete F[k]; const r = play(m, PLANS[id](), { flags: F }); assert.equal(r.winner, 0, JSON.stringify(F)); for (const k in NEEDS[id]) assert.equal(r.keys.includes(k), !!NEEDS[id][k](F), `${k} ${JSON.stringify(F)}`); }
});
test('m8: throwing as fast as the game asks to does not lose it', () => { const m = missions.find((q) => q.id === 'm8'); let next = 30; const r = play(m, (v, s) => { const q = s >= next && v.mission.flags.sum >= 970 && v.me.pulled.find((w) => !w.fling); if (!q) return []; next = s + 14; return [{ p: 0, type: 'fling', star: q.id, x: -6656, y: 10240 }]; }); assert.equal(r.winner, 0, `ended ${r.seconds} s`); });
test('m9: whoever gives no order loses the core, whoever fights holds it', () => { const m = missions.find((q) => q.id === 'm9'); assert.equal(play(m, () => []).winner, 1); assert.ok(m.again.every((t) => t < 12000)); });
test('m4: the hint about the threads comes twice at most, the second time in other words', () => { const k = play(missions.find((q) => q.id === 'm4'), () => []).keys.filter((q) => /^tCut/.test(q)); assert.deepEqual(k, ['tCut', 'tCut2']); });

// m6 -> m7: whichever order he hangs on the Seventh Boats, they carry it out themselves, the lines name it, and a change of mind comes too late by distance, not by refusal
const LINE = { fight: 'seven', hold: 'sevenHold', surround: 'sevenRound', back: 'sevenBack' };
for (const pick of Object.keys(LINE)) test(`m6 to m7: the Seventh Boats with "${pick}"`, () => {
  const m6 = missions.find((q) => q.id === 'm6'), m7 = missions.find((q) => q.id === 'm7'), p6 = PLANS.m6('cr_pull', pick), a = play(m6, p6);
  assert.equal(a.winner, 0, `m6 ended ${a.seconds} s`); const F = Object.fromEntries(m6.keepFlags.filter((k) => a.g.mission.flags[k]).map((k) => [k, a.g.mission.flags[k]])); assert.deepEqual(Object.keys(F).filter((k) => /^eng_/.test(k)), ['eng_' + pick]);
  for (const change of [false, true]) {
    const p7 = PLANS.m7(), shots = []; let sent = false, came = 0; const b = play(m7, (v, s, g) => { const id = g.mission.tags.seven; for (const e of g.now) { if (e.type === 'shot' && e.squad === id) shots.push(s); if (e.type === 'orderHere' && e.squad === id) came = s; } const o = p7(v, s, g); if (change && !sent && v.mission.tags.seven) { sent = true; o.push(...order(v, 'seven', 0, 0, 'ignore')); } return o; }, { flags: F });
    assert.equal(b.winner, 0, `m7 ended ${b.seconds} s`); for (const k in LINE) assert.equal(b.keys.includes(LINE[k]), k === pick, k); assert.ok(b.keys.includes('asTold')); assert.equal(b.keys.includes('tooLate'), change); assert.equal(b.keys.includes('buildBack'), pick === 'back'); assert.equal(b.keys.includes('build'), ['fight', 'surround'].includes(pick)); assert.equal(b.keys.includes('buildHold'), pick === 'hold');
    if (['back', 'hold'].includes(pick)) assert.ok(!shots.some((s) => s < 340), 'they did what they were told and did not fire'); else assert.ok(shots.length && shots[0] < 328, `fired at ${shots[0]}`); if (change) assert.ok(came >= 328, `the change came at ${came}`);
    const said = b.said.find((e) => e[2].endsWith('.' + LINE[pick])); assert.ok(b.g.mission.flags.shotDay < 2265 && said[0] > 320);
  }
});
test('m7: the same order once more is not called a change', () => { const m = missions.find((q) => q.id === 'm7'); for (const [then, x, y, k] of [['hold', 30, 30, 'twice'], [undefined, 30, 30, 'twice'], ['back', 30, 30, 'tooLate'], ['hold', 0, 0, 'tooLate'], [undefined, 0, 0, 'tooLate']]) { const p = PLANS.m7(); let sent = false; const r = play(m, (v, s, g) => { const o = p(v, s, g); if (!sent) { assert.equal(v.squads.find((q) => q.id === v.mission.tags.seven).then, 'hold', 'the card shows his order from the first moment');  sent = true; o.push(...order(v, 'seven', x, y, then)); } return o; }, { flags: { eng_hold: 1 } }); assert.deepEqual(r.keys.filter((q) => ['twice', 'tooLate'].includes(q)), [k], `${then} ${x}`); } });
test('m7: an order that has just reached one of Largo\'s squads is not overwritten', () => { const m = missions.find((q) => q.id === 'm7'), p = PLANS.m7(); let sent = false, bad = 0, till = 0; play(m, (v, s, g) => { if (s > 150) return []; if (!sent && s > 72) { sent = true; return [{ p: 0, type: 'move', squad: g.mission.tags.la, x: -20 * 256, y: -20 * 256, then: 'ignore' }]; } const q = squadOf(g, g.mission.tags.la); if (g.now.some((e) => e.type === 'orderHere' && e.squad === q.id)) till = s + 10; if (s < till && q.ord && q.ord.x !== -20 * 256) bad++; return []; }, { max: 3000 }); assert.ok(till > 0); assert.equal(bad, 0); });
test('m6: nobody suggests an order for the Seventh Boats, by word or by finger', () => { const m = missions.find((q) => q.id === 'm6'), pl = PLANS.m6('cr_pull', 'hold'), r = play(m, pl), at = r.said.findIndex((e) => e[2].endsWith('.hung')); assert.ok(at > 0);
  for (const e of r.said.slice(0, at)) { for (const d of [i18n.zh, i18n.en]) assert.ok(!/迎战|坚守|合围|后撤|见着就打|engage|fall back|surround|shoot it/i.test(text(e[2], d)), e[2]); assert.ok(!(e[3] && e[3].then) || e[3].then === true, 'the finger rests on no petal'); } });
test('the flagship is lost without the mission being lost: somebody says so', () => { for (const m of missions) { const ends = JSON.stringify(m.lose).includes(`"dead":"${m.start.flag}"`) && m.id !== 'm3'; const r = play(m, without(PLANS[m.id](), [m.start.flag], 60)); if (!ends) { const at = r.said.find((e) => e[2] === 'story.saved.bridge'); assert.ok(at && at[0] < 64, `${m.id}: ${at}`); } else assert.ok(r.winner !== 0 && r.seconds < 62, `${m.id} went on to ${r.seconds} s`); } });
