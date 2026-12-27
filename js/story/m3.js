// m3 Holding the Rope. The Swell: move at flood, sleep at ebb, leave the next order before you do.
import { MAPS } from './maps.js';
import { book, at, near, go, dead, flag, done, not, P, sec, truce, show } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m3');
const SITES = [[34, 9], [36, 34], [57, 12], [61, 33], [69, 22]];
const CREW = ['shield', 'mirror', 'eddy', 'ferry'];
const EBB = { all: [{ event: { type: 'tideTurn', phase: 'ebb' } }, not(done('four'))] }, FLOOD = { event: { type: 'tideTurn', phase: 'flood' } };

talk('start', { at: 20 }, [[0.1, 'ting', 'taut'], [3, '', 'tRide', { vars: { point: 'pt' }, ...P(34, 9) }]]);
SITES.forEach((_, i) => T('b' + i, { all: [{ at: 40 }, not({ well: [i, 1] })] }, i < 2 ? [beacon(...[[29, 10], [31, 34]][i])] : []));
// two of the five hang on one strand: when either falls, the other goes with it. The last one does not defend itself.
T('pairA', done('b2'), [{ ruin: { ...P(61, 33), r: 512, p: 1 } }]); T('pairB', done('b3'), [{ ruin: { ...P(57, 12), r: 512, p: 1 } }]);
T('pair', { all: [done('b2'), done('b3')] }, [say('ting', 'pair', { ...P(59, 22) })]);
T('quiet', { all: [0, 1, 2, 3].map((i) => done('b' + i)).concat({ any: CREW.map((t) => near(t, 69, 22, 10)) }) }, [say('ting', 'noFight', { ...P(69, 22) })]);
after('rope0', done('b0'), 8, [beacon(43, 10)]); after('rope1', done('b1'), 8, [beacon(44, 31)]);
// n of the five towers are down
const count = (n) => { const out = [], pick = (from, left, got) => { if (!left) { out.push({ all: got.map((i) => done('b' + i)) }); return; } for (let i = from; i <= 5 - left; i++) pick(i + 1, left - 1, [...got, i]); }; pick(0, n, []); return { any: out }; };
T('one', count(1), [say('ting', 'one')]);
T('two', count(2), [say('ting', 'two')]);
T('three', count(3), [beacon(58, 22)]);
T('four', { all: [0, 1, 2, 3, 4].map((i) => done('b' + i)) }, [{ goal: 'all' }]);
[1, 2, 3, 4, 5].forEach((n) => T('n' + n, count(n), [flag('towers', n)]));
// every ebb: both sides stop. Twenty seconds in which the only thing that moves is what you say next.
// whoever was lost is replaced once by the next in line on the rope
const KIT = { shield: 'warden', mirror: 'slinger', eddy: 'caller', ferry: 'ferry' };
const more = (q) => CREW.filter((t) => !q.alive(t) && !q.flags['new_' + t]).flatMap((t, i) => [flag('new_' + t), { spawn: at(0, KIT[t], 13, 19 + i * 3, { level: 2, tag: t }) }]);
triggers.push({ id: 'sleep', if: EBB, repeat: 40, do: [truce(1), { sleep: { p: 0 } }, { heal: { p: 0, pct: 60 } }, (q) => ({ tide: q.flags._ebb1 ? 160 : 300 })] });
triggers.push({ id: 'wake', if: FLOOD, repeat: 40, do: [truce(1, false), { wake: { p: 0 } }, more] });
// the first time already a pillar walks up to the sleepers, stands among them, and goes away again
talk('ebb1', EBB, [
  [0.5, 'ting', 'asleep1'],
  [1, (q) => { const [x, y] = [...SITES.map(([a, b]) => [a - 4, b]), [22, 22]].find(([a, b]) => CREW.some((t) => q.near(t, a * 256, b * 256, 8 * 256))) || [30, 22]; return [{ spawn: at(1, 'piler', x + 7, y, { tag: 'watch', n: 5, ai: null }) }, go('watch', [[x, y]], 'move')]; }],
  [3.3, 'ting', 'stands'], [4, 'ting', 'leaves'], [0.5, go('watch', [[66, 22]], 'move')],
]);
T('flood1', { all: [done('ebb1'), FLOOD] }, [say('ting', 'wake')]);
after('easy', done('flood1'), 4, [say('ting', 'easiest')]);
after('answer1', done('flood1'), 6, [{ spawn: [at(1, 'glider', 72, 27, { tag: 'r1', n: 5 })] }, go('r1', [[50, 28], [36, 30]])]);
talk('ebb2', { all: [done('flood1'), EBB] }, [[0.5, 'ting', 'asleep2']]);
T('flood2', { all: [done('ebb2'), FLOOD] }, []);
talk('ebb3', { all: [done('flood2'), EBB] }, [[0.5, 'ting', 'asleep3']]);
T('flood3', { all: [done('ebb3'), FLOOD] }, []);
talk('ebb4', { all: [done('flood3'), EBB] }, [[0.5, 'ting', 'last']]);
T('flood4', { all: [done('ebb4'), FLOOD] }, []);
T('missed', { all: [done('flood4'), EBB] }, [{ win: 1, reason: 'late' }]);
after('tide', { at: 1 }, 34, [flag('hud_tide'), say('', 'tTide', { vars: { point: 'tide' } })]);
talk('end', done('four'), [[1.5, truce(1), { tide: 60 }, say('ting', 'early')], [4, { sleep: { p: 0 } }, say('ting', 'allDown')], [5, 'ting', 'alone'], [7, { win: 0, reason: 'rope' }]]);

export default {
  id: 'm3', map: MAPS.swell, teach: true, hud: ['unit', 'retreat', 'slow', 'f1'], six: 'grey',
  players: [{ faction: 'ebb', controller: 'human', team: 0 }, { faction: 'chord', controller: 'bot', team: 1, passive: true }],
  options: { tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: { phase: 'flood', ticksLeft: 960 }, players: [{ money: { army: 390, expand: 200, tech: 0 }, charges: 0 }, { money: 0 }],
    relays: [{ p: 0, ...P(21, 13) }, { p: 0, ...P(21, 31) }], wells: [0, 1, 2, 3, 4].map((i) => ({ i, p: 1, miners: 0 })),
    squads: [
      at(0, 'warden', 13, 18, { level: 2, tag: 'shield' }), at(0, 'slinger', 12, 26, { level: 2, tag: 'mirror' }), at(0, 'caller', 15, 23, { level: 2, tag: 'eddy' }), at(0, 'ferry', 11, 22, { level: 2, tag: 'ferry' }),
      at(1, 'arbalest', 37, 10, { stance: 'hold', tag: 'g0' }), at(1, 'piler', 38, 33, { stance: 'hold', tag: 'g1' }), at(1, 'arbalest', 40, 35, { n: 6, stance: 'hold', tag: 'g1b' }),
      at(1, 'arbalest', 60, 11, { level: 2, stance: 'hold', tag: 'g2' }), at(1, 'piler', 59, 14, { level: 2, stance: 'hold', tag: 'g3' }),
      at(1, 'arbalest', 63, 33, { stance: 'hold', tag: 'g4' }), 
    ],
  },
  goals: [{ id: 'all', key: 'story.m3.gAll', at: SITES.map(([x, y], i) => ({ ...P(x, y), off: '_b' + i })), count: { flag: 'towers', of: 5 } }],
  names: { shield: 'shield', mirror: 'mirror', eddy: 'eddy', ferry: 'ferry', watch: 'watch' }, foe: 'reef', rename: { well: 'story.tower' }, hide: ['res'],
  triggers, lose: dead('shield', 'mirror', 'eddy', 'ferry'),
  open: cards('open', [['rope'], ['river'], ['rope']]), close: cards('close', [['rope'], ['rope'], ['dark']]),
};
