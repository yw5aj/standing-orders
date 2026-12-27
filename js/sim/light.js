// Light. What was seen (history), what is told (events), what is ordered (rings). All of it at LIGHT units per tick.
import { LIGHT, UNITS, CORE, FLAG, D } from './data.js';
import { squadOf, emit, looks, near } from './core.js';
import { idiv } from './fx.js';

export const EVERY = 4, KEEP = 72; // one picture every 4 ticks, 14 s of them
export const delay = (a, b) => Math.ceil(Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2) / LIGHT);

export function eyeOf(g, p) {
  const pl = g.players[p], c = g.cores[p];
  if (pl.faction === 'man' && pl.flag.sq) { const s = squadOf(g, pl.flag.sq); if (s && !s.dead) return { x: s.x, y: s.y, squad: s.id }; }
  if (pl.faction === 'slow') { let n = 0, x = 0, y = 0; for (const s of g.squads) if (s.p === p && !s.dead) { x += s.x; y += s.y; n++; } if (n) return { x: idiv(x, n), y: idiv(y, n), squad: null }; }
  return { x: c.x, y: c.y, squad: null };
}
export function updateEyes(g) { // circles each player sees into, every 4 ticks
  for (const pl of g.players) {
    const L = g.eyes[pl.i]; L.length = 0;
    for (const s of g.squads) if (s.p === pl.i && !s.dead) L.push({ x: s.x, y: s.y, r: s.fly ? D(4) : UNITS[s.unit].sight });
    const c = g.cores[pl.i]; if (!c.out) L.push({ x: c.x, y: c.y, r: CORE.sight });
    for (const z of g.zones) if (z.kind === 'lamp' && z.t0 <= g.tick && z.t1 > g.tick) L.push({ x: z.x, y: z.y, r: z.r });
    for (const e of pl.reveal) if (e.until > g.tick) L.push({ x: e.x, y: e.y, r: e.r });
  }
}
const maskAt = (g, x, y, own) => { let m = own >= 0 && own < g.players.length ? 1 << own : 0; for (const pl of g.players) if (!(m >> pl.i & 1) && looks(g, pl.i, x, y)) m |= 1 << pl.i; return m; };
function put(g, id, snap) { let L = g._hist.get(id); if (!L) g._hist.set(id, L = []); L.push(snap); if (L.length > KEEP) L.shift(); }
export function record(g) {
  const t = g.tick;
  for (const s of g.squads) {
    if (s.dead) { if (!s.gone) { s.gone = true; put(g, s.id, { t, x: s.x, y: s.y, dead: true, p: s.p, m: maskAt(g, s.x, s.y, s.p) }); } continue; }
    const fx = (s.screen > t ? 1 : 0) | (s.close > t ? 2 : 0) | (s.slow > t || s.held > t ? 4 : 0) | (s.pin > t ? 8 : 0) | (s.think ? 16 : 0) | (lit(g, s) ? 32 : 0) | (s.sync > t ? 64 : 0);
    const c = Math.abs(s.x) < D(6) && Math.abs(s.y) < D(6) ? 7 : 0; // under the lamp everybody sees you
    put(g, s.id, { t, p: s.p, unit: s.unit, n: s.n, hp: s.hp, x: s.x, y: s.y, face: s.face, st: s.fly ? 'fly' : s.st, fx, fly: s.fly ? { vx: s.fly.vx, vy: s.fly.vy } : null, m: maskAt(g, s.x, s.y, s.p) | c });
  }
  for (const s of g.stars) {
    if (s.st === 'gone') { if (!s.told) { s.told = true; put(g, s.id, { t, x: s.x, y: s.y, st: 'gone', m: 7 }); } continue; }
    if (s.st === 'core' && s.told) continue;
    if (s.st === 'core') s.told = true; else s.told = false;
    put(g, s.id, { t, x: s.x, y: s.y, st: s.st, by: s.by, prog: s.prog, vx: s.vx || 0, vy: s.vy || 0, m: s.st === 'core' || s.st === 'fling' ? 7 : maskAt(g, s.x, s.y, s.by) });
  }
  for (const c of g.cores) put(g, c.id, { t, x: c.x, y: c.y, grip: c.grip, max: c.max, hooks: c.hooks.map((h) => ({ ...h })), out: c.out, leaveAt: g.players[c.p].leaveAt, m: 7 });
}
const lit = (g, s) => g.zones.some((z) => z.kind === 'lamp' && z.t0 <= g.tick && z.t1 > g.tick && near(z, s, z.r));
// the newest picture of a thing whose light has reached the eye
export function seenAt(g, id, eye) {
  const L = g._hist.get(id); if (!L) return null;
  for (let i = L.length - 1; i >= 0; i--) { const s = L[i], run = (g.tick - s.t) * LIGHT, x = s.x - eye.x, y = s.y - eye.y; if (x * x + y * y <= run * run || !g.opt.light) return s; }
  return null;
}
export function deliverEvents(g) {
  const rest = [];
  const eye = g.players.map((q) => eyeOf(g, q.i));
  for (const q of g.pend) {
    for (let p = 0; p < g.players.length; p++) if (q.mask >> p & 1) {
      const run = (g.tick - q.e.tick) * LIGHT, x = q.x - eye[p].x, y = q.y - eye[p].y;
      if (!g.opt.light || x === undefined || q.x === undefined || x * x + y * y <= run * run) { q.mask &= ~(1 << p); g.inbox[p].push({ ...q.e }); learn(g, p, q.e); }
    }
    if (q.mask) rest.push(q);
  }
  g.pend = rest;
}
export function learn(g, p, e) { // what a player now knows for good
  const k = g.players[p].know; if (e.type === 'starIn' || e.type === 'starOut' || e.type === 'coreOut' || e.type === 'starTorn') g.fresh = true;
  if (e.type === 'starIn') { for (const L of k.stars) { const i = L.indexOf(e.star); if (i >= 0) L.splice(i, 1); } k.log.push({ t: e.tick, dm: e.mass }); if (!k.stars[e.owner].includes(e.star)) k.stars[e.owner].push(e.star); k.in[e.star] = 1; }
  if (e.type === 'flingStart') k.fling[e.star] = 1;
  if (e.type === 'starOut') { delete k.fling[e.star]; k.log.push({ t: e.tick, dm: -e.mass }); for (const L of k.stars) { const i = L.indexOf(e.star); if (i >= 0) L.splice(i, 1); } k.in[e.star] = 1; }
  if (e.type === 'starTorn') { delete k.fling[e.star]; k.log.push({ t: e.tick, dm: -e.mass }); for (const L of k.stars) { const i = L.indexOf(e.star); if (i >= 0) L.splice(i, 1); } delete k.in[e.star]; k.seen[e.star] = { t: e.tick, x: e.x, y: e.y, st: 'free', by: -1, prog: 0 }; }
  if (e.type === 'coreOut') { k.log.push({ t: e.tick, dm: -e.mass }); k.out[e.owner] = 1; k.stars[e.owner] = []; }
}
// ---- orders
export function etaTo(g, p, s) {
  const pl = g.players[p]; if (!g.opt.light) return 0;
  let e = delay(eyeOf(g, p), s) + (pl.flag.silent > g.tick ? pl.flag.silent - g.tick : 0);
  for (const f of g.flights) if (f.sq === s.id) e = Math.max(e, f.t0 + delay(f, s) - g.tick);
  return e;
}
export function sendOrder(g, s, cmd, p = s.p) {
  const o = eyeOf(g, p), eta = etaTo(g, p, s), t0 = Math.max(g.tick, g.players[p].flag.silent);
  const f = { id: ++g.seq, p, sq: s.id, x: o.x, y: o.y, t0, cmd }; g.flights.push(f);
  if (eta > 1) emit(g, 'orderSent', { id: f.id, squad: s.id, kind: cmd.type, x: o.x, y: o.y, eta }, p);
}
export function updateFlights(g, deliver) {
  if (!g.flights.length) return;
  const held = new Set(), rest = [], now = [];
  for (const f of g.flights) {
    const s = squadOf(g, f.sq); if (!s || s.dead || (s.p !== f.p && s.lent !== f.p)) continue;
    if (held.has(f.sq) || s.fly || (g.opt.light && (g.tick < f.t0 || Math.sqrt((s.x - f.x) ** 2 + (s.y - f.y) ** 2) > (g.tick - f.t0) * LIGHT))) { held.add(f.sq); rest.push(f); } else now.push([s, f]);
  }
  g.flights = rest;
  for (const [s, f] of now) { if (g.tick > f.t0 + 1) emit(g, 'orderHere', { id: f.id, squad: s.id, kind: f.cmd.type, x: s.x, y: s.y }, f.p); deliver(g, s, f.cmd); }
}
export function updateFlag(g) {
  for (const pl of g.players) {
    if (pl.faction !== 'man') continue;
    const f = pl.flag, c = g.cores[pl.i], cur = f.sq && squadOf(g, f.sq);
    if (f.sq && (!cur || cur.dead || cur.p !== pl.i)) { f.sq = 0; f.at = 0; f.to = 0; f.silent = g.tick + FLAG.silent; emit(g, 'flagLost', { x: c.x, y: c.y, silentUntil: f.silent }, pl.i); continue; }
    if (!f.at || g.tick < f.at) continue;
    const T = f.to > 0 ? squadOf(g, f.to) : null; f.at = 0;
    if (f.to > 0 && (!T || T.dead)) { f.to = 0; continue; }
    f.sq = f.to > 0 ? f.to : 0; f.to = 0; const o = eyeOf(g, pl.i); emit(g, 'flagSet', { squad: f.sq || null, x: o.x, y: o.y }, pl.i);
  }
}
