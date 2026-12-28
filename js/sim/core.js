// State helpers shared by all rules: the falling field, who is whose enemy, events, damage.
import { ROOM, TIDE, SLIP, TWO, THREE, PLEDGE, LAMP, FIELD, UNITS, BEATS, MATCHUP, ORDER, SCREEN, MIND, CORE, WINCH, STRAY } from './data.js';
import { d2, dist, isqrt, clamp, idiv, face32, rnd } from './fx.js';

export const squadOf = (g, id) => g._sq.get(+id) || null;
export const starOf = (g, id) => { const M = g._star; if (M.size !== g.stars.length) { M.clear(); for (const s of g.stars) M.set(s.id, s); } return M.get(+id) || null; }; // _star: a memo, not state
export const near = (a, b, r) => { const x = a.x - b.x, y = a.y - b.y; return x * x + y * y <= r * r; };
// a part of the Slow that was left at home on purpose (not one that was cut off). stayT is set only by the thought `hold`
export const guards = (g, s, c) => MIND.guard > 0 && !g._mission && s.p === STRAY && s.stayT > 0 && s.from === c.p && !c.out && near(c, s, MIND.guard);
// a picket with its lights out (the road `dark`): nobody sees it from further than PLEDGE.near, unless a lamp shines on it
export const dark = (g, s) => s.unit === 'picket' && !!g.players[s.p] && g.players[s.p].road === 'dark' && g.tick - s.shotT >= PLEDGE.quiet && s.x * s.x + s.y * s.y >= LAMP.near * LAMP.near && !g.zones.some((z) => z.kind === 'lamp' && z.t0 <= g.tick && z.t1 > g.tick && near(z, s, z.r));
export const fac = (g, p) => (p === STRAY ? 'slow' : p >= 0 && g.players[p] ? g.players[p].faction : '');
export function hostile(g, a, b) {
  if (a === b || a < 0 || b < 0) return false;
  if (a === STRAY || b === STRAY) return true;
  const A = g.players[a], B = g.players[b];
  return A.team !== B.team && !(A.ceasefire && B.ceasefire);
}
// ---- the fall of the field. Radius as a share of the first one; only + - * / so it is the same everywhere
export function shareAt(t) { const x = Math.max(0, t) / FIELD.half, f = 1 - 0.32 * x - 0.18 * x * x; return f < FIELD.min ? FIELD.min : f; }
export const radiusAt = (t) => Math.floor(FIELD.r0 * shareAt(t));
const dither = (t) => ((t * 40503) % 65536) / 65536;
export function drifter(t) { // from tick t - 1 to t; the dither keeps the average exact
  const k = shareAt(t) / shareAt(t - 1) - 1, u = dither(t);
  return (v) => v + Math.floor(v * k + u);
}
export function carry(v, t0, t1) { return Math.round(v * shareAt(t1) / shareAt(t0)); } // a point left alone from t0 to t1
export function driftAll(g) {
  if (g.still) return;
  const f = drifter(g.tick + g.clock), at = (o) => { if (o) { o.x = f(o.x); o.y = f(o.y); } };
  for (const s of g.squads) { at(s); at(s.ord); at(s.home); if (s.fly) { s.fly.X = s.x * 16; s.fly.Y = s.y * 16; } }
  for (const s of g.stars) if (s.st !== 'gone') { at(s); if (s.st === 'fling' || s.st === 'falling') { s.tx = f(s.tx); s.ty = f(s.ty); } }
  for (const c of g.cores) at(c);
  for (const z of g.zones) at(z);
  for (const z of g.thoughts) at(z);
  for (const pl of g.players) { for (const m of pl.mail) if (m.x !== undefined) at(m); for (const w of pl.tails) { at(w); w.tx = f(w.tx); w.ty = f(w.ty); } at(pl.rally); at(pl.mid); for (const r of pl.relays) { at(r); r.sq.forEach(at); } for (const id in pl.casts) if (g.tick >= pl.casts[id].from) at(pl.casts[id]); if (pl.rallyNext) at(pl.rallyNext.at); for (const w of [pl.will, pl.will2]) if (w) { at(w); w.tx = f(w.tx); w.ty = f(w.ty); } for (const q of pl.pulled) if (q.at) { q.tx = f(q.tx); q.ty = f(q.ty); } }
  for (const q of g.flights) if (q.cmd.x !== undefined && q.cmd.type === 'move') at(q.cmd);
}
// ---- events. how: a player number = told at once; 'at' = by light to whoever looks there; 'all' = bright, by light to everybody
export function emit(g, type, data, how = 'at') {
  const e = { tick: g.tick, type, ...data };
  if (typeof how === 'number') { if (how >= 0 && how < g.players.length) g.inbox[how].push(e); return; }
  if ((SLIP.mc || g.opt.tide) && !g._mission && how === 'all' && (data.dm || type === 'coreOut')) (g.sums ||= []).push({ t: g.tick, x: data.x, y: data.y, dm: type === 'coreOut' ? -data.mass : data.dm }); // for the slipping cores: every change of the sum, and from where its light starts
  let mask = 0; if (typeof how === 'object') { g.pend.push({ e, mask: 1 << how.p, x: e.x, y: e.y }); return; } // {p}: to him alone, but by light
  for (const pl of g.players) if (how === 'all' || (how === 'others' && data.owner !== pl.i && looks(g, pl.i, e.x, e.y)) || (how === 'at' && (data.owner === pl.i || data.to === pl.i || looks(g, pl.i, e.x, e.y)))) mask |= 1 << pl.i;
  if (mask) g.pend.push({ e, mask, x: e.x, y: e.y });
}
export function looks(g, p, x, y) {
  for (const c of g.eyes[p]) { const a = c.x - x, b = c.y - y; if (a * a + b * b <= c.r * c.r) return true; }
  return false;
}
// ---- squads
export const hpMaxOf = (s) => UNITS[s.unit].hp * UNITS[s.unit].n;
export function spawnSquad(g, p, unit, x, y, o = {}) {
  const U = UNITS[unit], own = g.players[p], id = own ? ++own.seq * 4 + p : ++g.seq * 4 + 3, dx = -x, dy = -y;
  const s = { id, p, unit, n: o.n || U.n, hp: (o.n || U.n) * U.hp, x, y, face: face32(dx, dy), ord: null, then: 'fight', home: { x, y }, st: 'idle', tgt: 0, cd: 0, abAt: 0, star: 0,
    screen: 0, pin: 0, side: 0, ax: 0, ay: 0, met: [], sync: 0, close: 0, slow: 0, held: 0, hurtT: -1000, hurtBy: -1, cutT: 0, backT: 0, trig: 0, then2: '', hp0: 0, shotT: -1000, shell: false, againAt: 0, chargeAt: 0, care: true, sick: false, bid: false, fly: null, moved: 0, dead: false, keep: false };
  if (o.then) s.then = o.then;
  g.squads.push(s); g._sq.set(id, s);
  return s;
}
export function hurt(g, t, dmg, by, unit, landing = false) { // by = player, unit = who shot (for the triangle), landing = by coming down on it
  if (t.dead || t.fly || dmg <= 0) return 0;
  const T = UNITS[t.unit];
  if (unit && BEATS[UNITS[unit].cls] === T.cls) dmg = idiv(dmg * MATCHUP, 100);
  if (t.screen > g.tick) dmg = idiv(dmg * (landing ? SCREEN.land : SCREEN.pct), 100);
  if (t.close > g.tick) dmg = idiv(dmg * MIND.closeArmour, 100);
  if (t.st === 'hold' && t.ord && t.ord.type === 'hold') dmg = idiv(dmg * ORDER.holdArmour, 100);
  if (t.st === 'winch') dmg = idiv(dmg * WINCH.armour, 100);
  dmg = Math.max(1, dmg);
  t.hp -= dmg; t.hurtT = g.tick; t.hurtBy = by;
  if (by >= 0 && by < g.players.length) g.players[by].dealt += dmg;
  const n = Math.max(0, idiv(t.hp + T.hp - 1, T.hp));
  if (n < t.n) { for (let i = 0; i < Math.min(3, t.n - n); i++) emit(g, 'death', { unit: t.unit, owner: t.p, x: t.x, y: t.y, squad: t.id }); t.n = n; }
  if (t.hp <= 0) kill(g, t, by);
  return dmg;
}
export function dropRelay(pl, ids) { for (const r of pl.relays) r.sq = r.sq.filter((q) => !ids.includes(q.id)); pl.relays = pl.relays.filter((r) => r.sq.length); }
// the evenly loosening grip of two seats: its table for this match, or null. options.loosen = {start, every, step, floor} switches it on for one match, false off
export const twoOf = (g) => (g.N === 2 && !g.opt.tide && g.opt.loosen !== false && (g.opt.loosen || TWO.on) ? { ...TWO, ...(typeof g.opt.loosen === 'object' ? g.opt.loosen : null) } : null);
export const loosen = (T, t) => Math.max(T.floor, 100 - Math.max(0, t - T.start) * T.step / T.every);
export const threeOf = (g) => g.N === 3 && g.opt.three !== false;
export function kill(g, s, by = -1, quiet = false) {
  if (s.dead) return;
  if (s.ord && s.ord.paid) emit(g, 'reward', { amount: idiv(s.ord.paid, 100), pay: s.ord.paid, why: 'back', x: s.x, y: s.y, to: s.p }, { p: s.p });
  s.dead = true; s.n = 0; s.hp = 0; s.fly = null; g.anyDead = true;
  if (!quiet) emit(g, 'squadLost', { squad: s.id, unit: s.unit, owner: s.p, by, x: s.x, y: s.y });
  if (s.p === STRAY && g.players[s.from]) emit(g, 'apartLost', { squad: s.id, unit: s.unit, x: s.x, y: s.y }, { p: s.from });
  if (threeOf(g) && !quiet && by >= 0 && by < 3 && s.p < 3 && by !== s.p) for (const pl of g.players) if (pl.i !== by && pl.i !== s.p && !pl.gone) { const pay = UNITS[s.unit].cost * (pl.faction === 'fall' ? THREE.dropFall : THREE.drop); emit(g, 'reward', { amount: idiv(pay, 100), pay, why: 'drop', unit: s.unit, x: s.x, y: s.y, to: pl.i }, { p: pl.i }); }
  if (s.p < g.players.length) g.players[s.p].lost++;
  if (by >= 0 && by < g.players.length && by !== s.p) g.players[by].killed++;
}
export const linesOf = (pl) => WINCH.lines.filter((m) => massOf(pl) >= m).length;
export const massOf = (pl) => pl.pulled.reduce((a, q) => a + q.mass, 0);
export const powerOf = (g, p) => { let a = 0; for (const s of g.squads) if (s.p === p && !s.dead && !s.shell) { const U = UNITS[s.unit]; a += idiv(U.cost * s.hp, U.hp * U.n); } return a; };
export const liveCost = (unit, n) => idiv(UNITS[unit].cost * n, UNITS[unit].n); // only ships that live take room
export const costOf = (g, p) => { let a = 0; for (const s of g.squads) if ((s.p === p || (s.p === STRAY && s.from === p)) && !s.dead && !s.shell && s.unit !== 'flagship') a += liveCost(s.unit, s.n); for (const q of g.players[p].queue) a += UNITS[q.unit].cost; if (MIND.guardFree) a -= g.squads.filter((s) => !s.dead && guards(g, s, g.cores[p])).map((s) => liveCost(s.unit, s.n)).sort((x, y) => y - x).slice(0, MIND.guardFree).reduce((x, y) => x + y, 0); return a; };
// ---- the tide. u = its clock at one home, in thousandths of a tick. -> thousandths of grip per s (which is the same as thousandths of c.grip per tick)
export const tideRate = (u) => { const A = TIDE.at, P = TIDE.per, x = idiv(u, 1000); let i = A.length - 1; if (x >= A[i]) return P[i] * 1000; i = 0; while (x >= A[i + 1]) i++; return P[i] * 1000 + idiv((P[i + 1] - P[i]) * 1000 * (x - A[i]), A[i + 1] - A[i]); };
export const roomCost = (used) => (ROOM.step && used < ROOM.most ? idiv(ROOM.cost * (100 + ROOM.rise * used), 100) : 0);
export const bindCost = (used, mass, left) => (TIDE.bind && TIDE.settle ? Math.ceil(TIDE.bind * mass * Math.min(left, TIDE.settle) * (100 + TIDE.rise * used) / (TIDE.settle * 100)) : 0);
export const tideFrom = (g) => (g.opt.tideFrom === undefined ? TIDE.from : g.opt.tideFrom); // one match may begin it earlier: options.tide = {from}
// one tick of it. since = ticks since the tide began, sum = what has reached this home, wild = its loose mass. -> [how far the clock goes on, what the tide takes, in thousandths of c.grip]
export function tideStep(u, since, sum, seats, wild = 0) { const n = Math.max(TIDE.slow * 10, Math.min(TIDE.fast * 10, 1000 + idiv((since + Math.max(-TIDE.back, TIDE.lead * (sum - TIDE.mass[seats]))) * 1000 - u, TIDE.soft))); return [n, idiv(idiv(tideRate(u + n) * n, 1000) * (100 + TIDE.loose * wild), 100)]; }
// in how many ticks a home with this grip (in twentieths) tears if nothing else happens to it. rest = the fraction already due, since < 0 = the tide has not begun, loose = [[ticks until it is bound, mass]], add = a star that comes in after add.at ticks, or with add.drop goes out then and takes so much grip (in twentieths) along; a loose one with a fourth number is gone after so many ticks, unbound
export function tearIn(grip, u, since, sum, seats, rest = 0, loose = [], add = null) {
  let left = grip * 1000 - rest, n = 0; const L = loose.map((q) => q.slice()); if (add && add.drop === undefined) L.push([add.at + (add.settle === undefined ? TIDE.settle : add.settle), add.mass, add.at]);
  if (!L.length && since < 0) { n = -since - 1; since = -1; }
  while (n < 30000) {
    n++; since++; let wild = 0; for (const q of L) if (q[1]) { if (q[3] && n >= q[3]) q[1] = 0; else if (n >= q[0]) { left += CORE.perMass * q[1] * 20000; q[1] = 0; } else if (!q[2] || n >= q[2]) wild += q[1]; } if (add && add.drop && n === add.at) left -= add.drop * 1000; if (since < 0) continue;
    const [a, b] = tideStep(u, since, sum + (add && n >= add.at ? add.dm : 0), seats, wild); u += a; left -= b; if (left <= 0) return n;
  } return n;
}
export function thin(t, T = CORE.thin, P = CORE.thinTo) { // percent of the grip that is left at this time
  let i = T.length - 1; // any number of steps
  if (t <= T[0]) return P[0]; if (t >= T[i]) return P[i];
  i = 0; while (t >= T[i + 1]) i++; return P[i] - (P[i] - P[i + 1]) * (t - T[i]) / (T[i + 1] - T[i]);
}
export { d2, dist, isqrt, clamp, idiv, face32, rnd };
