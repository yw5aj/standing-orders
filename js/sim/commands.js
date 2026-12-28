// Orders of the players: what is legal, what it costs, and what it does when its light arrives.
import { MIND, ROOM, TIDE, DOOR, AUTO, PLEDGE, STAND, UNITS, ROSTER, THEN, ACTS, WINCH, FLING, ECON, LEAVE, LAMP, FLAG, SCREEN, THROW, STRAY, D, S } from './data.js';
import { roomCost, bindCost, radiusAt, dropRelay, hpMaxOf, liveCost, squadOf, starOf, emit, idiv, dist } from './core.js';
import { etaTo, sendOrder, eyeOf, seenAt, delay, gap } from './light.js';
import { stand, roped, lineCount, linesKnown, letGo, giveBack } from './stars.js';
import { unthink, think, drop, willDelay, inCircle } from './slow.js';
import { casting, rested, setRelay } from './relay.js';
import { shell, launch, hangs, trace, skyOf, SPOT } from './throw.js';
import { depart, screenUp, sidesOf } from './squads.js';
import { capOf } from './view.js';

const no = (reason, more) => ({ ok: false, reason, ...more });
const num = (...v) => v.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6);
const ONLY = { recall: 'man', escort: 'man', move: 'man', retreat: 'man', ability: 'man', flag: 'man', ignite: 'man', will: 'slow', unwill: 'slow', launch: 'fall' };
// Everything here is decided from what the player knows, never from the truth: a refusal must not tell him more than light has.
const known = (g, p, id) => { const k = g.players[p].know.squads[id]; return k && squadOf(g, id) && (k.p === p || squadOf(g, id).lent === p) ? k : null; };
const reachOf = (f) => (f === 'man' ? 1e9 : f === 'slow' ? WINCH.reach : WINCH.creep); // the Slow and the Falling pull only what they stand at
function guardFor(g, p, c) { // which squad goes to that star
  if (c.squad) return known(g, p, c.squad) ? c.squad : 0; const pl = g.players[p], w = pl.know.seen[c.star], K = pl.know.squads;
  let best = 0, bs = Infinity; const reach = reachOf(pl.faction);
  for (const id in K) { const s = known(g, p, id); if (!s || s.st === 'fly' || s.star || s.unit === 'flagship' || squadOf(g, id).ai || Object.values(pl.know.sent).some((q) => q.sq === +id)) continue; const r = dist(s.x, s.y, w.x, w.y), d = r - (s.unit === 'tug' ? D(6) : 0); if (d < bs && r <= reach) { bs = d; best = +id; } }
  return best;
}
// ---- orders to one's own core. They travel like all others: from where the mind is to the core. Until then they lie in pl.mail and change nothing there
export const homeWay = (g, p) => (g.opt.light ? delay(eyeOf(g, p), g.cores[p]) : 0);
function post(g, p, m, free) { const pl = g.players[p], L = pl.mail; m.at = free ? g.tick : Math.max(g.tick + homeWay(g, p), L.length ? L[L.length - 1].at : 0); if (m.at <= g.tick) atHome(g, p, m); else L.push(m); return m.at; }
export function updateMail(g) { for (const pl of g.players) { if (pl.gone) pl.mail = []; while (pl.mail.length && pl.mail[0].at <= g.tick) atHome(g, pl.i, pl.mail.shift()); } }
export const queued = (pl, reserve) => [...(reserve ? pl.reserve : pl.queue), ...pl.mail.filter((m) => m.type === 'buy' && !!m.reserve === !!reserve)]; // what he has ordered, there or on its way
function atHome(g, p, m) { // the order is there
  const pl = g.players[p], h = g.cores[p], t = g.tick, back = (paid) => giveBack(g, h, paid, p), fail = (reason) => emit(g, 'rejected', { cmd: m.type, reason, squad: 0, star: m.star || 0, x: h.x, y: h.y }, { p });
  switch (m.type) {
    case 'buy': (m.reserve ? pl.reserve : pl.queue).push({ k: m.k, unit: m.unit, at: 0, paid: m.paid }); break;
    case 'cancel': { let hit = null; for (const L of [pl.queue, pl.reserve]) { const i = L.findIndex((q) => q.k === m.k); if (i >= 0) [hit] = L.splice(i, 1); } if (hit) back(hit.paid); else fail('noTarget'); break; } // too late: it is built
    case 'care': pl.careHome = m.on; break;
    case 'leave': pl.leaveAt = m.on ? t + LEAVE.time : 0; emit(g, m.on ? 'leaveStart' : 'leaveStop', { owner: p, x: h.x, y: h.y }, 'all'); break;
    case 'fling': { const q = pl.pulled.find((z) => z.id === m.star); if (!q || q.pledged || pl.pulled.some((z) => z.at)) { back(m.paid); if (q) fail('busy'); break; } q.at = t + FLING.time; q.tx = m.x; q.ty = m.y; emit(g, 'flingStart', { star: q.id, owner: p, x: h.x, y: h.y, tx: q.tx, ty: q.ty }, 'all'); break; }
    case 'bind': { const q = pl.pulled.find((z) => z.id === m.star); if (!q || q.at || !(q.bound > t + TIDE.wind)) { back(m.paid); fail('noTarget'); break; } q.bound = t + TIDE.wind; emit(g, 'starWind', { star: q.id, owner: p, mass: q.mass, bound: q.bound, x: h.x, y: h.y }, 'all'); break; }
    case 'room': pl.extra = (pl.extra || 0) + ROOM.step; emit(g, 'roomUp', { owner: p, step: ROOM.step, x: h.x, y: h.y }, { p }); break; // like the queue it is nobody else's business
    case 'unfling': { const q = pl.pulled.find((z) => z.id === m.star); if (q && q.at) { q.at = 0; back(FLING.cost * q.mass * 50); emit(g, 'flingStop', { star: q.id, owner: p, x: h.x, y: h.y }, 'all'); } break; }
    case 'ignite': {
      if (!m.free) { const L = pl.pulled.filter((z) => z.kind === 'iron' && !z.at && !z.pledged).slice(0, LAMP.need); if (L.length < LAMP.need) { fail('light'); break; } // one was torn off, and he had not seen it yet
        for (const q of L) { pl.pulled = pl.pulled.filter((z) => z !== q); g.base += q.mass; starOf(g, q.id).st = 'gone'; emit(g, 'starBurnt', { star: q.id, owner: p, x: h.x, y: h.y }, 'all'); } g.dirtySum = true; } // burnt, but the mass is still there
      const at = t + Math.max(S(3), g.opt.light ? delay(h, m) : 0); g.zones.push({ id: ++pl.seq * 4 + p, kind: 'lamp', x: m.x, y: m.y, r: LAMP.r, t0: at, t1: at + LAMP.time, owner: p }); break; // the two stars cannot be there before light either
    }
    default:
  }
}
// room in the army as the core can know it: the least that he has known of for as long as his word needs to get there
// room as he knows it. Where parts that were cut off fill the army and fewer than two squads still obey, there is always room for those two: without them nobody could ever take a part back
export function roomKnown(g, p) {
  const pl = g.players[p], K = pl.know, room = capOf(g, p) - usedBy(g, p); if (!Object.keys(K.apart).length) return room; let own = queued(pl).filter((q) => q.unit !== 'flagship').length + pl.born.length;
  for (const id in K.squads) if (K.squads[id].p === p && !K.apart[id] && K.squads[id].unit !== 'flagship') own++; return own < 2 ? Math.max(room, ...ROSTER[pl.faction].map((u) => UNITS[u].cost)) : room;
}
export function roomAtHome(g, p) { const R = g.players[p].rooms, since = g.tick - homeWay(g, p); let m = roomKnown(g, p); for (let i = R.length - 1; i >= 0; i--) { m = Math.min(m, R[i].v); if (R[i].t <= since) break; } return m; }
export function noteRoom(g) { for (const pl of g.players) { const v = roomKnown(g, pl.i), R = pl.rooms; if (!R.length || R[R.length - 1].v !== v) R.push({ t: g.tick, v }); while (R.length > 1 && R[1].t < g.tick - DOOR.lag - 20) R.shift(); } }
export function usedBy(g, p) { // room taken in the army, as far as he knows; what cut itself off still counts
  const pl = g.players[p], K = pl.know.squads; let a = 0;
  for (const id in K) if (K[id].unit !== 'flagship' && K[id].p === p && !pl.know.apart[id] && !(squadOf(g, +id) && squadOf(g, +id).shell)) a += liveCost(K[id].unit, K[id].n);
  for (const id in pl.know.apart) a += UNITS[pl.know.apart[id]].cost; if (MIND.guardFree && pl.know.stay) a -= Object.keys(pl.know.apart).filter((id) => pl.know.stay[id]).map((id) => UNITS[pl.know.apart[id]].cost).sort((x, y) => y - x).slice(0, MIND.guardFree).reduce((x, y) => x + y, 0);
  for (const q of queued(pl)) if (q.unit !== 'flagship') a += UNITS[q.unit].cost;
  return a + pl.born.reduce((x, q) => x + UNITS[q.unit].cost, 0);
}
const mine = (pl, id) => pl.know.stars[pl.i].includes(id); // as far as he knows
function flingOwn(g, pl, c) { if (!num(c.x, c.y)) return no('noTarget'); if (pl.know.pledge[c.star] !== undefined) return no('pledged'); if (Object.keys(pl.flings).length) return no('busy'); const cost = FLING.cost * starOf(g, c.star).mass; return pl.money < cost * 100 ? no('money', { cost }) : { ok: true, cost, eta: homeWay(g, pl.i) }; }
const throwable = (g, p, c) => (c.squads || [c.squad]).filter((id, i, A) => { const k = known(g, p, id), s = squadOf(g, id); return k && A.indexOf(id) === i && UNITS[k.unit].faction === 'fall' && !s.ai && !s.asleep && !s.shell; });
const waits = (pl, c) => pl.relays.some((r) => r.sq.some((q) => (c.squads || [c.squad]).includes(q.id)));
export function canDo(g, p, c) {
  const pl = g.players[p]; if (!pl || !c || pl.know.out[p]) return no('off');
  const M = g.mission, t = g.tick; if (M && M.deny[c.type]) return no('off');
  const real = c.squad ? squadOf(g, c.squad) : null, s = c.squad ? known(g, p, c.squad) : null, lent = real && real.lent === p;
  if (ONLY[c.type] && pl.faction !== ONLY[c.type] && !(c.type === 'flag' && pl.faction === 'fall') && !(c.type === 'recall' && waits(pl, c)) && !lent && !(M && M.may[c.type])) return no('faction');
  if (c.squad && !s) return no(pl.know.squads[c.squad] ? 'notYours' : 'noSquad'); if (s && (real.ai || real.asleep)) return no('off');
  switch (c.type) {
    case 'buy': {
      const U = UNITS[c.unit]; if (!g.opt.buy || !U || !(ROSTER[pl.faction].includes(c.unit) || (c.unit === 'flagship' && pl.faction === 'man'))) return no('off');
      if (c.unit === 'flagship' && (Object.values(pl.know.squads).some((q) => q.p === p && q.unit === 'flagship') || pl.born.some((q) => q.unit === 'flagship') || queued(pl).some((q) => q.unit === 'flagship'))) return no('busy');
      const full = c.unit !== 'flagship' && U.cost > roomKnown(g, p); if (full && queued(pl, true).length >= ECON.reserve) return no('cap', { cost: U.cost }); if (!full && queued(pl).length >= ECON.queue) return no('queue');
      if (full) return pl.money < U.cost * 100 ? no('money', { cost: U.cost }) : { ok: true, cost: U.cost, reserve: true, eta: homeWay(g, p) }; // paid now, built when there is room
      return pl.money < U.cost * 100 ? no('money', { cost: U.cost }) : { ok: true, cost: U.cost, eta: homeWay(g, p) };
    }
    case 'cancel': { const q = queued(pl, c.reserve)[c.i || 0]; return !q ? no('noTarget') : pl.mail.some((m) => m.type === 'cancel' && m.k === q.k) ? no('busy') : { ok: true, eta: homeWay(g, p) }; }
    case 'winch': case 'fling': {
      if (c.type === 'fling' && mine(pl, c.star)) return flingOwn(g, pl, c);
      if (c.type === 'fling' && !num(c.x, c.y)) return no('noTarget');
      if (!g.opt.winch) return no('off'); const w = starOf(g, c.star), k = pl.know, m = k.seen[c.star]; if (!w || !m || k.in[w.id]) return no('noTarget'); if (m.st === 'falling') return no('early');
      if ((m.by === p && m.on && roped(g, p, w.id)) || k.sent[w.id]) return no('busy'); if (lineCount(g, p) >= linesKnown(g, p)) return no('lines');
      const cost = c.type === 'fling' || m.by === p || (w.roped && m.by < 0) || w.land ? 0 : WINCH.cost * w.mass; // what fell in by itself costs nothing but the squad
      if (pl.money < cost * 100) return no('money', { cost });
      const id = guardFor(g, p, c), q = id && k.squads[id]; if (!q || q.unit === 'flagship') return no('noSquad'); if (dist(q.x, q.y, m.x, m.y) > reachOf(pl.faction)) return no('tooFar');
      return q.st === 'fly' ? no('busy') : { ok: true, cost, eta: etaTo(g, p, squadOf(g, id)), squad: id };
    }
    case 'bind': { const b = (pl.know.bound || {})[c.star] - t; if (!g.opt.tide || !TIDE.bind) return no('off'); if (!mine(pl, c.star) || !(b > homeWay(g, p) + TIDE.wind)) return no('noTarget'); if ((pl.winding && pl.winding.until > t) || pl.flings[c.star]) return no('busy'); const cost = bindCost(pl.binds || 0, starOf(g, c.star).mass, b); return pl.money < cost * 100 ? no('money', { cost }) : { ok: true, cost, eta: homeWay(g, p) }; }
    case 'room': { const cost = g.opt.tide ? roomCost(pl.steps || 0) : 0; return !cost ? no('off') : pl.money < cost * 100 ? no('money', { cost }) : { ok: true, cost, eta: homeWay(g, p) }; }
    case 'unfling': return !pl.flings[c.star] ? no('noTarget') : pl.mail.some((m) => m.type === 'unfling' && m.star === c.star) ? no('busy') : { ok: true, eta: homeWay(g, p) };
    case 'pledge': {
      const k = pl.know, w = starOf(g, c.star); if (g.opt.pledge === false || !PLEDGE.roads[pl.faction].includes(c.road)) return no('off'); if (k.sworn || pl.pledgeNext) return no('cooldown'); if (!w || !mine(pl, c.star) || w.mass < PLEDGE.mass) return no('noTarget');
      if (pl.flings[c.star]) return no('busy'); return k.stars[p].reduce((a, id) => a + starOf(g, id).mass, 0) < PLEDGE.from ? no('early') : { ok: true, eta: delay(eyeOf(g, p), g.cores[p]) };
    }
    case 'leave': return c.on === false ? (pl.leaveSaid.on ? { ok: true, eta: homeWay(g, p) } : no('off')) : pl.leaveSaid.on ? no('busy') : pl.leaveWait > t ? no('cooldown') : g.opt.leave === false ? no('off') : g.tick < LEAVE.from ? no('early') : { ok: true, eta: homeWay(g, p) };
    case 'rally': return c.x === null || c.x === undefined || num(c.x, c.y) ? { ok: true } : no('noTarget');
    case 'escort': return { ok: true };
    case 'care': return s || c.squad === undefined ? { ok: true } : no('noSquad');
    case 'stand': { if (pl.stood) return no('cooldown'); if (pl.standAt) return no('busy'); if (g.opt.stand === false) return no('off'); const h = seenAt(g, g.cores[p].id, eyeOf(g, p)); return h && (h.held === undefined ? h.grip : h.held) * 100 <= h.max * STAND.grip ? { ok: true, eta: delay(eyeOf(g, p), g.cores[p]) } : no('early'); }
    case 'ceasefire': return no('off'); // only a mission makes peace; it would hold everywhere at once
    case 'answer': return M ? { ok: true } : no('off');
    case 'move': if (!num(c.x, c.y) || (c.then && !THEN.includes(c.then)) || (c.then2 && !THEN.includes(c.then2))) return no('noTarget'); if (c.then2 && pl.know.road !== 'double') return no('off'); if (c.squads) return c.squads.some((id) => known(g, p, id)) ? { ok: true } : no('noSquad'); return s ? { ok: true, eta: etaTo(g, p, real) } : no('noSquad');
    case 'recall': if (c.squads) return c.squads.some((id) => known(g, p, id)) ? { ok: true } : no('noSquad'); return s ? { ok: true, eta: etaTo(g, p, real) } : no('noSquad');
    case 'retreat': return s ? { ok: true, eta: etaTo(g, p, real) } : no('noSquad');
    case 'ability': return !s || s.unit !== 'frigate' ? no('noTarget') : s.abAt > t ? no('cooldown') : { ok: true, eta: etaTo(g, p, real) };
    case 'flag': { const f = pl.flag; if (f.at) return no('busy'); if (!c.squad) return f.sq ? { ok: true } : no('busy'); if (pl.faction === 'fall' && s.unit !== 'anchor') return no('noTarget'); if (s.st === 'fly') return no('busy'); return f.sq === c.squad ? no('busy') : { ok: true, eta: boarding(g, p, c.squad) }; }
    case 'ignite': if (!num(c.x, c.y)) return no('noTarget'); if (pl.lampAt > g.tick) return no('cooldown'); return pl.know.stars[p].filter((id) => starOf(g, id).kind === 'iron' && !pl.flings[id] && pl.know.pledge[id] === undefined).length < LAMP.need ? no('light') : { ok: true, eta: homeWay(g, p) };
    case 'will': if (!num(c.x, c.y, c.r) || !ACTS.includes(c.act) || c.r <= 0) return no('noTarget'); if (pl.will && (pl.will2 || pl.know.road !== 'twin')) return no('thinking'); { const w = pl.will || pl.will2; if (w && Math.max(w.r, c.r) > PLEDGE.circle) return no('thinking'); } return inCircle(g, p, c).length ? { ok: true, eta: willDelay(c.r, gap(eyeOf(g, p), c)) } : no('noSquad');
    case 'unwill': return pl.will || pl.will2 ? { ok: true } : no('off');
    case 'launch': {
      if (c.vx === undefined && !c.shell) { // a place instead of a throw: the way there is found by itself, with a stop if need be (relay.js)
        if (!num(c.x, c.y) || dist(c.x, c.y, 0, 0) > radiusAt(t + g.clock)) return no('noTarget'); const L = throwable(g, p, c); if (!L.length) return no('noSquad');
        if (L.every((id) => dist(pl.know.squads[id].x, pl.know.squads[id].y, c.x, c.y) < SPOT)) return no('tooFar', { near: true });
        const can = (id) => { const q = pl.know.squads[id]; return pl.relays.some((r) => r.sq.some((z) => z.id === id)) || (q.st !== 'fly' && !casting(pl, id) && rested(pl, q, squadOf(g, id), t)); };
        if (!L.some(can)) return no(L.some((id) => pl.know.squads[id].st !== 'fly' && !casting(pl, id)) ? 'cooldown' : 'busy');
        return { ok: true, eta: etaTo(g, p, squadOf(g, L[0])), squads: L, relay: L.some((id) => dist(pl.know.squads[id].x, pl.know.squads[id].y, c.x, c.y) > THROW.reach) };
      }
      if (!s) return no('noSquad'); if (!num(c.vx, c.vy, c.ticks)) return no('noTarget'); if (c.shell) { if (pl.know.road !== 'shell') return no('off'); if (pl.shellAt > t) return no('cooldown'); if (pl.money < PLEDGE.shell.cost * 100) return no('money', { cost: PLEDGE.shell.cost }); } if (s.st === 'fly' || casting(pl, c.squad)) return no('busy'); if (!c.shell && (s.landAt || -999) + THROW.rest > t && !(pl.know.road === 'again' && (s.againAt || 0) <= t)) return no('cooldown');
      const v = Math.sqrt(c.vx * c.vx + c.vy * c.vy) / 16; if (v > THROW.max * 1.4 || hangs(c.vx, c.vy, c.ticks) || c.ticks < THROW.minTicks || c.ticks > THROW.maxTicks || v * c.ticks > THROW.reach * 1.1) return no('tooFar'); if (v < THROW.min * 0.7) { const T = trace(skyOf(g, pl, c.squad, s), c); if (!T || dist(T.x, T.y, s.x, s.y) < SPOT / 2) return no('tooFar', { near: true }); } // near: it would come down where it stands
      return { ok: true, eta: etaTo(g, p, real) };
    }
    default: return no('off');
  }
}
// every order there is, and by what way it goes. Nothing it does may show anywhere before light from the mind (view.eye) can have been there: tests/sim.test.mjs goes through this list
export const COMMANDS = {
  buy: 'home', cancel: 'home', leave: 'home', unfling: 'home', bind: 'home', room: 'home', stand: 'home', pledge: 'home', rally: 'home', ignite: 'home, then the stars fly from the core to the place',
  fling: 'home for a star at the core, else to the squad beside it', winch: 'squad', move: 'squad', retreat: 'squad', recall: 'squad', ability: 'squad', launch: 'squad', care: 'squad, and home for those still to be built',
  flag: 'the mind itself goes, 3 s and the way of the light', escort: 'mind: the squad that carries the flag', will: 'circle', unwill: 'circle, whoever it does not reach in time still acts', ceasefire: 'mission only', answer: 'mission only',
};
const OTHER = { launch: 1, winch: 1, fling: 1, move: 1, retreat: 1, recall: 1 }; // orders that end what was still to come of a throw with a stop
export function apply(g, p, c, free = false, auto = false) { // free = by a mission: at once, no light, no cost. auto = the next leg of such a throw
  const pl = g.players[p], r = free ? { ok: true } : canDo(g, p, c);
  if (!r.ok) { emit(g, 'rejected', { cmd: c.type, reason: r.reason, squad: c.squad || 0 }, p); return false; }
  if (pl.gone) return false; // his core has fallen, he will hear of it when its light comes
  const t = g.tick; if (!free && !auto) pl.orders++;
  if (!free && !auto && OTHER[c.type] && !c.shell) for (const id of c.squads || [c.squad || r.squad]) if (c.type === 'launch') pl.casts[id] = goalOf(g, p, id, c); else delete pl.casts[id];
  if (!free && !auto && c.type === 'launch' && r.squads) { setRelay(g, pl, r.squads, c); return true; }
  if (!auto && OTHER[c.type]) { const ids = c.squads || [c.squad || r.squad], was = !free && c.type === 'recall' && pl.faction === 'fall' ? ids.filter((id) => waits(pl, { squad: id })) : null; if (!c.shell) dropRelay(pl, ids); if (was) { for (const id of was) emit(g, 'recalled', { squad: id, late: false, x: pl.know.squads[id].x, y: pl.know.squads[id].y }, p); return true; } } // what has not been sent needs no light to be taken back
  switch (c.type) {
    case 'buy': pl.money -= UNITS[c.unit].cost * 100; post(g, p, { type: 'buy', k: ++pl.items, unit: c.unit, paid: UNITS[c.unit].cost * 100, reserve: !!r.reserve }, free); break;
    case 'cancel': { const q = queued(pl, c.reserve)[c.i || 0]; if (q) post(g, p, { type: 'cancel', k: q.k }, free); break; } // the price comes back when it has been stopped
    case 'pledge': pl.pledgeNext = { star: c.star, road: c.road, t: t + (free ? 0 : homeWay(g, p)) }; break;
    case 'bind': { const paid = r.cost * 100; pl.money -= paid; pl.binds = (pl.binds || 0) + 1; pl.winding = { star: c.star, until: post(g, p, { type: 'bind', star: c.star, paid }) + TIDE.wind }; break; } // one at a time
    case 'room': pl.money -= r.cost * 100; pl.steps = (pl.steps || 0) + 1; post(g, p, { type: 'room' }, free); break;
    case 'unfling': post(g, p, { type: 'unfling', star: c.star }, free); break;
    case 'leave': { const on = c.on !== false; pl.leaveWait = t + LEAVE.again; pl.leaveSaid = { on, at: post(g, p, { type: 'leave', on }, free) }; break; }
    case 'rally': pl.rallyNext = { t: t + (free ? 0 : homeWay(g, p)), at: num(c.x, c.y) ? { x: Math.round(c.x), y: Math.round(c.y) } : null }; break;
    case 'escort': pl.escort = c.on !== false; break;
    case 'care': if (c.squad === undefined) { pl.care = c.on !== false; post(g, p, { type: 'care', on: pl.care }, free); for (const id in pl.know.squads) if (known(g, p, id)) sendOrder(g, squadOf(g, id), { type: 'care', on: pl.care }, p); } else sendOrder(g, squadOf(g, c.squad), { type: 'care', on: c.on !== false }, p); break;
    case 'stand': { const d = free ? 0 : homeWay(g, p); if (!d) stand(g, p); else pl.standAt = t + d; break; } // the order has to reach the core
    case 'ceasefire': { pl.ceasefire = c.on !== false; const h = g.cores[p]; emit(g, 'truce', { owner: p, on: pl.ceasefire, x: h.x, y: h.y }, 'all'); break; }
    case 'answer': g.mission.flags[c.id] = 1; if (g.mission.ask) { g.mission.flags[g.mission.ask.id] = c.id; g.mission.ask = null; } emit(g, 'answered', { id: c.id }, p); break;
    case 'flag': pl.flag.to = c.squad || -1; pl.flag.at = t + (c.squad ? boarding(g, p, c.squad) : FLAG.board + delay(eyeOf(g, p), g.cores[p])); emit(g, 'flagMoving', { squad: c.squad || null, at: pl.flag.at }, p); break;
    case 'ignite': pl.lampAt = t + LAMP.cd; post(g, p, { type: 'ignite', x: Math.round(c.x), y: Math.round(c.y), free: !!free }, free); break;
    case 'will': think(g, p, { act: c.act, x: Math.round(c.x), y: Math.round(c.y), r: Math.round(c.r), tx: Math.round(c.tx === undefined ? c.x : c.tx), ty: Math.round(c.ty === undefined ? c.y : c.ty) }); break;
    case 'unwill': unthink(g, p, (c.i === 1 && pl.will2) || !pl.will ? 'will2' : 'will'); break;
    case 'fling': if (pl.pulled.some((z) => z.id === c.star) || (!free && mine(pl, c.star))) { const cost = free ? 0 : FLING.cost * starOf(g, c.star).mass * 100; pl.money -= cost; pl.flings[c.star] = FLING.time + post(g, p, { type: 'fling', star: c.star, x: Math.round(c.x), y: Math.round(c.y), paid: cost }, free); break; }
    // falls through: a star that still lies on the field is thrown out by the squad at it
    case 'winch': {
      const out = c.type === 'fling' ? { x: Math.round(c.x), y: Math.round(c.y) } : null, id = free ? (c.squad || guardFor(g, p, c)) : r.squad, s = id && squadOf(g, id); if (!s) break; if (free) { deliver(g, s, { type: 'winch', star: c.star, paid: 0, out }); s.gratis = true; break; }
      const paid = r.cost * 100; pl.money -= paid; pl.know.sent[c.star] = { sq: id, t }; sendOrder(g, s, { type: 'winch', star: c.star, paid, out }, p); break;
    }
    case 'move': {
      const L = (c.squads || [c.squad]).map((id) => (free ? squadOf(g, id) : known(g, p, id) && !squadOf(g, id).ai && squadOf(g, id))).filter(Boolean), at = L.map((q) => (free ? q : known(g, p, q.id))); let mx = 0, my = 0; for (const q of at) { mx += q.x; my += q.y; } mx = idiv(mx, L.length); my = idiv(my, L.length);
      const side = c.then === 'surround' ? sidesOf(at, c.x, c.y) : {}, cl = (v) => (L.length > 1 ? Math.max(-D(3), Math.min(D(3), v)) : 0);
      L.forEach((q, i) => { const cmd = { type: 'move', x: Math.round(c.x + cl(at[i].x - mx)), y: Math.round(c.y + cl(at[i].y - my)), then: c.then || at[i].then, then2: c.then2 || '', side: side[q.id] || 0, ax: mx, ay: my }; if (free) deliver(g, q, cmd); else sendOrder(g, q, cmd, p); }); break;
    }
    case 'recall': for (const id of c.squads || [c.squad]) { const q = squadOf(g, id); if (q && (free || known(g, p, id))) { if (free) deliver(g, q, { type: 'recall' }); else { delete pl.know.sent[Object.keys(pl.know.sent).find((w) => pl.know.sent[w].sq === id)]; sendOrder(g, q, { type: 'recall' }, p); } } } break;
    case 'retreat': case 'ability': case 'launch': { const s = squadOf(g, c.squad); if (free) deliver(g, s, c); else { if (c.shell) { pl.money -= PLEDGE.shell.cost * 100; pl.shellAt = t + PLEDGE.shell.wait; } const k = pl.know.squads[c.squad]; sendOrder(g, s, { ...c, ...(c.type === 'launch' && { key: k && k.landAt !== undefined ? k.landAt : -1, later: !!(auto && c.later) }), ...(c.shell && { paid: PLEDGE.shell.cost * 100 }) }, p); } break; }
    default:
  }
  return true;
}
// where a throw is meant to come down, as far as he knows. from = the tick from which on that place drifts with the field
function goalOf(g, p, id, c) {
  if (c.vx === undefined) return { x: Math.round(c.x), y: Math.round(c.y), from: 0 }; const pl = g.players[p], k = known(g, p, id), v = skyOf(g, pl, id, k); v.squads[0].eta = etaTo(g, p, squadOf(g, id)); const T = trace(v, { ...c, squad: id }); return { x: T.x, y: T.y, from: g.tick + Math.ceil(T.wait + T.ticks) };
}
const boarding = (g, p, id) => FLAG.board + delay(eyeOf(g, p), g.players[p].know.squads[id] || squadOf(g, id));
export function lost(g, f, s) { if (f.cmd.paid) giveBack(g, s || f, f.cmd.paid, f.p); } // an order that found nobody
export function deliver(g, s, c) { // the light has arrived
  if (c.late) { s.sick = false; if (s.hp * 100 < hpMaxOf(s) * AUTO.low) s.bid = true; emit(g, 'orderLate', { squad: s.id, x: s.x, y: s.y }, { p: c.late.p }); return; } // it has thrown itself since the order was given: that throw would start from the wrong place. Its owner hears of it and the way is found anew (relay.js)
  if (c.type === 'care') { s.care = c.on; return; } if (c.type === 'launch' && c.shell) { shell(g, s, c); return; }
  s.sick = false; if (c.type !== 'ability') s.then2 = ''; if (s.hp * 100 < hpMaxOf(s) * AUTO.low) s.bid = true; /* whoever is sent by hand although he is hurt, goes */ if (s.unit === 'flagship' && c.type === 'move') g.players[s.p].escort = false;
  if (c.type === 'recall') { // take back the last order: whoever still carries it out stops and holds. A fight that has begun goes on
    const o = s.ord, w = s.star && starOf(g, s.star), late = !!s.trig || s.st === 'fight' || s.st === 'hook' || !o || o.type === 'hold' || o.type === 'back';
    if (!late) { if (o.paid) { giveBack(g, s, o.paid, s.p); o.paid = 0; } if (w && w.sq === s.id) letGo(g, w, 'recalled'); s.star = 0; s.ord = { type: 'hold', x: s.x, y: s.y }; s.home = { x: s.x, y: s.y }; }
    emit(g, 'recalled', { squad: s.id, late: !!late, x: s.x, y: s.y }, { p: s.lent === undefined ? s.p : s.lent }); return;
  }
  if (s.ord && s.ord.paid && c.type !== 'ability') { giveBack(g, s, s.ord.paid, s.p); s.ord.paid = 0; }
  if (c.type !== 'ability') { const w = s.star && starOf(g, s.star); if (w && w.sq === s.id && c.star !== w.id) letGo(g, w, 'ordered'); s.star = 0; s.trig = 0; s.home = { x: s.x, y: s.y }; }
  if (c.type === 'move') { s.ord = { type: 'go', x: c.x, y: c.y }; s.then = c.then || s.then; s.side = c.side || 0; s.ax = c.ax || 0; s.ay = c.ay || 0; s.then2 = c.then2 || ''; s.hp0 = s.hp; depart(g, s); }
  if (c.type === 'retreat') { const e = eyeOf(g, s.p), h = e.squad && e.squad !== s.id ? e : g.cores[s.p] || e; s.ord = { type: 'back', x: h.x + (s.id % 3 - 1) * 300, y: h.y + (s.id % 2 ? 300 : -300) }; }
  if (c.type === 'ability') { screenUp(g, s); }
  if (c.type === 'winch') { s.gratis = false; const at = g.players[s.p] && g.players[s.p].know.seen[c.star] || s; s.ord = { type: 'winch', star: c.star, x: at.x, y: at.y, paid: c.paid || 0, out: c.out || null }; s.star = c.star; }
  if (c.type === 'launch') { if ((s.landAt || -999) + THROW.rest > g.tick) s.againAt = g.tick + PLEDGE.again; launch(g, s, c); } // thrown again before it has rested
}
