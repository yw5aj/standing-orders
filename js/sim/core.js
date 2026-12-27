// State helpers shared by all systems: entities, events, damage.
import { C, UNITS, LEVEL, COMBAT, MORALE, ECON, STRUCT, TECH, PASSIVE, ABILITIES, FACTION_ABILITIES, LINE, S } from './data.js';
import { d2, dist, isqrt, clamp, idiv, face32 } from './fx.js';
import { NAV, walk, snap } from './nav.js';

// ---- lookups
export const squadOf = (g, id) => g._sq.get(id) || null;
export const structOf = (g, id) => { for (const s of g.structs) if (s.id === id) return s; return null; };
export const unitOf = (g, id) => g._un.get(id) || null;
export const foe = (p) => 1 - p;
export const cellAt = (g, x, y) => (y >> 8) * g._nav.w + (x >> 8);
export const highAt = (g, x, y) => g.map.terrain[cellAt(g, x, y)] === 1;
export const isFlood = (g) => g.tide.phase === 0;
export const tidal = (g) => g.tide.live;                  // is an Ebb player in the match
export const has = (g, p, id) => {                         // finished tech
  const t = g.players[p].tech;
  return (t[0] && t[0].done && t[0].id === id) || (t[1] && t[1].done && t[1].id === id);
};
export const techFx = (id) => TECH.fx[id];
export function navKind(g, sq) {
  const flood = !tidal(g) || isFlood(g);
  if (UNITS[sq.unit].hover) return flood ? NAV.hover : NAV.hoverDry;
  if (!isFlood(g)) return NAV.ground;
  if (!tidal(g)) return g.map.ford ? NAV.flood : NAV.ground;
  return UNITS[sq.unit].faction === 'ebb' ? NAV.tideborn : NAV.wade;
}
export const inFire = (g, x, y) => !!g.map.ford && isFlood(g) && g.map.ford[cellAt(g, x, y)] === 1;
export function dryCell(g, kind, x, y) { // nearest open cell that the flood does not reach
  const { w, h } = g._nav, cx = x >> 8, cy = y >> 8, cost = g._nav.cost[kind];
  for (let r = 1; r < 16; r++) {
    let best = null, bd = 1e12;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += (Math.abs(j) === r ? 1 : 2 * r)) {
      const qx = cx + i, qy = cy + j; if (qx < 1 || qy < 1 || qx >= w - 1 || qy >= h - 1) continue;
      const q = qy * w + qx; if (!cost[q] || g.map.ford[q]) continue;
      const e = d2(qx * 256 + 128, qy * 256 + 128, x, y); if (e < bd) { bd = e; best = { x: qx * 256 + 128, y: qy * 256 + 128 }; }
    }
    if (best) return best;
  }
  return { x, y };
}
export const squadPower = (unit, level) => idiv(UNITS[unit].power * LEVEL.power[level - 1], 100);
export const memberCost = (unit, level) => idiv(squadPower(unit, level) * 100, UNITS[unit].n[level - 1]); // 1/100
export const unitHp = (unit, level) => idiv(UNITS[unit].hp * LEVEL.hp[level - 1], 100);
export const sumHp = (sq) => { let h = 0; for (const u of sq.units) h += u.hp; return h; };
export const asleep = (g, sq) => sq.sleep > g.tick || sq.pulled > 0;
export const ownSquads = (g, p) => g.squads.filter((s) => s.p === p);

// ---- events. mask: bit p = player p may read it
export function emit(g, type, data, to) {
  let mask = 3;
  if (to === undefined) mask = 3;
  else if (typeof to === 'number') mask = to < 0 ? 0 : 1 << to;
  else { // at a place: whoever has eyes there, plus an optional owner
    const c = cellAt(g, to.x, to.y);
    mask = (g.players[0].fog[c] === 2 ? 1 : 0) | (g.players[1].fog[c] === 2 ? 2 : 0);
    if (to.p !== undefined) mask |= 1 << to.p;
  }
  if (mask) g.events.push({ _mask: mask, tick: g.tick, type, ...data });
}
export function emitShot(g, u, tx, ty, tid) {
  const f0 = g.players[0].fog, f1 = g.players[1].fog, a = cellAt(g, u.x, u.y), b = cellAt(g, tx, ty);
  const src = (f0[a] === 2 ? 1 : 0) | (f1[a] === 2 ? 2 : 0), dst = (f0[b] === 2 ? 1 : 0) | (f1[b] === 2 ? 2 : 0);
  if (src) g.events.push({ _mask: src, tick: g.tick, type: 'shot', unit: u.id, kind: u._q.unit, owner: u._q.p, x: u.x, y: u.y, tx, ty, target: tid });
  const only = dst & ~src;                                // the shooter stays hidden
  if (only) g.events.push({ _mask: only, tick: g.tick, type: 'hit', x: tx, y: ty, target: tid });
}

// ---- formation slots: a hex spiral, scaled by body size
const SPIRAL = [];
for (let r = 0; SPIRAL.length < 24; r++) {
  const ring = [];
  for (let j = -r; j <= r; j++) for (let i = -r * 2; i <= r * 2; i++) {
    if ((i + j) & 1) continue;
    const m = Math.max(Math.abs(j), idiv(Math.abs(i) + Math.abs(j), 2));
    if (m === r) ring.push([i, j]);
  }
  for (const q of ring) SPIRAL.push(q);
}
export function slot(unit, k) {
  const s = UNITS[unit].r + 14, q = SPIRAL[k % SPIRAL.length];
  return [q[0] * s, idiv(q[1] * s * 7, 4)];
}

// ---- squads
export function spawnUnit(g, sq, x, y, hp) {
  const pl = g.players[sq.p], kind = UNITS[sq.unit].hover ? NAV.hover : NAV.ground;
  if (!walk(g._nav, kind, x, y)) { const q = snap(g._nav, kind, x, y); x = q.x; y = q.y; }
  const u = {
    id: 100000 * (sq.p + 1) + (++pl.uSeq), x, y, hp, face: sq.p ? 16 : 0,
    cd: g.tick + (pl.uSeq * 7) % 10, stop: 0, tk: 0, tg: 0, mx: x, my: y, mv: 0, moved: 0, dmg: 0, aim: 0,
    slT: 0, slP: 100, stun: 0, fd: 0, px: 0, py: 0, nx: x, ny: y, tk0: 0, shx: 0, shy: 0, shT: 0, vz: 0, _q: sq,
  };
  sq.units.push(u); g._un.set(u.id, u);
  return u;
}
export function spawnSquad(g, p, unit, level, x, y) {
  const pl = g.players[p], n = UNITS[unit].n[level - 1];
  const kind = UNITS[unit].hover ? NAV.hover : NAV.ground;
  const c = snap(g._nav, kind, x, y); x = c.x; y = c.y;
  const sq = {
    id: 1000 * (p + 1) + (++pl.sSeq), p, unit, level, units: [], max: n, x, y,
    linked: true, cov: false, outT: 0, inT: 0, lostAt: 0, reportAt: 0, relinkAt: -MORALE.relinkEvery,
    stance: 'skirmish', order: null, ax: x, ay: y, focus: 0, manual: 0,
    morale: MORALE.max, routTo: 0, calm: 0, shake: 0, reason: '', why: [0, 0, 0, 0, 0],
    cdA: 0, cdLen: 1, brace: 0, rage: 0, surge: 0, frenzy: 0, burst: 0, fall: 0, hot: 0, regroup: 0, stunT: 0, dash: 0, dx: 0, dy: 0,
    cargo: 0, miners: 0, inTr: 0, wait: 0, landCast: null, rooted: 0, sling: null,
    eng: false, tac: 'none', near: [], tgtS: 0, engX: x, engY: y, engT: 0, rest: 0, backT: 0, home: null, conT: 0,
    fired: -9999, hurt: -9999, scald: -9999, flank: 0, hits: [], md: 0, bestD: 0, bestT: 0, stall: 0,
    refill: 0, tideOrder: null, dig: 0, stay: false, pace: 0, stung: -9999, dead: false, notify: 0, gone: false, ratio: 0, wire: 0,
    known: { x, y, tick: g.tick, n, hp: 0, state: 'idle', morale: 'ok', unc: 0 },
    sleep: 0, keep: 0, mute: false, ai: null, aiOff: null, ally: false, tow: null, pulled: 0, // stories, see actors.js
  };
  const hp = unitHp(unit, level);
  for (let i = 0; i < n; i++) { const o = slot(unit, i); spawnUnit(g, sq, x + o[0], y + o[1], hp); }
  sq.known.hp = hp * n;
  g.squads.push(sq); g._sq.set(sq.id, sq);
  return sq;
}
export function removeSquad(g, sq) {
  for (const u of sq.units) g._un.delete(u.id);
  sq.units.length = 0;
  const i = g.squads.indexOf(sq);
  if (i >= 0) g.squads.splice(i, 1);
  g._sq.delete(sq.id);
}
export function addMember(g, sq) {
  const o = slot(sq.unit, sq.units.length);
  spawnUnit(g, sq, sq.x + o[0], sq.y + o[1], unitHp(sq.unit, sq.level));
}

// ---- structures. One row of numbers per side: gaps must not tell what the other one does.
export function newStruct(g, kind, p, x, y, extra) {
  const hp = STRUCT[kind] ? STRUCT[kind].hp : 0;
  const s = { id: g.tick === 0 ? ++g.stSeq : 10000 * (p + 1) + (++g.players[p].idSeq), kind, p, x, y, hp, hpMax: hp, dmg: 0, hurt: -9999, conn: false, net: false, lr: 0, done: true, prog: 0, cd: 0, high: highAt(g, x, y), miners: 0, mhp: 0, mdmg: 0, minerAlarm: -9999, stop: 0, immune: 0, ruin: 0, away: false, over: 0, by: -1, fresh: true, temp: 0, ...extra };
  g.structs.push(s); g.linkDirty = true;
  return s;
}
export const structR = (s) => (STRUCT[s.kind] ? STRUCT[s.kind].r : 0);

// ---- damage. Everything is collected first and applied at the end of the step, so both sides hit at once.
export function hurtUnit(u, amount) { u.dmg += amount; }
export function noteAttack(g, sq, from) { // remembers who hits from where, for flanking
  sq.hurt = g.tick; sq.stung = g.tick;                   // stung: by people, not by a building's guns
  let me = null;
  for (const h of sq.hits) if (h.s === from.id) me = h;
  if (!me) { if (sq.hits.length >= 4) sq.hits.shift(); me = { s: from.id, x: 0, y: 0, t: 0 }; sq.hits.push(me); }
  me.x = from.x - sq.x; me.y = from.y - sq.y; me.t = g.tick;
  for (const h of sq.hits) if (h !== me && g.tick - h.t <= COMBAT.flankWindow && h.x * me.x + h.y * me.y < 0) sq.flank = g.tick + COMBAT.flankWindow;
}
export const triangle = (a, b) => {
  const beats = { fast: 'ranged', ranged: 'heavy', heavy: 'fast' };
  return beats[a] === b ? 1 : beats[b] === a ? -1 : 0;
};
// percent bonus and cut for one squad hitting another
export function matchup(g, a, b, ua, ub) {
  const A = UNITS[a.unit], B = UNITS[b.unit], pa = g.players[a.p];
  let up = 0, down = 0;
  const t = triangle(A.cls, B.cls);
  if (t > 0) up += COMBAT.triangle; else if (t < 0) down += COMBAT.triangle;
  if (b.flank > g.tick) up += COMBAT.flank;
  const ha = highAt(g, ua.x, ua.y), hb = highAt(g, ub.x, ub.y);
  if (ha && !hb) up += COMBAT.highGround;
  if (g._nav.cover[cellAt(g, ub.x, ub.y)] && d2(ua.x, ua.y, ub.x, ub.y) > COMBAT.coverMinDist * COMBAT.coverMinDist) down += COMBAT.cover;
  up += attackBonus(g, a, ua, pa);
  down += defence(g, b);
  if (B.cls === 'fast' && (A.cls === 'ranged' || A.cls === 'siege') && g.tick - ub.moved < 4) down += COMBAT.quick; // light craft closing in are hard to hit
  // the long-pressed order: wedged in where it stands, it can hardly be hurt from beyond its own reach. Come and get it.
  if (b.keep && !b.order && d2(ua.x, ua.y, ub.x, ub.y) > (B.range + 640) * (B.range + 640)) return [Math.min(up, COMBAT.maxBonus), 90];
  return [Math.min(up, COMBAT.maxBonus), Math.min(down, COMBAT.maxCut)];
}
export function attackBonus(g, a, ua, pa) {
  let up = 0; const t = g.tick;
  if (a.rage > t) up += ABILITIES.rage.dmg;
  if (a.frenzy > t) up += FACTION_ABILITIES.wane[1].dmg;
  if (a.burst > t) up += LINE.burst.dmg;
  if (a.hot > t) up += TECH.fx.whiteHot.dmg;
  if (a.unit === 'hulk') up += idiv(PASSIVE.hulkRage * (unitHp(a.unit, a.level) - ua.hp), unitHp(a.unit, a.level));
  if (a.unit === 'bell') up += Math.min(PASSIVE.bellMax, PASSIVE.bellPerWell * pa.wellsConn);
  if (tidal(g) && isFlood(g) && has(g, a.p, 'undertow')) up += TECH.fx.undertow.dmg;
  if (a.linked && has(g, a.p, 'resonance')) up += TECH.fx.resonance.dmg;
  return up;
}
export function defence(g, b) {
  let down = 0; const t = g.tick, B = UNITS[b.unit];
  if (b.brace > t) down += ABILITIES.brace.cut;
  if (b.rooted) down += ABILITIES.root.cut;
  if (b.fall > t) down += FACTION_ABILITIES.ebb[1].cut;
  if (has(g, b.p, 'hullPlate')) down += TECH.fx.hullPlate.cut;
  if (tidal(g) && !isFlood(g) && (B.cls === 'heavy' || B.cls === 'siege') && has(g, b.p, 'seawall')) down += TECH.fx.seawall.cut;
  return down;
}
export const applyPct = (v, up, down) => idiv(v * (100 + up) * (100 - down), 10000);
export function areaHurt(g, x, y, r, victim, amount, from) { // victim: player index or 2 for everybody
  const r2 = r * r; let n = 0;
  for (const sq of g.squads) {
    if (sq.dead || sq.inTr || (victim !== 2 && sq.p !== victim)) continue;
    let hit = false;
    for (const u of sq.units) if (d2(u.x, u.y, x, y) <= r2) { u.dmg += applyPct(amount, 0, Math.min(COMBAT.maxCut, defence(g, sq))); hit = true; n++; }
    if (hit) { sq.hurt = g.tick; if (from) noteAttack(g, sq, from); }
  }
  return n;
}
export function areaMiners(g, x, y, r, victim, amount) {
  for (const st of g.structs) if (st.kind === 'well' && st.miners > 0 && (victim === 2 || st.p === victim) && d2(st.x, st.y, x, y) <= (r + ECON.minerRing) * (r + ECON.minerRing)) hurtMiners(g, st, amount);
}
export function hurtMiners(g, st, amount) {
  st.mdmg += amount;
  if (g.tick - st.minerAlarm > S(8)) { st.minerAlarm = g.tick; emit(g, 'minersAttacked', { well: st.id, x: st.x, y: st.y, owner: st.p }, { x: st.x, y: st.y, p: st.p }); }
}
export function moraleHit(sq, amount, why) { // why: 0 losses 1 flank 2 friends 3 cut 4 alone
  sq.morale = clamp(sq.morale - amount, 0, MORALE.max); sq.why[why] += amount;
}
export const REASONS = ['losses', 'flank', 'friendRout', 'netCut', 'alone'];
export { d2, dist, isqrt, clamp, idiv, face32, C };
