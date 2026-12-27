// m9 The Same Order. Everything in the game at once, to bring one person within reach of another. It ends when a finger lifts.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, past, go, dead, flag, done, not, P, sec, truce, STILL, ground, timer, calm, hunt, show, wave } from './kit.js';
const { triggers, say, T, talk, nag, after, cards } = book('m9');
const H = [100.5, 27], HER = { ...P(...H), look: true }, FOES = ['h1', 'h2', 'h3', 'k1', 'k2', 'c1', 'c2', 'c3', 'k3', 'k4', 'y1', 'y2', 'y3', 'y4', 'y5', 'z1', 'z2', 'z3'];

// ---- the flood. It comes in from the left edge, four cells at a time, and never lets anybody out of its sight:
// it hurries when the fleet is far ahead and holds its breath when the fleet is in trouble. At the gate it keeps to the clock on the screen.
const LEFT = 80, STEP = 4;
const reach = (q) => { let x = 0; for (let c = 4; c < 104; c += 4) if (q.near('you', c * 256, 32 * 256, 9 * 256)) x = c; return x; };
triggers.push({ id: 'flood', if: { all: [{ at: sec(38) }, not({ flag: 'reached' })] }, repeat: 10, do: (q) => {
  const F = q.flags, x = F.front || 0; if (q.tick < (F.next || 0)) return [];
  const gap = reach(q) - x, last = F.lastAt ? F.lastAt + sec(LEFT) - q.tick : 0;
  const wait = F.lastAt ? Math.max(40, Math.floor(last * STEP / Math.max(STEP, 96 - x))) : gap > 32 ? 50 : gap > 24 ? 90 : gap > 16 ? 160 : 260;
  if (x >= 92) return [];
  return [flag('front', x + STEP), flag('next', q.tick + wait), ground(3, [1, 1, x + STEP, 42]), wave(0, 0, x + STEP + 1.5, 44, 5, 0, 1, { pct: 14 })];
} });
T('wave', { all: [{ timer: 'wave' }, not({ flag: 'reached' })] }, [{ win: 1, reason: 'wave' }]);

// ---- one: the picket
talk('start', { at: 20 }, [[0.1, 'harrow', 'warn', { ...P(26, 31) }], [3.5, 'harrow', 'fire'], [3.5, '', 'tYou', { vars: { point: 'squad:you' } }]]);
T('seen', { all: [done('start'), { flag: 'front' }] }, [say('ting', 'clock', { ...P(3, 30), look: true })]);
triggers.push({ id: 'crew', if: { at: 40 }, repeat: 40, do: [{ heal: { tag: 'you', pct: 12 } }, { heal: { tag: 'ada', pct: 10 } }, { heal: { p: 0, pct: 2 } }] }); // everybody mends what can be mended under way
// `or`: every stage also opens for a flagship that is simply past it, by whatever road, and after a while in any case
T('first', dead('h1', 'h2', 'h3'), [...hunt('h1', 'h2', 'h3'), say('harrow', 'she'), flag('stage', 2)], { or: [past('you', 36), ['start', 70]] });
talk('second', done('first'), [
  [7, show(43, 14, 8, 14), flag('ford'), ground(0, [41, 15, 45, 24]), { spawn: [at(1, 'thrower', 43, 9, { level: 2, tag: 'k1' }), at(1, 'tinder', 45, 10, { level: 2, tag: 'k2' })] }, go('k1', [[43, 19], [42, 27]], 'move'), go('k2', [[43, 19], [38, 30]], 'move'), say('ada', 'ford', { ...P(43, 18) })],
]);
// the ford is dry only while they come over it, so that nobody is drawn to the north bank, where no road leads on
T('fordShut', { all: [{ since: ['second', sec(20)] }, done('second'), dead('k1', 'k2'), not(anyNear(0, 43, 19, 6)), not(anyNear(0, 40, 9, 12))] }, [ground(3, [41, 15, 45, 24])]);
// ---- two: the tongue of fire. The Reef opens it once its tower stands before it (or, if the tower is lost, from the far bank)
const wall = near('tower', 43, 31, 5);
talk('fire', { all: [done('first'), { any: [near('you', 41, 31, 7), wall] }] }, [[0.5, 'ada', 'fireWall', { ...P(47, 32), look: true }], [3, (q) => (q.flags._part ? {} : say('', 'tTower', { vars: { point: 'squad:tower' }, ...P(43, 31) }))]], { or: [{ all: [done('first'), past('you', 48)] }, ['first', 45]] });
nag('nagTower', { all: [done('fire'), not(done('part'))] }, 14, '', 'tTower', { vars: { point: 'squad:tower' }, ...P(43, 31) });
T('part', { all: [done('fire'), { any: [wall, dead('tower')] }] }, [say('reef', 'part', { ...P(47, 32), look: true })], { or: [past('you', 50), ['fire', 45]] });
after('parted', { all: [done('part'), done('second'), { any: [dead('k1', 'k2'), past('you', 50), { since: ['part', sec(30)] }] }] }, 7, [ground(0, [46, 25, 50, 42]), flag('open'), flag('stage', 3),
  { spawn: [at(1, 'thrower', 62, 35, { level: 2, stance: 'hold', tag: 'c1' }), at(1, 'hulk', 58, 30, { level: 3, stance: 'hold', tag: 'c2' }), at(1, 'tinder', 63, 28, { level: 2, stance: 'hold', tag: 'c3' })] }]);
// the tower holds the fire apart from where it stands. Pulled away too early, the gap closes; once the flagship is across it may follow
const GAP = [46, 25, 50, 42], held = { any: [near('tower', 43, 31, 6), dead('tower'), { all: [done('fire'), { since: ['fire', sec(45)] }] }] };
T('across', { all: [done('parted'), past('you', 52)] }, [flag('open'), ground(0, GAP)]);
triggers.push({ id: 'shutGap', if: { all: [done('parted'), { flag: 'open' }, not(done('across')), not(held)] }, repeat: 10, do: [flag('open', 0), wave(44, 25, 51, 43, -8, 0, 1, { p: 0, pct: 12 }), say('', 'tTower', { vars: { point: 'squad:tower' }, ...P(43, 31) })] });
triggers.push({ id: 'closed', if: { all: [done('parted'), { flag: 'open', is: 0 }, { since: ['shutGap', 20] }, not({ flag: 'fired' })] }, repeat: 1, do: [flag('fired'), ground(3, GAP)] });
triggers.push({ id: 'openGap', if: { all: [{ flag: 'fired' }, held, not(done('across'))] }, repeat: 40, do: [flag('open'), flag('fired', 0), ground(0, GAP)] });
talk('sails', done('parted'), [[4, { spawn: [at(0, 'ferry', 52, 20, { level: 2, tag: 'al1', ai: { mode: 'hunt' } }), at(0, 'ferry', 49, 19, { tag: 'al2', ai: { mode: 'hunt' } })] }, say('ting', 'sails', { ...P(52, 21) })]]);
T('crest', { all: [done('parted'), dead('c1', 'c2', 'c3')] }, [say('ting', 'crest')], { or: [{ all: [done('parted'), past('you', 72)] }, ['across', 60]] });
// Ada turns broadside by herself and stays: from here on she is nobody's to command
talk('rear', done('crest'), [
  [9, show(69, 12, 8, 14), { spawn: [at(1, 'hulk', 69, 9, { level: 2, tag: 'k3' }), at(1, 'thrower', 71, 8, { level: 2, tag: 'k4' })] }, go('k3', [[69, 19], [68, 28]], 'move'), go('k4', [[69, 19], [70, 27]], 'move'), say('ada', 'behind', { ...P(69, 18) })],
  [4.5, 'ada', 'stay'], [0.1, { ai: { tag: 'ada', mode: 'guard', ...P(70, 29), r: 14 } }],
]);
// ---- three: the gate. The clock comes up; the last ones stand right in front of her, and then Harrow comes himself.
T('last', { all: [done('rear'), { any: [near('you', 80, 31, 9), anyNear(0, 84, 30, 5), dead('k3', 'k4')] }] }, [flag('stage', 4), (q) => flag('lastAt', q.tick), timer('wave', LEFT, 'story.m9.timer'), show(94, 29, 9, 12),
  { spawn: [at(1, 'tinder', 90, 27, { tag: 'y3' }), at(1, 'thrower', 90, 34, { n: 5, stance: 'hold', tag: 'y4' }), at(1, 'hulk', 94, 28, { level: 2, stance: 'hold', tag: 'y1' }), at(1, 'thrower', 95, 33, { level: 2, stance: 'hold', tag: 'y2' })] }, { spawn: [at(0, 'piler', 74, 31, { level: 2, tag: 'al3', ai: { mode: 'hunt' } }), at(0, 'arbalest', 72, 32, { level: 2, tag: 'al4', ai: { mode: 'hunt' } })] }, say('ada', 'more', { ...P(93, 29) })], { or: [past('you', 88), ['rear', 30]] });
after('last2', done('last'), 16, [{ spawn: [at(1, 'hulk', 86, 10, { level: 2, tag: 'y5' })] }, go('y5', [[85, 19], [88, 28]], 'move'), show(86, 14, 7, 10)]);
after('daily', done('last2'), 1.5, [say('harrow', 'daily')]);
T('way', { all: [done('last2'), dead('y1', 'y2', 'y4', 'y5')] }, [{ spawn: [at(1, 'hulk', 85, 11, { level: 2, tag: 'z1' }), at(1, 'thrower', 84, 9, { level: 2, tag: 'z2' }), at(1, 'tinder', 87, 10, { tag: 'z3' })] }, go('z1', [[85, 19], [88, 28]], 'move'), go('z2', [[85, 19], [87, 28]], 'move'), go('z3', [[85, 19], [92, 28]]),
  say('ting', 'way', { vars: { point: 'squad:you' }, ...P(...H) })], { or: [{ all: [done('last2'), near('you', ...H, 5), { since: ['last2', sec(35)] }] }] });
// nobody can hear her yet, so her ships are not on the field until somebody is there to hear
T('voice', { all: [done('last'), past('you', 87)] }, [show(...H, 7, 200), { spawn: at(0, 'hulk', ...H, { level: 2, keep: true, mute: true, linked: false, stance: 'hold', tag: 'six' }) }, say('palm', 'hers', HER)]);
triggers.push({ id: 'hold30', if: done('voice'), repeat: 10, do: { heal: { tag: 'six', pct: 100 } } });
T('reached', { all: [near('you', ...H, 5), done('way'), done('voice')] }, [flag('reached'), flag('stage', 5), flag('six', 'lit'), { unmute: 'six' }, { timerOff: 'wave' }, truce(0), truce(1), ...calm(...FOES), { goal: 'reach' }]);
talk('hail', done('reached'), [
  [1.2, 'harrow', 'stop', HER], [3.5, 'man', 'who', HER], [4.5, 'ada', 'your'], [3, flag('askHold'), say('', 'tSame', { vars: { point: 'squad:six' }, ...HER })],
]);
nag('nagSame', { all: [done('hail'), not({ flag: 'hold_down' })] }, 25, 'man', 'still');
after('silence', done('hail'), 200, []);
T('keeps', { all: [done('silence'), not({ flag: 'hold' })] }, [say('man', 'keep')]);
after('keeps2', done('keeps'), 5, [{ win: 1, reason: 'silent' }]);
// every time a finger lands she asks, so that the answer always has its question
triggers.push({ id: 'asks', if: { all: [{ event: { type: 'answered', id: 'hold_down' } }, not({ flag: 'hold' })] }, repeat: 5, do: [flag('_asks'), say('man', 'until', { ms: 2600, vars: { stay: true } })] });
T('asks1', { all: [{ flag: 'hold_down' }, not({ flag: '_asks' })] }, [say('man', 'until', { ms: 2600, vars: { stay: true } })]);
// she lets go: engines, the ships come out of the hinge, the gate begins to fall. Six seconds without a word.
talk('today', { flag: 'hold' }, [[0.1, 'you', 'today', { kind: 'player' }], [4, 'man', 'copy'],
  [4, say('man', 'letGo', HER), { goal: 'today' }], [3.8, { release: 'six' }, flag('sixOut'), go('six', [[95, 28], [88, 30]], 'move')], [2, flag('gateFalls'), ground(2, [101, 15, 103, 18])], [1.6, ground(2, [101, 19, 103, 21])], [1.6, ground(2, [101, 22, 103, 24])], [1.6, { win: 0, reason: 'home' }]]);

export default {
  id: 'm9', map: MAPS.gateWide, teach: true, hud: ['unit', 'slow', 'flag'], hide: ['res'], six: 'grey',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'wane', controller: 'bot', team: 1, passive: true }],
  options: { units: 'stance', link: false, tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, players: [{ money: { army: 400, expand: 0, tech: 0 }, capPlus: 600 }, { money: 0 }], flag: 'you',
    squads: [
      at(0, 'hulk', 9, 33, { level: 3, tag: 'you' }), at(0, 'thrower', 11, 29, { level: 3, tag: 'ada' }), at(0, 'ferry', 10, 37, { level: 3, tag: 'sail' }), at(0, 'piler', 13, 32, { level: 3, tag: 'tower' }),
      at(1, 'hulk', 26, 30, { level: 2, stance: 'hold', tag: 'h1' }), at(1, 'thrower', 30, 34, { level: 2, stance: 'hold', tag: 'h2' }), at(1, 'tinder', 28, 27, { stance: 'hold', tag: 'h3' }),
    ],
  },
  names: { you: 'you', ada: 'ada', sail: 'ting', tower: 'reefTower', six: 'six', al1: 'swell', al2: 'swell', al3: 'reef', al4: 'reef' }, foe: 'harrow',
  goals: [{ id: 'reach', key: 'story.m9.gReach', at: [{ ...P(28, 31), off: '_first' }, { ...P(43, 31), off: 'open' }, { ...P(62, 32), off: '_crest' }, { ...P(88, 30), off: '_way' }, P(...H)] }],
  triggers, lose: { all: [dead('you'), not({ flag: 'reached' })] },
  press: [{ id: 'hold', on: 'askHold', mode: 'release', text: 'story.press', ms: 1500 }],
  open: cards('open', [['river'], ['fleet'], ['dam']]), close: cards('close', [['rope'], ['river'], ['disc'], ['wheat'], ['dark']]),
};
