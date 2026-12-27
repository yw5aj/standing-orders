// m8 Our Own. You attack the gate you took in m1. It cannot be stormed. It can be asked.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL } from './kit.js';
const { triggers, say, T, talk, nag, after, cards, beacon } = book('m8');
const H = [50.5, 25]; // Palmful rides with the weaver. The rest can be lost and grown again; that one cannot.

talk('start', { at: 20 }, [[0.1, 'reef', 'three', { ...P(46, 9), look: true }], [4, 'palm', 'mine'], [3.5, '', 'tBreak', { vars: { point: 'pt' }, ...P(53, 9) }]]);
triggers.push({ id: 'hers', if: done('hail'), repeat: 10, do: { heal: { tag: 'six', pct: 100 } } }); // she has held for thirty years; an afternoon does not change that
triggers.push({ id: 'mend', if: { at: 20 }, repeat: 20, do: { heal: { tag: 'palm', pct: 8 } } });
T('north', dead('bn'), [beacon(48, 9), say('reef', 'oneDown')]);
T('south', dead('bs'), [beacon(48, 36), say('reef', 'oneDown2')]);

T('door', { any: [done('north'), done('south')] }, []);
T('all3', { all: [done('north'), done('south'), done('mid')] }, [{ goal: 'door' }, say('reef', 'quiet')]);
talk('after', done('door'), [[4, flag('hud_f0'), say('', 'tSling', { vars: { point: 'f0' } })], [7, { spawn: [at(1, 'tinder', 30, 26, { tag: 'f1', n: 8 })] }, go('f1', [[46, 28]]), say('reef', 'drill')]]);
// if Ada was left somewhere far from the gate in m1, there is no middle battery to silence
T('mid', { any: [dead('ada'), { all: [{ at: 40 }, not(near('ada', 44, 27, 14))] }] }, [beacon(47, 31)]);
T('hail', { all: [done('all3'), near('palm', ...H, 6)] }, [truce(0), truce(1), { spawn: at(1, 'hulk', ...H, { level: 3, stance: 'hold', keep: true, tag: 'six' }) }, { goal: 'hail' }]);
nag('nagNear', { all: [done('all3'), not(done('hail'))] }, 20, '', 'tNear', { vars: { point: 'squad:palm' }, ...P(...H) });
talk('ask', done('hail'), [
  [1, 'echo', 'shut', { ...P(...H), look: true }], [4, 'man', 'learn'], [3.5, 'man', 'himself'], [4, 'man', 'when2'],
  [3.5, 'palm', 'noAnswer'], [3, flag('answered'), say('man', 'ten')],
  [3, { spawn: [at(1, 'hulk', 57, 35, { n: 3, stance: 'hold', tag: 'r2' })] }, say('', 'tCarry', { vars: { point: 'pt' }, ...P(66, 28) })],
]);
// she counts to ten and puts her lamp out. What comes then are Harrow's guns, not hers.
after('ten', done('ask'), 10, [truce(1, false), truce(0, false), { remove: 'six' }, { spawn: [at(1, 'hulk', 32, 27, { n: 5, tag: 'g1' }), at(1, 'thrower', 30, 29, { n: 4, tag: 'g2' }), at(1, 'tinder', 12, 14, { n: 5, tag: 'g3' })] }, go('g1', [[46, 29]]), go('g2', [[43, 30]]), go('g3', [[46, 11]])]);
// they come out by the clock, one break and then the other, as they were taught
[['dn', 14, 8, [[30, 12], [47, 10]]], ['ds', 14, 36, [[30, 38], [47, 36]]]].forEach(([t, x, y, path], i) => triggers.push({ id: 'drill' + i, if: { all: [done('after'), not(done('hail'))] }, repeat: 1500, times: 4, delay: 100 + i * 700, do: [{ spawn: at(1, i ? 'thrower' : 'hulk', x, y, { n: 4, tag: t }) }, go(t, path)] }));
nag('nagCarry', { all: [done('ask'), not(done('back'))] }, 25, 'reef', 'carry');
T('back', { all: [done('ask'), near('palm', 66, 28, 8)] }, [{ goal: 'back' }]);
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
  goals: [{ id: 'door', key: 'story.m8.gDoor', at: [{ ...P(46, 9), off: '_north' }, { ...P(46, 35), off: '_south' }, { squad: 'ada', ...P(44, 27), off: '_mid' }] }, { id: 'hail', key: 'story.m8.gHail', at: P(...H), from: '_all3' }, { id: 'back', key: 'story.m8.gBack', at: P(66, 28), from: 'answered' }],
  names: { pillar: 'pillar', lash: 'lash', thread: 'thread', palm: 'palm', bn: 'guns', bs: 'guns', ada: 'guns', six: 'six' }, foe: 'harrow', rename: { well: 'story.tower' }, hide: ['res'],
  triggers,
  open: cards('open', [['disc'], ['dam'], ['fleet']]), close: cards('close', [['dam'], ['dark'], ['city']]),
};
