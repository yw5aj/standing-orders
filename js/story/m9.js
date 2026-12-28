// m9 All Nominal. One clock, 602 seconds, day 2886 to the end. The door closes at 3221.605. Nothing in here may show it, and nothing does:
// the timed order leaves at 22:31 because of the hook at the rim (say 'nine'), and that is all anybody says about it.
import { book, P, U, len, at, sec, flag, done, all, any, not, dead, mend, choose, bridge } from './kit.js';
const { triggers, say, T, talk, story, key } = book('m9');
const DAY0 = 28865, tickOf = (day) => Math.round((day * 10 - DAY0) / 0.3); // 0.03 days a tick
export const SEND = tickOf(3221.605), RIM = tickOf(3239.626), END = tickOf(3247.95), BACK = END - sec(3), CURT = END - sec(1.6); // by the formula the answer is there on 3246.34 and the end comes on 3247.30: held back 0.65 days, still day 3247, so that the answer can be read for three seconds
const T_ = (day, id, acts) => triggers.push({ id, if: { at: tickOf(day) }, do: acts });
const letter = (day, id, k, k12) => { triggers.push({ id, if: all({ at: tickOf(day) }, not({ flag: 'ship' })), do: say('luo', k, { kind: 'letter', ms: 8000 }) }, { id: id + '12', if: all({ at: tickOf(day) }, { flag: 'ship' }), do: say('luo', k12, { kind: 'letter', ms: 8000 }) }); };

T_(2887, 'level', say('ding', 'level')); T_(2890, 'still', say('feng', 'still'));
letter(2922, 'let1', 'letter', 'letter12'); T_(2928, 'calm', say('ding', 'calm'));
T_(2981, 'soon', say('largo', 'soon')); T_(3031, 'plumb', say('feng', 'plumb')); T_(3079, 'full', say('marit', 'full')); T_(3127, 'ammo', say('ruta', 'ammo'));
T_(3151, 'stones', [say('plumb', 'stones'), { rain: [[-6, -5, 'stone'], [6, -4, 'shard'], [0, 7, 'needle']].map(([x, y, unit]) => ({ x: U(x), y: U(y), x0: U(30), y0: U(-20), ticks: sec(20), shown: sec(20), unit, p: 1, dmg: 260, leave: true })) }]);
T_(3174, 'hooked', say('feng', 'hooked')); T_(3178.5, 'heft', say('feng', 'heft')); T_(3184, 'nine', say('feng', 'nine'));
T_(3189, 'slot', [flag('slot'), say('ding', 'three'), choose('order', key('slot'), [{ id: 'o_fling', key: key('oFling'), how: key('hFling') }, { id: 'o_leave', key: key('oLeave'), how: key('hLeave') }, { id: 'o_letgo', key: key('oLetGo'), how: key('hLetGo') }])]);
T_(3196, 'way', say('ruta', 'way'));
T_(3208, 'jar', say('ding', 'jar'));
triggers.push({ id: 'report', if: { at: tickOf(3221) }, do: say('ding', 'report') });
// the order. Given in time it leaves by itself at 22:31; later it leaves when it is given, arrives, is carried out, and the answer is too late
const given = any({ flag: 'o_fling' }, { flag: 'o_leave' }, { flag: 'o_letgo' });
T('send', all({ at: SEND }, given), [{ ring: { id: 'order', ticks: RIM - SEND, x: 0, y: 0 } }, flag('sent')]);
triggers.push({ id: 'onTime', if: { at: SEND }, do: [(q) => (q.flags.o_fling || q.flags.o_leave || q.flags.o_letgo ? flag('prompt') : {})] });
[['o_fling', 'feng', 'gone', BACK], ['o_leave', 'marit', 'days', CURT], ['o_letgo', 'feng', 'loose', BACK]].forEach(([f, who, k, when]) => triggers.push({ id: 'back_' + f, if: all({ at: when }, { flag: f }, { flag: 'prompt' }), do: [say(who, k), ...(f === 'o_fling' ? [flag('departing', 2), flag('bigWin')] : f === 'o_letgo' ? [flag('departing', 1)] : [])] }));
triggers.push({ id: 'going', if: all({ flag: 'rest_free' }, { at: SEND + sec(14) }), do: [say('rest', 'going'), flag('restGone')] });
triggers.push({ id: 'twenty', if: { at: tickOf(3225.4) }, do: say('ruta', 'twenty') }, { id: 'landed', if: { at: SEND + sec(24) }, do: [{ rain: { id: 'first', x: 0, y: 0, x0: U(20), y0: U(-20), ticks: sec(1), shown: sec(1), unit: 'needle', p: 1, r: U(0.4), dmg: 1 } }, say('plumb', 'landed')] });
letter(3240.6, 'let2', 'bright', 'bright12');
triggers.push({ id: 'cut', if: { at: END }, do: { win: 0, why: 'cut' } });

// the battle. It comes from everywhere, gets worse all the way, and does not change at any one moment. Never the same thing twice running, and each asks for something else:
// pair: two sides at once; guns: they stop out of reach and shoot until somebody goes out; stones: circles where our people stand; rope: they go for a star that is being pulled; push: all on one side. How many depends on the hour and on how many of ours still stand: a bad minute can be survived, a quiet one does not last
const DIR = [[30, -8], [24, 20], [-6, 31], [-28, 12], [-26, -16], [4, -30]], KINDS = ['push', 'stones', 'pair', 'guns', 'rope', 'pair', 'stones', 'push', 'guns', 'pair'], SPOTS = [[0, 3], [5, 0], [-4, 3], [2, -5], [-5, -3], [4, 5], [-1, 8], [8, -3], [-8, 1], [0, -9], [7, 6], [-7, -7]];
const GAP = 13, core = { mode: 'core', p: 0 }, hunting = { mode: 'hunt', p: 0 };
triggers.push({ id: 'war', if: { at: sec(12) }, repeat: sec(GAP), times: 46, do: (q) => {
  const s = q.tick / 20, k = Math.floor(s / GAP), grow = 1 + s / 150, own = Math.max(0, q.squads(0) - 1), foes = q.squads(1) + q.squads(2), shrink = Math.max(0.42, 1 - s / 601 * 0.55), room = Math.min(17, s < 50 ? 3 : 99, Math.floor(Math.max(own * 1.1 + 2, grow * 1.4)), Math.floor(3 + grow * 1.5 + own * 0.6)) - foes, out = [];
  let kind = KINDS[k % KINDS.length]; const hot = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 11 + i).filter((id) => { const w = q.star(id); return w && w.st === 'winched' && w.by === 0; });
  if (kind === 'rope' && !hot.length) kind = 'guns';
  if (kind === 'stones') {
    const L = SPOTS.filter(([x, y]) => q.anyNear(0, U(x), U(y), U(2.4))), n = Math.min(L.length, 1 + Math.floor(grow));
    return { rain: L.slice(0, n).map(([x, y], i) => ({ x: U(x), y: U(y), x0: U(30), y0: U(-20 + i * 9), ticks: sec(8 + i * 0.6), shown: sec(8), unit: ['stone', 'needle', 'shard'][(k + i) % 3], p: 1, dmg: 200 + 25 * Math.floor(grow), leave: i === 0 && room > 0 })) };
  }
  if (room <= 0) return [];
  const n = Math.min(room, 2 + Math.floor(grow * 1.2)), a = DIR[(k * 5) % 6], b = DIR[(k * 5 + 3) % 6];
  for (let i = 0; i < n; i++) {
    const [dx, dy] = kind === 'pair' && i % 2 ? b : a, fall = (k + i) % 4 === 3 && kind !== 'guns', c = (fall ? 0.5 : 0.85) * shrink, x = dx * c + (i >> 1) * 2.4, y = dy * c - (i >> 1) * 1.8;
    if (kind === 'guns') { const R = len(dx, dy); out.push(at(2, i % 3 === 2 ? 'bulk' : 'spine', x, y, { ai: { mode: 'path', path: [P(dx / R * 10 + i * 1.6, dy / R * 10 - i)] } })); }
    else if (kind === 'rope') { const w = q.star(hot[k % hot.length]); out.push(at(2, ['mote', 'bulk'][i % 2], x, y, { ai: { mode: 'path', path: [{ x: w.x, y: w.y }] } })); }
    else out.push(at(fall ? 1 : 2, fall ? ['shard', 'needle', 'stone'][(k + i) % 3] : ['mote', 'bulk', 'spine'][(k + i) % 3], x, y, { ai: fall ? hunting : core }));
  }
  return { spawn: out };
} });
triggers.push({ id: 'pay', if: { at: sec(1) }, repeat: sec(1), do: (q) => ({ money: [0, 3 + Math.floor(q.tick / 2400)] }) }, mend(1));

bridge(T, say, SEND); // not over the last lines

export default {
  id: 'm9', teach: true, noTips: true, hud: ['then', 'numbers', 'buy', 'res'], hide: ['sum'],
  map: { id: 'm9', seats: 3, cores: [P(0, 0), P(45, -8), P(-45, 8)], stars: [['iron', -7, 6], ['iron', 7, -6], ['white', 10, 9], ['white', -11, -8], ['neutron', 18, -3], ['neutron', -17, 4], ['white', 3, 17], ['white', -4, -19]].map(([kind, x, y]) => ({ kind, ...P(x, y), home: -1 })) },
  players: [{ faction: 'man', controller: 'human', team: 0 }, { faction: 'fall', controller: 'bot', team: 1, passive: true }, { faction: 'slow', controller: 'bot', team: 1, passive: true }],
  options: { door: false, leave: false, thin: false, cut: false },
  start: {
    day: DAY0, fall: true, clock: 0, deny: ['leave', 'ceasefire', 'ignite'], flag: 'flag', players: [{ money: 300, cap: 500 }, { money: 0 }, { money: 0 }],
    squads: [at(0, 'flagship', 0, 3, { tag: 'flag', then: 'hold' }), at(0, 'frigate', 5, 0, { tag: 'first' }), at(0, 'lancer', -4, 3, { tag: 'second' }), at(0, 'lancer', 2, -5, { tag: 'third' }), at(0, 'picket', -5, -3, { tag: 'fourth' })],
  },
  names: { flag: 'flagship', first: 'first', second: 'second', third: 'second', fourth: 'first' },
  again: [104, 200, 300, 400, 480].map(sec), // after a loss: played again from the last of these that lies 40 s or more before it, not from the start
  goals: [{ id: 'fight', key: key('gFight') }],
  triggers, lose: any({ out: 0 }), noRecord: true,
  open: [{ kind: 'report', day: 2886, oneWay: 122 }, { kind: 'ledger', page: 'm9' }],
  close: [], ending: 'outside',
};
