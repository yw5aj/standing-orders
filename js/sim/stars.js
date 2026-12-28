// Dead stars, the winch, the sum, the door, the cores and their hooks.
import { TIDE, LAST, THREE, LIGHT, SLIP, STAND, UNITS, ARRIVE, START, WINCH, FLING, DOOR, CORE, ECON, STRAY, S, D } from './data.js';
import { ownMass } from './light.js';
import { drop } from './slow.js';
import { guards, tideFrom, tideStep, twoOf, loosen, hpMaxOf, squadOf, starOf, near, hostile, emit, hurt, kill, massOf, linesOf, thin, radiusAt, idiv, isqrt, dist, fac } from './core.js';

export const sumOf = (g) => { let m = g.base; for (const pl of g.players) if (!pl.gone) m += massOf(pl); return m; };
export const FULL = DOOR.time * DOOR.unit;
const cache = new Map(); // a memo, not state
export function rate(g, m2) { const k = m2 * 1000 + g.m0; let r = cache.get(k); if (r === undefined) cache.set(k, r = isqrt(idiv(Math.max(1, m2) * DOOR.unit * DOOR.unit, 2 * g.m0))); return r; } // m2: twice the mass (guesses come in halves)
export const ticksFor = (g, prog, mass) => Math.ceil((FULL - prog) / rate(g, Math.round(mass * 2)));

export function lineCount(g, p) { // ropes he knows to hold, and those he has sent for
  const k = g.players[p].know; let n = Object.keys(k.sent).length; for (const id in k.seen) if (!k.in[id] && !k.sent[id] && k.seen[id].by === p && k.seen[id].on && roped(g, p, +id)) n++; return n;
}
// is a squad of his at that star, as far as he knows? One that he saw leave has left no rope behind, however old the picture of the star
export function roped(g, p, id) { const K = g.players[p].know.squads; for (const q in K) if (K[q].p === p && (K[q].star === id || (K[q].ord && K[q].ord.star === id))) return true; return false; }
export const linesKnown = (g, p) => WINCH.lines.filter((m) => ownMass(g, p) >= m).length;
export function giveBack(g, s, paid, p) { if (paid) emit(g, 'reward', { amount: idiv(paid, 100), pay: paid, why: 'back', x: s.x, y: s.y, to: p }, { p }); } // energy that was sent for a star and not needed
export function letGo(g, w, why) { const p = w.by; w.sq = 0; w.idle = g.tick; emit(g, 'winchStop', { star: w.id, owner: p, why, x: w.x, y: w.y }); }
const giveReward = (g, p, pay, w) => emit(g, 'reward', { amount: idiv(pay, 100), pay, why: 'winch', x: w.x, y: w.y, to: p }, { p });
export function updateStars(g) {
  const t = g.tick;
  for (const s of g.squads) { // squads that have arrived at the star they were sent to
    if (s.dead || s.fly || !s.star || !s.ord || s.ord.type !== 'winch') continue;
    const w = starOf(g, s.star), pl = g.players[s.p]; if (!w || !pl || w.sq || !near(w, s, WINCH.near) || (w.st !== 'free' && w.st !== 'winched')) continue;
    let paid = s.ord.paid || 0; s.ord.paid = 0;
    if (g.stars.filter((q) => q.by === s.p && q.sq).length >= linesOf(pl)) { s.ord = null; s.star = 0; giveBack(g, s, paid, s.p); emit(g, 'rejected', { cmd: 'winch', reason: 'lines', squad: s.id, star: w.id, x: s.x, y: s.y }, { p: s.p }); continue; }
    if (w.by !== s.p) {
      if (w.by >= 0 && w.pay) { giveReward(g, s.p, w.pay, w); w.pay = 0; }
      const need = s.gratis || w.land || s.ord.out || (w.roped && w.by < 0) ? 0 : WINCH.cost * w.mass * 100; w.pay = Math.min(need, paid); paid -= w.pay; w.by = s.p;
    }
    giveBack(g, s, paid, s.p);
    w.out = s.ord.out || null; w.sq = s.id; w.since = t; w.st = 'winched'; emit(g, 'winchStart', { star: w.id, owner: s.p, squad: s.id, x: w.x, y: w.y });
  }
  for (const w of g.stars) {
    if (w.st === 'fling') { fly(g, w); continue; }
    if (w.st !== 'winched') continue;
    if (w.sq) {
      const s = squadOf(g, w.sq);
      if (!s || s.dead || s.p !== w.by || s.star !== w.id || !near(w, s, WINCH.near)) {
        if (s && s.dead && s.killedBy === undefined && hostile(g, w.by, s.hurtBy) && s.hurtBy < g.players.length && w.pay) { giveReward(g, s.hurtBy, w.pay, w); w.pay = 0; }
        letGo(g, w, s && s.dead ? 'dead' : 'left'); continue;
      }
      if (w.out) w.prog += (ARRIVE.out - 1) * WINCH.rate[fac(g, w.by)];
      w.prog += s.unit === 'tug' ? WINCH.tug : WINCH.rate[fac(g, w.by)];
      if (w.prog >= w.max) { if (w.out) heave(g, w, s); else starIn(g, w, s); }
    } else if (t - w.idle > WINCH.keep) { w.prog -= WINCH.back * 100; if (w.prog <= w.roped) { w.prog = w.roped; w.st = 'free'; w.by = -1; w.pay = 0; } }
  }
  for (const pl of g.players) for (const q of pl.pulled.slice()) if (q.at && t >= q.at) throwOut(g, pl, q);
}
// ---- the last star. A star brought in counts against its puller until he has thrown out as much mass since then, that star itself or any others. The last one that still counts is `the last star`.
// Told by two kinds of news that everybody sees, starIn and starOut, so each can reckon it for himself out of what has reached him (know.tips), and the record out of the truth (g.tips).
// L = [{t, p, id, in, m, x, y}], gone = who has fallen. -> the pulls that still count, oldest first; paid = how much has been thrown out against one
export function pullsLeft(L, gone) {
  const own = {}; for (const e of L.slice().sort((a, b) => a.t - b.t || b.in - a.in || a.id - b.id)) {
    if (gone(e.p)) continue; const M = own[e.p] || (own[e.p] = []); if (e.in) { M.push({ ...e, paid: 0 }); continue; }
    let rest = e.m; while (rest > 0 && M.length) { const q = M[M.length - 1], n = Math.min(rest, q.m - q.paid); q.paid += n; rest -= n; if (q.paid >= q.m) M.pop(); }
  }
  return Object.values(own).flat().sort((a, b) => a.t - b.t || a.id - b.id);
}
const tip = (g, w, p, inn) => { if (g.opt.tips !== false && !g.opt.tide) g.tips.push({ t: g.tick, p, id: w.id, in: inn, m: w.mass, x: g.cores[p].x, y: g.cores[p].y }); };
// More than one home still stands at the end. Out of the pulls before the closing: whose last one is the oldest (or who has none) has won, whose is the newest has tipped it.
// Two that are closer in time than light needs between the homes cannot be told apart. -> {winner, tipper}, -1 = it cannot be said
export function byLastPull(g) {
  const L = pullsLeft(g.tips.filter((e) => e.t <= g.shutAt), (p) => !!g.players[p].gone), A = g.players.filter((q) => !q.gone).map((q) => ({ p: q.i, e: L.filter((e) => e.p === q.i).pop() || null })).sort((a, b) => (a.e ? a.e.t : -1) - (b.e ? b.e.t : -1) || a.p - b.p);
  const apart = (a, b) => (a.e && b.e ? !g.opt.light || (b.e.t - a.e.t) * LIGHT >= dist(a.e.x, a.e.y, b.e.x, b.e.y) : !!b.e), n = A.length, won = n > 1 && apart(A[0], A[1]);
  return { winner: won ? A[0].p : -1, tipper: n > 1 && (n > 2 && won || apart(A[n - 2], A[n - 1])) ? A[n - 1].p : -1 };
}
export function starIn(g, w, s, quiet = false) {
  const p = w.by, pl = g.players[p], c = g.cores[p], before = sumOf(g), dm = w.mass - w.half;
  g.base -= w.half; w.half = 0;
  const bound = g.opt.tide && TIDE.settle ? g.tick + TIDE.settle : 0; w.st = 'core'; w.sq = 0; w.prog = w.max; pl.pulled.push({ id: w.id, kind: w.kind, mass: w.mass, at: 0, tx: 0, ty: 0, ...(bound && { bound }) });
  if (s) { s.ord = null; s.star = 0; s.home = { x: s.x, y: s.y }; }
  if (quiet) return; tip(g, w, p, 1);
  if (!bound) c.grip += CORE.perMass * w.mass * 20;
  const soon = ticksFor(g, g.prog, before) - ticksFor(g, g.prog, before + dm);
  g.rec.pulls.push({ tick: g.tick, p, star: w.id, mass: w.mass, kind: 'in', sooner: soon });
  emit(g, 'starIn', { star: w.id, owner: p, mass: w.mass, dm, pay: w.land ? 0 : WINCH.now * w.mass * 100, ...(bound && { bound }), x: w.x, y: w.y }, 'all'); g.dirtySum = true;
  if (w.land) { w.crew = Math.max(1, Math.round(w.mass * ARRIVE.crew / 100)); for (let i = 0; i < w.crew; i++) g.raise(pl, s ? s.unit : START[pl.faction][1], i); } // whoever lived on it comes along, room in the army or not, and is of the kind that fetched them
}
// the order has reached the core: that star is bound for good. Its owner and everybody else learn it when the light comes; which road he took is told to him alone
export function pledge(g, pl) {
  const n = pl.pledgeNext, c = g.cores[pl.i], q = pl.pulled.find((z) => z.id === n.star); pl.pledgeNext = null; if (pl.gone) return;
  if (!q || q.at || pl.pledged) { emit(g, 'rejected', { cmd: 'pledge', reason: 'noTarget', squad: 0, star: n.star, x: c.x, y: c.y }, { p: pl.i }); return; }
  q.pledged = true; pl.pledged = q.id; pl.road = n.road; emit(g, 'pledge', { star: q.id, owner: pl.i, mass: q.mass, x: c.x, y: c.y }, 'all'); emit(g, 'road', { star: q.id, road: n.road, x: c.x, y: c.y }, { p: pl.i });
}
function throwOut(g, pl, q) {
  const w = starOf(g, q.id), c = g.cores[pl.i], before = sumOf(g), d = Math.max(1, dist(c.x, c.y, q.tx, q.ty));
  tip(g, starOf(g, q.id), pl.i, 0); pl.threw = g.tick; pl.pulled = pl.pulled.filter((z) => z !== q); w.st = 'fling'; w.by = pl.i; w.x = c.x; w.y = c.y; w.vx = idiv((q.tx - c.x) * FLING.speed, d); w.vy = idiv((q.ty - c.y) * FLING.speed, d); w.hitList = []; w.tx = q.tx; w.ty = q.ty;
  const soon = ticksFor(g, g.prog, before) - ticksFor(g, g.prog, before - q.mass); g.rec.flings++;
  g.rec.pulls.push({ tick: g.tick, p: pl.i, star: q.id, mass: q.mass, kind: 'out', sooner: soon });
  emit(g, 'starOut', { star: q.id, owner: pl.i, mass: q.mass, dm: -q.mass, x: c.x, y: c.y }, 'all'); g.dirtySum = true;
}
// thrown out from where it lies, without ever having been pulled in
function heave(g, w, s) {
  const free = LAST.ring && !g.opt.tide && g.opt.tips !== false; if (!free) tip(g, w, w.by, 0); const o = w.out, d = Math.max(1, dist(w.x, w.y, o.x, o.y)), before = sumOf(g); s.ord = null; s.star = 0; s.home = { x: s.x, y: s.y };
  const dm = -w.half; g.base -= w.half; w.half = 0; w.sq = 0; w.st = 'fling'; w.out = null; w.vx = idiv((o.x - w.x) * FLING.speed, d); w.vy = idiv((o.y - w.y) * FLING.speed, d); w.hitList = []; w.tx = o.x; w.ty = o.y; g.rec.flings++;
  g.rec.pulls.push({ tick: g.tick, p: w.by, star: w.id, mass: w.mass, kind: 'out', sooner: ticksFor(g, g.prog, before) - ticksFor(g, g.prog, before + dm) });
  emit(g, 'starOut', { star: w.id, owner: w.by, mass: w.mass, dm, ...(free && { field: 1 }), x: w.x, y: w.y }, 'all'); /* field: it pays for nothing */ g.dirtySum = true;
}
function fly(g, w) {
  w.x += w.vx; w.y += w.vy;
  if (w.x * w.x + w.y * w.y > (radiusAt(g.tick + g.clock) + D(5)) ** 2 && w.x * w.vx + w.y * w.vy > 0) { w.st = 'gone'; return; }
  for (const s of g.squads) if (!s.dead && !s.fly && hostile(g, w.by, s.p) && !w.hitList.includes(s.id) && near(w, s, FLING.r)) { w.hitList.push(s.id); emit(g, 'starHit', { star: w.id, squad: s.id, x: s.x, y: s.y }, 'all'); hurt(g, s, FLING.dmg * w.mass, w.by, null); }
  for (const c of g.cores) if (!c.out && hostile(g, w.by, c.p) && near(w, c, FLING.coreR)) { emit(g, 'starHit', { star: w.id, core: c.id, x: c.x, y: c.y }, 'all'); pull(g, c, w.by, FLING.grip * w.mass * 20); w.st = 'gone'; return; }
}
// ---- the hold on a core star; grip is kept in twentieths
// the core loses its last star: it hangs loose in front of the core, and whoever stands there may pull it in again
function tear(g, c) {
  const pl = g.players[c.p], q = pl.pulled.filter((z) => !z.pledged).pop() || pl.pulled[0]; if (!q) return; // the pledged one last
  const w = starOf(g, q.id), before = sumOf(g), R = Math.max(1, dist(c.x, c.y, 0, 0)), k = CORE.tearAt;
  pl.pulled = pl.pulled.filter((z) => z !== q); if (q.pledged) pl.road = ''; w.st = 'free'; w.told = false; if (w.land) { w.half = idiv(w.mass, 2); g.base += w.half; } w.by = -1; w.prog = 0; w.roped = 0; w.pay = 0; w.x = c.x - idiv(c.x * k, R); w.y = c.y - idiv(c.y * k, R);
  const soon = ticksFor(g, g.prog, before) - ticksFor(g, g.prog, before - q.mass + w.half), lost = !g.opt.winch;
  g.rec.pulls.push({ tick: g.tick, p: c.p, star: q.id, mass: q.mass, kind: 'torn', sooner: soon }); g.dirtySum = true;
  if (lost) { w.st = 'fling'; w.by = c.p; w.vx = idiv(c.x * FLING.speed, R); w.vy = idiv(c.y * FLING.speed, R); w.hitList = []; w.tx = c.x * 2; w.ty = c.y * 2; emit(g, 'starOut', { star: q.id, owner: c.p, mass: q.mass, dm: w.half - q.mass, torn: 1, x: w.x, y: w.y }, 'all'); return; } // nobody has a rope here to catch it: it is gone, as if thrown out
  emit(g, 'starTorn', { star: q.id, owner: c.p, mass: q.mass, dm: w.half - q.mass, x: w.x, y: w.y }, 'all');
}
function pull(g, c, by, amount) {
  const b = c.grip; c.grip -= amount; c.calm = g.tick; c.last = by; if (by < g.players.length) c.hurtBy.push({ t: g.tick, p: by, a: amount });
  for (const f of [50, 25]) if (b * 100 > c.max * f && c.grip * 100 <= c.max * f) emit(g, 'gripLow', { core: c.id, pct: f, x: c.x, y: c.y, owner: c.p }, 'at');
}
// how hard a hook pulls at a slipping core: the more mass there is, the less it is held. Reckoned from what has reached this core by light, so it betrays neither the true sum nor anything sooner than light
export const sumAt = (g, c) => { let m = g.m0; for (const q of g.sums || []) if (!g.opt.light || (q.x - c.x) ** 2 + (q.y - c.y) ** 2 <= ((g.tick - q.t) * LIGHT) ** 2) m += q.dm; return m; };
const slipRate = (g, c) => { const most = CORE.hookRate * SLIP.times; if (!SLIP.mc || g._mission || !g.opt.door) return most; const free = SLIP.mc - Math.max(0, sumAt(g, c)); return free <= 0 ? most : Math.min(most, Math.round(CORE.hookRate * SLIP.mc / free)); };
export function updateCores(g) {
  const t = g.tick;
  for (const c of g.cores) {
    if (c.out) continue; const pl = g.players[c.p];
    let wild = 0; if (g.opt.tide) for (const q of pl.pulled) if (q.bound) { if (t >= q.bound) { q.bound = 0; c.grip += CORE.perMass * q.mass * 20; emit(g, 'starBound', { star: q.id, owner: c.p, mass: q.mass, x: c.x, y: c.y }, 'all'); } else wild += q.mass; }
    const whole = (CORE.grip + CORE.perMass * (massOf(pl) - wild)) * 20, old = c.max;
    const loose = c.tight && g.cores.some((q) => q.fell && (!g.opt.light || dist(c.x, c.y, q.fell.x, q.fell.y) <= (t - q.fell.t) * LIGHT)); if (loose) c.tight = false; // it has seen one fall
    const two = g.opt.thin === false ? null : twoOf(g), pct = two && loosen(two, t + g.clock);
    const tide = g.opt.tide, run = tide && t + g.clock >= tideFrom(g); if (tide) c.sumIn = sumAt(g, c);
    c.max = Math.round(whole * (tide ? 100 : two ? pct : g.opt.thin === false ? 100 : c.tight ? thin(t + g.clock, THREE.thin, THREE.thinTo) : thin(t + g.clock)) / 100);
    if (two) { const was = loosen(two, t - 1 + g.clock); if (was !== pct) { const m = Math.round((c.grip * 1000 + c.fine) * pct / was); c.grip = idiv(m, 1000); c.fine = m - c.grip * 1000; } } // fine: thousandths, or the rounding of every tick would add up
    if (loose) c.grip = Math.min(c.max, Math.round(c.grip * c.max / Math.max(1, old))); // the limit leaps up, the share that is held stays: nothing is torn off by it
    for (const s of g.squads) if (!s.dead && !s.fly && s.p !== STRAY && hostile(g, c.p, s.p) && near(c, s, CORE.hookR) && c.hooks.length < CORE.hooks && !c.hooks.some((h) => h.squad === s.id) && !(s.ord && s.ord.type === 'back') && s.unit !== 'flagship' && !(s.hookWait > t)) c.hooks.push({ squad: s.id, owner: s.p, prog: 0, cut: 0, on: false });
    if (t % 10 === 0) { let own = 0, foe = 0; for (const s of g.squads) if (!s.dead && !s.fly && near(c, s, SLIP.r)) { const v = UNITS[s.unit].cost * s.hp / hpMaxOf(s); if (s.p === c.p || guards(g, s, c)) own += v; else if (s.p !== STRAY && hostile(g, c.p, s.p)) foe += v; } c.siege = foe > 0; c.slipT = c.hooks.length && foe >= own * SLIP.odds && (!SLIP.from || g._mission || t + g.clock >= SLIP.from) ? c.slipT + 10 : 0; }
    const slip = c.slipT >= SLIP.after, by = slip ? slipRate(g, c) : CORE.hookRate; if (SLIP.mc && !g._mission) c.slipBy = idiv(by * 100, CORE.hookRate);
    c.hooks = c.hooks.filter((h) => {
      const s = squadOf(g, h.squad), off = !s || s.dead || s.fly || !near(c, s, CORE.hookR + D(0.5));
      if (!off) { if (t - s.hurtT < 30 && !slip) { if (++h.cut >= CORE.hookCut) { if (h.on) emit(g, 'hookOff', { core: c.id, squad: h.squad, owner: h.owner, x: c.x, y: c.y }); s.hookWait = t + CORE.hookWait; return false; } } else if (h.cut > 0) h.cut--; }
      if (off) { if (h.on) emit(g, 'hookOff', { core: c.id, squad: h.squad, owner: h.owner, x: c.x, y: c.y }); return false; }
      if (!h.on && ++h.prog >= CORE.hookTime) { h.on = true; g.rec.hooks++; emit(g, 'hookOn', { core: c.id, squad: h.squad, owner: h.owner, x: c.x, y: c.y }); }
      if (h.on) pull(g, c, h.owner, by);
      return true;
    });
    if (pl.leaveAt && c.hooks.some((h) => h.on)) pl.leaveAt++; // nobody walks out while he is on the hook
    if (c.torn < CORE.tear.length && (c.grip + (c.tided || 0)) * 100 <= c.max * CORE.tear[c.torn] && pl.threw !== t) { c.torn++; tear(g, c); } // one in a tick, and none in the tick of a throw: a mission counts them by their events
    if (t % 100 === 0 && c.hurtBy.length) c.hurtBy = c.hurtBy.filter((h) => t - h.t <= S(20));
    if (t - c.calm > CORE.calm && !run) c.grip += CORE.regen;
    c.grip = Math.min(c.grip, c.max - (c.tided || 0)); if (run) { const [a, b] = tideStep(c.tideU, t + g.clock - tideFrom(g), c.sumIn, g.N, wild), q = c.tideF + b, n = idiv(q, 1000); c.tideU += a; c.tideV = idiv(b * 20, 1000); c.tideF = q - n * 1000; c.tided += n; c.grip -= n; } // tided: what the tide has taken. Without it, everything that hooks do stays as it was: tearing stars off, the last stand, what a star is worth
    if (c.torn && (c.grip + (c.tided || 0)) * 100 >= c.max * (CORE.tear[c.torn - 1] + 10)) c.torn--;
    if (c.grip <= 0) { if (tide && c.calm !== t) out(g, c.p, 'torn', -1); else out(g, c.p, 'flung', c.last); }
    else if (pl.leaveAt && t >= pl.leaveAt) out(g, c.p, 'left', -1);
  }
}
export function out(g, p, how, by) {
  const c = g.cores[p], pl = g.players[p]; if (c.out) return;
  const m = massOf(pl) + DOOR.core; c.out = true; c.fell = { t: g.tick, x: c.x, y: c.y }; c.grip = 0; pl.gone = how; g.base -= DOOR.core; g.rec.outs.push({ tick: g.tick, p, how, by }); g.dirtySum = true;
  if (massOf(pl)) g.rec.pulls.push({ tick: g.tick, p, star: 0, mass: massOf(pl), kind: 'gone', sooner: 0 });
  emit(g, 'coreOut', { owner: p, by, how, mass: m, x: c.x, y: c.y }, 'all');
  let all = 0; const share = {}; for (const h of c.hurtBy) if (g.tick - h.t <= S(20)) { share[h.p] = (share[h.p] || 0) + h.a; all += h.a; }
  if (how === 'flung') for (const k in share) { const a = idiv(ECON.reward * 100 * share[k], all); emit(g, 'reward', { amount: idiv(a, 100), pay: a, why: 'out', x: c.x, y: c.y, to: +k }, { p: +k }); }
  for (const s of g.squads) if (s.p === p) kill(g, s, -1);
  for (const w of g.stars) if (w.by === p) { if (w.st === 'core') w.st = 'gone'; else if (w.st === 'winched') { w.sq = 0; w.by = -1; w.pay = 0; w.prog = w.roped; w.st = 'free'; } }
  pl.queue = []; pl.reserve = []; pl.standAt = 0; drop(g, p); drop(g, p, 'will2'); g.flights = g.flights.filter((f) => f.p !== p);
}
export const standOf = (m) => Math.max(1, Math.min(STAND.most, idiv(m, STAND.mass))); // so many squads stand up for this mass
export function stand(g, p) { // everything on one throw
  const pl = g.players[p], c = g.cores[p], kept = pl.pulled.filter((q) => q.pledged), m = massOf(pl) - kept.reduce((a, q) => a + q.mass, 0), before = sumOf(g), R = Math.max(1, dist(c.x, c.y, 0, 0)), n = standOf(m);
  for (const h of c.hooks) { const s = squadOf(g, h.squad); if (s) s.hookWait = g.tick + STAND.free; if (h.on) emit(g, 'hookOff', { core: c.id, squad: h.squad, owner: h.owner, x: c.x, y: c.y }); } c.hooks = []; c.slipT = 0; // the stars going out tear every rope along
  pl.stood = g.tick; pl.fury = g.tick + STAND.time;
  for (const q of pl.pulled) { if (q.pledged) continue; const w = starOf(g, q.id); tip(g, w, p, 0); w.st = 'fling'; w.x = c.x; w.y = c.y; w.vx = idiv(c.x * FLING.speed, R); w.vy = idiv(c.y * FLING.speed, R); w.hitList = []; w.tx = c.x * 2; w.ty = c.y * 2; emit(g, 'starOut', { star: q.id, owner: p, mass: q.mass, dm: -q.mass, x: c.x, y: c.y }, 'all'); }
  const hit = Math.min(STAND.blowMax, m * STAND.blow); if (hit) for (const s of g.squads) if (!s.dead && !s.fly && hostile(g, p, s.p) && near(c, s, STAND.blowR)) hurt(g, s, hit, p, null);
  pl.pulled = kept; if (m) g.rec.pulls.push({ tick: g.tick, p, star: 0, mass: m, kind: 'out', sooner: ticksFor(g, g.prog, before) - ticksFor(g, g.prog, before - m) }); g.dirtySum = true;
  for (let i = 0; i < n; i++) g.raise(pl, pl.liked || START[pl.faction][1], i); emit(g, 'stand', { owner: p, n, mass: m, kept: kept.length ? kept[0].id : 0, x: c.x, y: c.y }, 'all');
}
export function updateDoor(g) { // nobody is told. Only the record knows
  if (!g.opt.door) return;
  g.prog += rate(g, 2 * sumOf(g));
  if (!g.shutAt && g.prog >= FULL) g.shutAt = g.tick;
}
