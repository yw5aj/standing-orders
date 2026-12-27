// The only door into the simulation: canDo says whether, perform does it, apply routes it (all squads, couriers, queues).
import { UNITS, ABILITIES, FACTION_ABILITIES, FACTIONS, ROSTER, STANCES, LANES, ECON, TECH, LEVEL, LINK, LINE, STRIKE, SCOUT, MORALE, CARGO, BURN, FOCUS, TIDE, END, S, D } from './data.js';
import { squadOf, structOf, emit, foe, navKind, newStruct, squadPower, d2, dist, idiv, clamp, isFlood, has, asleep, addMember, unitHp } from './core.js';
import { keep, letGo, propOf } from './actors.js';
import { snap, NAV } from './nav.js';
import { giveOrder, homeOf, busy } from './squads.js';
import { covered, joins, report, cutLine, seesCell } from './link.js';
import { capOf, powerOf, slotsOf, pay, takeOut, reach, isLate, latePct, repairCost } from './economy.js';
import { doCast, factionCast, callStrike, slingWay, fallOne } from './powers.js';
import { addressee, sendLight, waiting, moveFlag, gagged, etaFor } from './light.js';

const no = (reason) => ({ ok: false, reason });
const YES = { ok: true };
const SQUAD_CMDS = new Set(['move', 'retreat', 'stance', 'focusFire', 'ability', 'load', 'land', 'pickup', 'tideOrder', 'keep', 'tow', 'untow']);
const ALL_OK = new Set(['move', 'retreat', 'stance', 'focusFire', 'tideOrder', 'keep']);
const ON_WAKING = new Set(['move', 'retreat', 'stance', 'focusFire', 'keep', 'tideOrder']); // a sleeping squad takes these down and carries them out when it wakes
const TIDE_OK = new Set(['move', 'retreat', 'stance', 'ability', 'land', 'load', 'pickup', 'focusFire']);
const LANE_OF = { buy: 'army', upgrade: 'army', repair: 'army', claim: 'expand', buildRelay: 'expand', tech: 'tech' };
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isPt = (g, c) => c && isInt(c.x) && isInt(c.y) && c.x >= 0 && c.y >= 0 && c.x < g.map.w * 256 && c.y < g.map.h * 256;

export function costOf(g, p, c) {
  switch (c.type) {
    case 'buy': return UNITS[c.unit] ? UNITS[c.unit].power : 0;
    case 'upgrade': { const s = squadOf(g, c.squad); return s && s.level < 3 ? idiv(ECON.upgrade[s.level - 1] * (overCap(g, p, s) ? latePct(g, p) : 100), 100) : 0; }
    case 'repair': { const s = squadOf(g, c.squad); return s ? repairCost(g, p, s) : 0; }
    case 'claim': return ECON.claim;
    case 'buildRelay': return ECON.relay;
    case 'tech': return TECH.cost[c.fork] || 0;
    default: return 0;
  }
}
const overCap = (g, p, s) => powerOf(g, p) + squadPower(s.unit, s.level + 1) - squadPower(s.unit, s.level) > capOf(g, p);
const money = (g, p, c, fromQueue) => {
  const lane = LANE_OF[c.type], pl = g.players[p];
  if (!fromQueue && pl.queue[lane].length) return pl.queue[lane].length >= ECON.queueMax ? no('queueFull') : { ok: true, queued: true };
  if (reach(g, p, lane, c.type) >= costOf(g, p, c) * 100) return YES;
  return !fromQueue && pl.queue[lane].length >= ECON.queueMax ? no('queueFull') : { ok: true, queued: true };
};
const mine = (g, p, id) => { const s = squadOf(g, id); return s && s.p === p ? s : null; };

// the HUD names a tech by its place in the fork, bots by its id
const techId = (g, p, c) => (typeof c.choice === 'number' && TECH.forks[g.players[p].faction][c.fork] ? TECH.forks[g.players[p].faction][c.fork][c.choice] : c.choice);
export function canDo(g, p, c, fromQueue = false) { // c.by is set only by the sim itself
  const pl = g.players[p], t = g.tick;
  if (g.result) return no('gameOver');
  if (!pl || !c || typeof c.type !== 'string') return no('bad');
  if (c.squad === 'all') {
    if (!ALL_OK.has(c.type) && c.type !== 'faction') return no('bad');
    if (c.type !== 'faction') {
      let r = no('noSquad');
      for (const s of g.squads) if (s.p === p && !s.ai && !s.mute) { const q = canDo(g, p, { ...c, squad: s.id }); if (q.ok) return q; r = q; }
      return r;
    }
  }
  let sq = null;
  if (SQUAD_CMDS.has(c.type)) {
    sq = mine(g, p, (c.type === 'land' || c.type === 'pickup') ? c.transport : c.squad);
    if (!sq) return no('noSquad');
    // out of link the order goes by boat and is judged when it gets there: the player cannot know more
    if (sq.linked && c.type !== 'stance' && c.type !== 'tideOrder' && sq.order && sq.order.type === 'burn') return no('burning');
  }
  const known = !sq || sq.linked;
  if (sq && known && asleep(g, sq) && !ON_WAKING.has(c.type)) return no('asleep');
  switch (c.type) {
    case 'move': {
      if (!Array.isArray(c.path) || !c.path.length || c.path.length > 12 || !c.path.every((q) => isPt(g, q))) return no('bad');
      if (c.mode !== undefined && !['attack', 'move', 'burn'].includes(c.mode)) return no('bad');
      if (c.mode === 'burn') {
        if (pl.faction !== 'wane') return no('wrongFaction');
        const e = c.path[c.path.length - 1]; if (known && dist(sq.x, sq.y, e.x, e.y) < BURN.minDist) return no('tooNear');
      }
      if (c.group !== undefined && !isInt(c.group)) return no('bad');
      if (c.target !== undefined && !isInt(c.target)) return no('bad');
      if (c.claim !== undefined) { const w = structOf(g, c.claim); if (!w || w.kind !== 'well') return no('noTarget'); }
      if (!known) return YES;
      if (sq.inTr) return no('cargo');
      if (sq.sling) return no('inFlight');
      if (sq.routTo > t && c.mode !== 'move') return no('routed');
      return YES;
    }
    case 'retreat': return known && sq.inTr ? no('cargo') : known && sq.sling ? no('inFlight') : YES;
    case 'stance': return STANCES.includes(c.stance) ? YES : no('bad');
    case 'focusFire': {
      const e = squadOf(g, c.target), st = e ? null : structOf(g, c.target);
      if (st) { if (st.p !== foe(p) || !(pl.memS[st.id] || st.kind === 'core')) return no('noTarget'); } else if (!e || e.p === p || !pl.mem[c.target]) return no('noTarget');
      if (known && sq.inTr) return no('cargo');
      if (known && sq.routTo > t) return no('routed');
      return YES;
    }
    case 'ability': {
      const A = ABILITIES[UNITS[sq.unit].ability];
      if (A.aim === 'point' && !isPt(g, c)) return no('bad');
      if (known && (sq.cdA > t || (!sq.inTr && waiting(g, sq.id, 'ability')))) return no('cooldown');
      if (!known) return sq.cdA > t + etaFor(g, p, sq, c) ? no('cooldown') : YES; // the player's own clock shows this much
      if (sq.routTo > t) return no('routed');
      if (busy(g, sq)) return no('regroup');
      if (sq.sling) return no('inFlight');
      if (UNITS[sq.unit].ability === 'flash' && sq.units.length < 2) return no('tooFew');
      return YES;
    }
    case 'load': {
      const tr = mine(g, p, c.transport);
      if (!tr || !UNITS[tr.unit].transport) return no('noTransport');
      if (UNITS[sq.unit].transport) return no('bad');
      if (!known) return YES;
      if (sq.inTr) return no('cargo');
      if (tr.cargo) return no('full');
      if (sq.routTo > t) return no('routed');
      return YES;
    }
    case 'land': {
      if (!UNITS[sq.unit].transport) return no('noTransport');
      if (!isPt(g, c)) return no('bad');
      if (known && !sq.cargo && !sq.miners) return no('noCargo');
      return YES;
    }
    case 'pickup': {
      if (!UNITS[sq.unit].transport) return no('noTransport');
      if (c.well !== undefined) { const w = structOf(g, c.well); if (!w || w.p !== p || w.kind !== 'well' || w.miners <= 0) return no('noTarget'); return known && sq.miners ? no('full') : YES; }
      const s = mine(g, p, c.squad);
      if (!s || s === sq || UNITS[s.unit].transport) return no('noTarget');
      if (known && sq.cargo) return no('full');
      if (s.linked && s.inTr) return no('cargo');
      return YES;
    }
    case 'tideOrder': {
      if (pl.faction !== 'ebb') return no('wrongFaction');
      if (c.order === null) return YES;
      if (!c.order || !TIDE_OK.has(c.order.type)) return no('bad');
      return YES;
    }
    case 'faction': return canFaction(g, p, c);
    case 'strike': {
      if (!g.opt.strike) return no('notOpen');
      if (!isPt(g, c)) return no('bad');
      if (t < STRIKE.open) return no('notOpen');
      return pl.strikeAt > t ? no('cooldown') : YES;
    }
    case 'priority': return LANES.includes(c.lane) ? YES : no('bad');
    case 'buy': {
      const U = UNITS[c.unit];
      if (!U || U.faction !== pl.faction) return no('bad');
      if (g.opt.units5 === false) return no('notOpen');
      if (slotsOf(g, p) >= ECON.maxSquads) return no('slots');
      if (powerOf(g, p) + U.power > capOf(g, p)) return no('cap');
      return money(g, p, c, fromQueue);
    }
    case 'upgrade': {
      const s = mine(g, p, c.squad);
      if (!s) return no('noSquad');
      if (!s.linked) return no('lost');
      if (s.level >= 3) return no('maxLevel');
      if (s.inTr) return no('cargo');
      const add = squadPower(s.unit, s.level + 1) - squadPower(s.unit, s.level);
      if (powerOf(g, p) + add > capOf(g, p) && !isLate(g, p)) return no('cap');
      return money(g, p, c, fromQueue);
    }
    case 'repair': { // late game: money into hulls, at a rising price
      const s = mine(g, p, c.squad);
      if (!s) return no('noSquad');
      if (!s.linked) return no('lost');
      if (s.inTr) return no('cargo');
      if (!isLate(g, p)) return no('notOpen');
      if (!repairCost(g, p, s)) return no('maxLevel');
      if (t - Math.max(s.hurt, s.fired) < S(3)) return no('busy');
      const r = money(g, p, c, true); return r.queued ? no('money') : r;
    }
    case 'disband': { const s = mine(g, p, c.squad); return !s ? no('noSquad') : !s.linked ? no('lost') : s.cargo || s.inTr ? no('cargo') : YES; }
    case 'claim': {
      const w = structOf(g, c.well);
      if (!w || w.kind !== 'well') return no('noTarget');
      const known2 = seesCell(g, p, w.x, w.y) || w.p === p ? w : pl.memS[w.id];
      if (known2 && known2.p >= 0) return no('taken');
      if ((known2 ? known2.ruin : 0) > t) return no('ruined');
      if (pl.queue.expand.some((q) => q.type === 'claim' && q.well === c.well) && !fromQueue) return no('taken');
      let near = covered(g, p, w.x, w.y);
      for (const s of g.squads) if (s.p === p && !s.dead && s.linked && d2(s.x, s.y, w.x, w.y) < ECON.claimReach * ECON.claimReach) near = true;
      const by = c.by ? squadOf(g, c.by) : null; // dug in on an earlier order: needs no link
      if (by && by.p === p && !by.dead && d2(by.x, by.y, w.x, w.y) < ECON.claimReach * ECON.claimReach) near = true;
      if (!near) return no('noLink');
      if (g.squads.some((e) => e.p !== p && !e.inTr && !e.dead && pl.mem[e.id] && pl.mem[e.id].tick >= g.fogTick && d2(e.x, e.y, w.x, w.y) < ECON.claimSafe * ECON.claimSafe)) return no('enemyNear');
      if (w.p >= 0) return no('taken');
      return money(g, p, c, fromQueue);
    }
    case 'buildRelay': {
      if (c.squad !== undefined) return canBeacon(g, p, c);
      if (!isPt(g, c)) return no('bad');
      let n = 0, reach = false;
      for (const s of g.structs) {
        if (s.p === p && s.kind === 'relay' && !s.temp) n++;
        if (s.kind !== 'gate' && s.kind !== 'centre' && (s.p === p || s.kind === 'well') && d2(s.x, s.y, c.x, c.y) < ECON.relayGap * ECON.relayGap) return no('tooNear');
        if (s.p === p && s.net) {
          const r = pl.faction === 'chord' ? idiv(LINE.span[s.kind] * (has(g, p, 'longSpan') ? TECH.fx.longSpan.range : 100), 100) : s.lr + ECON.relayReach;
          if (d2(s.x, s.y, c.x, c.y) <= r * r) reach = true;
        }
      }
      if (n >= ECON.relayMax) return no('full');
      if (!reach) return no('noLink');
      const q = snap(g._nav, NAV.ground, c.x, c.y); if (d2(q.x, q.y, c.x, c.y) > D(2) * D(2)) return no('unreachable');
      for (const a of pl.relayAgain) if (a.at > t && d2(a.x, a.y, c.x, c.y) < D(3) * D(3)) return no('cooldown');
      return money(g, p, c, fromQueue);
    }
    case 'tech': {
      if (c.fork !== 0 && c.fork !== 1) return no('bad');
      if (!TECH.forks[pl.faction][c.fork].includes(techId(g, p, c))) return no('bad');
      if (!g.opt.tech || t < TECH.open[c.fork]) return no('notOpen');
      if (pl.tech[c.fork]) return no('taken');
      if (!fromQueue && pl.queue.tech.some((q) => q.fork === c.fork)) return no('taken');
      return money(g, p, c, fromQueue);
    }
    case 'cutLine': {
      const l = g.lines.find((q) => q.id === c.line);
      return !l || l.p !== p ? no('noTarget') : l.down > t ? no('cooldown') : YES;
    }
    case 'scout': return !isPt(g, c) ? no('bad') : pl.scout.state === 'dead' ? no('cooldown') : YES;
    case 'steady': {
      const s = mine(g, p, c.squad);
      if (!s) return no('noSquad');
      return pl.focus < MORALE.steadyFocus ? no('focus') : YES;
    }
    case 'flag': {
      if (!g.opt.light) return no('notOpen');
      const id = c.squad === undefined || c.squad === null || c.squad === 'core' ? 0 : c.squad, f = pl.flag;
      if (id && !mine(g, p, id)) return no('noSquad');
      return f.at ? (f.to === (id || -1) ? no('already') : YES) : f.sq === id ? no('already') : YES;
    }
    case 'keep': return known && sq.inTr ? no('cargo') : known && sq.sling ? no('inFlight') : YES;
    case 'tow': {
      if (!known) return YES;
      if (sq.inTr) return no('cargo');
      if (c.prop !== undefined) { const q = propOf(g, c.prop); return !q || q.free === false ? no('noTarget') : q.by ? no('taken') : YES; }
      const q = squadOf(g, c.target); return !q || q === sq || q.dead || q.sleep <= t ? no('noTarget') : q.pulled ? no('taken') : YES;
    }
    case 'untow': return !known || sq.tow ? YES : no('noTarget');
    case 'answer': return g.mission && typeof c.id === 'string' ? YES : no('bad');
    case 'slowmo': return c.on && pl.focus < FOCUS.min && !pl.slow ? no('focus') : YES;
    case 'cancel': return LANES.includes(c.lane) ? YES : no('bad');
    case 'ceasefire': return YES;
    default: return no('bad');
  }
}
// a beacon planted by a squad where it stands: linked or not, the order travels like any other
export function beaconSpot(g, p, x, y) { // that very place, or the nearest one that leaves the usual gap
  const free = (a, b) => !g.structs.some((s) => s.kind !== 'gate' && s.kind !== 'centre' && (s.p === p || s.kind === 'well') && d2(s.x, s.y, a, b) < ECON.relayGap * ECON.relayGap);
  if (free(x, y)) return { x, y };
  const core = structOf(g, g.players[p].core); let best = null, bd = 1e12;
  for (const [i, j] of [[1100, 0], [778, 778], [0, 1100], [-778, 778], [-1100, 0], [-778, -778], [0, -1100], [778, -778]]) for (const k of [1, 2]) {
    const q = snap(g._nav, NAV.ground, clamp(x + i * k, 256, g.map.w * 256 - 257), clamp(y + j * k, 256, g.map.h * 256 - 257)); if (!free(q.x, q.y)) continue;
    const e = d2(q.x, q.y, x, y) * 4 + d2(q.x, q.y, core.x, core.y); if (e < bd) { bd = e; best = q; }
  }
  return best;
}
function canBeacon(g, p, c) {
  const s = mine(g, p, c.squad), pl = g.players[p]; if (!s) return no('noSquad');
  if (s.linked && s.inTr) return no('cargo');
  if (waiting(g, s.id, 'buildRelay') && s.linked) return no('already');
  if (g.structs.filter((q) => q.p === p && q.kind === 'relay' && !q.temp).length + g.flights.filter((f) => f.p === p && f.cmd.type === 'buildRelay' && f.sq !== s.id).length >= ECON.relayMax) return no('full');
  const at = beaconSpot(g, p, s.known.x, s.known.y); if (!at) return no('tooNear');
  if (pl.lanes.expand < ECON.relay * 100) return no('money');
  return { ok: true, x: at.x, y: at.y, joins: joins(g, p, at.x, at.y) }; // joins: would it be part of the net there
}
function canFaction(g, p, c) {
  const pl = g.players[p], F = FACTION_ABILITIES[pl.faction][c.slot], t = g.tick;
  if (!F) return no('bad');
  const st = pl.fac[c.slot];
  if (F.charges && st.left <= 0) return no('charges');
  if (st.at > t) return no('cooldown');
  switch (F.id) {
    case 'earlyTide': return g.tide.at - t <= TIDE.warn ? no('tooNear') : YES;
    case 'fallBack': return g.squads.some((s) => s.p === p && !s.ai && !s.mute) ? YES : no('noSquad');
    case 'burnDown': {
      const s = structOf(g, c.target);
      if (!s || s.p !== p || !s.done || !['well', 'relay', 'tech'].includes(s.kind) || s.temp) return no('noTarget');
      if (c.choice !== undefined && c.choice !== 'cash' && c.choice !== 'troops') return no('bad');
      if (c.choice === 'troops') {
        if (slotsOf(g, p) >= ECON.maxSquads) return no('slots');
        if (powerOf(g, p) + UNITS[F.unit].power > capOf(g, p) + ECON.overCap) return no('cap');
      }
      return YES;
    }
    case 'sacrifice': {
      const a = mine(g, p, c.squad), b = mine(g, p, c.target);
      if (!a || !b || a === b) return no('noSquad');
      if ((a.linked && (a.cargo || a.inTr)) || (b.linked && b.inTr)) return no('cargo');
      return YES;
    }
    case 'sling': {
      const s = mine(g, p, c.squad);
      if (!s) return no('noSquad');
      if (!s.linked) { const q = structOf(g, c.target); return q && q.p === p && q.conn ? YES : no('noLine'); }
      if (s.sling || s.routTo > t || s.inTr) return no('regroup');
      return slingWay(g, p, s, c.target) ? YES : no('noLine');
    }
    case 'overload': {
      const s = structOf(g, c.target);
      if (!s || s.p !== p || !s.done || !s.net || (s.kind !== 'well' && s.kind !== 'relay')) return no('noTarget');
      return s.over > t ? no('cooldown') : YES;
    }
  }
  return no('bad');
}

// ---------------------------------------------------------------- doing it (canDo has said yes)
export function perform(g, p, c) {
  const pl = g.players[p], sq = c.squad !== undefined ? squadOf(g, c.squad) : null, cost = costOf(g, p, c);
  if (cost && !c.paid) { takeOut(g, p, LANE_OF[c.type], cost, c.type); pl.stats.spent += cost * 100; }
  switch (c.type) {
    case 'move': {
      const kind = navKind(g, sq); let fx = sq.x, fy = sq.y;
      const path = c.path.map((q) => { const r = snap(g._nav, kind, q.x, q.y, fx, fy); return r; });
      giveOrder(g, sq, { type: c.mode || 'attack', path, i: 0, claim: c.claim || 0, group: c.group || 0, mark: c.target || 0 }); break;
    }
    case 'retreat': giveOrder(g, sq, { type: 'retreat', path: [homeOf(g, sq)], i: 0 }); break;
    case 'stance': sq.stance = c.stance; sq.keep = 0; if (sq.tac === 'break') { sq.tac = 'none'; sq.home = null; } break;
    case 'focusFire': {
      const e = squadOf(g, c.target) || structOf(g, c.target), m = pl.mem[c.target], at = m && !seesCell(g, p, e.x, e.y) ? m : e;
      giveOrder(g, sq, { type: 'attack', path: [snap(g._nav, navKind(g, sq), at.x, at.y, sq.x, sq.y)], i: 0, mark: c.target }); sq.focus = c.target; break;
    }
    case 'ability': {
      const A = ABILITIES[UNITS[sq.unit].ability];
      if (sq.inTr) { sq.landCast = { x: c.x | 0, y: c.y | 0 }; break; }
      if (A.aim === 'point' && UNITS[sq.unit].ability !== 'dash' && dist(sq.x, sq.y, c.x, c.y) > A.range && !sq.rooted) {
        giveOrder(g, sq, { type: 'cast', path: [snap(g._nav, navKind(g, sq), c.x, c.y, sq.x, sq.y)], i: 0, cx: c.x, cy: c.y }); break;
      }
      doCast(g, sq, c.x, c.y); break;
    }
    case 'load': giveOrder(g, sq, { type: 'board', t: c.transport }); { const tr = squadOf(g, c.transport); if (tr.linked && tr.order && tr.order.auto) giveOrder(g, tr, null); } break;
    case 'land': { const tr = squadOf(g, c.transport), q = snap(g._nav, NAV.ground, c.x, c.y); giveOrder(g, tr, { type: 'land', path: [q], i: 0 }); break; }
    case 'pickup': { const tr = squadOf(g, c.transport); giveOrder(g, tr, { type: 'pickup', t: c.well !== undefined ? 0 : c.squad, w: c.well !== undefined ? c.well : 0, home: c.home !== false }); break; }
    case 'tideOrder': sq.tideOrder = c.order ? JSON.parse(JSON.stringify(c.order)) : null; break;
    case 'faction': factionCast(g, p, c); break;
    case 'strike': callStrike(g, p, c.x, c.y); break;
    case 'priority': pl.priority = c.lane; break;
    case 'buy': pl.training.push({ unit: c.unit, at: g.tick + ECON.train }); break;
    case 'upgrade': {
      const over = powerOf(g, p) + squadPower(sq.unit, sq.level + 1) - squadPower(sq.unit, sq.level) - capOf(g, p); if (over > 0) { pl.capLate += over; pl.late++; } // bought beyond the cap
      const old = LEVEL.hp[sq.level - 1]; sq.level++;
      sq.max = UNITS[sq.unit].n[sq.level - 1];
      for (const u of sq.units) u.hp = idiv(u.hp * LEVEL.hp[sq.level - 1], old);
      emit(g, 'upgraded', { squad: sq.id, level: sq.level, x: sq.x, y: sq.y }, p); break;
    }
    case 'repair': { pl.late++; while (sq.units.length < sq.max) addMember(g, sq); const full = unitHp(sq.unit, sq.level); for (const u of sq.units) u.hp = full; emit(g, 'repaired', { squad: sq.id, x: sq.x, y: sq.y }, p); break; }
    case 'disband': { sq.gone = true; if (sq.rooted) { const st = structOf(g, sq.rooted); if (st) g.structs.splice(g.structs.indexOf(st), 1); g.linkDirty = true; } for (const u of sq.units) g._un.delete(u.id); sq.units.length = 0; g.squads.splice(g.squads.indexOf(sq), 1); g._sq.delete(sq.id); break; }
    case 'claim': { const w = structOf(g, c.well); w.p = p; w.done = false; w.prog = 0; w.hp = w.hpMax; w.miners = 0; break; }
    case 'buildRelay': {
      if (sq) { const at = beaconSpot(g, p, sq.x, sq.y); if (!at) { giveBack(g, p, c); refuse(g, p, c, 'tooNear'); break; } c = { ...c, ...at }; }
      const q = snap(g._nav, NAV.ground, c.x, c.y); newStruct(g, 'relay', p, q.x, q.y, { done: false }); break; }
    case 'tech': {
      const id = techId(g, p, c), at = g.map.techSites[p][c.fork] || g.map.starts[p];
      const st = newStruct(g, 'tech', p, at.x, at.y, { done: false, tech: id, fork: c.fork });
      pl.tech[c.fork] = { id, done: false, st: st.id }; break;
    }
    case 'cutLine': pl.cutting = true; cutLine(g, g.lines.find((q) => q.id === c.line), 'self'); g.relinkNow = true; break;
    case 'scout': { const sc = pl.scout, core = structOf(g, pl.core); if (sc.state === 'home') { sc.x = core.x; sc.y = core.y; sc.hp = SCOUT.hp; sc.dmg = 0; } sc.state = 'out'; sc.tx = c.x; sc.ty = c.y; break; }
    case 'steady': pl.focus -= MORALE.steadyFocus; sq.morale = Math.min(MORALE.max, sq.morale + MORALE.steady); sq.shake = 0; if (sq.routTo > g.tick) { sq.routTo = g.tick; } break;
    case 'flag': moveFlag(g, p, c.squad === 'core' ? 0 : c.squad || 0); break;
    case 'keep': keep(g, sq, c.on !== false); break;
    case 'tow': giveOrder(g, sq, { type: 'hook', prop: c.prop || '', t: c.prop ? 0 : c.target }); break;
    case 'untow': letGo(g, sq); break;
    case 'answer': { const M = g.mission; M.flags[c.id] = 1; if (M.ask && M.ask.options.some((q) => q.id === c.id)) { M.flags[M.ask.id] = c.id; M.ask = null; } emit(g, 'answered', { id: c.id }, p); break; }
    case 'slowmo': pl.slow = !!c.on; break;
    case 'cancel': pl.queue[c.lane].length = 0; break;
    case 'ceasefire': pl.ceasefire = !!c.on; emit(g, 'ceasefire', { owner: p, on: !!c.on }); break;
  }
}
const refuse = (g, p, c, reason) => emit(g, 'rejected', { command: c.type, cmd: c.type, reason, squad: c.squad === undefined ? -1 : c.squad }, p);
const giveBack = (g, p, c) => { for (const k in c.paid || {}) g.players[p].lanes[k] += c.paid[k]; };
const freeze = (c) => JSON.parse(JSON.stringify(c));

export function apply(g, p, c, carried = false) {
  if (!c || typeof c.type !== 'string') return;
  if (c.squad === 'all' && ALL_OK.has(c.type)) {
    let any = false;
    for (const s of g.squads.slice()) if (s.p === p && !s.ai && !s.mute) { const one = { ...c, squad: s.id }; if (canDo(g, p, one).ok) { any = true; apply(g, p, one, carried); } }
    if (!any) refuse(g, p, c, canDo(g, p, c).reason || 'noSquad');
    return;
  }
  const lead = c.type === 'land' || c.type === 'pickup' ? 'transport' : 'squad';
  const sq = SQUAD_CMDS.has(c.type) ? squadOf(g, c[lead]) : null;
  if (carried && sq && sq.linked === false) { // a courier delivers in person: judge the command as if in link
    sq.linked = true; const r = canDo(g, p, c); sq.linked = false;
    if (r.ok) perform(g, p, c); else refuse(g, p, c, r.reason);
    return;
  }
  const r = canDo(g, p, c);
  if (!r.ok) { if (!c.by || (squadOf(g, c.by) || {}).linked) refuse(g, p, c, r.reason); return; }
  if (!carried && (g.opt.light || (addressee(g, p, c) || YES).linked === false || c.type === 'faction')) {
    const to = addressee(g, p, c), pl = g.players[p];
    if (c.type === 'faction') { // the tap counts at once, the squads obey when the light arrives
      const F = FACTION_ABILITIES[pl.faction][c.slot], st = pl.fac[c.slot];
      if (to) st.at = g.tick + F.cd;
      else if (F.id === 'fallBack') {
        st.at = g.tick + F.cd; pl.stats.casts++;
        for (const s of g.squads) if (s.p === p && !s.ai && !s.mute && !(s.linked && (s.dead || s.inTr)) && (!c.squad || c.squad === 'all' || c.squad === s.id)) sendLight(g, s, { type: 'fallBack' });
        emit(g, 'fallBack', { owner: p }, p); return;
      }
    }
    if (to) {
      const m = freeze(c); if (c.type === 'buildRelay') { m.paid = { expand: ECON.relay * 100 }; pl.lanes.expand -= ECON.relay * 100; pl.stats.spent += ECON.relay * 100; }
      sendLight(g, to, m); return;
    }
  }
  if (r.queued) { g.players[p].queue[LANE_OF[c.type]].push(freeze(c)); emit(g, 'queued', { command: c.type }, p); return; }
  perform(g, p, c);
}
// Moves given in one breath to places close together are one march: the same number, one pace, one arrival.
export function group(g, cmds) {
  for (const p of [0, 1]) {
    const m = cmds.filter((c) => c && c.p === p && c.type === 'move' && c.mode !== 'burn' && c.group === undefined && Array.isArray(c.path) && c.path.length && isPt(g, c.path[c.path.length - 1]));
    const end = (c) => c.path[c.path.length - 1], n = m.some((c) => c.squad === 'all') ? 2 : new Set(m.map((c) => c.squad)).size;
    if (n < 2) continue;
    const a = end(m[0]), set = m.filter((c) => { const e = end(c); return d2(e.x, e.y, a.x, a.y) <= D(12) * D(12); });
    if (set.length > 1 || set[0].squad === 'all') cmds = cmds.map((c) => (set.includes(c) ? { ...c, group: g.tick } : c));
  }
  return cmds;
}
// what only an outside voice (player or bot) is refused: squads that are somebody else's to command, or out of reach for good
export function door(g, p, c) {
  if (!c) return '';
  if (gagged(g, p, c)) return 'silent';
  for (const id of [c.squad, c.transport]) { const s = typeof id === 'number' ? squadOf(g, id) : null; if (s && s.p === p) { if (s.ai) return 'ally'; if (s.mute) return 'lost'; } }
  return '';
}
// what a player means: a squad sent to a free well is sent to take it, however the finger got there
export function intend(g, p, c) {
  if (c.type === 'faction' && c.target === undefined && isPt(g, c)) { // dropped beside the node: the nearest one that will do
    const F = FACTION_ABILITIES[g.players[p].faction][c.slot]; if (!F || (F.aim !== 'node' && F.aim !== 'structure')) return c;
    let best = null, bd = D(4) * D(4); for (const s of g.structs) if (s.p === p && canDo(g, p, { ...c, target: s.id }).ok) { const q = d2(s.x, s.y, c.x, c.y); if (q <= bd) { bd = q; best = s.id; } }
    return best === null ? c : { ...c, target: best };
  }
  if (c.type === 'move' && c.mode !== 'move' && c.mode !== 'burn' && c.target === undefined && Array.isArray(c.path) && c.path.length) { // dropped on an enemy building: that is the target
    const e = c.path[c.path.length - 1]; if (isPt(g, e)) { let best = 0, bd = D(2.5) * D(2.5); for (const s of g.structs) if (s.p === foe(p) && s.kind !== 'gate' && s.kind !== 'centre' && (s.kind === 'core' || g.players[p].memS[s.id])) { const q = d2(s.x, s.y, e.x, e.y); if (q <= bd) { bd = q; best = s.id; } } if (best) return { ...c, target: best }; }
  }
  if (c.type !== 'move' || c.claim !== undefined || c.mode === 'move' || !Array.isArray(c.path) || !c.path.length) return c;
  const e = c.path[c.path.length - 1]; if (!isPt(g, e)) return c;
  let best = 0, bd = D(3) * D(3);
  for (const w of g.structs) { if (w.kind !== 'well') continue; const k = seesCell(g, p, w.x, w.y) || w.p === p ? w : g.players[p].memS[w.id], q = d2(w.x, w.y, e.x, e.y); if (q <= bd && !(k && (k.p >= 0 || (k.ruin || 0) > g.tick))) { bd = q; best = w.id; } }
  return best ? { ...c, claim: best } : c;
}
export function deliver(g, sq, c) { // the ring has touched the squad
  if (!sq.linked) { report(g, sq); sq.reportAt = g.tick + LINK.reportEvery; } // the boat brings a report home
  if (c.type === 'fallBack') { fallOne(g, sq); return; }
  if (c.type === 'faction') { // the cooldown began with the tap; if it cannot be done any more, give it back
    const st = g.players[sq.p].fac[c.slot], at = st.at; st.at = 0;
    if (!canDo(g, sq.p, c).ok) { apply(g, sq.p, c, true); return; }
    apply(g, sq.p, c, true); st.at = at; return;
  }
  if (c.type === 'buildRelay') { // paid at the tap
    const n = g.structs.filter((q) => q.p === sq.p && q.kind === 'relay' && !q.temp).length;
    if (sq.inTr || n >= ECON.relayMax) { giveBack(g, sq.p, c); refuse(g, sq.p, c, sq.inTr ? 'cargo' : 'full'); } else perform(g, sq.p, c);
    return;
  }
  apply(g, sq.p, c, true);
}
export { FACTIONS, ROSTER, LINK, CARGO, END, S, clamp, isFlood };
