// The only thing a commander (bot or page) gets: what light has brought home, and an order book with a touch meter.
// A bot must never import or hold the Sim.
import { CFG, dist } from './sim.js';
const COST = { build: 1, works: 1, group: 2, assign: 3, haul: 2 };       // thumbs: select + tap; assign: select, take half, target
export class View {
  #s; #p; #tok; #last = 0;
  constructor(sim, p, perMin = 30) { this.#s = sim; this.#p = p; this.rate = perMin; this.#tok = Math.min(8, perMin / 3); this.me = p; this.cfg = CFG; this.home = { x: CFG.homes[p][0], y: CFG.homes[p][1] }; this.foeHome = { x: CFG.homes[1 - p][0], y: CFG.homes[1 - p][1] }; this.refused = 0; this.used = 0; this.refresh(); }
  refresh() {
    const P = this.#s.P[this.#p], t = this.t = this.#s.t; this.#tok = Math.min(8, this.#tok + (t - this.#last) * this.rate / 60); this.#last = t;
    this.money = P.money; this.earned = P.earned; this.tech = P.tech; this.queue = P.queue.map(q => ({ k: q.k, g: q.g, f: q.f, left: q.left })); this.homeHp = P.home.hp / 3000;
    this.mine = []; this.foes = []; for (const u of P.known.values()) (u.p === this.#p ? this.mine : this.foes).push(u);
    // a ghost whose place I have looked at since is dropped
    const eyes = this.mine.filter(u => u.k !== 'hauler'); this.foes = this.foes.filter(e => { if (t - e.t < 14 || !CFG.kinds[e.k].sp && false) return true; for (const u of eyes) if (u.t > e.t + 2 && dist(u.x, u.y, e.x, e.y) < CFG.kinds[u.k].sight * .7 && !this.#s.dustAt(e.x, e.y)) { P.known.delete(e.id); return false; } if (t - e.t > 150 && CFG.kinds[e.k].sp) { P.known.delete(e.id); return false; } return true; });
    this.groups = P.gknown.slice(); for (let g = 0; g < 6; g++) if (!this.mine.some(u => u.g === g)) this.groups[g] = null;
    this.fields = CFG.fields.map((f, i) => ({ i, x: f[0], y: f[1], ore: P.ore[i], rich: f[3], mine: this.mine.find(u => u.k === 'post' && u.f === i) || null, foe: this.foes.find(u => u.k === 'post' && u.f === i) || null }));
    this.news = P.news; P.news = [];
  }
  get touches() { return this.#tok; }
  do(c) { const n = COST[c.type]; if (!n || this.#tok < n) { this.refused++; return false; } if (!this.#s.cmd(this.#p, c)) return false; this.#tok -= n; this.used += n; if (c.type === 'build') { this.money = this.#s.P[this.#p].money; this.queue.push(...Array(c.n || 1).fill({ k: c.k, g: c.g ?? -1, f: c.f ?? -1, left: 1 })); } if (c.type === 'works') { this.money = this.#s.P[this.#p].money; this.queue.push({ k: 'works', left: 1 }); } return true; }
  path(a, b) { return dist(a.x, a.y, b.x, b.y); }
}
