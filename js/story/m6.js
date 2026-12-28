// m6 Under the Lamp. The middle of everything. And one order, given because there was no time for a better one, to people who are too far to ask again.
import { book, P, U, at, sec, flag, done, all, any, not, near, dead, mend, choose, timer, waves } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m6');
const LAMP = { area: { tag: 'flag', x: 0, y: 0, r: U(4.5) } }, CR = ['c1', 'c2', 'c3'], HOLD = 100;
const sp = (p, unit, x, y, tag, mode = 'hunt') => at(p, unit, x, y, { ...(tag ? { tag } : {}), ai: { mode } });
const dinner = (s) => ({ rain: { id: 'dinner', x: U(0), y: U(0), x0: U(-30), y0: U(36), ticks: sec(s), shown: sec(s), unit: 'stone', p: 1, r: U(3), dmg: 900 } });

talk('start', { at: sec(1) }, [[0, 'feng', 'look'], [0.5, 'ruta', 'watts'], [0.4, 'plumb', 'door', { ...P(4, 0), look: true }]]);
nag('nagLamp', all(done('start.'), not(done('there'))), 16, '', 'gLamp', { vars: { point: 'squad:flag' }, x: 0, y: 0 });
T('there', LAMP, [{ goal: 'lamp' }]);
// they eat on time, whoever is standing there
talk('meal', all(done('there'), done('start.')), [[1, dinner(30), say('plumb', 'meal')], [0.3, '', 'tAside', { vars: { point: 'squad:flag' } }]]);
triggers.push({ id: 'meal2', if: { since: ['meal~', sec(105)] }, do: dinner(16) }, { id: 'meal2b', if: { since: ['meal~', sec(121.5)] }, do: say('plumb', 'meal2') });
talk('short', { at: sec(44) }, [[0, 'largo', 'short'], [0.5, 'feng', 'quick']]);
talk('thousand', { since: ['meal~', sec(38)] }, [[0, 'ruta', 'thousand'], [0.5, 'feng', 'somebody']]);
// the Seventh Boats
talk('seven', { since: ['thousand~', sec(16)] }, [[0, 'ding', 'far', { ...P(38, -22), look: true }], [0.4, flag('hang'), say('', 'tHang', { vars: { point: 'squad:seven', then: true }, ...P(38, -22) })]]);
nag('nagHang', all(done('seven.'), not(done('hung'))), 12, '', 'tHang', { vars: { point: 'squad:seven', then: true }, ...P(38, -22) }); // how to hang one, never which: it has to be his own
const PICKS = ['fight', 'hold', 'surround', 'back']; // whichever he hangs, and the last one counts: m7 lives by it
PICKS.forEach((k) => triggers.push({ id: 'eng_' + k, if: all({ flag: 'hang' }, { standing: ['seven', k] }), repeat: 20, do: PICKS.map((o) => flag('eng_' + o, o === k ? 1 : 0)) }));
T('hung', all({ flag: 'hang' }, any(...PICKS.map((k) => ({ standing: ['seven', k] })))), [{ goal: 'hang' }, flag('engage'), say('ding', 'hung')]);
// they have to be there when it is hung, and in m7: nobody loses them out there, and if somebody does, some are left
const SEVEN = at(0, 'lancer', 38, -22, { tag: 'seven', then: 'ignore', keep: true, far: sec(5) }); // far: left out of "all". // keep: they stay out there whatever comes, or "they're far" is said of boats beside the flagship
triggers.push({ id: 'sevenHeld', if: any(not(done('hung')), near('seven', 38, -22, 8)), repeat: 10, do: { heal: { tag: 'seven', pct: 100 } } });
// sent somewhere with it, they go there and come back to their post
triggers.push({ id: 'post', if: all(done('hung'), { idle: 'seven' }, not(near('seven', 38, -22, 4))), repeat: 40, do: { order: { tag: 'seven', type: 'move', ...P(38, -22) } } });
T('sevenLeft', all(dead('seven'), not(done('hung'))), [{ spawn: SEVEN }, say('ding', 'spare', P(38, -22))], { delay: sec(3) });
triggers.push({ id: 'sevenFoe', if: { since: ['seven~', sec(6)] }, do: { spawn: at(2, 'mote', 45, -26, { n: 3, tag: 'sf', ai: { mode: 'path', path: [P(40, -22)] } }) } });
// all three come for the middle
triggers.push(...waves('w', {}, [[26, [sp(2, 'mote', 20, 30), sp(2, 'bulk', 23, 30)]], [64, [sp(1, 'shard', 12, -20), sp(2, 'mote', -8, 34)]], [100, [sp(2, 'spine', 22, 28), sp(2, 'mote', 25, 26), sp(1, 'needle', 11, 10)]], [140, [sp(2, 'bulk', 24, 24), sp(2, 'mote', 20, 30), sp(1, 'stone', 9, -9)]], [180, [sp(2, 'spine', 26, 22), sp(1, 'shard', 8, 9), sp(2, 'mote', 24, 28)]]]));
T('way', all({ flag: 'rest_free' }, { at: sec(108) }), [{ spawn: at(0, 'mote', -14, 20, { tag: 'restx', ai: { mode: 'path', path: [P(-6, 8)] } }) }], {});
triggers.push({ id: 'waySay', if: all(done('way'), { since: ['way', sec(12)] }), do: say('rest', 'way', { ...P(-6, 8) }) });
// their home stars, close by the lamp
T('eastdoor', all({ flag: 'deal_yes' }, not({ flag: 'deal_broke' }), { since: ['meal~', sec(12)] }), [say('plumb', 'eastdoor')]);
T('stone', { since: ['meal~', sec(76)] }, [say('plumb', 'stone')]);
talk('ways', all(done('hung'), { since: ['meal~', sec(126)] }), [[0, 'ruta', 'ways'], [0.4, 'ruta', 'cost'], [0.5, 'plumb', 'home', { ...P(6, 0), look: true }], [0.6, choose('cradle', key('ask'), [{ id: 'cr_pull', key: key('pull') }, { id: 'cr_fling', key: key('fling') }])]]);
T('pulled', { flag: 'cr_pull' }, [...[0, 1, 2].map((i) => ({ star: { i, p: 0 } })), ...CR.map((tag) => ({ remove: tag })), { spawn: [at(0, 'frigate', -5, 2, { tag: 'gain1' }), at(0, 'lancer', -5, -2, { tag: 'gain2' })] }]);
triggers.push({ id: 'noon', if: { since: ['pulled', sec(22)] }, do: say('ding', 'noon', { x: 0, y: 0 }) });
T('flung', { flag: 'cr_fling' }, [...[0, 1, 2].map((i) => ({ star: { i, state: 'gone' } })), ...CR.map((tag) => ({ remove: tag })), { remove: ['first', 'third', 'gain0'] }, say('plumb', 'gone')]);
const chosen = any(done('pulled'), done('flung'));
T('hold0', chosen, [flag('holding'), timer('hold', 60, key('timer'))]);
triggers.push(...waves('v', { fired: 'hold0' }, [[3, [sp(2, 'mote', 24, 20), sp(2, 'bulk', 26, 20)]], [20, [sp(1, 'shard', 10, -14), sp(1, 'needle', 13, -12)]], [36, [sp(2, 'spine', 22, 24), sp(2, 'mote', 24, 26)]]]));
talk('stay', { since: ['hold0', sec(1)] }, [[0, '', 'tHold', { vars: { point: 'squad:flag' }, x: 0, y: 0 }]]);
// the minute is up and the flagship is somewhere else: that does not count
triggers.push({ id: 'again', if: all(done('hold0'), { timer: 'hold' }, not(LAMP), not(done('held'))), repeat: sec(1), do: [timer('hold', 20, key('timer')), say('ruta', 'again')] });
T('held', all(done('hold0'), { timer: 'hold' }, LAMP), [{ goal: 'hold' }, { timerOff: 'hold' }]);
nag('nagBack', all(done('hold0'), not(done('held')), not(LAMP)), 6, '', 'gLamp', { vars: { point: 'squad:flag' }, x: 0, y: 0 });
talk('sun', done('held'), [[2.5, 'ding', 'skin'], [0.6, 'ruta', 'burn'], [0.6, 'feng', 'burp'], [0.6, 'marit', 'worth'], [1.5, { win: 0, why: 'lamp' }]]);
triggers.push({ id: 'calm', if: done('held'), do: [{ command: [{ p: 0, type: 'ceasefire' }, { p: 1, type: 'ceasefire' }, { p: 2, type: 'ceasefire' }] }] }, mend(3));

export default {
  id: 'm6', teach: true, hud: ['then', 'numbers', 'buy', 'res'], hide: ['sum', 'winch'], keepFlags: ['engage', 'eng_fight', 'eng_hold', 'eng_surround', 'eng_back', 'cr_pull', 'cr_fling'],
  map: { id: 'm6', seats: 3, cores: [P(-26, 0), P(30, -30), P(34, 28)], stars: [['neutron', 6, 0], ['neutron', 5, -5], ['neutron', 5, 5], ['white', -14, 12], ['white', 18, 14]].map(([kind, x, y]) => ({ kind, ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }, { faction: 'slow', controller: 'bot', team: 2, passive: true }],
  options: { door: false, winch: false, leave: false, thin: false, cut: false },
  start: {
    still: true, day: 18040, fall: true, deny: ['winch', 'fling', 'ignite', 'leave', 'ceasefire'], flag: 'flag', players: [{ money: 260, cap: 500 }, { money: 0 }, { money: 0 }],
    squads: [
      at(0, 'flagship', -20, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', -16, -4, { tag: 'marit' }), at(0, 'frigate', -16, 3, { tag: 'first' }), at(0, 'frigate', -18, 6, { tag: 'second' }), at(0, 'lancer', -19, -6, { tag: 'third' }),
      SEVEN,
      at(1, 'shard', 7, 1, { tag: 'c1' }), at(1, 'needle', 7, -5, { tag: 'c2' }), at(1, 'anchor', 7, 5, { tag: 'c3' }),
    ],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', second: 'second', third: 'second', seven: 'seven', c1: 'plumb', c2: 'plumb', c3: 'plumb', restx: 'rest', gain1: 'first', gain2: 'second' },
  ships: { marit: { tags: ['marit'], saved: ['marit', 'story.saved.leave'] }, rest: { tags: ['restx'], there: ['way'], saved: ['rest', 'piece'], from: 'way' } },
  goals: [{ id: 'lamp', key: key('gLamp') }, { id: 'hang', key: key('gHang'), from: 'hang' }, { id: 'hold', key: key('gHold'), from: 'holding' }],
  triggers, lose: any(dead('flag'), { out: 0 }, { at: sec(1000) }),
  open: [{ kind: 'report', day: 1804, oneWay: 278 }, story('open1', { scene: 'lamp' }), story('letter', { kind: 'letter', by: key('letterBy'), day: 1450 }), { kind: 'ledger', page: 'm6', edge: true }],
  close: [...PICKS.map((k) => story('file_' + k, { if: 'eng_' + k, who: 'ruta', scene: 'ship' })), story('close1', { scene: 'fall' })],
};
