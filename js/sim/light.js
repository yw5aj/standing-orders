// Light. What was seen (history), what is told (events), what is ordered (rings). All of it at LIGHT units per tick.
import { MIND, STAND, PLEDGE, SLIP, LIGHT, UNITS, CORE, FLAG, LAMP, D } from './data.js';
import { dropRelay, dark, squadOf, starOf, emit, looks, near } from './core.js';
import { idiv } from './fx.js';

export const EVERY = 4, KEEP = 72; // one picture every 4 ticks, 14 s of them
export const gap = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); };
export const delay = (a, b) => Math.ceil(gap(a, b) / LIGHT);
const reached = (g, a, b, t0) => { const x = a.x - b.x, y = a.y - b.y, run = (g.tick - t0) * LIGHT; return run >= 0 && (!g.opt.light || x * x + y * y <= run * run); };

export function eyeOf(g, p) { // where he stands
  const pl = g.players[p], c = g.cores[p];
  if (pl.faction !== 'slow' && pl.flag.sq) { const s = squadOf(g, pl.flag.sq); if (s && !s.dead) return { x: s.x, y: s.y, squad: s.id }; }
  if (pl.faction === 'slow' && pl.mid) return { x: pl.mid.x, y: pl.mid.y, squad: null };
  return middle(g, pl);
}
function middle(g, pl) {
  const c = g.cores[pl.i];
  if (pl.faction === 'slow') { let n = 0, x = 0, y = 0; const K = pl.know.squads; for (const id in K) if (K[id].p === pl.i) { x += K[id].x; y += K[id].y; n++; } if (n) return { x: idiv(x, n), y: idiv(y, n), squad: null }; } // the middle of its body, as far as it knows
  return { x: c.x, y: c.y, squad: null };
}
export function updateEyes(g) { // circles each player sees into, every 4 ticks
  for (const pl of g.players) {
    const L = g.eyes[pl.i]; L.length = 0;
    for (const s of g.squads) if ((s.p === pl.i || s.lent === pl.i) && !s.dead && !s.shell) L.push({ x: s.x, y: s.y, r: s.fly ? D(4) : UNITS[s.unit].sight });
    const c = g.cores[pl.i]; if (!c.out) L.push({ x: c.x, y: c.y, r: CORE.sight });
    for (const z of g.zones) if (z.kind === 'lamp' && z.t0 <= g.tick && z.t1 > g.tick) L.push({ x: z.x, y: z.y, r: z.r });
    for (const e of pl.reveal) if (e.until > g.tick) L.push({ x: e.x, y: e.y, r: e.r });
  }
}
const close = (g, s) => { let m = 1 << s.p; for (const pl of g.players) if (g.eyes[pl.i].some((e) => near(e, s, Math.min(e.r, PLEDGE.near)))) m |= 1 << pl.i; return m; };
const maskAt = (g, x, y, own) => { let m = own >= 0 && own < g.players.length ? 1 << own : 0; for (const pl of g.players) if (!(m >> pl.i & 1) && looks(g, pl.i, x, y)) m |= 1 << pl.i; return m; };
function put(g, id, snap) { let L = g._hist.get(id); if (!L) g._hist.set(id, L = []); L.push(snap); if (L.length > KEEP) L.shift(); }
// ---- the trail: where everything was at every single tick, 12.8 s back. Pictures (above) are full but only every 4 ticks; with the trail what is seen moves every tick, exactly as its light arrives
const LONG = 256, W = 5; // x, y, value (hp, winch or grip), ships, face
function mark(g, id, x, y, v, n = 0, f = 0) { let q = g._trail.get(id); if (!q) g._trail.set(id, q = { a: new Int32Array(LONG * W), first: g.tick, last: g.tick }); const i = (g.tick & LONG - 1) * W, a = q.a; if (g.tick > q.last + 1) q.first = g.tick; q.last = g.tick; a[i] = x; a[i + 1] = y; a[i + 2] = v; a[i + 3] = n; a[i + 4] = f; }
export function trail(g) { for (const s of g.squads) if (!s.dead) mark(g, s.id, s.x, s.y, s.hp, s.n, s.face); for (const w of g.stars) if (w.st !== 'gone' && w.st !== 'core') mark(g, w.id, w.x, w.y, w.prog); for (const c of g.cores) if (!c.out) mark(g, c.id, c.x, c.y, c.grip); }
// the last tick, from `from` on, whose light has reached the eye; -1 = none newer. Never one that is still under way
export function newest(g, id, from, eye) {
  const q = g._trail.get(id); if (!q) return -1; const t = g.tick, a = q.a, X = eye.x, Y = eye.y, all = !g.opt.light; let k = Math.max(from + 1, q.first, t - LONG + 1), best = -1;
  for (; k <= q.last; k++) { const i = (k & LONG - 1) * W, x = a[i] - X, y = a[i + 1] - Y, run = (t - k) * LIGHT; if (!all && x * x + y * y > run * run) break; best = k; } return best;
}
// What the light of tick k shows. The light that arrives now left a little after k, by a fraction of a tick; so that nothing moves in jerks the place lies by that fraction (in 256ths)
// between k - 1 and k, both of which have arrived: never early, at most one tick late. At the eye itself it is the present
export function trailAt(g, id, k, eye) {
  const q = g._trail.get(id), a = q.a, i = (k & LONG - 1) * W, o = { x: a[i], y: a[i + 1], v: a[i + 2], n: a[i + 3], face: a[i + 4] }; if (k <= q.first || k === g.tick || !g.opt.light) return o;
  const j = (k - 1 & LONG - 1) * W, d = gap(o, eye), was = Math.sqrt((a[j] - eye.x) ** 2 + (a[j + 1] - eye.y) ** 2), f = Math.max(0, Math.min(256, Math.floor(256 * ((g.tick - k) * LIGHT - d) / Math.max(1, LIGHT + d - was))));
  o.x = a[j] + Math.round((o.x - a[j]) * f / 256); o.y = a[j + 1] + Math.round((o.y - a[j + 1]) * f / 256); return o;
}
export function wander(g) { // before anybody looks
  for (const pl of g.players) {
    if (pl.faction === 'slow') { // the middle of a body does not leap when a limb is lost: it wanders there, at half the speed of light at most, so that nobody ever sees time run backwards
      const m = middle(g, pl), at = pl.mid || (pl.mid = { x: m.x, y: m.y }), d = gap(m, at), k = d > LIGHT / 2 ? LIGHT / 2 / d : 1; at.x += Math.round((m.x - at.x) * k); at.y += Math.round((m.y - at.y) * k);
    }
  }
}
export function glide(g) { // every tick: what a player has in sight moves on to the newest light
  for (const pl of g.players) {
    const eye = eyeOf(g, pl.i), k = pl.know;
    for (const id in k.squads) { const q = k.squads[id]; if (!q.vis) continue; const n = newest(g, +id, q.t - 1, eye); if (n < 0) continue; const p = trailAt(g, +id, n, eye); q.t = n; q.x = p.x; q.y = p.y; q.hp = p.v; q.n = p.n; q.face = p.face; }
    for (const w of g.stars) { const m = k.seen[w.id]; if (!m || !m.vis || k.in[w.id]) continue; const n = newest(g, w.id, m.t - 1, eye); if (n < 0) continue; const p = trailAt(g, w.id, n, eye); m.t = n; m.x = p.x; m.y = p.y; m.prog = p.v; }
  }
}
export function record(g, t = g.tick) {
  for (const s of g.squads) {
    if (s.dead) { if (!s.gone) { s.gone = true; put(g, s.id, { t, x: s.x, y: s.y, dead: true, p: s.p, m: maskAt(g, s.x, s.y, s.p) }); } continue; }
    const hid = dark(g, s), fury = g.players[s.p] && g.players[s.p].fury > g.tick; const fx = (fury ? 128 : 0) | (s.screen > g.tick ? 1 : 0) | (s.close > g.tick ? 2 : 0) | (s.slow > g.tick || s.held > g.tick ? 4 : 0) | (s.pin > g.tick ? 8 : 0) | (s.think && t >= s.think && !(s.thinkOff && t >= s.thinkOff) ? 16 : 0) | (lit(g, s) ? 32 : 0) | (s.sync > g.tick ? 64 : 0) | (s.fit > g.tick ? 256 : 0) | (hid ? 512 : 0);
    const c = s.fly || s.x * s.x + s.y * s.y < LAMP.near * LAMP.near ? 7 : 0; // whoever falls glows, and under the lamp everybody sees you
    put(g, s.id, { t, p: s.p, unit: s.unit, n: s.n, hp: s.hp, x: s.x, y: s.y, face: s.face, st: s.fly ? 'fly' : s.st, fx, fly: s.fly ? { vx: s.fly.vx, vy: s.fly.vy, t0: s.fly.t0, t1: s.fly.t1 } : null, m: (hid ? close(g, s) : maskAt(g, s.x, s.y, s.p)) | (s.from !== undefined && s.p === 3 ? 0 : 0) | (s.lent !== undefined ? 1 << s.lent : 0) | c,
      ord: s.ord ? { type: s.ord.type, x: s.ord.x, y: s.ord.y, star: s.ord.star || 0 } : null, then: s.then, star: s.star, abAt: s.abAt, chargeAt: s.chargeAt, landAt: s.landAt, care: s.care, cutT: s.cutT, then2: s.then2, againAt: s.againAt });
  }
  for (const s of g.stars) {
    if (s.st === 'gone') { if (!s.told) { s.told = true; put(g, s.id, { t, x: s.x, y: s.y, st: 'gone', m: 7 }); } continue; }
    if (s.st === 'core') { if (!s.told) { s.told = true; put(g, s.id, { t, x: s.x, y: s.y, st: 'core', by: s.by, m: 7 }); } continue; }
    s.told = false; put(g, s.id, { t, x: s.x, y: s.y, st: s.st, by: s.by, on: !!s.sq, prog: s.prog, vx: s.vx || 0, vy: s.vy || 0, tx: s.tx || 0, ty: s.ty || 0, m: s.st === 'fling' || s.st === 'falling' || t - s.land < 9 ? 7 : maskAt(g, s.x, s.y, s.by) });
  }
  for (const c of g.cores) put(g, c.id, { t, x: c.x, y: c.y, grip: c.grip, max: c.max, slip: c.slipT >= SLIP.after, ...(c.slipBy && { slipBy: c.slipBy }), ...(g.opt.tide && { held: c.grip + c.tided, tided: c.tided, tideU: c.tideU, tideF: c.tideF, tideV: c.tideV, sumIn: c.sumIn, loose: g.players[c.p].pulled.filter((q) => q.bound > t).map((q) => [q.bound - t, q.mass]) }), hooks: c.hooks.map((h) => ({ ...h })), out: c.out, leaveAt: g.players[c.p].leaveAt, m: 7 });
}
const lit = (g, s) => g.zones.some((z) => z.kind === 'lamp' && z.t0 <= g.tick && z.t1 > g.tick && near(z, s, z.r));
// the newest picture of a thing whose light has reached the eye
export function seenAt(g, id, eye) {
  const L = g._hist.get(id); if (!L) return null; const X = eye.x, Y = eye.y, t = g.tick, all = !g.opt.light;
  for (let i = L.length - 1; i >= 0; i--) { const s = L[i], x = s.x - X, y = s.y - Y, run = (t - s.t) * LIGHT; if (all || x * x + y * y <= run * run) return s; }
  return null;
}
const GHOST = 400;
export function look(g) { // what each player has seen by now; only this writes his memory, view() only reads it
  for (const pl of g.players) {
    const eye = eyeOf(g, pl.i), k = pl.know, bit = 1 << pl.i;
    for (const w of g.stars) { if (k.in[w.id]) continue; const s = seenAt(g, w.id, eye); if (k.seen[w.id]) k.seen[w.id].vis = !!(s && s.m & bit && s.st !== 'gone'); if (s && s.m & bit && s.st !== 'gone') { const m = k.seen[w.id] || (k.seen[w.id] = { t: -1, prog: 0, vis: true }); if (s.st === 'falling') { m.tx = s.tx; m.ty = s.ty; } if (s.t > (m.at || -999)) { m.at = s.t; m.st = s.st; m.by = s.by; m.on = !!s.on; } if (s.t < m.t) continue; m.t = s.t; m.x = s.x; m.y = s.y; m.prog = s.prog || 0; } }
    for (const s of g.squads) { const a = seenAt(g, s.id, eye); if (!a) continue; const vis = !!(a.m & bit), old = k.squads[s.id]; if (a.dead && vis) { delete k.squads[s.id]; continue; } if (vis) { const ahead = old && old.vis && old.t > a.t && reached(g, old, eye, old.t - 1); k.squads[s.id] = { ...a, vis: true }; if (ahead) { const q = k.squads[s.id]; q.t = old.t; q.x = old.x; q.y = old.y; q.hp = old.hp; q.n = old.n; q.face = old.face; } } else if (old) { old.vis = false; if (g.tick - old.t > GHOST) delete k.squads[s.id]; } }
    for (const id in k.sent) { const m = k.seen[id], q = k.sent[id]; if (!m || k.in[id] || (m.by === pl.i && m.on && m.t >= q.t) || (g.tick - q.t > 200 && !g.flights.some((f) => f.p === pl.i && f.cmd.star === +id) && !(k.squads[q.sq] && k.squads[q.sq].ord && k.squads[q.sq].ord.star === +id))) delete k.sent[id]; }
    pl.rings = pl.rings.filter((r) => { const s = k.squads[r.squad]; const q = squadOf(g, r.squad); return s && ((q && q.far && g.tick < r.t0 + q.far) || !reached(g, r, s, r.t0)); });
  }
}
export function deliverEvents(g) {
  const rest = [], eye = g.players.map((q) => eyeOf(g, q.i));
  for (const q of g.pend) {
    for (let p = 0; p < g.players.length; p++) if (q.mask >> p & 1 && (q.x === undefined || reached(g, q, eye[p], q.e.tick))) { q.mask &= ~(1 << p); g.inbox[p].push({ ...q.e }); learn(g, p, q.e); }
    if (q.mask) rest.push(q);
  }
  g.pend = rest;
}
function learn(g, p, e) { // what a player now knows for good, and what is paid when the news comes
  const pl = g.players[p], k = pl.know, off = (id) => { for (const L of k.stars) { const i = L.indexOf(id); if (i >= 0) L.splice(i, 1); } delete k.fling[id]; delete pl.flings[id]; };
  if (e.type === 'starIn') { off(e.star); k.log.push({ t: e.tick, dm: e.dm }); k.stars[e.owner].push(e.star); k.in[e.star] = 1; pl.fresh = true; if (e.owner === p) { pl.money += e.pay || 0; soon(g, pl, e.dm); } }
  if (g.opt.tips !== false && !g.opt.tide && (e.type === 'starIn' || (e.type === 'starOut' && !e.torn && !e.field))) k.tips.push({ t: e.tick, p: e.owner, id: e.star, in: e.type === 'starIn' ? 1 : 0, m: e.mass });
  if (e.type === 'flingStart') k.fling[e.star] = 1; if (e.type === 'flingStop') { delete k.fling[e.star]; if (e.owner === p) delete pl.flings[e.star]; }
  if (e.type === 'starBurnt') off(e.star); if (e.type === 'rejected' && e.cmd === 'ignite') pl.lampAt = 0; if (e.type === 'rejected' && e.cmd === 'fling' && e.star) delete pl.flings[e.star];
  if (e.type === 'starIn' && e.bound) (k.bound ||= {})[e.star] = e.bound;
  if (e.type === 'roomUp') k.extra = (k.extra || 0) + e.step;
  if (e.type === 'starWind') (k.bound ||= {})[e.star] = e.bound; if (e.type === 'rejected' && e.cmd === 'bind' && e.star) { pl.binds--; pl.winding = null; } // it came too late: neither paid nor counted
  if (e.type === 'starFell') { k.log.push({ t: e.tick, dm: e.dm }); k.fell[e.star] = 1; pl.fresh = true; }
  if (e.type === 'starOut') { off(e.star); k.log.push({ t: e.tick, dm: e.dm }); k.in[e.star] = 1; pl.fresh = true; if (e.owner === p) soon(g, pl, e.dm); }
  if (e.type === 'starTorn') { off(e.star); k.log.push({ t: e.tick, dm: e.dm }); delete k.in[e.star]; k.seen[e.star] = { t: e.tick, x: e.x, y: e.y, st: 'free', by: -1, on: false, prog: 0 }; pl.fresh = true; if (e.owner === p) soon(g, pl, e.dm); }
  if (MIND.guardFree && !g._mission && e.type === 'cutOff' && e.owner === p) { const L = k.stay ||= {}; delete L[e.squad]; if (e.left && near(e, g.cores[p], MIND.guard)) L[e.squad] = 1; }
  if (e.type === 'cutOff' && e.owner === p) k.apart[e.squad] = e.unit; if ((e.type === 'tookBack' && e.owner === p) || e.type === 'apartLost') delete k.apart[e.squad]; // they still take room in the army, seen or not
  if (e.type === 'stand') { k.stood[e.owner] = 1; k.stands[e.owner] = { n: e.n, mass: e.mass, at: e.tick, until: e.tick + STAND.time }; pl.fresh = true; }
  if (e.type === 'coreOut') { k.log.push({ t: e.tick, dm: -e.mass }); k.out[e.owner] = 1; k.stars[e.owner] = []; if (e.owner === p) pl.flings = {}; pl.fresh = true; }
  if (e.type === 'pledge') k.pledge[e.star] = e.owner; if (e.type === 'road') { k.road = e.road; k.sworn = 1; }
  if ((e.type === 'starTorn' || e.type === 'starOut') && k.pledge[e.star] !== undefined) { delete k.pledge[e.star]; if (e.owner === p) k.road = ''; }
  if (e.type === 'orderLate') pl.late.push(e.squad); if (e.type === 'standing' && e.then === 'care') dropRelay(pl, [e.squad]); // it has turned for home
  if (e.type === 'truce') k.truce[e.owner] = e.on ? 1 : 0;
  if (e.type === 'reward' && e.to === p) pl.money += e.pay;
}
function soon(g, pl, dm) { const G = pl.guess; if (!G) return; const rest = Math.max(0, G.at - g.tick), m = Math.max(1, G.mass); pl.sooner = Math.max(0, pl.sooner + Math.round(rest * (dm > 0 ? 1 - Math.sqrt(m / (m + dm)) : Math.sqrt(m / Math.max(1, m + dm)) * -1 + 1))); } // out of his own guess, never out of the true door
export function ownMass(g, p) { const k = g.players[p].know, L = k.stars[p]; let n = 0; for (let i = 0; i < L.length; i++) n = (n * 31 + L[i]) | 0; if (k._key !== n || k._len !== L.length) { k._key = n; k._len = L.length; k._mass = massOfIds(g, L); } return k._mass; }
export const pledgedMass = (g, p) => { const k = g.players[p].know; let a = 0; for (const id in k.pledge) if (k.pledge[id] === p) a += starOf(g, id).mass; return a; };
export const massOfIds = (g, L) => { let a = 0; for (const id of L) a += starOf(g, id).mass; return a; }; // of what he knows to have
// ---- orders
export function etaTo(g, p, s, eye = null) { // to where he believes the squad to be
  const pl = g.players[p]; if (!g.opt.light) return 0; const at = pl.know.squads[s.id] || s, wait = pl.flag.silent > g.tick ? pl.flag.silent - g.tick : 0;
  let e = Math.max(s.far || 0, delay(eye || eyeOf(g, p), at)) + wait; // far: a mission's outermost, days away, whatever the glass shows. Never quicker than light
  for (const r of pl.rings) if (r.squad === s.id) e = Math.max(e, r.t0 + delay(r, at) - g.tick);
  return e;
}
export function sendOrder(g, s, cmd, p = s.p) {
  const pl = g.players[p], o = eyeOf(g, p), eta = etaTo(g, p, s), t0 = Math.max(g.tick, pl.flag.silent), id = ++pl.sends * 4 + p; // a count of its own: the number of a squad must not tell how many orders there were
  g.flights.push({ id, p, sq: s.id, x: o.x, y: o.y, t0, cmd });
  if (eta > 1) { pl.rings.push({ id, squad: s.id, x: o.x, y: o.y, t0, kind: cmd.type, then: cmd.then }); emit(g, 'orderSent', { id, squad: s.id, kind: cmd.type, then: cmd.then, tx: cmd.x, ty: cmd.y, x: o.x, y: o.y, eta }, p); }
}
export function updateFlights(g, deliver, lost) {
  if (!g.flights.length) return;
  const held = new Set(), rest = [], now = [];
  for (const f of g.flights) {
    const s = squadOf(g, f.sq); if (!s || s.dead || (s.p !== f.p && s.lent !== f.p)) { lost(g, f, s); continue; }
    const way = g.opt.light && (g.tick < f.t0 || (s.far && g.tick < f.t0 + s.far) || !reached(g, s, f, f.t0));
    if (!way && f.cmd.key !== undefined && (s.fly || (s.landAt === undefined ? -1 : s.landAt) !== f.cmd.key)) { if (f.cmd.shell || f.cmd.later) lost(g, f, s); else deliver(g, s, { late: { p: f.p } }); continue; }
    if (held.has(f.sq) || s.fly || way) { held.add(f.sq); rest.push(f); } else now.push([s, f]);
  }
  g.flights = rest;
  for (const [s, f] of now) { if (g.tick > f.t0 + 1) emit(g, 'orderHere', { id: f.id, squad: s.id, kind: f.cmd.type, x: s.x, y: s.y }, { p: f.p }); deliver(g, s, f.cmd); }
}
export function updateFlag(g) {
  for (const pl of g.players) {
    if (pl.faction === 'slow') continue; // man: his flagship, or whatever squad he went aboard. The Falling: an anchor that has come down is their ear
    const f = pl.flag, c = g.cores[pl.i], cur = f.sq && squadOf(g, f.sq);
    if (f.sq && (!cur || cur.dead || cur.p !== pl.i)) { f.sq = 0; f.at = 0; f.to = 0; f.silent = g.tick + FLAG.silent; emit(g, 'flagLost', { x: c.x, y: c.y, silentUntil: f.silent }, pl.i); continue; }
    if (!f.at || g.tick < f.at) continue;
    const T = f.to > 0 ? squadOf(g, f.to) : null; f.at = 0;
    if (f.to > 0 && (!T || T.dead || T.fly)) { if (T && T.fly) emit(g, 'rejected', { cmd: 'flag', reason: 'busy', squad: T.id, x: T.x, y: T.y }, { p: pl.i }); f.to = 0; continue; }
    f.sq = f.to > 0 ? f.to : 0; f.to = 0; const o = eyeOf(g, pl.i); emit(g, 'flagSet', { squad: f.sq || null, x: o.x, y: o.y }, pl.i);
  }
}
