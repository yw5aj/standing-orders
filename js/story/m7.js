// m7 Cease-fire. Nobody may shoot. Twenty-two stones are still in the air, and all three armies have to be moved out from under them.
// The cease-fire goes out as a ring and follows the order the player gave in m6. Nobody mentions it until it is over.
import { book, P, U, len, at, sec, flag, done, all, any, not, near, dead, mend, truce, timer } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m7');
const A = ['la', 'lb', 'lc'], F = ['fa', 'fb'], M = ['marit', 'first', 'second', 'third'], WAR = ['wa', 'wb', 'wc', 'wd'];
// Told in days, 0.6 a second. The cease-fire leaves on day 2165, before the player can give any order, and is there on 2265; nothing he sends can overtake it.
// Out there it is always 97 days earlier than here: what the glass shows of the Seventh Boats at second s happened on day(s) - 97. So an order to them is obeyed on the glass 328 s after it left (`far`).
const day = (s) => 2165 + s * 0.6, ROAD = 100 / 0.6, FAR = (100 + 97) / 0.6, SEEN = (2360 - 2165) / 0.6, POST = [30, 30], THEIRS = 2; // THEIRS: the star the Seventh Boats hold, and Largo's winch is to pull from
const there = (q) => Math.round(day(q.tick / 20) - 97), PICKS = ['fight', 'hold', 'surround', 'back'], picked = (F) => PICKS.find((k) => F['eng_' + k]) || 'fight', hung = (q) => picked(q.flags);
const STONES = [ // [second, x, y]: on places where somebody stands, or will have been moved to
  [80, 12, -10], [92, -10, 6], [104, 14, 9], [115, 12, -10], [126, -6, -8], [137, 17, 4], [148, 9, 2], [158, -10, 6], [168, 20, -6], [178, 5, 10], [188, 14, 9],
  [198, -6, -8], [208, 12, -10], [218, 4, -4], [228, 17, 4], [238, -13, -2], [248, 9, 2], [258, 20, -6], [268, -2, 9], [279, 14, 9], [290, 5, 10], [302, 12, -10],
];
const from = (i, s) => (i ? s - 14 : 40); // the first one is on the glass while the list is being read: there is light to wait for before anybody moves
STONES.forEach(([s, x, y], i) => triggers.push({ id: 'k' + i, if: { at: sec(from(i, s)) }, do: { rain: { id: 'n' + (i + 1), x: U(x), y: U(y), x0: U(40), y0: U(-34), ticks: sec(s - from(i, s)), shown: sec(s - from(i, s)), unit: 'stone', p: 1, dmg: 520 } } }, { id: 'c' + i, if: { at: sec(s) }, do: flag('stones', i + 1) }));
// Largo's bodies are moved, and walk back to where it last meant them to be: it has not got as far as the new place yet
const PLACE = { la: [12, -10], lb: [14, 9], lc: [9, 2] };
// but not over an order that has just come in from the player
A.forEach((tag) => triggers.push({ id: 'here_' + tag, if: { event: { type: 'orderHere', tag } }, repeat: 1, do: (q) => flag('here_' + tag, q.tick) }));
STONES.forEach(([s]) => triggers.push({ id: 'walk' + s, if: { at: sec(s + 3) }, do: (q) => Object.entries(PLACE).filter(([tag]) => !(q.tick - (q.flags['here_' + tag] || -1e9) < sec(12))).map(([tag, [x, y]]) => ({ order: { tag, type: 'move', ...P(x, y), then: 'ignore' } })) }));
T('drift', { at: sec(97) }, [say('ding', 'drift', { ...P(12, -10) })]);

triggers.push({ id: 'peace', do: [truce(0), truce(1), truce(2), { lend: [...A, ...F].map((tag) => ({ tag, to: 0 })) }, { reveal: { p: 0, x: 0, y: 0, r: U(70) } }] }); // for once all three look at the same map
talk('start', { at: sec(1) }, [[0, { ring: { id: 'truce', ticks: sec(ROAD), x: 0, y: 0, max: U(len(...POST)) } }, say('ding', 'sent')], [1, 'largo', 'me', { ...P(14, 0), look: true }], [0.6, 'feng', 'years'], [0.8, 'largo', 'scatter'], [0.6, 'ruta', 'sum'], [0.6, 'feng', 'two', { ...P(...POST), look: true }]]);
T('salt', { at: sec(165) }, [say('luo', 'letter', { kind: 'letter', ms: 8000 })]);
// it is there; and the light of it sets out for us
// told to hold the star, they hold it: nobody fires, and nobody hangs a line there
triggers.push({ id: 'holds', if: { at: 2 }, do: (q) => (hung(q) === 'hold' ? [{ wild: { tag: 'seven', on: false } }] : []) });
T('there', { ring: 'truce' }, [{ ring: { id: 'answer', ticks: sec(FAR - ROAD), ...P(...POST), max: U(len(...POST)) } }]);
T('change', { event: { type: 'orderSent', tag: 'seven' } }, [say('ding', 'change')]);
// a change is another standing order or another place; the same order once more is said to be that
triggers.push({ id: 'sent7', if: { event: { type: 'orderSent', tag: 'seven' } }, repeat: 1, do: (q) => {
  const e = q.events.filter((o) => o.type === 'orderSent' && o.eta >= sec(FAR) - 20).pop(); if (!e) return [];
  const other = e.kind !== 'move' || (e.then && e.then !== hung(q)) || len(e.tx - U(POST[0]), e.ty - U(POST[1])) > U(5), k = other ? 'newDay' : 'sameDay';
  return q.flags[k] ? [] : flag(k, Math.round(day(q.tick / 20) + 100));
} });
talk('list', { at: sec(36) }, [[0, 'plumb', 'list'], [0.3, 'ding', 'read', { ...P(12, -10), look: true }], [0.3, 'plumb', 'help'], [0.3, '', 'tHelp', { vars: { point: 'squad:la' } }]]);
talk('tow', { at: sec(130) }, [[0, 'marit', 'tow']]);
talk('hum', all({ at: sec(248) }, not(dead('marit'))), [[0, 'marit', 'hum'], [9, 'largo', 'again', { ...P(14, 0) }]]);
// Largo has not recognised it
talk('whois', all({ flag: 'rest_free' }, { at: sec(200) }), [[0, 'largo', 'whois', { ...P(14, 0) }], [0.8, 'rest', 'asks'], [0.4, 'ding', 'what'], [0.6, 'rest', 'passing']]);
T('eleven', { at: sec(189) }, [say('ding', 'eleven')]);
talk('drink', all({ flag: 'rest_free' }, { at: sec(192.2) }, not(dead('marit'))), [[0, 'rest', 'drink', { ...P(-6, -8) }]]); // out loud: that is what Largo hears
T('done', { at: sec(303.5) }, [say('ding', 'done'), { goal: 'list' }]);
// Largo's winch goes to its place, by the star the Seventh Boats hold. They do what the player hung on them in m6, in the sim; the lines only read it off.
T('come', { at: sec(SEEN - 10.5) }, [{ order: { tag: 'lwinch', type: 'move', ...P(33, 25), then: 'ignore' } }]);
T('ours', { at: sec(SEEN - 13) }, [say('ding', 'ours')]);
T('shot', { event: { type: 'shot', tag: 'seven' } }, [(q) => (q.flags.shotDay ? [] : flag('shotDay', there(q)))]);
T('wreck', { since: ['shot', sec(2.5)] }, [{ kill: 'lwinch' }]); // a winch that has been shot at pulls nothing any more
T('fled', all({ event: { type: 'standing', tag: 'seven' } }, () => true, (q) => hung(q) === 'back'), [(q) => (q.flags.shotDay ? [] : flag('shotDay', there(q)))]);
// nobody by the star: the rope comes off, as every rope in this game does
T('slip', all(near('lwinch', 32, 27, 3), any(done('fled'), dead('seven'))), [flag('slipped'), { kill: 'lwinch' }], { delay: sec(1.5) });
T('barred', all(near('lwinch', 32, 27, 4), { alive: 'seven' }, (q) => hung(q) === 'hold'), [(q) => flag('shotDay', there(q)), flag('barredOff'), { kill: 'lwinch' }], { delay: sec(3) });
T('truceSeen', { at: sec(FAR) }, [{ wild: { tag: 'seven', on: false } }]);
talk('news', dead('lwinch'), [[5.5, (q) => say('ding', q.flags.shotDay ? { fight: 'seven', hold: 'sevenHold', surround: 'sevenRound', back: 'sevenBack' }[hung(q)] : 'sevenNone', { vars: { d: q.flags.shotDay }, ...P(...POST), look: true })],
  [6, (q) => (q.flags.newDay ? say('ding', 'tooLate', { vars: { d: q.flags.newDay } }) : q.flags.sameDay ? say('ding', 'twice', { vars: { d: q.flags.sameDay } }) : [])], [3.4, (q) => (q.flags.shotDay ? say('ding', 'asTold') : [])], [4, (q) => say('feng', q.flags.slipped ? 'buildBack' : q.flags.barredOff ? 'buildHold' : 'build')], [11, 'largo', 'obedient', { ...P(14, 0), look: true }], [1.2, 'plumb', 'cannot'],
  [1, truce(0, false), truce(1, false), truce(2, false), { lend: [...A, ...F].map((tag) => ({ tag, off: true })) }, { ring: [0, 1, 2].map((i) => ({ id: 'war' + i, ticks: sec(5 + i), x: 0, y: 0 })) }, flag('war'), (q) => timer('war', q.flags.ship ? 90 : 50, key('gAfter')), { ai: A.map((tag) => ({ tag, mode: 'hunt' })) }]]);
triggers.push({ id: 'warWave', if: done('news.'), delay: sec(10), do: { spawn: [at(2, 'mote', 34, 6, { tag: 'wa', ai: { mode: 'core', p: 0 } }), at(2, 'bulk', 34, 9, { tag: 'wb', ai: { mode: 'core', p: 0 } }), at(1, 'shard', -2, 14, { tag: 'wc' })] } });
triggers.push({ id: 'warMore', if: all({ flag: 'ship' }, { since: ['warWave', sec(38)] }), do: { spawn: [at(2, 'spine', 34, 4, { ai: { mode: 'core', p: 0 } }), at(2, 'mote', 33, 8, { ai: { mode: 'core', p: 0 } }), at(1, 'needle', 2, 16, {})] } });
talk('twelve', all({ flag: 'ship' }, { at: sec((2433 - 2165) / 0.6) }), [[0, 'luo', 'left12', { kind: 'letter', ms: 8000 }], [1, 'ding', 'twelve']]);
T('over', all({ flag: 'war' }, { timer: 'war' }), [{ goal: 'after' }, { timerOff: 'war' }]);
triggers.push({ id: 'win', if: any(all(done('over'), not({ flag: 'ship' })), all(done('over'), done('twelve.'))), delay: sec(2), do: { win: 0, why: 'list' } }, mend(1));
// who was hit by a stone that stood on the list: said each time, for the third is the end of it
const SIDE = (tag) => (M.includes(tag) ? 'hitOwn' : A.includes(tag) ? 'hitLargo' : 'hitPlumb');
[...M, ...A, ...F].forEach((tag) => triggers.push({ id: 'd_' + tag, if: all(dead(tag), not({ flag: 'war' })), do: (q) => { const n = (q.flags.hit || 0) + 1; return [flag('hit', n), flag(SIDE(tag)), ...(n < 3 ? [say('ding', 'hit' + n, { vars: { who: `story.label.${exported.names[tag]}` } })] : [])]; } }));
triggers.push({ id: 'graze', if: (q) => q.events.some((e) => e.type === 'land' && /^n\d/.test(e.name || '') && e.dmg > 0), do: flag('graze') });

const exported = {
  id: 'm7', teach: true, noTips: true, hud: ['then', 'numbers', 'list'], hide: ['sum', 'winch', 'buy', 'res'],
  map: { id: 'm7', seats: 3, cores: [P(-24, 0), P(26, -30), P(40, 18)], stars: [[-14, 12], [2, -18], [32, 27], [8, 18]].map(([x, y]) => ({ kind: 'white', ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }, { faction: 'slow', controller: 'bot', team: 2, passive: true }],
  options: { door: false, winch: false, buy: false, leave: false, thin: false, cut: false },
  start: {
    still: true, day: 21650, fall: true, deny: ['winch', 'fling', 'ignite', 'leave', 'buy', 'ceasefire'], flags: { stones: 0, hit: 0 }, flag: 'flag',
    squads: [
      at(0, 'flagship', -17, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', -6, -8, { tag: 'marit' }), at(0, 'frigate', -10, 6, { tag: 'first' }), at(0, 'lancer', -13, -2, { tag: 'second' }), at(0, 'frigate', -2, 9, { tag: 'third' }),
      at(0, 'lancer', ...POST, { tag: 'seven', then: picked, far: sec(FAR), wild: true }),
      at(2, 'mote', 12, -10, { tag: 'la' }), at(2, 'spine', 14, 9, { tag: 'lb' }), at(2, 'bulk', 9, 2, { tag: 'lc' }), at(2, 'root', 44, 10, { tag: 'lwinch', hpPct: 40, then: 'ignore', wild: true }),
      at(1, 'shard', 17, 4, { tag: 'fa' }), at(1, 'needle', 20, -6, { tag: 'fb' }),
    ],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', second: 'second', third: 'second', seven: 'seven', la: 'largo', lb: 'largo', lc: 'largo', lwinch: 'largo', fa: 'plumb', fb: 'plumb', wa: 'largo', wb: 'largo', wc: 'plumb' },
  ships: { marit: { tags: ['marit'], there: ['tow', 'hum'], saved: ['marit', 'story.saved.leave'] } },
  wonKey: [{ if: ['hitOwn', 'hitLargo'], key: key('wonSome') }, { if: ['hitOwn', 'hitPlumb'], key: key('wonSome') }, { if: ['hitLargo', 'hitPlumb'], key: key('wonSome') }, { if: 'hitOwn', key: key('wonOwn') }, { if: 'hitLargo', key: key('wonLargo') }, { if: 'hitPlumb', key: key('wonPlumb') }, { if: 'graze', key: key('wonGraze') }],
  goals: [{ id: 'list', key: key('gList'), count: { flag: 'stones', of: 22 } }, { id: 'after', key: key('gAfter'), from: 'war' }],
  triggers, lose: any(dead('flag'), { out: 0 }, (q) => (q.flags.hit || 0) >= 3),
  open: [{ kind: 'report', day: 2165, oneWay: 239 }, story('open1', { scene: 'dark' }), { kind: 'ledger', page: 'm7' }],
  close: [story('close1', { scene: 'ledger' })],
};
export default exported;
