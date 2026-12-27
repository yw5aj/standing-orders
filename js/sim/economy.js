// Money, wells, miners, building, training, refilling, tech, endgame.
import { ECON, UNITS, LANES, TECH, STRUCT, SCOUT, END, S, D, LEVEL, HEAT } from './data.js';
import { emit, foe, structOf, squadOf, newStruct, spawnSquad, addMember, memberCost, squadPower, isFlood, has, d2, dist, clamp, idiv, hurtMiners, applyPct, unitHp } from './core.js';
import { covered, seesCell } from './link.js';
import { canDo, perform } from './commands.js';

// ---- purses. With no army left every purse opens for troops: money must never lie locked while the core falls.
const armyGone = (g, p) => g.opt.units5 !== false && !g.players[p].training.length && !g.squads.some((s) => s.p === p && !s.ai && !(s.dead && s.linked)) && !g.players[p].rebuild.length;
const opens = (g, p, lane, type) => lane === 'army' && type === 'buy' && armyGone(g, p);
export const reach = (g, p, lane, type) => { const l = g.players[p].lanes; return opens(g, p, lane, type) ? l.army + l.expand + l.tech : l[lane]; }; // 1/100
export function takeOut(g, p, lane, cost, type) {
  let left = cost * 100; const l = g.players[p].lanes;
  for (const k of opens(g, p, lane, type) ? ['army', 'expand', 'tech'] : [lane]) { const v = Math.min(left, Math.max(0, l[k])); l[k] -= v; left -= v; }
  l[lane] -= left;
}
// ---- late game: all five squads or the cap reached. Levels may then pass the cap, hulls can be bought back; each purchase makes the next dearer.
export const LATE = { step: 30, near: 60, floor: 20 };
export const isLate = (g, p) => g.opt.units5 !== false && (slotsOf(g, p) >= ECON.maxSquads || powerOf(g, p) + LATE.near >= capOf(g, p)) && g.squads.some((s) => s.p === p && !s.ai);
export const latePct = (g, p) => 100 + LATE.step * g.players[p].late;
export function repairCost(g, p, sq) { // the worth of what is missing, on the last report
  const full = unitHp(sq.unit, sq.level) * sq.max; let hp = 0; for (const u of sq.units) hp += u.hp;
  return hp >= full ? 0 : idiv(Math.max(LATE.floor, idiv(squadPower(sq.unit, sq.level) * (full - hp), full)) * latePct(g, p), 100);
}
function idleLanes(g, pl) { // a purse with nothing left to buy pours into the army
  if (g.opt.units5 === false) return;
  const p = pl.i, know = (w) => (seesCell(g, p, w.x, w.y) || w.p === p ? w : pl.memS[w.id]);
  const tech = g.opt.tech && !(pl.tech[0] && pl.tech[1]);
  const wells = g.structs.some((w) => { if (w.kind !== 'well') return false; const k = know(w); return !k || k.p < 0; }), relays = g.structs.filter((s) => s.p === p && s.kind === 'relay' && !s.temp).length < ECON.relayMax;
  if (!tech && !pl.queue.tech.length && pl.lanes.tech > 0) { pl.lanes.army += pl.lanes.tech; pl.lanes.tech = 0; }
  if (!wells && !relays && !pl.queue.expand.length && pl.lanes.expand > 0) { pl.lanes.army += pl.lanes.expand; pl.lanes.expand = 0; }
}

export const capOf = (g, p) => {
  const f = g.players[p].faction;
  return Math.min(ECON.capMax, ECON.cap0[f] + g.players[p].capPlus + idiv(ECON.capPerMin * g.tick, 1200)) + g.players[p].capLate;
};
export const powerOf = (g, p) => {
  let v = 0;
  for (const s of g.squads) if (s.p === p && !s.ai) v += squadPower(s.unit, s.level);
  for (const t of g.players[p].training) v += squadPower(t.unit, 1);
  return v;
};
export const slotsOf = (g, p) => {
  let n = g.players[p].training.length;
  for (const s of g.squads) if (s.p === p && !s.ai) n++;
  for (const r of g.players[p].rebuild) if (r.unit) n++;
  return n;
};
export function wellRate(g, st) { // 1/100 per second
  const f = g.players[st.p].faction, r = ECON.well[f];
  return (st.high ? r.high : isFlood(g) ? r.lowFlood : r.lowEbb) + (st.main >= 0 ? ECON.mainBonus : 0);
}
export const working = (g, st) => st.kind === 'well' && st.p >= 0 && st.done && st.stop <= g.tick && st.miners > 0;
export function incomeOf(g, p) {
  const pl = g.players[p];
  let v = ECON.core[pl.faction];
  for (const st of g.structs) if (st.p === p && working(g, st) && (pl.faction !== 'chord' || st.conn)) v += wellRate(g, st);
  if (pl.faction === 'wane' && g.tick < ECON.waneReserveTime) v += idiv(ECON.waneReserve * 100 * 20, ECON.waneReserveTime);
  return v;
}
export function earn(g, p, v) { // split one income by the three-way priority
  const pl = g.players[p], cap = ECON.laneCap * 100;
  let rest = v;
  for (const l of LANES) {
    if (l === pl.priority) continue;
    const part = idiv(v * ECON.split[1], 100);
    if (pl.lanes[l] >= cap) continue;
    pl.lanes[l] += part; rest -= part;
  }
  pl.lanes[pl.priority] += rest; pl.stats.income += v;
}
export function pay(g, p, lane, cost) { g.players[p].lanes[lane] -= cost * 100; }

// ---------------------------------------------------------------- once a second
export function updateEconomy(g) {
  const t = g.tick;
  for (const pl of g.players) {
    const p = pl.i;
    earn(g, p, incomeOf(g, p));
    if (t % 100 === 0) idleLanes(g, pl);
    // queued wishes, oldest first
    for (const lane of LANES) {
      const q = pl.queue[lane]; if (!q.length) continue;
      const r = canDo(g, p, q[0], true);
      if (r.ok && !r.queued) { const c = q.shift(); perform(g, p, c); emit(g, 'queueRun', { lane, what: c.type }, p); }
      else if (!r.ok && !WAIT.has(r.reason)) { const c = q.shift(); emit(g, 'rejected', { command: c.type, cmd: c.type, reason: r.reason, lane }, p); }
    }
    if (pl.faction === 'chord') rebuild(g, pl);
  }
  for (const st of g.structs) {
    if (st.kind === 'well' && st.p >= 0 && st.done && st.miners === 0 && !st.away && st.stop <= t) { st.miners = ECON.miners; st.mhp = ECON.minerHp; emit(g, 'wellBack', { well: st.id, x: st.x, y: st.y }, st.p); }
    if (st.away && st.stop <= t) st.stop = t + S(1);
  }
  while (g.wrecks.length && g.wrecks[0].until <= t) g.wrecks.shift();
  for (const pl of g.players) while (pl.decoys.length && pl.decoys[0].until <= t) pl.decoys.shift();
}
const WAIT = new Set(['cap', 'slots', 'notOpen', 'enemyNear', 'noLink', 'lost']);

// ---------------------------------------------------------------- every tick: sites, training, refill
export function updateBuild(g) {
  const t = g.tick;
  for (const st of g.structs.slice()) {
    if (st.dmg > 0 || st.mdmg > 0) structHurt(g, st);
    if (st.hp > 0 && st.hp < st.hpMax && st.done && t - st.hurt > ECON.refillEvery * 4 && t % 4 === 0) st.hp = Math.min(st.hpMax, st.hp + STRUCT.regen * 4);
    if (!st.done && st.p >= 0) site(g, st);
  }
  for (const pl of g.players) {
    const p = pl.i, core = structOf(g, pl.core);
    for (let i = 0; i < pl.training.length; i++) {
      const tr = pl.training[i]; if (tr.at > t) continue;
      pl.training.splice(i--, 1);
      const side = core.x < g.map.w * 128 ? 1 : -1;
      const sq = spawnSquad(g, p, tr.unit, 1, core.x + side * D(3), core.y + ((pl.sSeq % 3) - 1) * D(3));
      emit(g, 'trained', { squad: sq.id, unit: tr.unit, x: sq.x, y: sq.y }, p);
    }
    if (pl.scout.state === 'dead' && t >= pl.scout.at) pl.scout.state = 'home';
  }
  if (t % 10 === 0) refill(g);
}
function site(g, st) {
  const t = g.tick;
  for (const e of g.squads) if (e.p !== st.p && !e.dead && !e.inTr && d2(e.x, e.y, st.x, st.y) < ECON.claimSafe * ECON.claimSafe) return; // nobody builds under fire
  const need = st.kind === 'tech' ? TECH.time : st.kind === 'relay' ? ECON.relayTime : ECON.claimTime;
  if (++st.prog < need) return;
  st.done = true; st.fresh = true; g.linkDirty = true;
  if (st.kind === 'well') {
    st.miners = ECON.miners; st.mhp = ECON.minerHp; st.stop = 0; st.away = false; st.immune = 0;
    g.log.push({ tick: t, type: 'claimed', p: st.p, x: st.x, y: st.y });
    emit(g, 'claimed', { well: st.id, x: st.x, y: st.y, owner: st.p }, { x: st.x, y: st.y, p: st.p });
  } else if (st.kind === 'tech') {
    const slot = g.players[st.p].tech[st.fork]; if (slot) slot.done = true;
    g.log.push({ tick: t, type: 'techDone', p: st.p, x: st.x, y: st.y, id: st.tech });
    emit(g, 'techDone', { id: st.id, tech: st.tech, fork: st.fork, x: st.x, y: st.y }, st.p);
  } else emit(g, 'relayDone', { id: st.id, x: st.x, y: st.y }, st.p);
}
function structHurt(g, st) {
  const t = g.tick, by = foe(st.p);
  if (st.mdmg > 0) {
    let v = st.mdmg; st.mdmg = 0;
    while (v > 0 && st.miners > 0) {
      if (v < st.mhp) { st.mhp -= v; v = 0; } else { v -= st.mhp; st.miners--; st.mhp = ECON.minerHp; }
    }
    st.hurt = t;
    if (st.miners === 0 && st.p >= 0) {
      st.stop = t + ECON.raidStop; st.mhp = 0;
      let steal = 0;
      if (st.immune <= t) { steal = ECON.raidSteal; st.immune = t + ECON.raidStop + ECON.raidImmune; g.players[by].lanes[g.players[by].priority] += steal * 100; g.players[by].stats.raids++; g.players[by].stats.stolen += steal; }
      g.log.push({ tick: t, type: 'minersKilled', p: st.p, x: st.x, y: st.y });
      emit(g, 'minersKilled', { well: st.id, x: st.x, y: st.y, owner: st.p, stolen: steal, by }, { x: st.x, y: st.y, p: st.p });
      if (!seesCell(g, by, st.x, st.y)) emit(g, 'minersKilled', { well: st.id, x: st.x, y: st.y, owner: st.p, stolen: steal, by }, by);
    }
  }
  if (st.dmg <= 0) return;
  if (st.p < 0 || st.hpMax === 0) { st.dmg = 0; return; }
  const first = t - st.hurt > S(8);
  st.hp -= st.dmg; st.dmg = 0; st.hurt = t;
  if (st.kind === 'core') { if (first || t % 40 === 0) emit(g, 'coreHit', { owner: st.p, x: st.x, y: st.y, hp: Math.max(0, st.hp) }, { x: st.x, y: st.y, p: st.p }); }
  else if (first) emit(g, 'structHit', { id: st.id, kind: st.kind, x: st.x, y: st.y, owner: st.p }, { x: st.x, y: st.y, p: st.p });
  if (st.hp <= 0 && st.kind !== 'core') destroy(g, st, by, 'killed');
}
export function destroy(g, st, by, how) {
  const p = st.p, t = g.tick;
  g.log.push({ tick: t, type: 'structLost', p, kind: st.kind, x: st.x, y: st.y, how });
  emit(g, 'structLost', { id: st.id, kind: st.kind, x: st.x, y: st.y, owner: p, how }, { x: st.x, y: st.y, p });
  g.linkDirty = true;
  if (st.kind === 'well') { st.p = -1; st.done = true; st.miners = 0; st.mhp = 0; st.hp = st.hpMax; st.prog = 0; st.stop = 0; st.conn = st.net = false; st.lr = 0; st.over = 0; st.away = false; return; }
  if (st.kind === 'tech') g.players[p].tech[st.fork] = null;
  if (st.kind === 'relay') {
    g.players[p].relayAgain.push({ x: st.x, y: st.y, at: t + ECON.relayAgain }); if (g.players[p].relayAgain.length > 6) g.players[p].relayAgain.shift();
    if (st.temp) { const sq = squadOf(g, st.temp); if (sq) sq.rooted = 0; }
  }
  g.structs.splice(g.structs.indexOf(st), 1);
}

// members come back one at a time, standing in link and out of the fight
function refill(g) {
  for (const sq of g.squads) {
    const pl = g.players[sq.p];
    if (sq.ai || pl.faction === 'chord' || sq.dead || sq.inTr || !sq.linked || sq.units.length >= sq.max || g.tick < sq.refill) continue;
    if (g.tick - Math.max(sq.hurt, sq.fired, sq.scald) < S(3) || sq.routTo || !covered(g, sq.p, sq.x, sq.y)) continue;
    if (powerOf(g, sq.p) > capOf(g, sq.p)) continue;
    const c = memberCost(sq.unit, sq.level); if (pl.lanes.army < c) continue;
    pl.lanes.army -= c; pl.stats.spent += c; sq.refill = g.tick + ECON.refillEvery; addMember(g, sq);
  }
  for (const sq of g.squads) { // patch up the wounded slowly
    if (sq.dead || sq.inTr || !sq.linked || g.tick - Math.max(sq.hurt, sq.fired, sq.scald) < S(5)) continue;
    const full = unitHp(sq.unit, sq.level);
    for (const u of sq.units) if (u.hp < full) u.hp = Math.min(full, u.hp + idiv(full, 40));
  }
}
// Chord: everything lost comes back free, but through one queue
export function queueRebuild(g, sq) {
  const pl = g.players[sq.p];
  if (pl.faction === 'chord' && UNITS[sq.unit].faction === 'chord' && !sq.gone && !sq.ally) pl.rebuild.push({ unit: sq.unit, level: sq.level, stance: sq.stance, n: 0, need: sq.max, acc: 0 });
}
export function rebuildRate(g, p) {
  const pl = g.players[p], Q = ECON.chordQueue;
  let r = Q.base + Q.perWell * pl.wellsConn;
  if (pl.priority === 'army') r = idiv(r * Q.army, 100);
  if (has(g, p, 'quickQueue')) r = idiv(r * TECH.fx.quickQueue.rate, 100);
  return r;
}
// lost squads on their way back, first come first served: ticksLeft = when each will stand at the core if nothing changes
export function rebuildList(g, p) {
  const pl = g.players[p], rate = Math.max(1, rebuildRate(g, p)); let need = -pl.queueAcc;
  for (const sq of g.squads) if (sq.p === p && !sq.ai && !sq.dead && sq.linked && !sq.inTr && sq.units.length < sq.max && covered(g, p, sq.x, sq.y)) need += (sq.max - sq.units.length) * memberCost(sq.unit, sq.level);
  return pl.rebuild.map((q) => { need += (q.need - q.n) * memberCost(q.unit, q.level); return { unit: q.unit, level: q.level, n: q.n, need: q.need, ticksLeft: Math.max(20, idiv(Math.max(0, need) + rate - 1, rate) * 20 - (g.tick % 20)) }; });
}
function rebuild(g, pl) {
  const p = pl.i;
  let work = null, whole = null;
  for (const sq of g.squads) { // hurt squads that can be reached come first: they are cheap to mend
    if (sq.p !== p || sq.ai || sq.dead || sq.inTr || !sq.linked || sq.units.length >= sq.max || sq.routTo) continue;
    if (g.tick - Math.max(sq.hurt, sq.fired, sq.scald) < S(3) || !covered(g, p, sq.x, sq.y)) continue;
    work = sq; break;
  }
  if (!work) whole = pl.rebuild[0] || null;
  if (!work && !whole) { pl.queueAcc = Math.min(pl.queueAcc, 0); return; }
  pl.queueAcc += rebuildRate(g, p);
  for (;;) {
    const c = work ? memberCost(work.unit, work.level) : memberCost(whole.unit, whole.level);
    if (pl.queueAcc < c) return;
    pl.queueAcc -= c;
    if (work) { addMember(g, work); if (work.units.length >= work.max) return; continue; }
    if (++whole.n < whole.need) continue;
    pl.rebuild.shift();
    const core = structOf(g, pl.core), side = core.x < g.map.w * 128 ? 1 : -1;
    const sq = spawnSquad(g, p, whole.unit, whole.level, core.x + side * D(3), core.y);
    sq.stance = whole.stance;
    emit(g, 'trained', { squad: sq.id, unit: sq.unit, x: sq.x, y: sq.y, rebuilt: true }, p);
    return;
  }
}

// ---------------------------------------------------------------- scouts fly straight and always keep a narrow beam home
export function updateScouts(g) {
  for (const pl of g.players) {
    const sc = pl.scout;
    if (sc.state !== 'out') { sc.dmg = 0; continue; }
    if (sc.dmg > 0) {
      sc.hp -= sc.dmg; sc.dmg = 0;
      if (sc.hp <= 0) { sc.state = 'dead'; sc.at = g.tick + SCOUT.respawn; emit(g, 'scoutLost', { x: sc.x, y: sc.y, owner: pl.i }, { x: sc.x, y: sc.y, p: pl.i }); continue; }
    }
    const l = dist(sc.x, sc.y, sc.tx, sc.ty);
    if (l <= SCOUT.speed) { sc.x = sc.tx; sc.y = sc.ty; } else { sc.x += idiv((sc.tx - sc.x) * SCOUT.speed, l); sc.y += idiv((sc.ty - sc.y) * SCOUT.speed, l); }
  }
}

// ---------------------------------------------------------------- gates, centre and the end
export function updateEnd(g) {
  const t = g.tick;
  if (t % 5 === 0) for (const st of g.structs) {
    if (st.kind !== 'gate' && st.kind !== 'centre') continue;
    const R = st.kind === 'gate' ? END.gateR : END.centreR, need = st.kind === 'gate' ? END.gateTime : END.centreTime;
    let a = false, b = false;
    for (const sq of g.squads) {
      if (sq.dead || sq.inTr || sq.routTo || d2(sq.x, sq.y, st.x, st.y) > R * R) continue;
      if (sq.p === 0) a = true; else b = true;
    }
    st.fight = a && b;
    if (a === b) { if (!a) st.prog = Math.max(0, st.prog - 5); continue; }
    const p = a ? 0 : 1;
    if (st.p === p) { st.prog = 0; continue; }
    if (st.by !== p) { st.by = p; st.prog = 0; }
    st.prog += 5;
    if (st.prog >= need) {
      st.p = p; st.prog = 0;
      g.log.push({ tick: t, type: 'gate', p, kind: st.kind, x: st.x, y: st.y });
      emit(g, 'gate', { id: st.id, kind: st.kind, owner: p, x: st.x, y: st.y });
    }
  }
  if (g.opt.endgame) {
    if (t === END.notice) emit(g, 'endgameSoon', { at: END.start });
    if (t === END.start) emit(g, 'endgame', {});
    if (t >= END.start && t % 20 === 0) {
      const n = [0, 0]; let mid = -1, held = false;
      for (const st of g.structs) { if (st.kind === 'gate' && st.p >= 0) n[st.p]++; if (st.kind === 'centre') { mid = st.fight ? -1 : st.p; held = true; } }
      let d = [0, 0];
      if (n[0] !== n[1]) d[n[0] < n[1] ? 0 : 1] = END.drain;
      else if (held && mid >= 0) d[foe(mid)] = END.drain;
      else d = [END.half, END.half];
      if (t >= END.hurry) d = [d[0] * 2, d[1] * 2];
      g.drain = d;
      for (const pl of g.players) { const c = structOf(g, pl.core); c.hp -= idiv(c.hpMax * d[pl.i], 10000); }
    }
  }
  const a = structOf(g, g.players[0].core), b = structOf(g, g.players[1].core);
  if (a.hp > 0 && b.hp > 0) return;
  if (a.hp <= 0 && b.hp <= 0) {
    const x = alive(g, 0), y = alive(g, 1);
    gameOver(g, x === y ? -1 : x > y ? 0 : 1, 'both');
  } else gameOver(g, a.hp <= 0 ? 1 : 0, t >= END.start && g.drain[a.hp <= 0 ? 0 : 1] && t - (a.hp <= 0 ? a : b).hurt > 20 ? 'drain' : 'core');
}
export function alive(g, p) { // fighting strength still standing, in power
  let v = 0;
  for (const s of g.squads) if (s.p === p && !s.dead) v += idiv(squadPower(s.unit, s.level) * s.units.length, s.max);
  return v;
}
export function gameOver(g, winner, reason) {
  if (g.result) return;
  g.result = { winner, reason, tick: g.tick };
  emit(g, 'gameOver', { winner, reason });
}
export { hurtMiners, applyPct, clamp, LEVEL, HEAT };
