// The light rule. You are somewhere: your flag flies on the core or on one of your squads. An order to a squad is a
// ring of light that leaves the flag at 1 cell per tick (20 cells/s); the squad obeys when the ring touches it.
// Orders already given are never overtaken by later ones. A squad out of link is told by boat: the same way at the same
// speed plus 2 s, 6 s at most. It always goes and always arrives; a newer order of the same sort takes its place.
import { LIGHT, FACTION_ABILITIES, S, D } from './data.js';
import { squadOf, structOf, emit, dist, idiv, asleep } from './core.js';

export const BOAT = { extra: S(2), max: S(6) };
export const SILENT = S(3); // no order leaves for this long after the flagship died; those given meanwhile wait and then go

export const FLAG_R = D(8); // everybody this close to the flagship is in contact: you are standing there

export const newFlag = () => ({ sq: 0, to: 0, at: 0, silent: 0 }); // to: 0 = not moving, -1 = to the core, else squad id
export const flagShip = (g, p) => { const id = g.opt.light ? g.players[p].flag.sq : 0; return id ? squadOf(g, id) : null; };
export function flagPos(g, p) { return flagShip(g, p) || structOf(g, g.players[p].core); }

const OWN = new Set(['move', 'retreat', 'stance', 'focusFire', 'ability', 'load', 'tideOrder', 'steady', 'keep', 'tow', 'untow']);
const facId = (g, p, c) => { const F = FACTION_ABILITIES[g.players[p].faction][c.slot]; return F ? F.id : ''; };
// the squad an order has to travel to, or null when it goes to no single squad
export function addressee(g, p, c) {
  if (OWN.has(c.type)) return squadOf(g, c.squad);
  if (c.type === 'land' || c.type === 'pickup') return squadOf(g, c.transport);
  if (c.type === 'buildRelay' && c.squad !== undefined) return squadOf(g, c.squad);
  if (c.type === 'faction') { const id = facId(g, p, c); if (id === 'sling' || id === 'sacrifice') return squadOf(g, c.squad); }
  return null;
}
const GAG = new Set(['strike', 'scout']);
export const gagged = (g, p, c) => !!g.opt.light && g.players[p].flag.silent > g.tick && GAG.has(c.type);
export const waiting = (g, id, type) => g.flights.some((f) => f.sq === id && (!type || f.cmd.type === type));
// orders that take each other's place while the boat is under way
const sort = (c) => (['stance', 'ability', 'steady', 'tideOrder', 'buildRelay', 'faction'].includes(c.type) ? c.type : 'go');

const way = (o, at) => Math.min(LIGHT.max, idiv(dist(o.x, o.y, at.x, at.y) + LIGHT.speed - 1, LIGHT.speed));
const leaves = (g, p) => Math.max(g.tick, g.opt.light ? g.players[p].flag.silent : 0);
const boatTime = (g, p, sq) => Math.min(BOAT.max, way(flagPos(g, p), sq.known) + BOAT.extra);
// ticks until an order sent now would arrive (0 for the flag squad)
export function etaOf(g, p, sq, kind = 'go') {
  if (!sq || (!g.opt.light && sq.linked)) return 0;
  const from = leaves(g, p) - g.tick; let e = from + (sq.linked ? way(flagPos(g, p), sq) : boatTime(g, p, sq));
  for (const f of g.flights) if (f.sq === sq.id && !(f.boat && sort(f.cmd) === kind)) e = Math.max(e, arrival(g, f) - g.tick);
  return e;
}
export const etaFor = (g, p, sq, c) => etaOf(g, p, sq, sort(c));
export function arrival(g, f) { // best guess: moves a little while the squad moves. A boat keeps its hour
  const sq = squadOf(g, f.sq); if (!sq) return g.tick;
  return Math.max(g.tick, f.boat || f.t0 + way(f, sq.linked ? sq : sq.known));
}
export function sendLight(g, sq, cmd) {
  const p = sq.p, o = flagPos(g, p), boat = !sq.linked, eta = etaFor(g, p, sq, cmd), t0 = leaves(g, p);
  for (const f of g.flights) if (f.boat && f.sq === sq.id && sort(f.cmd) === sort(cmd)) recall(g, f);
  g.flights = g.flights.filter((f) => !f.back);
  const f = { id: 60000 * (p + 1) + (++g.players[p].flSeq), p, sq: sq.id, x: o.x, y: o.y, t0, cmd, boat: boat ? t0 + boatTime(g, p, sq) : 0, back: false };
  g.flights.push(f);
  if (eta > 0) emit(g, 'orderSent', { id: f.id, squad: sq.id, kind: cmd.type, x: o.x, y: o.y, eta, boat }, p);
}
function recall(g, f) { // replaced under way: whatever was paid at the tap comes back
  f.back = true; const pl = g.players[f.p];
  if (f.cmd.type === 'faction') pl.fac[f.cmd.slot].at = g.tick;
  if (f.cmd.paid) refund(g, f);
}
export function refund(g, f) { const l = g.players[f.p].lanes; for (const k in f.cmd.paid) l[k] += f.cmd.paid[k]; }
export function updateFlights(g, deliver) {
  if (!g.flights.length) return;
  const held = new Set(), rest = [], now = [];
  for (const f of g.flights) {
    const sq = squadOf(g, f.sq);
    if (!sq) { if (f.cmd.paid) refund(g, f); continue; }
    const run = g.tick - f.t0, there = f.boat ? g.tick >= f.boat : !g.opt.light || run >= LIGHT.max || dist(f.x, f.y, sq.x, sq.y) <= run * LIGHT.speed;
    if (held.has(f.sq) || !there || (asleep(g, sq) && !sq.dead)) // whatever arrives while they sleep lies there until they wake
      { held.add(f.sq); rest.push(f); } else now.push(f);
  }
  g.flights = rest;
  for (const f of now) {
    const sq = squadOf(g, f.sq); if (!sq) continue;
    if (sq.dead) { if (f.cmd.paid) refund(g, f); if (f.boat) emit(g, 'courierLost', { squad: sq.id, x: sq.known.x, y: sq.known.y }, f.p); continue; } // the boat finds wrecks
    if (g.tick > f.t0) emit(g, 'orderHere', { id: f.id, squad: f.sq, kind: f.cmd.type, x: sq.known.x, y: sq.known.y, boat: !!f.boat }, f.p);
    deliver(g, sq, f.cmd, f);
  }
}
export function courierView(g, id) { // the last boat under way to this squad
  let b = null; for (const f of g.flights) if (f.sq === id && f.boat) b = f;
  if (!b) return null; const sq = squadOf(g, id);
  return { x0: b.x, y0: b.y, x: sq.known.x, y: sq.known.y, t0: b.t0, t1: b.boat, kind: b.cmd.type };
}

// ---------------------------------------------------------------- the flag
export function moveFlag(g, p, id) { const f = g.players[p].flag; const sq = id ? squadOf(g, id) : null; f.to = id || -1; f.at = leaves(g, p) + LIGHT.board + (sq && !sq.linked ? boatTime(g, p, sq) : 0); emit(g, 'flagMoving', { squad: id || null, at: f.at }, p); }
export function putFlag(g, p, id) { const f = g.players[p].flag; f.sq = id || 0; f.to = 0; f.at = 0; } // at once, for missions
export function updateFlag(g) {
  if (!g.opt.light) return;
  for (const pl of g.players) {
    const f = pl.flag, p = pl.i, gone = (id) => { const s = squadOf(g, id); return !s || s.dead; };
    if (f.sq && gone(f.sq)) {
      const id = f.sq, c = structOf(g, pl.core); f.sq = 0; f.to = 0; f.at = 0; f.silent = g.tick + SILENT;
      emit(g, 'flagLost', { squad: id, silentUntil: f.silent, x: c.x, y: c.y }, p); continue;
    }
    if (!f.at) continue;
    const T = f.to > 0 ? squadOf(g, f.to) : null; // a death nobody has heard of shows only when the boat gets there
    if (f.to > 0 && (!T || (T.dead && g.tick >= f.at))) { f.to = 0; f.at = 0; emit(g, 'flagStay', { squad: f.sq || null }, p); continue; }
    if (g.tick < f.at) continue;
    f.sq = f.to > 0 ? f.to : 0; f.to = 0; f.at = 0;
    const o = flagPos(g, p); emit(g, 'flagSet', { squad: f.sq || null, x: o.x, y: o.y }, p);
  }
}
export function flagView(g, p) {
  const f = g.players[p].flag, o = flagPos(g, p);
  return { squad: f.sq || null, x: o.x, y: o.y, movingUntil: f.at, silentUntil: f.silent > g.tick ? f.silent : 0, to: f.at ? (f.to > 0 ? f.to : null) : undefined, r: f.sq ? FLAG_R : 0, on: !!g.opt.light };
}
export function ordersView(g, p) {
  const last = new Map(), out = [];
  for (const f of g.flights) {
    if (f.p !== p) continue;
    const sq = squadOf(g, f.sq); if (!sq) continue;
    const at = sq.linked ? sq : sq.known, t1 = Math.max(arrival(g, f), last.get(f.sq) || 0); last.set(f.sq, t1);
    out.push({ id: f.id, squad: f.sq, x0: f.x, y0: f.y, x1: at.x, y1: at.y, t0: f.t0, t1, r: Math.max(0, g.tick - f.t0) * LIGHT.speed, boat: !!f.boat, kind: f.cmd.type === 'faction' ? facId(g, p, f.cmd) : f.cmd.type });
  }
  return out;
}
