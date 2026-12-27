// m5 What They Said. A battle that is won by stopping it.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL, timer, calm, hunt, longDay } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m5');
const OURS = ['ada', 'old', 'fire'], home = (t) => near(t, 9, 25, 12);

talk('start', { at: 20 }, [[0.1, 'reef', 'old'], [3.5, 'ada', 'again'], [3, 'ada', 'wayIn', { ...P(38, 36), look: true }], [3.5, '', 'tInner', { vars: { point: 'pt' }, ...P(38, 36) }]]);
const down = (i) => ({ all: [{ at: 40 }, not({ well: [i, 1] })] });
T('t1', down(0), [say('reef', 'old2'), { goal: 'south' }, beacon(21, 40)]);
T('t2', down(1), [say('palm', 'badly'), { goal: 'north' }]);
after('gap', done('t2'), 3, [{ spawn: [at(1, 'glider', 56, 24, { tag: 'e3', n: 5, stance: 'hold' }), at(1, 'arbalest', 57, 27, { tag: 'e4', n: 4, stance: 'hold' })] }, say('ada', 'gate', { ...P(52, 25), look: true })]);
// while the player is inside, the towers of the outer lane start to come round
after('turn', done('lane'), 14, [go('n1', [[24, 14], [22, 25], [24, 40], [38, 40]]), ...hunt('n1'), say('ada', 'turning')]);
T('lane', { any: OURS.map((t) => near(t, 38, 34, 3)) }, [say('ada', 'fast')]);
T('palm1', { all: [done('lane'), { any: OURS.map((t) => near(t, 45, 31, 5)) }] }, [say('palm', 'know')]);
T('close', { all: [done('t1'), done('t2'), done('gap'), { any: [anyNear(0, 66, 25, 9), { all: [dead('e3', 'e4'), anyNear(0, 62, 25, 11)] }] }] }, [truce(1), ...calm('n1', 'n2'), flag('_heard')]);
talk('hear', done('close'), [
  [0.5, 'reef', 'old3'], [3, 'palm', 'missing'], [3.5, 'ada', 'which'], [2, 'palm', 'please'],
  [3.5, 'ada', 'flash', { ...P(38, 25), look: true }], [3.5, 'palm', 'full'], [4, 'palm', 'howFar'], [2.5, flag('askCease'), say('', 'tCease')],
]);
nag('nagCease', { all: [done('hear'), not({ flag: 'cease' })] }, 12, 'palm', 'please2');
after('tooLate', done('hear'), 60, []);
T('deaf', { any: [{ all: [done('tooLate'), not({ flag: 'cease' })] }, { all: [{ flag: 'askCease' }, not({ flag: 'cease' }), down(2)] }] }, [{ win: 1, reason: 'deaf' }]);
// until the player has been told what it is for, the last tower cannot be lost by accident
triggers.push({ id: 'stands', if: { all: [down(2), not({ flag: 'askCease' })] }, repeat: 5, do: { well: [2, 1] } });
T('ceased', { flag: 'cease' }, [truce(0), { goal: 'cease' }, timer('flash', 95, 'story.m5.timer')]);
talk('run', done('ceased'), [
  [1.5, 'ada', 'quiet'],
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
talk('end', { any: [done('homeAll'), { all: [done('boom'), { any: OURS.map(home) }] }] }, [[0.3, 'ada', 'burst', { ...P(38, 25), look: true }], [3.5, 'palm', 'notYet'], [8, { goal: 'out' }, { win: 0, reason: 'heard' }]]);

export default {
  id: 'm5', map: MAPS.disc, teach: true, hud: ['unit', 'retreat', 'slow', 'stance', 'flag'], six: 'grey',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'chord', controller: 'bot', team: 1, passive: true }],
  options: { tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, players: [{ money: { army: 350, expand: 200, tech: 0 } }, { money: 0 }], relays: [{ p: 0, ...P(17, 18) }, { p: 0, ...P(17, 32) }],
    wells: [{ i: 0, p: 1, miners: 0 }, { i: 1, p: 1, miners: 0 }, { i: 2, p: 1, miners: 0 }],
    squads: [
      at(0, 'thrower', 11, 22, { level: 3, tag: 'ada' }), at(0, 'hulk', 12, 28, { level: 3, tag: 'old' }), at(0, 'tinder', 9, 30, { level: 2, tag: 'fire' }),
      at(1, 'arbalest', 30, 41, { n: 6, stance: 'hold', tag: 's1' }), at(1, 'piler', 28, 44, { n: 5, stance: 'hold', tag: 's2' }), at(1, 'glider', 38, 18, { n: 6, stance: 'hold', tag: 'i1' }),
      at(1, 'arbalest', 40, 5, { n: 4, stance: 'hold', tag: 'n3' }), at(1, 'piler', 28, 7, { n: 5, stance: 'hold', tag: 'n1' }), at(1, 'arbalest', 31, 6, { level: 2, stance: 'hold', tag: 'n2' }),
      at(1, 'arbalest', 54, 42, { level: 2, stance: 'hold', tag: 'e1' }), at(1, 'piler', 52, 44, { level: 2, stance: 'hold', tag: 'e2' }),
    ],
  },
  goals: [{ id: 'south', key: 'story.m5.gSouth' }, { id: 'north', key: 'story.m5.gNorth' }, { id: 'cease', key: 'story.m5.gCease' }, { id: 'out', key: 'story.m5.gOut' }],
  triggers, lose: { any: [dead('ada', 'old', 'fire'), { all: [longDay(16), not(done('close'))] }] },
  press: [{ id: 'cease', on: 'askCease', mode: 'hold', text: 'story.pressCease', ms: 1000 }],
  open: cards('open', [['disc'], ['dam'], ['city']]), close: cards('close', [['disc'], ['city'], ['wheat']]),
};
