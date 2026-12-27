// The campaign, played without a screen: every mission can be won by a careful newcomer, can be lost, always ends, says its lines in order,
// gives the same bits twice, and has every text in both languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { missions, i18n } from '../js/story/index.js';
import { getMap, view } from '../js/sim/index.js';
import { play, radioLag } from './story_players.mjs';
import { scripts } from './story_scripts.mjs';
const id = (k) => 'story.' + k, at = (o, k) => k.split('.').reduce((a, b) => a && a[b], o);
// the lines that carry each mission, in the order they must be heard by whoever wins it
const SPINE = {
  m1: 'tDrag light twitch swarm tCurtain here side hardest wedged open shadow kid box alive counter more someone already tHold until',
  m2: 'count north why oneSide twoSides all tOver lift noChase silent handful',
  m3: 'taut one asleep1 stands leaves easiest wake pair noFight early allDown alone',
  m4: 'patrol yard hot tStrike called crack breaks bright going tooWide back',
  m5: 'old again fast know badly old3 missing which please flash full howFar tCease quiet out burst notYet',
  m6: 'morning reply ada1 who order tom1 h1 h2 h3 never h4 clock nadia1 line2 pass fire',
  m7: 'other light knot1 knot2 third leave pull pulled use roots takes narrow oneLeft',
  m8: 'three mine quiet shut learn himself when2 noAnswer heard question',
  m9: 'warn she fireWall part crest behind stay more daily stop who your tSame until today copy letGo',
};
const LAST = { m1: 'held', m2: 'still', m3: 'rope', m4: 'breach', m5: 'heard', m6: 'out', m7: 'two', m8: 'asked', m9: 'home' };
const inOrder = (said, m) => { let i = 0; for (const k of SPINE[m].split(' ')) { const j = said.findIndex((s, n) => n >= i && s.key === id(m + '.' + k)); assert.ok(j >= 0, `${m}: "${k}" missing or out of order`); i = j; } };

test('nine missions, playable one after another', () => {
  assert.deepEqual(missions.map((m) => m.id), ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9']);
  for (const m of missions) { const g = getMap(m.map); assert.ok(g.terrain.length === g.w * g.h && g.starts.length === 2, m.id); assert.ok(m.open.length >= 3 && m.open.length <= 5 && m.close.length >= 3 && m.close.length <= 5, m.id); }
});

test('texts: every key exists in both languages, none is unused, none is too long for its place', () => {
  for (const m of missions) {
    const used = new Set(['title', 'when', 'line', 'won', 'lost'].map((k) => id(m.id + '.' + k)));
    const walk = (x) => { if (typeof x === 'function') { for (const q of x.toString().matchAll(/say\('\w*', '(\w+)'/g)) used.add(id(m.id + '.' + q[1])); } else if (typeof x === 'string') { if (x.startsWith('story.')) used.add(x); } else if (x && typeof x === 'object' && !ArrayBuffer.isView(x)) for (const k in x) if (k !== 'map') walk(x[k]); };
    walk(m);
    for (const l of ['zh', 'en']) {
      for (const k of used) { const t = at(i18n[l], k), card = /\.(open|close)\d$/.test(k); assert.equal(typeof t, 'string', `${l} ${k}`); assert.ok(t.length <= (l === 'zh' ? (card ? 60 : 28) : (card ? 170 : 84)), `${l} ${k}: ${t.length}`); }
      for (const k in i18n[l].story[m.id]) assert.ok(used.has(id(m.id + '.' + k)) || k.startsWith('lost_'), `${l} unused: ${m.id}.${k}`);
    }
  }
  assert.deepEqual(Object.keys(i18n.zh.story.who), Object.keys(i18n.en.story.who));
});

for (const m of missions) {
  test(`${m.id}: won by a newcomer, by quick hands and by slow ones; same story, same bits`, () => {
    const a = play(m, scripts[m.id].win('one')), b = play(m, scripts[m.id].win('one'), { seed: 1 });
    assert.equal(a.result && a.result.winner, 0, 'newcomer'); assert.equal(a.result.reason, LAST[m.id]); assert.equal(a.hash, b.hash); assert.equal(a.ticks, b.ticks);
    inOrder(a.said, m.id); assert.ok(a.goals.filter((g) => !g.done).every((g) => g.id === 'three'), 'goals');
    for (const l of ['zh', 'en']) { const q = radioLag(a.said, l); assert.ok(q.left - a.secs < 1.8, `${m.id} ${l}: the last line is cut off`); assert.ok(q.worst < 14, `${m.id} ${l}: radio ${q.worst.toFixed(1)} s behind at ${q.at}`); }
    for (const pace of [2, 3]) assert.equal(play(m, scripts[m.id].win(pace)).result.winner, 0, 'pace ' + pace);
  });
  test(`${m.id}: can be lost, and ends even if nobody touches it`, () => {
    const r = play(m, scripts[m.id].lose(), { max: 24000 }); assert.equal(r.result && r.result.winner, 1);
    const key = `${m.id}.lost_${r.result.reason}`; if (!['mission', 'core'].includes(r.result.reason)) assert.ok(at(i18n.zh, id(key)) || at(i18n.zh, id(m.id + '.lost')), key);
    assert.ok(play(m, null, { max: 31000 }).result, 'idle');
  });
}

test('m1: Hold is the player\'s own; the mission waits for it and does not end without it', () => {
  const s = scripts.m1.win(2); s.neverPress = true; const r = play(missions[0], s, { max: 5200 });
  assert.ok(r.flags.askHold); assert.ok(!r.result || r.result.winner === 1); assert.ok(!r.said.some((x) => x.key === 'story.m1.until'));
});
test('m2: whoever chases the beaten fleet hears about it', () => {
  const win = scripts.m2.win(1), s = (a) => (a.flag('_lift') ? a.mine().filter((q) => q.state === 'idle' && !q.pending).map((q) => a.move(q.id, 14, 22)) : win(a));
  assert.ok(play(missions[1], s).said.some((x) => x.key === 'story.m2.forgot'));
});
test('m5: from the last word on nobody can lose, however long the player waits', () => {
  const win = scripts.m5.win(2), wait = (a) => { if (a.flag('askCease')) a.once.t ||= a.v.tick; s.neverPress = !(a.once.t && a.v.tick > a.once.t + 4000); return win(a); }, s = wait; s.neverPress = true;
  const r = play(missions[4], s, { max: 20000 }); assert.equal(r.result && r.result.winner, 0); assert.ok(r.ticks > 6000);
});
test('m6: Harrow knows whom you told first', () => {
  const win = scripts.m6.win(1), first = (a) => (a.flag('_field') ? win(a) : [a.sq('you').state === 'idle' ? a.move('you', 34, 23, 'move') : null]);
  assert.ok(play(missions[5], first).said.some((x) => x.key === 'story.m6.told')); assert.ok(play(missions[5], win).said.some((x) => x.key === 'story.m6.hid'));
});
test('m7: the third squad can be fetched, and that is remembered', () => {
  const r = play(missions[6], scripts.m7.all('one')); assert.equal(r.result.winner, 0); assert.equal(r.result.reason, 'three');
});
test('m8: the battery stands where Ada was left in m1, and the mission can still be won', () => {
  const one = play(missions[0], scripts.m1.win('one')), carry = view(one.g, 0).result.carry, ada = carry.find((q) => q.tag === 'ada'); assert.ok(ada && ada.n > 0);
  const r = play(missions[7], scripts.m8.win('one'), { carry: { m1: carry } }); assert.equal(r.result.winner, 0);
});
test('m9: ends on the finger leaving; with no answer she goes on holding', () => {
  const s = scripts.m9.win(2); s.neverPress = true; const r = play(missions[8], s); assert.equal(r.result.reason, 'silent'); assert.ok(r.said.some((x) => x.key === 'story.m9.keep'));
});
test('m9: a finger lifted too soon is asked again, and the answer always follows the question', () => {
  const s = scripts.m9.win(2); s.early = 2; const r = play(missions[8], s), k = r.said.filter((x) => x.key).map((x) => x.key.slice(9)); assert.equal(r.result.reason, 'home');
  assert.equal(k.filter((x) => x === 'until').length, 3); assert.equal(k[k.indexOf('today') - 1], 'until');
});
test('m9: the flood eats the field behind the fleet, and a normal player arrives with it at the door', () => {
  for (const p of [2, 'one']) { const r = play(missions[8], scripts.m9.win(p)), left = 90 - (r.fired.reached - r.flags.lastAt) / 20; assert.ok(r.flags.front >= 60, 'front ' + r.flags.front); assert.ok(left > 15 && left < 75, `${left} s left`); }
});
test('goals have places, squads have names, and nobody talks while out of contact', () => {
  for (const m of missions) {
    for (const g of m.goals) assert.ok(g.at || g.id === 'cease', `${m.id} ${g.id}`);
    for (const q of m.start.squads) assert.ok(typeof at(i18n.zh, q.label || '') === 'string' && at(i18n.en, q.label), `${m.id} ${q.tag}`);
    for (const p of [2, 'one']) for (const x of play(m, scripts[m.id].win(p)).said) assert.ok(!x.cut, `${x.key} at ${x.t}`);
  }
});
