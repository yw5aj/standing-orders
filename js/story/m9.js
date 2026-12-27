// m9 The Same Order. Everything in the game at once, to bring one person within reach of another. It ends when a finger lifts.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL, ground, timer, calm } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m9');
const H = [51.5, 27], WAVE = 480;

talk('start', { at: 20 }, [[0.1, timer('wave', WAVE, 'story.m9.timer'), say('harrow', 'warn')], [3.5, 'harrow', 'fire'], [3.5, '', 'tYou', { vars: { point: 'squad:you' } }], [4, 'ting', 'clock']]);
triggers.push({ id: 'crew', if: { at: 40 }, repeat: 40, do: { heal: { tag: 'you', pct: 6 } } }); // your own ship mends itself while it can
// nobody can hear her yet, so she is not on the field until somebody is there to hear
T('first', dead('h1', 'h2', 'h2b'), [say('harrow', 'she'), beacon(22, 31)]);
after('first2', done('first'), 8, [beacon(30, 28)]);
// the second line comes over the ford as soon as the first has gone
talk('second', { any: [done('first'), { at: sec(100) }] }, [
  [14, { spawn: [at(1, 'thrower', 34, 11, { tag: 'k1' }), at(1, 'tinder', 37, 12, { tag: 'k2' })] }, go('k1', [[31, 19], [30, 28]]), go('k2', [[31, 19], [24, 29]]), say('ada', 'ford', { ...P(31, 19) })],
]);
// the Reef opens the tongue of fire once its tower stands before it (or, if the tower is lost, from the far bank)
const wall = near('tower', 32, 30, 5);
talk('fire', { all: [done('first'), { any: [near('you', 30, 31, 7), wall] }] }, [[0.5, 'ada', 'fireWall', { ...P(36.5, 32), look: true }], [3, '', 'tTower', { vars: { point: 'squad:tower' }, ...P(33, 30) }]]);
T('part', { all: [done('fire'), { any: [wall, dead('tower')] }] }, [say('reef', 'part', { ...P(36.5, 32), look: true })]);
after('parted', { all: [done('part'), done('second'), dead('k1', 'k2')] }, 8, [ground(0, [35, 25, 38, 42]), flag('open')]);
talk('sails', done('parted'), [[4, { spawn: [at(0, 'ferry', 30, 22, { level: 2, tag: 'al1', ai: { mode: 'hunt' } })] }, say('ting', 'sails', { ...P(30, 21) })]]);
T('crest', dead('h3', 'h4'), [say('ting', 'crest'), beacon(37, 29)]);
after('crest2', done('crest'), 8, [beacon(45, 29)]);
talk('rear', done('crest'), [
  [16, { spawn: [at(1, 'hulk', 16, 11, { n: 4, tag: 'k3' }), at(1, 'thrower', 13, 10, { n: 5, tag: 'k4' })] }, go('k3', [[12, 19], [24, 29], [44, 30]]), go('k4', [[12, 19], [24, 30], [42, 29]]), say('ada', 'behind', { ...P(12, 19) })],
  [4, 'ada', 'stay'],
]);
// the last ones stand right in front of her
after('last', done('rear'), 16, [say('ada', 'more'), { spawn: [at(1, 'tinder', 45, 25, { tag: 'y3' }), at(1, 'hulk', 47, 28, { level: 2, stance: 'hold', tag: 'y1' }), at(1, 'thrower', 46, 31, { level: 2, stance: 'hold', tag: 'y2' })] }]);
T('way', { all: [done('last'), dead('y1', 'y2', 'y3')] }, [{ spawn: [at(1, 'hulk', 38, 14, { level: 2, tag: 'z1' }), at(1, 'thrower', 36, 13, { level: 2, tag: 'z2' }), at(1, 'tinder', 40, 14, { level: 2, tag: 'z3' })] }, go('z1', [[31, 19], [40, 28]]), go('z2', [[31, 19], [40, 30]]), go('z3', [[44, 27]]),
  say('ada', 'way', { vars: { point: 'squad:you' }, ...P(...H), look: true })]);
after('way2', done('way'), 4.5, [say('harrow', 'daily')]);
T('voice', near('you', ...H, 14), [say('palm', 'hers')]);
after('w1', { at: 1 }, WAVE - 180, [say('ting', 'wave3', { ...P(3, 20) })]);
after('w2', { at: 1 }, WAVE - 60, [say('ting', 'wave1', { ...P(3, 20) })]);
T('wave', { all: [{ at: sec(WAVE) }, not({ flag: 'reached' })] }, [{ win: 1, reason: 'wave' }]);
T('reached', { all: [near('you', ...H, 5), done('way')] }, [flag('reached'), flag('six', 'lit'), { spawn: at(0, 'hulk', ...H, { level: 2, keep: true, stance: 'hold', tag: 'six' }) }, { timerOff: 'wave' }, truce(0), truce(1), ...calm('k1', 'k2', 'k3', 'k4', 'y1', 'y2', 'y3', 'z1', 'z2', 'z3'), { goal: 'reach' }]);
talk('hail', done('reached'), [
  [1.2, 'harrow', 'stop'], [3.5, 'man', 'who', { ...P(...H), look: true }], [4.5, 'ada', 'your'], [3, flag('askHold'), say('', 'tSame', { vars: { point: 'squad:six' }, ...P(...H) })],
]);
nag('nagSame', { all: [done('hail'), not({ flag: 'hold_down' })] }, 25, 'man', 'still');
after('silence', done('hail'), 200, []);
T('keeps', { all: [done('silence'), not({ flag: 'hold_down' })] }, [say('man', 'keep')]);
after('keeps2', done('keeps'), 5, [{ win: 1, reason: 'silent' }]);
T('asks', { flag: 'hold_down' }, [say('man', 'until', { ms: 2600 })]);
talk('today', { flag: 'hold' }, [[0.1, 'you', 'today', { kind: 'player' }], [4, 'man', 'copy'], [4, { release: 'six' }, say('man', 'letGo')], [4.5, { goal: 'today' }, { win: 0, reason: 'home' }]]);

export default {
  id: 'm9', map: MAPS.gateWide, teach: true, hud: ['unit', 'retreat', 'slow', 'stance', 'flag'], six: 'grey',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'wane', controller: 'bot', team: 1, passive: true }],
  options: { units: 'stance', link: true, tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, players: [{ money: { army: 400, expand: 390, tech: 0 }, capPlus: 600 }, { money: 0 }], relays: [{ p: 0, ...P(14, 30) }], flag: 'you',
    squads: [
      at(0, 'hulk', 9, 33, { level: 3, tag: 'you' }), at(0, 'thrower', 11, 29, { level: 3, tag: 'ada' }), at(0, 'ferry', 12, 36, { level: 3, tag: 'sail' }), at(0, 'piler', 13, 32, { level: 3, tag: 'tower' }),
      at(1, 'hulk', 23, 30, { stance: 'hold', tag: 'h1' }), at(1, 'thrower', 26, 33, { stance: 'hold', tag: 'h2' }), at(1, 'tinder', 24, 27, { n: 7, stance: 'hold', tag: 'h2b' }),
      at(1, 'thrower', 42, 33, { level: 2, stance: 'hold', tag: 'h3' }), at(1, 'hulk', 41, 28, { level: 2, stance: 'hold', tag: 'h4' }),
    ],
  },
  goals: [{ id: 'reach', key: 'story.m9.gReach' }],
  triggers, lose: { all: [dead('you'), not({ flag: 'reached' })] },
  press: [{ id: 'hold', on: 'askHold', mode: 'release', text: 'story.press', ms: 1500 }],
  open: cards('open', [['river'], ['fleet'], ['rope'], ['dam']]), close: cards('close', [['rope'], ['river'], ['disc'], ['wheat'], ['dark']]),
};
