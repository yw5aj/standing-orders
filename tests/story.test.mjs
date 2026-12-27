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
  m3: 'taut one asleep1 stands leaves wake easiest pair noFight early allDown alone',
  m4: 'patrol yard hot tStrike called crack breaks bright going tooWide back',
  m5: 'old again fast know badly old3 missing which please flash full howFar tCease quiet out burst notYet',
  m6: 'morning reply ada1 who order tom1 h1 h2 h3 never h4 clock1 nadia1 line2 pass fire',
  m7: 'other light knot1 knot2 third leave pull pulled use roots takes narrow oneLeft',
  m8: 'three mine oneDown3 quiet shut learn himself when2 noAnswer heard question',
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
  for (const p of [2, 'one']) { const r = play(missions[8], scripts.m9.win(p)), left = 80 - (r.fired.reached - r.flags.lastAt) / 20; assert.ok(r.flags.front >= 60, 'front ' + r.flags.front); assert.ok(left > 15 && left < 75, `${left} s left`); }
});
test('goals have places, squads have names, and nobody talks while out of contact', () => {
  for (const m of missions) {
    for (const g of m.goals) assert.ok(g.at || g.id === 'cease', `${m.id} ${g.id}`);
    for (const q of m.start.squads) assert.ok(typeof at(i18n.zh, q.label || '') === 'string' && at(i18n.en, q.label), `${m.id} ${q.tag}`);
    for (const p of [2, 'one']) for (const x of play(m, scripts[m.id].win(p)).said) assert.ok(!x.cut, `${x.key} at ${x.t}`);
  }
});
test('m2: only the player\'s own tap throws the fleet, and all four squads are carried off', () => {
  const win = scripts.m2.win(2), never = (a) => (a.flag('_reach') ? [] : win(a)); let r = play(missions[1], never, { max: 6000 });
  assert.ok(r.flags._reach && !r.flags._lift && !r.goals.find((q) => q.id === 'whip').done); assert.ok(!r.result);
  const x = { before: 0, after: 0, n: 0 }, mean = (a) => { const f = a.v.squads.filter((q) => ['m1', 'm2', 'm3', 'm4'].some((t) => a.id(t) === q.id) && !q.dead); x.n = Math.max(x.n, f.length); return f.reduce((b, q) => b + q.x, 0) / f.length / 256; };
  r = play(missions[1], (a) => { if (a.flag('_reach') && !a.flag('_over')) x.before = mean(a); if (a.flag('_throw') && !a.flag('_lift')) x.after = mean(a); return win(a); });
  assert.equal(x.n, 4); assert.ok(x.before - x.after > 8, `${x.before} to ${x.after}`); assert.equal(r.flags.thrown, 4);
});
test('m8: Palmful goes alone and comes back alone, even ten seconds late; a battery falls first and is reported later', () => {
  const win = scripts.m8.win(2); let t0; const r = play(missions[7], (a) => { if (a.flag('_ask')) { t0 ??= a.v.tick; if (a.v.tick < t0 + 200) return []; } return win(a); });
  assert.equal(r.result.reason, 'asked'); for (const n of ['north', 'south', 'mid']) assert.ok(r.fired[n] >= r.fired[n + 'Fell']);
});
test('m1: she is in the hinge when she says so, whatever was ordered before', () => {
  const win = scripts.m1.win(2); let ok = null; play(missions[0], (a) => { if (a.flag('askHold') && ok === null) ok = a.is(a.sq('six'), 50.5, 25, 2.5); if (a.flag('_beaten') && !a.flag('askHold') && a.v.tick % 60 === 0) return [a.move('six', 36, 28, 'move')]; return win(a); });
  assert.equal(ok, true);
});
test('m7: dragging Ting is all it takes', () => {
  const r = play(missions[6], (a) => { const f = a.flag, t = a.sq('ting'), to = (x, y) => [a.move('ting', x, y, 'move')]; if (a.v.tick % 30 || !t || t.state !== 'idle' || t.pending || a.t < 12 || f('_down')) return []; if (f('_tower')) return t.cargo ? to(57, 23) : to(14, 30); return t.cargo ? to(9, 23) : !f('_h1') ? to(32, 34) : !f('_h2') ? to(53, 11) : []; });
  assert.equal(r.result && r.result.winner, 0);
});
test('m9: whoever sends everybody straight to her still gets there or is beaten; the mission never just stops', () => {
  for (const [mode, tags] of [['attack', ['you', 'ada', 'sail', 'tower']], ['move', ['you', 'ada', 'sail', 'tower']], ['attack', ['you']]]) {
    const r = play(missions[8], (a) => (a.v.tick % 60 || a.t < 6 || a.flag('reached') ? [] : tags.map((t) => a.sq(t)).filter((q) => q && !q.ally && q.state === 'idle' && !q.pending).map((q) => a.move(q.id, 100, 27, mode))), { max: 9000 });
    assert.ok(r.result, `${mode} ${tags}`); if (mode === 'attack' && tags.length > 1) assert.equal(r.result.reason, 'home');
  }
});
test('after the last fight nobody waits more than eight seconds for the next word', () => {
  for (const [i, from, to] of [[0, 'kept', 'more'], [3, 'both', 'breaks']]) { const m = missions[i], r = play(m, scripts[m.id].win('one')), t = r.fired[from], next = r.said.filter((x) => x.key && x.t >= t).map((x) => x.t); assert.ok(r.said.some((x) => x.key === id(`${m.id}.${to}`) && x.t - t <= 180), m.id); for (let k = 1; k < next.length; k++) assert.ok(next[k] - next[k - 1] <= 160, `${m.id} silent at ${next[k - 1]}`); }
});
test('one good decision beats dragging everybody: m4 the flare, m7 a guard at home, m9 the tower at the fire', () => {
  const { all, flare } = m4Armies(); assert.ok(flare.won && flare.lost + 2 <= all.lost, `m4 flare lost ${flare.lost}, all together ${all.lost}`);
  const w7 = scripts.m7.win(1), r7 = play(missions[6], (a) => { const o = w7(a); if (a.flag('_tower') && a.v.tick % 40 === 0) for (const t of ['s1', 's2']) { const q = a.sq(t); if (q && q.state === 'idle' && !a.is(q, 57, 23, 4)) o.push(a.move(t, 57, 23)); } return o; }); assert.equal(r7.result.reason, 'cut');
  const w9 = scripts.m9.win(2), pull = (a) => (a.flag('_parted') && !a.flag('_across') && !a.once.shut ? (a.flag('fired') ? (a.once.shut = 1, []) : a.v.tick % 40 ? [] : [a.move('tower', 30, 31, 'move')]) : a.once.shut && !a.flag('open') && !a.flag('_across') ? (a.v.tick % 40 ? [] : [a.move('tower', 43, 31, 'move')]) : w9(a));
  const seen = {}, r9 = play(missions[8], (a) => { if (a.flag('fired')) seen.shut = 1; return pull(a); }); assert.ok(seen.shut, 'the gap closes behind the tower'); assert.ok(r9.result);
});
function m4Armies() {
  const run = (flare) => { let lost = 0; const r = play(missions[3], (a) => {
    const me = a.v.me, T = a.mine().filter((q) => !q.ally), out = [], well = (n) => a.v.structures.find((k) => k.kind === 'well' && k.no === n), ph = a.v.tick % 800;
    lost += a.v.events.filter((e) => e.type === 'squadLost' && T.some((q) => q.id === e.squad)).length;
    if (a.v.tick % 20 || a.t < 6) return []; if (a.flag('_well') && T.length < 5 && !me.queue.length && a.v.tick % 60 === 0) out.push({ type: 'buy', unit: T.length % 2 ? 'hulk' : 'thrower' });
    if (flare && me.strike.ready && ph > 400 && ph < 460 && !a.once.s) { a.once.s = a.v.tick; out.push({ type: 'strike', x: 47 * 256, y: 11 * 256 }); }
    const go = flare ? a.once.s && a.v.tick > a.once.s + 260 : T.length >= 5 && a.t > 170 ? (a.once.go = 1) : a.once.go;
    const g = go ? (!a.flag('_a') ? [48, 10] : !a.flag('_b') ? [48, 36] : null) : well(1).owner !== 0 ? [18, 10] : well(2).owner !== 0 ? [18, 36] : null;
    return g ? out.concat(T.filter((q) => q.state === 'idle' && !q.pending && !a.is(q, ...g, 3)).map((q) => a.move(q.id, ...g))) : out;
  }); return { won: r.result && r.result.winner === 0, lost }; };
  return { all: run(false), flare: run(true) };
}
// ---- no road leads past the story
const ROADS = { south: [[29, 31], [43, 38], [62, 38], [80, 38], [92, 36], [100, 27]], north: [[34, 10], [43, 8], [69, 8], [85, 8], [96, 12], [100, 27]], back: [[43, 31], [14, 32], [43, 31], [88, 30], [100, 27]], fords: [[43, 19], [43, 10], [69, 19], [85, 19], [100, 27]], straight: [[100, 27]], last: [[88, 30], [62, 32], [43, 31], [28, 31], [100, 27]], middle: [[62, 32], [100, 27]] };
const ORDERS = [['you', 'ada', 'sail', 'tower'], ['tower', 'you', 'ada', 'sail'], ['you'], ['ada', 'sail', 'tower', 'you']];
test('m9: all roads, everybody together, one after the other or the flagship alone: it always ends, and nobody waits at her side for nothing', () => {
  let won = 0; const M = missions[8], quiet = [];
  for (const road in ROADS) for (const [k, order] of ORDERS.entries()) for (const mode of k === 1 ? ['move'] : ['attack']) {
    const at = {}, name = `${road} ${order} ${mode}`; let near = 0, worst = 0;
    const r = play(M, (a) => {
      if (a.flag('reached')) return []; const y = a.sq('you'); near = a.is(y, 100.5, 27, 4) ? near + 1 : 0; worst = Math.max(worst, near);
      if (a.v.tick % 40 || a.t < 5) return [];
      return order.flatMap((t, i) => { const q = a.sq(t); if (!q || q.ally || q.pending || (k > 0 && a.t < 5 + i * 8)) return []; at[t] ||= { n: 0, since: a.t }; const w = ROADS[road], to = w[Math.min(at[t].n, w.length - 1)]; if (at[t].n < w.length - 1 && (a.is(q, ...to, 4) || a.t - at[t].since > 22)) { at[t].n++; at[t].since = a.t; return [a.move(t, ...w[at[t].n], mode)]; } return q.state === 'idle' && !a.is(q, ...to, 1.5) ? [a.move(t, ...to, mode)] : []; });
    }, { max: 8000 });
    assert.ok(r.result, `${name}: never ends, stage ${r.flags.stage}`); if (r.result.winner === 0) won++; if (worst > 1300) quiet.push(`${name} ${worst / 20}`);
  }
  assert.deepEqual(quiet, []); assert.ok(won >= 8, `${won} won`);
});
test('every mission ends, however people wander about in it', () => {
  for (const m of missions) for (let seed = 1; seed <= 3; seed++) {
    let x = seed * 7919 + 13; const rnd = (n) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n); }, g = getMap(m.map);
    const r = play(m, (a) => (a.v.tick % 100 ? [] : a.mine().filter((q) => !q.ally && !q.pending && rnd(3) === 0).map((q) => a.move(q.id, 2 + rnd(g.w - 4), 2 + rnd(g.h - 4), rnd(2) ? 'attack' : 'move'))), { max: 31000 });
    assert.ok(r.result, `${m.id} seed ${seed}`);
  }
});
test('m3: an order to everybody, given at any second around a fire-fall, is carried out within five seconds of waking', () => {
  // from 6 s before each fall to 2 s after waking. Moving = nearer by half a cell, or closing in during the fifth second (a squad may first have to turn round), or there already, or stopped by a fight on an attack order.
  const CREW = ['shield', 'mirror', 'eddy', 'ferry'], M = missions[2], bad = []; let n = 0;
  for (const [base, script] of [['plays', () => scripts.m3.win(3)], ['waits', () => () => []]]) {
    const falls = [], w0 = script(); let phase = 'flood', fall = 0;
    play(M, (a) => { const p = a.v.tide.phase, t = a.v.tick; if (p !== phase) { phase = p; if (p === 'ebb') fall = a.flag('_four') ? 0 : t; else if (fall) falls.push([fall, t]); } return w0(a); }, { max: 6000 });
    assert.ok(falls.length >= 2, `${base}: ${falls.length} ebbs`);
    for (const [k, [down, up]] of falls.entries()) for (const [mode, X] of [['attack', [69, 22]], ['move', [22, 22]]]) for (let at = down - 120; at <= up + 40; at += 20) {
      const w = script(), crew = {}, end = Math.max(up, at) + 100;
      play(M, (a) => {
        const t = a.v.tick; if (t < down - 130) return w(a);
        if (t === at) { const S = CREW.filter((c) => a.sq(c)); for (const c of S) crew[c] = { id: a.sq(c).id }; return S.map((c) => a.move(c, ...X, mode)); }
        if (t > at) for (const c in crew) { const q = a.sq(c), o = crew[c]; if (!q || q.id !== o.id) { delete crew[c]; continue; } const d = Math.hypot(q.x / 256 - X[0], q.y / 256 - X[1]); if (d <= 4) o.there = 1; if (t >= up) { o.from ??= d; o.best = Math.min(o.best ?? d, d); if (mode === 'attack' && q.state === 'fight') o.fight = 1; } if (t === end - 20) o.late = d; if (t === end) o.end = d; }
        return [];
      }, { max: end + 2 });
      for (const c in crew) { const o = crew[c]; if (o.end === undefined) continue; n++; if (!(o.there || o.from - o.best >= 0.5 || o.late - o.end >= 0.3 || o.fight)) bad.push(`${base}, fall ${k + 1}, order ${(at - down) / 20} s after it (waking at ${(up - down) / 20} s), ${mode}, ${c}`); }
    }
  }
  assert.ok(n > 500, `${n} cases`); assert.deepEqual(bad, []);
});
