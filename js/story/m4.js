// m4 The Cut. Kill what holds the threads, keep the halves apart, and one of them starts to talk. Then the other wants it back.
import { book, P, U, at, sec, flag, done, all, any, not, dead, anyNear, mend, truce, choose, timer, spot } from './kit.js';
const { triggers, say, T, talk, nag, story, key } = book('m4');
const N = ['n1', 'n2', 'n3'], S = ['s1', 's2', 's3'], MID = ['r1', 'r2', 'm1'], ARMS = ['arm1', 'arm2'], CORNER = [17, 25];
const sl = (tag, unit, x, y, o = {}) => at(1, unit, x, y, { tag, ai: { mode: 'guard' }, ...o });
const go = (tags, x, y) => ({ ai: tags.map((tag, i) => ({ tag, mode: 'path', path: [P(x + (i % 2) * 2, y + (i >> 1) * 2)] })) });

talk('start', { at: sec(1) }, [[0, 'ruta', 'dough'], [0.3, 'marit', 'in'], [0.3, { reveal: { p: 0, ...P(13, 0), r: U(7), ticks: sec(300) } }, say('', 'tCut', { vars: { point: 'squad:marit', to: spot(13, -3) }, ...P(13, 0), look: true })]]);
T('cut2', all({ since: ['start~', sec(38)] }, not(dead('r1', 'r2'))), [say('', 'tCut2', { vars: { point: 'squad:marit', to: spot(13, -3) }, ...P(13, 0) })]); // the hint comes twice, not more
// it comes at you, one half after the other thought
T('north', { at: sec(24) }, [go(['n1'], -10, -6)]); T('south', { at: sec(40) }, [go(['s1'], -10, 7)]);
T('apart0', dead('r1', 'r2'), [say('ruta', 'waits'), timer('apart', 20, key('timer')), go(['n2'], 13, -5), go(['s2'], 13, 5)]);
T('apart', all(done('apart0'), { timer: 'apart' }), [{ timerOff: 'apart' }, { goal: 'cut' }, { goal: 'hold' }, truce(0), truce(1), truce(2), ...S.map((tag) => ({ give: [tag, 2] })), { spawn: [at(2, 'mote', 15, 21, { tag: 's4', ai: { mode: 'guard' } }), sl('n4', 'spine', 15, -20)] }, go([...S], ...CORNER), go(N, 14, -18), flag('quiet')]);
talk('rest', done('apart'), [
  [2, 'rest', 'dont', { ...P(15, 18), look: true }], [0.4, 'marit', 'fast'], [0.4, 'rest', 'was'], [0.8, 'ding', 'prove'], [0.2, 'rest', 'both'], [0.6, 'ding', 'first'], [0.1, 'rest', 'big1'],
]);
talk('largo', { since: ['rest~', sec(58)] }, [[0, 'largo', 'big2', { ...P(14, -18), look: true }], [0.6, 'rest', 'heard'], [1, 'rest', 'left'], [0.4, 'feng', 'rest'], [0.6, 'rest', 'take'],
  [2, 'largo', 'mine'], [0.8, 'rest', 'noPain', { ...P(...CORNER), look: true }], [0.5, choose('rest', key('ask'), [{ id: 'block', key: key('block') }, { id: 'let', key: key('let') }])]]);
// while they wait for the answer it does not hold its fire
T('skirmish', { since: ['rest~', sec(20)] }, [{ spawn: [at(1, 'mote', 36, -4, { tag: 'k1' }), at(1, 'bulk', 38, 2, { tag: 'k2' })] }, truce(1, false), ...[...N, 'n4'].map((tag) => ({ remove: tag })), { ai: ['k1', 'k2'].map((tag) => ({ tag, mode: 'core', p: 0 })) }]);
T('skirmish2', { since: ['rest~', sec(42)] }, [{ spawn: [at(1, 'spine', 30, -14, { tag: 'k3', n: 2 }), at(1, 'mote', 31, -11, { tag: 'k4' })] }, { ai: ['k3', 'k4'].map((tag) => ({ tag, mode: 'core', p: 0 })) }]);
T('choice', any({ flag: 'block' }, { flag: 'let' }), []);
T('reach', { flag: 'block' }, [{ spawn: [at(1, 'bulk', 34, -8, { tag: 'arm1' }), at(1, 'mote', 32, -10, { tag: 'arm2' }), at(1, 'spine', 36, -10, { tag: 'arm3' }), at(1, 'mote', 34, -14, { tag: 'arm4' })] }, truce(2), { ai: [...ARMS, 'arm3', 'arm4'].map((tag) => ({ tag, mode: 'path', path: [P(24, 6), P(CORNER[0] - 1, CORNER[1] - 2)] })) }, flag('blocking')]);
triggers.push({ id: 'touch', if: { any: [...ARMS, 'arm3', 'arm4'].map((tag) => ({ area: { tag, ...P(...CORNER), r: U(3.5) } })) }, delay: sec(5), do: flag('touched') });
T('kept', all(done('reach'), dead(...ARMS, 'arm3', 'arm4')), [(q) => flag([...S, 's4'].some((t) => q.alive(t)) ? 'rest_free' : 'joined'), { goal: 'block' }]);
talk('free', done('kept'), [[1.5, 'rest', 'thanks', { ...P(...CORNER), look: true }], [2, { win: 0, why: 'parted' }]]);
T('join', any({ flag: 'let' }, all({ flag: 'touched' }, not(done('kept')))), [...[...S, 's4'].map((tag) => ({ give: [tag, 1] })), truce(1), truce(0), go([...S, 's4'], 30, 0), flag('joined')], { delay: sec(3) });
talk('joined', done('join'), [[0.2, 'rest', 'half', { ...P(...CORNER), look: true }], [12, 'largo', 'recall'], [2, { win: 0, why: 'parted' }]]);
triggers.push(mend(3));

export default {
  id: 'm4', teach: true, hud: ['then', 'numbers', 'buy', 'res'], hide: ['sum', 'winch'], keepFlags: ['rest_free', 'joined'],
  map: { id: 'm4', seats: 3, cores: [P(-22, 0), P(44, -8), P(40, 30)], stars: [[4, -16], [5, 17], [24, 12], [26, -12]].map(([x, y]) => ({ kind: 'white', ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'slow', controller: 'bot', team: 1, passive: true }, { faction: 'slow', controller: 'bot', team: 2, passive: true }],
  options: { door: false, winch: false, leave: false, thin: false, cut: false },
  start: {
    still: true, day: 10824, fall: true, deny: ['winch', 'fling', 'ignite', 'leave', 'ceasefire'], flag: 'flag', players: [{ money: 220, cap: 500 }, { money: 0 }, { money: 0 }],
    squads: [
      at(0, 'flagship', -17, 0, { tag: 'flag', then: 'hold' }), at(0, 'picket', -12, -9, { tag: 'marit' }), at(0, 'frigate', -13, -4, { tag: 'first' }), at(0, 'frigate', -13, 4, { tag: 'second' }), at(0, 'lancer', -15, 8, { tag: 'third' }), at(0, 'lancer', -15, -8, { tag: 'fourth' }),
      sl('n1', 'mote', 12, -13), sl('n2', 'spine', 14, -15), sl('n3', 'bulk', 10, -16), sl('s1', 'mote', 12, 13), sl('s2', 'spine', 14, 15), sl('s3', 'bulk', 10, 16), sl('r1', 'root', 13, -3), sl('r2', 'root', 13, 4), sl('m1', 'mote', 11, 0),
    ],
  },
  names: { flag: 'flagship', marit: 'marit', first: 'first', second: 'second', third: 'second', fourth: 'first', ...Object.fromEntries([...N, 'n4', ...MID, ...ARMS, 'arm3', 'arm4', 'k1', 'k2', 'k3', 'k4'].map((t) => [t, 'largo'])), ...Object.fromEntries([...S, 's4'].map((t) => [t, 'rest'])) },
  ships: { marit: { tags: ['marit'], there: ['in'], saved: ['ding', 'story.saved.cup'] }, rest: { tags: [...S, 's4'] } },
  goals: [{ id: 'cut', key: key('gCut') }, { id: 'hold', key: key('gHold') }, { id: 'block', key: key('gBlock'), from: 'blocking' }],
  triggers, lose: any(dead('flag'), { out: 0 }, { at: sec(900) }),
  open: [{ kind: 'report', day: 1082, oneWay: 332 }, story('open1', { scene: 'dark' }), story('letter', { kind: 'letter', by: key('letterBy'), day: 720 }), { kind: 'ledger', page: 'm4' }],
  close: [story('closeFree', { if: 'rest_free', scene: 'ledger' }), story('closeJoined', { ifNot: 'rest_free', scene: 'ledger' })],
};
