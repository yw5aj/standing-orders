// m1 Open the Gate. Teaches: drag, light, ability, the hinge, and the one long press.
import { MAPS } from './maps.js';
import { book, STILL, at, near, go, dead, flag, done, not, P, sec, cast, wave, ground, hunt, longDay } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m1');
const H = [50.5, 25];

T('start', { at: 20 }, [say('ada', 'tower'), say('', 'tDrag', { vars: { point: 'squad:ada' } })]);
T('moved', not(near('ada', 11, 31, 1.5)), [say('ada', 'light')]);
nag('nagDrag', { all: [{ at: sec(14) }, not(done('moved'))] }, 12, '', 'tDrag', { vars: { point: 'squad:ada' } });
T('stump', dead('stump'), [say('ada', 'twitch'), flag('hud_unit'), beacon(22, 27)]);
// the swarm runs along the bank into the Curtain
talk('swarm', done('stump'), [
  [5.5, { spawn: [at(1, 'glider', 45, 25, { tag: 'sw1', n: 6 }), at(1, 'glider', 47, 27, { tag: 'sw2', n: 6 })] }, go('sw1', [[24, 27]]), go('sw2', [[24, 28]]), say('ada', 'swarm')],
  [1, '', 'tCurtain', { vars: { point: 'unit' } }],
]);
talk('six', { all: [done('swarm'), dead('sw1', 'sw2')] }, [
  [1.5, 'man', 'here'], [3.8, (q) => (q.alive('lash') ? say('ada', 'crest', { ...P(33, 33), look: true }) : {})], [3.5, flag('hud_retreat'), say('', 'tRetreat', { vars: { point: 'retreat' } })],
]);
T('lash', dead('lash'), [say('ada', 'crestDone'), beacon(30, 27)]);
after('lash2', done('lash'), 8, [beacon(38, 27)]);
// a side party comes over the ford behind whoever took the crest
talk('side', done('lash'), [[7, { spawn: [at(1, 'piler', 35, 12, { tag: 'd1', n: 4 }), at(1, 'glider', 36, 10, { tag: 'd2', n: 5 })] }, go('d1', [[35, 20], [33, 26]]), go('d2', [[35, 20], [28, 27]]), say('ada', 'side', { ...P(35, 20), look: true })]]);
T('guard', { all: [done('side'), dead('guard1', 'guard2', 'd1', 'd2')] }, [{ goal: 'clear' }, beacon(46, 27)]);
talk('hinge', done('guard'), [[1, 'ada', 'needHard'], [3, 'man', 'hardest'], [2, '', 'tHinge', { vars: { point: 'squad:six' }, ...P(...H), look: true }]]);
nag('nagHinge', { all: [done('hinge'), not({ flag: 'in' })] }, 20, '', 'tHinge', { vars: { point: 'squad:six' } });
T('in', { all: [done('hinge'), near('six', ...H, 2.2)] }, [flag('in'), { goal: 'hinge' }, { order: { tag: 'six', type: 'stance', stance: 'hold' } }]);
talk('open', done('in'), [
  [1.5, 'man', 'wedged'], [3, ground(3, [1, 18, 13, 22], [18, 18, 32, 22], [37, 18, 54, 22]), say('man', 'open', { ...P(47, 20), look: true })], [3.5, 'tom', 'shadow'], [4.5, 'tom', 'kid'], [4.5, 'man', 'box'], [3, 'man', 'alive'],
  [3.5, { spawn: [at(1, 'piler', 56, 9, { tag: 'c1', n: 4 }), at(1, 'arbalest', 58, 8, { tag: 'c2', n: 4 })] }, go('c1', [[46, 12], [35, 20], [46, 26]]), go('c2', [[46, 12], [35, 20], [44, 27]]), say('ada', 'counter', { ...P(53, 9), look: true })],
]);
after('c3', done('open'), 14, [{ spawn: [at(1, 'glider', 57, 35, { tag: 'c3', n: 7 })] }, go('c3', [[48, 34], [47, 26]])]);
after('c4', done('c3'), 24, [{ spawn: [at(1, 'arbalest', 57, 9, { tag: 'c4', n: 5 }), at(1, 'piler', 57, 36, { tag: 'c5', n: 4 })] }, go('c4', [[46, 12], [35, 20], [45, 27]]), go('c5', [[48, 35], [48, 27]]), say('ada', 'both')]);
const beaten = { all: [done('c4'), dead('c1', 'c2', 'c3', 'c4', 'c5')] };
T('beaten', { any: [beaten, { all: [done('c4'), { flag: 'late' }] }] }, [{ goal: 'keep' }]);
after('late', done('c4'), 75, [flag('late')]);
talk('ask', done('beaten'), [
  [1.5, 'ada', 'more', { ...P(60, 9), look: true }],
  [0.1, { spawn: [at(1, 'piler', 60, 8, { tag: 'z1', ai: null }), at(1, 'bell', 63, 9, { tag: 'z2', ai: null }), at(1, 'arbalest', 62, 35, { tag: 'z3', ai: null }), at(1, 'piler', 60, 36, { tag: 'z4', ai: null })] }],
  [3.5, 'ada', 'cutoff'], [4, 'ada', 'someone'], [3.5, 'man', 'already'], [2.5, flag('askHold'), say('', 'tHold', { vars: { point: 'squad:six' }, ...P(...H), look: true })],
]);
nag('nagHold', { all: [done('ask'), not({ flag: 'hold' })] }, 15, '', 'tHold');
after('fall', done('ask'), 45, [...hunt('z1', 'z2', 'z3', 'z4'), go('z1', [[46, 12], [35, 20], [49, 25]]), go('z2', [[46, 12], [35, 20], [44, 27]]), go('z3', [[46, 34], [47, 27]]), go('z4', [[46, 34], [49, 25]])]);
talk('held', { flag: 'hold' }, [[0.1, { keep: 'six' }], [0.7, say('man', 'until', { ms: 2600 }), wave(35, 22, 48.5, 34, -13, 0, 1.4, { p: 0 })], [1.5, ground(3, [37, 23, 48, 33]), { mute: 'six' }], [0.4, flag('six', 'grey')], [2.4, { goal: 'hold' }, { win: 0, reason: 'held' }]]);

export default {
  id: 'm1', map: MAPS.gate, simple: true, teach: true, hud: [], six: 'here',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'chord', controller: 'bot', team: 1, passive: true }],
  options: { units: 'stance', link: true, tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, players: [{ money: { army: 200, expand: 390, tech: 0 } }, { money: 0 }],
    relays: [{ p: 0, ...P(14, 30) }],
    squads: [
      at(0, 'thrower', 11, 31, { level: 2, tag: 'ada' }), at(0, 'hulk', 9, 35, { level: 2, tag: 'six' }),
      at(1, 'piler', 22, 29, { n: 2, hpPct: 60, stance: 'hold', tag: 'stump' }),
      at(1, 'arbalest', 34, 33, { n: 4, stance: 'hold', tag: 'lash' }),
      at(1, 'piler', 47, 26, { n: 3, stance: 'hold', tag: 'guard1' }), at(1, 'arbalest', 48, 31, { n: 3, stance: 'hold', tag: 'guard2' }),
    ],
  },
  goals: [{ id: 'clear', key: 'story.m1.gClear' }, { id: 'hinge', key: 'story.m1.gHinge' }, { id: 'keep', key: 'story.m1.gKeep' }],
  triggers, lose: { all: [{ any: [dead('six'), longDay(20)] }, not({ flag: 'hold' })] },
  press: [{ id: 'hold', on: 'askHold', mode: 'hold', text: 'story.press', ms: 1500 }],
  open: cards('open', [['river'], ['dam'], ['wheat'], ['fleet']]), close: cards('close', [['river'], ['city'], ['dark']]),
};
