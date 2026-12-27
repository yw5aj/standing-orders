// m3 The Table. Pulling dead stars in, while something falls exactly when it said it would. You sign before it starts.
import { book, P, U, at, sec, flag, done, all, any, not, dead, mend, star } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m3');
const STARS = [['white', -9, 8], ['white', -8, -9], ['neutron', 2, 4], ['neutron', 3, -13], ['neutron', 10, 12], ['white', 22, -2]], EAST = 5;
STARS.forEach((_, i) => triggers.push({ id: 'in' + i, if: { star: { i, state: 'core', by: 0 } }, do: (q) => flag('in', (q.flags.in || 0) + 1) }));
const drop = (i, s, unit, o = {}) => ({ x: U(STARS[i][1] + (o.dx || 0)), y: U(STARS[i][2] + (o.dy || 0)), x0: U(48), y0: U(-30), ticks: sec(s), shown: sec(o.shown || 9), unit, p: 1, dmg: o.dmg || 170, leave: !!o.leave });

talk('start', { at: sec(1) }, [[0, 'ruta', 'signed'], [0.3, 'ruta', 'check'], [0.4, 'feng', 'one'], [0.3, '', 'tPull', { vars: { point: 'star:' + star(0) }, ...P(-9, 8), look: true }]]);
nag('nagPull', all(done('start.'), not(done('pulling'))), 12, '', 'tPull', { vars: { point: 'star:' + star(0) }, ...P(-9, 8) });
T('pulling', { event: { type: 'winchStart', owner: 0 } }, []);
talk('sill', all(done('pulling'), done('start.')), [[0.5, 'feng', 'heavy'], [2, 'ding', 'what'], [0.5, 'ruta', 'sill']]);
talk('plumb', all({ flag: 'in' }, done('sill.')), [
  [2, { rain: [drop(2, 40, 'shard', { dmg: 260, leave: true, shown: 6 })] }, say('plumb', 'curse')], [0.5, 'marit', 'who'],
]);
talk('fell', { since: ['plumb~', sec(42.5)] }, [[0, 'marit', 'oath'], [0.6, 'plumb', 'right'], [0.6, 'feng', 'name'],
  [2, { rain: [drop(EAST, 100, 'stone', { shown: 20 }), drop(EAST, 100, 'stone', { shown: 20, dx: 3, dy: 2 }), drop(EAST, 101, 'needle', { shown: 20, dx: -3 })] }, say('plumb', 'east', { ...P(22, -2), look: true })], [0.5, 'ruta', 'why'], [0.5, 'plumb', 'fall']]);
talk('cook', { since: ['fell~', sec(45)] }, [[0, 'ding', 'cook'], [0.4, 'ruta', 'tell']]);
// it keeps throwing: at the ropes, always told in time on the glass
[[62, 3, 'shard', 1], [84, 4, 'needle', 0], [104, 2, 'stone', 1], [128, 4, 'shard', 1], [150, 3, 'needle', 1], [176, 4, 'stone', 0], [200, 4, 'shard', 1], [230, 3, 'stone', 1], [262, 4, 'needle', 1]].forEach(([s, i, unit, leave], k) =>
  triggers.push({ id: 'r' + k, if: all({ since: ['plumb~', sec(s - 9)] }, not({ star: { i, state: 'core' } })), do: { rain: drop(i, 9, unit, { leave: !!leave, dx: k % 2 ? 1 : -1 }) } }));
T('won', all((q) => q.flags.in >= 4, done('cook.')), [{ goal: 'pull' }], { delay: sec(2) });
triggers.push({ id: 'wonE', if: all(done('won'), { star: { i: EAST, state: 'free' } }), do: flag('east') });
triggers.push({ id: 'win', if: done('won'), delay: sec(1.5), do: { win: 0, reason: 'pulled' } }, mend(1));

export default {
  id: 'm3', teach: true, hud: ['then', 'numbers', 'buy', 'res'], hide: ['sum'],
  map: { id: 'm3', seats: 2, cores: [P(-20, 0), P(45, -10)], stars: STARS.map(([kind, x, y]) => ({ kind, ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }],
  options: { door: false, leave: false, thin: false },
  start: {
    still: true, day: 7215, fall: true, deny: ['fling', 'ignite', 'leave', 'ceasefire'], flags: { in: 0 }, flag: 'flag', players: [{ money: 160, cap: 300 }, { money: 0 }],
    squads: [at(0, 'flagship', -16, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', -12, -3, { tag: 'marit' }), at(0, 'frigate', -12, 3, { tag: 'first' }), at(0, 'tug', -16, 5, { tag: 'tug' })],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', tug: 'feng' },
  goals: [{ id: 'pull', key: key('gPull'), count: { flag: 'in', of: 4 } }],
  triggers, lose: any({ out: 0 }, all(dead('flag', 'marit', 'first', 'tug'), { fewer: [0, 1] }), { at: sec(900) }),
  wonKey: [{ if: 'east', key: key('wonEast') }],
  open: [{ kind: 'report', day: 722, oneWay: 349 }, story('letter', { kind: 'letter', by: key('letterBy'), day: 370 }), story('open1', { scene: 'dark' }), story('table', { kind: 'table' }), story('open2', { scene: 'dark' }), { kind: 'ledger', page: 'm3', sign: true, flag: 'signed' }],
  close: [story('close1', { scene: 'fall' })],
};
