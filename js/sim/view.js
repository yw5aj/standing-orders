// What one player may legally know. Bots, HUD and renderer see the match only through this.
import { UNITS, ECON, FACTION_ABILITIES, STRIKE, STRUCT, TIDE, LEVEL, END, SCOUT, C, S } from './data.js';
import { structOf, squadPower, cellAt, idiv, sumHp, unitHp, foe } from './core.js';
import { stateOf, moraleWord, coreFire } from './squads.js';
import { capOf, powerOf, incomeOf, rebuildList, rebuildRate, wellRate, working, alive, reach, isLate, latePct } from './economy.js';

import { missionView } from './mission.js';
import { FLAG_R, courierView, flagView, ordersView, flagShip } from './light.js';

export const UNIT_FX = { slowed: 1, stunned: 2, shield: 4, rage: 8, burst: 16, fast: 32, rooted: 64 };
const left = (at, t) => (at > t ? at - t : 0);

function me(g, pl) {
  const p = pl.i, t = g.tick, core = structOf(g, pl.core), sc = pl.scout;
  const purse = { army: idiv(pl.lanes.army, 100), expand: idiv(pl.lanes.expand, 100), tech: idiv(pl.lanes.tech, 100) };
  const queue = [];
  for (const lane in pl.queue) for (const c of pl.queue[lane]) queue.push({ lane, ...c });
  const pending = [];
  for (const z of g.zones) if (z.kind === 'strike' && z.p === p) pending.push({ x: z.x, y: z.y, r: z.r, at: z.t1 });
  const open = g.opt.strike ? Math.max(STRIKE.open, pl.strikeAt) : 0;
  return {
    id: p, player: p, faction: pl.faction, money: purse.army + purse.expand + purse.tech, income: incomeOf(g, p) / 100,
    cap: capOf(g, p), power: powerOf(g, p), priority: pl.priority, lanes: purse, purse, queue, troops: idiv(reach(g, p, 'army', 'buy'), 100), late: { on: isLate(g, p), pct: latePct(g, p), level: ECON.upgrade.map((v) => idiv(v * latePct(g, p), 100)) },
    training: pl.training.map((q) => ({ unit: q.unit, ticksLeft: left(q.at, t) })),
    rebuild: pl.faction === 'chord' ? { rate: rebuildRate(g, p) / 100, list: rebuildList(g, p) } : null,
    reserve: pl.faction === 'wane' ? left(ECON.waneReserveTime, t) : 0,
    focus: pl.focus, slow: pl.slow, ceasefire: pl.ceasefire, wellsConn: pl.wellsConn, rescued: g.rescued[p], relayAgain: pl.relayAgain.filter((q) => q.at > t).map((q) => ({ ...q })),
    abilities: FACTION_ABILITIES[pl.faction].map((F, i) => { const f = pl.fac[i], cd = left(f.at, t); return { id: F.id, ready: cd === 0 && (!F.charges || f.left > 0), cd, cdMax: F.cd, charges: F.charges ? f.left : undefined }; }),
    strike: { ready: !!g.opt.strike && open <= t, cd: left(open, t), cdMax: STRIKE.cd, open: !!g.opt.strike, pending },
    scout: { state: sc.state, x: sc.x, y: sc.y, tx: sc.tx, ty: sc.ty, hp: sc.state === 'home' ? SCOUT.hp : Math.max(0, sc.hp), hpMax: SCOUT.hp, cd: sc.state === 'dead' ? left(sc.at, t) : 0 },
    tech: pl.tech.map((q) => { if (!q) return null; const s = structOf(g, q.st); return { id: q.id, done: q.done, state: q.done ? 'done' : 'building', ticksLeft: q.done || !s ? 0 : Math.max(0, S(40) - s.prog) }; }),
    flag: flagView(g, p),
    core: { id: core.id, hp: Math.max(0, core.hp), hpMax: core.hpMax, x: core.x, y: core.y },
  };
}
const order = (o) => (o ? { type: o.type, mode: o.type === 'burn' ? 'burn' : o.type === 'move' ? 'move' : 'attack', i: o.i || 0, path: o.path ? o.path.map((q) => ({ x: q.x, y: q.y })) : null, auto: !!o.auto, squad: o.t || undefined, group: o.group || 0, target: o.mark || 0 } : null);

function ownSquad(g, s) {
  const t = g.tick, k = s.known, live = s.linked && !s.dead, full = unitHp(s.unit, s.level) * s.max;
  return {
    id: s.id, owner: s.p, unit: s.unit, level: s.level, n: live ? s.units.length : k.n, max: s.max, hp: live ? sumHp(s) : k.hp, hpMax: full, power: idiv(squadPower(s.unit, s.level) * (live ? s.units.length : k.n), s.max),
    x: live ? s.x : k.x, y: live ? s.y : k.y, linked: s.linked, lostTicks: s.linked ? 0 : t - s.lostAt, lastSeen: { x: k.x, y: k.y, tick: k.tick }, uncertainty: live ? 0 : k.unc,
    leaving: s.linked ? s.outT : 0, stance: s.stance, state: live ? stateOf(g, s) : k.state, morale: live ? moraleWord(g, s) : k.morale, shaking: live && s.shake > 0, reason: live ? s.reason : '',
    order: live ? order(s.order) : null, focus: live ? s.focus : 0, tideOrder: s.tideOrder ? JSON.parse(JSON.stringify(s.tideOrder)) : null,
    cd: left(s.cdA, t), cdMax: s.cdLen, cargo: s.cargo, miners: s.miners, aboard: live ? s.inTr : 0, inTransport: live && s.inTr > 0, landCast: s.landCast ? { ...s.landCast } : null, rooted: live && s.rooted > 0,
    rage: live && (s.rage > t || s.frenzy > t || s.hot > t), courier: courierView(g, s.id), claiming: live ? s.dig : 0, visible: true,
    flag: g.opt.light && g.players[s.p].flag.sq === s.id, pending: g.flights.reduce((n, f) => n + (f.sq === s.id ? 1 : 0), 0),
    ally: !!s.ai, frozen: s.mute, keep: s.keep > 0, asleep: live && s.sleep > t, tow: live && s.tow ? { ...s.tow } : null, towedBy: live ? s.pulled : 0, side: UNITS[s.unit].faction,
  };
}
function foeSquad(g, id, m, p) {
  const s = g._sq.get(id), now = m.tick >= g.fogTick && s && !s.inTr, full = unitHp(m.unit, m.level) * m.max;
  let x = m.x, y = m.y;
  if (now) { x = s.x; y = s.y; }
  return {
    id, owner: foe(p), unit: m.unit, level: m.level, n: now ? s.units.length : m.n, max: m.max, hp: now ? sumHp(s) : m.hp, hpMax: full, power: idiv(squadPower(m.unit, m.level) * m.n, m.max),
    x, y, linked: m.linked, lostTicks: 0, lastSeen: { x: m.x, y: m.y, tick: m.tick }, uncertainty: now ? 0 : Math.min(18 * C, (g.tick - m.tick) * 40),
    state: m.state, morale: m.morale, shaking: false, reason: '', order: null, cd: 0, cargo: 0, visible: !!now,
  };
}
function fxOf(g, s, u) {
  const t = g.tick;
  return (u.slT > t ? 1 : 0) | (u.stun > t || s.stunT > t ? 2 : 0) | (s.brace > t || s.fall > t ? 4 : 0) | (s.rage > t || s.frenzy > t || s.hot > t ? 8 : 0) | (s.burst > t ? 16 : 0) | (s.surge > t || s.dash > t || (s.order && s.order.type === 'burn') ? 32 : 0) | (s.rooted ? 64 : 0);
}
function structView(g, s, m, own) { // m: the truth or what is remembered of it
  const t = g.tick, stop = left(m.stop || 0, t), ruin = left(m.ruin || 0, t), done = m.done, neutral = m.p < 0;
  const o = {
    id: s.id, kind: s.kind, owner: m.p, x: s.x, y: s.y, hp: Math.max(0, m.hp), hpMax: m.hpMax, low: !s.high, main: s.main === undefined ? -1 : s.main, no: s.no === undefined ? -1 : s.no,
    state: ruin ? 'burnt' : !done ? 'building' : (m.over || 0) > t ? 'overload' : stop ? 'stopped' : 'ok', done, prog: done ? 0 : m.prog, progMax: s.kind === 'tech' ? S(40) : s.kind === 'relay' ? ECON.relayTime : ECON.claimTime,
    miners: neutral ? 0 : m.miners || 0, timers: { stop, burn: ruin, over: left(m.over || 0, t), claim: 0, immune: own ? left(s.immune, t) : 0 }, seen: own ? t : m.tick, r: own ? s.lr : 0, linked: own ? s.net : false,
  };
  if (s.kind === 'core') { const d = coreFire(m.hp, m.hpMax); o.fire = { r: STRUCT.core.range, dmg: d, dps: idiv(d * 20, STRUCT.core.cd) }; }
  if (own && s.kind === 'well') o.rate = working(g, s) ? wellRate(g, s) / 100 : 0;
  if (own && s.kind === 'tech') o.tech = s.tech;
  if (own && s.temp) o.squad = s.temp;
  return o;
}

export function view(g, p) {
  const P = g._prof; if (P) P.start('view');
  const pl = g.players[p], fog = pl.fog, t = g.tick, seen = (x, y) => fog[cellAt(g, x, y)] === 2;
  const squads = [], units = [], structures = [], links = [], lines = [], zones = [], events = [];
  for (const s of g.squads) {
    if (s.p === p) squads.push(ownSquad(g, s));
    if (s.dead || s.inTr) continue;
    const mine = s.p === p, all = mine && s.linked;
    if (!mine && !pl.mem[s.id]) continue;
    const st = mine || pl.mem[s.id].tick >= g.fogTick ? stateOf(g, s) : pl.mem[s.id].state;
    for (const u of s.units) if (all || seen(u.x, u.y)) units.push({ id: u.id, squad: s.id, owner: s.p, type: s.unit, x: u.x, y: u.y, hp: Math.max(0, u.hp), face: u.face, state: u.stop > t && u.tk ? 'shoot' : st, moving: u.moved === t, fx: fxOf(g, s, u) });
  }
  for (const id in pl.mem) squads.push(foeSquad(g, +id, pl.mem[id], p));
  for (const q of g.players) {
    const sc = q.scout;
    if (sc.state === 'out' && (q.i === p || seen(sc.x, sc.y))) units.push({ id: 9001 + q.i, squad: 0, owner: q.i, type: 'scout', x: sc.x, y: sc.y, hp: sc.hp, face: 0, state: 'move', moving: true, fx: 0 });
  }
  const known = new Set();
  for (const s of g.structs) {
    if (s.p === p) {
      known.add(s.id); const o = structView(g, s, s, true);
      if (s.kind === 'gate' || s.kind === 'centre') gateView(g, s, o, true);
      structures.push(o);
      if (s.net) links.push({ x: s.x, y: s.y, r: s.lr, owner: p, id: s.id });
      continue;
    }
    if (s.kind === 'gate' || s.kind === 'centre') { const o = structView(g, s, s, false); o.seen = t; gateView(g, s, o, seen(s.x, s.y)); structures.push(o); continue; }
    const m = pl.memS[s.id];
    if (m && m.p !== p) { known.add(s.id); structures.push(structView(g, s, m, false)); } else if (s.kind === 'core' || s.kind === 'well') structures.push(structView(g, s, BLANK(s, m), false));
  }
  for (const id in pl.memS) if (!known.has(+id)) { // remembered, gone since: the player cannot know
    const m = pl.memS[id]; if (m.p === p || m.kind === 'well' || m.kind === 'core' || m.kind === 'gate' || m.kind === 'centre' || structOf(g, +id)) continue;
    structures.push(structView(g, { id: +id, kind: m.kind, x: m.x, y: m.y, high: m.high }, m, false));
  }
  for (const l of g.lines) {
    if (l.p === p) { lines.push({ id: l.id, owner: p, a: l.a, b: l.b, x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1, cut: l.down > t, ticksLeft: left(l.down, t), saw: l.cut }); continue; }
    let i0 = -1, i1 = -1; // of a foreign cable only the stretch in sight
    for (let i = 0; i <= 12; i++) if (seen(l.x0 + idiv((l.x1 - l.x0) * i, 12), l.y0 + idiv((l.y1 - l.y0) * i, 12))) { if (i0 < 0) i0 = i; i1 = i; }
    if (i1 <= i0) continue;
    const X = (i) => l.x0 + idiv((l.x1 - l.x0) * i, 12), Y = (i) => l.y0 + idiv((l.y1 - l.y0) * i, 12);
    lines.push({ id: l.id, owner: l.p, a: i0 === 0 && known.has(l.a) ? l.a : 0, b: i1 === 12 && known.has(l.b) ? l.b : 0, x0: X(i0), y0: Y(i0), x1: X(i1), y1: Y(i1), cut: l.down > t, ticksLeft: 0, saw: l.cut });
  }
  for (const z of g.zones) {
    const own = z.p === p;
    if (!own && (z.kind === 'strike' ? t < z.quiet : !seen(z.x, z.y))) continue;
    zones.push({ id: z.id, kind: z.kind, owner: z.p, mine: own, x: z.x, y: z.y, r: z.r, t0: z.kind === 'strike' && !own ? z.quiet : z.t0, at: z.t1, t1: z.kind === 'strike' ? z.t1 : z.t2 });
  }
  for (const s of g.structs) if (s.over > t && (s.p === p || seen(s.x, s.y))) { const F = FACTION_ABILITIES.chord[1]; zones.push({ id: 700000 + s.id, kind: 'overload', owner: s.p, mine: s.p === p, x: s.x, y: s.y, r: F.range, t0: s.over - F.time, at: s.over - F.time, t1: s.over }); }
  for (const e of g.events) if (e._mask & (1 << p)) { const { _mask, ...q } = e; events.push(q); }
  const fs = flagShip(g, p); if (fs) links.push({ x: fs.x, y: fs.y, r: FLAG_R, owner: p, id: 0, flag: true, squad: fs.id });
  const sc = pl.scout, T = g.tide;
  const v = {
    tick: t, me: me(g, pl), players: g.players.map((q) => ({ faction: q.faction, team: q.team, ceasefire: q.ceasefire })),
    tide: { phase: T.phase ? 'ebb' : 'flood', ticksLeft: T.at - t, next: T.phase ? 'flood' : 'ebb', live: T.live || !!g.map.ford, warned: T.at - t <= TIDE.warn },
    squads, units, structures, lines, links, zones, orders: ordersView(g, p), heat: pl.heat.map((b) => ({ ...b })), fog, events, scout: sc.state === 'out' ? { x: sc.x, y: sc.y, tx: sc.tx, ty: sc.ty } : null,
    end: g.opt.endgame ? { at: END.start, hurry: END.hurry, on: t >= END.start, drain: t >= END.start ? [g.drain[0], g.drain[1]] : [0, 0] } : null,
    mission: g.mission ? missionView(g, p) : null,
    result: g.result ? { ...g.result, alive: [alive(g, 0), alive(g, 1)], stats: g.players.map((q) => ({ ...q.stats })), log: g.log.map((q) => ({ ...q })), carry: g.mission && g.mission.carry ? JSON.parse(JSON.stringify(g.mission.carry)) : undefined } : null,
  };
  if (P) P.stop('view');
  return v;
}
const BLANK = (s, m) => ({ p: s.kind === 'core' ? s.p : m ? -1 : s.main >= 0 ? s.main : -1, hp: s.hpMax, hpMax: s.hpMax, done: true, prog: 0, miners: s.main >= 0 ? ECON.miners : 0, stop: 0, ruin: 0, tick: -1, over: 0 });
function gateView(g, s, o, seen) { o.fight = seen && !!s.fight; o.claim = seen && s.prog > 0 ? { owner: s.by, prog: s.prog, max: s.kind === 'gate' ? END.gateTime : END.centreTime } : 0; o.done = true; o.prog = 0; o.state = 'ok'; }
export { LEVEL, UNITS };
