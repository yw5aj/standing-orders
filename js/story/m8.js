// m8 Last Collection. One thing only: throw stars out until the sum is under 970, and hold it there for a minute. It works. Then the next card.
import { book, P, U, at, sec, flag, done, all, any, not, dead, mend, choose, timer } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m8');
const OWN = 7, CREW = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']; // every star thrown out takes a squad with it: there is nothing left to keep it on. The last two stay: whoever throws as fast as he is asked to must still be able to hold a minute
const down = (n) => (q) => (q.flags.under ? [] : flag('sum', q.flags.sum - n)); // once it is down it stays at the number Ruta says, and the card after it
const raid = (p, unit, x, y, n) => at(p, unit, x, y, { ...(n ? { n } : {}), ai: { mode: 'core', p: 0 } });

talk('start', { at: sec(1) }, [[0, 'ruta', 'plan'], [0.4, 'ding', 'six'], [0.3, 'marit', 'say'], [0.3, '', 'tFling', { vars: { point: 'pulled' } }]]);
nag('nagFling', all(done('start.'), not(done('mine'))), 14, '', 'tFling', { vars: { point: 'pulled' } });
// ours: one star, three hundred million a piece of the sum, one squad gone
const TORN = { event: { type: 'starOut', owner: 0, torn: 1 } }; // torn off by hooks: there is no rope here to bring it back, so it counts as thrown, but takes nobody along
T('mine', all({ event: { type: 'starOut', owner: 0 } }, not(TORN)), []);
triggers.push({ id: 'out', if: { event: { type: 'starOut', owner: 0 } }, repeat: 1, do: [down(3), (q) => { if (q.events.some((e) => e.type === 'starOut' && e.owner === 0 && e.torn)) return []; const n = (q.flags.thrown || 0) + 1, tag = CREW.slice().reverse().find((t) => q.alive(t)); return [flag('thrown', n), ...(tag && n <= 5 ? [{ remove: tag }] : [])]; }] });
T('loose', TORN, [say('ruta', 'torn')], { delay: sec(2) });
T('thin', all((q) => q.flags.thrown >= 2, done('post.')), [say('ruta', 'thin')], { delay: sec(3) });
// theirs, as the light of it comes in
const theirs = [[30, 'largo', 'i', 3, 34, -14], [52, 'plumb', 'we', 3, 34, 16], [84, '', '', 3, 34, -14], [112, '', '', 3, 34, 16], [138, '', '', 3, 34, -14], [160, '', '', 3, 34, 16]];
theirs.forEach(([s, who, k, n, x, y], i) => triggers.push({ id: 'th' + i, if: { at: sec(s) }, do: [down(n), ...(who ? [say(who, k, { ...P(x, y), look: true })] : [])] }));
T('three', all({ flag: 'rest_free' }, { at: sec(100) }), [down(3), say('rest', 'three')]);
talk('was', { since: ['three', sec(12)] }, [[0, 'largo', 'was', { ...P(34, -14) }], [0.8, 'rest', 'metoo']]);
[[994, 'n994'], [988, 'n988'], [982, 'n982'], [976, 'n976']].forEach(([n, k]) => T(k, (q) => q.flags.sum <= n, [(q) => (q.flags.sum === n ? say('ruta', k) : [])]));
talk('post', { at: sec(66) }, [[0, 'ding', 'post'], [3, 'marit', 'leave']]);
T('n973', all({ flag: 'sum', is: 973 }, done('his.')), [say('ruta', 'n973')]);
// the last one that has to go is the one he had put by for himself
talk('his', all((q) => q.flags.sum <= 976, any(not({ flag: 'rest_free' }), done('was.'))), [[3, 'ding', 'his'], [0.6, 'feng', 'throwit']]);
T('stone', { at: sec(147) }, [say('plumb', 'stone')]);
talk('ship', all({ flag: 'ship' }, { at: sec(92) }), [[0, { spawn: [at(0, 'tug', -40, 4, { tag: 'out1' }), at(0, 'lancer', -41, 1, { tag: 'out2' })] }, { order: [{ tag: 'out1', type: 'move', ...P(-24, 5), then: 'ignore' }, { tag: 'out2', type: 'move', ...P(-20, 2), then: 'fight' }] }, say('outpost', 'arrive', { ...P(-38, 3), look: true })], [0.5, 'ding', 'left']]);
// they come and try, more boldly the emptier we get
[[40, [raid(1, 'mote', 30, -12, 5)]], [70, [raid(2, 'shard', -8, 13)]], [104, [raid(1, 'mote', 30, -12, 6)]], [140, [raid(2, 'needle', -10, -12, 2), raid(1, 'mote', 30, 12, 6)]], [180, [raid(1, 'spine', 30, 12), raid(1, 'mote', 32, 10)]], [225, [raid(1, 'bulk', 30, -12), raid(1, 'mote', 32, -10), raid(2, 'shard', -9, 12)]], [275, [raid(1, 'mote', 30, 0), raid(1, 'mote', 31, 3), raid(1, 'spine', 33, 1)]]]
  .forEach(([s, spawn], i) => triggers.push({ id: 'raid' + i, if: all({ at: sec(s) }, not(done('minute'))), do: { spawn } }));
T('kept', done('mine'), [say('ruta', 'kept')], { delay: sec(0.6) });
T('under', (q) => q.flags.sum < 970, [flag('sum', 967), { deny: ['fling'] }, say('ruta', 'n969'), { goal: 'sum' }, flag('under'), timer('minute', 60, key('timer'))]);
[[8, [raid(1, 'mote', 24, -14), raid(1, 'bulk', 26, -12, 1)]], [20, [raid(2, 'shard', -10, 12), raid(1, 'mote', 20, 12)]], [32, [raid(1, 'mote', 18, -10, 5)], [raid(2, 'needle', -12, -10, 2)]], [43, [raid(1, 'spine', 16, 0, 2), raid(1, 'mote', 18, 3)]]].forEach(([s, spawn, more], i) => triggers.push({ id: 'late' + i, if: { since: ['under', sec(s)] }, do: (q) => ({ spawn: more && (q.flags.ship || q.squads(0) > 4) ? [...spawn, ...more] : spawn }) }));
T('grab', { since: ['under', sec(9)] }, [say('feng', 'grab')]); // why they all put out a hand on the next card
T('minute', all(done('under'), { timer: 'minute' }), [{ timerOff: 'minute' }, { goal: 'minute' }, flag('bigWon'), { win: 0, why: 'under' }]);
triggers.push({ id: 'pay', if: { at: sec(1) }, repeat: sec(1), do: { money: [0, 6] } }, mend(3));

// the flagship must not die unnoticed while everybody looks at the stars
triggers.push({ id: 'hit', if: { hp: ['flag', 90] }, repeat: sec(25), times: 4, do: say('ruta', 'story.m2.hit', P(-21, 0)) }, { id: 'hull', if: { at: 40 }, repeat: 40, do: { heal: { tag: 'flag', pct: 6 } } });

export default {
  id: 'm8', teach: true, noTips: true, hud: ['then', 'numbers', 'bigsum'], hide: ['winch', 'buy', 'res'], keepFlags: ['telegram'],
  map: { id: 'm8', seats: 3, cores: [P(-26, 0), P(36, -14), P(36, 16)], stars: [...Array.from({ length: OWN }, (_, i) => [-30 + i, 10]), [2, -8], [4, 9], [14, 0]].map(([x, y]) => ({ kind: 'neutron', mass: 3, ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'slow', controller: 'bot', team: 1, passive: true }, { faction: 'fall', controller: 'bot', team: 1, passive: true }],
  options: { door: false, winch: false, buy: false, leave: false, thin: false, cut: false },
  start: {
    still: true, day: 25260, fall: true, deny: ['winch', 'ignite', 'leave', 'buy', 'ceasefire'], flags: { sum: 1000 }, flag: 'flag', players: [{ money: 260, cap: 900 }, { money: 0 }, { money: 0 }],
    pulled: Array.from({ length: OWN }, (_, star) => ({ p: 0, star })),
    squads: [
      at(0, 'flagship', -21, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', -16, -5, { tag: 'marit' }),
      ...[['frigate', -16, 0], ['lancer', -19, -4], ['frigate', -17, 5], ['lancer', -20, 5], ['picket', -14, 3], ['frigate', -15, -9], ['lancer', -18, 9]].map(([unit, x, y], i) => at(0, unit, x, y, { tag: CREW[i] })),
    ],
  },
  names: { flag: 'flagship', marit: 'marit', p1: 'first', p2: 'second', p3: 'first', p4: 'second', p5: 'first', p6: 'first', p7: 'second', out1: 'outpost', out2: 'outpost' },
  ships: { marit: { tags: ['marit'], there: ['say'], saved: ['marit', 'story.saved.leave'] } },
  goals: [{ id: 'sum', key: key('gSum') }, { id: 'minute', key: key('gMinute'), from: 'under' }],
  triggers, lose: any(dead('flag'), { out: 0 }, { at: sec(720) }), bigWin: true,
  open: [{ kind: 'report', day: 2526, oneWay: 189 }, story('letter', { kind: 'letter', by: key('letterBy'), day: 2180, ifNot: 'ship' }), story('letter12', { kind: 'letter', by: key('letterBy'), day: 2180, if: 'ship' }), { kind: 'ledger', page: 'm8' }],
  close: [story('close1', { scene: 'black' }), story('close2', { scene: 'black' }), story('close3', { scene: 'black' }), story('row', { kind: 'row', scene: 'black' }),
    story('pencil', { who: 'ruta', scene: 'ship' }), story('last', { who: 'ding', scene: 'ship', ask: { id: 'telegram', options: [{ id: 'tg_lamp', key: key('tLamp') }, { id: 'tg_sum', key: key('tSum') }, { id: 'tg_leave', key: key('tLeave') }] } })],
};
