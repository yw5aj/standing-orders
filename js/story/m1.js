// m1 Let Go. Our own tugs still work on orders two hundred years old. The order to stop is on its way, at the speed of light.
// Teaches: drag, light, a squad by a star keeps it, guns, the standing order for those who are too far.
import { book, P, U, at, sec, star, flag, done, not, all, any, near, dead, go, hunt, truce, ring, timer } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m1');
const HOME = [-14, 0], RING = 260, FAR = 14 + 48; // the ring needs RING seconds from home to the far rim
const STARS = [[17, -6], [13, 8], [24, 3], [26, -14], [28, 11], [5, -13]].map((q) => ['neutron', ...q]);
const TUGS = [ // [tag, where it waits, which stars it goes for, in this order]
  ['tug1', 38, -8, [0, 5, 2, 3, 1, 4]],
  ['tug2', 38, 9, [1, 2, 4, 0, 5, 3]],
  ['tug3', 41, 0, [3, 4, 2, 0, 1, 5]],
];

// ---- the old tugs. A star with one of ours beside it is left alone; a tug that is met gives way and tries elsewhere.
STARS.forEach(([, x, y], i) => {
  const ours = { area: { p: 0, ...P(x, y), r: U(4) } };
  triggers.push({ id: 'g' + i, if: ours, repeat: 10, do: flag('g' + i) }, { id: 'u' + i, if: not(ours), repeat: 10, do: flag('g' + i, 0) });
  triggers.push({ id: 'got' + i, if: { star: { i, state: 'core', by: 1 } }, do: [flag('got' + i), (q) => flag('lost', (q.flags.lost || 0) + 1)] });
});
const T0 = sec(9); // the ring leaves about then
TUGS.forEach(([tag, wx, wy, route], k) => {
  // sunk or not, the order gets there
  T('stop_' + tag, any({ ringPast: ['stop', tag] }, all({ ring: 'stop' }, dead(tag))), [{ order: { tag, type: 'retreat' } }, flag('off_' + tag)]);
  triggers.push({ id: 'work_' + tag, if: all({ at: sec([12, 70, 120][k]) }, not({ flag: 'off_' + tag })), repeat: 20, do: (q) => {
    const F = q.flags, now = F['on_' + tag] || 0, out = []; // on_: 1 + the star it is at
    if (now && (F['got' + (now - 1)] || F['g' + (now - 1)])) {
      out.push(flag('on_' + tag, 0), flag('rest_' + tag, q.tick + sec(12)));
      if (F['g' + (now - 1)]) out.push(flag('gave'), go(tag, wx, wy, 'ignore'));
      return out;
    }
    if (now) return q.tick % 100 < 20 ? [{ order: { tag, type: 'winch', star: star(now - 1) } }] : out;
    if (q.tick < (F['rest_' + tag] || 0)) return out;
    const taken = TUGS.map(([t]) => F['on_' + t] || 0), busy = taken.filter(Boolean).length, i = busy >= 2 ? -1 : route.find((n) => !F['got' + n] && !F['g' + n] && !taken.includes(n + 1));
    return i === undefined || i < 0 ? out : [flag('on_' + tag, i + 1), { order: { tag, type: 'winch', star: star(i) } }];
  } });
});

// ---- what is said
talk('start', { at: sec(1) }, [[0, 'ding', 'level'], [0.4, 'feng', 'ours'], [0.3, ring('stop', RING, ...HOME, FAR), timer('stop', RING, key('timer')), say('feng', 'stop')], [0.3, '', 'tDrag', { vars: { point: 'squad:marit', to: 'star:' + star(0) }, ...P(17, -6), look: true }]]);
nag('nagDrag', all(done('start.'), not(done('sent')), not(near('marit', 17, -6, 4))), 12, '', 'tDrag', { vars: { point: 'squad:marit', to: 'star:' + star(0) }, ...P(17, -6) });
T('sent', { event: { type: 'orderHere', tag: 'marit' } }, []);
talk('yes', done('sent'), [[0.2, 'marit', 'yes'], [0.6, 'marit', 'late']]);
talk('gave', all({ flag: 'gave' }, done('yes.')), [[0.2, 'marit', 'horn'], [0.4, 'feng', 'yield'], [0.4, '', 'tStay']]);
talk('sink', all(done('start.'), { at: sec(38) }), [[0, 'ruta', 'sink'], [0.5, 'feng', 'lighter']]);
// the escorts have guns
const E1 = ['esc1', 'esc2'];
talk('guards', { at: sec(62) }, [[0, { spawn: [at(2, 'picket', 44, 1, { tag: 'esc1', n: 3 }), at(2, 'frigate', 44, 6, { tag: 'esc2', n: 1 })] }, { ai: E1.map((tag) => ({ tag, mode: 'path', path: [P(24, 3), P(13, 6), P(-10, 0)] })) }, say('ruta', 'guards', { ...P(40, 0), look: true })]]);
// the far squad: Seventh Boats at the neutron star, four seconds away
talk('then', { at: sec(92) }, [[0, 'ding', 'tThen', { kind: 'caption', vars: { point: 'squad:seven', then: true }, ...P(26, -14), look: true }]]);
T('told', all(done('then'), any(...['fight', 'hold', 'surround'].map((t) => ({ standing: ['seven', t] })))), [say('ding', 'set')]);
nag('nagThen', all(done('then.'), not(done('told')), not({ at: sec(125) })), 9, '', 'tWheel', { vars: { point: 'squad:seven', then: true }, ...P(26, -14) });
T('raid', { at: sec(122) }, [{ spawn: [at(2, 'picket', 43, -20, { tag: 'esc3', n: 5 })] }, { ai: { tag: 'esc3', mode: 'path', path: [P(27, -14)], loop: true } }]);
T('fired', all(done('told'), { event: { type: 'standing', tag: 'seven' } }), [say('ruta', 'fired')]);
talk('mine', all({ at: sec(150) }, done('guards.')), [[0, 'feng', 'mine'], [0.6, 'ding', 'ask']]);
T('last', { at: sec(185) }, [{ spawn: [at(2, 'picket', 44, 12, { tag: 'esc4', n: 4 }), at(2, 'lancer', 45, 9, { tag: 'esc5', n: 2 })] }, hunt('esc4', 'esc5')]);
T('mark', { at: T0 + sec(RING * 0.62) }, [say('ding', 'mark')]);
T('lost1', { flag: 'lost', is: 1 }, [say('ruta', 'lost1')], { delay: sec(3) });
T('lost2', { flag: 'lost', is: 2 }, [say('ruta', 'lost2')], { delay: sec(3) });
T('lost3', { flag: 'lost', is: 3 }, [say('ruta', 'lost3')], { delay: sec(3) });
triggers.push({ id: 'mend', repeat: 40, if: { at: 40 }, do: { heal: { p: 0, pct: 2 } } }); // ships are patched up under way

// ---- it arrives
const off = all(...TUGS.map(([t]) => ({ flag: 'off_' + t })));
T('off', off, [{ timerOff: 'stop' }, { goal: 'stop' }, { goal: 'keep' }, truce(2), { ai: ['esc1', 'esc2', 'esc3', 'esc4', 'esc5'].map((tag) => ({ tag, mode: 'guard' })) }]);
talk('end', done('off'), [
  [1, 'feng', 'quiet'], [0.8, 'marit', 'owed'], [2.5, 'ding', 'still', { ms: 5200 }], [0.5, flag('rimFalls')], [3, 'ding', 'three'], [0.8, 'ruta', 'which'], [0.8, 'ding', 'same'], [1.6, 'ruta', 'low'], [3, { win: 0, why: 'stopped' }],
]);

export default {
  id: 'm1', teach: true, hud: ['then'], hide: ['res', 'sum', 'buy', 'winch'],
  map: { id: 'm1', seats: 3, cores: [P(...HOME), P(46, -1), P(46, 6)], stars: STARS.map(([kind, x, y]) => ({ kind, ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'man', controller: 'bot', team: 1, passive: true }, { faction: 'man', controller: 'bot', team: 1, passive: true }],
  options: { door: false, buy: false, leave: false, thin: false },
  start: {
    still: true, day: 0, fall: true, deny: ['winch', 'fling', 'ignite', 'leave', 'buy', 'ceasefire'], flags: { lost: 0 }, flag: 'flag',
    players: [{ money: 0, cap: 100 }, { money: 9999 }, { money: 0 }],
    squads: [
      at(0, 'flagship', -11, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', 11, -18, { tag: 'marit' }), at(0, 'frigate', -5, 5, { tag: 'first' }), at(0, 'lancer', -6, -4, { tag: 'second' }),
      at(0, 'picket', 24, -15, { tag: 'seven', then: 'back' }),
      ...TUGS.map(([tag, x, y]) => at(1, 'tug', x, y, { tag })),
    ],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', second: 'second', seven: 'seven', tug1: 'tug', tug2: 'tug', tug3: 'tug', esc1: 'guard', esc2: 'guard', esc3: 'guard', esc4: 'guard', esc5: 'guard' },
  ships: { marit: { tags: ['marit'], there: ['yes', 'late', 'horn'], saved: ['ding', 'story.saved.hot'] } },
  goals: [{ id: 'stop', key: key('gStop') }, { id: 'keep', key: key('gKeep') }],
  // the cease-fire with the tugs is there from the first tick; the escorts never heard of it
  triggers: [{ id: 'peace', do: [truce(0), truce(1)] }, ...triggers],
  lose: any({ flag: 'lost', is: 4 }, dead('flag')),
  open: [{ kind: 'report', day: 0, oneWay: 366 }, story('open1', { scene: 'lamp' }), story('open2', { scene: 'fall' }), story('open3', { scene: 'outpost' }), story('letter', { kind: 'letter', by: key('letterBy'), day: -365 })],
  close: [story('close1', { scene: 'fall' }), story('close2', { scene: 'dark' })],
};
