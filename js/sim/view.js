// What one player may legally know. Bots, HUD and renderer see the match only through this.
import { UNITS, STAR, ECON, WINCH, LEAVE, CORE, DOOR, STALE, LIGHT, FIELD, SCREEN, MIND, THROW, S } from './data.js';
import { squadOf, near, radiusAt, carry, massOf, linesOf, powerOf, costOf, idiv, dist } from './core.js';
import { eyeOf, seenAt, delay, etaTo } from './light.js';
import { FULL, rate, lineCount } from './stars.js';
import { linksOf } from './slow.js';
import { missionView, ringsView } from './mission.js';

export const capOf = (pl) => ECON.cap + pl.capPlus + WINCH.cap * massOf(pl);
export const incomeOf = (pl) => ECON.income + pl.incomePlus + WINCH.income * massOf(pl); // hundredths per second
export const DAY = 0.3; // tenths of a day per tick
const GHOST = S(20);

// ---- the honest guess. Called every 10 ticks by the sim, so that it is the same however often one looks
export function updateGuess(g) {
  const t = g.tick, off = g.off;
  for (const pl of g.players) {
    const k = pl.know, end = t - DOOR.lag; // everything older than the longest way of light is known for good
    while (k.at < end) { k.at++; for (const q of k.log) if (q.t === k.at) k.sum += q.dm; if (k.log.some((q) => q.t <= k.at)) k.log = k.log.filter((q) => q.t > k.at); k.lo += rate(g, 2 * (k.sum - off)); k.hi += rate(g, 2 * (k.sum + off)); }
    let now = k.sum, a = now, b = now; for (const q of k.log) { now += q.dm; a = Math.min(a, now); b = Math.max(b, now); }
    let more = 0, less = 0, stale = 0; // stars a rival could have pulled in since the light that I have: as many ropes as he has
    for (const r of g.players) if (r.i !== pl.i && !k.out[r.i]) {
      const L = []; for (const w of g.stars) { const m = k.seen[w.id]; if (k.in[w.id] || w.by === pl.i) continue; if (m.prog + (t - m.t) * WINCH.tug >= w.max) L.push(w.mass); }
      L.sort((x, y) => y - x); const ropes = k.stars[r.i].reduce((q, id) => q + g.stars.find((w) => w.id === id).mass, 0) >= 12 ? 4 : 3; for (let i = 0; i < ropes; i++) more += L[i] || 0;
    }
    // and what he could have lost: a star he is throwing out, one torn off by hooks, or everything
    for (const r of g.players) if (r.i !== pl.i && !k.out[r.i]) {
      const L = k.stars[r.i], M = (id) => g.stars.find((w) => w.id === id).mass; for (const id of L) if (k.fling[id]) less += M(id);
      const c = seenAt(g, g.cores[r.i].id, eyeOf(g, pl.i)); if (!c) continue; const lag = t - c.t;
      if (c.hooks.length || c.leaveAt) { if (L.length) less += M(L[L.length - 1]) + (c.hooks.length > 1 && L.length > 1 ? M(L[L.length - 2]) : 0); if (c.grip <= lag * CORE.hookRate * CORE.hooks || (c.leaveAt && c.leaveAt <= t)) less = Math.max(less, L.reduce((a, id) => a + M(id), 0) + DOOR.core); }
    }
    for (const w of g.stars) if (!k.in[w.id] && t - k.seen[w.id].t > STALE) stale++;
    const win = Math.min(t, DOOR.lag), lo = now - off - less, hi = now + off + more, pLo = k.lo + win * rate(g, 2 * (a - off - less)), pHi = k.hi + win * rate(g, 2 * (b + off + more)), mid = now + idiv(more, 4);
    pl.guess = { mass: mid, lo, hi, a: t + Math.ceil((FULL - pHi) / rate(g, 2 * hi)), b: t + Math.ceil((FULL - pLo) / rate(g, 2 * lo)), at: t + Math.ceil((FULL - idiv(pLo + pHi, 2)) / rate(g, 2 * mid)), stale };
  }
}
export function look(g) { // when did light last bring news of each star
  for (const pl of g.players) { const eye = eyeOf(g, pl.i); for (const w of g.stars) { if (pl.know.in[w.id]) continue; const s = seenAt(g, w.id, eye); if (s && s.m >> pl.i & 1) { const m = pl.know.seen[w.id]; m.t = s.t; m.x = s.x; m.y = s.y; m.st = s.st; m.by = s.by; m.prog = s.prog || 0; } } }
}
export const ghostOf = (g, m, t) => (g.still ? { x: m.x, y: m.y } : { x: carry(m.x, m.t + g.clock, t + g.clock), y: carry(m.y, m.t + g.clock, t + g.clock) });

export function view(g, p) {
  const pl = g.players[p], t = g.tick, eye = eyeOf(g, p), k = pl.know, bit = 1 << p, squads = [], flying = [], stars = [], cores = [], core = g.cores[p];
  for (const s of g.squads) {
    const own = s.p === p || s.lent === p, a = seenAt(g, s.id, eye);
    if (!a) { if (own && !s.dead) squads.push(squadView(g, pl, s, { t, p: s.p, unit: s.unit, n: s.n, hp: s.hp, x: s.x, y: s.y, face: s.face, st: s.fly ? 'fly' : s.st, fx: 0 }, true, true)); continue; }
    let q = a; const vis = !a.dead && !!(a.m & bit);
    if (a.dead && a.m & bit) { delete k.squads[s.id]; continue; }
    if (vis) k.squads[s.id] = a; else { q = k.squads[s.id]; if (!q || t - q.t > GHOST) { delete k.squads[s.id]; continue; } }
    if (q.st === 'fly') { if (vis) flying.push(flyView(g, s, q, own)); if (own) squads.push(squadView(g, pl, s, q, own, vis)); continue; }
    squads.push(squadView(g, pl, s, q, own, vis));
  }
  for (const w of g.stars) {
    const base = { id: w.id, kind: w.kind, mass: w.mass, r: STAR[w.kind].r, progMax: w.max };
    if (k.in[w.id]) {
      const o = k.stars.findIndex((L) => L.includes(w.id)), a = seenAt(g, w.id, eye);
      if (o >= 0) { const c = seenAt(g, g.cores[o].id, eye) || g.cores[o], q = ringPlace(k.stars[o].indexOf(w.id), t); stars.push({ ...base, x: c.x + q.x, y: c.y + q.y, slot: k.stars[o].indexOf(w.id), state: 'core', by: o, prog: w.max, age: 0, stale: false, visible: true }); } else if (a && a.st === 'fling') { stars.push({ ...base, x: a.x, y: a.y, state: 'fling', by: a.by, prog: 0, age: t - a.t, stale: false, visible: true }); flying.push({ id: w.id, owner: a.by, unit: 'star', n: 1, x: a.x, y: a.y, vx: a.vx * 16, vy: a.vy * 16, age: t - a.t }); }
      continue;
    }
    const m = k.seen[w.id], live = t - m.t <= Math.ceil(dist(eye.x, eye.y, m.x, m.y) / LIGHT) + 12, pos = live ? m : ghostOf(g, m, t), won = m.st === 'winched';
    stars.push({ ...base, x: pos.x, y: pos.y, state: won ? 'winched' : 'free', by: won ? m.by : -1, prog: m.prog, age: live ? t - m.t : 0, stale: t - m.t > STALE, visible: live, seen: m.t });
  }
  for (const c of g.cores) { if (k.out[c.p]) continue; const a = seenAt(g, c.id, eye) || { t, x: c.x, y: c.y, grip: c.grip, max: c.max, hooks: c.hooks, leaveAt: 0 }; cores.push({ id: c.id, owner: c.p, x: a.x, y: a.y, grip: Math.max(1, idiv(a.grip, 20)), gripMax: idiv(a.max, 20), r: CORE.r, hooks: a.hooks.map((h) => ({ squad: h.squad, owner: h.owner, prog: h.prog, progMax: CORE.hookTime, on: h.on })), age: t - a.t, out: false, leaveAt: a.leaveAt || 0 }); }
  const lit = (z, t0) => near(z, eye, (t - t0) * LIGHT + 1), into = (z) => g.eyes[p].some((e) => near(e, z, e.r)), zones = [];
  for (const z of g.zones) if (z.owner === p || (lit(z, z.t0) && (z.kind === 'lamp' || into(z)))) zones.push({ id: z.id, kind: z.kind, x: z.x, y: z.y, r: z.r, t0: z.t0, t1: z.t1, owner: z.owner });
  for (const q of g.players) if (q.will && (q.i === p || (lit(q.will, q.will.t0) && into(q.will)))) zones.push({ id: 900000 + q.i, kind: 'thought', x: q.will.x, y: q.will.y, r: q.will.r, t0: q.will.t0, t1: q.will.t1, owner: q.i });
  const G = pl.guess, one = g.oneWay || Math.ceil(radiusAt(t + g.clock) / LIGHT);
  const me = {
    id: p, faction: pl.faction, money: idiv(pl.money, 100), income: incomeOf(pl) / 100, power: powerOf(g, p), used: costOf(g, p), cap: capOf(pl), queue: pl.queue.map((q) => ({ unit: q.unit, ticksLeft: q.at ? Math.max(0, q.at - t) : UNITS[q.unit].time, on: !!q.at })),
    pulled: pl.pulled.map((q) => ({ id: q.id, kind: q.kind, mass: q.mass, fling: q.at ? Math.max(1, q.at - t) : 0 })), lines: { used: lineCount(g, p), max: linesOf(pl) }, sooner: pl.sooner,
    flag: pl.faction === 'man' ? { squad: pl.flag.sq || null, x: eye.x, y: eye.y, movingUntil: pl.flag.at, to: pl.flag.at ? (pl.flag.to > 0 ? pl.flag.to : null) : undefined, silentUntil: pl.flag.silent > t ? pl.flag.silent : 0 } : null,
    will: pl.will ? { x: pl.will.x, y: pl.will.y, r: pl.will.r, act: pl.will.act, tx: pl.will.tx, ty: pl.will.ty, t0: pl.will.t0, t1: pl.will.t1, n: pl.will.ids.length } : null, lampAt: pl.lampAt, leaveAt: pl.leaveAt, out: !!pl.gone, ceasefire: pl.ceasefire,
    core: { id: core.id, x: core.x, y: core.y, grip: Math.max(0, idiv(core.grip, 20)), gripMax: idiv(core.max, 20) },
  };
  return {
    tick: t, clock: g.clock, still: g.still, day: Math.floor(g.day0 + t * DAY), field: { r: radiusAt(t + g.clock), r0: FIELD.r0, light: LIGHT }, eye: { x: eye.x, y: eye.y, squad: eye.squad }, me,
    players: g.players.map((q) => ({ faction: q.faction, team: q.team, ceasefire: q.ceasefire, out: !!k.out[q.i], pulled: k.stars[q.i].slice(), mass: k.stars[q.i].reduce((a, id) => a + g.stars.find((w) => w.id === id).mass, 0) })),
    squads, stars, cores, flying: flying.concat(rainView(g, p)), links: linksOf(squads.filter((s) => s.visible && s.state !== 'fly' && s.owner < 3 && UNITS[s.unit].faction === 'slow')), zones, orders: ordersView(g, p), rings: ringsView(g), sight: g.eyes[p].map((e) => ({ ...e })),
    sum: g.opt.door && G ? { mass: G.mass, lo: G.lo, hi: G.hi, etaLo: Math.max(0, G.a - t), etaHi: Math.max(0, G.b - t), at: G.at, stale: G.stale } : null,
    oneWay: one, asks: g.asks >= 0 ? g.asks : G ? Math.max(0, Math.floor((G.at + DOOR.after - t) / (2 * one))) : 0,
    canLeave: g.opt.leave !== false && t >= LEAVE.from && !pl.gone, events: g.inbox[p].slice(), mission: g.mission ? missionView(g, p) : null, result: g.result ? JSON.parse(JSON.stringify(g.result)) : null,
  };
}
function ringPlace(i, t) { // the stars one has, going round one's core: eight to a ring
  const n = i % 8, a = (n / 8 + (i >> 3) / 16) * 2 * Math.PI + t / 1600, r = 590 + (i >> 3) * 230; return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) };
}
function squadView(g, pl, s, q, own, vis) {
  const t = g.tick, U = UNITS[q.unit], pos = vis ? q : ghostOf(g, q, t);
  const o = { id: s.id, owner: q.p, unit: q.unit, n: q.n, max: U.n, hp: Math.max(0, q.hp), hpMax: U.n * U.hp, x: pos.x, y: pos.y, face: q.face, state: q.st, age: vis ? t - q.t : 0, seen: q.t, visible: vis, fx: q.fx, tag: s.tag || null };
  if (own) {
    const fr = s.unit === 'frigate', f = U.faction, at = fr ? s.abAt : f === 'slow' ? s.chargeAt : f === 'fall' ? (s.landAt || -999) + THROW.rest : 0;
    Object.assign(o, { order: s.ord ? { type: s.ord.type, x: s.ord.x, y: s.ord.y, then: s.then, star: s.ord.star || 0 } : null, then: s.then, pending: g.flights.filter((z) => z.sq === s.id).length, cd: Math.max(0, at - t), cdMax: fr ? SCREEN.cd : f === 'slow' ? MIND.strikeCd : THROW.rest, star: s.star, flag: pl.flag.sq === s.id, cutIn: s.cutT ? Math.max(1, MIND.cut - s.cutT) : 0, eta: etaTo(g, pl.i, s), ally: !!s.ai, lent: s.lent === pl.i });
  }
  return o;
}
function flyView(g, s, q, own) {
  const o = { id: s.id, owner: q.p, unit: q.unit, n: q.n, x: q.x, y: q.y, vx: q.fly.vx, vy: q.fly.vy, age: g.tick - q.t };
  if (own && s.fly) { o.ticksLeft = Math.max(0, s.fly.t1 - g.tick); o.t0 = s.fly.t0; } return o;
}
const rainView = (g) => g.rain.filter((r) => r.shown <= g.tick).map((r) => { const d = r.t1 - r.t0, u = Math.max(0, Math.min(d, g.tick - r.t0)); return { id: r.id, owner: r.p, unit: r.unit, n: r.n || 1, x: r.x0 + idiv((r.x - r.x0) * u, d), y: r.y0 + idiv((r.y - r.y0) * u, d), vx: idiv((r.x - r.x0) * 16, d), vy: idiv((r.y - r.y0) * 16, d), age: 0, ticksLeft: r.t1 - g.tick, tx: r.x, ty: r.y, r: r.r, announced: true }; });
function ordersView(g, p) { return g.flights.filter((f) => f.p === p).map((f) => { const s = squadOf(g, f.sq); return { id: f.id, squad: f.sq, x0: f.x, y0: f.y, x1: s.x, y1: s.y, t0: f.t0, t1: Math.max(g.tick + 1, f.t0 + delay(f, s)), r: Math.max(0, g.tick - f.t0) * LIGHT, kind: f.cmd.type, then: f.cmd.then }; }); }
// where to draw the ships of a squad; for the eye only
export function shipsOf(s) {
  const out = [], n = s.n, a = s.face * Math.PI / 16, wide = (s.fx & 8) ? 1.9 : 1, cols = n > 5 ? 3 : 2;
  for (let i = 0; i < n; i++) { const row = Math.floor(i / cols), k = i % cols - (Math.min(cols, n - row * cols) - 1) / 2, u = -row * 120 + (n > cols ? 60 : 0), v = k * 130 * wide; out.push({ i, x: s.x + Math.round(u * Math.cos(a) - v * Math.sin(a)), y: s.y + Math.round(u * Math.sin(a) + v * Math.cos(a)) }); }
  return out;
}
export function pullInfo(v, id) { // the two lines under the finger
  const w = v.stars.find((q) => q.id === id); if (!w) return null; const left = v.sum ? Math.max(0, v.sum.at - v.tick) : 0, T = Math.round((STAR[w.kind].time * 100 - w.prog) / WINCH.rate[v.me.faction]);
  return { cost: w.by === v.me.id || (w.kind === 'neutron' && w.by < 0 && w.prog > 0) ? 0 : WINCH.cost * w.mass, now: WINCH.now * w.mass, perSec: WINCH.income * w.mass / 100, cap: WINCH.cap * w.mass, ticks: T, sooner: v.sum ? Math.round(Math.max(0, left - T) * (1 - Math.sqrt(v.sum.mass / (v.sum.mass + w.mass)))) : 0 };
}
