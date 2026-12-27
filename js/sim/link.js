// Who can be reached and who sees what: link circles, Chord lines, couriers, reports, fog, sensors.
import { LINK, LIGHT, SIGHT, LINE, UNITS, HEAT, SCOUT, MORALE, TECH, S, D } from './data.js';
import { squadOf, structOf, emit, cellAt, highAt, isFlood, has, foe, sumHp, moraleHit, dist, d2, clamp, idiv, removeSquad } from './core.js';
import { flagShip } from './light.js';
import { segDist2 } from './fx.js';
import { apply } from './commands.js';
import { queueRebuild } from './economy.js';
import { stateOf, moraleWord } from './squads.js';

const kindR = (k) => (k === 'relay' || k === 'core' || k === 'well');
const isNode = (s, p) => s.p === p && s.done && kindR(s.kind);

export function relink(g) {
  g.linkDirty = false;
  for (const pl of g.players) {
    const p = pl.i, before = g._snap || (g._snap = []); before.length = 0;
    const chord = pl.faction === 'chord';
    if (chord) for (const sq of g.squads) if (sq.p === p && !sq.dead && sq.linked && sq.cov && !sq.sling) before.push(sq);
    let pct = 100;
    if (pl.faction === 'ebb') pct = isFlood(g) ? LINK.flood : has(g, p, 'longReach') ? TECH.fx.longReach.linkEbb : LINK.ebb;
    const nodes = [];
    for (const s of g.structs) {
      if (!isNode(s, p)) { if (s.p === p) { s.conn = false; s.lr = 0; } continue; }
      s.lr = idiv(LINK.radius[pl.faction][s.kind] * pct, 100);
      s.conn = s.kind === 'core'; nodes.push(s);
    }
    if (chord) relines(g, p, nodes);
    for (let grow = true; grow;) {
      grow = false;
      for (const a of nodes) {
        if (a.conn) continue;
        for (const b of nodes) {
          if (!b.conn) continue;
          const joined = chord ? lineUp(g, a.id, b.id) : d2(a.x, a.y, b.x, b.y) <= (a.lr + b.lr) * (a.lr + b.lr) && !parted(g, a.x, a.y, b.x, b.y);
          if (joined) { a.conn = grow = true; break; }
        }
      }
    }
    pl.wellsConn = 0;
    for (const s of nodes) if (s.kind === 'well' && s.conn) pl.wellsConn++;
    if (chord && before.length) {
      for (const sq of before) if (!covered(g, p, sq.x, sq.y)) cutOff(g, sq);
    }
    pl.cutting = false;
  }
  g.softCut = false;
}
function lineUp(g, a, b) {
  for (const l of g.lines) if (l.down <= g.tick && ((l.a === a && l.b === b) || (l.a === b && l.b === a))) return true;
  return false;
}
function relines(g, p, nodes) { // keep every node on the net, with one spare line where a neighbour is close
  const byId = (id) => nodes.find((n) => n.id === id);
  g.lines = g.lines.filter((l) => l.p !== p || (byId(l.a) && byId(l.b)));
  const mine = g.lines.filter((l) => l.p === p);
  const longer = has(g, p, 'longSpan') ? TECH.fx.longSpan.range : 100;
  const span = (n) => idiv(LINE.span[n.kind] * longer, 100);
  const group = new Map(nodes.map((n) => [n.id, n.id]));
  const merge = (a, b) => { const x = group.get(a), y = group.get(b); if (x !== y) for (const [k, v] of group) if (v === y) group.set(k, x); };
  for (const l of mine) merge(l.a, l.b);
  const add = (a, b, fresh) => {
    const l = { id: 5000 + 1000 * p + (++g.players[p].lnSeq), p, a: a.id, b: b.id, x0: a.x, y0: a.y, x1: b.x, y1: b.y, down: fresh ? 0 : g.tick + LINE.repair, cut: 0, by: '' };
    g.lines.push(l); mine.push(l); merge(a.id, b.id); if (!fresh) l.by = 'lost';
  };
  const linked = (a, b) => mine.some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id));
  for (;;) {
    let best = null, bd = 1e12;
    for (const a of nodes) for (const b of nodes) {
      if (a.id >= b.id || group.get(a.id) === group.get(b.id)) continue;
      const q = d2(a.x, a.y, b.x, b.y), m = Math.max(span(a), span(b));
      if (q <= m * m && q < bd) { bd = q; best = [a, b]; }
    }
    if (!best) break;
    const fresh = best[0].fresh || best[1].fresh;
    add(best[0], best[1], !!fresh);
  }
  for (const n of nodes) {
    if (!n.fresh) continue;
    let best = null, bd = LINE.extra * LINE.extra;
    for (const b of nodes) { if (b === n || linked(n, b)) continue; const q = d2(n.x, n.y, b.x, b.y); if (q < bd) { bd = q; best = b; } }
    if (best) add(n, best, true);
    n.fresh = false;
  }
}
function cutOff(g, sq) {
  if (g.players[sq.p].cutting) sq.burst = g.tick + LINE.burst.time;
  else if (!g.softCut) { moraleHit(sq, MORALE.cutLoss, 3); sq.regroup = g.tick + MORALE.regroup; }
  sq.outT = LINK.lostAfter;
}
export function cutLine(g, l, how) {
  l.by = how; l.cut = 0;
  l.down = g.tick + (has(g, l.p, 'twinLine') ? idiv(LINE.repair * TECH.fx.twinLine.repair, 100) : LINE.repair);
  g.linkDirty = true;
  const x = idiv(l.x0 + l.x1, 2), y = idiv(l.y0 + l.y1, 2);
  emit(g, 'lineCut', { line: l.id, x, y, owner: l.p, how }, { x, y, p: l.p });
}
export function updateLines(g) { // every 5 ticks: an enemy standing on a line saws through it
  for (const l of g.lines) {
    if (l.down > g.tick) continue;
    if (l.by) { l.by = ''; g.linkDirty = true; emit(g, 'lineBack', { line: l.id }, l.p); }
    const need = has(g, l.p, 'twinLine') ? idiv(LINE.cutTime * TECH.fx.twinLine.cut, 100) : LINE.cutTime;
    let on = false;
    for (const sq of g.squads) {
      if (sq.p === l.p || sq.dead || sq.inTr || sq.sling || (sq.order && sq.order.type === 'retreat')) continue;
      if (segDist2(sq.x, sq.y, l.x0, l.y0, l.x1, l.y1) > D(4) * D(4)) continue;
      for (const u of sq.units) if (segDist2(u.x, u.y, l.x0, l.y0, l.x1, l.y1) <= LINE.touch * LINE.touch) { on = true; break; }
      if (on) break;
    }
    l.cut = on ? l.cut + 5 : Math.max(0, l.cut - 5);
    if (l.cut >= need) cutLine(g, l, 'enemy');
  }
}

// at flood the river of The Ford swallows radio: no circle reaches from bank to bank (cables do)
const parted = (g, ax, ay, bx, by) => { const b = g.map.bank; if (!b || !isFlood(g)) return false; const u = b[cellAt(g, ax, ay)], v = b[cellAt(g, bx, by)]; return u !== v && u > 0 && v > 0; };
export function covered(g, p, x, y) {
  for (const s of g.structs) if (s.p === p && s.conn && d2(s.x, s.y, x, y) <= s.lr * s.lr && !parted(g, s.x, s.y, x, y)) return true;
  const f = flagShip(g, p); // the flag squad carries a small circle of its own
  return !!f && !f.dead && d2(f.x, f.y, x, y) <= LIGHT.circle * LIGHT.circle && !parted(g, f.x, f.y, x, y);
}
export function nearestConn(g, p, x, y) {
  let best = null, bd = 1e12;
  for (const s of g.structs) if (s.p === p && s.conn) { const q = d2(s.x, s.y, x, y); if (q < bd) { bd = q; best = s; } }
  return best;
}

export function report(g, sq) {
  const k = sq.known;
  k.x = sq.x; k.y = sq.y; k.tick = g.tick; k.n = sq.units.length; k.hp = sumHp(sq);
  k.state = stateOf(g, sq); k.morale = moraleWord(g, sq); k.unc = 0;
}
export function updateLink(g) {
  for (const sq of g.squads.slice()) {
    if (sq.dead) {
      if (sq.cour && g.tick >= sq.cour.t1) { emit(g, 'courierLost', { squad: sq.id, x: sq.cour.x, y: sq.cour.y }, sq.p); sq.cour = null; }
      if (g.tick >= sq.notify) { emit(g, 'squadLost', { squad: sq.id, unit: sq.unit, x: sq.known.x, y: sq.known.y }, sq.p); queueRebuild(g, sq); removeSquad(g, sq); }
      continue;
    }
    if (!g.opt.link && !sq.mute) { sq.linked = true; if (g.tick % 2 === 0) report(g, sq); courier(g, sq); continue; }
    if (sq.mute) { sq.linked = false; sq.cov = false; sq.reportAt = 1 << 30; continue; } // out of reach for good: the last word stands
    const inside = sq.sling || sq.ai ? true : covered(g, sq.p, sq.x, sq.y); sq.cov = inside;
    if (sq.linked) {
      sq.outT = inside ? 0 : sq.outT + 1;
      if (sq.outT >= LINK.lostAfter) {
        report(g, sq);
        sq.linked = false; sq.lostAt = g.tick; sq.inT = 0; sq.outT = 0; sq.reportAt = g.tick + LINK.reportEvery;
        g.players[sq.p].stats.lostN++;
        emit(g, 'linkLost', { squad: sq.id, x: sq.x, y: sq.y }, sq.p);
      } else report(g, sq);
    } else {
      g.players[sq.p].stats.lostTicks++;
      sq.inT = inside ? sq.inT + 1 : 0;
      if (sq.inT >= LINK.backAfter) {
        const was = sq.known.n;
        sq.linked = true; sq.inT = 0; sq.outT = 0;
        if (g.tick - sq.relinkAt >= MORALE.relinkEvery) { sq.relinkAt = g.tick; sq.morale = Math.min(MORALE.max, sq.morale + MORALE.relink); }
        report(g, sq);
        emit(g, 'linkBack', { squad: sq.id, x: sq.x, y: sq.y, lostTicks: g.tick - sq.lostAt, lost: Math.max(0, was - sq.units.length), state: sq.known.state }, sq.p);
      } else if (g.tick >= sq.reportAt) {
        sq.reportAt = g.tick + LINK.reportEvery; report(g, sq);
        emit(g, 'report', { squad: sq.id, x: sq.x, y: sq.y, n: sq.units.length, state: sq.known.state }, sq.p);
      } else sq.known.unc = Math.min(LINK.uncertainMax, sq.known.unc + LINK.uncertainPerTick);
    }
    courier(g, sq);
  }
}
export function sendCourier(g, sq, cmd) {
  const from = nearestConn(g, sq.p, sq.known.x, sq.known.y) || { x: sq.known.x, y: sq.known.y };
  const t = clamp(idiv(dist(from.x, from.y, sq.known.x, sq.known.y), LINK.courierSpeed), LINK.courierMin, LINK.courierMax);
  sq.cour = { cmd, t0: g.tick, t1: g.tick + t, x0: from.x, y0: from.y, x: sq.known.x, y: sq.known.y };
  emit(g, 'courierSent', { squad: sq.id, eta: t, x: sq.known.x, y: sq.known.y }, sq.p);
}
function courier(g, sq) {
  const c = sq.cour;
  if (!c || g.tick < c.t1) return;
  sq.cour = null;
  if (d2(sq.x, sq.y, c.x, c.y) > LINK.courierFind * LINK.courierFind) { emit(g, 'courierLost', { squad: sq.id, x: c.x, y: c.y }, sq.p); return; }
  if (!sq.linked) { report(g, sq); sq.reportAt = g.tick + LINK.reportEvery; }
  emit(g, 'courierHere', { squad: sq.id, x: sq.x, y: sq.y }, sq.p);
  apply(g, sq.p, c.cmd, true);
}

// ---------------------------------------------------------------- sight
const SPAN = new Map();
function spans(r) { // half-widths in cells for each row of a disc
  const R = r >> 8; let s = SPAN.get(R);
  if (!s) {
    s = [];
    for (let y = -R; y <= R; y++) { let x = 0; while ((x + 1) * (x + 1) + y * y <= R * R + R) x++; s.push(x); }
    SPAN.set(R, s);
  }
  return s;
}
function stamp(g, fog, x, y, r) {
  const { w, h } = g._nav, ter = g.map.terrain, cx = x >> 8, cy = y >> 8, R = r >> 8, sp = spans(r);
  const up = ter[cy * w + cx] === 1, near = idiv(R * SIGHT.uphill, 100), n2 = near * near;
  for (let j = -R; j <= R; j++) {
    const yy = cy + j; if (yy < 0 || yy >= h) continue;
    const hw = sp[j + R], a = Math.max(0, cx - hw), b = Math.min(w - 1, cx + hw), row = yy * w;
    if (up) for (let i = a; i <= b; i++) fog[row + i] = 2;
    else for (let i = a; i <= b; i++) { if (ter[row + i] !== 1 || (i - cx) * (i - cx) + j * j <= n2) fog[row + i] = 2; }
  }
}
// can this squad itself see the point (used when it is out of link)
export function ownEyes(g, sq, x, y) {
  let r = UNITS[sq.unit].sight;
  if (highAt(g, x, y) && !highAt(g, sq.x, sq.y)) r = idiv(r * SIGHT.uphill, 100);
  return d2(sq.x, sq.y, x, y) <= r * r;
}
export const seesCell = (g, p, x, y) => g.players[p].fog[cellAt(g, x, y)] === 2;
export function squadSees(g, sq, e) { // e: enemy squad
  if (e.dead || e.inTr) return false;
  if (sq.linked) { const m = g.players[sq.p].mem[e.id]; return !!m && m.tick >= g.fogTick; }
  for (const u of e.units) if (ownEyes(g, sq, u.x, u.y)) return true;
  return false;
}
export function updateFog(g) {
  g.fogTick = g.tick;
  const seen = g._stamp || (g._stamp = new Int32Array(g._nav.n));
  for (const pl of g.players) {
    const f = pl.fog, p = pl.i, key = g.tick * 2 + p + 1;
    for (let i = 0; i < f.length; i++) if (f[i] === 2) f[i] = 1;
    for (const s of g.structs) if (s.p === p && s.done && SIGHT[s.kind]) stamp(g, f, s.x, s.y, SIGHT[s.kind]);
    for (const sq of g.squads) {
      if (sq.p !== p || sq.dead || !sq.linked || sq.inTr) continue;
      const r = UNITS[sq.unit].sight;
      for (const u of sq.units) { const c = cellAt(g, u.x, u.y); if (seen[c] === key) continue; seen[c] = key; stamp(g, f, u.x, u.y, r); }
    }
    if (g.mission) for (const e of g.mission.eyes) if (e.p === p && e.until > g.tick) stamp(g, f, e.x, e.y, e.r);
    if (pl.scout.state === 'out') stamp(g, f, pl.scout.x, pl.scout.y, SCOUT.sight);
    for (const sq of g.squads) if (sq.p === p && !sq.linked && !sq.dead && !sq.inTr) for (const u of sq.units) if (f[cellAt(g, u.x, u.y)] === 2) { // other eyes on a lost squad
      const k = sq.known; k.x = sq.x; k.y = sq.y; k.tick = g.tick; k.n = sq.units.length; k.hp = sumHp(sq); k.unc = 0; break;
    }
    // what this side now remembers
    const mem = pl.mem;
    for (const e of g.squads) {
      if (e.p === p || e.dead || e.inTr) continue;
      let vis = false;
      for (const u of e.units) if (f[cellAt(g, u.x, u.y)] === 2) { vis = true; break; }
      if (!vis) continue;
      const m = mem[e.id] || (mem[e.id] = {});
      m.x = e.x; m.y = e.y; m.tick = g.tick; m.unit = e.unit; m.level = e.level; m.n = e.units.length; m.max = e.max; m.hp = sumHp(e); m.linked = e.linked; m.stance = e.stance;
      m.state = stateOf(g, e); m.morale = moraleWord(g, e);
    }
    for (const id in mem) if (g.tick - mem[id].tick > SIGHT.ghost) delete mem[id];
    const ms = pl.memS;
    for (const s of g.structs) {
      if (s.p === p || f[cellAt(g, s.x, s.y)] !== 2) continue;
      if (s.kind === 'tech' && !ms[s.id] && s.p >= 0) emit(g, 'seenTech', { id: s.id, x: s.x, y: s.y }, p);
      ms[s.id] = { kind: s.kind, p: s.p, x: s.x, y: s.y, hp: s.hp, hpMax: s.hpMax, done: s.done, prog: s.prog, miners: s.miners || 0, stop: s.stop || 0, ruin: s.ruin || 0, tick: g.tick, over: s.over || 0, high: s.high };
    }
    for (const id in ms) { const m = ms[id]; if (m.tick < g.tick && f[cellAt(g, m.x, m.y)] === 2 && (!structOf(g, +id) || structOf(g, +id).p === p)) delete ms[id]; }
  }
}
export function updateHeat(g) { // sensors: rough blips, a burning house looks just like a squad
  for (const pl of g.players) {
    const p = pl.i, blips = [];
    const felt = (x, y) => { for (const s of g.structs) if (s.p === p && s.conn && d2(s.x, s.y, x, y) <= HEAT[s.kind] * HEAT[s.kind]) return true; return false; };
    const put = (x, y) => { if (felt(x, y)) blips.push({ x: idiv(x, HEAT.grid) * HEAT.grid + (HEAT.grid >> 1), y: idiv(y, HEAT.grid) * HEAT.grid + (HEAT.grid >> 1), tick: g.tick }); };
    for (const e of g.squads) if (e.p !== p && !e.dead && !e.inTr) put(e.x, e.y);
    for (const d of g.players[foe(p)].decoys) if (d.until > g.tick) put(d.x, d.y);
    blips.sort((a, b) => a.y - b.y || a.x - b.x);
    pl.heat = blips;
  }
}
export { squadOf, S };
