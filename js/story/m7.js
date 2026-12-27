// m7 Tying the Rope. Carry sleepers home across three lanes of fire; decide when to stop going back for more.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, ground, timer, show } from './kit.js';
const { triggers, say, T, talk, nag, after, cards } = book('m7');
const S = ['s1', 's2', 's3'], home = (t) => near(t, 9, 23, 9), pair = [[0, 1], [0, 2], [1, 2]];

talk('start', { at: 20 }, [[0.1, 'ting', 'other'], [3.5, 'ting', 'cross'], [3.5, '', 'tPick', { vars: { point: 'pt' }, ...P(32, 34) }]]);
// Ting stopping beside a squad is enough; so is Ting coming home. The marker follows: the sleepers while she is empty, home while she carries
const order = (tag, type, o) => ({ order: { tag, type, ...o } }), empty = not({ flag: 'full' });
S.forEach((t, i) => {
  const [x, y] = [[32, 34], [53, 11], [75, 34]][i];
  triggers.push({ id: 'take' + i, if: { all: [{ at: 40 }, empty, { asleep: t }, near('ting', x, y, 4), { idle: 'ting' }] }, repeat: 40, do: order(t, 'pickup', { transportTag: 'ting' }) });
  triggers.push({ id: 'on' + i, if: { event: { type: 'boarded', tag: t } }, repeat: 1, do: [flag('full'), flag('got' + i), flag('free', 0)] }, { id: 'off' + i, if: { event: { type: 'unloaded', tag: t } }, repeat: 1, do: [flag('full', 0), flag('free'), (q) => (q.near(t, 9 * 256, 23 * 256, 9 * 256) ? {} : flag('got' + i, 0))] });
});
triggers.push({ id: 'free', do: flag('free') }, { id: 'set', if: { all: [{ flag: 'full' }, not({ flag: 'gotP' }), near('ting', 9, 23, 5)] }, repeat: 60, do: order('ting', 'land', P(9, 23)) });
triggers.push({ id: 'takeP', if: { all: [done('tower'), empty, near('ting', 14, 30, 3.5), { idle: 'ting' }] }, repeat: 40, do: order('plug', 'pickup', { transportTag: 'ting', home: false }) });
triggers.push({ id: 'onP', if: { event: { type: 'boarded', tag: 'plug' } }, repeat: 1, do: [flag('full'), flag('gotP')] }, { id: 'offP', if: { event: { type: 'unloaded', tag: 'plug' } }, repeat: 1, do: [flag('full', 0), flag('gotP', 0)] });
triggers.push({ id: 'setP', if: { all: [{ flag: 'gotP' }, near('ting', 57, 23, 3)] }, repeat: 60, do: order('ting', 'land', P(57, 23)) });
triggers.push({ id: 'mend', if: { at: 40 }, repeat: 40, do: { heal: { tag: 'ting', pct: 3 } } });
T('up', { event: { type: 'boarded' } }, [say('ting', 'light'), say('', 'tLand', { vars: { point: 'pt' }, ...P(9, 23) })]);
S.forEach((t, i) => T('h' + (i + 1), { all: [{ at: 40 }, home(t)] }, [{ wake: { tag: t } }]));
T('knot1', { any: S.map((_, i) => done('h' + (i + 1))) }, [flag('knots', 1), say('ting', 'knot1')]);
after('harrow1', done('knot1'), 6, [say('harrow', 'boats'), { spawn: [at(1, 'tinder', 45, 30, { tag: 'x1', n: 6 })] }, go('x1', [[22, 27], [11, 24]])]);
T('knot2', { any: pair.map(([a, b]) => ({ all: [done('h' + (a + 1)), done('h' + (b + 1))] })) }, [say('ting', 'knot2'), { goal: 'two' }]);
talk('choose', { all: [done('knot2'), not(done('all'))] }, [[4, 'ting', 'third'], [3.5, flag('askTie'), say('', 'tTie')], [8, { spawn: [at(1, 'tinder', 45, 12, { tag: 'x2', n: 8 })] }, go('x2', [[22, 15], [11, 22]])]]);
T('all', { all: [done('h1'), done('h2'), done('h3')] }, [say('ting', 'all'), { goal: 'three' }]);
triggers.push({ id: 'ebbSay', if: { all: [{ event: { type: 'tideTurn', phase: 'ebb' } }, not({ flag: 'tie' }), not(done('all'))] }, repeat: 3000, do: [say('ting', 'shifts')] });
after('t1', { at: 1 }, 420, [say('ting', 'big')]);
after('t2', { at: 1 }, 520, []);
T('late', { all: [done('t2'), not(done('knot2'))] }, [{ win: 1, reason: 'late' }]);
after('t3', { at: 1 }, 700, []);
T('late2', { all: [done('t3'), not(done('down'))] }, [{ win: 1, reason: 'late' }]);
T('tied2', { all: [{ any: [{ flag: 'tie' }, done('t2')] }, done('knot2'), not(done('all'))] }, [say('ting', 'leave')]);
// the rope is whole; one job is left, and the choice about the third is closed
talk('tower', { any: [done('tied2'), done('all')] }, [
  [4, 'ting', 'pull'], [4, 'other', 'pulled'],
  [4.5, { spawn: [at(0, 'piler', 14, 30, { n: 4, stance: 'hold', tag: 'plug' })] }, { spawn: at(1, 'thrower', 58, 25, { n: 6, stance: 'hold', tag: 'x3' }) }, say('reef', 'use')],
  [4, '', 'tPlug', { vars: { point: 'pt' }, ...P(57, 23) }],
]);
nag('nagPlug', { all: [done('tower'), not(done('down'))] }, 30, '', 'tPlug');
T('down', { all: [done('tower'), near('plug', 57, 23, 4)] }, [{ keep: 'plug' }, say('reef', 'roots'), timer('root', 45, 'story.m7.timer')]);
talk('come', done('down'), [
  [5, say('harrow', 'dont'), { spawn: [at(1, 'tinder', 70, 12, { tag: 'x4', n: 6 })] }, go('x4', [[57, 22]])],
  [14, { spawn: [at(1, 'tinder', 70, 36, { tag: 'x5', n: 6 }), at(1, 'thrower', 56, 40, { tag: 'x6', n: 3 })] }, go('x5', [[57, 24]]), go('x6', [[57, 26]])],
]);
// one party for the tower, one for the rope at home; whoever took everybody along has nobody there
after('rope', done('down'), 9, [show(28, 30, 9, 16), { spawn: [at(1, 'tinder', 34, 36, { tag: 'x7', n: 9, level: 2 })] }, go('x7', [[24, 38], [12, 36], [9, 23]], 'move')]);
after('cut', { all: [done('rope'), near('x7', 9, 23, 6), not(anyNear(0, 9, 23, 9))] }, 6, []);
T('lostRope', { all: [done('cut'), near('x7', 9, 23, 8), not(anyNear(0, 9, 23, 9))] }, [{ win: 1, reason: 'cut' }]);
T('shut', { timer: 'root' }, [{ timerOff: 'root' }, { goal: 'plug' }, say('reef', 'takes')]);
talk('end', done('shut'), [[4, ground(0, [62, 1, 68, 44]), say('ting', 'narrow', { ...P(65, 23), look: true })], [4, 'ting', 'oneLeft'], [4.5, (q) => ({ win: 0, reason: q.flags._all ? 'three' : 'two' })]]);

export default {
  id: 'm7', map: MAPS.lanes, teach: true, hud: ['unit', 'retreat', 'slow', 'stance', 'flag', 'tide', 'f0', 'f1'], six: 'grey',
  players: [{ faction: 'ebb', controller: 'human', team: 0 }, { faction: 'wane', controller: 'bot', team: 1, passive: true }],
  options: { tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: { phase: 'flood', ticksLeft: 900 }, players: [{ money: { army: 300, expand: 100, tech: 0 }, charges: 2 }, { money: 0 }], flag: 'ting', relays: [{ p: 0, ...P(17, 12) }, { p: 0, ...P(17, 34) }],
    squads: [
      at(0, 'ferry', 12, 23, { level: 3, tag: 'ting' }),
      at(0, 'slinger', 32, 34, { n: 5, stance: 'hold', linked: false, sleep: true, tag: 's1' }), at(0, 'warden', 53, 11, { n: 5, stance: 'hold', linked: false, sleep: true, tag: 's2' }), at(0, 'caller', 75, 34, { n: 4, stance: 'hold', linked: false, sleep: true, tag: 's3' }),
      at(1, 'thrower', 32, 23, { n: 3, stance: 'hold', tag: 'k1' }), at(1, 'thrower', 55, 24, { n: 3, stance: 'hold', tag: 'k2' }), at(1, 'thrower', 50, 36, { n: 4, stance: 'hold', tag: 'k3' }),
      at(1, 'thrower', 74, 20, { n: 4, stance: 'hold', tag: 'k4' }), at(1, 'hulk', 73, 23, { n: 2, stance: 'hold', tag: 'k5' }),
    ],
  },
  goals: [{ id: 'two', key: 'story.m7.gTwo', at: [{ ...P(9, 23), off: 'free' }, { ...P(32, 34), off: 'got0' }, { ...P(53, 11), off: 'got1' }], count: { flag: 'knots', of: 2 } }, { id: 'three', key: 'story.m7.gThree', at: [{ ...P(75, 34), off: 'got2' }, P(9, 23)], from: '_knot2' }, { id: 'plug', key: 'story.m7.gPlug', at: [{ squad: 'plug', ...P(14, 30), off: 'gotP' }, P(57, 23)], from: '_tower' }],
  names: { ting: 'ting', s1: 'sleep1', s2: 'sleep2', s3: 'sleep3', plug: 'plug' }, foe: 'harrow', hide: ['res'],
  triggers, lose: { any: [{ all: [dead('ting'), not(done('down'))] }, { all: [done('tower'), dead('plug')] }, { all: [{ any: pair.map(([a, b]) => dead(S[a], S[b])) }, not(done('knot2'))] }] },
  press: [{ id: 'tie', on: 'askTie', mode: 'hold', text: 'story.pressTie', ms: 1200, open: true, until: '_tower~' }],
  open: cards('open', [['rope'], ['dam'], ['rope']]), close: cards('close', [['rope'], ['dam'], ['river']]),
};
