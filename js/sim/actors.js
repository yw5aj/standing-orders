// What stories need beyond a skirmish: squads that sleep, keep one order for ever, are out of reach for good, tow things,
// act by themselves as allies, change sides, leave the field; props, waves, timers. All of it is plain state and integers.
import { UNITS, ABILITIES, CARGO, FACTION_ABILITIES, D, S } from './data.js';
import { squadOf, structOf, emit, spawnSquad, removeSquad, unitHp, d2, dist, idiv, slot, navKind, foe, newStruct, has } from './core.js';
import { snap, walk, makeNav, NAV } from './nav.js';
import { giveOrder, uproot, centre } from './squads.js';
import { putFlag, flagShip } from './light.js';
import { apply } from './commands.js';
import { destroy } from './economy.js';

export const TOW = { reach: D(3.2), rope: D(2.4), speed: 60 };
export const propOf = (g, id) => (g.mission ? g.mission.props.find((q) => q.id === id) : null) || null;
export const tagOf = (g, sq) => { if (g.mission) for (const k in g.mission.tags) if (g.mission.tags[k] === sq.id) return k; return undefined; };

// ---------------------------------------------------------------- keep: one order, for ever
export function keep(g, sq, on = true) {
  if (!on) { if (sq.keep) { sq.keep = 0; emit(g, 'released', { squad: sq.id, x: sq.x, y: sq.y }, sq.p); } return; }
  giveOrder(g, sq, null); sq.routTo = 0; sq.shake = 0; sq.tac = 'none'; sq.stance = 'hold'; sq.ax = sq.x; sq.ay = sq.y; sq.keep = g.tick || 1;
  emit(g, 'keeping', { squad: sq.id, x: sq.x, y: sq.y }, sq.p);
}
// ---------------------------------------------------------------- leaving, changing sides
export function takeOff(g, sq) { // gone without a death and without an alarm
  for (const pl of g.players) { const f = pl.flag; if (f.sq === sq.id) putFlag(g, pl.i, 0); if (f.to === sq.id) { f.to = 0; f.at = 0; } }
  if (sq.rooted) uproot(g, sq);
  const c = sq.cargo ? squadOf(g, sq.cargo) : null; sq.gone = true; sq.cargo = 0; if (c) takeOff(g, c);
  const tr = sq.inTr ? squadOf(g, sq.inTr) : null; if (tr) tr.cargo = 0;
  if (sq.tow) letGo(g, sq);
  g.flights = g.flights.filter((f) => f.sq !== sq.id);
  for (const pl of g.players) delete pl.mem[sq.id];
  removeSquad(g, sq);
}
export function changeSides(g, sq, p) {
  if (sq.p === p) return sq;
  const old = { id: sq.id, unit: sq.unit, level: sq.level, stance: sq.stance, tag: tagOf(g, sq), us: sq.units.map((u) => [u.x, u.y, u.hp, u.face]), x: sq.x, y: sq.y, keep: sq.keep, max: sq.max };
  takeOff(g, sq);
  const q = spawnSquad(g, p, old.unit, old.level, old.x, old.y);
  while (q.units.length > old.us.length) g._un.delete(q.units.pop().id);
  q.units.forEach((u, i) => { [u.x, u.y, u.hp, u.face] = old.us[i]; u.nx = u.mx = u.x; u.ny = u.my = u.y; });
  centre(q); q.ax = q.x; q.ay = q.y; q.stance = old.stance; q.keep = old.keep; q.known.n = q.units.length;
  if (old.tag) g.mission.tags[old.tag] = q.id;
  emit(g, 'turned', { squad: old.id, now: q.id, owner: p, x: q.x, y: q.y });
  return q;
}
// ---------------------------------------------------------------- one player, several peoples: which of them obeys now
export function control(g, p, fac) {
  const pl = g.players[p], sides = pl.sides || (pl.sides = {});
  if (pl.faction !== fac) {
    sides[pl.faction] = { fac: pl.fac, tech: pl.tech };
    const s = sides[fac] || { fac: FACTION_ABILITIES[fac].map((F) => ({ at: 0, left: F.charges || 0 })), tech: [null, null] };
    pl.faction = fac; pl.fac = s.fac; pl.tech = s.tech; for (const l in pl.queue) pl.queue[l].length = 0;
    g.lines = g.lines.filter((l) => l.p !== p); g.softCut = true; g.linkDirty = true;
    for (const st of g.structs) if (st.p === p) st.fresh = true;
  }
  for (const sq of g.squads) if (sq.p === p && !sq.ally) sq.ai = UNITS[sq.unit].faction === fac ? null : sq.aiOff || { mode: 'hold' };
  const f = flagShip(g, p); if (f && f.ai) putFlag(g, p, 0);
  emit(g, 'control', { side: fac }, p);
}
// ---------------------------------------------------------------- towing
export function hook(g, sq, o) { // at the end of a 'hook' order
  if (sq.tow) letGo(g, sq);
  if (o.prop) { const q = propOf(g, o.prop); if (!q || q.by) return; q.by = sq.id; } else { const t = squadOf(g, o.t); if (!t || t.dead || t.pulled) return; t.pulled = sq.id; }
  sq.tow = { prop: o.prop || '', t: o.t || 0 };
  emit(g, 'towing', { squad: sq.id, prop: o.prop || null, target: o.t || 0, x: sq.x, y: sq.y }, sq.p);
}
export function letGo(g, sq) {
  const o = sq.tow; sq.tow = null; if (!o) return;
  const q = o.prop ? propOf(g, o.prop) : squadOf(g, o.t);
  if (q) { if (o.prop) q.by = 0; else { q.pulled = 0; q.ax = q.x; q.ay = q.y; } }
  emit(g, 'towEnd', { squad: sq.id, prop: o.prop || null, target: o.t || 0, x: sq.x, y: sq.y }, sq.p);
}
function drag(g) {
  for (const q of g.mission ? g.mission.props : []) if (q.by) { const s = squadOf(g, q.by); if (!s || s.dead) q.by = 0; }
  for (const sq of g.squads) {
    if (sq.pulled) { const s = squadOf(g, sq.pulled); if (!s || s.dead) { sq.pulled = 0; sq.ax = sq.x; sq.ay = sq.y; } }
    const o = sq.tow; if (!o || sq.dead) continue;
    const q = o.prop ? propOf(g, o.prop) : squadOf(g, o.t); if (!q || q.dead) { sq.tow = null; continue; }
    const l = dist(q.x, q.y, sq.x, sq.y); if (l <= TOW.rope) continue;
    q.x += idiv((sq.x - q.x) * (l - TOW.rope), l); q.y += idiv((sq.y - q.y) * (l - TOW.rope), l);
    if (o.prop) continue;
    const kind = navKind(g, q);
    q.units.forEach((u, i) => { const k = slot(q.unit, i); let x = q.x + idiv(k[0], 2), y = q.y + idiv(k[1], 2); if (!walk(g._nav, kind, x, y)) { const z = snap(g._nav, kind, x, y); x = z.x; y = z.y; } u.x = u.nx = u.mx = x; u.y = u.ny = u.my = y; u.mv = 0; });
    q.ax = q.x; q.ay = q.y;
  }
}
// ---------------------------------------------------------------- allies and scripted foes: a small head of their own
const idle = (sq) => !sq.order && !sq.eng && !sq.dead && !sq.inTr && !sq.pulled;
function goTo(g, sq, x, y, mode = 'attack') { apply(g, sq.p, { type: 'move', squad: sq.id, path: [{ x, y }], mode }, true); }
export function brain(g, sq) {
  const a = sq.ai, t = g.tick; if (!a || a.mode === 'hold' || sq.routTo > t || (sq.sleep && sq.sleep > t)) return;
  let e = null, bd = 1e12;
  for (const q of g.squads) if (q.p !== sq.p && !q.dead && !q.inTr) { const z = d2(q.x, q.y, sq.x, sq.y); if (z < bd) { bd = z; e = q; } }
  if (a.cast && e && sq.cdA <= t && !g.players[sq.p].ceasefire && sq.unit !== 'furnace' && sq.unit !== 'piler') {
    const A = ABILITIES[UNITS[sq.unit].ability], r = A.aim === 'point' ? A.range : D(4);
    if (bd < r * r) apply(g, sq.p, { type: 'ability', squad: sq.id, x: e.x, y: e.y }, true);
  }
  if (a.mode === 'follow') {
    const q = squadOf(g, a.id || g.mission.tags[a.tag]); if (!q || q.dead) { sq.ai = a.then || { mode: 'guard', x: sq.x, y: sq.y }; return; }
    if (!sq.eng && d2(q.x, q.y, sq.x, sq.y) > D(a.near || 4) * D(a.near || 4)) goTo(g, sq, q.x, q.y, a.move || 'attack');
    return;
  }
  if (!idle(sq)) return;
  if (a.mode === 'path') {
    a.i = a.i || 0; const q = a.path[a.i];
    if (d2(q.x, q.y, sq.x, sq.y) > D(3) * D(3)) { goTo(g, sq, q.x, q.y, a.move || 'attack'); return; }
    if (++a.i < a.path.length) return;
    if (a.loop) a.i = 0; else sq.ai = a.then || { mode: 'guard', x: q.x, y: q.y };
  } else if (a.mode === 'guard') {
    if (a.x === undefined) { a.x = sq.x; a.y = sq.y; }
    const r = D(a.r || 9);
    if (e && !g.players[sq.p].ceasefire && d2(e.x, e.y, a.x, a.y) < r * r) goTo(g, sq, e.x, e.y); else if (d2(a.x, a.y, sq.x, sq.y) > D(2.5) * D(2.5)) goTo(g, sq, a.x, a.y);
  } else if (a.mode === 'hunt') {
    let q = e; if (!q) for (const s of g.structs) if (s.p === foe(sq.p) && s.kind !== 'gate' && s.kind !== 'centre') { const z = d2(s.x, s.y, sq.x, sq.y); if (z < bd) { bd = z; q = s; } }
    if (q) goTo(g, sq, q.x, q.y);
  }
}
// ---------------------------------------------------------------- ground that changes for good
export function reshape(g, a) { // rects in cells, both ends included
  const m = { ...g.map, terrain: g.map.terrain.slice() }; if (g.map.ford) m.ford = g.map.ford.slice();
  for (const [x0, y0, x1, y1] of a.rects || [a.rect]) for (let y = Math.max(1, y0); y <= Math.min(m.h - 2, y1); y++) for (let x = Math.max(1, x0); x <= Math.min(m.w - 2, x1); x++) { m.terrain[y * m.w + x] = a.to; if (m.ford) m.ford[y * m.w + x] = 0; }
  g.map = m; g._nav = makeNav(m); g.linkDirty = true; g.mission.rev++;
  for (const sq of g.squads) {
    const kind = navKind(g, sq); sq.bestD = 1 << 28; sq.bestT = g.tick;
    for (const u of sq.units) if (!walk(g._nav, kind, u.x, u.y)) { const q = snap(g._nav, kind, u.x, u.y); u.x = u.nx = u.mx = q.x; u.y = u.ny = u.my = q.y; }
    if (!walk(g._nav, kind, sq.ax, sq.ay)) { const q = snap(g._nav, kind, sq.ax, sq.ay); sq.ax = q.x; sq.ay = q.y; }
    if (sq.order && sq.order.path) sq.order.path = sq.order.path.map((q) => snap(g._nav, kind, q.x, q.y, sq.x, sq.y));
  }
  emit(g, 'terrain', { rects: a.rects || [a.rect], to: a.to, rev: g.mission.rev });
}
export function placeRelay(g, r) { return newStruct(g, 'relay', r.p, r.x, r.y, r.building ? { done: false } : {}); }
export function ruin(g, r) { for (const s of g.structs.slice()) if (s.kind !== 'core' && s.kind !== 'gate' && s.kind !== 'centre' && s.p >= 0 && (r.p === undefined || s.p === r.p) && d2(s.x, s.y, r.x, r.y) <= r.r * r.r) destroy(g, s, foe(s.p), 'killed'); }

// ---------------------------------------------------------------- every step
export function updateActors(g) {
  const M = g.mission, t = g.tick;
  drag(g);
  for (const sq of g.squads.slice()) {
    if (sq.sleep && sq.sleep <= t) { sq.sleep = 0; emit(g, 'woke', { squad: sq.id, x: sq.x, y: sq.y }, sq.p); }
    if (sq.ai && (t + sq.id) % 20 === 0 && !sq.dead) brain(g, sq);
  }
  if (!M) return;
  for (const w of M.waves) for (const sq of g.squads) {
    if ((w.p !== undefined && w.p !== sq.p) || sq.dead || sq.inTr || sq.rooted) continue;
    for (const u of sq.units) if (u.x >= w.x0 && u.x <= w.x1 && u.y >= w.y0 && u.y <= w.y1) { u.px += idiv(w.dx, w.ticks); u.py += idiv(w.dy, w.ticks); u.stun = Math.max(u.stun, t + 1); if (!sq.order) { sq.ax = sq.x; sq.ay = sq.y; } if (w.pct && (t - w.t0) % 20 === 1) u.dmg += idiv(unitHp(sq.unit, sq.level) * w.pct * Math.min(20, w.ticks), 100 * w.ticks); }
  }
  if (M.waves.length) M.waves = M.waves.filter((w) => w.t0 + w.ticks > t);
  if (t % 5 === 0) for (const q of M.exits) for (const sq of g.squads.slice()) {
    if (sq.p !== q.p || sq.dead || sq.inTr || !g._sq.has(sq.id) || d2(sq.x, sq.y, q.x, q.y) > q.r * q.r) continue;
    const tag = tagOf(g, sq); if (q.tags && !q.tags.includes(tag)) continue;
    M.left[sq.p]++; if (tag) M.out[tag] = t; const id = sq.id, x = sq.x, y = sq.y, p = sq.p; takeOff(g, sq);
    emit(g, 'leftField', { squad: id, tag, exit: q.id, owner: p, x, y }, p);
  }
}
export { S, CARGO, NAV, structOf, has };
