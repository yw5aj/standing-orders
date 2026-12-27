// Unit abilities, faction abilities, zones on the ground, orbital strike, transports' cargo.
import { UNITS, ABILITIES, FACTION_ABILITIES, TECH, STRIKE, TIDE, ECON, PASSIVE, HEAT, LINE, S, D } from './data.js';
import {
  squadOf, structOf, emit, foe, cellAt, navKind, has, areaHurt, areaMiners, unitHp, moraleHit, newStruct, spawnSquad, squadPower,
  dist, d2, isqrt, clamp, idiv, slot, removeSquad, addMember, defence,
} from './core.js';
import { snap, walk, NAV } from './nav.js';
import { giveOrder, uproot, homeOf, centre } from './squads.js';
import { cutLine, covered } from './link.js';
import { capOf, powerOf, slotsOf, destroy, earn } from './economy.js';

const zone = (g, z) => { z.id = 40000 * (z.p + 1) + (++g.players[z.p].znSeq); g.zones.push(z); return z; };
export const cdOf = (g, sq) => {
  let cd = ABILITIES[UNITS[sq.unit].ability].cd;
  if (sq.unit === 'caller' && has(g, sq.p, 'deepVortex')) cd = idiv(cd * TECH.fx.deepVortex.cd, 100);
  return cd;
};
export function doCast(g, sq, x, y) {
  const id = UNITS[sq.unit].ability, A = ABILITIES[id], t = g.tick, p = sq.p, en = foe(p);
  if (A.aim === 'point') { // never farther than the arm is long
    const l = dist(sq.x, sq.y, x, y);
    if (l > A.range) { x = sq.x + idiv((x - sq.x) * A.range, l); y = sq.y + idiv((y - sq.y) * A.range, l); }
  } else { x = sq.x; y = sq.y; }
  sq.cdLen = cdOf(g, sq); sq.cdA = t + sq.cdLen;
  if (sq.rooted && id !== 'root') uproot(g, sq);
  emit(g, 'abilityCast', { squad: sq.id, ability: id, x, y, owner: p }, { x, y, p });
  g.players[p].stats.casts++;
  switch (id) {
    case 'brace': sq.brace = t + A.time; break;
    case 'surge': sq.surge = t + A.time; break;
    case 'rage': sq.rage = t + A.time; for (const u of sq.units) u.hp = Math.max(1, u.hp - idiv(unitHp(sq.unit, sq.level) * A.hpCost, 100)); break;
    case 'volley': zone(g, { kind: 'volley', p, friendly: p, x, y, r: A.r, t0: t, t1: t + A.warn, t2: t + A.warn, from: sq.id }); break;
    case 'vortex': zone(g, { kind: 'vortex', p, friendly: p, x, y, r: A.r + (has(g, p, 'deepVortex') ? TECH.fx.deepVortex.radius : 0), t0: t, t1: t + A.warn, t2: t + A.warn + A.pull, from: sq.id }); break;
    case 'scorch': { const m = has(g, p, 'longBurn'); zone(g, { kind: 'scorch', p, friendly: p, x, y, r: A.r, t0: t, t1: t + A.warn, t2: t + A.warn + (m ? idiv(A.time * TECH.fx.longBurn.dur, 100) : A.time), dps: m ? idiv(A.dps * TECH.fx.longBurn.dmg, 100) : A.dps, from: sq.id }); break; }
    case 'pin': zone(g, { kind: 'pin', p, friendly: p, x, y, r: A.r, t0: t, t1: t + A.warn, t2: t + A.warn + A.time, from: sq.id }); break;
    case 'jet':
      for (const e of g.squads) {
        if (e.p !== en || e.dead || e.inTr) continue;
        let any = false;
        for (const u of e.units) {
          const l = isqrt(d2(u.x, u.y, x, y)); if (l > A.r) continue;
          const dx = u.x - sq.x, dy = u.y - sq.y, m = isqrt(dx * dx + dy * dy) || 1;
          u.shx = idiv(idiv(dx * A.push, m), A.pushTime); u.shy = idiv(idiv(dy * A.push, m), A.pushTime); u.shT = t + A.pushTime;
          u.dmg += A.dmg; any = true;
        }
        if (any) e.hurt = t;
      }
      areaMiners(g, x, y, A.r, en, A.dmg); break;
    case 'flash': {
      const n = Math.min(A.burn, sq.units.length - 1);
      areaHurt(g, sq.x, sq.y, A.r, en, A.dmg, sq); areaMiners(g, sq.x, sq.y, A.r, en, A.dmg);
      for (let i = 0; i < n; i++) sq.units[sq.units.length - 1 - i].dmg += 100000;
      break;
    }
    case 'strip': {
      let v = 0;
      for (let i = g.wrecks.length - 1; i >= 0; i--) { const w = g.wrecks[i]; if (d2(w.x, w.y, x, y) <= A.r * A.r) { v += w.v; g.wrecks.splice(i, 1); } }
      const cash = idiv(v * ECON.wreckShare, 100); earn(g, p, cash * 100);
      emit(g, 'salvaged', { squad: sq.id, x, y, money: cash }, p); break;
    }
    case 'kindle': {
      areaHurt(g, sq.x, sq.y, A.r, en, A.dmg, sq); areaMiners(g, sq.x, sq.y, A.r, en, A.dmg);
      for (const st of g.structs) if (st.p === en && d2(st.x, st.y, sq.x, sq.y) <= A.r * A.r) st.dmg += A.dmg * 2;
      const two = slotsOf(g, p) < ECON.maxSquads, sx = sq.x, sy = sq.y;
      emit(g, 'burned', { kind: 'furnace', x: sx, y: sy, owner: p }, { x: sx, y: sy, p });
      g.players[p].decoys.push({ x: sx, y: sy, until: t + HEAT.decoy });
      if (sq.cargo) sq.cargo = 0;
      const linked = sq.linked; sq.gone = true; removeSquad(g, sq);
      const born = two ? [spawnSquad(g, p, A.unit, 1, sx - D(1), sy), spawnSquad(g, p, A.unit, 1, sx + D(1), sy)] : [spawnSquad(g, p, A.unit, 2, sx, sy)];
      if (!linked) for (const b of born) { b.linked = false; b.lostAt = t; b.reportAt = t + S(15); }
      break;
    }
    case 'root':
      if (sq.rooted) { uproot(g, sq); break; }
      sq.order = null; sq.ax = sq.x; sq.ay = sq.y; sq.eng = false;
      sq.rooted = newStruct(g, 'relay', p, sq.x, sq.y, { temp: sq.id }).id; break;
    case 'dash': {
      const l = dist(sq.x, sq.y, x, y) || 1;
      sq.dx = idiv((x - sq.x) * 1024, l); sq.dy = idiv((y - sq.y) * 1024, l);
      sq.dash = t + Math.min(A.time, Math.max(4, idiv(l * 100, idiv(UNITS[sq.unit].speed * A.speed, 1)) + 1)); sq.order = null; sq.ax = x; sq.ay = y; break;
    }
    case 'mend':
      for (const f of g.squads) if (f.p === p && !f.dead && !f.inTr && d2(f.x, f.y, x, y) <= A.r * A.r) { const full = unitHp(f.unit, f.level); for (const u of f.units) u.hp = Math.min(full, u.hp + idiv(full * A.heal, 100)); }
      for (const st of g.structs) if (st.p === p && st.kind !== 'core' && d2(st.x, st.y, x, y) <= A.r * A.r) st.hp = Math.min(st.hpMax, st.hp + idiv(st.hpMax * A.heal, 100));
      for (const l of g.lines) if (l.p === p && l.down > t && near(l, x, y, A.r)) { l.down = t; g.linkDirty = true; }
      break;
    case 'toll':
      areaHurt(g, x, y, A.r, en, A.dmg, sq);
      for (const e of g.squads) if (e.p === en && !e.dead && !e.inTr && d2(e.x, e.y, x, y) <= A.r * A.r) { if (g.opt.fear) moraleHit(e, A.morale, 4); for (const u of e.units) { u.slT = t + A.time; u.slP = A.slow; } }
      break;
  }
}
const near = (l, x, y, r) => { const mx = idiv(l.x0 + l.x1, 2), my = idiv(l.y0 + l.y1, 2); return Math.min(d2(l.x0, l.y0, x, y), d2(l.x1, l.y1, x, y), d2(mx, my, x, y)) <= r * r; };

// ---------------------------------------------------------------- zones
export function updateZones(g) {
  const t = g.tick;
  for (const sq of g.squads) for (const u of sq.units) if (u.shT > t) { u.px += u.shx; u.py += u.shy; }
  if (!g.zones.length) return;
  for (const z of g.zones) {
    const en = foe(z.p);
    if (z.quiet && t === z.quiet) emit(g, 'strikeWarning', { x: z.x, y: z.y, r: z.r, at: z.t1, owner: z.p });
    if (t === z.t1) {
      const from = z.from ? squadOf(g, z.from) : null;
      if (z.kind !== 'strike') emit(g, 'zoneLand', { kind: z.kind, x: z.x, y: z.y, r: z.r, owner: z.p }, { x: z.x, y: z.y, p: z.p });
      if (z.kind === 'volley') { areaHurt(g, z.x, z.y, z.r, en, ABILITIES.volley.dmg, from); areaMiners(g, z.x, z.y, z.r, en, ABILITIES.volley.dmg); }
      if (z.kind === 'vortex') {
        const A = ABILITIES.vortex; let n = 0;
        for (const e of g.squads) {
          if (e.p !== en || e.dead || e.inTr) continue;
          let any = false;
          for (const u of e.units) if (d2(u.x, u.y, z.x, z.y) <= z.r * z.r) { u.stun = z.t2 + A.stun; u.vz = z.id; u.dmg += applyDef(g, e, A.dmg); any = true; n++; }
          if (any) { e.hurt = t; if (e.sling) e.sling = null; if (e.rooted) uproot(g, e); }
        }
        areaMiners(g, z.x, z.y, z.r, en, A.minerDmg);
        if (n >= 8) g.log.push({ tick: t, type: 'vortex', p: z.p, x: z.x, y: z.y, n });
      }
      if (z.kind === 'strike') strikeLand(g, z);
    }
    if (t > z.t1 && t <= z.t2) {
      if (z.kind === 'vortex') for (const e of g.squads) if (e.p === en && !e.inTr) for (const u of e.units) if (u.vz === z.id) {
        const left = z.t2 - t + 1, dx = z.x - u.x, dy = z.y - u.y; // packed around the centre, not on one point
        if (d2(u.x, u.y, z.x, z.y) > D(0.7) * D(0.7)) { u.px += idiv(dx, left); u.py += idiv(dy, left); }
      }
      if (z.kind === 'scorch' && (t - z.t1) % 5 === 0) { areaHurt(g, z.x, z.y, z.r, en, idiv(z.dps, 4), null); areaMiners(g, z.x, z.y, z.r, en, idiv(z.dps, 4)); }
      if (z.kind === 'pin') for (const e of g.squads) if (e.p === en && !e.inTr) for (const u of e.units) if (d2(u.x, u.y, z.x, z.y) <= z.r * z.r) { u.slT = t + 2; u.slP = ABILITIES.pin.slow; }
    }
  }
  g.zones = g.zones.filter((z) => z.t2 > t);
}
const applyDef = (g, e, v) => idiv(v * (100 - Math.min(35, defence(g, e))), 100);
function strikeLand(g, z) {
  let dead = 0;
  for (const e of g.squads) {
    if (e.dead || e.inTr) continue;
    for (const u of e.units) {
      const q = isqrt(d2(u.x, u.y, z.x, z.y)); if (q > z.r) continue;
      const v = applyDef(g, e, STRIKE.edge + idiv((STRIKE.dmg - STRIKE.edge) * (z.r - q), z.r));
      u.dmg += v; e.hurt = g.tick; if (v >= u.hp) dead++;
    }
  }
  for (const st of g.structs) if (st.p >= 0 && st.hpMax && d2(st.x, st.y, z.x, z.y) <= z.r * z.r) { st.dmg += idiv(STRIKE.dmg * STRIKE.structPct, 100); if (st.miners > 0) st.mdmg += STRIKE.dmg; }
  // the flash is seen from everywhere, the dead only by those with eyes there
  for (const pl of g.players) emit(g, 'strikeLand', { kind: 'strike', x: z.x, y: z.y, r: z.r, owner: z.p, kills: pl.fog[cellAt(g, z.x, z.y)] === 2 ? dead : 0 }, pl.i);
  g.log.push({ tick: g.tick, type: 'strike', p: z.p, x: z.x, y: z.y, n: dead });
}
export function callStrike(g, p, x, y) {
  const t = g.tick;
  g.players[p].strikeAt = t + STRIKE.cd;
  // 'quiet' = the tick at which the other side is told
  zone(g, { kind: 'strike', p, friendly: -1, x, y, r: STRIKE.r, t0: t, t1: t + STRIKE.delay, t2: t + STRIKE.delay + 1, quiet: t + STRIKE.delay - STRIKE.warn, from: 0 });
  emit(g, 'strikeCalled', { x, y, at: t + STRIKE.delay }, p);
}

// ---------------------------------------------------------------- transports
export function unboard(g, tr, at) {
  if (tr.miners) {
    let st = null, bd = D(3) * D(3);
    for (const s of g.structs) if (s.p === tr.p && (s.kind === 'well' || s.kind === 'core')) { const q = d2(s.x, s.y, tr.x, tr.y); if (q < bd || (s.kind === 'core' && q < D(6) * D(6) && !st)) { bd = q; st = s; } }
    if (st) {
      if (st.kind === 'well' && st.done) { st.miners = Math.min(ECON.miners, st.miners + tr.miners); st.mhp = ECON.minerHp; st.away = false; st.stop = g.tick; }
      else { earn(g, tr.p, ECON.evacBonus * 100); g.rescued[tr.p] += tr.miners; }
      emit(g, 'minersSafe', { n: tr.miners, at: st.id, x: tr.x, y: tr.y }, tr.p); tr.miners = 0;
    }
  }
  const c = squadOf(g, tr.cargo);
  tr.cargo = 0;
  if (!c) return;
  c.inTr = 0; c.order = null; c.linked = tr.linked; c.lostAt = tr.lostAt; c.reportAt = tr.reportAt; c.outT = tr.outT;
  const q = snap(g._nav, NAV.ground, at.x, at.y);
  for (let i = 0; i < c.units.length; i++) {
    const u = c.units[i], o = slot(c.unit, i); let x = q.x + o[0], y = q.y + o[1];
    if (!walk(g._nav, NAV.ground, x, y)) { const s = snap(g._nav, NAV.ground, x, y); x = s.x; y = s.y; }
    u.x = u.nx = u.mx = x; u.y = u.ny = u.my = y; u.mv = 0; u.tk = 0; u.dmg = 0; u.stop = 0; u.cd = g.tick + 6;
  }
  centre(c); c.ax = q.x; c.ay = q.y; c.eng = false; c.conT = g.tick; c.rest = 0;
  emit(g, 'unloaded', { squad: c.id, transport: tr.id, x: c.x, y: c.y, owner: c.p }, c.linked ? c.p : -1);
  emit(g, 'dropped', { squad: c.id, x: c.x, y: c.y, owner: c.p }, { x: c.x, y: c.y, p: c.p });
  if (c.landCast) { const k = c.landCast; c.landCast = null; if (c.cdA <= g.tick) doCast(g, c, k.x, k.y); }
}

// ---------------------------------------------------------------- faction abilities
export function factionCast(g, p, c) {
  const pl = g.players[p], F = FACTION_ABILITIES[pl.faction][c.slot], st = pl.fac[c.slot], t = g.tick;
  st.at = t + F.cd; if (F.charges) st.left--;
  pl.stats.casts++;
  switch (F.id) {
    case 'earlyTide': g.tide.at = Math.min(g.tide.at, t + TIDE.warn); emit(g, 'tideWarning', { at: g.tide.at, called: true, owner: p }); break;
    case 'fallBack':
      for (const sq of g.squads) {
        if (sq.p !== p || sq.ai || sq.dead || sq.inTr || sq.mute || (c.squad && c.squad !== 'all' && c.squad !== sq.id)) continue;
        fallOne(g, sq);
      }
      emit(g, 'fallBack', { owner: p }, p); break;
    case 'burnDown': burnDown(g, p, structOf(g, c.target), c.choice === 'troops', F); break;
    case 'sacrifice': {
      const a = squadOf(g, c.squad), b = squadOf(g, c.target);
      emit(g, 'sacrifice', { squad: a.id, target: b.id, x: a.x, y: a.y, owner: p }, { x: a.x, y: a.y, p });
      a.gone = true; pl.stats.lost += squadPower(a.unit, a.level); removeSquad(g, a);
      b.frenzy = t + F.time; b.routTo = 0; b.morale = 10000;
      const full = unitHp(b.unit, b.level); for (const u of b.units) u.hp = Math.min(full, u.hp + idiv(full * F.heal, 100)); break;
    }
    case 'sling': {
      const sq = squadOf(g, c.squad), way = slingWay(g, p, sq, c.target);
      if (!way) { st.at = t; emit(g, 'rejected', { command: 'faction', cmd: 'faction', reason: 'noLine', squad: c.squad }, p); break; } // the order came by boat and the line is gone
      if (sq.rooted) uproot(g, sq);
      let len = 0; const pts = [{ x: sq.x, y: sq.y }, ...way.pts]; const at = [0];
      for (let i = 1; i < pts.length; i++) { len += dist(pts[i].x, pts[i].y, pts[i - 1].x, pts[i - 1].y); at.push(len); }
      sq.order = null; sq.eng = false; sq.tac = 'none'; sq.sling = { pts, at, len: len || 1, t0: t, t1: t + F.time, lines: way.lines };
      emit(g, 'sling', { squad: sq.id, x: sq.x, y: sq.y, to: c.target, tx: pts[pts.length - 1].x, ty: pts[pts.length - 1].y, owner: p }, { x: sq.x, y: sq.y, p }); break;
    }
    case 'overload': {
      const s = structOf(g, c.target); s.over = t + F.time; s.stop = Math.max(s.stop, t + F.time + F.stop); s.cd = t;
      emit(g, 'overload', { id: s.id, x: s.x, y: s.y, owner: p }, { x: s.x, y: s.y, p }); break;
    }
  }
}
export function fallOne(g, sq) { if (sq.inTr) return; sq.fall = g.tick + FACTION_ABILITIES.ebb[1].time; if (sq.routTo <= g.tick) giveOrder(g, sq, { type: 'retreat', path: [homeOf(g, sq)], i: 0 }); }
function burnDown(g, p, st, troops, F) {
  const t = g.tick, x = st.x, y = st.y, kind = st.kind;
  g.players[p].decoys.push({ x, y, until: t + HEAT.decoy });
  emit(g, 'burned', { id: st.id, kind, x, y, owner: p, choice: troops ? 'troops' : 'cash' }, { x, y, p });
  destroy(g, st, p, 'burned');
  if (kind === 'well') { st.ruin = t + F.stop; }
  g.players[p].burnt++;
  if (troops) { spawnSquad(g, p, F.unit, 1, x + (x < g.map.w * 128 ? D(1.5) : -D(1.5)), y); return; }
  let cash = kind === 'relay' ? F.relayCash : F.cash; // a beacon costs 50: burning it must not be a mint
  if (has(g, p, 'richAsh')) cash = idiv(cash * TECH.fx.richAsh.cash, 100);
  for (const sq of g.squads) if (sq.p === p && sq.unit === 'stripper' && !sq.dead && d2(sq.x, sq.y, x, y) < PASSIVE.stripperReach * PASSIVE.stripperReach) { cash = idiv(cash * PASSIVE.stripperBurn, 100); break; }
  earn(g, p, cash * 100);
}
// the way along whole lines from the node next to the squad to the chosen one
export function slingWay(g, p, sq, target) {
  const F = FACTION_ABILITIES.chord[0], goal = structOf(g, target);
  if (!goal || goal.p !== p || !goal.conn) return null;
  let start = null, bd = F.reach * F.reach;
  for (const s of g.structs) if (s.p === p && s.conn) { const q = d2(s.x, s.y, sq.x, sq.y); if (q <= bd) { bd = q; start = s; } }
  if (!start) return null;
  if (start === goal) return null;
  const from = new Map([[start.id, null]]), queue = [start.id];
  while (queue.length && !from.has(goal.id)) {
    const a = queue.shift();
    for (const l of g.lines) if (l.p === p && l.down <= g.tick && (l.a === a || l.b === a)) { const b = l.a === a ? l.b : l.a; if (!from.has(b) && structOf(g, b)) { from.set(b, { a, l: l.id }); queue.push(b); } }
  }
  if (!from.has(goal.id)) return null;
  const pts = [], lines = [];
  for (let c = goal.id; c !== null;) { const s = structOf(g, c); pts.push({ x: s.x, y: s.y }); const f = from.get(c); if (!f) break; lines.push(f.l); c = f.a; }
  pts.reverse(); lines.reverse();
  return { pts, lines };
}
export function updateSlings(g) {
  const t = g.tick;
  for (const sq of g.squads) {
    const s = sq.sling; if (!s) continue;
    let cut = false;
    for (const id of s.lines) { const l = g.lines.find((q) => q.id === id); if (!l || l.down > t) cut = true; }
    const done = t >= s.t1, pos = Math.min(s.len, idiv(s.len * (t - s.t0), s.t1 - s.t0));
    let k = 1; while (k < s.pts.length - 1 && s.at[k] < pos) k++;
    const a = s.pts[k - 1], b = s.pts[k], seg = s.at[k] - s.at[k - 1] || 1, m = clamp(pos - s.at[k - 1], 0, seg);
    let x = a.x + idiv((b.x - a.x) * m, seg), y = a.y + idiv((b.y - a.y) * m, seg);
    if (done || cut) {
      sq.sling = null; const q = snap(g._nav, NAV.ground, x + (done ? D(1.6) : 0), y); x = q.x; y = q.y;
      sq.ax = x; sq.ay = y; sq.outT = 0;
      if (cut && !done) { sq.stunT = t + FACTION_ABILITIES.chord[0].stun; emit(g, 'slingCut', { squad: sq.id, x, y, owner: sq.p }, { x, y, p: sq.p }); }
      else emit(g, 'slingLand', { squad: sq.id, x, y, owner: sq.p }, { x, y, p: sq.p });
    }
    for (let i = 0; i < sq.units.length; i++) {
      const u = sq.units[i], o = slot(sq.unit, i); let ux = x + (done || cut ? o[0] : idiv(o[0], 2)), uy = y + (done || cut ? o[1] : idiv(o[1], 2));
      if ((done || cut) && !walk(g._nav, NAV.ground, ux, uy)) { const q = snap(g._nav, NAV.ground, ux, uy); ux = q.x; uy = q.y; }
      u.x = u.nx = clamp(ux, 256, g.map.w * 256 - 257); u.y = u.ny = clamp(uy, 256, g.map.h * 256 - 257); u.mv = 0; u.tk = 0; u.moved = t;
    }
    sq.x = x; sq.y = y;
  }
}
export { capOf, powerOf, cutLine, covered, cellAt, navKind, LINE, addMember, clamp };
