// A match played back. Two games run: the lead (with the bots, in a worker, as fast as it can) writes down every order and keeps a
// copy of the whole state every 15 s; the shown game takes those orders without the bots, so going to any moment is a copy plus a few steps.
// A match of the player's own carries its orders with it ({cmds}); there the lead needs no bots either.
import { watch } from '../bot/watch.js';
import { createGame, step, view, hash } from '../sim/index.js';
import { incomeOf, powerOf } from '../sim/economy.js';
export const SNAP = 300, HOT = 20;
const C = 256, HEAT = { shot: 0.25, death: 3, structHit: 0.6, coreHit: 1.5, minersKilled: 8, squadLost: 8, strikeLand: 10, abilityCast: 2.5, zoneLand: 2.5, claimed: 4, gate: 6, structLost: 6, lineCut: 5, slingLand: 5, flagLost: 5 };
const MARK = { squadLost: 5, minersKilled: 4, strikeLand: 6, gate: 3, flagLost: 6, slingLand: 2, lineCut: 2 };
const strip = g => { const { _nav, map, ...rest } = g; return rest; }; // the ground never changes in a skirmish and is shared
const bare = ({ _mask, ...e }) => e;

/** {game, step(), over}: the bots' own match, or a recorded one from its orders. */
export function source(d) {
  if (!d.cmds) return watch(d); const game = createGame({ seed: d.seed, map: d.map, players: d.players.map(p => ({ ...p })), options: { ...d.options } }), by = new Map(); for (const [t, p, c] of d.cmds) by.has(t) ? by.get(t).push({ ...c, p }) : by.set(t, [{ ...c, p }]);
  return { game, get over() { return !!game.result || game.tick >= d.ticks; }, step() { const o = structuredClone(by.get(game.tick + 1) || []); step(game, o); return o; } };
}

export class Lead {
  constructor(demo) { this.w = source(demo); this.spots = []; this.done = false; }
  /** Runs on by n ticks at most. until: performance.now() at which to stop early. */
  run(n = SNAP, until = Infinity) {
    const g = this.w.game, out = { from: g.tick, orders: [], samples: [], hot: [], snaps: [], marks: [] };
    for (let i = 0; i < n && !this.done; i++) {
      if (g.tick % SNAP === 0) out.snaps.push(structuredClone(strip(g))); if (g.tick % 40 === 0) out.samples.push(this.sample(g));
      const o = this.w.step(); if (o.length) out.orders.push([g.tick, structuredClone(o)]); this.heat(g, out.marks); if (g.tick % HOT === 0) out.hot.push(this.where(g));
      if (this.w.over || g.tick >= 16000) { this.done = true; out.samples.push(this.sample(g)); } if ((i & 7) === 7 && performance.now() > until) break;
    }
    out.to = g.tick; if (this.done) out.end = { ticks: g.tick, sum: hash(g) }; return out;
  }
  sample(g) { return { tick: g.tick, a: powerOf(g, 0), b: powerOf(g, 1) }; }
  heat(g, marks) {
    const S = this.spots; for (const e of g.events) { if (MARK[e.type] && e.x !== undefined) marks.push({ t: g.tick, x: e.x / C, y: e.y / C, w: MARK[e.type] }); const w = HEAT[e.type]; if (!w || e.x === undefined) continue; const s = S.find(s => Math.hypot(s.x - e.x, s.y - e.y) < 6 * C); if (s) { const k = w / (s.w + w); s.x += (e.x - s.x) * k; s.y += (e.y - s.y) * k; s.w += w; } else S.push({ x: e.x, y: e.y, w }); }
  }
  /** Where the action is, hottest first: [x, y, weight]. With no shot fired: where two squads are about to meet, or whoever is farthest out. */
  where(g) {
    this.spots = this.spots.filter(s => (s.w *= 0.66) > 0.5).sort((a, b) => b.w - a.w); const out = this.spots.slice(0, 4).map(s => [Math.round(s.x), Math.round(s.y), Math.round(s.w * 10) / 10]);
    const L = g.squads.filter(q => !q.dead && !q.inTr); let best = null, bd = 15 * C; for (const a of L) if (a.p === 0) for (const b of L) if (b.p === 1) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < bd) { bd = d; best = [(a.x + b.x) >> 1, (a.y + b.y) >> 1, 1.5]; } }
    if (!best) { let far = -1; for (const q of L) { const c = g.map.starts[q.p], d = Math.hypot(q.x - c.x, q.y - c.y); if (d > far) { far = d; best = [q.x, q.y, 0.6]; } } } if (best) out.push(best); return out;
  }
}
/** At most ten of the events of a recorded match, the weightiest first, never two within 25 s. */
export function pickMarks(all) { const out = []; for (const m of all.slice().sort((a, b) => b.w - a.w || a.t - b.t)) { if (out.length >= 10) break; if (!out.some(o => Math.abs(o.t - m.t) < 500)) out.push(m); } return out.sort((a, b) => a.t - b.t); }

/** Everything, as it really is: each side's own things as that side would see them if nobody were out of contact. `orders` holds the rings of both. */
export function viewAll(g) {
  const n = g.map.w * g.map.h, fog = viewAll.fog && viewAll.fog.length === n ? viewAll.fog : (viewAll.fog = new Uint8Array(n).fill(2));
  const G = Object.create(g, { squads: { value: g.squads.map(s => (s.linked || s.dead ? s : Object.create(s, { linked: { value: true } }))) }, players: { value: g.players.map(p => Object.create(p, { fog: { value: fog } })) } });
  const a = view(G, 0), b = view(G, 1), own = k => [...a[k].filter(o => o.owner === 0), ...b[k].filter(o => o.owner === 1)];
  // out of contact stays visible as a broken frame, but at the true place
  const squads = own('squads').filter(q => { const s = g._sq.get(q.id); return s && !s.dead; }).map(q => (g._sq.get(q.id).linked ? q : { ...q, linked: false, lastSeen: { x: q.x, y: q.y, tick: g.tick }, uncertainty: 0, lostTicks: 0, courier: null }));
  const mine = own('structures'), have = new Set(mine.map(s => s.id));
  return { ...a, squads, units: own('units'), structures: [...mine, ...a.structures.filter(s => s.owner < 0 && !have.has(s.id))], lines: own('lines'), links: own('links'), zones: own('zones'), orders: [...a.orders.map(o => ({ ...o, owner: 0 })), ...b.orders.map(o => ({ ...o, owner: 1 }))], flagB: b.me.flag, scout: null, heat: [], fog, events: g.events.filter(e => e._mask).map(bare) };
}

export class Replay {
  constructor(demo, { worker = true } = {}) {
    this.demo = demo; this.game = source(demo).game; this.base = { map: this.game.map, _nav: this.game._nav }; this.ticks = demo.ticks; this.side = -1; this.acc = 0; this.alpha = 1; this.job = null; this.dead = false; this.end = null; this.clear(); this.refresh(true);
    if (!worker) return this.alone(); try { const w = this.worker = new Worker(new URL('./replay_worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => this.take(e.data); w.onerror = e => { e.preventDefault(); this.alone(); }; w.postMessage(demo); this.patience = setTimeout(() => { if (!this.front) this.alone(); }, 8000); } catch { this.alone(); }
  }
  clear() { this.orders = new Map(); this.snaps = []; this.samples = []; this.hot = []; this.marks = []; this.front = 0; }
  /** No worker here: the lead runs between the frames instead. */
  alone() { if (this.lead || this.dead || this.end) return; this.stopWorker(); this.clear(); this.front = 0; this.lead = new Lead(this.demo); }
  stopWorker() { clearTimeout(this.patience); if (this.worker) this.worker.terminate(); this.worker = null; }
  take(c) { if (this.dead || c.from !== this.front) return; for (const [t, o] of c.orders) this.orders.set(t, o); for (const k of ['snaps', 'samples', 'hot', 'marks']) this[k].push(...c[k]); this.front = c.to; if (c.end) { this.end = c.end; this.ticks = c.end.ticks; this.stopWorker(); this.lead = null; } }
  dispose() { this.dead = true; this.stopWorker(); this.lead = this.job = null; }

  get tick() { return this.game.tick; }
  get over() { return !!this.game.result || this.game.tick >= this.ticks && !!this.end; }
  look() { return this.side < 0 ? viewAll(this.game) : view(this.game, this.side); }
  /** -1 everything, 0 or 1 only what that side knows. */
  setSide(s) { this.side = s; this.refresh(true); this.view.events = []; }
  refresh(cut) { this.view = this.look(); if (cut) this.prev = this.view; }
  stats(p) { return { income: incomeOf(this.game, p) / 100, power: Math.round(powerOf(this.game, p)) }; }
  step1() { step(this.game, structuredClone(this.orders.get(this.game.tick + 1) || [])); }

  /** Moves on by real ms at this speed; gives the place between two ticks for drawing. */
  advance(ms, speed = 1, paused = false) {
    if (this.lead) this.take(this.lead.run(SNAP, performance.now() + (this.job ? 14 : 5))); if (this.job) { this.work(); return this.alpha; } if (paused) return this.alpha; if (this.over) return this.alpha = 1;
    this.acc += Math.min(ms, 250) * speed; let n = Math.floor(this.acc / 50), ran = 0, prev = this.view; const stop = performance.now() + 12, L = [], s = this.side; this.wait = false;
    while (n > 0 && !this.over) {
      if (this.tick >= this.front) { this.wait = true; this.acc = 0; break; } const last = n === 1 || performance.now() > stop; if (last && ran) prev = this.look(); this.step1(); ran++; n--; this.acc -= 50;
      for (const e of this.game.events) if (s < 0 ? e._mask : e._mask & (1 << s)) L.push(bare(e)); if (last) { this.acc %= 50; break; }
    }
    if (ran) { this.refresh(); this.prev = prev.tick === this.view.tick - 1 ? prev : this.view; this.view.events = L; }
    return this.alpha = this.over ? 1 : Math.min(1, this.acc / 50);
  }
  /** Go to a tick. The work is cut into slices of 10 ms, one a frame; done() is called when the new state may be drawn. job.p = how far. */
  seek(to, done) { to = Math.max(0, Math.min(this.ticks, Math.round(to))); this.job = { to, from: null, t0: performance.now(), f0: this.front, p: 0, done }; this.work(); }
  work() {
    const J = this.job, until = performance.now() + 10; if (J.to > this.front && !this.end) { J.p = 0.9 * (this.front - J.f0) / (J.to - J.f0); return; }
    if (J.from === null) { J.to = Math.min(J.to, this.ticks); let s = null; for (const q of this.snaps) if (q.tick <= J.to) s = q; if (s && (J.to < this.tick || s.tick > this.tick)) this.game = Object.assign(structuredClone(s), this.base); J.from = this.tick; J.p0 = J.p; }
    while (this.tick < J.to && !this.game.result && performance.now() < until) this.step1(); J.p = J.p0 + (1 - J.p0) * (J.to > J.from ? (this.tick - J.from) / (J.to - J.from) : 1);
    if (this.tick >= J.to || this.game.result) { this.job = null; this.acc = 0; this.alpha = 1; this.refresh(true); this.view.events = []; J.done && J.done(); }
  }
  sum() { return hash(this.game); }
}
