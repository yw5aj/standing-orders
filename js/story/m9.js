// m9 All Nominal. One clock, 601 seconds, day 2886 to the end. The door closes at 3221.605. Nothing in here may show it, and nothing does:
// the timed order leaves at 22:31 because of the hook at the rim (say 'nine'), and that is all anybody says about it.
import { book, P, U, at, sec, flag, done, all, any, not, dead, mend, choose } from './kit.js';
const { triggers, say, T, talk, story, key } = book('m9');
const DAY0 = 28865, tickOf = (day) => Math.round((day * 10 - DAY0) / 0.3); // 0.03 days a tick
export const SEND = tickOf(3221.605), RIM = tickOf(3239.626), BACK = tickOf(3246.336), END = tickOf(3247.299);
const T_ = (day, id, acts) => triggers.push({ id, if: { at: tickOf(day) }, do: acts });
const letter = (day, id, k, k12) => { triggers.push({ id, if: all({ at: tickOf(day) }, not({ flag: 'ship' })), do: say('luo', k, { kind: 'letter', ms: 8000 }) }, { id: id + '12', if: all({ at: tickOf(day) }, { flag: 'ship' }), do: say('luo', k12, { kind: 'letter', ms: 8000 }) }); };

T_(2887, 'level', say('ding', 'level'));
letter(2922, 'let1', 'letter', 'letter12'); T_(2928, 'calm', say('ding', 'calm'));
T_(2981, 'soon', say('largo', 'soon')); T_(3031, 'plumb', say('feng', 'plumb')); T_(3079, 'full', say('marit', 'full')); T_(3127, 'ammo', say('ruta', 'ammo'));
T_(3151, 'stones', [say('plumb', 'stones'), { rain: [[-6, -5, 'stone'], [6, -4, 'shard'], [0, 7, 'needle']].map(([x, y, unit]) => ({ x: U(x), y: U(y), x0: U(30), y0: U(-20), ticks: sec(20), shown: sec(20), unit, p: 1, dmg: 260, leave: true })) }]);
T_(3174, 'hooked', say('feng', 'hooked')); T_(3178.5, 'heft', say('feng', 'heft')); T_(3184, 'nine', say('feng', 'nine'));
T_(3189, 'slot', [flag('slot'), choose('order', key('slot'), [{ id: 'o_fling', key: key('oFling') }, { id: 'o_leave', key: key('oLeave') }, { id: 'o_letgo', key: key('oLetGo') }])]);
T_(3195, 'checked', say('ruta', 'checked'));
T_(3208, 'jar', say('ding', 'jar'));
triggers.push({ id: 'report', if: { at: tickOf(3221) }, do: say('ding', 'report') });
// the order. Given in time it leaves by itself at 22:31; later it leaves when it is given, arrives, is carried out, and the answer is too late
const given = any({ flag: 'o_fling' }, { flag: 'o_leave' }, { flag: 'o_letgo' });
T('send', all({ at: SEND }, given), [{ ring: { id: 'order', ticks: RIM - SEND, x: 0, y: 0 } }, flag('sent')]);
triggers.push({ id: 'onTime', if: { at: SEND }, do: [(q) => (q.flags.o_fling || q.flags.o_leave || q.flags.o_letgo ? flag('prompt') : {})] });
[['o_fling', 'feng', 'gone'], ['o_leave', 'marit', 'days'], ['o_letgo', 'feng', 'loose']].forEach(([f, who, k]) => triggers.push({ id: 'back_' + f, if: all({ at: BACK }, { flag: f }, { flag: 'prompt' }), do: [say(who, k), ...(f === 'o_fling' ? [flag('departing', 2), flag('bigWin')] : f === 'o_letgo' ? [flag('departing', 1)] : [])] }));
triggers.push({ id: 'going', if: all({ flag: 'rest_free' }, { at: SEND + sec(14) }), do: [say('rest', 'going'), flag('restGone')] });
triggers.push({ id: 'twenty', if: { at: tickOf(3225.4) }, do: say('ruta', 'twenty') }, { id: 'landed', if: { at: SEND + sec(24) }, do: [{ rain: { id: 'first', x: 0, y: 0, x0: U(20), y0: U(-20), ticks: sec(1), shown: sec(1), unit: 'needle', p: 1, r: U(0.4), dmg: 1 } }, say('plumb', 'landed')] });
letter(3240.6, 'let2', 'bright', 'bright12');
triggers.push({ id: 'cut', if: { at: END }, do: { win: 0, why: 'cut' } });

// the battle. It comes from everywhere, and grows, and does not change at any one moment
const U1 = ['shard', 'needle', 'stone'], U2 = ['mote', 'bulk', 'spine', 'mote'], DIR = [[30, -8], [24, 20], [-6, 31], [-28, 12], [-26, -16], [4, -30]];
triggers.push({ id: 'war', if: { at: sec(12) }, repeat: sec(19), times: 31, do: (q) => {
  const k = q.tick / 380 | 0, n = 1 + (k > 6) + (k > 15), shrink = Math.max(0.36, 1 - q.tick / 12027 * 0.62), out = [];
  if (q.squads(1) + q.squads(2) > 9) return [];
  for (let i = 0; i < n; i++) { const [x, y] = DIR[(k * 5 + i * 2) % 6], slow = (k + i) % 3 > 0, c = slow ? 0.9 : 0.5; out.push(at(slow ? 2 : 1, slow ? U2[(k + i) % 4] : U1[(k + i) % 3], x * c * shrink, y * c * shrink, { ai: { mode: slow ? 'core' : 'hunt', p: 0 } })); }
  return { spawn: out };
} });
triggers.push({ id: 'pay', if: { at: sec(1) }, repeat: sec(1), do: { money: [0, 6] } }, mend(3));

export default {
  id: 'm9', teach: true, hud: ['then', 'numbers', 'buy', 'res'], hide: ['sum'],
  map: { id: 'm9', seats: 3, cores: [P(0, 0), P(45, -8), P(-45, 8)], stars: [['iron', -7, 6], ['iron', 7, -6], ['white', 10, 9], ['white', -11, -8], ['neutron', 18, -3], ['neutron', -17, 4], ['white', 3, 17], ['white', -4, -19]].map(([kind, x, y]) => ({ kind, ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }, { faction: 'slow', controller: 'bot', team: 1, passive: true }],
  options: { door: false, leave: false, thin: false, cut: false },
  start: {
    day: DAY0, fall: true, clock: 0, deny: ['leave', 'ceasefire', 'ignite'], flag: 'flag', players: [{ money: 300, cap: 500 }, { money: 0 }, { money: 0 }],
    squads: [at(0, 'flagship', 0, 3, { tag: 'flag', then: 'hold' }), at(0, 'frigate', 5, 0, { tag: 'first' }), at(0, 'lancer', -4, 3, { tag: 'second' }), at(0, 'lancer', 2, -5, { tag: 'third' }), at(0, 'picket', -5, -3, { tag: 'fourth' })],
  },
  names: { flag: 'flagship', first: 'first', second: 'second', third: 'second', fourth: 'first' },
  goals: [{ id: 'fight', key: key('gFight') }],
  triggers, lose: any({ out: 0 }), noRecord: true,
  open: [{ kind: 'report', day: 2886, oneWay: 122 }, { kind: 'ledger', page: 'm9' }],
  close: [], ending: 'outside',
};
