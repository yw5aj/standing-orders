// m1 Open the Gate. Teaches: drag, light, ability, the hinge, and the one long press.
import { MAPS } from './maps.js';
import { book, STILL, at, near, go, dead, flag, done, not, anyNear, P, sec, cast, wave, ground, hunt, longDay, show, timer, truce } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m1');
const H = [50.5, 25], HER = { ...P(...H), look: true }, HOLD = 75;

T('start', { at: 20 }, [say('ada', 'tower'), say('', 'tDrag', { vars: { point: 'squad:ada' } })]);
T('moved', not(near('ada', 11, 31, 1.5)), [say('ada', 'light')]);
nag('nagDrag', { all: [{ at: sec(14) }, not(done('moved'))] }, 12, '', 'tDrag', { vars: { point: 'squad:ada' } });
T('stump', dead('stump'), [say('ada', 'twitch'), flag('hud_unit'), beacon(22, 27)]);
// the swarm runs along the bank into the Curtain
talk('swarm', done('stump'), [
  [3, show(38, 27, 10, 14), { spawn: [at(1, 'glider', 45, 25, { tag: 'sw1', n: 6 }), at(1, 'glider', 47, 27, { tag: 'sw2', n: 6 })] }, go('sw1', [[24, 27]]), go('sw2', [[24, 28]]), say('ada', 'swarm')],
]);
// the Curtain is taught when there is something in front of it
T('curtain', { all: [done('swarm'), anyNear(1, 37, 27, 4)] }, [say('', 'tCurtain', { vars: { point: 'unit' } })]);
talk('six', { all: [done('swarm'), dead('sw1', 'sw2')] }, [
  [1.5, 'man', 'here'], [3.8, (q) => (q.alive('lash') ? say('ada', 'crest', { ...P(33, 33), look: true }) : {})],
], { or: [['swarm', 75]] });
// whoever walks past the crest is told what is still up there, and the marker stays on it
nag('nagCrest', { all: [done('six'), not(done('lash')), { any: [near('ada', 44, 28, 9), near('six', 44, 28, 9), { since: ['six', sec(40)] }] }] }, 6, 'ada', 'crestLeft', { ...P(34, 33), look: true });
// Retreat is taught by whoever needs it
T('hurt', { all: [{ any: [{ hp: ['ada', 55] }, { hp: ['six', 55] }] }, not(done('in'))] }, [flag('hud_retreat'), say('', 'tRetreat', { vars: { point: 'retreat' } })]);
T('lash', dead('lash'), [say('ada', 'crestDone'), beacon(30, 27)]);
after('lash2', done('lash'), 8, [beacon(38, 27)]);
// a side party comes over the ford behind whoever took the crest
talk('side', done('lash'), [[7, show(35, 15, 6, 12), { spawn: [at(1, 'piler', 35, 12, { tag: 'd1', n: 4 }), at(1, 'glider', 36, 10, { tag: 'd2', n: 5 })] }, go('d1', [[35, 20], [33, 26]]), go('d2', [[35, 20], [28, 27]]), say('ada', 'side', { ...P(35, 20), look: true })]]);
// the marker goes to whoever is left between here and the gate
const LEFT = [['lash', 34, 33], ['guard1', 47, 26], ['guard2', 48, 31], ['d1', 35, 20], ['d2', 35, 20]];
triggers.push({ id: 'later', do: [flag('no_d1'), flag('no_d2')] }, { id: 'came', if: { fired: 'side~2' }, do: [flag('no_d1', 0), flag('no_d2', 0)] });
LEFT.forEach(([t], i) => T('no_' + t, { all: [i < 3 ? { at: 40 } : { since: ['came', 40] }, dead(t)] }, [flag('no_' + t), (q) => flag('cleared', (q.flags.cleared || 0) + 1)]));
T('guard', { all: [done('side'), dead('guard1', 'guard2', 'd1', 'd2')] }, [{ goal: 'clear' }, beacon(46, 27)], { or: [{ all: [done('side'), { since: ['side~2', sec(90)] }, dead('guard1', 'guard2')] }] });
talk('hinge', done('guard'), [[1, 'ada', 'needHard'], [3, 'man', 'hardest'], [2, '', 'tHinge', { vars: { point: 'squad:six' }, ...P(...H), look: true }]]);
triggers.push({ id: 'mend', if: { all: [{ at: 40 }, not({ flag: 'askHold' })] }, repeat: 40, do: [{ heal: { p: 0, pct: 5 } }] });
// Ada has more than one ship
[1, 2].forEach((n) => after('back' + n, { all: [{ at: 40 }, dead('ada'), not({ flag: 'askHold' }), ...(n === 2 ? [done('back1')] : [])] }, 4, [{ spawn: at(0, 'thrower', 12, 30, { level: 2, tag: 'ada' }) }, n === 1 ? say('ada', 'newShip1') : say('ada', 'newShip2')]));
nag('nagHinge', { all: [done('hinge'), not({ flag: 'in' })] }, 20, '', 'tHinge', { vars: { point: 'squad:six' } });
T('in', { all: [done('hinge'), near('six', ...H, 2.2)] }, [flag('in'), { goal: 'hinge' }, go('six', [H], 'move')]);
talk('open', done('in'), [
  [1.5, { keep: 'six' }, say('man', 'wedged')], [3, ground(3, [1, 18, 13, 22], [18, 18, 32, 22], [37, 18, 54, 22]), say('man', 'open', { ...P(47, 20), look: true })], [3.8, flag('dawn'), say('tom', 'shadow', { ...P(8, 30), look: true })], [4.5, 'tom', 'kid', { ...P(8, 30) }], [4.5, 'man', 'box', HER], [3, 'man', 'alive'],
  [3.5, show(54, 9, 7, 14), timer('gate', HOLD, 'story.m1.timer'), flag('gateOpen'), { spawn: [at(1, 'piler', 56, 9, { tag: 'c1', n: 4 }), at(1, 'arbalest', 58, 8, { tag: 'c2', n: 4 })] }, go('c1', [[46, 12], [35, 20], [46, 26]]), go('c2', [[46, 12], [35, 20], [44, 27]]), say('ada', 'counter', { ...P(53, 9), look: true })],
]);
after('c3', done('open'), 14, [{ spawn: [at(1, 'glider', 57, 35, { tag: 'c3', n: 7 })] }, go('c3', [[48, 34], [47, 26]])]);
after('c4', done('c3'), 24, [{ spawn: [at(1, 'arbalest', 57, 9, { tag: 'c4', n: 5 }), at(1, 'piler', 57, 36, { tag: 'c5', n: 4 })] }, go('c4', [[46, 12], [35, 20], [45, 27]]), go('c5', [[48, 35], [48, 27]]), say('ada', 'both')]);
// she stays where she was put; if the player pulls her out, the gate starts to come down
const inPlace = near('six', ...H, 7);
nag('slip', { all: [done('open'), not(inPlace), not(done('kept'))] }, 5, '', 'tBack', { vars: { point: 'squad:six' }, ...P(...H) });
const beaten = { all: [dead('c1', 'c2', 'c3', 'c4', 'c5')] };
T('kept', { timer: 'gate' }, [{ goal: 'keep' }, { timerOff: 'gate' }, flag('kept')]);
after('late', done('kept'), 6, [flag('late')]);
T('beaten', { all: [done('kept'), { any: [beaten, { flag: 'late' }] }] }, []);
// from here on she is where she says she is, whatever was ordered before
const astray = (tag, x, y, r) => triggers.push({ id: 'stay_' + tag, if: { all: [done('beaten'), not({ flag: 'hold' }), not(near(tag, x, y, r))] }, repeat: 40, do: go(tag, [[x, y]], 'move') });
astray('six', ...H, 1.6); astray('ada', 44, 28, 3);
T('settled', { all: [done('beaten'), near('six', ...H, 2)] }, []); // nobody asks for the order before she is there
talk('ask', done('settled'), [
  [0.2, truce(1)],
  [1.5, show(58, 9, 7, 9), show(58, 36, 7, 9), say('ada', 'more', { ...P(57, 9), look: true }), { spawn: [at(1, 'piler', 60, 8, { tag: 'z1', ai: null }), at(1, 'bell', 63, 9, { tag: 'z2', ai: null }), at(1, 'arbalest', 62, 35, { tag: 'z3', ai: null }), at(1, 'piler', 60, 36, { tag: 'z4', ai: null })] }],
  [3.5, 'ada', 'cutoff', HER], [4, 'ada', 'someone', HER], [3.5, 'man', 'already', HER], [2.5, flag('askHold'), say('', 'tHold', { vars: { point: 'squad:six' }, ...HER })],
]);
nag('nagHold', { all: [done('ask'), not({ flag: 'hold' })] }, 15, '', 'tHold');
after('fall', done('ask'), 60, [truce(1, false), ...hunt('z1', 'z2', 'z3', 'z4'), go('z1', [[46, 12], [35, 20], [49, 25]]), go('z2', [[46, 12], [35, 20], [44, 27]]), go('z3', [[46, 34], [47, 27]]), go('z4', [[46, 34], [49, 25]])]);
talk('held', { flag: 'hold' }, [[0.1, { keep: 'six' }], [0.7, say('man', 'until', { ms: 2600 }), wave(35, 22, 46.5, 34, -13, 0, 1.4, { p: 0 })], [1.5, ground(3, [37, 23, 47, 33]), { mute: 'six' }], [0.4, flag('six', 'grey')], [2.4, { goal: 'hold' }, { win: 0, reason: 'held' }]]);

export default {
  id: 'm1', map: MAPS.gate, simple: true, teach: true, hud: [], hide: ['res', 'retreat'], six: 'here',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'chord', controller: 'bot', team: 1, passive: true }],
  options: { units: 'stance', link: false, tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, players: [{ money: { army: 200, expand: 390, tech: 0 } }, { money: 0 }],
    relays: [{ p: 0, ...P(14, 30) }],
    squads: [
      at(0, 'thrower', 11, 31, { level: 2, tag: 'ada' }), at(0, 'hulk', 9, 35, { level: 2, tag: 'six' }),
      at(1, 'piler', 22, 29, { n: 2, hpPct: 60, stance: 'hold', tag: 'stump' }),
      at(1, 'arbalest', 34, 33, { n: 4, stance: 'hold', tag: 'lash' }),
      at(1, 'piler', 47, 26, { n: 3, stance: 'hold', tag: 'guard1' }), at(1, 'arbalest', 48, 31, { n: 2, stance: 'hold', tag: 'guard2' }),
    ],
  },
  goals: [{ id: 'clear', key: 'story.m1.gClear', at: [...LEFT.map(([squad, x, y]) => ({ squad, ...P(x, y), off: 'no_' + squad })), P(47, 28)], count: { flag: 'cleared', of: 5 } }, { id: 'hinge', key: 'story.m1.gHinge', at: P(...H) }, { id: 'keep', key: 'story.m1.gKeep', at: P(...H), from: 'gateOpen' }],
  names: { ada: 'ada', six: 'six', stump: 'broken' }, foe: 'reef',
  triggers, lose: { all: [{ any: [dead('six'), longDay(20)] }, not({ flag: 'hold' })] },
  press: [{ id: 'hold', on: 'askHold', mode: 'hold', text: 'story.press', ms: 1500 }],
  open: cards('open', [['dark'], ['dam'], ['fleet']]), close: cards('close', [['river'], ['city'], ['dark']]),
};
