// m7 Cease-fire. Nobody may shoot. Twenty-two stones are still in the air, and all three armies have to be moved out from under them.
// The cease-fire goes out as a ring and follows the order the player gave in m6. Nobody mentions it until it is over.
import { book, P, U, at, sec, flag, done, all, any, not, dead, mend, truce, timer } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m7');
const A = ['la', 'lb', 'lc'], F = ['fa', 'fb'], M = ['marit', 'first', 'second', 'third'], WAR = ['wa', 'wb', 'wc', 'wd'];
// what has to be told in days: 0.6 a second. Day 2200 the order leaves, 2300 it is there, 2395 the light of it comes back
const SENT = (2200 - 2165) / 0.6, THERE = (2300 - 2165) / 0.6, SEEN = (2395 - 2165) / 0.6;
const STONES = [ // [second, x, y]: on places where somebody stands, or will have been moved to
  [80, 12, -10], [92, -10, 6], [104, 14, 9], [115, 12, -10], [126, -6, -8], [137, 17, 4], [148, 9, 2], [158, -10, 6], [168, 20, -6], [178, 5, 10], [188, 14, 9],
  [198, -6, -8], [208, 12, -10], [218, 4, -4], [228, 17, 4], [238, -13, -2], [248, 9, 2], [258, 20, -6], [268, -2, 9], [279, 14, 9], [290, 5, 10], [302, 12, -10],
];
const from = (i, s) => (i ? s - 14 : 40); // the first one is on the glass while the list is being read: there is light to wait for before anybody moves
STONES.forEach(([s, x, y], i) => triggers.push({ id: 'k' + i, if: { at: sec(from(i, s)) }, do: { rain: { id: 'n' + (i + 1), x: U(x), y: U(y), x0: U(40), y0: U(-34), ticks: sec(s - from(i, s)), shown: sec(s - from(i, s)), unit: 'stone', p: 1, dmg: 520 } } }, { id: 'c' + i, if: { at: sec(s) }, do: flag('stones', i + 1) }));
// Largo's bodies are moved, and walk back to where it last meant them to be: it has not got as far as the new place yet
const PLACE = { la: [12, -10], lb: [14, 9], lc: [9, 2] };
STONES.forEach(([s]) => triggers.push({ id: 'walk' + s, if: { at: sec(s + 3) }, do: Object.entries(PLACE).map(([tag, [x, y]]) => ({ order: { tag, type: 'move', ...P(x, y), then: 'ignore' } })) }));
T('drift', { at: sec(97) }, [say('ding', 'drift', { ...P(12, -10) })]);

triggers.push({ id: 'peace', do: [truce(0), truce(1), truce(2), { lend: [...A, ...F].map((tag) => ({ tag, to: 0 })) }, { reveal: { p: 0, x: 0, y: 0, r: U(70) } }] }); // for once all three look at the same map
talk('start', { at: sec(1) }, [[0, 'largo', 'me', { ...P(14, 0), look: true }], [0.6, 'feng', 'years'], [0.8, 'largo', 'scatter'], [0.6, 'ruta', 'sum'], [0.6, 'feng', 'two', { ...P(30, 16), look: true }]]);
T('salt', { at: sec(165) }, [say('luo', 'letter', { kind: 'letter', ms: 8000 })]);
T('sent', { at: sec(SENT) }, [{ ring: { id: 'truce', ticks: sec(THERE - SENT), x: 0, y: 0, max: U(44) } }, say('ding', 'sent')]);
talk('list', { at: sec(36) }, [[0, 'plumb', 'list'], [0.3, 'ding', 'read', { ...P(12, -10), look: true }], [0.3, 'plumb', 'help'], [0.3, '', 'tHelp', { vars: { point: 'squad:la' } }]]);
talk('tow', { at: sec(130) }, [[0, 'marit', 'tow']]);
// Largo has not recognised it
talk('whois', all({ flag: 'rest_free' }, { at: sec(200) }), [[0, 'largo', 'whois', { ...P(14, 0) }], [0.8, 'rest', 'asks'], [0.4, 'ding', 'what'], [0.6, 'rest', 'passing']]);
T('eleven', { at: sec(189) }, [say('ding', 'eleven')]);
talk('drink', all({ flag: 'rest_free' }, { at: sec(192.2) }, not(dead('marit'))), [[0, 'rest', 'drink', { ...P(-6, -8) }]]); // out loud: that is what Largo hears
T('done', { at: sec(303.5) }, [say('ding', 'done'), { goal: 'list' }]);
if (SEEN < 340) throw new Error('m7: the news comes too early');
talk('ours', { at: sec(SEEN - 12) }, [[0, 'ding', 'ours'], [2, { kill: 'lwinch' }, say('ding', 'seven', { ...P(30, 16), look: true })], [1, 'ding', 'asTold'], [1.4, 'feng', 'build'], [6, 'largo', 'obedient', { ...P(14, 0), look: true }], [1.2, 'plumb', 'cannot'],
  [1, truce(0, false), truce(1, false), truce(2, false), { lend: [...A, ...F].map((tag) => ({ tag, off: true })) }, { ring: [0, 1, 2].map((i) => ({ id: 'war' + i, ticks: sec(5 + i), x: 0, y: 0 })) }, flag('war'), timer('war', 50, key('gAfter')), { ai: A.map((tag) => ({ tag, mode: 'hunt' })) }]]);
triggers.push({ id: 'warWave', if: done('ours.'), delay: sec(10), do: { spawn: [at(2, 'mote', 34, 6, { tag: 'wa', ai: { mode: 'core', p: 0 } }), at(2, 'bulk', 34, 9, { tag: 'wb', ai: { mode: 'core', p: 0 } }), at(1, 'shard', -2, 14, { tag: 'wc' })] } });
talk('twelve', all({ flag: 'ship' }, { at: sec((2433 - 2165) / 0.6) }), [[0, 'luo', 'left12', { kind: 'letter', ms: 8000 }], [1, 'ding', 'twelve']]);
T('over', all({ flag: 'war' }, { timer: 'war' }), [{ goal: 'after' }, { timerOff: 'war' }]);
triggers.push({ id: 'win', if: any(all(done('over'), not({ flag: 'ship' })), all(done('over'), done('twelve.'))), delay: sec(2), do: { win: 0, why: 'list' } }, mend(1));
// who was hit by a stone that stood on the list
[...M, ...A, ...F].forEach((tag) => triggers.push({ id: 'd_' + tag, if: all(dead(tag), not({ flag: 'war' })), do: (q) => flag('hit', (q.flags.hit || 0) + 1) }));

export default {
  id: 'm7', teach: true, hud: ['then', 'numbers', 'list'], hide: ['sum', 'winch', 'buy', 'res'],
  map: { id: 'm7', seats: 3, cores: [P(-24, 0), P(26, -30), P(40, 18)], stars: [[-14, 12], [2, -18], [22, 14], [8, 18]].map(([x, y]) => ({ kind: 'white', ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }, { faction: 'slow', controller: 'bot', team: 2, passive: true }],
  options: { door: false, winch: false, buy: false, leave: false, thin: false, cut: false },
  start: {
    still: true, day: 21650, fall: true, deny: ['winch', 'fling', 'ignite', 'leave', 'buy', 'ceasefire'], flags: { stones: 0, hit: 0 }, flag: 'flag',
    squads: [
      at(0, 'flagship', -17, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', -6, -8, { tag: 'marit' }), at(0, 'frigate', -10, 6, { tag: 'first' }), at(0, 'lancer', -13, -2, { tag: 'second' }), at(0, 'frigate', -2, 9, { tag: 'third' }),
      at(0, 'lancer', 30, 32, { tag: 'seven', then: 'fight', keep: true }),
      at(2, 'mote', 12, -10, { tag: 'la' }), at(2, 'spine', 14, 9, { tag: 'lb' }), at(2, 'bulk', 9, 2, { tag: 'lc' }), at(2, 'root', 30, 16, { tag: 'lwinch', keep: true }),
      at(1, 'shard', 17, 4, { tag: 'fa' }), at(1, 'needle', 20, -6, { tag: 'fb' }),
    ],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', second: 'second', third: 'second', seven: 'seven', la: 'largo', lb: 'largo', lc: 'largo', lwinch: 'largo', fa: 'plumb', fb: 'plumb', wa: 'largo', wb: 'largo', wc: 'plumb' },
  ships: { marit: { tags: ['marit'], there: ['tow'], saved: ['marit', 'story.saved.leave'] } },
  goals: [{ id: 'list', key: key('gList'), count: { flag: 'stones', of: 22 } }, { id: 'after', key: key('gAfter'), from: 'war' }],
  triggers, lose: any(dead('flag'), { out: 0 }, (q) => (q.flags.hit || 0) >= 3),
  open: [{ kind: 'report', day: 2165, oneWay: 239 }, story('open1', { scene: 'dark' }), { kind: 'ledger', page: 'm7' }],
  close: [story('close1', { scene: 'ledger' })],
};
