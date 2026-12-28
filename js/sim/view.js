// What one player may legally know. Bots, HUD and renderer see the match only through this.
import { ROOM, TIDE, FLING, THREE, SLIP, STAND, PLEDGE, ARRIVE, UNITS, STAR, ECON, WINCH, LEAVE, CORE, DOOR, STALE, LIGHT, FIELD, SCREEN, MIND, THROW, D } from './data.js';
import { roomCost, bindCost, tideFrom, tearIn, twoOf, threeOf, squadOf, starOf, near, radiusAt, carry, idiv, dist } from './core.js';
import { pledgedMass, eyeOf, newest, trailAt, seenAt, delay, etaTo, ownMass, massOfIds } from './light.js';
import { doorFrom } from './arrive.js';
import { pullsLeft, rate, standOf, lineCount, linesKnown } from './stars.js';
import { relaysView } from './relay.js';
import { linksOf } from './slow.js';
import { queued, usedBy } from './commands.js';
import { missionView, ringsView } from './mission.js';

export const capOf = (g, p) => ECON.cap + g.players[p].capPlus + (g.players[p].know.extra || 0) + WINCH.cap * ownMass(g, p);
export const incomeOf = (g, p) => ECON.income + g.players[p].incomePlus + WINCH.income * (ownMass(g, p) - pledgedMass(g, p)); // hundredths per second
export const DAY = 0.3; // tenths of a day per tick

// ---- the honest guess. Called every 10 ticks by the sim, so that it is the same however often one looks
export function updateGuess(g, all) {
  const t = g.tick, off = g.off;
  for (const pl of g.players) {
    if (!all && !pl.fresh) continue; pl.fresh = false;
    const k = pl.know, end = t - DOOR.lag; // everything older than the longest way of light is known for good
    while (k.at < end) { k.at++; for (const q of k.log) if (q.t === k.at) k.sum += q.dm; if (k.log.some((q) => q.t <= k.at)) k.log = k.log.filter((q) => q.t > k.at); k.lo += rate(g, 2 * (k.sum - off)); k.hi += rate(g, 2 * (k.sum + off)); }
    let now = k.sum, a = now, b = now; for (const q of k.log) { now += q.dm; a = Math.min(a, now); b = Math.max(b, now); }
    let more = 0, less = 0, stale = 0; const eye = eyeOf(g, pl.i), done = new Set(); // stars that could have come in since the light that I have: as many as he has ropes
    for (const r of g.players) if (!k.out[r.i]) {
      const L = []; for (const w of g.stars) { const m = k.seen[w.id]; if (!m || k.in[w.id] || done.has(w.id) || (r.i === pl.i) !== (m.by === pl.i) || (w.land && w.land > t)) continue; if (m.prog + (t - Math.max(m.t, w.land)) * (WINCH.tug + (w.land ? 130 : 0)) >= w.max) L.push(w); }
      const have = massOfIds(g, k.stars[r.i]), ropes = have >= 12 ? 4 : 3; L.sort((x, y) => y.mass - x.mass).slice(0, ropes).forEach((w) => { more += w.mass; if (w.land) less += idiv(w.mass, 2); done.add(w.id); });
    }
    for (const w of g.stars) if (w.land && w.land <= t && k.seen[w.id] && !k.in[w.id] && !k.fell[w.id]) more += idiv(w.mass, 2); // it has landed by now, the light of it is on its way
    // and what could have been lost: a star being thrown out, one torn off by hooks, or everything
    for (const r of g.players) if (!k.out[r.i]) {
      const L = k.stars[r.i], M = (id) => starOf(g, id).mass; for (const id of L) if (k.fling[id]) less += M(id);
      const c = seenAt(g, g.cores[r.i].id, eye); if (!c) continue; const lag = t - c.t;
      if (c.hooks.length || c.leaveAt || (c.held === undefined ? c.grip : c.held) * 100 <= c.max * STAND.grip) { if (L.length) less += M(L[L.length - 1]) + (c.hooks.length > 1 && L.length > 1 ? M(L[L.length - 2]) : 0); if (c.grip <= lag * (CORE.hookRate * CORE.hooks * SLIP.times + (g.opt.tide && t + g.clock >= tideFrom(g) ? TIDE.per[TIDE.per.length - 1] : 0)) || (!k.stood[r.i] && g.opt.stand !== false && ((c.held === undefined ? c.grip : c.held) - lag * CORE.hookRate * CORE.hooks * SLIP.times) * 100 <= c.max * STAND.grip) || (c.leaveAt && c.leaveAt <= t)) less = Math.max(less, L.reduce((a, id) => a + M(id), 0) + DOOR.core); }
    }
    for (const w of g.stars) if (!k.in[w.id] && k.seen[w.id] && t - k.seen[w.id].t > STALE) stale++;
    const win = Math.min(t, DOOR.lag), lo = now - off - less, hi = now + off + more, pLo = k.lo + win * rate(g, 2 * (a - off - less)), pHi = k.hi + win * rate(g, 2 * (b + off + more)), mid = now + idiv(more, 4);
    pl.guess = { mass: mid, lo, hi, a: t + doorFrom(g, pHi, hi, t), b: t + doorFrom(g, pLo, lo, t), at: t + doorFrom(g, idiv(pLo + pHi, 2), mid, t), stale };
  }
}
export const ghostOf = (g, m, t) => (g.still ? { x: m.x, y: m.y } : { x: carry(m.x, m.t + g.clock, t + g.clock), y: carry(m.y, m.t + g.clock, t + g.clock) });

// a picture of a thrown star or a core, moved on to the newest light
const now = (g, id, a, eye) => { const n = a && !a.out ? newest(g, id, a.t - 1, eye) : -1; if (n < 0) return a; const q = trailAt(g, id, n, eye); return { ...a, t: n, x: q.x, y: q.y, ...(a.grip === undefined ? null : { grip: q.v }) }; };
// [[tick, percent]..] of the grips while three stand; a clock that everybody can read, it has nothing to do with the sum
export const tightSteps = (g) => { const T = twoOf(g); if (T) return [[T.start - g.clock, 100], [T.start + Math.ceil((100 - T.floor) * T.every / T.step) - g.clock, T.floor]]; return THREE.thin.map((t, i) => [t - g.clock, THREE.thinTo[i]]); };
export function view(g, p) {
  const pl = g.players[p], t = g.tick, eye = eyeOf(g, p), k = pl.know, squads = [], flying = [], stars = [], cores = [], sight = []; let power = 0;
  for (const id in k.squads) {
    const s = squadOf(g, +id), q = k.squads[id]; if (!s) continue; const own = q.p === p || s.lent === p, vis = q.vis;
    if (own) { const U = UNITS[q.unit]; if (q.p === p && !s.shell) power += idiv(U.cost * q.hp, U.hp * U.n); if (!s.shell) sight.push({ x: q.x, y: q.y, r: q.st === 'fly' ? D(4) : U.sight }); }
    if (q.st === 'fly' && vis) flying.push(flyView(g, s, q, own)); if (q.st !== 'fly' || own) squads.push(squadView(g, pl, s, q, own, vis, eye));
  }
  const home = now(g, g.cores[p].id, seenAt(g, g.cores[p].id, eye), eye) || g.cores[p]; if (!k.out[p]) sight.push({ x: home.x, y: home.y, r: CORE.sight });
  for (const z of g.zones) if (z.kind === 'lamp' && near(z, eye, Math.max(0, t - z.t0) * LIGHT)) sight.push({ x: z.x, y: z.y, r: z.r }); for (const e of pl.reveal) if (e.until > t) sight.push({ x: e.x, y: e.y, r: e.r });
  for (const w of g.stars) {
    const base = { id: w.id, kind: w.kind, mass: w.mass, r: STAR[w.kind].r, progMax: w.max, roped: w.roped > 0 };
    if (k.in[w.id]) {
      const o = k.stars.findIndex((L) => L.includes(w.id)), a = now(g, w.id, seenAt(g, w.id, eye), eye);
      if (o >= 0) { const c = now(g, g.cores[o].id, seenAt(g, g.cores[o].id, eye), eye) || g.cores[o], q = ringPlace(k.stars[o].indexOf(w.id), t); stars.push({ ...base, x: c.x + q.x, y: c.y + q.y, slot: k.stars[o].indexOf(w.id), state: 'core', ...(g.opt.tide && { boundAt: boundOf(k, w.id, t) }), by: o, pledged: k.pledge[w.id] === o, prog: w.max, age: 0, stale: false, visible: true }); } else if (a && a.st === 'fling') { stars.push({ ...base, x: a.x, y: a.y, state: 'fling', by: a.by, prog: 0, age: t - a.t, stale: false, visible: true }); flying.push({ id: w.id, owner: a.by, unit: 'star', n: 1, x: a.x, y: a.y, vx: a.vx * 16, vy: a.vy * 16, age: t - a.t }); }
      continue;
    }
    const m = k.seen[w.id]; if (!m) continue; const live = t - m.t <= Math.ceil(dist(eye.x, eye.y, m.x, m.y) / LIGHT) + 12, pos = live ? m : ghostOf(g, m, t), won = m.st === 'winched', high = m.st === 'falling', L = w.land && high ? { land: w.land, tx: m.tx, ty: m.ty } : w.land ? { land: w.land } : null;
    stars.push({ ...base, x: pos.x, y: pos.y, ...L, state: high ? 'falling' : won ? 'winched' : 'free', by: won ? m.by : -1, prog: m.prog, age: live ? t - m.t : 0, stale: t - m.t > STALE, visible: live, seen: m.t, sent: !!k.sent[w.id] });
  }
  for (const c of g.cores) { if (k.out[c.p]) continue; const a = now(g, c.id, seenAt(g, c.id, eye), eye) || { t, x: c.x, y: c.y, grip: c.grip, max: c.max, hooks: c.hooks, leaveAt: 0 }; cores.push({ id: c.id, owner: c.p, x: a.x, y: a.y, grip: Math.max(1, idiv(a.grip, 20)), gripMax: idiv(a.max, 20), r: CORE.r, hooks: a.hooks.map((h) => ({ squad: h.squad, owner: h.owner, prog: h.prog, progMax: CORE.hookTime, on: h.on })), age: t - a.t, slip: !!a.slip, ...(a.slipBy && { slipBy: a.slipBy }), ...(g.opt.tide && { tided: idiv(a.tided || 0, 20), tearAt: tearOf(g, seenAt(g, c.id, eye), c.id) }), out: false, leaveAt: a.leaveAt || 0 }); }
  const lit = (z, t0) => t >= t0 && near(z, eye, (t - t0) * LIGHT + 1), into = (z) => sight.some((e) => near(e, z, e.r)), zones = [];
  for (const z of g.zones) if (z.owner === p || (lit(z, z.t0) && (z.kind === 'lamp' || into(z)))) zones.push({ id: z.id, kind: z.kind, x: z.x, y: z.y, r: z.r, t0: z.t0, t1: z.t1, owner: z.owner });
  for (const q of g.players) for (const w of [q.will, q.will2]) if (w && (q.i === p || (lit(w, w.lit) && into(w)))) zones.push(thought(q.i === p ? w : { ...w, t0: w.lit }, q.i));
  for (const z of g.thoughts) if (z.p !== p && lit(z, z.t0) && !lit(z, z.end) && into(z)) zones.push(thought(z, z.p)); // it is over, but nobody has seen that here
  const G = pl.guess, one = g.fall ? g.oneWay : Math.ceil(radiusAt(t + g.clock) / LIGHT);
  const me = {
    id: p, faction: pl.faction, money: idiv(pl.money, 100), income: incomeOf(g, p) / 100, power, used: usedBy(g, p), cap: capOf(g, p), reserve: queued(pl, true).map((q) => ({ unit: q.unit, cost: UNITS[q.unit].cost, ...wayOf(pl, q, t) })), sent: sentView(pl), leave: pl.leaveSaid.at ? { on: pl.leaveSaid.on, at: pl.leaveSaid.at, out: pl.leaveSaid.on ? outAt(pl, home) : 0 } : null, reserveMax: ECON.reserve, queue: queued(pl).map((q) => { const w = wayOf(pl, q, t); return { unit: q.unit, ticksLeft: w.sent ? UNITS[q.unit].time + w.sent : q.at ? Math.max(0, q.at - t) : UNITS[q.unit].time, on: !w.sent && !!q.at, ...w }; }),
    pulled: k.stars[p].map((id) => { const w = starOf(g, id); return { id, kind: w.kind, mass: w.mass, fling: pl.flings[id] ? Math.max(1, pl.flings[id] - t) : 0, pledged: k.pledge[id] === p, ...(g.opt.tide && { boundAt: boundOf(k, id, t), bindCost: boundOf(k, id, t) ? bindCost(pl.binds || 0, w.mass, boundOf(k, id, t) - t) : 0 }) }; }), ...(g.opt.tide && ROOM.step && { room: { used: pl.steps || 0, most: ROOM.most, step: ROOM.step, cost: roomCost(pl.steps || 0), have: k.extra || 0 } }), ...(g.opt.tide && TIDE.bind && { bind: { used: pl.binds || 0, star: pl.winding && pl.winding.until > t ? pl.winding.star : 0, until: pl.winding && pl.winding.until > t ? pl.winding.until : 0 } }), lines: { used: lineCount(g, p), max: linesKnown(g, p) }, sooner: pl.sooner,
    flag: pl.faction === 'man' ? { squad: pl.flag.sq || null, x: eye.x, y: eye.y, movingUntil: pl.flag.at, to: pl.flag.at ? (pl.flag.to > 0 ? pl.flag.to : null) : undefined, silentUntil: pl.flag.silent > t ? pl.flag.silent : 0 } : null,
    ear: pl.faction === 'fall' ? { squad: pl.flag.sq || null, x: eye.x, y: eye.y, movingUntil: pl.flag.at, to: pl.flag.at && pl.flag.to > 0 ? pl.flag.to : null, silentUntil: pl.flag.silent > t ? pl.flag.silent : 0 } : null,
    relays: relaysView(pl), will: willView(pl.will), will2: willView(pl.will2), pledge: { star: Object.keys(k.pledge).map(Number).find((id) => k.pledge[id] === p) || 0, road: k.road, next: pl.pledgeNext ? pl.pledgeNext.star : 0, roads: g.opt.pledge === false ? [] : PLEDGE.roads[pl.faction], used: !!k.sworn, from: PLEDGE.from, mass: PLEDGE.mass, shellAt: pl.shellAt }, lampAt: pl.lampAt, leaveAt: pl.leaveSaid.on ? outAt(pl, home) : 0, rally: (pl.rallyNext ? pl.rallyNext.at : pl.rally) && { ...(pl.rallyNext ? pl.rallyNext.at : pl.rally) }, escort: pl.escort, care: pl.care, stood: pl.stood, standN: standOf(ownMass(g, p) - pledgedMass(g, p)), stand: pl.standAt ? { n: standOf(ownMass(g, p) - pledgedMass(g, p)), at: pl.standAt } : null, canStand: !pl.stood && !pl.standAt && !k.out[p] && g.opt.stand !== false && (home.held === undefined ? home.grip : home.held) * 100 <= home.max * STAND.grip, out: !!k.out[p], ceasefire: pl.ceasefire,
    core: { id: p + 1, x: home.x, y: home.y, grip: Math.max(0, idiv(home.grip, 20)), gripMax: idiv(home.max, 20) },
  };
  return {
    tick: t, clock: g.clock, still: g.still, day: Math.floor(g.day0 + t * DAY), field: { r: radiusAt(t + g.clock), r0: FIELD.r0, light: LIGHT }, eye: { x: eye.x, y: eye.y, squad: eye.squad }, me,
    players: g.players.map((q) => ({ faction: q.faction, team: q.team, ceasefire: q.i === p ? q.ceasefire : !!k.truce[q.i], out: !!k.out[q.i], pulled: k.stars[q.i].slice(), mass: massOfIds(g, k.stars[q.i]) })),
    squads, stars, cores, flying: flying.concat(rainView(g, p)), links: linksOf(squads.filter((s) => s.visible && s.state !== 'fly' && s.owner < 3 && UNITS[s.unit].faction === 'slow'), k.road === 'long' ? p : -1), zones, orders: ordersView(g, p), rings: ringsView(g), sight,
    sum: g.opt.door && G ? { mass: G.mass, lo: G.lo, hi: G.hi, etaLo: Math.max(0, G.a - t), etaHi: Math.max(0, G.b - t), at: G.at, stale: G.stale } : null,
    oneWay: one, asks: g.asks >= 0 ? g.asks : G ? Math.max(0, Math.floor((G.at + DOOR.after - t) / (2 * one))) : 0,
    ...(g.opt.tide && { tide: tideView(g, p, home, cores) }),
    tight: threeOf(g) && !g.opt.tide && g.opt.thin !== false && !Object.keys(k.out).length ? { on: t + g.clock >= THREE.thin[0], steps: tightSteps(g) } : twoOf(g) && g.opt.thin !== false ? { on: t + g.clock >= twoOf(g).start, steps: tightSteps(g) } : null,
    ...(!g.opt.tide && { lastStar: lastStar(k) }),
    stands: Object.keys(k.stands).map((o) => ({ owner: +o, ...k.stands[o] })),
    canLeave: g.opt.leave !== false && t >= LEAVE.from && !k.out[p], events: g.inbox[p].slice(), mission: g.mission ? missionView(g, p) : null, result: g.over && g.over.told[p] ? JSON.parse(JSON.stringify(g.over.result)) : null,
  };
}
// the tick at which a star in a ring is bound, 0 = it is
const boundOf = (k, id, t) => (k.bound && k.bound[id] > t ? k.bound[id] : 0);
// when a home tears by the tide alone, from the picture of it that light has brought
const TEAR = new WeakMap(), sameTear = (a, b) => a.held === b.held && Math.abs(a.tided - b.tided) < 1500 && a.sumIn === b.sumIn && a.loose.length === b.loose.length && a.loose.every((q, i) => q[1] === b.loose[i][1] && q[0] + a.t === b.loose[i][0] + b.t); // a memo, not state: as long as nothing but the tide has worked on a home, what was reckoned from an earlier picture of it stands
function tearOf(g, a, id) {
  if (!a) return 0; if (!a.loose) return reckon(g, a); const L = g._hist.get(id) || []; let i = L.lastIndexOf(a); const way = []; let r = 0;
  for (let b = a; ; b = L[i]) { r = TEAR.get(b) || 0; if (r) break; way.push(b); if (i < 1 || !L[i - 1].loose || !sameTear(L[i - 1], b)) break; i--; }
  if (!r) r = reckon(g, way[way.length - 1]); for (const b of way) TEAR.set(b, r); return r;
}
const reckon = (g, a) => (a ? a.t + tearIn(a.grip, a.tideU || 0, a.t + g.clock - tideFrom(g), a.sumIn, g.N, a.tideF || 0, a.loose) : 0);
// what his own home feels, as its light shows it
const tideView = (g, p, h, cores) => { const from = tideFrom(g) - g.clock, on = g.tick >= from; const est = cores.map((c) => ({ c, left: c.tearAt - g.tick })), own = est.find((q) => q.c.owner === p), his = est.filter((q) => q.c.owner !== p && g.players[q.c.owner].team !== g.players[p].team).sort((a, b) => a.left - b.left)[0]; return { on, from, perSec: on && !h.out ? (h.tideV || 0) / 20 : 0, mine: own ? Math.max(0, own.left) : 0, his: his ? Math.max(0, his.left) : 0, who: his ? his.c.owner : -1, old: his ? his.c.age : 0, clock: h.tideU || 0, sum: h.sumIn, loose: h.loose || [], settle: TIDE.settle }; };
const willView = (w) => (w ? { x: w.x, y: w.y, r: w.r, act: w.act, tx: w.tx, ty: w.ty, t0: w.t0, t1: w.t1, n: w.ids.length } : null);
// orders to the core that are still on their way, and when they get there
const sentView = (pl) => [...pl.mail.map((m) => ({ type: m.type, at: m.at, ...(m.unit && { unit: m.unit }), ...(m.star && { star: m.star }), ...(m.on !== undefined && { on: m.on }), ...(m.x !== undefined && { x: m.x, y: m.y }) })), ...(pl.pledgeNext ? [{ type: 'pledge', at: pl.pledgeNext.t, star: pl.pledgeNext.star }] : []), ...(pl.rallyNext ? [{ type: 'rally', at: pl.rallyNext.t }] : []), ...(pl.standAt ? [{ type: 'stand', at: pl.standAt }] : [])].sort((a, b) => a.at - b.at);
const wayOf = (pl, q, t) => { const m = pl.mail.find((z) => z.type === 'cancel' && z.k === q.k); return { sent: q.type ? Math.max(1, q.at - t) : 0, back: m ? Math.max(1, m.at - t) : 0 }; };
const outAt = (pl, home) => Math.max(pl.leaveSaid.at + LEAVE.time, home.leaveAt || 0); // his own reckoning; hooks may hold it up, that he sees with the light
// who, as far as he can know, brought in the last star; it goes on after the closing exactly as before
const lastStar = (k) => { const top = pullsLeft(k.tips, (p) => !!k.out[p]).pop(); return top ? { owner: top.p, star: top.id, mass: top.m, left: top.m - top.paid, tick: top.t } : null; };
const thought = (z, p) => ({ id: 900000 + z.n * 4 + p, kind: 'thought', x: z.x, y: z.y, r: z.r, t0: z.t0, t1: z.t1, owner: p });
function ringPlace(i, t) { // the stars one has, going round one's core: eight to a ring
  const n = i % 8, a = (n / 8 + (i >> 3) / 16) * 2 * Math.PI + t / 1600, r = 590 + (i >> 3) * 230; return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) };
}
function squadView(g, pl, s, q, own, vis, eye) {
  const t = g.tick, U = UNITS[q.unit], pos = vis ? q : ghostOf(g, q, t);
  const o = { id: s.id, owner: q.p, unit: q.unit, n: q.n, max: U.n, hp: Math.max(0, q.hp), hpMax: U.n * U.hp, x: pos.x, y: pos.y, face: q.face, state: q.st, age: vis ? t - q.t : 0, seen: q.t, visible: vis, fx: q.fx, tag: s.tag || null };
  if (own) {
    const fr = s.unit === 'frigate', f = U.faction, at = fr ? q.abAt : f === 'slow' ? q.chargeAt : f === 'fall' ? (pl.know.road === 'again' && (q.againAt || 0) <= t ? 0 : (q.landAt || -999) + THROW.rest) : 0;
    Object.assign(o, { order: q.ord ? { ...q.ord, then: q.then, then2: q.then2 || null } : null, then: q.then, then2: q.then2 || null, far: s.far || 0, shell: !!s.shell, care: q.care, pending: pl.rings.filter((r) => r.squad === s.id && r.kind !== 'care').length, cd: Math.max(0, at - t), cdMax: fr ? SCREEN.cd : f === 'slow' ? MIND.strikeCd : THROW.rest, star: q.star, flag: pl.flag.sq === s.id, cutIn: q.cutT ? Math.max(1, MIND.cut - q.cutT) : 0, eta: etaTo(g, pl.i, s, eye), ally: !!s.ai, lent: s.lent === pl.i });
  }
  return o;
}
function flyView(g, s, q, own) {
  const o = { id: s.id, owner: q.p, unit: q.unit, n: q.n, x: q.x, y: q.y, vx: q.fly.vx, vy: q.fly.vy, age: g.tick - q.t };
  if (own) { o.ticksLeft = Math.max(0, q.fly.t1 - g.tick); o.t0 = q.fly.t0; } return o;
}
const rainView = (g) => g.rain.filter((r) => r.shown <= g.tick).map((r) => { const d = r.t1 - r.t0, u = Math.max(0, Math.min(d, g.tick - r.t0)); return { id: r.id, owner: r.p, unit: r.unit, n: r.n || 1, x: r.x0 + idiv((r.x - r.x0) * u, d), y: r.y0 + idiv((r.y - r.y0) * u, d), vx: idiv((r.x - r.x0) * 16, d), vy: idiv((r.y - r.y0) * 16, d), age: 0, ticksLeft: r.t1 - g.tick, tx: r.x, ty: r.y, r: r.r, announced: true }; });
const farRing = (g, f, s) => { const q = squadOf(g, f.squad), far = q && q.far, d = far ? dist(f.x, f.y, s.x, s.y) : 0, a = Math.max(0, g.tick - f.t0); return far ? { t1: Math.max(g.tick + 1, f.t0 + Math.max(far, delay(f, s))), r: Math.round(d * Math.min(1, a / Math.max(far, delay(f, s)))) } : { t1: Math.max(g.tick + 1, f.t0 + delay(f, s)), r: a * LIGHT }; };
function ordersView(g, p) { // his own rings, drawn to where he believes the squads to be
  const pl = g.players[p]; return pl.rings.map((f) => { const s = pl.know.squads[f.squad]; return s && { id: f.id, squad: f.squad, x0: f.x, y0: f.y, x1: s.x, y1: s.y, t0: f.t0, ...farRing(g, f, s), kind: f.kind, then: f.then }; }).filter(Boolean);
}
// where to draw the ships of a squad; for the eye only
export function shipsOf(s) {
  const out = [], n = s.n, a = s.face * Math.PI / 16, wide = (s.fx & 8) ? 1.9 : 1, cols = n > 5 ? 3 : 2;
  for (let i = 0; i < n; i++) { const row = Math.floor(i / cols), k = i % cols - (Math.min(cols, n - row * cols) - 1) / 2, u = -row * 120 + (n > cols ? 60 : 0), v = k * 130 * wide; out.push({ i, x: s.x + Math.round(u * Math.cos(a) - v * Math.sin(a)), y: s.y + Math.round(u * Math.sin(a) + v * Math.cos(a)) }); }
  return out;
}
// what it does to the homes to throw out one of one's own stars: mine = ticks my home holds longer (below 0: tears sooner), sooner = ticks the rival's (view.tide.who) tears sooner (below 0: later). From the view alone; null = nothing to say
export function flingInfo(v, id) {
  const w = v.me.pulled.find((q) => q.id === id), T = v.tide, H = T && v.cores.find((c) => c.owner === v.me.id), R = T && v.cores.find((c) => c.owner === T.who); if (!w || w.pledged || !H || !R) return null;
  const at = w.fling || FLING.time + Math.ceil(dist(v.eye.x, v.eye.y, H.x, H.y) / LIGHT) + 1, bound = w.boundAt ? w.boundAt - v.tick : 0, free = H.gripMax - H.grip - (H.tided || 0), n = v.players.length, tear = (c, loose, add) => tearIn(c.grip * 20, T.clock, v.tick - T.from, T.sum, n, 0, loose, add);
  let k = 0; const mine = T.loose.map((q) => (!k && w.boundAt && q[1] === w.mass && Math.abs(q[0] - bound) <= 40 ? (k = 1, [q[0], q[1], 0, at]) : q)), his = v.stars.filter((q) => q.state === 'core' && q.by === T.who && q.boundAt > v.tick).map((q) => [q.boundAt - v.tick, q.mass]);
  const out = { at, dm: -w.mass, drop: bound >= at ? 0 : Math.max(0, CORE.perMass * w.mass - Math.max(0, free)) * 20 }; return { mine: tear(H, mine, out) - tear(H, T.loose, null), sooner: tear(R, his, null) - tear(R, his, { at, dm: -w.mass, drop: 0 }) };
}
// what it brings to wind one of one's own loose stars tight now: {cost, mine (ticks my home then holds longer), until (tick it is bound)} | null
export function bindInfo(v, id) {
  const q = v.me.pulled.find((z) => z.id === id), T = v.tide, H = T && v.cores.find((c) => c.owner === v.me.id); if (!q || !v.me.bind || !q.boundAt || !H) return null;
  const ready = Math.ceil(dist(v.eye.x, v.eye.y, H.x, H.y) / LIGHT) + TIDE.wind, left = q.boundAt - v.tick; if (left <= ready) return null; let k = 0;
  const L = T.loose.map((z) => (!k && z[1] === q.mass && Math.abs(z[0] - left) <= DOOR.lag ? (k = 1, [Math.min(z[0], ready), z[1]]) : z)), tear = (M) => tearIn(H.grip * 20, T.clock, v.tick - T.from, T.sum, v.players.length, 0, M); return k ? { cost: q.bindCost, mine: tear(L) - tear(T.loose), until: v.tick + ready } : null;
}
export function pullInfo(v, id) { // the two lines under the finger
  const w = v.stars.find((q) => q.id === id); if (!w) return null; const H = v.tide && v.cores.find((c) => c.owner === v.me.id), n = v.players.length, stay = H && Math.round((w.progMax - w.prog) / WINCH.rate[v.me.faction]), S0 = H && { at: stay, dm: w.land ? w.mass / 2 : w.mass }, tear = (mass) => tearIn(H.grip * 20, v.tide.clock, v.tick - v.tide.from, v.tide.sum, n, 0, v.tide.loose, mass === undefined ? null : { ...S0, mass }), a = H && tear(), b = H && tear(0), d = H && tear(w.mass), pull = H ? { sooner: a - b, longer: d - b, mine: d - a, binds: stay + TIDE.settle < d, ...(v.me.bind && { bindCost: bindCost(v.me.bind.used, w.mass, TIDE.settle), mineBound: tearIn(H.grip * 20, v.tide.clock, v.tick - v.tide.from, v.tide.sum, n, 0, v.tide.loose, { ...S0, mass: w.mass, settle: Math.ceil(dist(v.eye.x, v.eye.y, H.x, H.y) / LIGHT) + TIDE.wind }) - a }) } : null; const left = v.sum ? Math.max(0, v.sum.at - v.tick) : 0, dm = w.land ? w.mass / 2 : w.mass, T = Math.round((w.progMax - w.prog) / WINCH.rate[v.me.faction]);
  return { cost: w.by === v.me.id || w.land || (w.roped && w.by < 0) ? 0 : WINCH.cost * w.mass, now: w.land ? 0 : WINCH.now * w.mass, crew: w.land ? Math.max(1, Math.round(w.mass * ARRIVE.crew / 100)) : 0, unit: w.land ? (v.squads.find((q) => q.owner === v.me.id && q.star === id) || {}).unit || null : null, perSec: WINCH.income * w.mass / 100, cap: WINCH.cap * w.mass, ticks: T, sooner: v.sum && v.sum.etaLo > 0 ? Math.round(Math.max(0, left - T) * (1 - Math.sqrt(v.sum.mass / (v.sum.mass + dm)))) : 0, ...pull };
}
