// Squads: orders, tactics, morale, member behaviour, movement, shooting.
import { UNITS, COMBAT, AI, MORALE, ABILITIES, FACTION_ABILITIES, PASSIVE, BURN, CARGO, STRUCT, TECH, ECON, TIDE, SCOUT, LEVEL, LINE, C, D, S } from './data.js';
import {
  squadOf, structOf, unitOf, emit, emitShot, navKind, highAt, cellAt, isFlood, tidal, has, foe, slot, structR, noteAttack, matchup, attackBonus,
  defence, applyPct, hurtMiners, moraleHit, REASONS, sumHp, triangle, dist, d2, isqrt, clamp, idiv, face32, unitHp, areaHurt, removeSquad, squadPower, inFire, dryCell, asleep,
} from './core.js';
import { segDist2 } from './fx.js';
import { field, steer, clear, snap, walk, NAV } from './nav.js';
import { squadSees, ownEyes, seesCell } from './link.js';
import { queueRebuild } from './economy.js';
import { doCast, unboard } from './powers.js';
import { apply, canDo } from './commands.js';
import { hook, propOf, TOW } from './actors.js';

const HOLD = D(2.5);                                       // a squad on hold steps this far from its place and no farther
const STAY = D(4);                                         // called back: the squad stays there until the next order
const leashOf = (g, sq) => (sq.stance === 'hold' ? HOLD : sq.stay ? STAY : AI.leash[sq.stance] + (g.tick - sq.hurt < AI.sore ? AI.stretch : 0));
export const smart = (g) => g.opt.units !== 'plain';
const isMelee = (U) => U.range < D(2.5);

export function stateOf(g, sq) {
  const t = g.tick, o = sq.order;
  if (sq.dead) return 'dead';
  if (sq.inTr) return 'cargo';
  if (sq.sling) return 'sling';
  if (sq.pulled) return 'towed';
  if (sq.sleep > t) return 'sleep';
  if (sq.routTo > t) return 'rout';
  if (sq.regroup > t || sq.stunT > t) return 'regroup';
  if (sq.rooted) return 'rooted';
  if (o && o.type === 'burn') return 'burn';
  if (o && o.type === 'retreat') return 'retreat';
  if (sq.eng) return sq.tac === 'break' ? 'retreat' : 'fight';
  if (sq.tac === 'break') return 'retreat';
  return o ? (o.type === 'board' || o.type === 'land' || o.type === 'pickup' ? o.type : 'move') : 'idle';
}
export function moraleWord(g, sq) {
  if (sq.routTo > g.tick) return 'rout';
  return sq.morale < MORALE.shaken ? 'shaken' : 'ok';
}
export const busy = (g, sq) => sq.regroup > g.tick || sq.stunT > g.tick || asleep(g, sq);
const cursed = (g, sq) => sq.order !== null && sq.order.type === 'burn';

// ---------------------------------------------------------------- orders
export function giveOrder(g, sq, o) {
  if (sq.rooted) uproot(g, sq);
  if (o && !o.auto) sq.keep = 0;
  sq.dig = 0; sq.stay = false;
  sq.order = o; sq.manual = o && !o.auto ? g.tick + AI.manualLock : 0;
  sq.eng = false; sq.tac = 'none'; sq.home = null; sq.focus = o && o.mark ? o.mark : 0; sq.tgtS = 0; sq.rest = 0; sq.wait = 0;
  sq.bestD = 1 << 28; sq.bestT = g.tick; sq.stall = 0;
}
export function uproot(g, sq) {
  const st = structOf(g, sq.rooted);
  sq.rooted = 0;
  if (st) { g.structs.splice(g.structs.indexOf(st), 1); g.linkDirty = true; }
}
export function homeOf(g, sq) { // the safest linked place close by
  let best = null, bd = Infinity;
  for (const s of g.structs) {
    if (s.p !== sq.p || !s.done || !(s.net || s.kind === 'core') || s.kind === 'tech') continue;
    let v = dist(s.x, s.y, sq.x, sq.y);
    for (const e of g.squads) if (e.p !== sq.p && !e.inTr && squadSees(g, sq, e)) {
      if (d2(e.x, e.y, s.x, s.y) < D(8) * D(8)) v += D(16);
      // running through the enemy is no retreat
      if ((s.x - sq.x) * (e.x - sq.x) + (s.y - sq.y) * (e.y - sq.y) > 0 && d2(e.x, e.y, sq.x, sq.y) < D(9) * D(9)) v += D(6);
    }
    if (s.kind === 'core') v -= D(6);
    if (v < bd) { bd = v; best = s; }
  }
  if (!best) return { x: sq.ax, y: sq.ay };
  const dx = g.map.w * 128 - best.x, dy = g.map.h * 128 - best.y, l = isqrt(dx * dx + dy * dy) || 1;
  const q = snap(g._nav, navKind(g, sq), best.x - idiv(dx * D(2.2), l), best.y - idiv(dy * D(2.2), l), sq.x, sq.y);
  return q;
}
function goalOf(g, sq) {
  const o = sq.order;
  if (sq.tac === 'break' && sq.home) return sq.home;
  if (!o) return null;
  if (o.type === 'board') { const t = squadOf(g, o.t); return t && !t.dead ? t : null; }
  if (o.type === 'hook') { const t = o.prop ? propOf(g, o.prop) : squadOf(g, o.t); return t && !t.dead ? t : null; }
  if (o.type === 'pickup') {
    if (o.w) return structOf(g, o.w);
    const t = squadOf(g, o.t); return t && !t.dead && !t.inTr ? t : null;
  }
  return o.path[o.i];
}
function finish(g, sq) {
  const o = sq.order, end = o.path ? o.path[o.path.length - 1] : sq;
  sq.order = null; sq.ax = end.x; sq.ay = end.y; sq.eng = false;
  if (dist(sq.x, sq.y, end.x, end.y) > D(3)) { sq.ax = sq.x; sq.ay = sq.y; }
  if (o.type === 'burn') { if (has(g, sq.p, 'whiteHot')) sq.hot = g.tick + TECH.fx.whiteHot.time; }
  if (o.type === 'retreat' && !o.auto) sq.stay = true;
  if (o.claim) { sq.dig = o.claim; dig(g, sq); }
  if (o.type === 'land') unboard(g, sq, end);
  if (o.type === 'cast') doCast(g, sq, o.cx, o.cy);
}
// Sent to take a well: once is not enough. An enemy near by or a full queue only delays it; the squad goes on trying while it stands there.
function dig(g, sq) {
  const c = { type: 'claim', well: sq.dig, by: sq.id }, w = structOf(g, sq.dig), r = w ? canDo(g, sq.p, c) : { ok: false, reason: 'noTarget' };
  if (r.ok) { sq.dig = 0; apply(g, sq.p, c); return; }
  if (r.reason !== 'enemyNear' && r.reason !== 'queueFull' && !(r.reason === 'noLink' && d2(sq.ax, sq.ay, w.x, w.y) < ECON.claimReach * ECON.claimReach)) { sq.dig = 0; return; }
  if (sq.linked && r.reason !== 'noLink' && g.tick % 200 < 20) emit(g, 'claimWaits', { squad: sq.id, well: sq.dig, reason: r.reason, x: w.x, y: w.y }, sq.p);
}
function runOrder(g, sq) {
  const o = sq.order, t = g.tick;
  if (!o || asleep(g, sq)) return;
  const gp = goalOf(g, sq);
  if (!gp) { sq.order = null; sq.ax = sq.x; sq.ay = sq.y; return; }
  const far = dist(sq.x, sq.y, gp.x, gp.y);
  if (o.type === 'board' || o.type === 'pickup') {
    if (far > CARGO.load + (o.w ? D(1) : 0)) { sq.wait = 0; return; }
    if (++sq.wait < CARGO.loadTime) return;
    sq.wait = 0;
    if (o.w) {
      sq.miners += gp.miners; gp.miners = 0; gp.stop = Math.max(gp.stop, t + S(5)); gp.away = true;
      emit(g, 'minersAway', { well: gp.id, n: sq.miners }, sq.p);
    } else {
      const tr = o.type === 'board' ? gp : sq, cg = o.type === 'board' ? sq : gp;
      if (tr.cargo) { sq.order = null; sq.ax = sq.x; sq.ay = sq.y; return; }
      if (cg.rooted) uproot(g, cg);
      tr.cargo = cg.id; cg.inTr = tr.id; cg.order = null; cg.eng = false; cg.tac = 'none'; cg.x = tr.x; cg.y = tr.y;
      emit(g, 'boarded', { squad: cg.id, transport: tr.id, x: tr.x, y: tr.y }, sq.p);
    }
    sq.order = null; sq.ax = sq.x; sq.ay = sq.y;
    if (o.type === 'pickup' && o.home) { const h = homeOf(g, sq); giveOrder(g, sq, { type: 'retreat', path: [h], i: 0, auto: true }); }
    return;
  }
  if (o.type === 'hook') { if (far <= TOW.reach) { sq.order = null; sq.ax = sq.x; sq.ay = sq.y; hook(g, sq, o); } else if (sq.stall > S(12)) { sq.order = null; sq.ax = sq.x; sq.ay = sq.y; } return; }
  const last = o.i === o.path.length - 1;
  if (o.type === 'cast' && dist(sq.x, sq.y, o.cx, o.cy) <= ABILITIES[UNITS[sq.unit].ability].range) { finish(g, sq); return; }
  if (!last) { if (far < D(2.5)) { o.i++; sq.bestD = 1 << 28; sq.bestT = t; } return; }
  if (o.type === 'burn') { if (far < BURN.arrive) finish(g, sq); return; }
  if (far < D(1.1) || (far < D(4.5) && sq.stall > 20)) { finish(g, sq); return; }
  if (sq.stall > S(12)) { g.players[sq.p].stats.stuck++; (g._stuck || (g._stuck = [])).push([t, sq.unit, sq.x, sq.y, gp.x, gp.y, sq.bestD]); finish(g, sq); }
}

// ---------------------------------------------------------------- squad thinking, twice a second
const strength = (g, sq) => {
  const U = UNITS[sq.unit], n = sq.units.length;
  return isqrt(idiv(sumHp(sq), 10) * idiv(n * U.dmg * LEVEL.dmg[sq.level - 1], U.cd));
};
function forecast(g, sq) { // percent of the enemy's strength that we can bring, counting everyone in this fight
  let mine = strength(g, sq), theirs = 0, tri = 0;
  for (const id of sq.near) {
    const e = squadOf(g, id); if (!e) continue;
    const v = strength(g, e); theirs += v; tri += triangle(UNITS[sq.unit].cls, UNITS[e.unit].cls) * v;
  }
  if (!theirs) return 999;
  for (const f of g.squads) if (f.p === sq.p && f !== sq && !f.dead && !f.inTr && f.eng && d2(f.x, f.y, sq.x, sq.y) < D(7) * D(7)) mine += strength(g, f);
  return idiv(mine * (100 + idiv(20 * tri, theirs)), theirs);
}
export function mayFight(g, sq) {
  if (g.players[sq.p].ceasefire || busy(g, sq) || sq.routTo > g.tick || sq.sling || sq.tac === 'break') return false;
  const o = sq.order;
  return !o || o.type === 'attack';
}
function think(g, sq) {
  const U = UNITS[sq.unit], t = g.tick, o = sq.order, pl = g.players[sq.p];
  if (asleep(g, sq)) { sq.eng = false; sq.tgtS = 0; sq.near.length = 0; sq.bestD = 1 << 28; sq.bestT = t; sq.stall = 0; return; }
  sq.wire = 0;
  if (sq.unit === 'arbalest' || sq.unit === 'glider') {
    for (const l of g.lines) if (l.p === sq.p && l.down <= t && segDist2(sq.x, sq.y, l.x0, l.y0, l.x1, l.y1) <= PASSIVE.arbalestLine.near * PASSIVE.arbalestLine.near) { sq.wire = 1; break; }
  }
  // stall watch: is the march getting anywhere
  const gp = goalOf(g, sq);
  if (gp && !sq.eng && !busy(g, sq)) {
    const f = field(g._nav, navKind(g, sq), cellAt(g, gp.x, gp.y));
    let now = f[cellAt(g, sq.x, sq.y)]; // the middle of a squad may hang over a wall: then ask its members
    for (let i = 0; now === 65535 && i < sq.units.length; i++) now = f[cellAt(g, sq.units[i].x, sq.units[i].y)];
    if (now < sq.bestD - 6) { sq.bestD = now; sq.bestT = t; }
    sq.stall = t - sq.bestT;
  } else { sq.bestD = 1 << 28; sq.bestT = t; sq.stall = 0; } // a fight may have carried it back: measure afresh

  // nobody stands in a river that has turned to fire
  if (!o && smart(g) && !sq.rooted && !UNITS[sq.unit].hover && inFire(g, sq.ax, sq.ay)) { const q = dryCell(g, navKind(g, sq), sq.ax, sq.ay); sq.ax = q.x; sq.ay = q.y; }

  // a named target far down the road is not a fight yet: keep the road until it is near
  const T = sq.focus ? structOf(g, sq.focus) || squadOf(g, sq.focus) : null;
  const hot = !!T && (!o || !o.path || (o.i === o.path.length - 1 && d2(T.x, T.y, sq.x, sq.y) < D(12) * D(12)));
  // contacts
  const range = rangeOf(g, sq), locked = o !== null && sq.manual > t;
  const reach = locked ? range + D(1.6) : Math.max(COMBAT.acquire, range + COMBAT.acquireExtra);
  // nobody walks home, or stands about, while being shot: the leash stretches as long as it hurts
  const sore = t - sq.hurt < AI.sore, leash = leashOf(g, sq);
  sq.near.length = 0;
  let nd = 1e12, first = 0;
  for (const e of g.squads) {
    if (e.p === sq.p || e.dead || e.inTr || !squadSees(g, sq, e)) continue;
    const q = d2(e.x, e.y, sq.x, sq.y);
    if (e.id !== sq.focus || !hot) {
      if (q > reach * reach) continue;
      if (!o && d2(e.x, e.y, sq.ax, sq.ay) > (leash + range) * (leash + range)) continue;
    }
    sq.near.push(e.id);
    if (q < nd) { nd = q; first = e.id; }
  }
  if (sq.near.length) sq.conT = t;
  if (sq.focus) {
    const st = structOf(g, sq.focus), e = st ? null : squadOf(g, sq.focus);
    if (st ? st.p !== foe(sq.p) : (!e || e.dead || (pl.mem[sq.focus] === undefined))) sq.focus = 0;
  }
  // breaking away ends when nobody has been near for a while
  if (sq.tac === 'break') {
    if (t - sq.conT > S(3) || (sq.home && d2(sq.x, sq.y, sq.home.x, sq.home.y) < D(2) * D(2))) { sq.tac = 'none'; sq.home = null; sq.order = null; sq.ax = sq.x; sq.ay = sq.y; sq.rest = t + S(4); }
    else { sq.eng = false; return; }
  }
  if (!mayFight(g, sq)) { sq.eng = false; sq.tgtS = 0; return; }

  // structures
  sq.tgtS = 0;
  const wall = pickStruct(g, sq, range, leash, hot);
  let go = sq.near.length > 0;
  if (go && t < sq.rest && !sore && nd > (range + D(1.5)) * (range + D(1.5)) && !sq.focus) go = false;
  if (wall && (!go || (U.cls === 'siege' && !sq.focus) || (hot && sq.focus === wall.id))) sq.tgtS = wall.id;
  if (!go && !sq.tgtS) { sq.eng = false; sq.tac = 'none'; }
  else {
    if (!sq.eng) { sq.eng = true; sq.engX = sq.x; sq.engY = sq.y; sq.engT = t; }
    const idle = t - Math.max(sq.fired, sq.engT, sore ? sq.hurt : 0);
    if (idle > (sq.tgtS && !go ? S(12) : AI.chase) && !sq.focus) { sq.eng = false; sq.rest = t + AI.chaseRest; sq.tac = 'none'; if (!o) { sq.near.length = 0; } return; }
  }
  if (!sq.eng) { drift(g, sq); return; }

  // tactics
  if (!smart(g)) { sq.tac = sq.stance === 'hold' ? 'hold' : 'advance'; return; }
  const ratio = forecast(g, sq);
  sq.ratio = ratio;
  const auto = g.opt.units === 'auto', free = !locked && !sq.focus && sq.frenzy <= t && !sq.rooted;
  if (free && sq.near.length && ((sq.stance === 'preserve' && ratio < AI.breakRatio) || (auto && ratio < 45 && sq.stance !== 'hold'))) {
    sq.tac = 'break'; sq.home = homeOf(g, sq); sq.eng = false; sq.bestD = 1 << 28; sq.bestT = t; return;
  }
  const e = squadOf(g, first), eM = e && isMelee(UNITS[e.unit]);
  if (sq.stance === 'hold') sq.tac = 'hold';
  else if (free && !o && ratio < AI.loseRatio && t > sq.backT + S(6)) { sq.backT = t; sq.tac = 'back'; }
  else if (sq.tac === 'back' && t < sq.backT + S(2)) { /* keep stepping back */ }
  else if (!isMelee(U) && eM && UNITS[e.unit].speed < U.speed) sq.tac = 'kite'; // nobody outruns a fast squad: stand and shoot
  else if (sq.morale < MORALE.shaken && !o && g.opt.fear) sq.tac = 'cover';
  else sq.tac = isMelee(U) ? 'advance' : 'cover';
}
function drift(g, sq) { // out of contact, no order
  if (sq.order || sq.linked || sq.stance !== 'preserve' || !smart(g)) return;
  if (g.tick - sq.lostAt > AI.preserveWait) { const h = homeOf(g, sq); if (d2(h.x, h.y, sq.x, sq.y) > D(3) * D(3)) giveOrder(g, sq, { type: 'retreat', path: [h], i: 0, auto: true }); }
}
function pickStruct(g, sq, range, leash, hot) {
  const o = sq.order, last = !o || o.i === o.path.length - 1, reach = last ? D(8) : D(5);
  let best = null, bd = 1e12;
  for (const s of g.structs) {
    if (s.p !== foe(sq.p) || s.kind === 'gate' || s.kind === 'centre') continue;
    const q = d2(s.x, s.y, sq.x, sq.y);
    if (s.id === sq.focus && hot) return s;
    if (q > reach * reach || q >= bd) continue;
    if (!o && d2(s.x, s.y, sq.ax, sq.ay) > (leash + range) * (leash + range)) continue;
    if (sq.linked ? !g.players[sq.p].memS[s.id] : !ownEyes(g, sq, s.x, s.y)) continue;
    bd = q; best = s;
  }
  return best;
}
export function rangeOf(g, sq) { return UNITS[sq.unit].range + (sq.unit === 'arbalest' && sq.wire ? PASSIVE.arbalestLine.range : 0); }

// ---------------------------------------------------------------- morale, once a second
function mood(g, sq) {
  if (!g.opt.fear) { sq.morale = MORALE.max; return; }
  const t = g.tick, pl = g.players[sq.p];
  for (let i = 0; i < 5; i++) sq.why[i] = idiv(sq.why[i] * 7, 8);
  const fighting = t - sq.hurt < S(3);
  let v = fighting ? MORALE.fightPerSec : MORALE.calmPerSec;
  if (sq.flank > t) { moraleHit(sq, MORALE.flankPerSec, 1); v = 0; }
  if (g._nav.cover[cellAt(g, sq.x, sq.y)]) v += MORALE.coverPerSec;
  for (const f of g.squads) if (f !== sq && f.p === sq.p && !f.dead && !f.inTr && d2(f.x, f.y, sq.x, sq.y) < MORALE.friendRadius * MORALE.friendRadius) { v += MORALE.friendPerSec; break; }
  if (!sq.linked && UNITS[sq.unit].faction !== 'wane') { v = Math.min(v, fighting ? 0 : v); if (sq.morale > MORALE.unlinkedFloor) { moraleHit(sq, MORALE.unlinkedPerSec, 4); v = 0; } else if (!fighting) v = Math.min(v, MORALE.unlinkedFloor - sq.morale); }
  sq.morale = clamp(sq.morale + v, 0, MORALE.max);
}
function shareMood(g, p) { // Chord: one heart inside the net
  let sum = 0, n = 0;
  for (const s of g.squads) if (s.p === p && !s.dead && s.linked) { sum += s.morale; n++; }
  if (n < 2) return;
  const avg = idiv(sum, n);
  for (const s of g.squads) if (s.p === p && !s.dead && s.linked) s.morale += idiv(avg - s.morale, 4);
}
function fear(g, sq) {
  if (!g.opt.fear) return;
  const t = g.tick;
  if (sq.routTo && t >= sq.routTo) { sq.routTo = 0; sq.calm = t + MORALE.routImmune; sq.morale = Math.max(sq.morale, MORALE.afterRout); emit(g, 'rallied', { squad: sq.id, x: sq.x, y: sq.y }, { x: sq.x, y: sq.y }); return; }
  if (sq.routTo) return;
  const proof = sq.calm > t || sq.frenzy > t || cursed(g, sq) || sq.inTr || sq.sling || sq.rooted || sq.keep || asleep(g, sq);
  if (sq.morale >= MORALE.rout || proof) { sq.shake = 0; return; }
  if (!sq.shake) { sq.shake = t + MORALE.warn; let b = 0; for (let i = 1; i < 5; i++) if (sq.why[i] > sq.why[b]) b = i; sq.reason = REASONS[b]; if (sq.linked) emit(g, 'wavering', { squad: sq.id, reason: sq.reason, x: sq.x, y: sq.y }, sq.p); return; }
  if (t < sq.shake) return;
  sq.shake = 0;
  giveOrder(g, sq, { type: 'retreat', path: [homeOf(g, sq)], i: 0, auto: true });
  sq.routTo = t + MORALE.routTime;
  g.players[sq.p].stats.routs++;
  emit(g, 'rout', { squad: sq.id, reason: sq.reason, x: sq.x, y: sq.y, owner: sq.p }, sq.linked ? { x: sq.x, y: sq.y, p: sq.p } : { x: sq.x, y: sq.y });
  for (const f of g.squads) if (f.p === sq.p && f !== sq && !f.dead && d2(f.x, f.y, sq.x, sq.y) < MORALE.friendRadius * MORALE.friendRadius) moraleHit(f, MORALE.friendRout, 2);
}

// ---------------------------------------------------------------- members, five times a second
function dodge(g, sq, u) { // true if the member is busy running from a danger circle
  for (const z of g.zones) {
    if (z.friendly === sq.p || g.tick < z.t0 + AI.react || (z.quiet && g.tick < z.quiet + AI.react)) continue;
    const q = d2(u.x, u.y, z.x, z.y), r = z.r + 90;
    if (q > r * r) continue;
    for (const id of sq.near) { // held in melee: cannot get away
      const e = squadOf(g, id); if (!e || !isMelee(UNITS[e.unit])) continue;
      for (const w of e.units) if (d2(w.x, w.y, u.x, u.y) < AI.tied * AI.tied) return false;
    }
    const dx = u.x - z.x, dy = u.y - z.y, l = isqrt(q) || 1, far = z.r + D(1);
    let tx = z.x + idiv((l < 2 ? 1 : dx) * far, l), ty = z.y + idiv(dy * far, l);
    if (!walk(g._nav, navKind(g, sq), tx, ty)) { const e = snap(g._nav, navKind(g, sq), tx, ty, u.x, u.y); tx = e.x; ty = e.y; }
    u.mx = tx; u.my = ty; u.mv = 1;
    return true;
  }
  return false;
}
const SPOTS = [[0, 0], [1024, 0], [724, 724], [0, 1024], [-724, 724], [-1024, 0], [-724, -724], [0, -1024], [724, -724]];

function pickTarget(g, sq, u, range) {
  const U = UNITS[sq.unit], wise = smart(g), old = u.tk === 1 ? u.tg : 0;
  let best = null, bv = 1e12;
  for (const id of sq.near) {
    const e = squadOf(g, id); if (!e || e.dead || e.inTr) continue;
    const tri = triangle(U.cls, UNITS[e.unit].cls), full = unitHp(e.unit, e.level);
    let base = 0;
    if (id === sq.focus) base -= D(40);
    if (wise) base -= tri * D(1);
    for (const w of e.units) {
      const m = isqrt(d2(u.x, u.y, w.x, w.y));
      let v = m + base;
      if (m > range) v += D(2) + (m - range);
      if (wise) { v += idiv(w.hp * 200, full); if (w.aim >= COMBAT.autoFocusMax && w.id !== old && id !== sq.focus) v += D(4); }
      if (w.id === old) v -= 160;
      if (v < bv) { bv = v; best = w; }
    }
  }
  return best;
}
function thinkUnit(g, sq, u, range, kind) {
  const nav = g._nav, U = UNITS[sq.unit], t = g.tick;
  u.tk0 = u.tk; u.tk = 0;
  if (smart(g) && g.zones.length && dodge(g, sq, u)) { if (sq.eng) aimOnly(g, sq, u, range); return; }
  if (!sq.eng) { march(g, sq, u, kind); scoutShot(g, sq, u, range); return; }
  u.tk = u.tk0;
  const w = pickTarget(g, sq, u, range);
  const st = sq.tgtS ? structOf(g, sq.tgtS) : null;
  if (st && (!w || st.id === sq.focus || U.cls === 'siege')) {
    againstStruct(g, sq, u, st, range, kind);
    if (w && U.cls !== 'siege' && (u.mv || t - sq.stung < AI.sore) && d2(u.x, u.y, w.x, w.y) <= range * range) { u.tk = 1; u.tg = w.id; } // answers from where it stands, never goes after them
    return;
  }
  if (sq.focus && (!w || w._q.id !== sq.focus) && (sq.order || structOf(g, sq.focus))) { // on the way to a named target: shoot in passing
    march(g, sq, u, kind); if (w && d2(u.x, u.y, w.x, w.y) <= range * range) { u.tk = 1; u.tg = w.id; } else u.tk = 0; return;
  }
  if (!w) { u.tk = 0; u.mv = 0; march(g, sq, u, kind); return; }
  u.tk = 1; u.tg = w.id;
  const m = isqrt(d2(u.x, u.y, w.x, w.y));
  if (sq.rooted) { u.mv = 0; return; }
  if (sq.tac === 'back') { // a step towards home, still shooting when loaded
    const e = squadOf(g, sq.near[0]) || w, dx = u.x - e.x, dy = u.y - e.y, l = isqrt(dx * dx + dy * dy) || 1;
    const q = snap(nav, kind, u.x + idiv(dx * D(2.5), l), u.y + idiv(dy * D(2.5), l), u.x, u.y);
    u.mx = q.x; u.my = q.y; u.mv = 1; return;
  }
  const idle = sq.order === null, leash = leashOf(g, sq);
  const ox = idle ? sq.ax : sq.engX, oy = idle ? sq.ay : sq.engY;
  if (isMelee(U) || !smart(g)) {
    const stop = isMelee(U) ? range - 40 : idiv(range * 9, 10);
    if (m <= stop) { u.mv = 0; return; }
    if (!sq.focus && d2(w.x, w.y, ox, oy) > (leash + range) * (leash + range)) { u.mv = 0; u.tk = m <= range ? 1 : 0; return; }
    approach(g, sq, u, w, kind); return;
  }
  // ranged: score nine places to stand
  const hurtBy = [];
  for (const id of sq.near) { const e = squadOf(g, id); if (e && isMelee(UNITS[e.unit]) && UNITS[e.unit].speed < U.speed) hurtBy.push(e); }
  const want = sq.tac === 'hold' ? idiv(range * 9, 10) : idiv(range * (sq.tac === 'kite' ? 95 : 85), 100);
  if (m > range + D(2)) { approach(g, sq, u, w, kind); return; }
  let bx = u.x, by = u.y, bv = -1e12;
  for (let i = 0; i < 9; i++) {
    const x = u.x + idiv(SPOTS[i][0] * AI.spot, 1024), y = u.y + idiv(SPOTS[i][1] * AI.spot, 1024);
    if (i && (!walk(nav, kind, x, y) || !clear(nav, kind, u.x, u.y, x, y))) continue;
    let v = i ? -60 : 0;
    const dd = isqrt(d2(x, y, w.x, w.y));
    v -= dd > want ? (dd - want) * 3 : (want - dd) >> 2;
    if (highAt(g, x, y)) v += 150;
    if (nav.cover[cellAt(g, x, y)]) v += sq.tac === 'cover' || sq.tac === 'hold' ? 170 : 80;
    for (const e of hurtBy) {
      let close = 1e12; for (const q of e.units) { const z = d2(x, y, q.x, q.y); if (z < close) close = z; }
      const c = isqrt(close); if (c < D(3.5)) v -= (D(3.5) - c) * (sq.tac === 'kite' ? 2 : 1);
    }
    const off = isqrt(d2(x, y, ox, oy)); if (off > leash) v -= (off - leash) * 4;
    for (const z of g.zones) if (z.friendly !== sq.p && !z.quiet && d2(x, y, z.x, z.y) < (z.r + 60) * (z.r + 60)) v -= 2000;
    if (v > bv) { bv = v; bx = x; by = y; }
  }
  u.mx = bx; u.my = by; u.mv = bx === u.x && by === u.y ? 0 : 1;
}
function aimOnly(g, sq, u, range) { const w = pickTarget(g, sq, u, range); if (w) { u.tk = 1; u.tg = w.id; } }
function approach(g, sq, u, w, kind) {
  if (clear(g._nav, kind, u.x, u.y, w.x, w.y)) { u.mx = w.x; u.my = w.y; }
  else {
    const lead = w._q && w._q.units.length ? w._q.units[0] : w; // one field for the whole squad
    const s = steer(g._nav, kind, field(g._nav, kind, cellAt(g, lead.x, lead.y)), u.x, u.y); u.mx = s.x; u.my = s.y;
  }
  u.mv = 1;
}
function againstStruct(g, sq, u, st, range, kind) {
  const raid = st.kind === 'well' && st.miners > 0;
  u.tk = raid ? 3 : 2; u.tg = st.id;
  const reach = range + structR(st) + (raid ? ECON.minerRing : 0) - 30;
  if (sq.rooted || d2(u.x, u.y, st.x, st.y) <= reach * reach) { u.mv = 0; return; }
  const l = dist(u.x, u.y, st.x, st.y) || 1, s = steer(g._nav, kind, field(g._nav, kind, cellAt(g, st.x, st.y)), u.x, u.y);
  if (l < D(3)) { u.mx = st.x; u.my = st.y; } else { u.mx = s.x; u.my = s.y; }
  u.mv = 1;
}
function scoutShot(g, sq, u, range) {
  const sc = g.players[foe(sq.p)].scout;
  if (sc.state !== 'out' || !mayFight(g, sq) || range < D(3)) return;
  if (d2(sc.x, sc.y, u.x, u.y) <= range * range && (sq.linked ? seesCell(g, sq.p, sc.x, sc.y) : true)) { u.tk = 4; u.tg = 0; }
}
function march(g, sq, u, kind) {
  const nav = g._nav, gp = goalOf(g, sq);
  let gx = sq.ax, gy = sq.ay, last = true;
  if (sq.rooted) { u.mv = 0; return; }
  if (gp) { gx = gp.x; gy = gp.y; last = !sq.order || !sq.order.path || sq.order.i === sq.order.path.length - 1; }
  const k = sq.units.indexOf(u), o = slot(sq.unit, k);
  if (last && d2(u.x, u.y, gx, gy) < D(5) * D(5) && clear(nav, kind, u.x, u.y, gx, gy)) {
    let x = gx + o[0], y = gy + o[1];
    if (!clear(nav, kind, gx, gy, x, y)) { x = gx; y = gy; }
    const off = d2(u.x, u.y, x, y);
    u.mx = x; u.my = y; u.fd = 0;
    u.mv = off > (gp ? 30 * 30 : 150 * 150) ? 1 : 0;
    return;
  }
  const s = steer(nav, kind, field(nav, kind, cellAt(g, gx, gy)), u.x, u.y);
  u.mx = s.x; u.my = s.y; u.mv = 1; u.fd = s.d;
  if (smart(g) && sq.manual <= g.tick) for (const z of g.zones) // do not walk into a circle that is about to close
    if (z.friendly !== sq.p && !z.quiet && g.tick < z.t1 && g.tick >= z.t0 + AI.react && d2(s.x, s.y, z.x, z.y) < z.r * z.r) { u.mv = 0; break; }
}

// ---------------------------------------------------------------- the step
export function updateSquads(g) {
  const t = g.tick, P = g._prof;
  if (P) P.start('ai');
  for (const sq of g.squads) for (const u of sq.units) u.aim = 0;
  for (const sq of g.squads) if (!sq.inTr) for (const u of sq.units) if (u.tk === 1) { const w = unitOf(g, u.tg); if (w) w.aim++; }
  let idx = 0;
  for (const sq of g.squads) {
    idx++;
    if (sq.dead) continue;
    if (sq.inTr) { const tr = squadOf(g, sq.inTr); if (tr) { sq.x = tr.x; sq.y = tr.y; } if (t % 20 === 0) mood(g, sq); continue; }
    centre(sq);
    runOrder(g, sq);
    if ((t + idx) % AI.squadEvery === 0) think(g, sq);
    if ((t + idx) % 20 === 0) mood(g, sq);
    if (sq.dig && !sq.order && t % 20 === 0) dig(g, sq);
    fear(g, sq);
    const kind = navKind(g, sq), range = rangeOf(g, sq);
    if (sq.sling) continue;
    if (asleep(g, sq)) { for (const u of sq.units) { u.mv = 0; u.tk = 0; } continue; }
    let sum = 0;
    for (const u of sq.units) { if ((t + u.id) % AI.unitEvery === 0) thinkUnit(g, sq, u, range, kind); sum += u.fd; }
    sq.md = idiv(sum, sq.units.length || 1);
  }
  if (t % 20 === 0) for (const pl of g.players) if (pl.faction === 'chord' && g.opt.fear) shareMood(g, pl.i);
  if (P) P.stop('ai');
}
export function centre(sq) {
  const n = sq.units.length; if (!n) return;
  let x = 0, y = 0; for (const u of sq.units) { x += u.x; y += u.y; }
  sq.x = idiv(x, n); sq.y = idiv(y, n);
}
export function speedPct(g, sq) {
  const t = g.tick, U = UNITS[sq.unit];
  if (sq.stunT > t || sq.rooted || asleep(g, sq)) return 0;
  let v = 100;
  if (sq.tow) v = TOW.speed;
  if (sq.brace > t) v = idiv(v * ABILITIES.brace.slow, 100);
  if (sq.surge > t) v = idiv(v * ABILITIES.surge.speed, 100);
  if (sq.frenzy > t) v = idiv(v * FACTION_ABILITIES.wane[1].speed, 100);
  if (sq.fall > t) v = idiv(v * FACTION_ABILITIES.ebb[1].speed, 100);
  if (sq.dash > t) v = idiv(v * ABILITIES.dash.speed, 100);
  if (sq.order && sq.order.type === 'burn') v = idiv(v * BURN.speed, 100);
  if (sq.unit === 'glider' && sq.wire) v = idiv(v * PASSIVE.gliderLine.speed, 100);
  if (tidal(g) && !isFlood(g) && sq.unit === 'leviathan' && !highAt(g, sq.x, sq.y)) v = idiv(v * TIDE.leviathanStrand, 100);
  if (U.speed <= 0) v = 0;
  return v;
}
// One march, one pace: the slowest sets it, and whoever is ahead by more than three cells of road eases off.
// Not in the middle of a burning ford: there it is everybody for himself.
function paces(g) {
  const by = new Map();
  for (const sq of g.squads) {
    sq.pace = 0; const o = sq.order;
    if (!o || !o.group || sq.dead || sq.inTr || sq.eng || busy(g, sq) || inFire(g, sq.x, sq.y) || (o.type !== 'attack' && o.type !== 'move')) continue;
    const k = o.group * 2 + sq.p; if (!by.has(k)) by.set(k, []); by.get(k).push(sq);
  }
  for (const list of by.values()) if (list.length > 1) for (const sq of list) {
    const mates = list.filter((q) => d2(q.x, q.y, sq.x, sq.y) < D(20) * D(20)); let v = 9999, far = 0;
    for (const q of mates) { v = Math.min(v, idiv(UNITS[q.unit].speed * speedPct(g, q), 100)); far = Math.max(far, q.md); }
    sq.pace = sq.md && sq.md + 60 < far ? idiv(v * 6, 10) : v;
  }
}
export function move(g) {
  paces(g);
  const t = g.tick, nav = g._nav, w = nav.w, ter = g.map.terrain;
  const head = g._head || (g._head = new Int16Array(nav.n)), list = g._list || (g._list = []), next = g._next || (g._next = []);
  const P = g._prof; if (P) P.start('move');
  head.fill(-1); list.length = 0;
  for (const sq of g.squads) if (!sq.dead && !sq.inTr) for (const u of sq.units) { const c = cellAt(g, u.x, u.y); next[list.length] = head[c]; head[c] = list.length; list.push(u); }
  const flow = g.map.flow, fordHot = g.map.ford && isFlood(g) ? g.map.ford : null;
  const flood = tidal(g) && isFlood(g), dry = tidal(g) && !isFlood(g);
  let i = 0;
  for (const sq of g.squads) {
    if (sq.dead || sq.inTr) continue;
    const U = UNITS[sq.unit], pct = speedPct(g, sq), kind = navKind(g, sq);
    const ebb = U.faction === 'ebb';
    const quick = has(g, sq.p, 'undertow') ? TECH.fx.undertow.speed : TIDE.fastEbb;
    const base = Math.min(idiv(U.speed * pct, 100), sq.pace || 9999), pack = sq.units.length > 3 && !sq.eng, dashing = sq.dash > t;
    const adrift = busy(g, sq), keeps = (sq.stance === 'hold' && !sq.order) || asleep(g, sq);
    if (flow && !sq.order && !keeps && !sq.rooted && !sq.sling) { // an idle squad is carried off, place and all
      const c = cellAt(g, sq.ax, sq.ay), ax = sq.ax + flow.x[c], ay = sq.ay + flow.y[c];
      if (walk(nav, kind, ax, ay)) { sq.ax = ax; sq.ay = ay; }
    }
    for (const u of sq.units) {
      let vx = 0, vy = 0; i++;
      const cell = cellAt(g, u.x, u.y), ground = ter[cell];
      let sp = base;
      if (flood && ground === 0) sp = idiv(sp * (ebb ? quick : sq.order && sq.order.type === 'burn' ? 100 : TIDE.slowFoe), 100);
      if (dry && ground === 3) sp = idiv(sp * TIDE.deepAtEbb, 100);
      if (fordHot && fordHot[cell] && !U.hover) { sp = idiv(sp * TIDE.fordSpeed, 100); if (t % 20 === 0) { u.dmg += idiv(unitHp(sq.unit, sq.level) * TIDE.fordBurn, 100); sq.scald = t; } }
      if (u.slT > t) sp = idiv(sp * u.slP, 100);
      if (pack && u.fd && u.fd + 70 < sq.md) sp = idiv(sp * 6, 10);   // the leaders wait
      if (sq.sling) sp = 0;
      const can = sp > 0 && u.stun <= t && !adrift && (u.stop <= t || dashing);
      if (dashing && can) { vx = idiv(sq.dx * sp, 1024); vy = idiv(sq.dy * sp, 1024); }
      else if (u.mv && can) {
        const dx = u.mx - u.x, dy = u.my - u.y, l = isqrt(dx * dx + dy * dy);
        if (l <= sp) { vx = dx; vy = dy; if (l < 24) u.mv = 0; } else { vx = idiv(dx * sp, l); vy = idiv(dy * sp, l); }
      }
      // keep apart
      let px = 0, py = 0;
      if (flow && !sq.rooted && !sq.sling && u.stun <= t && (flow.x[cell] || flow.y[cell])) { // the current
        const go = vx !== 0 || vy !== 0; let fx = flow.x[cell], fy = flow.y[cell];
        if (go) { // whoever is under way always makes at least half his speed against it
          const m = isqrt(fx * fx + fy * fy), top = sp >> 1;
          if (m > top && vx * fx + vy * fy < 0) { fx = idiv(fx * top, m); fy = idiv(fy * top, m); }
        }
        if (go || !keeps) { u.px += fx; u.py += fy; }
      }
      const cx = cell % w, cy = (cell / w) | 0;
      if (!sq.sling) for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= nav.h) continue;
        for (let k = head[yy * w + xx]; k >= 0; k = next[k]) {
          const o = list[k]; if (o === u) continue;
          const ex = u.x - o.x, ey = u.y - o.y, rr = U.r + UNITS[o._q.unit].r, q = ex * ex + ey * ey;
          if (q >= rr * rr) continue;
          const l = isqrt(q), push = Math.min(30, (rr - l) >> 1);
          if (l < 2) { const a = u.id < o.id ? 1 : -1; px += a * push; py += a * (push >> 1); continue; }
          px += idiv(ex * push, l); py += idiv(ey * push, l);
          if ((vx || vy) && o._q !== sq && vx * ex + vy * ey < 0) { // someone in the way: everybody passes on the right
            px += idiv(-vy * 3, 5); py += idiv(vx * 3, 5);
          }
        }
      }
      const cap = 40; px = clamp(px, -cap, cap); py = clamp(py, -cap, cap);
      let nx = u.x + vx + px + u.px, ny = u.y + vy + py + u.py;
      u.px = 0; u.py = 0;
      if (!walk(nav, kind, nx, ny)) {
        if (walk(nav, kind, nx, u.y)) { ny = u.y; if (vy && !vx) nx = walk(nav, kind, nx + 12, u.y) ? nx + 12 : nx; }
        else if (walk(nav, kind, u.x, ny)) nx = u.x;
        else if (walk(nav, kind, u.x + vx, u.y + vy)) { nx = u.x + vx; ny = u.y + vy; }
        else { nx = u.x; ny = u.y; if (!walk(nav, kind, nx, ny)) { const s = snap(nav, kind, nx, ny); nx = s.x; ny = s.y; } }
      }
      u.nx = nx; u.ny = ny;
      const mv2 = vx * vx + vy * vy;
      if (mv2 > 16) { u.face = face32(vx, vy); u.moved = t; }
    }
  }
  for (const u of list) { u.x = u.nx; u.y = u.ny; }
  if (P) P.stop('move');
}

// ---------------------------------------------------------------- shooting
export function shoot(g) {
  const t = g.tick, P = g._prof; if (P) P.start('combat');
  for (const sq of g.squads) {
    if (sq.dead || sq.inTr || sq.sling || !mayFight(g, sq)) continue;
    const U = UNITS[sq.unit], range = rangeOf(g, sq), dmg = idiv(U.dmg * LEVEL.dmg[sq.level - 1] * COMBAT.dmgScale, 10000);
    for (const u of sq.units) {
      if (!u.tk || u.cd > t || u.stun > t) continue;
      let hit = false;
      if (u.tk === 1) {
        const w = unitOf(g, u.tg);
        if (!w || w._q.inTr || w._q.dead) { u.tk = 0; continue; }
        const r = range + 20; if (d2(u.x, u.y, w.x, w.y) > r * r) continue;
        const e = w._q, m = matchup(g, sq, e, u, w), v = Math.max(1, applyPct(dmg, m[0], m[1]));
        w.dmg += v; if (e.hurt !== t || e.hits.length === 0 || e.hits[e.hits.length - 1].s !== sq.id) noteAttack(g, e, sq);
        g.players[sq.p].stats.dealt += v;
        u.face = face32(w.x - u.x, w.y - u.y); emitShot(g, u, w.x, w.y, w.id); hit = true;
      } else if (u.tk === 4) {
        const sc = g.players[foe(sq.p)].scout;
        if (sc.state !== 'out' || d2(sc.x, sc.y, u.x, u.y) > range * range) { u.tk = 0; continue; }
        sc.dmg += dmg; u.face = face32(sc.x - u.x, sc.y - u.y); emitShot(g, u, sc.x, sc.y, 9001 + foe(sq.p)); hit = true;
      } else {
        const st = structOf(g, u.tg);
        if (!st || st.p !== foe(sq.p)) { u.tk = 0; continue; }
        const raid = u.tk === 3;
        if (raid && st.miners <= 0) { u.tk = 2; continue; }
        const r = range + structR(st) + (raid ? ECON.minerRing : 0); if (d2(u.x, u.y, st.x, st.y) > r * r) continue;
        const up = Math.min(COMBAT.maxBonus, attackBonus(g, sq, u, g.players[sq.p]));
        if (raid) hurtMiners(g, st, applyPct(idiv(dmg * COMBAT.minerDmg, 100), up, 0));
        else { st.dmg += applyPct(idiv(dmg * (U.cls === 'siege' ? COMBAT.siegeVsStruct : COMBAT.vsStruct), 100), up, 0); }
        const k = (u.id * 7 + t) % 4, tx = st.x + (raid ? [300, -300, 0, 0][k] : 0), ty = st.y + (raid ? [0, 0, 300, -300][k] : 0);
        u.face = face32(st.x - u.x, st.y - u.y); emitShot(g, u, tx, ty, st.id); hit = true;
      }
      if (hit) { u.cd = t + U.cd; u.stop = t + (U.range < D(2.5) ? COMBAT.meleeStop : COMBAT.fireStop); sq.fired = t; }
    }
  }
  for (const st of g.structs) turret(g, st);
  if (P) P.stop('combat');
}
// The core hurts, but its guns fall silent with its hull: half the fire is left at the end. A second wave meets less than the first.
export const coreFire = (hp, max) => idiv(STRUCT.core.dmg * (50 + idiv(50 * Math.max(0, hp), max)), 100);
function turret(g, st) {
  const over = st.over > g.tick, core = st.kind === 'core';
  if ((!over && !core) || st.cd > g.tick || st.p < 0 || g.players[st.p].ceasefire) return;
  const T = core && !over ? { range: STRUCT.core.range, cd: STRUCT.core.cd, dmg: coreFire(st.hp, st.hpMax) } : { range: FACTION_ABILITIES.chord[1].range, dmg: FACTION_ABILITIES.chord[1].dmg, cd: FACTION_ABILITIES.chord[1].every };
  let best = null, bd = T.range * T.range;
  for (const sq of g.squads) {
    if (sq.p === st.p || sq.dead || sq.inTr) continue;
    for (const u of sq.units) { const q = d2(u.x, u.y, st.x, st.y); if (q < bd) { bd = q; best = u; } }
  }
  if (!best) return;
  st.cd = g.tick + T.cd; best._q.hurt = g.tick;
  best.dmg += applyPct(T.dmg, 0, Math.min(COMBAT.maxCut, defence(g, best._q)));
  emit(g, 'shot', { unit: st.id, kind: st.kind, owner: st.p, x: st.x, y: st.y, tx: best.x, ty: best.y, target: best.id }, { x: best.x, y: best.y });
}

// ---------------------------------------------------------------- the dead
export function resolve(g) {
  const t = g.tick;
  for (const sq of g.squads.slice()) {
    if (sq.dead || sq.inTr) { if (sq.inTr) for (const u of sq.units) u.dmg = 0; continue; }
    const gone = [];
    for (const u of sq.units) if (u.dmg > 0) { u.hp -= u.dmg; u.dmg = 0; if (u.hp <= 0) gone.push(u); }
    if (!gone.length) continue;
    const each = idiv(squadPower(sq.unit, sq.level), sq.max), en = g.players[foe(sq.p)];
    for (const u of gone) {
      sq.units.splice(sq.units.indexOf(u), 1); g._un.delete(u.id);
      emit(g, 'death', { unit: u.id, squad: sq.id, kind: sq.unit, owner: sq.p, x: u.x, y: u.y, face: u.face }, { x: u.x, y: u.y });
      if (g.wrecks.length >= ECON.wreckMax) g.wrecks.shift();
      g.wrecks.push({ x: u.x, y: u.y, v: each, until: t + ECON.wreckLife });
      if (g.opt.fear) moraleHit(sq, idiv(MORALE.deathTotal, sq.max), 0);
      en.stats.killed += each; g.players[sq.p].stats.lost += each;
      if (sq.unit === 'tinder') areaHurt(g, u.x, u.y, PASSIVE.tinderPop.r, foe(sq.p), PASSIVE.tinderPop.dmg, null);
    }
    if (sq.units.length) continue;
    wipe(g, sq);
  }
}
export function wipe(g, sq) { // the last member is gone
  const t = g.tick;
  if (sq.rooted) uproot(g, sq);
  if (sq.cargo) { const c = squadOf(g, sq.cargo); sq.cargo = 0; if (c) { for (const u of c.units) g._un.delete(u.id); c.units.length = 0; c.inTr = 0; g.players[c.p].stats.lost += squadPower(c.unit, c.level); g.players[foe(c.p)].stats.killed += squadPower(c.unit, c.level); wipe(g, c); } }
  g.players[sq.p].stats.squadsLost++;
  g.log.push({ tick: t, type: 'squadLost', p: sq.p, unit: sq.unit, x: sq.x, y: sq.y, linked: sq.linked, n: sq.max });
  if (g.log.length > 80) g.log.shift();
  emit(g, 'squadLost', { squad: sq.id, unit: sq.unit, owner: sq.p, x: sq.x, y: sq.y }, { x: sq.x, y: sq.y });
  if (sq.linked) {
    if (!seesCell(g, sq.p, sq.x, sq.y)) emit(g, 'squadLost', { squad: sq.id, unit: sq.unit, owner: sq.p, x: sq.x, y: sq.y }, sq.p);
    queueRebuild(g, sq); removeSquad(g, sq); return;
  }
  // nobody at home knows yet: the badge stays until the next report fails to come
  sq.dead = true; sq.eng = false; sq.order = null; sq.near.length = 0; sq.notify = sq.reportAt;
}
export { LINE, SCOUT };
