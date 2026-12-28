// m3 The Table. Pulling dead stars in, while something falls exactly when it said it would. You sign before it starts.
import { book, P, U, at, sec, flag, done, all, any, not, dead, mend, star, choose, bridge } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m3');
const STARS = [['white', -9, 8], ['white', -8, -9], ['neutron', 2, 4], ['neutron', 3, -13], ['neutron', 10, 12], ['white', 22, -2], ['white', -5, 19], ['white', -3, -21]], EAST = 5;
STARS.forEach((_, i) => triggers.push({ id: 'in' + i, if: { star: { i, state: 'core', by: 0 } }, do: (q) => flag('in', (q.flags.in || 0) + 1) }));
const drop = (i, s, unit, o = {}) => ({ x: U(STARS[i][1] + (o.dx || 0)), y: U(STARS[i][2] + (o.dy || 0)), x0: U(48), y0: U(-30), ticks: sec(s), shown: sec(o.shown || 9), unit, p: 1, dmg: o.dmg || 170, leave: !!o.leave });

talk('start', { at: sec(1) }, [[0, 'ruta', 'signed'], [0.3, 'ruta', 'check'], [0.4, 'feng', 'one'], [0.6, 'feng', 'stop'], [0.3, '', 'tPull', { vars: { point: 'star:' + star(0) }, ...P(-9, 8), look: true }]]);
nag('nagPull', all(done('start.'), not(done('pulling'))), 12, '', 'tPull', { vars: { point: 'star:' + star(0) }, ...P(-9, 8) });
T('pulling', { event: { type: 'winchStart', owner: 0 } }, []);
talk('sill', all(done('pulling'), done('start.')), [[0.5, 'ruta', 'heavy'], [2, 'ding', 'what'], [0.5, 'ruta', 'wide']]);
talk('plumb', all({ flag: 'in' }, done('sill.')), [
  [2, { rain: [drop(2, 40, 'shard', { dmg: 260, leave: true, shown: 6 })] }, say('plumb', 'curse')], [0.5, 'marit', 'who'],
]);
talk('fell', { since: ['plumb~', sec(42.5)] }, [[0, 'marit', 'oath'], [0.6, 'plumb', 'right'], [0.6, 'ruta', 'reg'], [0.3, 'feng', 'name'], [0.8, 'ding', 'ahead'], [0.6, 'plumb', 'aim'],
  [2, { rain: [drop(EAST, 100, 'stone', { shown: 20 }), drop(EAST, 100, 'stone', { shown: 20, dx: 3, dy: 2 }), drop(EAST, 101, 'needle', { shown: 20, dx: -3 })] }, say('plumb', 'east', { ...P(22, -2), look: true })], [0.5, 'ruta', 'why'], [0.5, 'plumb', 'fall'], [2, 'plumb', 'first', { x: 0, y: 0 }]]);
// they land on a star and pull as well. Seven stars lie near, we need six, and they are after two: drive them off a rope, go east after all, or promise not to
const thieves = (n, i, units) => units.map((unit, k) => at(1, unit, STARS[i][1] + (k ? 1.6 : -1.2), STARS[i][2] + (k ? -1 : 1.2), { tag: `t${n}${k}`, hpPct: 80 }));
[[1, 3, 4, ['needle', 'shard']], [2, 4, 40, ['stone', 'shard']]].forEach(([n, i, s, units]) => {
  T('steal' + n, all({ since: ['plumb~', sec(s)] }, not({ star: { i, state: 'core' } })), [{ spawn: thieves(n, i, units) }, { order: { tag: `t${n}0`, type: 'winch', star: star(i) } }]);
  triggers.push({ id: 'pull' + n, if: all(done('steal' + n), { alive: `t${n}0` }, not({ star: { i, state: 'core' } })), repeat: sec(3), do: { order: { tag: `t${n}0`, type: 'winch', star: star(i) } }, until: { star: { i, by: 1 } } });
  T('theirs' + n, { star: { i, state: 'core', by: 1 } }, [flag('gone' + n)]);
});
talk('rope', { since: ['steal1', sec(10)] }, [[0, 'ruta', 'rope', { ...P(3, -13), look: true }], [0.4, 'ruta', 'take']]);
T('short', all({ flag: 'gone1' }, { flag: 'gone2' }, (q) => q.flags.in < 6 && !q.flags.deal_yes), [say('ruta', 'short')], { delay: sec(2) });
// the bargain. It keeps its word whatever we do; the ropes are safe from then on, and one star is written down where it falls
talk('deal', all({ since: ['fell~', sec(38)] }, { star: { i: EAST, state: 'free' } }), [[0, 'plumb', 'deal', { ...P(22, -2), look: true }], [0.4, choose('deal', key('askDeal'), [{ id: 'deal_yes', key: key('yesDeal') }, { id: 'deal_no', key: key('noDeal') }])]]);
T('yes', { flag: 'deal_yes' }, [say('ruta', 'five'), (q) => flag('in', q.flags.in + 1), { order: ['t10', 't11', 't20', 't21'].map((tag) => ({ tag, type: 'move', ...P(40, -8), then: 'ignore' })) }]);
T('no', { flag: 'deal_no' }, [say('plumb', 'refuse')]);
T('broke', all({ flag: 'deal_yes' }, { star: { i: EAST, state: 'winched', by: 0 } }), [{ rain: [drop(EAST, 6, 'stone', { dmg: 420 }), drop(EAST, 6, 'needle', { dmg: 420, dx: 2 })] }, say('plumb', 'broke', P(22, -2)), flag('deal_broke')], { delay: sec(2) });
talk('cook', { since: ['fell~', sec(62)] }, [[0, 'ding', 'cook'], [0.4, 'ruta', 'tell'], [3, 'marit', 'twelfth'], [0.5, 'ruta', 'notwelve']]);
// it keeps throwing: at the ropes, always told in time on the glass
[[62, 3, 'shard', 1], [84, 4, 'needle', 0], [104, 2, 'stone', 1], [128, 4, 'shard', 1], [150, 3, 'needle', 1], [176, 4, 'stone', 0], [200, 4, 'shard', 1], [230, 3, 'stone', 1], [262, 4, 'needle', 1]].forEach(([s, i, unit, leave], k) =>
  triggers.push({ id: 'r' + k, if: all({ since: ['plumb~', sec(s - 9)] }, not({ star: { i, state: 'core' } }), not({ flag: 'deal_yes' })), do: { rain: drop(i, 9, unit, { leave: !!leave, dx: k % 2 ? 1 : -1 }) } }));
T('won', all((q) => q.flags.in >= 6, done('cook.')), [{ goal: 'pull' }], { delay: sec(2) });
triggers.push({ id: 'wonE', if: all(done('won'), { star: { i: EAST, state: 'free' } }), do: flag('east') });
triggers.push({ id: 'win', if: done('won'), delay: sec(1.5), do: { win: 0, why: 'pulled' } }, mend(1));

bridge(T, say);

export default {
  id: 'm3', teach: true, hud: ['then', 'numbers', 'buy', 'res'], hide: ['sum'], keepFlags: ['signed', 'deal_yes', 'deal_broke'],
  map: { id: 'm3', seats: 2, cores: [P(-20, 0), P(45, -10)], stars: STARS.map(([kind, x, y]) => ({ kind, ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }],
  options: { door: false, leave: false, thin: false },
  start: {
    still: true, day: 7350, fall: true, deny: ['fling', 'ignite', 'leave', 'ceasefire'], flags: { in: 0 }, flag: 'flag', players: [{ money: 160, cap: 300 }, { money: 0 }],
    squads: [at(0, 'flagship', -16, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', -12, -3, { tag: 'marit' }), at(0, 'frigate', -12, 3, { tag: 'first' }), at(0, 'tug', -16, 5, { tag: 'tug' })],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', tug: 'feng', t10: 'plumb', t11: 'plumb', t20: 'plumb', t21: 'plumb' },
  ships: { marit: { tags: ['marit'], saved: ['ding', 'story.saved.cup'] }, feng: { tags: ['tug'], saved: ['feng', 'story.saved.feng'] } },
  goals: [{ id: 'pull', key: key('gPull'), count: { flag: 'in', of: 6 } }],
  triggers, lose: any({ out: 0 }, all(dead('flag', 'marit', 'first', 'tug'), { fewer: [0, 1] }), { at: sec(900) }),
  wonKey: [{ if: 'east', key: key('wonEast') }],
  open: [{ kind: 'report', day: 735, oneWay: 349 }, story('letter', { kind: 'letter', by: key('letterBy'), day: 370 }), story('open1', { scene: 'dark' }), story('table', { kind: 'table' }), story('sill', { who: 'ruta', scene: 'dark' }), { kind: 'ledger', page: 'm3', sign: true, flag: 'signed' }],
  close: [story('close1', { scene: 'fall' })],
};
