// m5 What They Said. A battle that is won by stopping it.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL, timer, calm, hunt, longDay } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m5');
const OURS = ['ada', 'old', 'fire'], home = (t) => near(t, 9, 25, 12);

talk('start', { at: 20 }, [[0.1, 'reef', 'old'], [3.5, 'ada', 'again'], [3, 'ada', 'wayIn', { ...P(30, 42), look: true }]]);
const down = (i) => ({ all: [{ at: 40 }, not({ well: [i, 1] })] });
triggers.push({ id: 'mend', if: { at: 40 }, repeat: 40, do: { heal: { tag: 'ada', pct: 8 } } });
T('t1', down(0), [say('reef', 'old2'), { goal: 'south' }, beacon(21, 40), beacon(30, 38), flag('fell1')]);
T('t2', down(1), [say('palm', 'badly'), { goal: 'north' }]);
nag('nagSouth', { all: [done('t2'), not(done('t1'))] }, 8, 'ada', 'southStill', { ...P(30, 42) });
after('gap', { all: [done('t1'), done('t2')] }, 3, [{ spawn: [at(1, 'glider', 56, 24, { tag: 'e3', n: 5, stance: 'hold' }), at(1, 'arbalest', 57, 27, { tag: 'e4', n: 4, stance: 'hold' })] }, say('ada', 'gate', { ...P(52, 25), look: true })]);
// while the player is inside, the towers of the outer lane start to come round
after('turn', done('lane'), 14, [go('n1', [[24, 14], [22, 25], [24, 40], [38, 40]]), ...hunt('n1'), say('ada', 'turning')]);
T('lane', { any: OURS.map((t) => near(t, 38, 34, 3)) }, [say('ada', 'fast')]);
T('palm1', { all: [done('lane'), { any: OURS.map((t) => near(t, 45, 31, 5)) }] }, [say('palm', 'know')]);
T('close', { all: [done('t1'), done('t2'), done('gap'), { any: [anyNear(0, 66, 25, 9), { all: [dead('e3', 'e4'), anyNear(0, 62, 25, 11)] }] }] }, [truce(1), ...calm('n1', 'n2', 'e1', 'e2', 'e3', 'e4'), ...OURS.map((tag) => go(tag, [[53, 25]], 'move')), flag('_heard')]);
talk('hear', done('close'), [
  [0.5, 'reef', 'old3'], [3, 'palm', 'missing'], [3.5, 'ada', 'which'], [2, 'palm', 'please'],
  [6.5, 'ada', 'flash', { ...P(38, 25), look: true }], [3.5, 'palm', 'full'], [4, 'palm', 'howFar'], [2.5, flag('askCease'), say('', 'tCease')],
]);
nag('nagCease', { all: [done('hear'), not({ flag: 'cease' })] }, 12, 'palm', 'please2');
// the last tower cannot fall and nobody can lose here: the player alone decides when to press
triggers.push({ id: 'stands', if: down(2), repeat: 5, do: { well: [2, 1] } });
T('ceased', { flag: 'cease' }, [truce(0), { goal: 'last' }, { goal: 'cease' }, timer('flash', 95, 'story.m5.timer')]);
talk('run', done('ceased'), [
  [2.6, 'ada', 'quiet'],
  [2.5, 'ada', 'out', { ...P(9, 25) }],
  [0.2, go('n1', [[30, 8], [6, 14]], 'move'), go('n2', [[30, 8], [6, 17]], 'move'), go('e1', [[44, 43], [6, 34]], 'move'), go('e2', [[44, 43], [6, 36]], 'move'), { spawn: [at(1, 'bell', 45, 41, { n: 1, hpPct: 40, tag: 'lame', ai: null })] }],
  [2.5, '', 'tOut', { vars: { point: 'pt' }, ...P(9, 25) }],
  [6, 'palm', 'lame', { ...P(45, 41) }],
]);
nag('nagOut', { all: [done('run'), not(done('homeAll')), not(done('boom'))] }, 25, 'ada', 'hurry');
T('tow', { all: [done('run'), { any: OURS.map((t) => near(t, 45, 41, 4)) }] }, [go('lame', [[24, 43], [8, 38]], 'move'), say('palm', 'heavy'), { goal: 'tow' }]);
after('boom', done('ceased'), 95, []);
const safe = { all: OURS.map((t) => ({ any: [{ dead: t }, home(t)] })) };
T('homeAll', { all: [done('ceased'), not(dead(...OURS)), safe, { any: [not(done('tow')), near('lame', 14, 40, 9), done('boom')] }] }, []);
T('caught', { all: [done('boom'), not({ any: OURS.map(home) })] }, [{ win: 1, reason: 'flash' }]);
talk('end', { any: [done('homeAll'), { all: [done('boom'), { any: OURS.map(home) }] }] }, [[0.1, { timerOff: 'flash' }], [2, 'ada', 'burst', { ...P(38, 25), look: true }], [3.5, 'palm', 'notYet'], [8, { goal: 'out' }, { win: 0, reason: 'heard' }]]);

export default {
  id: 'm5', map: MAPS.disc, teach: true, hud: ['unit', 'retreat', 'slow', 'stance', 'flag'], six: 'grey',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'chord', controller: 'bot', team: 1, passive: true }],
  options: { tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, players: [{ money: { army: 350, expand: 200, tech: 0 } }, { money: 0 }], flag: 'ada', relays: [{ p: 0, ...P(17, 18) }, { p: 0, ...P(17, 32) }],
    wells: [{ i: 0, p: 1, miners: 0 }, { i: 1, p: 1, miners: 0 }, { i: 2, p: 1, miners: 0 }],
    squads: [
      at(0, 'thrower', 11, 22, { level: 3, tag: 'ada' }), at(0, 'hulk', 12, 28, { level: 3, tag: 'old' }), at(0, 'tinder', 9, 30, { level: 2, tag: 'fire' }),
      at(1, 'arbalest', 30, 41, { n: 6, stance: 'hold', tag: 's1' }), at(1, 'piler', 28, 44, { n: 5, stance: 'hold', tag: 's2' }), at(1, 'glider', 38, 18, { n: 6, stance: 'hold', tag: 'i1' }),
      at(1, 'arbalest', 40, 5, { n: 4, stance: 'hold', tag: 'n3' }), at(1, 'piler', 28, 7, { n: 5, stance: 'hold', tag: 'n1' }), at(1, 'arbalest', 31, 6, { level: 2, stance: 'hold', tag: 'n2' }),
      at(1, 'arbalest', 54, 42, { level: 2, stance: 'hold', tag: 'e1' }), at(1, 'piler', 52, 44, { level: 2, stance: 'hold', tag: 'e2' }),
    ],
  },
  goals: [{ id: 'south', key: 'story.m5.gSouth', at: P(30, 42) }, { id: 'north', key: 'story.m5.gNorth', at: [{ ...P(38, 36), off: '_lane' }, P(38, 6)], from: '_t1' }, { id: 'last', key: 'story.m5.gLast', at: P(66, 25), from: '_t2' }, { id: 'cease', key: 'story.m5.gCease', from: 'askCease' }, { id: 'out', key: 'story.m5.gOut', at: P(9, 25), from: 'cease' }],
  names: { ada: 'ada', old: 'old', fire: 'fire', lame: 'lame' }, foe: 'reef', rename: { well: 'story.tower' }, hide: ['res'],
  triggers, lose: { any: [{ all: [dead('ada', 'old', 'fire'), not({ all: [done('close'), not(done('ceased'))] })] }, { all: [longDay(16), not(done('close'))] }] },
  press: [{ id: 'cease', on: 'askCease', mode: 'hold', text: 'story.pressCease', ms: 1000 }],
  open: cards('open', [['disc'], ['dam'], ['city']]), close: cards('close', [['disc'], ['city'], ['wheat']]),
};
