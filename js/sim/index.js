// The simulation of All Nominal. Integers, no DOM, no clock: the same seed and commands give the same bits everywhere.
import { LIGHT, TIDE, THREE, FACTIONS, UNITS, STAR, CORE, DOOR, ECON, START, START_AT, FIELD, D } from './data.js';
import { getMap, MAPS, SKIRMISH_MAPS } from './maps.js';
import { seedRng, rnd, hashState } from './fx.js';
import { dist, tearIn, tideFrom, twoOf, threeOf, spawnSquad, driftAll, emit, powerOf, massOf, idiv } from './core.js';
import { trail, wander, glide, updateEyes, record, deliverEvents, updateFlights, updateFlag, eyeOf, look, ownMass, EVERY } from './light.js';
import { sidesOf, updateSquads, repair, toRally, escort } from './squads.js';
import { sumAt, byLastPull, stand, pledge, updateStars, updateCores, updateDoor, sumOf } from './stars.js';
import { updateSlow, willDelay } from './slow.js';
import { updateThrows, trace, aim } from './throw.js';
import { updateMail, roomAtHome, noteRoom, usedBy, apply, canDo, deliver, lost } from './commands.js';
import { capOf, tightSteps, view, updateGuess, incomeOf, shipsOf, pullInfo, flingInfo, bindInfo } from './view.js';
import { relay, updateRelays } from './relay.js';
import { updateArrivals } from './arrive.js';
import { setupMission, updateMission, updateRain } from './mission.js';

const OPTIONS = { arrivals: true, light: true, door: true, winch: true, buy: true, leave: true, pledge: true, thin: true, cut: true, three: true, tips: true };
const DAY0 = 26500; // tenths of a day at the start of an ordinary match: so early that no match reaches day 3221

export function createGame({ seed = 1, map, players, options = {}, mission = null, carry = null }) {
  if (mission) { map = mission.map || map; players = players && players.length === mission.players.length ? players.map((q, i) => ({ ...q, ...mission.players[i] })) : mission.players; }
  const m = getMap(map || (players && players.length === 3 ? 'three' : 'pair')), N = m.seats;
  if (!players || players.length !== N) throw new Error(`map ${m.id} needs ${N} players`);
  for (const q of players) if (!FACTIONS.includes(q.faction)) throw new Error('unknown faction ' + q.faction);
  const g = {
    tick: 0, seed: seed | 0, rng: seedRng(seed), clock: 0, still: false, day0: DAY0, opt: { ...OPTIONS, ...(mission && { arrivals: false, stand: false, pledge: false, three: false, tips: false, loosen: false }), ...options, ...(mission && mission.options) }, map: m, N, seq: 100, starSeq: 10, came: 0,
    players: [], squads: [], stars: [], cores: [], zones: [], thoughts: [], flights: [], lands: [], rain: [], pend: [], inbox: [], eyes: [], now: [],
    m0: DOOR.base[N], off: DOOR.off[N], base: 0, prog: 0, shutAt: 0, firstShot: 0, anyDead: false, dirtySum: true, oneWay: 0, asks: -1,
    rec: { sum: [], mass: [], power: [], pulls: [], outs: [], flings: 0, hooks: 0 }, tips: [], over: null, result: null, mission: null, _sq: new Map(), _star: new Map(), _hist: new Map(), _trail: new Map(), _mission: mission,
  };
  g.opt.tide = !mission && !!(options.tide === undefined ? TIDE.on : options.tide); if (g.opt.tide && options.tide && options.tide.from !== undefined) g.opt.tideFrom = Math.max(1, Math.round(options.tide.from));
  for (let i = 0; i < 5; i++) rnd(g, 9); g.base = g.m0 - g.off + rnd(g, 2 * g.off + 1); // nobody is told
  players.forEach((q, i) => {
    g.inbox.push([]); g.eyes.push([]);
    g.players.push({ i, faction: q.faction, controller: q.controller || 'bot', team: q.team === undefined ? i : q.team, money: ECON.start * 100, capPlus: 0, incomePlus: 0, queue: [], reserve: [], mail: [], sends: 0, rooms: [], items: 0, careHome: true, leaveSaid: { on: false, at: 0 }, tails: [], standAt: 0, pulled: [], sooner: 0, lampAt: 0, leaveAt: 0, gone: '', ceasefire: false, reveal: [], will: null, rings: [], born: [], seq: 25, fresh: false, leaveWait: 0, stood: 0, fury: 0, relays: [], auto: [], casts: {}, late: [], thought: 0, will2: null, pledged: 0, road: '', shellAt: 0, pledgeNext: null, mid: null, flings: {}, rally: null, rallyNext: null, escort: false, care: true,
      flag: { sq: 0, to: 0, at: 0, silent: 0 }, dealt: 0, killed: 0, lost: 0, orders: 0, guess: null, know: { at: 0, sum: g.m0, lo: 0, hi: 0, log: [], in: {}, out: {}, apart: {}, tips: [], road: '', sworn: 0, pledge: {}, stands: {}, truce: {}, fling: {}, fell: {}, stood: {}, sent: {}, stars: Array.from({ length: N }, () => []), seen: {}, squads: {} } });
    const c = m.cores[i]; g.cores.push({ id: i + 1, p: i, x: c.x, y: c.y, grip: CORE.grip * 20, max: CORE.grip * 20, calm: -1000, last: -1, torn: 0, slipT: 0, siege: false, fine: 0, tight: threeOf(g) && !g.opt.tide, fell: null, hooks: [], hurtBy: [], out: false, ...(g.opt.tide && { tided: 0, tideU: 0, tideF: 0, tideV: 0, sumIn: g.m0 }) });
  });
  g.addStar = (q) => { const id = ++g.starSeq, T = STAR[q.kind]; g.stars.push({ id, kind: q.kind, mass: q.mass || T.mass, max: T.time * 100, x: q.x, y: q.y, home: q.home === undefined ? -1 : q.home, half: 0, out: null, land: 0, st: q.falling ? 'falling' : 'free', by: -1, prog: q.prog === undefined ? T.time * (T.roped || 0) : q.prog, sq: 0, pay: 0, idle: 0, since: 0 }); g.stars[g.stars.length - 1].roped = g.stars[g.stars.length - 1].prog; if (!q.falling) for (const pl of g.players) pl.know.seen[id] = { t: g.tick, x: q.x, y: q.y, st: 'free', by: -1, prog: g.stars[g.stars.length - 1].prog }; return g.stars[g.stars.length - 1]; };
  scatter(g, m).forEach(g.addStar);
  if (!mission || !mission.start || mission.start.standard) g.players.forEach((pl) => {
    const c = g.cores[pl.i], L = START[pl.faction], R = Math.sqrt(c.x * c.x + c.y * c.y), ux = -c.x / R, uy = -c.y / R;
    L.forEach((u, k) => { const a = START_AT[pl.faction], b = D((k - (L.length - 1) / 2) * 6.5), s = spawnSquad(g, pl.i, u, Math.round(c.x + ux * a - uy * b), Math.round(c.y + uy * a + ux * b)); if (u === 'flagship') { pl.flag.sq = s.id; s.then = 'hold'; } });
  });
  g.raise = (pl, unit, k) => raise(g, pl, unit);
  g.finish = (w, reason) => finish(g, w, reason);
  if (mission) setupMission(g, mission, carry && carry.flags);
  updateEyes(g); trail(g); record(g, -400); look(g); updateGuess(g, true); sample(g); // everybody knows the field as it lies at the start
  return g;
}
function scatter(g, m) { // the same field for every seat, a little different every time
  const N = m.seats, per = m.stars.length / N, out = m.stars.map((q) => ({ ...q })), T = N === 2 ? [[1024, 0], [-1024, 0]] : [[1024, 0], [-512, 887], [-512, -887]];
  if (g._mission) return out;
  for (let k = 3; k < per; k++) { const j = k === 3 ? 1 : 5, dx = rnd(g, D(j)) - D(j / 2), dy = rnd(g, D(j)) - D(j / 2); for (let i = 0; i < N; i++) { const o = out[i * per + k], [c, s] = T[i]; o.x += Math.round((dx * c - dy * s) / 1024); o.y += Math.round((dx * s + dy * c) / 1024); } }
  return out;
}
function produce(g) {
  for (const pl of g.players) {
    if (pl.gone) continue; pl.acc = (pl.acc || 0) + incomeOf(g, pl.i); const add = idiv(pl.acc, 20); pl.acc -= add * 20; pl.money += add;
    const m = ownMass(g, pl.i), yards = ECON.yards.filter((y) => m >= y).length;
    for (const q of pl.reserve.slice()) if (pl.queue.length < ECON.queue && UNITS[q.unit].cost <= roomAtHome(g, pl.i)) { pl.reserve.splice(pl.reserve.indexOf(q), 1); pl.queue.push(q); } // the light of a loss has to come to him first, and his word from there to the core
    pl.queue.forEach((q, i) => { if (i < yards && !q.at) q.at = g.tick + UNITS[q.unit].time; });
    for (const q of pl.queue.filter((z) => z.at && g.tick >= z.at)) {
      pl.queue = pl.queue.filter((z) => z !== q); if (q.unit !== 'flagship') pl.liked = q.unit; raise(g, pl, q.unit);
    }
  }
}
const ARC = [0, 1, -1, 2, -2, 3, -3, 4, -4]; // places in front of the core, towards the lamp, 2.4 cells apart; the second row stands behind the gaps
function raise(g, pl, unit) { // a new squad takes the first free place
  const c = g.cores[pl.i], R = Math.max(1, Math.sqrt(c.x * c.x + c.y * c.y)), ux = -c.x / R, uy = -c.y / R; let x = 0, y = 0;
  find: for (let row = 0; row < 4; row++) for (const n of ARC) {
    const a = (n + (row & 1) / 2) * 0.42, r = D(5.7 + row * 2.4), co = 1 - a * a / 2 + a * a * a * a / 24, si = a - a * a * a / 6 + a * a * a * a * a / 120;
    x = Math.round(c.x + (ux * co - uy * si) * r); y = Math.round(c.y + (uy * co + ux * si) * r);
    if (!g.squads.some((s) => !s.dead && !s.fly && (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) < D(2) * D(2))) break find;
  }
  const s = spawnSquad(g, pl.i, unit, x, y);
  if (unit === 'flagship') { pl.flag.sq = s.id; s.then = 'hold'; emit(g, 'flagSet', { squad: s.id, x: s.x, y: s.y }, pl.i); }
  s.care = pl.careHome; toRally(g, s); pl.born.push({ id: s.id, unit }); emit(g, 'trained', { squad: s.id, unit, x: s.x, y: s.y }, { p: pl.i });
}
function sample(g) { g.rec.power.push([g.tick, ...g.players.map((q) => powerOf(g, q.i))]); }
// It is decided. But nobody may know before the light of the last fall has reached him: until then everything goes on, and the record is closed as of now.
function finish(g, winner, reason, tipped = -1) {
  if (g.over) return; const r = g.rec, late = g.opt.tips === false && !g.opt.tide && g.shutAt > 0 && reason !== 'mission'; sample(g); if (winner < 0 && reason !== 'mission' && !late) reason = 'draw';
  const ranks = g.players.map((q) => (late ? 'noRecord' : q.i === winner || (winner >= 0 && q.team === g.players[winner].team) ? 'won' : q.gone || (q.i === tipped ? 'tipped' : reason === 'draw' ? 'draw' : reason === 'noRecord' ? 'noRecord' : 'lost')));
  g.over = { tick: g.tick, told: g.players.map(() => 0), result: { winner: late ? -1 : winner, reason: late ? 'noRecord' : reason, apparent: winner, tipper: tipped, shutAt: g.shutAt || 0, closedFor: g.shutAt ? g.tick - g.shutAt : 0, why: g.mission ? g.mission.why : '', record: { doorTick: g.shutAt || null, endTick: g.tick, base: g.m0, hidden: g.base0, sum: r.sum.slice(), mass: r.mass.slice(), power: r.power.slice(), pulls: r.pulls.slice(), outs: r.outs.slice(), firstShot: g.firstShot, flings: r.flings, hooks: r.hooks, ranks, ...(g.opt.tide && { apart: reason === 'torn' ? apart(g) : 0, shutAt: g.shutAt || null }), sooner: g.players.map((q) => q.sooner), kills: g.players.map((q) => q.killed), lost: g.players.map((q) => q.lost) } } };
}
const looseAt = (g, c) => g.players[c.p].pulled.filter((q) => q.bound > g.tick).map((q) => [q.bound - g.tick, q.mass]);
// so many ticks later the home that still stands would have torn, the tide alone at work
const apart = (g) => Math.min(...g.cores.filter((c) => !c.out).map((c) => tearIn(c.grip, c.tideU, g.tick + g.clock - tideFrom(g), c.sumIn, g.N, c.tideF, looseAt(g, c))));
// The horizon has closed and more than one home still stands: the last pulls decide
function verdict(g) { const { winner, tipper } = byLastPull(g); finish(g, winner, winner < 0 ? 'draw' : 'tipped', tipper); }
function settle(g) { // who has seen the last fall by now? When all have, the match is over for good. The end of the fall itself waits for nobody
  const o = g.over, end = !g.opt.tide && g.shutAt && g.tick >= g.shutAt + DOOR.after; let all = true;
  for (const q of g.players) {
    if (o.told[q.i]) continue;
    if (!end && g.pend.some((z) => z.mask >> q.i & 1 && z.e.type === 'coreOut' && z.e.tick <= o.tick)) { all = false; continue; }
    if (g.opt.tide && g.opt.light && g.cores.some((c) => c.p !== q.i && dist(c.x, c.y, eyeOf(g, q.i).x, eyeOf(g, q.i).y) > (g.tick - o.tick) * LIGHT)) { all = false; continue; } // his own home has gone, but did another one go before it? Only its light can tell
    o.told[q.i] = 1; emit(g, 'gameOver', { winner: o.result.winner, reason: o.result.reason, tipper: o.result.tipper }, q.i);
  }
  if (all) g.result = o.result;
}
export function step(g, commands) {
  for (const L of g.inbox) L.length = 0; if (g.thoughts.length) g.thoughts = g.thoughts.filter((z) => g.tick - z.end < DOOR.lag + 20);
  if (g.result) return g;
  const t = ++g.tick; if (t === 1) g.base0 = g.base;
  driftAll(g);
  if (commands) for (const c of commands) if (c && g.players[c.p]) apply(g, c.p, c);
  for (const pl of g.players) if (pl.auto.length) { const L = pl.auto; pl.auto = []; for (const c of L) if (pl.relays.some((r) => r.sq.some((q) => q.id === c.squad))) apply(g, pl.i, c, false, true); }
  updateMail(g); updateFlights(g, deliver, lost); updateFlag(g); updateSlow(g);
  if (t % EVERY === 0) updateEyes(g);
  updateSquads(g); updateThrows(g); updateRain(g); updateArrivals(g); updateStars(g); updateCores(g); produce(g);
  for (const pl of g.players) if (pl.rallyNext && t >= pl.rallyNext.t) { pl.rally = pl.rallyNext.at; pl.rallyNext = null; }
  for (const pl of g.players) if (pl.standAt && t >= pl.standAt) { pl.standAt = 0; if (!pl.gone && !pl.stood) stand(g, pl.i); }
  for (const pl of g.players) if (pl.pledgeNext && t >= pl.pledgeNext.t) pledge(g, pl);
  { const T = g.opt.thin === false ? null : twoOf(g); if (T && t + g.clock === T.start) for (const pl of g.players) emit(g, 'loosening', { from: t, steps: tightSteps(g), x: g.cores[pl.i].x, y: g.cores[pl.i].y }, pl.i); }
  if (g.opt.tide && t + g.clock === tideFrom(g)) for (const pl of g.players) if (!pl.know.out[pl.i]) emit(g, 'tide', { from: t, x: g.cores[pl.i].x, y: g.cores[pl.i].y }, pl.i); // by the clock, which everybody has
  if (threeOf(g) && !g.opt.tide && t + g.clock === THREE.thin[0]) for (const pl of g.players) if (!Object.keys(pl.know.out).length) emit(g, 'oneTooMany', { from: t, steps: tightSteps(g), x: g.cores[pl.i].x, y: g.cores[pl.i].y }, pl.i); // the clock tells everybody, except who knows that one has fallen
  if (t % 20 === 0) { repair(g); escort(g); }
  for (const z of g.zones) if (z.kind === 'lamp' && z.t0 === t) emit(g, 'lampOn', { owner: z.owner, x: z.x, y: z.y }, 'all'); // seen when it burns, not when it was ordered
  if (g.zones.length) g.zones = g.zones.filter((z) => { if (z.t1 > t) return true; if (z.kind === 'lamp') emit(g, 'lampOff', { x: z.x, y: z.y }, 'all'); return false; });
  if (!g.over) updateDoor(g);
  if (g.dirtySum) { g.dirtySum = false; g.rec.sum.push([t, sumOf(g)]); g.rec.mass.push([t, ...g.players.map((q) => (q.gone ? 0 : massOf(q)))]); }
  if (t % 100 === 0) sample(g);
  g.now = g._mission ? g.pend.filter((q) => q.e.tick === t).map((q) => q.e).concat(...g.inbox) : [];
  updateMission(g);
  if (!g.over && !g._mission) {
    const live = new Set(g.players.filter((q) => !q.gone).map((q) => q.team));
    if (live.size <= 1) { const w = g.players.find((q) => !q.gone); finish(g, w ? w.i : -1, (g.rec.outs[g.rec.outs.length - 1] || {}).how || 'left'); }
    else if (!g.opt.tide && g.shutAt && t >= g.shutAt + DOOR.after) { if (g.opt.tips === false) finish(g, -1, 'noRecord'); else verdict(g); }
  }
  trail(g); wander(g); if (t % EVERY === 0) { record(g); look(g); for (const q of g.players) if (q.born.length) q.born = q.born.filter((b) => !q.know.squads[b.id] && g._sq.has(b.id)); } glide(g);
  deliverEvents(g); if (g.over) settle(g);
  updateGuess(g, t % 10 === 0); updateRelays(g); noteRoom(g);
  if (g.anyDead) sweep(g);
  return g;
}
function sweep(g) { // forget the dead once their last picture has gone everywhere
  g.squads = g.squads.filter((s) => { if (!s.dead) return true; if (!s.goneAt) s.goneAt = g.tick; if (g.tick - s.goneAt < 230) return true; g._sq.delete(s.id); g._hist.delete(s.id); g._trail.delete(s.id); for (const q of g.players) delete q.know.squads[s.id]; return false; });
  g.anyDead = g.squads.some((s) => s.dead);
}
export function hash(g) { const { map, opt, now, inbox, ...rest } = g; return hashState(rest); }
export { view, canDo, getMap, MAPS, SKIRMISH_MAPS, trace, aim, relay, willDelay, sidesOf, shipsOf, pullInfo, flingInfo, bindInfo, FIELD };
export * from './data.js';
