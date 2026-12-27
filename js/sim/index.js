// The simulation. Pure integers, no DOM, no clock: the same seed and commands give the same bits everywhere.
import { FACTIONS, UNITS, ROSTER, ECON, FACTION_ABILITIES, FOCUS, SIGHT, HEAT, TIDE, LANES, D } from './data.js';
import { getMap, MAPS, SKIRMISH_MAPS } from './maps.js';
import { makeNav } from './nav.js';
import { seedRng, hashState } from './fx.js';
import { newStruct, spawnSquad, emit, structOf, asleep } from './core.js';
import { updateSquads, move, shoot, resolve } from './squads.js';
import { relink, updateLines, updateLink, updateFog, updateHeat } from './link.js';
import { updateZones, updateSlings } from './powers.js';
import { updateEconomy, updateBuild, updateScouts, updateEnd } from './economy.js';
import { apply, canDo as can, deliver, door, intend, group } from './commands.js';
import { newFlag, updateFlag, updateFlights, addressee, etaFor } from './light.js';
import { openGame } from './openings.js';
import { updateActors } from './actors.js';
import { setupMission, updateMission } from './mission.js';
import { view } from './view.js';

const OPTIONS = { units: 'stance', link: true, light: true, fear: true, strike: true, tech: true, endgame: true, units5: true };

export function createGame({ seed = 1, map = 'narrows', players, options = {}, mission = null, carry = null }) {
  if (mission && mission.map !== undefined) map = mission.map;
  if (!players && mission) players = mission.players;
  if (!players || players.length !== 2) throw new Error('two players needed');
  for (const p of players) if (!FACTIONS.includes(p.faction)) throw new Error('unknown faction ' + p.faction);
  const m = getMap(map), opt = { ...OPTIONS, ...options, ...(mission && mission.options) };
  const g = {
    tick: 0, seed: seed | 0, rng: seedRng(seed), map: m, opt, options: opt,
    tide: { phase: 0, at: TIDE.half, live: players.some((p) => p.faction === 'ebb') },
    players: [], squads: [], structs: [], lines: [], zones: [], wrecks: [], flights: [], events: [], log: [],
    stSeq: 0, linkDirty: true, softCut: false, relinkNow: false, fogTick: 0,
    drain: [0, 0], rescued: [0, 0], result: null, mission: null,
    _nav: makeNav(m), _sq: new Map(), _un: new Map(), _prof: null, _mission: mission,
  };
  players.forEach((pl, i) => g.players.push(newPlayer(g, pl, i)));
  m.starts.forEach((s, i) => { g.players[i].core = newStruct(g, 'core', i, s.x, s.y).id; });
  m.wells.forEach((w, i) => {
    const main = w.main === undefined ? -1 : w.main;
    newStruct(g, 'well', main, w.x, w.y, { main, no: i, miners: main >= 0 ? ECON.miners : 0, mhp: main >= 0 ? ECON.minerHp : 0 });
  });
  m.gates.forEach((q, i) => newStruct(g, 'gate', -1, q.x, q.y, { no: i, fight: false }));
  if (m.centre) newStruct(g, 'centre', -1, m.centre.x, m.centre.y, { no: 0, fight: false });
  const plain = !mission || !mission.start || mission.start.standard;
  if (plain) {
    const half = m.relays.length >> 1;
    if (m.sym !== 'none') for (let p = 0; p < 2; p++) for (let k = 0; k < ECON.startRelays && k < half; k++) { const r = m.relays[p * half + k]; newStruct(g, 'relay', p, r.x, r.y); }
    for (const pl of g.players) {
      openGame(g, pl.i, m.starts[pl.i], players[pl.i].squads);
    }
  }
  if (mission) setupMission(g, mission, carry);
  relink(g); updateFog(g); updateHeat(g);
  return g;
}
function newPlayer(g, pl, i) {
  const money = ECON.start[pl.faction] * 100, lanes = {};
  for (const l of LANES) lanes[l] = Math.trunc(money * ECON.startSplit[l] / 100);
  return {
    i, faction: pl.faction, controller: pl.controller || 'bot', team: pl.team === undefined ? i : pl.team, core: 0,
    lanes, priority: 'army', queue: { army: [], expand: [], tech: [] }, training: [], rebuild: [], queueAcc: 0, capPlus: 0, capLate: 0, late: 0,
    tech: [null, null], fac: FACTION_ABILITIES[pl.faction].map((F) => ({ at: 0, left: F.charges || 0 })), strikeAt: 0,
    scout: { state: 'home', x: 0, y: 0, tx: 0, ty: 0, hp: 0, dmg: 0, at: 0 }, focus: FOCUS.max, slow: false, ceasefire: false,
    relayAgain: [], decoys: [], heat: [], wellsConn: 0, cutting: false, burnt: 0, sSeq: 0, uSeq: 0, idSeq: 0, znSeq: 0, lnSeq: 0, flSeq: 0, flag: newFlag(),
    fog: new Uint8Array(g.map.w * g.map.h), mem: {}, memS: {},
    stats: { income: 0, spent: 0, raids: 0, stolen: 0, dealt: 0, killed: 0, lost: 0, casts: 0, squadsLost: 0, lostN: 0, lostTicks: 0, liveTicks: 0, stuck: 0, routs: 0 },
  };
}

function updateTide(g) {
  const T = g.tide, t = g.tick;
  if (t === T.at - TIDE.warn) emit(g, 'tideWarning', { at: T.at, next: T.phase ? 'flood' : 'ebb', called: false });
  if (t < T.at) return;
  T.phase = 1 - T.phase; T.at = t + TIDE.half; g.linkDirty = true; g.softCut = !!g.map.bank;
  emit(g, 'tideTurn', { phase: T.phase ? 'ebb' : 'flood' });
  for (const sq of g.squads) { sq.bestD = 1 << 28; sq.bestT = t; } // roads cost something else now: measure progress afresh
  // standing orders: read at the turn itself, no link needed
  for (const sq of g.squads.slice()) {
    if (!sq.tideOrder || sq.dead) continue;
    const o = sq.tideOrder; sq.tideOrder = null;
    const lead = o.type === 'land' || o.type === 'pickup' ? 'transport' : 'squad';
    emit(g, 'tideOrder', { squad: sq.id, order: o.type }, sq.linked ? sq.p : -1);
    apply(g, sq.p, { ...o, [lead]: sq.id }, true);
  }
}

export function step(g, commands) {
  g.events = [];
  if (g.result) return g;
  const t = ++g.tick, P = g._prof;
  if (commands) for (const c of group(g, commands)) if (c && (c.p === 0 || c.p === 1)) {
    const shut = door(g, c.p, c);
    if (shut) emit(g, 'rejected', { command: c.type, cmd: c.type, reason: shut, squad: c.squad === undefined || c.squad === null ? -1 : c.squad }, c.p);
    else apply(g, c.p, intend(g, c.p, clean(c)));
  }
  updateFlights(g, deliver);
  if (P) P.start('rules');
  updateTide(g);
  updateZones(g);
  if (t % 5 === 0) updateLines(g);
  if (g.linkDirty) relink(g);
  updateLink(g);
  if (P) { P.stop('rules'); P.start('sight'); }
  if (t % SIGHT.every === 0) updateFog(g);
  if (t % HEAT.every === 0) updateHeat(g);
  if (P) P.stop('sight');
  updateActors(g);
  updateSquads(g);
  updateSlings(g);
  move(g);
  shoot(g);
  if (P) P.start('rules');
  resolve(g);
  updateFlag(g);
  updateBuild(g);
  if (t % 20 === 0) updateEconomy(g);
  updateScouts(g);
  for (const pl of g.players) {
    pl.focus = Math.max(0, Math.min(FOCUS.max, pl.focus + (pl.slow ? -FOCUS.slow : FOCUS.regen)));
    if (!pl.focus) pl.slow = false;
  }
  for (const s of g.squads) if (!s.dead) g.players[s.p].stats.liveTicks++;
  updateMission(g);
  updateEnd(g);
  if (P) P.stop('rules');
  return g;
}

export function hash(g) {
  const { map, options, events, ...rest } = g;
  return hashState(rest);
}
const clean = (c) => { if (!c || c.by === undefined) return c; const { by, ...rest } = c; return rest; }; // 'by' is the sim's own mark
export function canDo(g, p, c) { // ok answers to a squad order also carry eta: ticks until the light gets there
  const shut = c && g.players[p] && door(g, p, c); if (shut) return { ok: false, reason: shut };
  if (c && g.players[p]) c = intend(g, p, clean(c));
  const r = can(g, p, c);
  if (!r.ok || !c || c.squad === 'all') return r;
  const sq = addressee(g, p, c); if (!sq) return r;
  if (sq.linked && asleep(g, sq)) return { ...r, eta: etaFor(g, p, sq, c), waits: true }; // carried out on waking
  if (sq.linked && !g.opt.light) return r;
  return sq.linked ? { ...r, eta: etaFor(g, p, sq, c) } : { ...r, eta: etaFor(g, p, sq, c), boat: true };
}
export { view, getMap, MAPS, SKIRMISH_MAPS, structOf };
