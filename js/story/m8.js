// m8 Our Own. You attack the gate you took in m1. It cannot be stormed. It can be asked.
import { MAPS } from './maps.js';
import { book, at, near, go, dead, flag, done, not, P, sec, truce, STILL, calm, timer } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m8');
const H = [50.5, 25]; // Palmful rides with the weaver. The rest can be lost and grown again; that one cannot.

talk('start', { at: 20 }, [[0.1, 'reef', 'three', { ...P(46, 9), look: true }], [4, 'palm', 'mine'], [3.5, '', 'tBreak', { vars: { point: 'pt' }, ...P(53, 9) }]]);
triggers.push({ id: 'mend', if: { at: 20 }, repeat: 20, do: { heal: { tag: 'palm', pct: 14 } } });
// the battery of m1 is where Ada was left; if she ended that day far away, one stands in for her
triggers.push({ id: 'standin', if: { all: [{ at: 2 }, not(near('ada', 44, 27, 14))] }, do: [{ remove: 'ada' }, { spawn: at(1, 'thrower', 44, 27, { n: 6, stance: 'hold', tag: 'ada' }) }] });
// a battery falls at once, but it is only reported when a squad in contact is there to report it, or a boat has had the time
const TEAM = ['pillar', 'lash', 'thread', 'palm'];
[['north', 'bn', 46, 9, [48, 9], 'oneDown'], ['south', 'bs', 46, 35, [48, 36], 'oneDown2'], ['mid', 'ada', 44, 27, [47, 31], 'oneDown3']].forEach(([n, tag, x, y, bc, line]) => {
  T(n + 'Fell', { all: [{ at: 20 }, dead(tag)] }, [beacon(...bc)]);
  T(n, { all: [done(n + 'Fell'), { any: [{ since: [n + 'Fell', sec(20)] }, ...TEAM.map((t) => ({ all: [{ linked: t }, near(t, x, y, 12)] }))] }] }, [say('reef', line)], { delay: 30 }); // and light needs its second and a half to the east
});
const two = [['north', 'south'], ['north', 'mid'], ['south', 'mid']];
T('n1', { any: ['north', 'south', 'mid'].map(done) }, [flag('silenced', 1)]);
T('n2', { any: two.map((q) => ({ all: q.map(done) })) }, [flag('silenced', 2)]);
T('door', { any: [done('north'), done('south')] }, []);
talk('after', done('door'), [[4, flag('hud_f0'), say('', 'tSling', { vars: { point: 'f0' } })], [7, (q) => (q.flags._all3 ? {} : [{ spawn: at(1, 'tinder', 30, 26, { tag: 'f1', n: 8 }) }, go('f1', [[46, 28]]), say('reef', 'drill')])]]);
// the guns are still: whoever is left of Harrow's goes back up the bank, and the way to the hinge is empty. Palmful goes alone.
const LEFT = ['es', 'en', 'dn', 'ds', 'f1'];
T('all3', { all: ['north', 'south', 'mid'].map(done) }, [flag('silenced', 3), { goal: 'door' }, truce(1), ...calm(...LEFT), ...LEFT.map((t, i) => go(t, [[30, i % 2 ? 12 : 36], [8, i % 2 ? 12 : 40]], 'move'))]);
after('lamp', done('all3'), 3.5, [say('reef', 'quiet', { ...P(...H), look: true })]);
after('alone', done('lamp'), 4, [say('', 'tNear', { vars: { point: 'squad:palm' }, ...P(...H) })]);
T('hail', { all: [done('all3'), near('palm', ...H, 6)] }, [truce(0), { spawn: at(1, 'hulk', ...H, { level: 3, stance: 'hold', keep: true, tag: 'six' }) }, go('palm', [[45.5, 24.5]], 'move'), { goal: 'hail' }]);
nag('nagNear', { all: [done('alone'), not(done('hail'))] }, 20, '', 'tNear', { vars: { point: 'squad:palm' }, ...P(...H) });
talk('ask', done('hail'), [
  [1.5, 'echo', 'shut', { ...P(...H), look: true }], [4, 'man', 'learn'], [3.5, 'man', 'himself'], [4, 'man', 'when2'],
  [3.5, 'palm', 'noAnswer'], [3, flag('answered'), timer('ten', 10, 'story.m8.timer'), say('man', 'ten')],
  [3.8, '', 'tCarry', { vars: { point: 'squad:palm' }, ...P(66, 28) }],
]);
// ten seconds, all of them, then her lamp goes out. What comes after that are Harrow's guns, from far up the river: they follow, they do not catch whoever left in time.
T('ten', { timer: 'ten' }, [{ timerOff: 'ten' }, { remove: 'six' }, truce(1, false), truce(0, false), { spawn: [at(1, 'hulk', 14, 25, { n: 5, tag: 'g1' }), at(1, 'thrower', 13, 27, { n: 4, tag: 'g2' }), at(1, 'tinder', 12, 14, { n: 5, tag: 'g3' })] }, go('g1', [[46, 29]]), go('g2', [[43, 30]]), go('g3', [[35, 13], [46, 11]])]);
// they come out by the clock, one break and then the other, as they were taught
[['dn', 14, 8, [[30, 12], [47, 10]]], ['ds', 14, 36, [[30, 38], [47, 36]]]].forEach(([t, x, y, path], i) => triggers.push({ id: 'drill' + i, if: { all: [done('after'), not(done('all3'))] }, repeat: 1500, times: 4, delay: 100 + i * 700, do: (q) => (q.flags._all3 ? [] : [{ spawn: at(1, i ? 'thrower' : 'hulk', x, y, { n: 4, tag: t }) }, go(t, path)]) }));
nag('nagCarry', { all: [done('ask'), not(done('back'))] }, 25, 'reef', 'carry');
T('back', { all: [{ flag: 'answered' }, near('palm', 66, 28, 8)] }, [{ goal: 'back' }]);
T('mute', { all: [{ at: 20 }, dead('palm')] }, [{ win: 1, reason: 'mute' }]);
talk('end', done('back'), [[0.5, 'reef', 'heard'], [4, 'palm', 'question'], [4, { win: 0, reason: 'asked' }]]);
after('t1', { at: 1 }, 480, [say('reef', 'swells')]);
after('t2', { at: 1 }, 600, []);
T('late', { all: [done('t2'), not(done('back'))] }, [{ win: 1, reason: 'late' }]);

export default {
  id: 'm8', map: MAPS.gateEast, teach: true, hud: ['unit', 'retreat', 'slow', 'stance', 'flag', 'f1'], six: 'grey',
  players: [{ faction: 'chord', controller: 'human', team: 0 }, { faction: 'wane', controller: 'bot', team: 1, passive: true }],
  // the middle battery is the one the player left behind in m1, where they left it
  options: { tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, carry: [{ from: 'm1', p: 1, tags: ['ada'], keep: true, stance: 'hold', fallback: [at(1, 'thrower', 44, 27, { n: 6, stance: 'hold', tag: 'ada' })] }],
    players: [{ money: { army: 0, expand: 390, tech: 0 } }, { money: 0 }], relays: [{ p: 0, ...P(60, 13) }, { p: 0, ...P(60, 33) }],
    wells: [{ i: 0, p: 0 }, { i: 1, p: 0 }],
    squads: [
      at(0, 'piler', 62, 24, { level: 2, tag: 'pillar' }), at(0, 'arbalest', 64, 26, { level: 2, tag: 'lash' }), at(0, 'glider', 63, 30, { level: 2, tag: 'thread' }), at(0, 'mender', 66, 28, { level: 3, tag: 'palm' }),
      at(1, 'thrower', 46, 9, { stance: 'hold', tag: 'bn' }), at(1, 'thrower', 46, 35, { stance: 'hold', tag: 'bs' }), at(1, 'hulk', 47, 33, { n: 3, stance: 'hold', tag: 'es' }), at(1, 'hulk', 47, 12, { n: 3, stance: 'hold', tag: 'en' }),
    ],
  },
  goals: [{ id: 'door', key: 'story.m8.gDoor', at: [{ ...P(46, 9), off: '_north' }, { ...P(46, 35), off: '_south' }, { squad: 'ada', ...P(44, 27), off: '_mid' }], count: { flag: 'silenced', of: 3 } }, { id: 'hail', key: 'story.m8.gHail', at: P(...H), from: '_all3' }, { id: 'back', key: 'story.m8.gBack', at: P(66, 28), from: 'answered' }],
  names: { pillar: 'pillar', lash: 'lash', thread: 'thread', palm: 'palm', bn: 'guns', bs: 'guns', ada: 'guns', six: 'six' }, foe: 'harrow', rename: { well: 'story.tower' }, hide: ['res'],
  triggers,
  open: cards('open', [['disc'], ['dam'], ['fleet']]), close: cards('close', [['dam'], ['dark'], ['city']]),
};
