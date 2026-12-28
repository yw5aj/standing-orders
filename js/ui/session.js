// One match: owns the game object, the fixed 20 Hz clock and the command queue. Frame rate never reaches the sim.
// A spectator (replay viewer) only needs cfg.watch = true, or its own object with view, prev, me, advance(), over().
import { sideColours } from './theme.js';
export const TICK_MS = 50;
export class Session {
  constructor({ mods, cfg }) {
    this.m = mods; this.cfg = cfg; this.data = mods.data || {}; const M = cfg.mission;
    this.players = M && M.players ? M.players.map(p => ({ ...p })) : [cfg.me, ...cfg.foes].map((f, i) => ({ faction: f, controller: i || cfg.watch ? 'bot' : 'human', team: i }));
    const h = this.players.findIndex(p => p.controller !== 'bot'); this.me = h < 0 ? 0 : h; this.colours = sideColours(this.players, this.me);
    this.game = mods.sim.createGame({ seed: cfg.seed, map: M && M.map !== undefined ? M.map : cfg.map, players: this.players, options: cfg.options || {}, mission: M || null, carry: cfg.carry || {} });
    this.bots = []; this.players.forEach((p, i) => { if ((i !== this.me || cfg.watch) && !p.passive) this.bots[i] = mods.bot.createBot({ faction: p.faction, level: p.level || cfg.level || 1, style: p.style, seed: cfg.seed + i * 7919 }); });
    this.queue = []; this.log = []; this.acc = 0; this.paused = false; this.speed = 1; this.onTick = null; this.view = this.prev = this.look();
  }
  get faction() { return (this.view && this.view.me.faction) || this.players[this.me].faction; }
  /** May the player give orders now? */
  get live() { return !this.paused && !this.over() && !this.view.me.out && !this.cfg.watch; }
  over() { return !!this.view.result; }
  /** One number for the whole state of the match. */
  sum() { try { return this.m.sim.hash ? this.m.sim.hash(this.game) : 0; } catch { return 0; } }
  /** His to command: his own, and those lent to him for a while. mine() stays with the owner: the strip and the button for all know only his own. */
  own(q) { return (q.owner === this.me && !q.shell) || !!q.lent; }
  /** Whose way of being led a squad has. */
  hand(q) { return q && q.lent && q.owner !== this.me ? (this.players[q.owner] || {}).faction : this.faction; }
  mine() { return this.view.squads.filter(q => q.owner === this.me && !q.shell); } /* an empty hull obeys nobody */
  squad(id) { return this.view.squads.find(q => q.id === id); }
  star(id) { return this.view.stars.find(q => q.id === id); }
  core(p = this.me) { return this.view.cores.find(c => c.owner === p); }
  unit(id) { return (this.data.UNITS && this.data.UNITS[id]) || {}; }
  roster() { return ((this.data.ROSTER && this.data.ROSTER[this.faction]) || []).filter(u => u !== 'flagship'); }
  can(cmd) {
    if (this.paused) return { ok: false, reason: 'paused' }; if (this.over()) return { ok: false, reason: 'over' };
    try { return this.m.sim.canDo(this.game, this.me, { p: this.me, ...cmd }) || { ok: true }; } catch (e) { console.warn('[so] canDo', cmd.type, e); return { ok: false, reason: 'off' }; }
  }
  issue(cmd) { const r = this.can(cmd); if (r.ok) { this.queue.push({ ...cmd, p: this.me }); this.log.push([this.view.tick, cmd, Math.max(r.eta || 0, ...(cmd.squads || (cmd.squad !== undefined ? [cmd.squad] : [])).map(id => (this.squad(id) || {}).eta || 0))]); } return r; }
  /** A mission question answered by the player's own hand. */
  answer(id) { this.queue.push({ type: 'answer', id, p: this.me }); this.log.push([this.view.tick, { type: 'answer', id }]); }
  /** Is something not part of this mission (its own list, or forbidden at this moment)? */
  hides(k) { const M = this.cfg.mission, V = this.view.mission; return !!M && ((M.hide || []).includes(k) || !!(V && (V.deny || []).includes(k))); }
  /** Homes of sides that do not play are not shown where the mission has nothing to do with them. */
  look() { const v = this.m.sim.view(this.game, this.me), M = this.cfg.mission; if (M && (M.id === 'm1' || (M.hide || []).includes('cores'))) v.cores = v.cores.filter(c => c.owner === this.me); return v; }
  get flags() { return (this.view.mission && this.view.mission.flags) || {}; }
  sim(name, ...a) { try { return this.m.sim[name] ? this.m.sim[name](...a) : null; } catch (e) { console.warn('[so] ' + name, e); return null; } }
  trace(a) { return this.sim('trace', this.view, a); }
  aim(a) { return this.sim('aim', this.view, a); }
  pullInfo(star) { return this.sim('pullInfo', this.view, star); }
  /** The light has to reach the circle and cross it. */
  /** The way of a throw beyond the reach, before it is ordered: a stop, two arcs, two times. */
  relay(c) { return this.sim('relay', this.view, c); }
  willDelay(r, at) { const e = this.view.eye, far = at && e ? Math.round(Math.hypot(at.x - e.x, at.y - e.y)) : 0; return this.sim('willDelay', r, far) ?? Math.round(2 * r / (this.view.field.light || 123)); }
  /** Advance by real milliseconds. Returns the interpolation factor. */
  advance(ms) {
    if (this.paused) return 1; const was = this.over(); /* told or not, the last light still falls: the world goes on under the result */ this.acc += Math.min(ms, 250) * this.speed; let n = 0; const most = 5 * this.speed;
    while (this.acc >= TICK_MS && n < most) { this.tick(); this.acc -= TICK_MS; n++; if (this.over() && !was) break; }
    if (n >= most && this.acc > TICK_MS) this.acc = 0; // slow phone: the match runs slower, never differently
    return Math.min(1, this.acc / TICK_MS);
  }
  tick() {
    const cmds = this.queue; this.queue = [];
    // the very first opponent is half asleep: it looks up every four seconds and buys nothing
    this.bots.forEach((b, i) => { if (!b || (this.cfg.dull && this.view.tick % 80)) return; try { for (const c of b.think(this.m.sim.view(this.game, i)) || []) if (!(this.cfg.dull && c.type === 'buy')) cmds.push({ ...c, p: i }); } catch (e) { if (!this.botDead) console.error('[so] bot', e); this.botDead = true; } });
    this.m.sim.step(this.game, cmds); this.prev = this.view; this.view = this.look(); if (this.onTick) this.onTick(this.view, this.prev);
  }
}
