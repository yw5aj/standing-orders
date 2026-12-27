// m2 Old Light. What you see is where they were. The Slow stands like a stone, and then all of it moves.
// Teaches: ghosts, scouting, how the Slow strikes; and one small errand that saves the flagship in m5.
import { book, P, U, at, sec, flag, done, all, any, not, near, dead, mend, truce } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m2');
export const BERTH = [-11, 0], NEXT = [-11, -7]; // where the flagship lies, and two berths to the left
const G1 = ['a1', 'a2', 'a3', 'a4'], G2 = ['b1', 'b2', 'b3', 'b4', 'b5'], IMG = [22, -9], REAL = [15, 13];
const body = (tags, units, x, y, o) => tags.map((tag, i) => at(1, units[i], x + (i % 3) * 2.2 - 2, y + Math.floor(i / 3) * 2.4, { tag, ai: { mode: 'guard' }, ...o }));
const will = (tags, x, y, r, tx, ty) => [{ ai: tags.map((tag) => ({ tag, mode: null })) }, { command: { p: 1, type: 'will', act: 'go', ...P(x, y), r: U(r), tx: U(tx), ty: U(ty) } }];

// they were there; the light of it is still on the glass
triggers.push({ id: 'image', if: { at: 1 }, do: { reveal: { p: 0, ...P(...IMG), r: U(7), ticks: sec(4.2) } } });
triggers.push({ id: 'moved', if: { at: sec(4.4) }, do: { order: G1.map((tag, i) => ({ tag, type: 'move', ...P(REAL[0] + (i % 2) * 2.4, REAL[1] + (i >> 1) * 2.4), then: 'ignore' })) } });
talk('start', { at: sec(1) }, [[0, flag('hud_numbers'), say('ding', 'numbers')], [2, 'feng', 'go', { ...P(...IMG), look: true }], [0.3, '', 'tScout', { vars: { point: 'squad:marit' }, ...P(...IMG) }]]);
nag('nagScout', all(done('start.'), not({ fired: 'empty~' })), 13, '', 'tScout', { vars: { point: 'squad:marit' }, ...P(...IMG) });
talk('empty', any(near('marit', ...IMG, 5), near('first', ...IMG, 5), near('second', ...IMG, 5)), [[0.3, 'marit', 'empty'], [0.5, 'marit', 'inside'], [1, { reveal: { p: 0, ...P(...REAL), r: U(9), ticks: sec(400) } }, { goal: 'find' }, say('feng', 'asleep', { ...P(...REAL), look: true })]]);
T('all', done('empty.'), [...will(G1, REAL[0] + 1, REAL[1] + 1, 7, -4, 2)], { delay: sec(4) });
T('allSay', { event: { type: 'willDone', owner: 1 } }, [say('marit', 'all')], { delay: sec(1.2) });
T('beat1', all(done('all'), dead(...G1)), []);
talk('name', done('beat1'), [[1, 'feng', 'neighbour'], [0.5, 'ruta', 'form'], [0.4, 'feng', 'write'], [2.5, 'largo', 'see'], [1, 'marit', 'whom'], [0.4, 'ding', 'ago']]);
// the errand
talk('leak', done('name.'), [[2, 'ding', 'leak'], [0.3, flag('berth'), say('', 'tBerth', { vars: { point: 'squad:flag' }, ...P(...NEXT), look: true })]]);
nag('nagBerth', all(done('leak.'), not(done('dry'))), 13, '', 'tBerth', { vars: { point: 'squad:flag' }, ...P(...NEXT) });
T('dry', all({ flag: 'berth' }, near('flag', ...NEXT, 2.5)), [{ goal: 'berth' }, flag('berth', 0), say('ding', 'dry')]);
// and once more, from somewhere else than it looks
const IMG2 = [24, 6], REAL2 = [6, -22];
T('second', done('dry'), [{ spawn: body(G2, ['mote', 'bulk', 'spine', 'mote', 'mote'], ...IMG2, { hpPct: 45 }) }, { reveal: { p: 0, ...P(...IMG2), r: U(7), ticks: sec(4) } }, say('feng', 'more', { ...P(...IMG2), look: true })], { delay: sec(4) });
triggers.push({ id: 'moved2', if: { since: ['second', sec(8.4)] }, do: { order: G2.map((tag, i) => ({ tag, type: 'move', ...P(REAL2[0] + (i % 3) * 2.2, REAL2[1] + Math.floor(i / 3) * 2.4), then: 'ignore' })) } });
T('all2', { since: ['second', sec(26)] }, will(G2, REAL2[0] + 2, REAL2[1] + 1, 9, -9, -5));
triggers.push({ id: 'again', if: { since: ['all2', sec(14)] }, repeat: sec(9), do: will(G2, 0, -8, 30, -11, -6) });
T('won', all(done('all2'), dead(...G2)), [{ goal: 'break' }, { win: 0, why: 'scattered' }], { delay: sec(2) });
triggers.push(mend(3));

export default {
  id: 'm2', teach: true, hud: ['then'], hide: ['res', 'sum', 'buy', 'winch'], keep: true,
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
  names: { flag: 'flagship', marit: 'marit', first: 'first', second: 'second', third: 'second', ...Object.fromEntries([...G1, ...G2].map((t) => [t, 'largo'])) },
  goals: [{ id: 'find', key: key('gFind') }, { id: 'berth', key: key('gBerth') }, { id: 'break', key: key('gBreak') }],
  triggers, lose: any(dead('flag'), { out: 0 }, { at: sec(900) }),
  open: [{ kind: 'report', day: 361, oneWay: 361 }, story('open1', { scene: 'glass' }), story('letter', { kind: 'letter', by: key('letterBy'), day: 0 })],
  close: [story('close1', { scene: 'ship' })],
};
