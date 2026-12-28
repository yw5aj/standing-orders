// Common body of skills for all bots. Everything reads the View only (old light).
import { dist, power, CFG } from './sim.js';
export { dist, power };
export const near = (a, x, y, r) => a.filter(u => dist(u.x, u.y, x, y) < r);
export const pow = a => a.reduce((s, u) => s + power(u.k, u.hp), 0);
export const army = a => a.filter(u => u.k === 'raider' || u.k === 'line' || u.k === 'gun');

export class Skills {
  constructor(opt = {}) { this.o = { posts: [[0, 1], [75, 2], [230, 3], [330, 4]], hauler: 8, works: 110, mix: { line: 5, gun: 2, raider: 1 }, rally: 0, scout: true, ...opt }; this.last = {}; this.si = 0; }
  // order of my fields by distance from home, then the open ones
  myFields(v) { return v.fields.slice().sort((a, b) => dist(a.x, a.y, v.home.x, v.home.y) - dist(b.x, b.y, v.home.x, v.home.y)); }
  threatAt(v, x, y, r = 500, age = 25) { return pow(near(army(v.foes), x, y, r).filter(e => v.t - e.t < age)); }
  foeArmy(v) { return pow(army(v.foes)); }
  myArmy(v) { return pow(army(v.mine)); }
  group(v, g) { const us = v.mine.filter(u => u.g === g); return { us, pow: pow(us), at: v.groups[g] || { x: v.home.x, y: v.home.y } }; }
  // send only when it changes something: saves touches
  order(v, g, type, x, y, n = 99, to) { const k = this.last[g]; if (k && k.type === type && k.to === to && k.n === n && dist(k.x, k.y, x, y) < 60 && v.t - k.t < 40) return true; if (!v.do({ type: 'group', g, o: { type, x, y, n, to } })) return false; this.last[g] = { type, x, y, n, to, t: v.t }; return true; }
  // economy: haulers, posts, works, then army by mix. Returns nothing; spends all it may.
  eco(v) {
    const o = this.o, q = v.queue, cnt = k => v.mine.filter(u => u.k === k).length + q.filter(x => x.k === k).length, mine = v.fields.filter(f => f.mine && f.ore > 60);
    const at = f => v.mine.filter(u => u.k === 'hauler' && u.f === f).length + q.filter(x => x.k === 'hauler' && x.f === f).length;
    // idle haulers (dry field or lost post) move to where there is room
    if (v.t - (this.mvT || 0) > 6) for (const f of v.fields) { if (mine.includes(f)) continue; const ids = v.mine.filter(u => u.k === 'hauler' && u.f === f.i).map(u => u.id); if (!ids.length) continue; const to = mine.filter(m => at(m.i) < o.hauler + 2).sort((a, b) => at(a.i) - at(b.i))[0]; if (to && v.do({ type: 'haul', ids: ids.slice(0, Math.max(2, o.hauler + 2 - at(to.i))), f: to.i })) this.mvT = v.t; break; }
    let want = 0; for (const [t, n] of o.posts) if (v.t >= t) want = n; const live = mine.length + v.mine.filter(u => u.k === 'founder').length + q.filter(x => x.k === 'founder').length;
    let save = 0;
    if (live < want) { const f = this.myFields(v).find(f => !f.mine && !f.foe && f.ore > 500 && !v.mine.some(u => u.k === 'founder' && u.f === f.i) && !q.some(x => x.k === 'founder' && x.f === f.i) && this.threatAt(v, f.x, f.y) < 60 && v.t - (this.lostF?.[f.i] || -99) > 60);
      if (f) { if (v.money >= 200) v.do({ type: 'build', k: 'founder', f: f.i }); else save = 200; } }
    if (!v.tech && v.t >= o.works && !q.some(x => x.k === 'works')) { if (v.money >= 250) v.do({ type: 'works' }); else save = 250; }
    if (save && v.money < save) return;
    if (q.length < 7) for (const f of mine) { const n = at(f.i); if (n < o.hauler && this.threatAt(v, f.x, f.y, 350, 12) < 100 && v.money >= 50) { v.do({ type: 'build', k: 'hauler', f: f.i, n: Math.min(o.hauler - n, v.t < 60 ? 2 : 3, Math.floor(v.money / 50)) }); break; } }
    if (o.scout && cnt('eye') < 1 && v.t > 25 && v.money >= 40) v.do({ type: 'build', k: 'eye', g: 4 });
    if (o.spotter !== false && v.tech && v.mine.filter(u => u.k === 'eye' && u.g === o.rally).length + q.filter(x => x.k === 'eye' && x.g === o.rally).length < 1 && v.money >= 40) v.do({ type: 'build', k: 'eye', g: o.rally });
    if (v.t < (o.armyAt || 0) || q.filter(x => x.k !== 'works').length >= 6 || v.money < 150) return;
    const m = o.mix; let b = null, bs = 1e9; for (const k in m) { if (k === 'gun' && !v.tech) continue; const s = (cnt(k) + .5) / m[k]; if (s < bs) { bs = s; b = k; } }
    if (b) v.do({ type: 'build', k: b, g: this.dest ? this.dest(v, b) : o.rally, n: Math.max(1, Math.min(5, Math.floor(v.money / CFG.kinds[b].cost))) });
  }
  // one eye goes round: rival fields, his home, the open
  scouting(v) { const g = this.group(v, 4); if (!g.us.length || v.t - (this.sT || 0) < 16) return; const d = v.foeHome, L = [...v.fields.filter(f => !f.mine).sort((a, b) => dist(a.x, a.y, v.home.x, v.home.y) - dist(b.x, b.y, v.home.x, v.home.y)), { x: d.x + (v.me ? 330 : -330), y: d.y }]; const p = L[this.si++ % L.length]; if (this.order(v, 4, 'go', p.x, p.y + (p.y > 825 ? -170 : 170))) this.sT = v.t; }
  // places of mine under attack, worst first
  alarms(v) { return [...v.mine.filter(u => u.k === 'post'), { ...v.home, k: 'home' }].map(p => ({ x: p.x, y: p.y, k: p.k, th: this.threatAt(v, p.x, p.y, 520, 15) })).filter(a => a.th > 40).sort((a, b) => b.th * (b.k === 'home' ? 2 : 1) - a.th * (a.k === 'home' ? 2 : 1)); }
  // where a body stands when it waits: before the outermost own post towards the rival
  front(v) { const ps = v.mine.filter(u => u.k === 'post'); let b = v.home, bd = 1e9; for (const p of ps) { const d = dist(p.x, p.y, v.foeHome.x, v.foeHome.y); if (d < bd) { bd = d; b = p; } } const d = dist(b.x, b.y, v.foeHome.x, v.foeHome.y); return { x: b.x + (v.foeHome.x - b.x) / d * 140, y: b.y + (v.foeHome.y - b.y) / d * 140 }; }
  foePlaces(v, from) { const L = v.foes.filter(u => u.k === 'post' || u.k === 'home').map(u => ({ x: u.x, y: u.y, k: u.k, f: u.f, def: this.threatAt(v, u.x, u.y, 500, 60) })); if (!L.some(p => p.k === 'home')) L.push({ ...v.foeHome, k: 'home', def: this.threatAt(v, v.foeHome.x, v.foeHome.y, 500, 60) }); return L.sort((a, b) => dist(a.x, a.y, from.x, from.y) - dist(b.x, b.y, from.x, from.y)); }
  // a whole body: defend, else attack when strong, else stand at the front
  body(v, g, { edge = 1.25, minPow = 700, target } = {}) {
    const G = this.group(v, g); if (!G.us.length) return; const al = this.alarms(v)[0], foe = Math.max(this.foeArmy(v), v.t * 1.2);
    const key = 'atk' + g; if (this[key] && G.pow < foe * .7) this[key] = false; if (!this[key] && G.pow > foe * edge && G.pow > minPow) this[key] = true;
    if (al && (!this[key] || al.k === 'home' && al.th > 250) && al.th < G.pow * 2) return this.order(v, g, 'hold', al.x, al.y, 99);
    if (this[key]) { const p = (target || (() => this.foePlaces(v, G.at)[0]))(v, G); if (p) return this.order(v, g, 'hold', p.x, p.y, 2); }
    const f = this.front(v); this.order(v, g, 'hold', f.x, f.y, 2);
  }
  // raiding party: haulers of the least guarded rival field; leaves when the answer comes
  party(v, g, { min = 3, risk = 1 } = {}) {
    const G = this.group(v, g); if (!G.us.length) return; const here = pow(near(army(v.foes), G.at.x, G.at.y, 380).filter(e => v.t - e.t < 12));
    if (G.us.length < min && !this['out' + g]) return this.order(v, g, 'hold', v.home.x + (v.me ? -150 : 150), v.home.y, 1.5); this['out' + g] = G.us.length > 1;
    const spots = v.fields.filter(f => f.foe).map(f => ({ f, th: this.threatAt(v, f.x, f.y, 450, 40), d: dist(f.x, f.y, G.at.x, G.at.y) })).sort((a, b) => a.th * 8 + a.d - b.th * 8 - b.d);
    let s = spots.find(s => s.th <= G.pow * risk && !(here > G.pow * risk && s.d < 500)); if (!s && !spots.length) { const e = v.me ? 0 : 1; s = { f: v.fields[e] }; }
    if (s) this.order(v, g, 'raid', s.f.x, s.f.y, 1.3); else this.order(v, g, 'go', v.home.x + (v.foeHome.x - v.home.x) * .3, v.home.y + (v.foeHome.y - v.home.y) * .3, 1.3);
  }
  think(v) { for (const n of v.news) if (n.news === 'post' && n.p === v.me) { const f = v.fields.slice().sort((a, b) => dist(a.x, a.y, n.x, n.y) - dist(b.x, b.y, n.x, n.y))[0]; (this.lostF ??= {})[f.i] = v.t; } this.fight(v); this.eco(v); if (this.o.scout) this.scouting(v); }
}
