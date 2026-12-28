// Greybox sim. Deterministic: seeded, no wall clock. 1 u = 1 px at play zoom; a screen is 915x412, the field 6x4 of them.
// WHO DOES WHAT. Units by themselves: aim, focus, dodge (step back when nearly dead), deploy/pack guns, haulers run from guns and come back.
// The player alone: what is built, where groups go, how (order type), what odds they accept (n), when they leave.
export const DT = 0.2;
export const CFG = {
  W: 5500, H: 1650, c: 480, netAt: 1080, net: 6,          // net: last resort end by nature, from 18:00
  startMoney: 150, startHaulers: 5, slots: 3, postSlot: .6,
  works: { cost: 250, t: 40 },                             // the one tech choice: opens the long gun
  kinds: {
    raider: { cost: 60, hp: 65, dmg: 6, cd: .8, range: 80, sp: 130, sight: 260, t: 8, r: 7, vsH: 1 },
    line: { cost: 100, hp: 170, dmg: 14, cd: 1, range: 125, sp: 65, sight: 250, t: 12, r: 10 },
    gun: { cost: 150, hp: 90, dmg: 60, cd: 2.6, range: 360, blind: 210, min: 110, sp: 60, sight: 210, t: 17, r: 10, dep: 3.5, pack: 1.5, splash: 45 },
    eye: { cost: 40, hp: 30, dmg: 0, cd: 1, range: 0, sp: 140, sight: 400, t: 6, r: 5 },
    hauler: { cost: 50, hp: 60, dmg: 0, cd: 1, range: 0, sp: 62, sight: 130, t: 8, r: 6 },
    founder: { cost: 200, hp: 120, dmg: 0, cd: 1, range: 0, sp: 62, sight: 130, t: 6, r: 9 },
    post: { cost: 200, hp: 650, dmg: 7, cd: 1, range: 150, sp: 0, sight: 300, t: 20, r: 20 },
    home: { cost: 1500, hp: 3000, dmg: 25, cd: 1, range: 220, sp: 0, sight: 420, t: 0, r: 34 },
  },
  homes: [[380, 1150], [5120, 500]],
  // x, y, ore, richness. 0,1 near; 2,3 second; 4,5 side; 6,7 rich, in the open
  fields: [[400, 1440, 2400, 1], [5100, 210, 2400, 1], [1000, 620, 2400, 1], [4500, 1030, 2400, 1], [1700, 1430, 3500, 1], [3800, 220, 3500, 1], [2450, 1380, 6000, 1.6], [3050, 270, 6000, 1.6]],
  cap: 8, load: 8, mine: 5,
  dust: [[2750, 825, 230], [2050, 900, 200], [3450, 750, 200], [1400, 1050, 190], [4100, 600, 190], [1950, 350, 170], [3550, 1300, 170], [2750, 1490, 110], [2750, 160, 110], [750, 1000, 110], [4750, 650, 110]],
};
const G = 50, SEE = 2; // path cell; ticks between reports
export const dist = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
export function rng(s) { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const power = (k, hp) => k === 'post' ? 60 * hp : k === 'home' ? 400 * hp : k === 'raider' || k === 'line' || k === 'gun' ? CFG.kinds[k].cost * (.3 + .7 * hp) : 0;

export class Sim {
  constructor(seed = 1, cfg = CFG) {
    this.C = cfg; this.K = cfg.kinds; this.R = rng(seed * 7919 + 13); this.t = 0; this.tick = 0; this.nid = 1;
    this.U = []; this.byId = new Map(); this.winner = -1; this.end = ''; this.fx = []; this.pc = new Map();
    this.gw = Math.ceil(cfg.W / G); this.gh = Math.ceil(cfg.H / G); this.dg = new Uint8Array(this.gw * this.gh);
    for (let i = 0; i < this.dg.length; i++) this.dg[i] = this.dustAt((i % this.gw + .5) * G, ((i / this.gw | 0) + .5) * G) ? 1 : 0;
    this.F = cfg.fields.map((f, i) => ({ i, x: f[0], y: f[1], ore: f[2], max: f[2], rich: f[3], post: [null, null] }));
    this.P = [0, 1].map(p => { const [hx, hy] = cfg.homes[p]; return { p, hx, hy, money: cfg.startMoney, earned: cfg.startMoney, touches: 0, tech: false, queue: [], known: new Map(), box: new Map(), mail: [], news: [], ore: this.F.map(f => f.ore), gknown: [], lost: 0, killed: 0,
      groups: Array.from({ length: 6 }, (_, g) => ({ g, x: hx, y: hy, cx: hx, cy: hy, o: { type: 'hold', x: hx, y: hy, n: 99 }, path: null, flee: 0, us: [], sp: 65 })) }; });
    this.log = { series: [], heat: new Map(), kills: [] };
    for (let p = 0; p < 2; p++) {
      this.P[p].home = this.add(p, 'home', ...cfg.homes[p]); const f = this.F[p], po = this.add(p, 'post', ...this.postXY(p, f)); po.f = p; f.post[p] = po;
      for (let i = 0; i < cfg.startHaulers; i++) { const u = this.add(p, 'hauler', f.x + this.R() * 40 - 20, f.y + this.R() * 40 - 20); u.f = p; }
    }
  }
  postXY(p, f) { const h = this.C.homes[p], d = dist(h[0], h[1], f.x, f.y); return [f.x + (h[0] - f.x) / d * 75, f.y + (h[1] - f.y) / d * 75]; }
  dustAt(x, y) { for (const d of this.C.dust) if ((x - d[0]) ** 2 + (y - d[1]) ** 2 < d[2] * d[2]) return true; return false; }
  inDust(x, y) { return this.dg[Math.min(this.gh - 1, Math.max(0, y / G | 0)) * this.gw + Math.min(this.gw - 1, Math.max(0, x / G | 0))] === 1; }
  add(p, k, x, y) {
    const d = this.K[k], u = { id: this.nid++, p, k, d, x, y, hp: d.hp, cd: this.R() * d.cd, g: -1, f: -1, tgt: null, path: null, still: 0, dep: 0, i: 0, load: 0, st: 0, shot: -9, scare: 0, hitT: -99, vx: 0, vy: 0, seen: false };
    this.U.push(u); this.byId.set(u.id, u); return u;
  }
  path(x0, y0, x1, y1) { // A*, dust costs 2x
    const w = this.gw, h = this.gh, cl = (v, m) => v < 0 ? 0 : v >= m ? m - 1 : v | 0;
    const s = cl(y0 / G, h) * w + cl(x0 / G, w), e = cl(y1 / G, h) * w + cl(x1 / G, w), key = s * 8192 + e; let c = this.pc.get(key);
    if (!c) {
      const g = new Float32Array(w * h).fill(1e9), from = new Int32Array(w * h).fill(-1), H = [[0, s]]; g[s] = 0; const ex = e % w, ey = e / w | 0;
      const push = n => { H.push(n); let i = H.length - 1; while (i) { const j = i - 1 >> 1; if (H[j][0] <= H[i][0]) break;[H[i], H[j]] = [H[j], H[i]]; i = j; } };
      const pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (; ;) { let m = i, a = 2 * i + 1; if (a < H.length && H[a][0] < H[m][0]) m = a; if (a + 1 < H.length && H[a + 1][0] < H[m][0]) m = a + 1; if (m === i) break;[H[i], H[m]] = [H[m], H[i]]; i = m; } } return r; };
      while (H.length) { const q = pop()[1]; if (q === e) break; const qx = q % w, qy = q / w | 0;
        for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dy) continue; const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx, v = g[q] + (dx && dy ? 1.414 : 1) * (this.dg[n] ? 2 : 1); if (v < g[n] - 1e-4) { g[n] = v; from[n] = q; push([v + dist(nx, ny, ex, ey), n]); } } }
      c = []; for (let q = e; q !== s && q >= 0; q = from[q]) c.push([(q % w + .5) * G, ((q / w | 0) + .5) * G]); c.reverse();
      if (this.pc.size > 6000) this.pc.clear(); this.pc.set(key, c);
    }
    const r = c.slice(0, -1); r.push([x1, y1]); return r;
  }
  // ---- commands. Leave home now, travel at c. Returns false if refused (no money, no works).
  // build {k, n, g|f, at?}  works  group {g, o:{type,x,y,n,to?}}  assign {ids, g}  haul {ids, f}
  cmd(p, c) {
    const P = this.P[p];
    if (c.type === 'works') { if (P.tech || P.queue.some(q => q.k === 'works') || P.money < this.C.works.cost) return false; P.money -= this.C.works.cost; P.queue.push({ k: 'works', at: P.home.id, left: this.C.works.t, wait: 0 }); return true; }
    if (c.type === 'build') {
      const d = this.K[c.k]; if (!d || c.k === 'post' || c.k === 'home' || (c.k === 'gun' && !P.tech)) return false;
      const at = c.at ? this.byId.get(c.at) : P.home; if (!at || at.p !== p || (at.k !== 'post' && at.k !== 'home')) return false;
      let ok = false; for (let i = 0; i < Math.min(5, c.n || 1); i++) { if (P.money < d.cost) break; ok = true; P.money -= d.cost; P.queue.push({ k: c.k, g: c.g ?? -1, f: c.f ?? -1, at: at.id, left: d.t, wait: dist(at.x, at.y, P.hx, P.hy) / this.C.c }); } return ok;
    }
    P.mail.push({ ...c, sent: this.t }); return true;
  }
  deliver(P) {
    P.mail = P.mail.filter(m => {
      const reach = (this.t - m.sent) * this.C.c;
      if (m.type === 'group') { const g = P.groups[m.g]; if (g.us.length && dist(g.cx, g.cy, P.hx, P.hy) > reach) return true;
        const same = g.o.type === m.o.type && g.o.to === m.o.to && dist(g.o.x, g.o.y, m.o.x, m.o.y) < 30; g.o = { n: 99, ...m.o }; if (!same) { g.path = null; g.flee = 0; } return false; }
      m.ids = m.ids.filter(id => { const u = this.byId.get(id); if (!u || u.p !== P.p) return false; if (dist(u.x, u.y, P.hx, P.hy) > reach) return true; if (m.type === 'assign') { u.g = m.g; if (u.k === 'hauler') u.g = -1; } else if (u.k === 'hauler' || u.k === 'founder') u.f = m.f; u.path = null; return false; });
      return m.ids.length > 0;
    });
  }
  step() {
    if (this.winner >= 0) return; const C = this.C, U = this.U; this.t += DT; this.tick++; const t = this.t;
    const bw = this.bw = 180, W = this.bW = Math.ceil(C.W / bw), HH = this.bH = Math.ceil(C.H / bw), B = this.B = []; for (let i = 0; i < W * HH; i++) B.push([]);
    for (const P of this.P) for (const g of P.groups) g.us = [];
    for (const f of this.F) f.post = [null, null];
    for (const u of U) { B[Math.min(HH - 1, u.y / bw | 0) * W + Math.min(W - 1, u.x / bw | 0)].push(u); u.dust = this.inDust(u.x, u.y); if (u.g >= 0) { const g = this.P[u.p].groups[u.g]; u.i = g.us.length; g.us.push(u); } if (u.k === 'post') this.F[u.f].post[u.p] = u; }
    for (const P of this.P) { this.deliver(P); this.produce(P); }
    if (this.tick % SEE === 0) this.see();
    for (const P of this.P) for (const g of P.groups) this.group(P, g);
    for (const u of U) if (u.hp > 0) this.unit(u);
    for (const u of U) if (u.pend) { u.hp -= u.pend; u.pend = 0; }   // all shots of a tick land together: nobody shoots first by list order
    this.collide();
    for (const u of U) if (u.hp <= 0) this.die(u);
    this.U = this.U.filter(u => u.hp > 0);
    if (t > C.netAt) for (const P of this.P) { const n = [0, 0]; for (const u of this.U) if (u.k === 'post') n[u.p]++; P.home.hp -= DT * C.net * (1 + (t - C.netAt) / 60) * Math.max(.4, 1 + .2 * (n[1 - P.p] - n[P.p])); if (P.home.hp <= 0) this.end = 'net'; }
    const a = this.P[0].home.hp, b = this.P[1].home.hp; if (a <= 0 || b <= 0) { this.winner = a > b ? 0 : b > a ? 1 : this.R() < .5 ? 0 : 1; this.end ||= 'home'; }
    if (this.tick % 25 === 0) this.log.series.push([Math.round(t), this.worth(0), this.worth(1), this.P[0].money, this.P[1].money, this.P[0].earned, this.P[1].earned]);
    if (this.fx.length) this.fx = this.fx.filter(f => t - f.t < 1);
  }
  worth(p) { let s = this.P[p].money; for (const u of this.U) if (u.p === p) s += u.d.cost * u.hp / u.d.hp * (u.k === 'hauler' ? 1.5 : 1); for (const q of this.P[p].queue) s += q.k === 'works' ? 0 : this.K[q.k].cost; return Math.round(s); }
  produce(P) {
    const busy = {};
    for (const q of P.queue) {
      if (q.wait > 0) { q.wait -= DT; continue; } const at = this.byId.get(q.at); if (!at) { q.left = -1; continue; } const isHome = at.k === 'home';
      const n = busy[q.at] = (busy[q.at] || 0) + 1; if (n > (isHome ? this.C.slots : 1)) continue; q.left -= DT * (isHome ? 1 : this.C.postSlot); if (q.left > 0) continue;
      if (q.k === 'works') { P.tech = true; continue; } const a = this.R() * 6.283, u = this.add(P.p, q.k, at.x + Math.cos(a) * (at.d.r + 14), at.y + Math.sin(a) * (at.d.r + 14)); u.g = q.g; u.f = q.f; u.dust = false; if (isHome) P.known.set(u.id, { id: u.id, p: P.p, k: u.k, x: u.x, y: u.y, hp: 1, g: u.g, f: u.f, t: this.t, vx: 0, vy: 0, dep: false });
    }
    P.queue = P.queue.filter(q => q.left > 0);
  }
  near(x, y, r, fn) { const bw = this.bw, W = this.bW, x0 = Math.max(0, (x - r) / bw | 0), x1 = Math.min(W - 1, (x + r) / bw | 0), y0 = Math.max(0, (y - r) / bw | 0), y1 = Math.min(this.bH - 1, (y + r) / bw | 0), r2 = r * r;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const u of this.B[j * W + i]) { const d = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y); if (d <= r2 && u.hp > 0) fn(u, d); } }
  see() { // what each side sees now; the news of it goes home at c
    const t = this.t, rep = this.tick % (SEE * 2) === 0;
    for (const u of this.U) {
      const hid = (u.dust && t - u.shot > 1.5) || (u.k === 'eye' && u.still > 2); let s = false, ey = false;
      this.near(u.x, u.y, hid ? 80 : 420, (v, d) => { if (v.p !== u.p && (hid || d < v.d.sight * v.d.sight)) { s = true; if (v.k === 'eye') ey = true; } });
      u.seen = s; u.eyed = ey; if (!rep) continue;
      for (let p = 0; p < 2; p++) if (p === u.p || s) this.post(p, u.x, u.y, { id: u.id, p: u.p, k: u.k, x: u.x, y: u.y, hp: u.hp / u.d.hp, g: p === u.p ? u.g : -1, f: u.f, t, vx: u.vx, vy: u.vy, dep: u.dep >= 1, works: u.k === 'home' && (this.P[u.p].tech || this.P[u.p].queue.some(q => q.k === 'works')) });
    }
    if (rep) for (const P of this.P) { for (const g of P.groups) if (g.us.length) this.post(P.p, g.cx, g.cy, { grp: g.g, x: g.cx, y: g.cy, n: g.us.length, flee: g.flee > 0, fight: !!g.fight, o: g.o.type, t }); for (const f of this.F) if (f.post[P.p]) this.post(P.p, f.x, f.y, { ore: f.ore, fi: f.i }); }
    const k = Math.round(t / (DT * SEE));
    for (const P of this.P) { const a = P.box.get(k); if (!a) continue; P.box.delete(k); for (const m of a) {
      if (m.news) P.news.push(m); else if (m.dead) P.known.delete(m.id); else if (m.grp !== undefined) P.gknown[m.grp] = m; else if (m.fi !== undefined) P.ore[m.fi] = m.ore;
      else { const o = P.known.get(m.id); if (!o || o.t <= m.t) P.known.set(m.id, m); } } }
  }
  post(p, x, y, m, extra = 0) { const P = this.P[p], k = Math.floor((this.t + extra + dist(x, y, P.hx, P.hy) / this.C.c) / (DT * SEE)) + 1; let a = P.box.get(k); if (!a) P.box.set(k, a = []); a.push(m); }
  gone(u, news) { this.byId.delete(u.id); for (let p = 0; p < 2; p++) if (p === u.p || u.seen) { this.post(p, u.x, u.y, { id: u.id, dead: 1 }, DT * SEE); if (news) this.post(p, u.x, u.y, { news: u.k, p: u.p, x: u.x, y: u.y, t: this.t }); } }
  die(u) { if (u.conv) return this.gone(u, false); this.gone(u, true); this.fx.push({ t: this.t, x: u.x, y: u.y, die: 1, r: u.d.r }); this.P[u.p].lost += u.d.cost; this.P[1 - u.p].killed += u.d.cost; this.log.kills.push([Math.round(this.t), Math.round(u.x), Math.round(u.y), u.p, u.k, u.d.cost, u.by || '']); }
  refuge(p, x, y) { let b = null, bd = 1e9; for (const u of this.U) if (u.p === p && !u.d.sp) { const d = dist(u.x, u.y, x, y) - (u.k === 'home' ? 300 : 0); if (d < bd) { bd = d; b = u; } } return b; }
  // the group's anchor walks the path and waits for the slow. It leaves a fight only by the odds the player set (o.n).
  group(P, g) {
    const us = g.us, o = g.o; if (!us.length) { g.x = g.cx = P.hx; g.y = g.cy = P.hy; g.path = null; g.flee = 0; g.fight = false; return; }
    if (this.tick % 5 === g.g % 5 || !g.had) {
      let cx = 0, cy = 0, n = 0, sp = 999; const mean = () => { cx = cy = n = 0; sp = 999; for (const u of us) if (dist(u.x, u.y, g.x, g.y) < 320) { cx += u.x; cy += u.y; n++; sp = Math.min(sp, u.d.sp); } }; mean();
      if (!n) { let b = us[0], bd = 1e9; for (const u of us) { const d = dist(u.x, u.y, g.x, g.y); if (d < bd) { bd = d; b = u; } } g.x = b.x; g.y = b.y; g.path = null; mean(); }
      g.cx = cx / n; g.cy = cy / n; g.sp = sp; let mine = 0, th = 0, arm = 0;
      this.near(g.cx, g.cy, 420, (u, d) => { const w = power(u.k, u.hp / u.d.hp); if (u.p === P.p) mine += w; else if (u.seen) { th += w; if (d < 330 * 330) arm++; } });
      g.fight = arm > 0; g.guns = us.some(u => u.dep >= 1);
      if (g.flee > 0) { if (--g.flee <= 0) g.path = null; }
      else if (th > 0 && th > mine * o.n) { const r = this.refuge(P.p, g.cx, g.cy); if (r && dist(r.x, r.y, g.cx, g.cy) > 150) { g.flee = 10; g.x = g.cx; g.y = g.cy; g.path = this.path(g.x, g.y, r.x, r.y); this.post(P.p, g.cx, g.cy, { news: 'flee', g: g.g, p: P.p, x: g.cx, y: g.cy, t: this.t }); } }
    }
    g.had = true; let tx = o.x, ty = o.y;
    if (!g.flee && o.type === 'join') { const q = P.groups[o.to]; if (q.us.length) { tx = q.x; ty = q.y; if (dist(tx, ty, g.x, g.y) < 150) { for (const u of us) u.g = o.to; return; } } else { tx = P.hx; ty = P.hy; } }
    if (g.fight && !g.flee && o.type === 'hold') return;            // 'go' and 'raid' and 'join' keep walking
    if (!g.path || (o.type === 'join' && !g.flee && this.tick % 25 === 0)) g.path = this.path(g.x, g.y, tx, ty);
    if (dist(g.x, g.y, g.cx, g.cy) > (g.flee ? 220 : 90)) return;
    let mv = g.sp * DT * (this.inDust(g.x, g.y) ? .55 : 1);
    while (mv > 0 && g.path.length) { const q = g.path[0], d = dist(q[0], q[1], g.x, g.y); if (d <= mv) { g.x = q[0]; g.y = q[1]; g.path.shift(); mv -= d; } else { g.x += (q[0] - g.x) / d * mv; g.y += (q[1] - g.y) / d * mv; mv = 0; } }
  }
  move(u, x, y, stop = 4) {
    const dx = x - u.x, dy = y - u.y, d = Math.sqrt(dx * dx + dy * dy); if (d < stop) { u.vx = u.vy = 0; u.still += DT; return true; }
    if (u.dep > 0) { u.dep -= DT / u.d.pack; if (u.dep > 0) return false; u.dep = 0; }        // a deployed gun must pack first
    const m = Math.min(d, u.d.sp * DT * (u.dust ? .55 : 1)); u.vx = dx / d * m / DT; u.vy = dy / d * m / DT; u.x += dx / d * m; u.y += dy / d * m; u.still = 0; return false;
  }
  go(u, x, y, stop = 8) {
    if (dist(x, y, u.x, u.y) < 100) { u.path = null; return this.move(u, x, y, stop); }
    if (!u.path || !u.path.length || dist(u.px, u.py, x, y) > 80) { u.path = this.path(u.x, u.y, x, y); u.px = x; u.py = y; }
    const q = u.path[0]; if (dist(q[0], q[1], u.x, u.y) < 26) u.path.shift(); this.move(u, q[0], q[1], 1); return false; }
  cx(x) { return Math.max(10, Math.min(this.C.W - 10, x)); } cy(y) { return Math.max(10, Math.min(this.C.H - 10, y)); }
  slot(u, g) { const i = u.i, a = i * 2.4 + (u.p ? Math.PI : 0), r = 15 * Math.sqrt(i + .5); return this.move(u, this.cx(g.x + Math.cos(a) * r), this.cy(g.y + Math.sin(a) * r), 12); }
  away(u, e, m) { const d = dist(u.x, u.y, e.x, e.y) || 1; this.move(u, this.cx(u.x + (u.x - e.x) / d * m), this.cy(u.y + (u.y - e.y) / d * m), 1); }
  unit(u) {
    const k = u.k, d = u.d; u.cd -= DT;
    if (!d.sp) { if (this.tick % 5 === 0) this.near(u.x, u.y, 180, v => { if (v.p === u.p && v.d.sp && v.hp < v.d.hp && this.t - v.hitT > 4) v.hp = Math.min(v.d.hp, v.hp + (k === 'home' ? 8 : 4)); }); this.shoot(u); return; }
    if (k === 'hauler') return this.haul(u);
    const g = u.g >= 0 ? this.P[u.p].groups[u.g] : null;
    if (k === 'founder') { const f = this.F[u.f]; if (!f) return; const [x, y] = this.postXY(u.p, f); if (this.go(u, x, y, 14) && !f.post[0] && !f.post[1]) { u.st += DT; if (u.st > this.K.post.t) { const q = this.add(u.p, 'post', x, y); q.f = u.f; q.dust = false; f.post[u.p] = q; u.conv = 1; u.hp = 0; } } return; }
    if (k === 'eye') { if (!g) return; const alone = g.us.every(v => v.k === 'eye'); let fx = 0, fy = 0; if (u.still < 2) this.near(u.x, u.y, 200, (v, q) => { if (v.p !== u.p && v.d.dmg) { q = Math.sqrt(q) + 1; fx += (u.x - v.x) / q; fy += (u.y - v.y) / q; } });
      if (fx || fy) this.move(u, this.cx(u.x + fx * 90), this.cy(u.y + fy * 90), 1); else if (alone) this.go(u, g.o.x, g.o.y, 14); else if (dist(u.x, u.y, g.x, g.y) > 320) this.go(u, g.x, g.y); else this.slot(u, g); return; }
    if (!g) return;
    const far = dist(u.x, u.y, g.x, g.y);
    if (g.flee || g.o.type === 'go' || g.o.type === 'join') { u.tgt = null; if (far > 320) this.go(u, g.x, g.y); else if (this.slot(u, g) && k === 'gun') this.deploy(u); this.shoot(u); return; }
    const e = this.target(u, g);
    if (e) {
      const D = dist(e.x, e.y, u.x, u.y);
      if (k === 'gun') { const R = e.eyed ? d.range : d.blind; if (D > R - 6) { if (u.dep < 1 || far > 200) this.move(u, e.x, e.y); } else if (D < d.min && u.dep <= 0) this.away(u, e, 40); else this.deploy(u); this.shoot(u); return; }
      if (u.hp < d.hp * .3 && this.t - u.hitT < 2 && g.us.length > 2) { this.away(u, e, 50); this.shoot(u); return; }
      if (D > (e.k === 'gun' ? (k === 'raider' ? 30 : 85) : d.range * .92 + e.d.r)) { if (g.guns && dist(e.x, e.y, g.x, g.y) > 240) this.slot(u, g); else this.move(u, e.x, e.y); }   // do not run out from under dug-in guns
      else { u.still += DT; u.vx = u.vy = 0; } this.shoot(u); return;
    }
    if (far > 320) this.go(u, g.x, g.y); else if (this.slot(u, g) && k === 'gun') this.deploy(u);
    this.shoot(u);
  }
  deploy(u) { u.vx = u.vy = 0; u.still += DT; if (u.dep < 1) u.dep = Math.min(1, u.dep + DT / u.d.dep); }
  target(u, g) {
    if (u.tgt && (u.tgt.hp <= 0 || !u.tgt.seen || dist(u.tgt.x, u.tgt.y, u.x, u.y) > 480)) u.tgt = null;
    if ((this.tick + u.id) % 4) return u.tgt;
    const raid = g.o.type === 'raid', amb = g.o.type === 'ambush' && !g.fightOn, R = amb ? 110 : Math.max(raid ? 330 : 280, u.d.range + 20); let b = null, bs = 1e9;
    this.near(u.x, u.y, R, (e, q) => { if (e.p === u.p || !e.seen) return; const D = Math.sqrt(q); if (dist(e.x, e.y, g.x, g.y) > 430) return; if (u.d.min && D < u.d.min) return;
      let s = Math.max(0, D - u.d.range) * 1.2 + e.hp / e.d.hp * 40 + e.hp * .12;
      if (raid) { if (e.k === 'hauler' || e.k === 'founder') s -= 400; else if (!e.d.sp) s += 600; }
      else { if (!e.d.dmg) s += 120; if (!e.d.sp) s += 70; if (e.k === 'gun' && u.k === 'raider') s -= 200; if (u.k === 'gun' && e.k === 'raider') s += 60; }
      if (e === u.tgt) s -= 25; if (s < bs) { bs = s; b = e; } });
    if (amb && b) { g.fightOn = 1; } if (!g.fight) g.fightOn = 0;
    return u.tgt = b;
  }
  canHit(u, e) { if (!e || e.hp <= 0 || !e.seen) return false; const D = dist(e.x, e.y, u.x, u.y); return D - e.d.r <= (u.d.blind && !e.eyed ? u.d.blind : u.d.range) && D >= (u.d.min || 0); }
  shoot(u) {
    if (u.cd > 0 || !u.d.dmg || (u.d.dep && u.dep < 1)) return; let e = u.tgt; const g = u.g >= 0 ? this.P[u.p].groups[u.g] : null; if (g && g.o.type === 'ambush' && !g.fightOn) return;
    if (!this.canHit(u, e)) { e = null; let bs = 1e9; this.near(u.x, u.y, u.d.range + 34, v => { if (v.p !== u.p && this.canHit(u, v)) { const s = v.hp + (v.d.dmg ? 0 : 150); if (s < bs) { bs = s; e = v; } } }); }
    if (!e) return; u.cd = u.d.cd; u.shot = this.t; const cover = v => v.dust && dist(v.x, v.y, u.x, u.y) > 80 ? .6 : 1; // half hidden in dust: harder to hit from afar
    this.dmg(u, e, u.d.dmg * (e.k === 'hauler' && u.d.vsH || 1) * cover(e) * (.9 + this.R() * .2));
    if (u.d.splash) this.near(e.x, e.y, u.d.splash, v => { if (v !== e && v.p !== u.p) this.dmg(u, v, u.d.dmg * .5 * cover(v)); });
    this.fx.push({ t: this.t, x: u.x, y: u.y, x2: e.x, y2: e.y, k: u.k, p: u.p });
  }
  dmg(u, e, q) { e.pend = (e.pend || 0) + q; e.hitT = this.t; if (e.hp - e.pend <= 0 && !e.by) e.by = u.k; const key = (this.t / 60 | 0) + ':' + (e.x / 229 | 0) + ':' + (e.y / 206 | 0); this.log.heat.set(key, (this.log.heat.get(key) || 0) + q * e.d.cost / e.d.hp); }
  haul(u) {
    if ((this.tick + u.id) % 3 === 0) { let n = 0; this.near(u.x, u.y, 190, v => { if (v.p !== u.p && v.seen && v.d.dmg && v.d.sp) n++; }); if (n) u.scare = 4; }
    const P = this.P[u.p], f = this.F[u.f], post = f && f.post[u.p];
    if (u.scare > 0) { u.scare -= DT; const to = post && post.hp > 200 ? post : P.home, s = u.p ? 1 : -1; this.go(u, to.x + s * 28, to.y, 14); return; }
    if (!post) { this.go(u, P.hx, P.hy + 70, 40); return; }
    if (u.load) { if (this.go(u, post.x, post.y, 26)) { P.money += u.load; P.earned += u.load; u.load = 0; } return; }
    if (f.ore <= 0) { this.go(u, post.x, post.y, 34); return; }
    const a = u.id * 2.4; if (this.go(u, f.x + Math.cos(a) * 26, f.y + Math.sin(a) * 26, 9)) { u.st += DT; if (u.st > this.C.mine) { u.st = 0; u.load = Math.min(f.ore, this.C.load * f.rich); f.ore -= u.load; } }
  }
  collide() { for (const b of this.B) for (let i = 0; i < b.length; i++) { const u = b[i]; if (!u.d.sp || u.k === 'hauler') continue; for (let j = i + 1; j < b.length; j++) { const v = b[j]; if (!v.d.sp || v.k === 'hauler') continue; const dx = v.x - u.x, dy = v.y - u.y, m = u.d.r + v.d.r + 3, q = dx * dx + dy * dy; if (q < m * m) { const d = Math.sqrt(q) || .1, s = (m - d) * .3, a = q ? dx / d : 1, c = q ? dy / d : 0; if (!u.dep) { u.x -= a * s; u.y -= c * s; } if (!v.dep) { v.x += a * s; v.y += c * s; } } } u.x = this.cx(u.x); u.y = this.cy(u.y); } }
}
