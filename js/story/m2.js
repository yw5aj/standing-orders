// m2 Old Light. What you see is where they were. The Slow stands like a stone, and then all of it moves.
// Teaches: ghosts, scouting, how the Slow strikes; and one small errand that saves the flagship in m5.
import { book, P, U, at, sec, flag, done, all, any, not, near, dead, mend, truce, spot } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m2');
export const BERTH = [-11, 0], NEXT = [-11, 8]; // where the flagship lies, and two berths over: below her, since her badge hangs above her and a drag from it upwards is too short to count
const G1 = ['a1', 'a2', 'a3', 'a4'], G2 = ['b1', 'b2', 'b3', 'b4', 'b5'], IMG = [22, -9], REAL = [15, 13];
const body = (tags, units, x, y, o) => tags.map((tag, i) => at(1, units[i], x + (i % 3) * 2.2 - 2, y + Math.floor(i / 3) * 2.4, { tag, ai: { mode: 'guard' }, ...o }));
const will = (tags, x, y, r, tx, ty) => [{ ai: tags.map((tag) => ({ tag, mode: null })) }, { command: { p: 1, type: 'will', act: 'go', ...P(x, y), r: U(r), tx: U(tx), ty: U(ty) } }];

// they were there; the light of it is still on the glass
triggers.push({ id: 'image', if: { at: 1 }, do: { reveal: { p: 0, ...P(...IMG), r: U(7), ticks: sec(4.2) } } });
triggers.push({ id: 'moved', if: { at: sec(4.4) }, do: { order: G1.map((tag, i) => ({ tag, type: 'move', ...P(REAL[0] + (i % 2) * 2.4, REAL[1] + (i >> 1) * 2.4), then: 'ignore' })) } });
talk('start', { at: sec(1) }, [[0, flag('hud_numbers'), say('ding', 'numbers')], [0.4, 'ding', 'numbers2'], [1.6, 'ding', 'go', { ...P(...IMG), look: true }], [0.3, '', 'tScout', { vars: { point: 'squad:marit', to: spot(...IMG) }, ...P(...IMG) }]]);
const NONE = dead('marit', 'first', 'second', 'third'); // nobody left to send: then they come for the flagship all the same
nag('nagScout', all(done('start.'), not({ fired: 'empty~' }), not(NONE)), 13, '', 'tScout', { vars: { point: 'squad:marit', to: spot(...IMG) }, ...P(...IMG) });
talk('empty', any(near('marit', ...IMG, 5), near('first', ...IMG, 5), near('second', ...IMG, 5), near('third', ...IMG, 5)), [[0.3, 'marit', 'empty'], [0.5, 'marit', 'inside'], [1, { reveal: { p: 0, ...P(...REAL), r: U(9), ticks: sec(400) } }, { goal: 'find' }, say('feng', 'asleep', { ...P(...REAL), look: true })]]);
T('all', any(done('empty.'), NONE), [...will(G1, REAL[0] + 1, REAL[1] + 1, 7, 3, 6)], { delay: sec(4) }); // halfway first: whoever went out to the image has time to come home
T('all1', { since: ['all', sec(20)] }, [...will(G1, 3, 6, 11, -7, 0)]);
triggers.push({ id: 'all1h', if: { since: ['all1', sec(16)] }, do: { ai: G1.map((tag) => ({ tag, mode: 'hunt' })) } });
T('allSay', { event: { type: 'willDone', owner: 1 } }, [say('marit', 'all')], { delay: sec(1.2) });
T('beat1', all(done('all'), dead(...G1)), []);
talk('name', done('beat1'), [[1, 'feng', 'neighbour'], [0.5, 'ruta', 'form'], [0.4, 'feng', 'write'], [2.5, 'largo', 'see'], [1, 'marit', 'whom'], [0.4, 'ding', 'ago']]);
// the errand
talk('leak', done('name.'), [[2, 'ding', 'leak'], [0.3, flag('berth'), say('', 'tBerth', { vars: { point: 'squad:flag', to: spot(...NEXT) }, ...P(...NEXT), look: true })]]);
triggers.push({ id: 'mark', if: { flag: 'berth' }, repeat: sec(2.6), times: 60, do: { ring: { id: 'berth', ...P(...NEXT), ticks: sec(2), max: U(2.5) } } }); // the empty berth breathes until she lies in it
nag('nagBerth', all(done('leak.'), not(done('dry'))), 13, '', 'tBerth', { vars: { point: 'squad:flag', to: spot(...NEXT) }, ...P(...NEXT) });
T('dry', all({ flag: 'berth' }, near('flag', ...NEXT, 2.5)), [{ goal: 'berth' }, flag('berth', 0), say('ding', 'dry')]);
T('early', done('dry'), [say('ruta', 'early')], { delay: sec(3.5) });
// and once more, from somewhere else than it looks
const IMG2 = [24, 6], REAL2 = [6, -22];
T('second', done('dry'), [{ spawn: body(G2, ['mote', 'bulk', 'spine', 'mote', 'mote'], ...IMG2, { hpPct: 45 }) }, { reveal: { p: 0, ...P(...IMG2), r: U(7), ticks: sec(4) } }, say('ding', 'more', { ...P(...IMG2), look: true })], { delay: sec(9) });
triggers.push({ id: 'moved2', if: { since: ['second', sec(13.4)] }, do: { order: G2.map((tag, i) => ({ tag, type: 'move', ...P(REAL2[0] + (i % 3) * 2.2, REAL2[1] + Math.floor(i / 3) * 2.4), then: 'ignore' })) } });
T('all2', { since: ['second', sec(31)] }, will(G2, REAL2[0] + 2, REAL2[1] + 1, 9, -9, -5));
triggers.push({ id: 'again', if: { since: ['all2', sec(15)] }, do: { ai: G2.map((tag) => ({ tag, mode: 'hunt' })) } });
T('beat2', all(done('all2'), dead(...G2)), [{ spawn: at(0, 'frigate', -20, 0, { tag: 'fourth' }) }], { delay: sec(2) });
// two images. The northern one is true: they are there, asleep. The southern one is not: those are already on their way to the flagship.
const C = ['c1', 'c2', 'c3'], E = ['d1', 'd2', 'd3'], NORTH = [19, -17], SOUTH = [15, 21], SIDE = [-9, 26];
talk('two', done('beat2'), [[3, { spawn: [...body(C, ['bulk', 'spine', 'mote'], ...NORTH, { hpPct: 55 }), ...body(E, ['mote', 'mote', 'spine'], ...SOUTH, { hpPct: 50 })] }, { reveal: [NORTH, SOUTH].map((q) => ({ p: 0, ...P(...q), r: U(6), ticks: sec(4) })) }, say('marit', 'two', { ...P(17, 2), look: true })]]);
triggers.push({ id: 'moved3', if: { since: ['two~', sec(7.5)] }, do: { order: E.map((tag, i) => ({ tag, type: 'move', ...P(SIDE[0] + i * 2, SIDE[1]), then: 'ignore' })) } });
const OUR = ['marit', 'first', 'second', 'third', 'fourth'], touch = (q) => any(...OUR.map((t) => near(t, ...q, 6)));
T('real', all(done('two'), touch(NORTH), { alive: 'c1' }), [say('marit', 'real')], { delay: sec(1) });
T('south', all(done('two'), touch(SOUTH), { since: ['two~', sec(12)] }), [say('marit', 'south')]);
T('go3', { since: ['two~', sec(36)] }, will(E, SIDE[0] + 2, SIDE[1], 6, -10, -4));
T('home', any(...E.map((t) => near(t, -10, -5, 13))), [say('ding', 'home', { ...P(-10, 2), look: true })]);
T('wake', all({ since: ['two~', sec(78)] }, any(...C.map((t) => ({ alive: t })))), [...will(C, ...NORTH, 7, -9, -5), say('ruta', 'wake', { ...P(...NORTH) })]);
triggers.push({ id: 'again3', if: { since: ['go3', sec(16)] }, do: { ai: E.map((tag) => ({ tag, mode: 'hunt' })) } }, { id: 'again4', if: { since: ['wake', sec(18)] }, do: { ai: C.map((tag) => ({ tag, mode: 'hunt' })) } });
T('won', all(done('two'), dead(...C, ...E)), [{ goal: 'break' }, { win: 0, why: 'scattered' }], { delay: sec(2) });
// the flagship dies out of sight if nobody says a word
[['coming', G1], ['coming2', G2]].forEach(([id, g]) => T(id, any(...g.map((t) => near(t, -10, -4, 18))), [say('ding', 'coming', { ...P(-11, -3), look: true })]));
triggers.push({ id: 'hit', if: { hp: ['flag', 85] }, repeat: sec(30), times: 4, do: say('ruta', 'hit', P(-11, -4)) }, { id: 'hull', if: { at: 40 }, repeat: 40, do: { heal: { tag: 'flag', pct: 5 } } });
triggers.push(mend(3));

export default {
  id: 'm2', teach: true, hud: ['then', 'numbers'], hide: ['res', 'sum', 'buy', 'winch'], keep: true,
  map: { id: 'm2', seats: 2, cores: [P(-15, 0), P(44, 0)], stars: [[8, 4], [20, -14], [18, 18], [-4, -18], [30, 2]].map(([x, y]) => ({ kind: 'white', ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'slow', controller: 'bot', team: 1, passive: true }],
  options: { door: false, buy: false, leave: false, thin: false, cut: false },
  start: {
    still: true, day: 3608, fall: true, deny: ['winch', 'fling', 'ignite', 'leave', 'buy', 'ceasefire'], flag: 'flag',
    squads: [
      at(0, 'flagship', ...BERTH, { tag: 'flag', then: 'hold' }), at(0, 'picket', -5, -4, { tag: 'marit' }), at(0, 'frigate', -5, 3, { tag: 'first' }), at(0, 'lancer', -8, 5, { tag: 'second' }), at(0, 'lancer', -8, -5, { tag: 'third' }),
      ...body(G1, ['mote', 'bulk', 'spine', 'mote'], ...IMG, { hpPct: 65 }),
    ],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', second: 'second', third: 'second', fourth: 'first', c1: 'largo', c2: 'largo', c3: 'largo', d1: 'largo', d2: 'largo', d3: 'largo', ...Object.fromEntries([...G1, ...G2].map((t) => [t, 'largo'])) },
  ships: { marit: { tags: ['marit'], there: ['empty', 'inside', 'two', 'real', 'south'], or: { empty: ['ding', 'emptyD'], two: ['ding', 'twoD'] }, saved: ['ding', 'story.saved.hot'] } },
  goals: [{ id: 'find', key: key('gFind') }, { id: 'berth', key: key('gBerth'), from: 'berth' }, { id: 'break', key: key('gBreak') }],
  triggers, lose: any(dead('flag'), { out: 0 }, { at: sec(900) }),
  open: [{ kind: 'report', day: 361, oneWay: 361 }, story('open1', { scene: 'glass' }), story('letter', { kind: 'letter', by: key('letterBy'), day: 0 })],
  close: [story('close1', { scene: 'ship' })],
};
