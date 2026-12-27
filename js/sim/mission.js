// Missions: starting forces, winning conditions and deterministic triggers, run inside the step.
// A mission may change only map, start and victory; units, wells, tide and link stay those of a skirmish.
// {id, map, players, options, start, goals:[{id, key, if}], win: cond, lose: cond, triggers:[{id, if, do, delay, repeat}]}
// win/lose/if/do may also be functions of the small api below; they must be pure and use integers only.
import { UNITS, ECON, D, S } from './data.js';
import { spawnSquad, newStruct, structOf, squadOf, emit, unitHp, d2, foe, idiv, squadPower } from './core.js';
import { snap, NAV } from './nav.js';
import { apply } from './commands.js';
import { gameOver, earn } from './economy.js';

const wellNo = (g, i) => g.structs.find((s) => s.kind === 'well' && s.no === i);
const gateNo = (g, i) => g.structs.find((s) => (i === 'centre' ? s.kind === 'centre' : s.kind === 'gate' && s.no === i));
const byTag = (g, tag) => { const id = g.mission.tags[tag]; return id ? squadOf(g, id) : null; };
const list = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

export function setupMission(g, m) {
  g.mission = { id: m.id, flags: {}, tags: {}, fired: {}, due: {}, goals: list(m.goals).map((q) => ({ id: q.id, key: q.key || q.id, done: false })), saved: [0, 0] };
  const st = m.start || {};
  if (st.tide) { g.tide.phase = st.tide.phase === 'ebb' ? 1 : 0; if (st.tide.ticksLeft) g.tide.at = st.tide.ticksLeft; if (st.tide.live !== undefined) g.tide.live = st.tide.live; }
  for (const [p, q] of list(st.players).entries()) {
    const pl = g.players[p]; if (!q) continue;
    if (q.money !== undefined) { const v = typeof q.money === 'number' ? { army: idiv(q.money, 2), expand: idiv(q.money * 35, 100), tech: idiv(q.money * 15, 100) } : q.money; for (const l in v) pl.lanes[l] = v[l] * 100; }
    if (q.capPlus) pl.capPlus = q.capPlus;
    if (q.priority) pl.priority = q.priority;
    if (q.charges !== undefined) pl.fac[0].left = q.charges;
  }
  for (const w of list(st.wells)) { const s = wellNo(g, w.i); s.p = w.p; s.miners = w.p < 0 ? 0 : w.miners === undefined ? ECON.miners : w.miners; s.mhp = s.miners ? ECON.minerHp : 0; s.fresh = true; if (w.p >= 0 && !s.miners) s.away = true; }
  for (const w of list(st.gates)) gateNo(g, w.i).p = w.p;
  for (const r of list(st.relays)) newStruct(g, 'relay', r.p, r.x, r.y);
  for (const t of list(st.tech)) { const at = g.map.techSites[t.p][t.fork]; const s = newStruct(g, 'tech', t.p, at.x, at.y, { tech: t.choice, fork: t.fork }); g.players[t.p].tech[t.fork] = { id: t.choice, done: true, st: s.id }; }
  for (const q of list(st.squads)) spawn(g, q);
}
function spawn(g, q) {
  const sq = spawnSquad(g, q.p, q.unit, q.level || 1, q.x, q.y);
  if (q.n) { while (sq.units.length > q.n) { const u = sq.units.pop(); g._un.delete(u.id); } sq.known.n = sq.units.length; }
  if (q.hpPct) for (const u of sq.units) u.hp = idiv(unitHp(sq.unit, sq.level) * q.hpPct, 100);
  if (q.stance) sq.stance = q.stance;
  if (q.linked === false) { sq.linked = false; sq.lostAt = g.tick; sq.reportAt = g.tick + S(15); }
  if (q.tag) g.mission.tags[q.tag] = sq.id;
  if (q.aboard) { const tr = byTag(g, q.aboard); if (tr) { tr.cargo = sq.id; sq.inTr = tr.id; } }
  if (q.order) apply(g, q.p, { ...q.order, squad: sq.id }, true);
  return sq;
}
// ---- the api that function-style conditions get; read only
const api = (g) => ({
  tick: g.tick, flags: g.mission.flags, tide: g.tide.phase ? 'ebb' : 'flood', rescued: g.rescued,
  money: (p) => { const l = g.players[p].lanes; return idiv(l.army + l.expand + l.tech, 100); },
  squads: (p) => g.squads.filter((s) => s.p === p && !s.dead).length,
  power: (p) => g.squads.reduce((a, s) => a + (s.p === p && !s.dead ? idiv(squadPower(s.unit, s.level) * s.units.length, s.max) : 0), 0),
  alive: (tag) => { const s = byTag(g, tag); return !!s && !s.dead; },
  near: (tag, x, y, r) => { const s = byTag(g, tag); return !!s && !s.dead && d2(s.x, s.y, x, y) <= r * r; },
  owner: (i) => wellNo(g, i).p, gate: (i) => gateNo(g, i).p, coreHp: (p) => structOf(g, g.players[p].core).hp,
  stat: (p, k) => g.players[p].stats[k], events: g.events,
});
function test(g, c) {
  if (!c) return false;
  if (typeof c === 'function') return !!c(api(g));
  if (c.any) { if (!c.any.some((q) => test(g, q))) return false; }
  if (c.all) { if (!c.all.every((q) => test(g, q))) return false; }
  if (c.not) { if (test(g, c.not)) return false; }
  if (c.at !== undefined && g.tick < c.at) return false;
  if (c.flag !== undefined && !g.mission.flags[c.flag]) return false;
  if (c.fired !== undefined && !g.mission.fired[c.fired]) return false;
  if (c.tide !== undefined && c.tide !== (g.tide.phase ? 'ebb' : 'flood')) return false;
  if (c.money !== undefined && api(g).money(c.money[0]) < c.money[1]) return false;
  if (c.rescued !== undefined && g.rescued[c.rescued[0]] < c.rescued[1]) return false;
  if (c.wiped !== undefined && g.squads.some((s) => s.p === c.wiped && !s.dead)) return false;
  if (c.dead !== undefined && api(g).alive(c.dead)) return false;
  if (c.well !== undefined && wellNo(g, c.well[0]).p !== c.well[1]) return false;
  if (c.gate !== undefined && gateNo(g, c.gate[0]).p !== c.gate[1]) return false;
  if (c.fewer !== undefined && api(g).squads(c.fewer[0]) >= c.fewer[1]) return false;
  if (c.area !== undefined) { const a = c.area, r2 = a.r * a.r; if (!g.squads.some((s) => !s.dead && !s.inTr && (a.p === undefined || s.p === a.p) && (!a.tag || g.mission.tags[a.tag] === s.id) && d2(s.x, s.y, a.x, a.y) <= r2)) return false; }
  if (c.event !== undefined) { const w = c.event; if (!g.events.some((e) => { for (const k in w) if (e[k] !== w[k]) return false; return true; })) return false; }
  return true;
}
function act(g, a) {
  if (typeof a === 'function') { for (const b of list(a(api(g)))) act(g, b); return; }
  const M = g.mission;
  if (a.say) emit(g, 'missionEvent', { key: a.say, who: a.who, ms: a.ms, vars: a.vars, x: a.x, y: a.y, look: !!a.look });
  if (a.flag) M.flags[a.flag] = a.value === undefined ? 1 : a.value;
  if (a.spawn) for (const q of list(a.spawn)) spawn(g, q);
  if (a.order) for (const o of list(a.order)) { const id = o.tag ? M.tags[o.tag] : o.squad, s = id && squadOf(g, id); if (s && !s.dead) apply(g, s.p, { ...o, squad: s.id, transport: o.transportTag ? M.tags[o.transportTag] : s.id }, true); }
  if (a.command) for (const c of list(a.command)) apply(g, c.p, c, true);
  if (a.money) earn(g, a.money[0], a.money[1] * 100);
  if (a.tide !== undefined) g.tide.at = g.tick + a.tide;
  if (a.well) { const s = wellNo(g, a.well[0]); s.p = a.well[1]; s.done = true; s.miners = s.p < 0 ? 0 : ECON.miners; s.mhp = s.miners ? ECON.minerHp : 0; s.fresh = true; g.linkDirty = true; }
  if (a.gate) gateNo(g, a.gate[0]).p = a.gate[1];
  if (a.goal) { const q = M.goals.find((z) => z.id === a.goal); if (q && !q.done) { q.done = true; emit(g, 'goalDone', { id: q.id, key: q.key }); } }
  if (a.win !== undefined) gameOver(g, a.win, a.reason || 'mission');
}
export function updateMission(g) {
  const m = g._mission, M = g.mission;
  if (!m || g.result) return;
  list(m.triggers).forEach((q, i) => {
    const id = q.id || 't' + i;
    if (M.due[id]) { if (g.tick >= M.due[id]) { M.due[id] = 0; for (const a of list(q.do)) act(g, a); } return; }
    if ((M.fired[id] && !q.repeat) || (q.repeat && M.fired[id] && g.tick < M.fired[id] + q.repeat)) return;
    if (!test(g, q.if || { at: 0 })) return;
    M.fired[id] = g.tick;
    if (q.delay) { M.due[id] = g.tick + q.delay; return; }
    for (const a of list(q.do)) act(g, a);
  });
  if (g.tick % 5) return;
  for (const q of list(m.goals)) if (q.if && test(g, q.if)) act(g, { goal: q.id });
  if (test(g, m.lose)) gameOver(g, m.enemy === undefined ? 1 : m.enemy, 'mission');
  else if (test(g, m.win)) gameOver(g, m.hero === undefined ? 0 : m.hero, 'mission');
}
export { UNITS, D, NAV, snap, foe };
