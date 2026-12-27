/* Missions: starting forces, winning conditions and deterministic triggers, run inside the step (at its end).
   A mission may change only map, start and victory; units, wells, tide, link and light stay those of a skirmish.
   Units: positions 256 = 1 cell, times in ticks (20 = 1 s). p = player index 0 | 1. "tag" = your own name for a squad.

   MISSION  { id, map: id | map object, players:[{faction, controller, team, passive}], options, start, goals, triggers, win: COND, lose: COND, hero: 0, enemy: 1 }
   options  { units, link, light, fear, strike, tech, endgame, units5 (false = no buying) }   defaults: all on. They override the player's own settings.
   goals    [{ id, key, if: COND }]   shown in view.mission.goals; done when `if` holds or by the action {goal:id}

   START    Replaces the standard set-up; start.standard = true keeps it. All optional:
     tide:{phase:'flood'|'ebb', ticksLeft, live}      live: does the tide slow and speed people (default: is somebody Ebb)
     players:[{money: n | {army,expand,tech}, capPlus, priority, charges}, ...]
     squads:[SQUAD], wells:[{i,p,miners}], gates:[{i|'centre',p}], relays:[{p,x,y,building}], tech:[{p,fork,choice}]
     flags:{name:value}, flag: tag | 'core' (where the player's flag flies at the start), props:[PROP], exits:[EXIT], timers:[TIMER]
     control: 'wane' | 'ebb' | 'chord'                who obeys player 0 at the start, see "Several peoples"
     carry:[{from:'m1', p, tags:[..], keep, mute, stance, fallback:[SQUAD]}]   squads as they stood when mission `from` was won: createGame({mission, carry:{m1: result.carry}}).
                                                      Every win puts result.carry = [{tag,unit,level,n,x,y,stance,keep}] (player `hero`) in the view. No carry given = fallback.
   SQUAD    { p, unit, level, x, y, tag, n (members), hpPct, stance, order: COMMAND without squad, aboard: transport's tag, linked:false,
              keep:true  = the long-pressed order: holds its place for ever, never routs, never walks home, until another order reaches it or {release}
                         (wedged in: shots from more than 2.5 cells beyond its own reach lose 90 %). stance:'hold' alone = steps at most 2.5 cells aside, but can rout
              mute:true  = out of reach for good: no link, no reports, no boat (the only squads an order cannot reach); view shows its last known state and frozen:true. The badge stays even when it dies.
              sleep: ticks | true, ai: AI (an ally or a scripted foe: obeys nobody but triggers and AI, always in link, needs no slot; view: ally:true) }
              `unit` may be of any people, whatever the player's faction.
   AI       { mode:'path', path:[{x,y}..], loop, then: AI, move:'attack'|'move' } | { mode:'guard', x, y, r (cells, 9) } | { mode:'hunt' } (nearest enemy squad, else building)
            | { mode:'follow', tag, near (cells, 4), then: AI } | { mode:'hold' }.  cast:true = also uses its ability.  An {order} from a trigger is done first, then the AI goes on.
   PROP     { id, kind, x, y, r }       a thing that can be towed: command {type:'tow', squad, prop:id}; squads asleep are towed with {type:'tow', squad, target:squadId}; {type:'untow', squad}
   EXIT     { id, x, y, r, p, tags }    squads of p that reach it leave the field alive (cond `left`, `out`)
   TIMER    { id, ticks, key }          view.mission.timers [{id,key,ticksLeft}]

   TRIGGER  { id, if: COND, do: ACTION | [ACTION..], delay, repeat: ticks, times: n, until: COND }
     Fires once; with `repeat` again every so many ticks while `if` holds, at most `times`, never once `until` holds. `delay` waits between `if` and `do`. No `if` = at once.
     Order inside a step: triggers top to bottom, then goals, lose, win (every 5 ticks).

   COND     several keys in one object = all of them
     any:[..], all:[..], not: C, at: tick, flag: name (+ is: value), fired: triggerId, since:[triggerId, ticks]
     timer: id (has run out), tide:'flood'|'ebb', money:[p,n], rescued:[p,n], core:[p,pct] (core at or below), side:'chord' (who is controlled)
     dead: tag, wiped: p, fewer:[p,n], linked: tag, lost: tag, keeps: tag, asleep: tag, hp:[tag,pct] (at or below; dead counts), idle: tag, towing: tag, flagOn: tag|'core'
     well:[i,p], gate:[i|'centre',p], relay:{p,x,y,r}, area:{x,y,r,p,tag} (somebody of p, or that squad, is within r), prop:{id,x,y,r}
     left:[p,n] (at least n squads went out through exits), out: tag
     event:{type, ..}  an event of this step whose fields all match; tag:'x' instead of squad: matches that squad. See INTERFACES for event names; mission ones:
       keeping, released, woke, turned, towing, towEnd, leftField, control, answered {id}, terrain, wave
     or a pure integer function (api) => bool; api: tick, flags, tide, rescued, money(p), squads(p), power(p), alive(tag), near(tag,x,y,r), owner(well), gate(i), coreHp(p), stat(p,k), events

   ACTION   several keys in one object = all of them
     say: key (+ who, kind:'radio'|'player'|'caption', ms, vars, x, y, look)      event missionEvent; kind 'player' = a line you speak yourself
     ask:{id, key, options:[{id,key}..]}   the player answers with command {type:'answer', id}: sets flags[option]=1 and flags[ask.id]=option. The command also works without an ask.
     flag: name (+ value, default 1), goal: id, win: p (+ reason), timer: TIMER, timerOff: id, tide: ticks until the turn
     spawn: SQUAD | [..], order:{tag, type, ...} | [..] (any squad command; at once, no light), command:{p, type, ...} | [..] (any command)
     ai:{tag, ...AI} | {tag, mode:null} (null: obeys the player again), keep: tag, release: tag, mute: tag, unmute: tag
     sleep:{p | tag, except:[tags], ticks} (no ticks = until woken), wake:{p | tag, except}
     remove: tag (no death, no alarm), give:[tag,p] (changes sides, keeps its tag), hurt:{tag | p, pct} (never kills), heal:{tag | p, pct}, kill: tag
     flagTo: tag | 'core' (at once), control: faction (+ p, default 0)
     money:[p,n], well:[i,p], gate:[i,p], relay:{p,x,y,building}, ruin:{x,y,r,p} (destroys buildings there)
     prop: PROP, propOff: id, exit: EXIT, exitOff: id, reveal:{p,x,y,r,ticks}
     wave:{x0,y0,x1,y1, dx,dy, ticks, p, pct}   everybody (of p) inside the box is swept by dx,dy over that time and loses pct % of full health
     terrain:{rect:[x0,y0,x1,y1] | rects, to:0..3}   in CELLS; the map changes for good. view.mission.rev counts up, game.map is a new object: redraw the ground
     or a function (api) => ACTION | [ACTION..]

   SEVERAL PEOPLES under one player (mission 9): spawn squads of all three for p 0, start.control:'chord', later do:{control:'ebb'}. The player's faction, its two abilities and its tech switch;
     the others' squads obey only triggers and their own AI (SQUAD.aiOff, default hold) until it is their turn again.

   EXAMPLE
   { id:'demo', map:'crest', players:[{faction:'wane'},{faction:'chord', passive:true}], options:{endgame:false, tech:false},
     start:{ squads:[ {p:0,unit:'hulk',x:5120,y:6912,tag:'six'}, {p:0,unit:'slinger',x:5120,y:8000,tag:'ting',ai:{mode:'follow',tag:'six'}} ] },
     triggers:[
       {id:'hello', if:{at:20}, do:{say:'story.demo.hello', who:'xiaoman'}},
       {id:'wave', if:{fired:'hello'}, repeat:600, times:3, do:{spawn:{p:1,unit:'glider',x:20000,y:6912,ai:{mode:'hunt',cast:true}}}},
       {id:'hold', if:{event:{type:'keeping',tag:'six'}}, do:[{mute:'six'},{flag:'six',value:'grey'},{timer:{id:'relief',ticks:1200,key:'story.demo.relief'}}]},
       {id:'home', if:{timer:'relief'}, do:{win:0,reason:'held'}} ],
     lose:{all:[{dead:'six'},{not:{fired:'hold'}}]} }
*/
import { UNITS, ECON, D, S } from './data.js';
import { spawnSquad, newStruct, structOf, squadOf, emit, unitHp, d2, foe, idiv, squadPower, asleep, isFlood } from './core.js';
import { snap, NAV } from './nav.js';
import { apply } from './commands.js';
import { gameOver, earn } from './economy.js';
import { putFlag } from './light.js';
import { wipe } from './squads.js';
import { keep, takeOff, changeSides, control, reshape, placeRelay, ruin, propOf, tagOf } from './actors.js';

const FOREVER = 1 << 30;
const wellNo = (g, i) => g.structs.find((s) => s.kind === 'well' && s.no === i);
const gateNo = (g, i) => g.structs.find((s) => (i === 'centre' ? s.kind === 'centre' : s.kind === 'gate' && s.no === i));
const byTag = (g, tag) => { const id = g.mission.tags[tag]; return id ? squadOf(g, id) : null; };
const list = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const copy = (v) => JSON.parse(JSON.stringify(v));

export function setupMission(g, m, carry) {
  const st = m.start || {};
  g.mission = {
    id: m.id, flags: { ...(st.flags || {}) }, tags: {}, fired: {}, due: {}, count: {}, goals: list(m.goals).map((q) => ({ id: q.id, key: q.key || q.id, done: false })),
    props: [], exits: copy(list(st.exits)), timers: [], waves: [], eyes: [], left: [0, 0], out: {}, ask: null, rev: 0,
  };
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
  for (const r of list(st.relays)) placeRelay(g, r);
  for (const t of list(st.tech)) { const at = g.map.techSites[t.p][t.fork]; const s = newStruct(g, 'tech', t.p, at.x, at.y, { tech: t.choice, fork: t.fork }); g.players[t.p].tech[t.fork] = { id: t.choice, done: true, st: s.id }; }
  for (const q of list(st.props)) addProp(g, q);
  for (const q of list(st.timers)) addTimer(g, q);
  for (const c of list(st.carry)) {
    const old = carry && carry[c.from] ? carry[c.from].filter((q) => !c.tags || c.tags.includes(q.tag)) : null, extra = {};
    for (const k of ['keep', 'mute', 'stance', 'ai']) if (c[k] !== undefined) extra[k] = c[k];
    for (const q of old && old.length ? old : list(c.fallback)) spawn(g, { ...q, ...extra, p: c.p === undefined ? 0 : c.p });
  }
  for (const q of list(st.squads)) spawn(g, q);
  if (st.control) control(g, 0, st.control);
  if (st.flag && st.flag !== 'core') act(g, { flagTo: st.flag });
}
function addProp(g, q) { g.mission.props.push({ id: q.id, kind: q.kind || 'hulk', x: q.x, y: q.y, r: q.r || D(1), by: 0 }); }
function addTimer(g, q) { const T = g.mission.timers, i = T.findIndex((z) => z.id === q.id); if (i >= 0) T.splice(i, 1); T.push({ id: q.id, key: q.key || '', at: g.tick + q.ticks }); }
function spawn(g, q) {
  const sq = spawnSquad(g, q.p, q.unit, q.level || 1, q.x, q.y);
  if (q.n) { while (sq.units.length > q.n) { const u = sq.units.pop(); g._un.delete(u.id); } sq.known.n = sq.units.length; }
  if (q.hpPct) for (const u of sq.units) u.hp = idiv(unitHp(sq.unit, sq.level) * q.hpPct, 100);
  if (q.stance) sq.stance = q.stance;
  if (q.linked === false) { sq.linked = false; sq.lostAt = g.tick; sq.reportAt = g.tick + S(15); }
  if (q.tag) g.mission.tags[q.tag] = sq.id;
  if (q.aboard) { const tr = byTag(g, q.aboard); if (tr) { tr.cargo = sq.id; sq.inTr = tr.id; } }
  if (q.ai) { sq.ai = copy(q.ai); sq.ally = true; }
  if (q.aiOff) sq.aiOff = copy(q.aiOff);
  if (q.order) apply(g, q.p, { ...q.order, squad: sq.id }, true);
  if (q.keep) keep(g, sq);
  if (q.mute) hush(g, sq);
  if (q.sleep) sq.sleep = q.sleep === true ? FOREVER : g.tick + q.sleep;
  const pl = g.players[q.p]; if (pl.sides && !sq.ally) sq.ai = UNITS[sq.unit].faction === pl.faction ? null : sq.aiOff || { mode: 'hold' };
  return sq;
}
function hush(g, sq) {
  if (g.players[sq.p].flag.sq === sq.id) putFlag(g, sq.p, 0);
  sq.mute = true; sq.lostAt = g.tick; sq.linked = false; sq.reportAt = FOREVER;
  const k = sq.known; k.x = sq.x; k.y = sq.y; k.n = sq.units.length; k.hp = sq.units.reduce((a, u) => a + u.hp, 0); k.tick = g.tick; k.state = 'idle'; k.unc = 0;
  g.flights = g.flights.filter((f) => f.sq !== sq.id);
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
const hpPct = (s) => idiv(s.units.reduce((a, u) => a + u.hp, 0) * 100, unitHp(s.unit, s.level) * s.max);
// one-squad questions: true only if that squad is alive and says yes
const ASK = {
  linked: (g, s) => s.linked, lost: (g, s) => !s.linked, keeps: (g, s) => s.keep > 0, asleep: (g, s) => asleep(g, s), towing: (g, s) => !!s.tow, idle: (g, s) => !s.order && !s.eng,
};
function test(g, c) {
  if (!c) return false;
  if (typeof c === 'function') return !!c(api(g));
  const M = g.mission;
  if (c.any) { if (!c.any.some((q) => test(g, q))) return false; }
  if (c.all) { if (!c.all.every((q) => test(g, q))) return false; }
  if (c.not) { if (test(g, c.not)) return false; }
  if (c.at !== undefined && g.tick < c.at) return false;
  if (c.flag !== undefined && (c.is === undefined ? !M.flags[c.flag] : M.flags[c.flag] !== c.is)) return false;
  if (c.fired !== undefined && !M.fired[c.fired]) return false;
  if (c.since !== undefined && (!M.fired[c.since[0]] || g.tick < M.fired[c.since[0]] + c.since[1])) return false;
  if (c.timer !== undefined && !M.timers.some((q) => q.id === c.timer && q.at <= g.tick)) return false;
  if (c.tide !== undefined && c.tide !== (g.tide.phase ? 'ebb' : 'flood')) return false;
  if (c.money !== undefined && api(g).money(c.money[0]) < c.money[1]) return false;
  if (c.rescued !== undefined && g.rescued[c.rescued[0]] < c.rescued[1]) return false;
  if (c.wiped !== undefined && g.squads.some((s) => s.p === c.wiped && !s.dead)) return false;
  if (c.dead !== undefined && api(g).alive(c.dead)) return false;
  if (c.core !== undefined) { const s = structOf(g, g.players[c.core[0]].core); if (s.hp * 100 > s.hpMax * c.core[1]) return false; }
  if (c.side !== undefined && g.players[0].faction !== c.side) return false;
  for (const k in ASK) if (c[k] !== undefined) { const s = byTag(g, c[k]); if (!s || s.dead || !ASK[k](g, s)) return false; }
  if (c.hp !== undefined) { const s = byTag(g, c.hp[0]); if (s && !s.dead && hpPct(s) > c.hp[1]) return false; }
  if (c.flagOn !== undefined) { const f = g.players[0].flag.sq; if (c.flagOn === 'core' ? f !== 0 : !f || M.tags[c.flagOn] !== f) return false; }
  if (c.well !== undefined && wellNo(g, c.well[0]).p !== c.well[1]) return false;
  if (c.gate !== undefined && gateNo(g, c.gate[0]).p !== c.gate[1]) return false;
  if (c.relay !== undefined) { const a = c.relay; if (!g.structs.some((s) => s.kind === 'relay' && s.done && !s.temp && s.p === a.p && d2(s.x, s.y, a.x, a.y) <= a.r * a.r)) return false; }
  if (c.fewer !== undefined && api(g).squads(c.fewer[0]) >= c.fewer[1]) return false;
  if (c.left !== undefined && M.left[c.left[0]] < c.left[1]) return false;
  if (c.out !== undefined && !M.out[c.out]) return false;
  if (c.prop !== undefined) { const q = propOf(g, c.prop.id); if (!q || (c.prop.r && d2(q.x, q.y, c.prop.x, c.prop.y) > c.prop.r * c.prop.r)) return false; }
  if (c.area !== undefined) { const a = c.area, r2 = a.r * a.r; if (!g.squads.some((s) => !s.dead && !s.inTr && (a.p === undefined || s.p === a.p) && (!a.tag || M.tags[a.tag] === s.id) && d2(s.x, s.y, a.x, a.y) <= r2)) return false; }
  if (c.event !== undefined) { const { tag, ...w } = c.event; if (tag !== undefined && !M.tags[tag]) return false; if (!g.events.some((e) => { if (tag !== undefined && e.squad !== M.tags[tag] && e.now !== M.tags[tag]) return false; for (const k in w) if (e[k] !== w[k]) return false; return true; })) return false; }
  return true;
}
const some = (g, a) => (a.tag !== undefined ? [byTag(g, a.tag)].filter(Boolean) : g.squads.filter((s) => s.p === a.p)).filter((s) => !s.dead && !list(a.except).includes(tagOf(g, s)));
function act(g, a) {
  if (typeof a === 'function') { for (const b of list(a(api(g)))) act(g, b); return; }
  if (!a) return;
  const M = g.mission, one = (tag, f) => { const s = tag !== undefined && byTag(g, tag); if (s && !s.dead) f(s); };
  if (a.say) emit(g, 'missionEvent', { key: a.say, who: a.who, kind: a.kind, ms: a.ms, vars: a.vars, x: a.x, y: a.y, look: !!a.look });
  if (a.ask) { M.ask = copy(a.ask); emit(g, 'ask', copy(a.ask), 0); }
  if (a.flag) M.flags[a.flag] = a.value === undefined ? 1 : a.value;
  if (a.timer) addTimer(g, a.timer);
  if (a.timerOff) M.timers = M.timers.filter((q) => q.id !== a.timerOff);
  if (a.spawn) for (const q of list(a.spawn)) spawn(g, q);
  one(a.unmute, (s) => { s.mute = false; s.reportAt = g.tick; });
  if (a.wake) for (const s of some(g, a.wake)) if (s.sleep > g.tick) s.sleep = g.tick;
  if (a.ai) one(a.ai.tag, (s) => { const { tag, ...q } = a.ai; s.ai = q.mode ? copy(q) : null; s.ally = !!q.mode; });
  if (a.order) for (const o of list(a.order)) { const id = o.tag ? M.tags[o.tag] : o.squad, s = id && squadOf(g, id); if (s && !s.dead) apply(g, s.p, { ...o, squad: s.id, transport: o.transportTag ? M.tags[o.transportTag] : s.id, ...(o.targetTag ? { target: M.tags[o.targetTag] } : {}) }, true); }
  if (a.command) for (const c of list(a.command)) apply(g, c.p, c, true);
  one(a.keep, (s) => keep(g, s)); one(a.release, (s) => keep(g, s, false)); one(a.mute, (s) => hush(g, s));
  if (a.sleep) for (const s of some(g, a.sleep)) s.sleep = a.sleep.ticks ? g.tick + a.sleep.ticks : FOREVER;
  one(a.remove, (s) => takeOff(g, s));
  if (a.give) one(a.give[0], (s) => changeSides(g, s, a.give[1]));
  if (a.hurt) for (const s of some(g, a.hurt)) for (const u of s.units) u.hp = Math.max(1, u.hp - idiv(unitHp(s.unit, s.level) * a.hurt.pct, 100));
  if (a.heal) for (const s of some(g, a.heal)) for (const u of s.units) u.hp = Math.min(unitHp(s.unit, s.level), u.hp + idiv(unitHp(s.unit, s.level) * a.heal.pct, 100));
  one(a.kill, (s) => { for (const u of s.units) g._un.delete(u.id); s.units.length = 0; wipe(g, s); });
  if (a.flagTo === 'core') putFlag(g, 0, 0); else one(a.flagTo, (s) => { putFlag(g, s.p, s.id); s.linked = true; s.outT = 0; emit(g, 'flagSet', { squad: s.id, x: s.x, y: s.y }, s.p); });
  if (a.control) control(g, a.p || 0, a.control);
  if (a.money) earn(g, a.money[0], a.money[1] * 100);
  if (a.tide !== undefined) g.tide.at = g.tick + Math.max(1, a.tide);
  if (a.well) { const s = wellNo(g, a.well[0]); s.p = a.well[1]; s.done = true; s.miners = s.p < 0 ? 0 : ECON.miners; s.mhp = s.miners ? ECON.minerHp : 0; s.fresh = true; g.linkDirty = true; }
  if (a.gate) gateNo(g, a.gate[0]).p = a.gate[1];
  if (a.relay) for (const r of list(a.relay)) placeRelay(g, r);
  if (a.ruin) for (const r of list(a.ruin)) ruin(g, r);
  if (a.prop) for (const q of list(a.prop)) addProp(g, q);
  if (a.propOff) { for (const s of g.squads) if (s.tow && s.tow.prop === a.propOff) s.tow = null; M.props = M.props.filter((q) => q.id !== a.propOff); }
  if (a.exit) for (const q of list(a.exit)) M.exits.push(copy(q));
  if (a.exitOff) M.exits = M.exits.filter((q) => q.id !== a.exitOff);
  if (a.reveal) { M.eyes = M.eyes.filter((e) => e.until > g.tick); M.eyes.push({ p: a.reveal.p || 0, x: a.reveal.x, y: a.reveal.y, r: a.reveal.r, until: g.tick + (a.reveal.ticks || FOREVER - g.tick) }); }
  if (a.wave) { const w = a.wave; M.waves.push({ x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1, dx: w.dx || 0, dy: w.dy || 0, ticks: w.ticks || 20, pct: w.pct || 0, t0: g.tick, ...(w.p === undefined ? {} : { p: w.p }) }); emit(g, 'wave', { x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1, dx: w.dx || 0, dy: w.dy || 0, ticks: w.ticks || 20 }); }
  if (a.terrain) reshape(g, a.terrain);
  if (a.goal) { const q = M.goals.find((z) => z.id === a.goal); if (q && !q.done) { q.done = true; emit(g, 'goalDone', { id: q.id, key: q.key }); } }
  if (a.win !== undefined) end(g, a.win, a.reason || 'mission');
}
function end(g, p, reason) {
  const M = g.mission, hero = g._mission.hero || 0;
  if (!g.result && p === hero) M.carry = g.squads.filter((s) => s.p === hero && !s.dead).map((s) => { const q = { unit: s.unit, level: s.level, n: s.units.length, x: s.x, y: s.y, stance: s.stance, keep: s.keep > 0 }, tag = tagOf(g, s); return tag ? { tag, ...q } : q; });
  gameOver(g, p, reason);
}
export function missionView(g, p) {
  const M = g.mission, pl = g.players[p], tags = {};
  for (const k in M.tags) { const s = squadOf(g, M.tags[k]); if (s && (s.p === p || pl.mem[s.id])) tags[k] = s.id; }
  return {
    id: M.id, goals: M.goals.map((q) => ({ ...q })), flags: { ...M.flags }, tags, rev: M.rev, side: pl.faction, left: M.left.slice(), ask: M.ask ? copy(M.ask) : null,
    timers: M.timers.map((q) => ({ id: q.id, key: q.key, at: q.at, ticksLeft: Math.max(0, q.at - g.tick) })), props: M.props.map((q) => ({ ...q })), exits: M.exits.filter((q) => q.p === p).map((q) => ({ id: q.id, x: q.x, y: q.y, r: q.r })),
  };
}
export function updateMission(g) {
  const m = g._mission, M = g.mission;
  if (!m || g.result) return;
  list(m.triggers).forEach((q, i) => {
    if (g.result) return;
    const id = q.id || 't' + i;
    if (M.due[id]) { if (g.tick >= M.due[id]) { M.due[id] = 0; for (const a of list(q.do)) act(g, a); } return; }
    if (M.fired[id] && (!q.repeat || g.tick < M.fired[id] + q.repeat || (q.times && M.count[id] >= q.times))) return;
    if (q.until && test(g, q.until)) return;
    if (!test(g, q.if || { at: 0 })) return;
    M.fired[id] = g.tick; M.count[id] = (M.count[id] || 0) + 1;
    if (q.delay) { M.due[id] = g.tick + q.delay; return; }
    for (const a of list(q.do)) act(g, a);
  });
  if (g.tick % 5) return;
  for (const q of list(m.goals)) if (q.if && test(g, q.if)) act(g, { goal: q.id });
  if (test(g, m.lose)) end(g, m.enemy === undefined ? 1 : m.enemy, 'mission');
  else if (test(g, m.win)) end(g, m.hero === undefined ? 0 : m.hero, 'mission');
}
export { UNITS, D, NAV, snap, foe, isFlood };
