// m4 The Breach. Three minutes to get ready, then a whip of fire that lands twenty seconds after you ask for it.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL, wave, ground, longDay } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m4');
const PATROL = ['p1', 'p2', 'p3', 'p4', 'p5'], N = [47, 11], S = [47, 35];
const walk = (id, first, [x, y]) => triggers.push({ id, if: { all: [{ at: first }, not(done('both'))] }, repeat: 800, do: PATROL.map((t, i) => go(t, [[x + [0, 1, -1, 1, -1][i], y + [0, 1, 1, -1, -1][i]]], 'move')) });
// the towers do not run from light falling on them: they stop and look
triggers.push({ id: 'look', if: { event: { type: 'strikeWarning' } }, repeat: 100, do: PATROL.map((tag) => ({ sleep: { tag, ticks: 70 } })) });
walk('south', 20, S); walk('north', 420, N); // forty seconds there and back, to the tick, whatever happens

// beside a living tower they mend faster than guns can hurt them. On the road between the two they do not: strike there, or take the tower they have just left
triggers.push({ id: 'feed', if: { at: 20 }, repeat: 10, do: (q) => (q.flags.lit && q.tick < q.flags.lit + 900 ? [] : PATROL).filter((t) => [[3, ...N], [4, ...S]].some(([w, x, y]) => q.owner(w) === 1 && q.near(t, x * 256, y * 256, 5 * 256))).map((tag) => ({ heal: { tag, pct: 20 } })) });
// a flare that finds them standing together breaks them, and for a while the tower mends nobody
triggers.push({ id: 'lit', if: { event: { type: 'strikeLand' } }, repeat: 1, do: (q) => { const e = q.events.find((z) => z.type === 'strikeLand'), hit = PATROL.filter((t) => q.near(t, e.x, e.y, 5 * 256)); return hit.length ? [flag('lit', q.tick), ...hit.map((tag) => ({ hurt: { tag, pct: 70 } }))] : []; } });
talk('start', { at: 20 }, [[0.1, 'ada', 'patrol', { ...P(47, 23), look: true }], [4, 'ada', 'whip'], [3.5, '', 'tWell', { vars: { point: 'pt' }, ...P(18, 10), look: true }]]);
T('well', { any: [{ well: [1, 0] }, { well: [2, 0] }] }, [say('tom', 'yard'), flag('hud_build'), say('', 'tBuild', { vars: { point: 'build' } })]);
after('raid1', { at: 1 }, 62, [{ spawn: [at(1, 'glider', 44, 5, { tag: 'q1', n: 6 })] }, go('q1', [[30, 7], [18, 10]])]);
after('raid2', { at: 1 }, 112, [{ spawn: [at(1, 'piler', 44, 41, { tag: 'q2', n: 4 }), at(1, 'arbalest', 45, 42, { tag: 'q3', n: 4 })] }, go('q2', [[30, 39], [18, 36]]), go('q3', [[30, 39], [21, 37]])]);
after('early', { at: 1 }, 100, [say('ting', 'together')]);
T('hot', { at: sec(180) }, [flag('hud_strike'), say('ada', 'hot'), say('', 'tStrike', { vars: { point: 'strike' } })]);
T('called', { event: { type: 'strikeCalled' } }, [say('ada', 'called')]);
T('patrolDown', dead(...PATROL), [say('ada', 'clock')]);
const down = (i) => ({ all: [{ at: 40 }, not({ well: [i, 1] })] });
T('a', down(3), [{ goal: 'north' }]); T('b', down(4), [{ goal: 'south' }]);
T('firstDown', { any: [done('a'), done('b')] }, [say('tom', 'crack')]);
T('both', { all: [done('a'), done('b')] }, [truce(1), truce(0), flag('done')]);
talk('end', done('both'), [
  [0.5, say('ada', 'breaks', { ...P(54, 23), look: true })], [0.6, ground(3, [52, 15, 57, 31]), wave(36, 12, 52, 34, -8, 0, 2)], [2.5, 'tom', 'bright'], [3, { spawn: [at(0, 'hulk', 38, 23, { n: 1, tag: 'relief' })] }, go('relief', [[49, 23]], 'move'), say('nadia', 'going', { ...P(43, 23), look: true })],
  [4, 'nadia', 'tooWide', { ...P(48, 23), look: true }], [3.8, go('relief', [[36, 23]], 'move'), say('nadia', 'back', { ...P(44, 23), look: true })], [3.8, { win: 0, reason: 'breach' }],
]);

export default {
  id: 'm4', map: MAPS.wall, teach: true, hud: ['unit', 'retreat', 'slow'], six: 'grey',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'chord', controller: 'bot', team: 1, passive: true }],
  options: { tech: false, strike: true, endgame: false },
  start: {
    tide: STILL, players: [{ money: { army: 120, expand: 260, tech: 0 }, charges: 0 }, { money: 0 }], flag: 'ada', relays: [{ p: 0, ...P(17, 23) }, { p: 0, ...P(28, 23) }],
    wells: [{ i: 3, p: 1, miners: 0 }, { i: 4, p: 1, miners: 0 }],
    squads: [
      at(0, 'thrower', 14, 20, { level: 2, tag: 'ada' }), at(0, 'hulk', 15, 25, { level: 2, tag: 'old' }), at(0, 'ferry', 11, 23, { level: 2, tag: 'ting' }),
      at(1, 'piler', 47, 11, { level: 3, tag: 'p1', ai: null }), at(1, 'arbalest', 48, 12, { level: 3, tag: 'p2', ai: null }), at(1, 'arbalest', 46, 12, { level: 2, tag: 'p3', ai: null }), at(1, 'arbalest', 48, 10, { level: 2, tag: 'p4', ai: null }), at(1, 'piler', 46, 10, { level: 3, tag: 'p5', ai: null }),
      at(1, 'arbalest', 51, 8, { n: 4, stance: 'hold', tag: 'n1' }), at(1, 'arbalest', 51, 38, { n: 4, stance: 'hold', tag: 's1' }),
    ],
  },
  goals: [{ id: 'north', key: 'story.m4.gNorth', at: P(50, 10) }, { id: 'south', key: 'story.m4.gSouth', at: P(50, 36) }],
  names: { ada: 'ada', old: 'old', ting: 'ting', relief: 'nadia' }, foe: 'reef',
  triggers, lose: { any: [{ all: [{ at: sec(20) }, { fewer: [0, 1] }] }, { all: [longDay(18), not(done('both'))] }] },
  open: cards('open', [['fleet'], ['river'], ['dam']]), close: cards('close', [['city'], ['river'], ['wheat']]),
};
