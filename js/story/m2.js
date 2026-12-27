// m2 A Palmful of Sea. The Reef: towers on a line, a free sling, and a victory that stops by itself.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL, wave, calm, show, longDay } from './kit.js';
const { triggers, say, T, talk, nag, after, cards } = book('m2');
const mine = (i) => ({ well: [i, 0] });

talk('start', { at: 20 }, [[0.1, 'reef', 'count'], [3.5, '', 'tClaim', { vars: { point: 'pt' }, ...P(41, 8) }]]);
nag('nagClaim', { all: [done('start'), not({ any: [mine(1), mine(2)] })] }, 25, '', 'tClaim');
// four seconds beside a dead tower and it is back; nothing to buy, nothing to hit exactly
[[1, 41, 8], [2, 41, 36]].forEach(([i, x, y]) => {
  T('at' + i, { all: [anyNear(0, x, y, 4.5), not(mine(i))] }, [say('reef', 'joining' + i)]);
  triggers.push({ id: 'join' + i, if: { all: [done('at' + i), not(mine(i)), anyNear(0, x, y, 6), not(anyNear(1, x, y, 4))] }, delay: 80, repeat: 100, do: { well: [i, 0] } });
});
T('north', mine(1), [say('reef', 'north'), { goal: 'north' }]);
T('south', mine(2), [say('reef', 'south'), { goal: 'south' }]);
after('w1', { at: 1 }, 30, [{ spawn: [at(1, 'tinder', 4, 8, { tag: 'a1', n: 6 })] }, go('a1', [[24, 8], [41, 8]])]);
after('w2', done('w1'), 40, [{ spawn: [at(1, 'hulk', 13, 38, { tag: 'a2', n: 3 })] }, go('a2', [[24, 37], [41, 36]])]);
T('voices', { all: [done('w1'), { any: [anyNear(1, 38, 8, 8), anyNear(1, 38, 36, 8)] }] }, [say('reef', 'voices')]);
const whole = { all: [mine(0), mine(1), mine(2)] };
talk('whole', whole, [[2, 'reef', 'why'], [3, flag('hud_f0'), say('', 'tSling', { vars: { point: 'f0' } })]]);
T('slung', { all: [done('whole'), { event: { type: 'sling' } }] }, []);
after('noSling', done('whole'), 20, []);
T('go2', { any: [{ all: [{ any: [done('slung'), done('noSling')] }, done('w1'), done('w2'), dead('a1', 'a2')] }, { at: sec(170) }] }, []);
talk('second', done('go2'), [
  [1, show(22, 9, 8, 12), { spawn: [at(1, 'hulk', 16, 8, { tag: 'b1' }), at(1, 'thrower', 11, 10, { tag: 'b2', n: 5 })] }, go('b1', [[24, 8], [41, 8]]), go('b2', [[24, 9], [38, 9]]), say('reef', 'oneSide', { ...P(24, 9) })],
  [26, { spawn: [at(1, 'tinder', 13, 38, { tag: 'b3', n: 8 }), at(1, 'thrower', 12, 40, { tag: 'b4', n: 5 })] }, go('b3', [[24, 37], [41, 36]]), go('b4', [[24, 37], [38, 37]]), flag('hud_slow'), say('reef', 'twoSides', { ...P(24, 37) })],
]);
// the last wave: four squads. They keep their ranks full until the player throws them, so the tap always has something to lift
const FLEET = ['m1', 'm2', 'm3', 'm4'], ALL = [...FLEET, 'b1', 'b2', 'b3', 'b4', 'a1', 'a2'];
talk('third', { any: [{ all: [done('second'), dead('b1', 'b2', 'b3', 'b4')] }, { all: [done('second'), { flag: 'tired' }] }] }, [
  [1, { goal: 'guard' }, say('reef', 'all', { ...P(20, 22) })],
  [3, show(22, 22, 9, 20), { spawn: [at(1, 'hulk', 11, 19, { tag: 'm1', n: 6, level: 2, stance: 'hold' }), at(1, 'hulk', 11, 25, { tag: 'm2', n: 5, stance: 'hold' }), at(1, 'thrower', 8, 21, { tag: 'm3', level: 2, stance: 'hold' }), at(1, 'furnace', 8, 24, { tag: 'm4', stance: 'hold' })] },
    go('m1', [[23, 18], [37, 19]]), go('m2', [[23, 26], [37, 25]]), go('m3', [[23, 18], [34, 21]]), go('m4', [[23, 26], [34, 23]])],
]);
after('tired', done('second'), 80, [flag('tired')]);
const within = (t) => near(t, 41, 22, 7.8);
// the button comes when they are really under the tower, not before
T('reach', { all: [done('third'), { any: [{ all: FLEET.map(within) }, { all: [{ since: ['third~2', sec(24)] }, { any: FLEET.map(within) }] }] }] }, [flag('hud_f1'), say('', 'tOver', { vars: { point: 'f1' }, ...P(41, 22) })], { or: [['third', 45]] });
triggers.push({ id: 'ranks', if: { all: [done('third'), not(done('over'))] }, repeat: 20, do: FLEET.map((tag) => ({ heal: { tag, pct: 25 } })) });
triggers.push({ id: 'stands', if: { all: [done('third'), not(mine(0))] }, repeat: 5, do: { well: [0, 0] } }); // the middle tower holds until that tap
nag('nagOver', { all: [done('reach'), not(done('over'))] }, 14, '', 'tOver', { vars: { point: 'f1' } });
// the player's own tap throws them: the river comes up under the ships and carries them off, all four at once
T('over', { all: [done('reach'), { event: { type: 'overload' } }] }, [truce(1), ...calm(...ALL)]);
after('throw', done('over'), 0.5, [wave(20, 1, 50, 42, -20, 0, 2.6, { p: 1, pct: 45 }), show(20, 22, 13, 30)]);
after('lift', done('over'), 3.2, [flag('thrown', 4), { goal: 'whip' }, ...ALL.map((t) => go(t, [[14, 22], [3, 22]], 'move')), say('reef', 'lift')]);
talk('still', done('lift'), [[3.5, 'reef', 'drift'], [3.5, 'reef', 'noChase'], [9, 'reef', 'countAgain'], [4, 'reef', 'silent'], [4.5, 'reef', 'handful'], [4, { goal: 'stay' }, { win: 0, reason: 'still' }]]);
T('chased', { all: [done('lift'), anyNear(0, 14, 22, 12)] }, [say('reef', 'forgot')]);

export default {
  id: 'm2', map: MAPS.crown, teach: true, hud: ['unit', 'retreat'], six: 'grey',
  players: [{ faction: 'chord', controller: 'human', team: 0 }, { faction: 'wane', controller: 'bot', team: 1, passive: true }],
  options: { tech: false, strike: false, endgame: false, units5: false },
  start: {
    tide: STILL, players: [{ money: { army: 0, expand: 200, tech: 0 }, priority: 'army' }, { money: 0 }], wells: [{ i: 0, p: 0 }],
    squads: [at(0, 'piler', 45, 20, { level: 2, tag: 'pillar' }), at(0, 'arbalest', 45, 24, { level: 2, tag: 'lash' }), at(0, 'glider', 48, 22, { level: 2, tag: 'thread' })],
  },
  goals: [{ id: 'north', key: 'story.m2.gNorth', at: P(41, 8) }, { id: 'south', key: 'story.m2.gSouth', at: P(41, 36) }, { id: 'guard', key: 'story.m2.gGuard', at: P(41, 22), from: '_whole' }, { id: 'whip', key: 'story.m2.gWhip', at: P(37, 22), from: '_third', count: { flag: 'thrown', of: 4 } }],
  names: { pillar: 'pillar', lash: 'lash', thread: 'thread' }, foe: 'ships', rename: { well: 'story.tower' }, hide: ['res'],
  triggers, lose: { any: [{ all: [{ at: sec(30) }, not(mine(0)), not(mine(1)), not(mine(2)), not(done('third'))] }, { all: [longDay(14), not(done('over'))] }] },
  open: cards('open', [['dam'], ['dam'], ['fleet']]), close: cards('close', [['dam'], ['river'], ['dark']]),
};
