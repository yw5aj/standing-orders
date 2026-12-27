// One match: owns the game object, the fixed 20 Hz clock, the command queue, focus and undo. Frame rate never reaches the sim.
import { t, has } from './i18n.js';
export const TICK_MS = 50, SLOW = 0.3;
const WAIT = new Set(['courierBusy', 'silent', 'regroup', 'inFlight', 'asleep', 'lost', 'burning']), MOVES = new Set(['move', 'retreat', 'land', 'load', 'pickup', 'tow']);
const TRIANGLE = { fast: 'ranged', ranged: 'heavy', heavy: 'fast' };

export class Session {
  constructor({ mods, cfg, settings }) {
    this.m = mods; this.cfg = cfg; this.data = mods.data || {}; this.me = 0;
    const players = cfg.mission && cfg.mission.players ? cfg.mission.players.map(p => ({ ...p })) : [{ faction: cfg.me, controller: 'human', team: 0 }, { faction: cfg.foe, controller: 'bot', team: 1 }];
    const h = players.findIndex(p => p.controller !== 'bot'); this.me = h < 0 ? 0 : h;
    this.players = players;
    const options = this.options = { units: settings.units, light: settings.light, link: settings.link, fear: settings.fear };
    const map = cfg.mission && cfg.mission.map !== undefined ? cfg.mission.map : cfg.map;
    this.game = mods.sim.createGame({ seed: cfg.seed, map, players, options, mission: cfg.mission || null, carry: cfg.carry || {} });
    this.bots = [];
    players.forEach((p, i) => { if (i !== this.me && !p.passive) this.bots[i] = mods.bot.createBot({ faction: p.faction, level: p.level || cfg.level || 1, style: p.style, seed: cfg.seed + i * 7919, apm: p.apm }); });
    this.queue = []; this.log = []; this.acc = 0; this.paused = false; this.slow = false; this.focus = 1; this.undo = null; this.later = new Map(); this.names = new Map(); this.deadFoes = new Set(); this.onTick = null; this.lastEvt = -1;
    this.view = this.prev = mods.sim.view(this.game, this.me);
    this.tape = !cfg.mission && !this.data.fake && mods.sim.hash ? [] : null; // every order of both sides, for the replay
    this.rates = this.data.FOCUS || { max: 1000, regen: 2, slow: 10, min: 100 };
  }
  /** A mission may hand the player another people half way (view.me.faction follows it). */
  get faction() { return (this.view && this.view.me.faction) || this.players[this.me].faction; }
  get simFocus() { return this.view.me && typeof this.view.me.focus === 'number' ? this.view.me.focus / this.rates.max : null; }
  get focusNow() { return this.simFocus ?? this.focus; }
  /** Squads that take orders: not allies who run themselves, not the one who is out of reach for good. */
  own(q) { return q.owner === this.me && !q.ally && !q.frozen; }
  mine() { return this.view.squads.filter(s => this.own(s)); }
  squad(id) { return this.view.squads.find(s => s.id === id); }
  unit(id) { return (this.data.UNITS && this.data.UNITS[id]) || { cls: id }; }
  /** Squad id carried by a transport, and the transport a squad sits in. The sim may give an id or an object. */
  cargoOf(q) { const c = q && q.cargo; const id = c && typeof c === 'object' ? c.id ?? c.squad : c; return id ? this.squad(id) || null : null; }
  aboard(q) { if (!q) return null; const id = q.inTransport || q.aboard || q.inTr; if (id && id !== true) return this.squad(id) || null; return this.mine().find(t => { const c = t.cargo; return c && (c === q.id || c.id === q.id || c.squad === q.id); }) || null; }
  role(id) { return this.unit(id).cls || id; }
  roleIcon(id) { const r = this.role(id); return r === 'special' ? 'caster' : r; }
  matchup(a, b) { const x = this.role(a), y = this.role(b); return TRIANGLE[x] === y ? 1 : TRIANGLE[y] === x ? -1 : 0; }
  /** Slow motion lives in the sim (it costs focus there); the clock here only follows it. */
  setSlow(on) { if (this.simFocus !== null) { const r = this.issue({ type: 'slowmo', on }); if (!r.ok) return r; } this.slow = on; this.slowAt = this.view.tick; return { ok: true }; }
  over() { return !!this.view.result; }

  can(cmd) {
    if (this.paused) return { ok: false, reason: 'paused' };
    if (this.over()) return { ok: false, reason: 'over' };
    try { const r = this.m.sim.canDo && this.m.sim.canDo(this.game, this.me, { p: this.me, ...cmd }); return r === undefined ? { ok: true } : r; } catch (e) { console.warn('[so] canDo', cmd, e); return { ok: true }; }
  }
  /** Queue a command for the very next tick. undoWith: commands that put things back within one second. */
  issue(cmd, undoWith) {
    let r = this.can(cmd); if (!r.ok && /^(unreachable|terrain|blocked)$/.test(r.reason)) { const c = this.near(cmd); if (c) { cmd = c; r = this.can(cmd); } }
    if (!r.ok) { const who = this.squad(cmd.squad ?? cmd.transport); if (WAIT.has(r.reason) && (!who || !who.frozen) && !this.paused) { this.later.set((cmd.squad ?? cmd.transport ?? '') + (MOVES.has(cmd.type) ? 'go' : cmd.type), { cmd, until: this.view.tick + 900 }); return { ok: true, later: true }; } return r; }
    if (MOVES.has(cmd.type)) this.later.delete((cmd.squad ?? cmd.transport ?? '') + 'go'); if (cmd.type === 'flag') this.later.forEach((x, k) => { if (x.cmd.type === 'flag') this.later.delete(k); });
    this.queue.push({ p: this.me, ...cmd }); this.log.push([this.view.tick, cmd]);
    if (undoWith) this.undo = { until: performance.now() + 1000, cmds: undoWith };
    return r;
  }
  /** A mission flag raised by the player's own hand (the long press). */
  answer(id) { const c = { type: 'answer', id }; if (this.can(c).ok) { this.queue.push({ p: this.me, ...c }); return; } const M = this.game.mission; if (M && M.flags) M.flags[id] = 1; }
  get flags() { const m = this.view.mission; return (m && m.flags) || {}; }
  /** Ticks an order given now needs to reach this squad. */
  eta(id) { const r = this.can({ type: 'stance', squad: id, stance: 'hold' }); return r.eta || 0; }
  flight(id) { let b = null; for (const o of this.view.orders || []) if (o.squad === id && (!b || o.t1 > b.t1)) b = o; return b; }
  /** Nobody can stand there: the nearest place where somebody can. */
  near(cmd) {
    const P = cmd.path ? cmd.path[cmd.path.length - 1] : cmd.x !== undefined ? cmd : null; if (!P) return null;
    for (let r = 1; r <= 8; r++) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, x = Math.max(256, Math.round(P.x + Math.cos(a) * r * 256)), y = Math.max(256, Math.round(P.y + Math.sin(a) * r * 256)), c = cmd.path ? { ...cmd, path: [...cmd.path.slice(0, -1), { x, y }] } : { ...cmd, x, y }; if (this.can(c).ok) return c; } return null;
  }
  /** What a squad is called: the story's name for it, else its number. */
  nameOf(q) { if (!q) return ''; if (q.label && has(q.label)) return t(q.label); const M = this.view.mission, T = M && M.tags; if (T) for (const k in T) if (T[k] === q.id) { const L = ((this.cfg.mission || {}).labels || {})[k]; if (L && has(L)) return t(L); if (k === 'six') return t('hud.six'); if (k !== 'you' && has('story.who.' + k)) return t('story.who.' + k); } return ''; }
  /** Objectives in play: one with `from: flag` waits for that flag, so nothing is told too early. */
  goals() { const M = this.cfg.mission, F = this.flags; return ((this.view.mission || {}).goals || []).filter(g => { const d = M && (M.goals || []).find(x => x.id === g.id); return g.done || !d || !d.from || F[d.from]; }); }
  /** Where an objective is, or null: {x,y} | {squad: tag|id} | {structure: id|kind, no?} | {well: i} | {gate: i}. */
  goalPos(g) { return this.goalPlaces(g)[0] || null; }
  /** Every place of an objective that is still to do. */
  goalPlaces(g) { const M = this.cfg.mission, d = M && (M.goals || []).find(x => x.id === g.id), at = g.at || (d && d.at), F = this.flags; return !at ? [] : (Array.isArray(at) ? at.filter(a => !a.off || !F[a.off]) : [at]).map(a => this.place(a)).filter(Boolean); }
  /** "2/5" for an objective that counts. */
  goalCount(g) { const M = this.cfg.mission, d = M && (M.goals || []).find(x => x.id === g.id), c = d && d.count, F = this.flags; if (!d || g.done) return ''; if (c && c.flag) return ` ${Math.min(c.of, Number(F[c.flag]) || 0)}/${c.of}`; const L = Array.isArray(d.at) ? d.at.filter(a => a.off) : []; if (L.length < 2) return ''; const of = (c && c.of) || (M.id === 'm6' && g.id === 'captain' ? 2 : L.length); return ` ${Math.min(of, L.filter(a => F[a.off]).length)}/${of}`; }
  /** What a thing is called here: some missions call the wells towers. */
  word(kind) { const R = (this.cfg.mission || {}).rename; return R && R[kind] && has(R[kind]) ? t(R[kind]) : t('struct.' + kind); }
  get renamed() { return !!((this.cfg.mission || {}).rename || {}).well; }
  place(at) { const S = this.view.structures, pick = f => { const k = S.find(f); return k ? { x: k.x, y: k.y } : null; };
    if (typeof at === 'object' && at.squad !== undefined && at.x !== undefined) { const id = ((this.view.mission || {}).tags || {})[at.squad], q = id && this.squad(id); return q ? { x: q.x, y: q.y } : { x: at.x, y: at.y }; }
    if (typeof at === 'object' && at.x !== undefined) return { x: at.x, y: at.y }; if (at.well !== undefined) return pick(k => k.kind === 'well' && k.no === at.well); if (at.gate !== undefined) return pick(k => (at.gate === 'centre' ? k.kind === 'centre' : k.kind === 'gate' && k.no === at.gate));
    const st = at.structure; if (st !== undefined) return pick(k => k.id === st || (k.kind === st && (at.no === undefined || k.no === at.no))); const tag = typeof at === 'string' ? at.replace(/^squad:/, '') : at.squad; const id = typeof tag === 'number' ? tag : ((this.view.mission || {}).tags || {})[tag], q = id && this.squad(id); return q ? { x: (q.linked ? q : q.lastSeen || q).x, y: (q.linked ? q : q.lastSeen || q).y } : null;
  }
  /** Honest odds of these squads at that place, from what is in sight only. fog: a good part of the surroundings is dark. */
  odds(ids, foe, map) {
    const C = 256, pw = q => q.power ?? (this.unit(q.unit).power || 100) * (q.hpMax ? q.hp / q.hpMax : 1) * (1 + ((q.level || 1) - 1) * 0.5); let a = 0, b = 0; for (const id of ids) { const q = this.squad(id); if (q) a += pw(q) * [0.8, 1, 1.25][this.matchup(q.unit, foe.unit) + 1]; }
    for (const q of this.view.squads) if (q.owner !== this.me && q.owner >= 0 && Math.hypot(q.x - foe.x, q.y - foe.y) < 8 * C) b += pw(q); const k = a / Math.max(1, b), F = this.view.fog; let dark = 0, all = 0;
    if (F && map) for (let i = -9; i <= 9; i += 1) for (let j = -9; j <= 9; j += 1) { const x = (foe.x >> 8) + i, y = (foe.y >> 8) + j; if (i * i + j * j > 81 || x < 0 || y < 0 || x >= map.w || y >= map.h || (map.terrain && map.terrain[y * map.w + x] === 2)) continue; all++; if (F[y * map.w + x] !== 2) dark++; }
    return { m: k > 1.2 ? 1 : k < 0.83 ? -1 : 0, fog: all > 0 && dark / all > 0.3 };
  }
  takeUndo() { const u = this.undo; this.undo = null; if (!u || performance.now() > u.until || this.paused) return false; for (const c of u.cmds) this.queue.push({ p: this.me, ...c }); return true; }
  /** What would restore this squad's current orders. */
  restore(s) {
    const o = s.order;
    if (o && o.type === 'retreat') return [{ type: 'retreat', squad: s.id }];
    let path = o && (o.path || (o.x !== undefined ? [{ x: o.x, y: o.y }] : null)); if (path && o.i > 0) path = path.slice(o.i);
    if (path && path.length) { const e = path[path.length - 1]; if (o.type === 'land') return [{ type: 'land', transport: s.id, x: e.x, y: e.y }]; return [{ type: 'move', squad: s.id, path: path.map(p => ({ x: p.x, y: p.y })).slice(-12), mode: (o.mode || o.type) === 'move' ? 'move' : 'attack' }]; }
    return [{ type: 'move', squad: s.id, path: [{ x: s.x, y: s.y }], mode: 'move' }];
  }

  /** Advance by real milliseconds. Returns the interpolation factor. */
  advance(ms) {
    if (this.paused || this.view.result) return 1;
    if (this.slow && this.simFocus === null && this.focusNow <= 0.002) this.slow = false;
    this.acc += Math.min(ms, 250) * (this.slow ? SLOW : 1);
    let n = 0;
    while (this.acc >= TICK_MS && n < 5) { this.tick(); this.acc -= TICK_MS; n++; if (this.view.result) break; }
    if (n === 5 && this.acc > TICK_MS) this.acc = 0; // slow phone: the match runs slower, never differently
    if (this.simFocus === null) { const r = this.rates; this.focus = Math.max(0, Math.min(1, this.focus + (this.slow ? -r.slow : r.regen) * (ms / TICK_MS) / r.max)); }
    return Math.min(1, this.acc / TICK_MS);
  }
  tick() {
    const cmds = this.queue; this.queue = [];
    for (let i = 0; i < this.players.length; i++) if (this.bots[i]) {
      try { const out = this.bots[i].think(this.m.sim.view(this.game, i)) || []; for (const c of out) cmds.push({ ...c, p: i }); } catch (e) { if (!this.botDead) console.error('[so] bot', e); this.botDead = true; }
    }
    if (this.tape) for (let i = 0; i < cmds.length; i++) { const { p, ...c } = cmds[i], x = JSON.parse(JSON.stringify(c)); this.tape.push([this.game.tick + 1, p, x]); cmds[i] = { ...structuredClone(x), p }; } // the sim gets exactly what the tape holds, down to the order of the fields
    this.m.sim.step(this.game, cmds);
    this.prev = this.view; this.view = this.m.sim.view(this.game, this.me);
    if (this.view.me.slow !== undefined && this.view.tick > (this.slowAt || 0) + 1) this.slow = !!this.view.me.slow;
    for (const [k, x] of this.later) { if (this.view.tick > x.until) { this.later.delete(k); continue; } const r = this.can(x.cmd); if (r.ok) { this.queue.push({ p: this.me, ...x.cmd }); this.log.push([this.view.tick, x.cmd]); this.later.delete(k); } else if (!WAIT.has(r.reason)) this.later.delete(k); }
    for (const e of this.view.events || []) if (e.type === 'squadLost' && e.owner !== undefined && e.owner !== this.me) this.deadFoes.add(e.squad); // seen to die: no ghost of it stays on the map
    if (this.deadFoes.size) this.view.squads = this.view.squads.filter(q => !this.deadFoes.has(q.id));
    if (this.onTick) this.onTick(this.view, this.prev);
  }
  /** The finished match as a recipe, or null. */
  record() { const g = this.game, r = g.result; if (!this.tape || !r) return null; return { map: this.cfg.map, seed: this.cfg.seed, players: this.players, options: this.options, level: this.cfg.level || 1, cmds: this.tape, ticks: g.tick, winner: r.winner ?? -1, sum: this.m.sim.hash(g) }; }
  st(id) { return this.view.structures.find(s => s.id === id); }
}
