// m5 Rain. Sixty-one stones thrown three years ago. They cannot be stopped, only left. The first goes through the berth the flagship left in m2.
import { book, P, U, at, sec, flag, done, all, any, not, dead, mend, choose, timer } from './kit.js';
import { BERTH, NEXT } from './m2.js';
const { triggers, say, T, talk, nag, story, key } = book('m5');
const FIRST = 44, LAST = 292, N = 60;
// where they thought we would be: round the core, round the winch, round the stars; closer together towards the end
const SPOTS = [[-15, 2], [-4, 4], [-8, -7], [3, -3], [-20, 6], [-2, 11], [8, 5], [-12, 9], [1, -12], [-18, -9], [6, 13], [-7, 1], [12, -6], [-22, 0], [-5, -14], [4, 7], [-13, -4], [10, 0], [-9, 14], [0, 1]];
const T5 = (i) => FIRST + 8 + (LAST - FIRST - 8) * (i / (N - 1)) ** 0.8;
const rain = []; // [second, x, y, unit, leaves a squad]
rain.push([FIRST, ...BERTH, 'needle', false]);
for (let i = 1; i < N; i++) { const [x, y] = SPOTS[(i * 7) % SPOTS.length], k = i % 5; rain.push([T5(i), x + [0, 2, -2, 1, -1][k], y + [1, -1, 0, 2, -2][k], ['stone', 'shard', 'needle'][i % 3], (i % 7 === 3 || i % 11 === 6) && x > -15]); } // nobody lands at our own star: this mission is about getting out of the way
rain.forEach(([s, x, y, unit, leave], i) => triggers.push({ id: 'f' + i, if: { at: sec(s - 16) }, do: { rain: { id: 'n' + (i + 1), x: U(x), y: U(y), x0: U(47), y0: U(-26 + (i % 9) * 6), ticks: sec(16), shown: sec(i ? 8 : 14), unit, p: 1, dmg: i ? 240 : 700, leave } } }));

talk('start', { at: sec(1) }, [[0, 'plumb', 'sorry'], [0.4, 'plumb', 'count'], [0.4, 'ruta', 'polite'], [1.5, 'luo', 'letter', { kind: 'letter', ms: 9000 }], [0.5, 'feng', 'steady', { vars: { point: 'squad:winch2' } }]]);
talk('dodge', { at: sec(FIRST - 13) }, [[0, '', 'tMove', { ...P(...BERTH) }]]); // when the first circle is on the glass, not before
rain.forEach(([s], i) => triggers.push({ id: 'n' + i, if: { at: sec(s) }, do: flag('stones', i + 1) }));
talk('berth', { at: sec(FIRST + 1) }, [[0, 'ding', 'ourBerth', { ...P(...BERTH), look: true }], [0.5, 'ruta', 'exact'], [0.5, 'ruta', 'leak'], [0.3, 'marit', 'welcome'], [1.5, 'plumb', 'two'], [2, 'plumb', 'never'], [1, 'feng', 'luck']]);
talk('more', { at: sec(96) }, [[0, 'marit', 'again'], [3, 'ding', 'boiled']]);
T('half', { at: sec(T5(30)) }, [say('ruta', 'half')]);
talk('ship', { at: sec(197) }, [[0, 'ding', 'form'], [0.6, 'feng', 'ship'], [0.4, 'ruta', 'days'], [0.4, 'feng', 'kick'], [0.6, choose('call', key('ask'), [{ id: 'ship', key: key('call') }, { id: 'noship', key: key('leave') }])]]);
T('sent', { flag: 'ship' }, [{ ring: { id: 'ship', ticks: sec(40), ...P(-20, 0) } }, say('ding', 'sent')]);
talk('kept', { since: ['sent', sec(5.5)] }, [[0, 'ding', 'keep']]);
talk('mother', { at: sec(140) }, [[0, 'feng', 'mother']]); // of no use to anybody
T('fine', any({ flag: 'noship' }, all({ at: sec(LAST - 8) }, not({ flag: 'ship' }))), [say('feng', 'fine')]);
T('last', { at: sec(LAST + 2) }, [say('ruta', 'last'), { goal: 'last' }, { goal: 'keep' }]);
triggers.push({ id: 'win', if: done('last'), delay: sec(4), do: { win: 0, why: 'over' } }, mend(2));
for (let i = 0; i < 4; i++) triggers.push({ id: 'hunt' + i, if: { at: sec(110 + i * 45) }, do: { spawn: [at(1, ['shard', 'needle'][i % 2], [12, 10, 8, 6][i], [-14, 14, -10, 10][i], { tag: 'x' + i })] } });

export default {
  id: 'm5', teach: true, hud: ['then', 'numbers', 'buy', 'res'], hide: ['sum', 'winch'], keepFlags: ['ship'],
  map: { id: 'm5', seats: 2, cores: [P(-24, 0), P(46, -10)], stars: [[-14, 13], [4, -8], [12, 8], [22, -4]].map(([x, y]) => ({ kind: 'white', ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }],
  options: { door: false, winch: false, leave: false, thin: false },
  start: {
    still: true, day: 14700, fall: true, deny: ['winch', 'fling', 'ignite', 'leave', 'ceasefire'], flags: { stones: 0 }, flag: 'flag', players: [{ money: 150 }, { money: 0 }],
    squads: [at(0, 'flagship', ...NEXT, { tag: 'flag', then: 'hold' }), at(0, 'tug', -4, 4, { tag: 'winch2', then: 'ignore' }), at(0, 'picket', 2, -3, { tag: 'marit' }), at(0, 'frigate', -2, 9, { tag: 'first' }), at(0, 'lancer', -7, -2, { tag: 'second' })],
  },
  names: { flag: 'flagship', winch2: 'winch2', marit: 'marit', first: 'first', second: 'second' }, foe: 'plumb',
  ships: { marit: { tags: ['marit'], there: ['again'], saved: ['ding', 'story.saved.cup'] } },
  goals: [{ id: 'last', key: key('gLast'), count: { flag: 'stones', of: N } }, { id: 'keep', key: key('gKeep') }],
  triggers, lose: any(dead('flag'), dead('winch2'), { out: 0 }),
  open: [{ kind: 'report', day: 1470, oneWay: 307 }, story('open1', { scene: 'fall' }), { kind: 'ledger', page: 'm5' }],
  close: [story('name', { if: 'ship', scene: 'outpost' }), story('close1', { scene: 'lamp' })],
};
