// What all ways of man share: eyes and hands of the ordinary bot (js/bot/mind.js, view() only), and a discipline of their own:
//   1. nobody walks into a bigger body one after the other   2. home stars by single squads, the falling ones with the whole fist
//   3. a siege that is too big is let in, the army stands aside, and the last stand is the spring of the trap   4. a dead flagship is bought again
// At most 40 orders in any 60 s: 34 a minute, 6 at once, and a hard count on top. From thought to touch 0.4 s.
import { Mind, bindIfWorth, LEVELS, U, C, dist, near, int, mid, toward, worth, sec } from './sim.mjs';
export { U, C, dist, near, int, mid, toward, worth, sec };
export const sumOf = (l) => l.reduce((a, s) => a + worth(s), 0);
const BASE = { floor: 80, save: 0, quota: 99, trust: 0.5, bold: 1, from: 60, spite: 0, steal: 0.5, stand: 0.7, pledge: 12, road: 'dark', zone: 24, margin: 2, tug: 1, wings: 5, stormFrom: 370, ring: 0, odds: 0.5, heaveAt: 130, waves: 1, dump: 1, sit: 0, auto: 1.6, raidFrom: 200, far: 14, near: 0, arc: 0, lamp: 0, rich: 0, bind: 0.7, gang: 3, dare: 1.5, raidMix: { frigate: 2.4, lancer: 2, picket: 4 }, cover: 300, coverFrom: 60, spare: 0, lead: 3, seek: 360, trapTill: 300, lump: 13, slot: 'fight', wary: ['slow', 'fall'], mix: { frigate: 3, lancer: 3, picket: 2 }, first: [], stopPull: 75, handAt: 60 };

export class Hand extends Mind {
  constructor(o, P) {
    super({ faction: 'man', level: 4, persona: 'careful', opening: 'heavies', seed: o.seed, apm: 34, off: o.off || [] });
    this.P = { ...BASE, ...P, ...(globalThis.VARY || null) }; this.L = { ...LEVELS[4], apm: 34, burst: 6, delay: 8 }; this.free = false; this.chose = true; this.runs = false; this.opening = ''; this.persona = P.name; this.sentAt = [];
  }
  count(out, t) { this.sentAt = this.sentAt.filter((x) => x > t - 1200); const k = out.slice(0, Math.max(0, 40 - this.sentAt.length)); for (let i = 0; i < k.length; i++) this.sentAt.push(t); return k; }
  flush(t) { return this.inThink ? super.flush(t) : this.count(super.flush(t), t); }
  think(v, plan) { this.inThink = true; const out = super.think(v, plan); this.inThink = false; return this.count(out, v.tick); }
  settle() { this.thrown = !!this.rival && this.v.players[this.rival.owner].faction === 'fall'; this.push = false; this.hold = false; }
  mayPull(mass = 2, landed = false) {
    const { P, me } = this, l = me.lines || { used: 0, max: 2 }; if (l.used >= l.max || me.money < (mass >= 8 || landed ? 0 : mass * 10)) return false;
    if (this.tide) { if (this.t < sec(300)) return this.mass + mass <= P.quota; const B = me.bind, wind = B && P.bind && me.money > 40 * mass * (1 + 0.5 * B.used) + 60; return this.left > 10 + mass * 3 + (wind ? 9 : (this.v.tide.settle || 0) / 20) + (this.v.tide.on ? P.spare : 0); } // what can be wound tight for money may come later; else only what is bound before the first home tears
    if (this.v.sum && this.v.sum.etaLo < sec(P.stopPull)) return false; return this.mass + mass <= P.quota && this.left > P.floor;
  }
  // ---- the lever: pledge, the last star handed over, a new flagship. Nobody lets go by himself
  lever() {
    const { me, P, t, v, rival: r } = this, J = me.pledge; if (this.tide && P.bind) { const c = bindIfWorth(v, { worth: P.bind, keep: 160 }); if (c) this.want(93, c); }
    if (J && J.roads.length && !J.used && !J.next && this.mass >= Math.max(J.from, P.pledge) && t - (this.sworn || -999) > 240) { const q = (me.pulled || []).filter((x) => x.mass >= J.mass && !x.fling).sort((a, b) => a.mass - b.mass)[0]; if (q) this.want(71, { type: 'pledge', star: q.id, road: P.road }, () => { this.sworn = t; }); }
    const L0 = v.lastStar; if (r && L0 && (L0.owner === this.p || (this.thrown && P.dump)) && v.sum && v.sum.etaLo < sec(P.handAt) && t - this.lastFling > sec(4) && !(me.pulled || []).some((q) => q.fling)) { // whoever pulled last loses: give it away again
      const need = L0.owner !== this.p ? 99 : L0.left === undefined ? L0.mass : L0.left, own = (me.pulled || []).filter((x) => !x.pledged), q = own.filter((x) => x.mass >= need).sort((a, b) => a.mass - b.mass)[0] || own.sort((a, b) => b.mass - a.mass)[0]; if (q && me.money >= q.mass * 10) this.want(92, { type: 'fling', star: q.id, ...int(r) }, () => { this.lastFling = t; }); }
    if (!this.live.some((s) => s.unit === 'flagship') && !(me.queue || []).some((q) => q.unit === 'flagship') && t > 100 && me.money >= 150 && t - (this.crown || -999) > 400) this.want(78, { type: 'buy', unit: 'flagship' }, () => { this.crown = t; });
  }
  // ---- hands
  // against those who fall from the sky nobody stands close: a group goes in two or three wings 5 cells apart
  go(w, list, at, then, id, again = 200) {
    if (!(this.thrown && this.P.wings && list.length > 3 && id.indexOf('hang'))) { this.send(w, list, at, then, id, again); return; }
    const c = mid(list), a = dist(c, at) > 2 ? c : this.home, l = Math.sqrt((at.x - a.x) ** 2 + (at.y - a.y) ** 2) || 1, px = -(at.y - a.y) / l, py = (at.x - a.x) / l, off = (s) => (s.x - c.x) * px + (s.y - c.y) * py, L = list.slice().sort((x, y) => off(x) - off(y)), k = L.length > 7 ? 3 : 2, W = this.P.wings;
    for (let i = 0; i < k; i++) { const g = L.slice(Math.floor(i * L.length / k), Math.floor((i + 1) * L.length / k)), o = (i - (k - 1) / 2) * W * C; this.send(w - i * 0.01, g, { x: at.x + px * o, y: at.y + py * o }, then, id, again); }
  }
  // waiting: everybody has a place of his own, 4 cells from the next
  post(w, l, d) { const P = this.P;
    if (!(this.thrown && this.P.wings)) { this.go(w, l, this.front(d), 'fight', 'front', 700); return; }
    this.slots = this.slots || new Map(); const live = new Set(this.live.map((s) => s.id)); for (const id of this.slots.keys()) if (!live.has(id)) this.slots.delete(id); const used = new Set(this.slots.values());
    const R = Math.max(1, dist(this.home, { x: 0, y: 0 })), ux = -this.home.x / R / C, uy = -this.home.y / R / C; let n = 0;
    for (const s of l) { if (s.state === 'fight') continue; let k = this.slots.get(s.id); if (k === undefined) { k = 0; while (used.has(k)) k++; used.add(k); this.slots.set(s.id, k); } const A = P.arc ? [[0, 7], [0.62, 7], [-0.62, 7], [1.24, 7], [-1.24, 7], [0, 3], [1.5, 3.4], [-1.5, 3.4], [1.86, 7], [-1.86, 7], [2.5, 6.5], [-2.5, 6.5], [3.14, 5]][k % 13] : null, col = k % 5, row = Math.floor(k / 5), a = [0, 1, -1, 2, -2][col] * 4 + (row & 1) * 2, b = d - 1 + row * 4 - Math.abs(a) * 0.3, at = A ? { x: this.home.x + (ux * Math.cos(A[0]) - uy * Math.sin(A[0])) * A[1] * C, y: this.home.y + (uy * Math.cos(A[0]) + ux * Math.sin(A[0])) * A[1] * C } : { x: this.home.x + (ux * b - uy * a) * C, y: this.home.y + (uy * b + ux * a) * C }; if (dist(s, at) > 3 && n < 3) { n++; this.send(w - 5, [s], at, this.P.slot, 'slot' + k, 500); } }
  }
  send(w, list, at, then, id, again = 200) {
    const { t } = this, k = list.filter((s) => { const j = this.job(s); return !(j.sig === id && (t - j.at < again || near(s, at, 3))) && !(s.pending > 1); }); if (!k.length) return;
    const cmd = { type: 'move', ...int(at), then }; if (k.length > 1) cmd.squads = k.map((s) => s.id); else cmd.squad = k[0].id;
    this.want(w, cmd, () => { for (const s of k) { const j = this.job(s); j.sig = id; j.at = t; j.rope = 0; } });
  }
  // two small stars for a minute of light over our house: lancers shoot 2 cells further in it
  lampHome() { const { me, t, P } = this; if (!P.lamp || t < sec(P.lamp) || t < (me.lampAt || 0) || t - (this.lit || -9999) < sec(20)) return; const f = this.lump(this.home, 14), n = this.live.filter((s) => s.unit === 'lancer' && dist(s, this.home) < 13).length; if (f && f.f > 280 && n >= 2 && (me.pulled || []).filter((q) => q.kind === 'iron' && !q.fling && !q.pledged).length >= 2) this.want(93, { type: 'ignite', ...int(this.front(2)) }, () => { this.lit = t; }); }
  screens() { this.lampHome(); for (const s of this.live) if (s.unit === 'frigate' && !s.cd && (this.v.flying || []).some((q) => q.owner !== this.p && near({ x: q.x + q.vx / 16 * 25, y: q.y + q.vy / 16 * 25 }, s, 4))) this.want(88, { type: 'ability', squad: s.id }); }
  rallyAt(p) { const { me, t } = this; if ((!me.rally || dist(me.rally, p) > 5) && t - (this.rallied === undefined ? -999 : this.rallied) > 200) this.want(48, { type: 'rally', ...int(p) }, () => { this.rallied = t; }); }
  escort(on) { if (!!this.me.escort !== on && this.t > 20 && this.t - (this.esc || -999) > 100) this.want(50, { type: 'escort', on }, () => { this.esc = this.t; }); }
  lines() { const l = this.live; return { flag: l.find((s) => s.unit === 'flagship'), tugs: l.filter((s) => s.unit === 'tug'), team: l.filter((s) => s.unit !== 'tug' && s.unit !== 'flagship') }; }
  front(d = 5) { return toward(this.home, { x: 0, y: 0 }, d); }
  bodyAt(at, r, age = 220) { const l = [...this.foes.values()].filter((f) => f.owner !== this.p && this.t - f.at < age && near(this.where(f), at, r)); return l.length ? { ...mid(l.map((f) => this.where(f))), f: sumOf(l), n: l.length } : null; }
  // those who fall from the sky lie about in lumps: the middle of them all is nowhere. The lump that matters, and the sum of all
  lump(at, r, age = 180) {
    const l = [...this.foes.values()].filter((f) => f.owner !== this.p && this.t - f.at < age && near(this.where(f), at, r)); if (!l.length) return null; let b = null, bv = -1e9;
    for (const f of l) { const g = l.filter((q) => near(q, f, 5)), k = sumOf(g) - dist(f, at) * 8 + (f.state === 'hook' ? 60 : 0); if (k > bv) { bv = k; b = g; } } return { ...mid(b.map((f) => this.where(f))), f: sumOf(l), n: l.length };
  }
  // ---- stars. Single squads only where nobody of theirs is near and home is not far; the ropes are let go before a body arrives
  gather(team, zone = this.P.zone) {
    const { home } = this, tug0 = this.lines().tugs; for (const s of this.live) if (s.unit !== 'flagship' && this.rope(s)) { const f = this.foeAt(s, 9, 160), o = this.ourAt(s, 7); if (f > 60 && o < f * 0.7) this.go(89, [s], this.front(3), 'back', 'letgo' + (this.t / 200 | 0)); }
    // the net: four land in one order on a rope that is a third done, but only where they count more than stands within 8 cells. So no lonely rope: the army stands by, or nobody pulls
    const cover = (q) => !this.thrown || !this.P.cover || this.t < sec(this.P.coverFrom) || this.lines().team.concat(this.lines().flag || []).reduce((a, s) => a + (near(s, q, 8) && !this.rope(s) ? worth(s) : 0), 0) > this.P.cover;
    const ok = (q) => cover(q) && dist(q, home) < zone && this.foeAt(q, 12, 300) < 50 && !(this.rival && dist(q, this.rival) < dist(q, home) + this.P.margin), tugs = tug0.filter((s) => !this.rope(s));
    const b = (tugs.length && this.pickStar(tugs, 40, (q) => ok(q) && !q.land)) || this.pickStar(team.filter((s) => s.state !== 'fight'), 40, (q, s) => ok(q) && (!q.land || s.unit !== 'picket' || this.mass > 20)); // the kind that hauls a fallen star is the kind that comes with it
    if (b) { this.pull(82, b); return team.filter((s) => s !== b.s); }
    const idle = tugs.filter((s) => dist(s, home) > 7); if (idle.length) this.go(41, idle, this.front(3), 'back', 'mend', 400); return team;
  }
  // the next fallen or falling star the fist can be at in time and is strong enough for
  prize(c, my, speed = 2.6) {
    const { t, home, rival } = this; let b = null, bv = 0; if (!this.mayPull(6, true)) return null;
    for (const q of this.drops.concat(this.stars.filter((x) => (x.land || (this.thrown && this.P.cover && this.t > sec(this.P.coverFrom) && dist(x, home) < this.P.zone && this.mayPull(x.mass))) && x.by !== this.p))) {
      const d = dist(q, c), wait = q.drop ? (q.land - t) / 20 : 0; if (wait > d / speed + 6) continue; const f = this.foeAt(q, 11, 240); if (f > my * 0.85) continue; if (rival && dist(q, home) > dist(q, rival) + 14 || (this.thrown && this.P.near && dist(q, home) > this.P.near)) continue;
      const k = 14 + q.mass * 2.5 - d * 0.5 - f * 0.02; if (k > bv) { bv = k; b = q; }
    } return b;
  }
  haul(team, q) { if (q.drop || q.by === this.p || q.sent) return team; const l = team.filter((s) => dist(s, q) < 9 && !this.rope(s)), o = { frigate: 3, lancer: 2, picket: 1 }, s = l.sort((a, b) => (o[b.unit] || 0) * (b.hp / b.hpMax) - (o[a.unit] || 0) * (a.hp / a.hpMax))[0]; if (!s || this.foeAt(q, 7) > this.ourAt(q, 9)) return team; if (this.t - (this.asked.get(q.id) || -999) > 200) this.pull(83, { q, s }); return team.filter((x) => x !== s); }
  // a rope in the open is bait: against landings the others stand round it, 5 cells off and apart, not beside it
  sentry(w, l, q) {
    const N = Math.min(3, Math.max(1, Math.floor(l.length / 2) || 1)), a0 = { x: this.home.x - q.x, y: this.home.y - q.y }, d = Math.sqrt(a0.x ** 2 + a0.y ** 2) || 1, K = [[1, 0], [-0.5, 0.866], [-0.5, -0.866]].slice(0, N).map(([c, s]) => ({ x: q.x + (a0.x * c - a0.y * s) / d * this.P.ring * C, y: q.y + (a0.x * s + a0.y * c) / d * this.P.ring * C })), left = l.filter((s) => s.state !== 'fight');
    K.forEach((at, i) => { left.sort((x, y) => dist(x, at) - dist(y, at)); const g = left.splice(0, i === N - 1 ? 99 : Math.ceil(l.length / N)); if (g.length) this.send(w - i * 0.01, g, at, 'fight', 'ring' + q.id + '-' + i, 500); });
  }
  // the last minutes: a star that lies on the field, thrown out, pays for a pull of ours and is gone for him as well
  throwField(l) {
    if (!this.thrown || !this.P.heaveAt || !this.v.sum || this.v.sum.etaLo > sec(this.P.heaveAt)) return l; const L = this.me.lines || { used: 0, max: 2 }; if (L.used >= L.max) return l; let b = null, bv = 0;
    for (const q of this.stars) { if (!q.land || (q.state === 'winched' && q.by === this.p) || q.sent || this.t - (this.asked.get(q.id) || -999) < 200) continue; for (const s of l) { if (this.rope(s) || s.state === 'fight' || dist(s, q) > 22 || this.foeAt(q, 8, 240) > sumOf(l) * 0.7) continue; const k = 30 + q.mass * 2 - dist(s, q); if (k > bv) { bv = k; b = { q, s }; } } }
    if (!b) return l; const q = b.q, k = 60 * C / (Math.sqrt(q.x * q.x + q.y * q.y) || 1); this.want(85, { type: 'fling', star: q.id, squad: b.s.id, x: Math.round(q.x * k), y: Math.round(q.y * k) }, () => { this.asked.set(q.id, this.t); const j = this.job(b.s); j.rope = q.id; j.ropeAt = this.t; j.sig = 'heave'; }); return l.filter((s) => s !== b.s);
  }
  // they have come down at one of our ropes: everybody who is free goes there at once
  rescue(l) {
    if (!this.thrown || !this.P.cover) return false; let b = null, bv = 40; for (const q of this.stars) if (q.state === 'winched' && q.by === this.p) { const f = this.foeAt(q, 6, 120); if (f > bv) { bv = f; b = q; } } if (!b) return false;
    const g = l.filter((s) => dist(s, b) < 26); if (sumOf(g) < bv * 0.6) return false; const x = this.lump(b, 7) || b; this.go(87, g, x, g.length > 1 ? 'surround' : 'fight', 'rescue' + b.id + (this.t / 140 | 0), 140); return true;
  }
  // ---- the fist: together, in steps; home when the other one is bigger
  march(w, l, at, id, then = 'surround') {
    const c = mid(l), hot = this.foeAt(c, 9, 160) > 0, d = dist(c, at), late = l.filter((s) => dist(s, c) > (this.thrown ? 10 : 6.5) && s.state !== 'fight');
    if (!hot && l.length > 2 && d > 9 && sumOf(late) > sumOf(l) * 0.25) { this.go(w, l, c, 'fight', 'join' + id + (this.t / 160 | 0), 160); return; }
    const to = d > 12 && !hot ? toward(c, at, 9) : at; this.go(w, l, to, l.length > 1 ? then : 'fight', id + (d > 12 && !hot ? 's' + Math.round(d / 6) : 'x') + (this.t / 260 | 0), 200);
  }
  tooBig(l, k = 1.25) { const f = this.foeAt(mid(l), 12, 170); return f > 160 && f > sumOf(l) * k; }
  fallBack(w, l) { this.go(w, l.filter((s) => dist(s, this.home) > 6), this.front(3), 'back', 'home' + (this.t / 260 | 0), 260); }
  // his home: beside it the hooks hang by themselves; whoever defends it is fought first
  // whoever is new at home must not pull the middle of the army back: he waits until three can go after the others together
  storm(w, l) {
    if (this.thrown && this.P.waves && l.length > 2) { let k = null, bv = -1; for (const s of l) { const o = this.ourAt(s, 9) - dist(s, this.rival) * 2; if (o > bv) { bv = o; k = s; } }
      if (k) { const main = l.filter((s) => near(s, k, 13)), rest = l.filter((s) => !main.includes(s)); if (rest.length > 2 && sumOf(rest) > 260) { const g = rest.filter((s) => near(s, rest[0], 14)); if (g.length > 2) this.march(w - 2, g, toward(this.rival, mid(g), 9), 'wave'); } if (main.length) l = main; } }
    this.assault(w, l);
  }
  assault(w, l) {
    const { t, rival: r, v } = this, c = mid(l), my = sumOf(l), g = this.foeAt(r, 10, 200), d = dist(c, r); this.escort(true); this.stormAt = t;
    const S = (v.stands || []).find((q) => q.owner === r.owner), wild = S && S.until > t + 20, loaded = !S && ((v.players[r.owner] || {}).mass || 0) >= 10 && (this.P.wary === undefined || this.P.wary.includes(v.players[r.owner].faction)); // has he still a last stand in hand?
    if (wild && (this.P.wary === undefined || this.P.wary.includes(v.players[r.owner].faction)) && d < 24 && r.grip > r.gripMax * 0.15 && my < this.foePower(r.owner) * 2.5) { this.go(96, l, toward(r, this.home, Math.min(24, dist(r, this.home) - 5)), 'back', 'evade' + S.at, 300); return; } // twenty-five seconds of blows half as hard again: not with us
    if (d > 13) { this.march(w, l, toward(r, c, loaded ? 9 : 4), 'storm'); return; }
    if (g > my * 0.7) { this.go(w, l, this.bodyAt(r, 10, 160) || r, 'surround', 'break' + (t / 200 | 0), 200); return; }
    let hang = l; if (loaded && l.length > 4) { // three hang on, the others stand outside the blow of his stars and still count as besiegers
      const old = l.filter((s) => near(s, r, 4.8)).slice(0, 3), more = l.filter((s) => !old.includes(s) && s.hp > s.hpMax * 0.5).sort((x, y) => U(x.unit).cost - U(y.unit).cost || dist(x, r) - dist(y, r)); hang = old.concat(more).slice(0, 3);
      const rest = l.filter((s) => !hang.includes(s) && (near(s, r, 7.6) || dist(s, r) > 10)); if (rest.length) this.go(w, rest, toward(r, c, 8.8), 'hold', 'ring' + (t / 300 | 0), 300); }
    this.go(w + 1, hang.filter((s) => !near(s, r, 4.6)), toward(r, c, 2.5), g < my * 0.12 ? 'ignore' : 'fight', 'hang' + (t / 240 | 0), 240);
  }
  // still at it: near his home and not clearly beaten there
  storming(l) { const r = this.rival; if (!r || this.t - (this.stormAt === undefined ? -999 : this.stormAt) > 60) return false; const c = mid(l), d = dist(c, r); return sumOf(l) > this.foeAt(c, 11, 170) * (d < 14 ? 0.75 : 1) && (d < 22 || this.foePower(r.owner) < this.power); }
  // the first throw of the match goes to our core: everybody home, 4 cells apart, and shoot at whoever lands. True as long as that is the business of the day
  dived(all) {
    const { t, v, home } = this; if (!this.thrown || t > sec(70)) return false; const up = (v.flying || []).filter((q) => q.owner !== this.p && q.unit !== 'star' && (home.x - q.x) * q.vx + (home.y - q.y) * q.vy > 0.9 * dist(q, home) * C * Math.sqrt(q.vx * q.vx + q.vy * q.vy));
    if (up.length >= 3 && t < sec(40)) this.alarm = t; if (this.alarm === undefined) return false; const b = this.bodyAt(home, 12, 160);
    if (!b && t - this.alarm > sec(16)) return false; this.escort(false); this.rallyAt(this.front(3));
    if (b && b.f > 60) this.go(95, all, b, all.length > 1 ? 'surround' : 'fight', 'dived' + (t / 120 | 0), 120); else all.forEach((s, i) => { const a = i - (all.length - 1) / 2, R = Math.max(1, dist(home, { x: 0, y: 0 })), at = { x: home.x - home.x / R * 3 - home.y / R * a * 4.5, y: home.y - home.y / R * 3 + home.x / R * a * 4.5 }; if (dist(s, at) > 2) this.send(95, [s], at, 'fight', 'brace' + i, 300); });
    return true;
  }
  // the tide: whose home tears first has lost, and from 6:30 on nothing mends. +1 = ours lasts longer: stay whole and near; -1 = his does: go and hang on; 0 = too early
  clock() { const T = this.v.tide; if (!T || this.t < sec(this.P.seek) || !this.rival) return 0; const d = (T.mine - T.his) / 20; this.side1 = this.side1 === undefined ? (d > 0 ? 1 : -1) : d > this.P.lead ? 1 : d < 0 ? -1 : this.side1; return this.side1; }
  // hooks for the tide: once it runs (and a little before) nothing mends, and three hooks for ten seconds are worth forty of mass. Pickets in threes, round the side, lights out if they can;
  // they do not come back. Money is there for more. Returns who is on that errand
  raid(team) {
    const { t, rival: r, P, me } = this, full = P.rich && t > sec(95) && me.money > P.rich && (me.used || 0) > me.cap - 130; if (full) this.early = true; if (!P.raidFrom || !r || (t < sec(P.raidFrom) && !this.early)) return []; const p = team.filter((s) => s.unit === 'picket' && !this.rope(s)); this.party = (this.party || []).filter((id) => p.some((s) => s.id === id)); const out = p.filter((s) => this.party.includes(s.id)), wait = p.filter((s) => !this.party.includes(s.id) && s.hp > s.hpMax * 0.6);
    if (wait.length >= P.gang) { for (const s of wait.slice(0, P.gang + 1)) { this.party.push(s.id); out.push(s); } this.flank = -(this.flank || 1); }
    const R = Math.max(1, dist(r, { x: 0, y: 0 })), px = -r.y / R / C, py = r.x / R / C;
    const go = out.filter((s) => !near(s, r, 4.4)), far = [], in_ = []; for (const s of go) { const j = this.job(s); if (j.side0 === undefined) j.side0 = this.flank; const W = { x: r.x + px * j.side0 * 15 * C, y: r.y + py * j.side0 * 15 * C }; if (!j.round && dist(s, W) < 5) j.round = true; (j.round || dist(s, r) < 13 ? in_ : far).push(s); }
    for (const sd of [1, -1]) { const g = far.filter((s) => this.job(s).side0 === sd); if (g.length) this.send(80, g, { x: r.x + px * sd * 15 * C, y: r.y + py * sd * 15 * C }, 'ignore', 'round' + (t / 400 | 0), 400); }
    const f = this.foeAt(r, 8, 200); if (in_.length && (f < sumOf(in_) * P.dare || in_.some((s) => dist(s, r) < 9))) this.send(84, in_, toward(r, mid(in_), 2.4), 'ignore', 'hook' + (t / 300 | 0), 300); return out;
  }
  // ---- home. Returns true while it needs everybody
  citadel(all) {
    const { home, me, t, P } = this, wide = Math.min(20, Math.max(14, dist(home, { x: 0, y: 0 }) * 0.6)), b = this.thrown && this.P.lump ? this.lump(home, this.P.lump) : this.bodyAt(home, wide), every = this.thrown ? 240 : 160, f = b ? b.f : 0, my = sumOf(all.filter((s) => dist(s, home) < 18)), share = home.grip / home.gripMax, fury = me.stood && t - me.stood < 500;
    if (me.canStand && f > 150 && (home.slip || f > my * 0.6 || share < 0.5) && this.mass >= 8) { this.want(99, { type: 'stand' }); this.go(98, all, b, 'fight', 'spring', 120); this.trap = null; return true; }
    if (fury && b) { this.go(95, all, b, 'surround', 'fury' + (t / 120 | 0), 120); this.rallyAt(this.front(4)); return true; }
    if (!b || f < 60) { this.trap = null; return false; }
    if (this.thrown && P.auto && t > sec(70)) { // everybody has his place, 4 cells from the next, and shoots at what comes down near it. Ordered together they would only be one target. Orders are for whoever hangs on the core
      const hk = (home.hooks || []).map((h) => this.foes.get(h.squad)).filter(Boolean), x = hk.length ? { ...mid(hk), f: sumOf(hk) } : null; if (!x) { this.trap = null; this.post(88, all, 5); return f > sumOf(all) * 0.5; }
      const g = []; let k = 0; for (const s of all.slice().sort((a, b) => dist(a, x) - dist(b, x))) { if (k > Math.max(f, x.f) * P.auto) break; if (dist(s, x) > 20) continue; g.push(s); k += worth(s); }
      if (g.length) { this.send(92, g, x, g.length > 1 ? 'surround' : 'fight', 'cut' + (t / 160 | 0), 160); this.busy = new Set(g.map((s) => s.id)); } return f > sumOf(all) * 0.5; }
    if (f < sumOf(all) * 0.45) { const g = []; let k = 0; for (const s of all.slice().sort((x, y) => dist(x, b) - dist(y, b))) { if (k > f * 1.7) break; if (dist(s, b) > 24) continue; g.push(s); k += worth(s); } if (g.length) { this.go(86, g, b, g.length > 1 ? 'surround' : 'fight', 'guard' + (t / every | 0), every); this.busy = new Set(g.map((s) => s.id)); } return false; }
    const canTrap = !me.stood && this.mass >= 16 && (!this.tide || t < sec(P.trapTill)) && dist(b, home) < 15 && !P.noTrap;
    if (this.trap || (canTrap && f > my * 1.15)) { // too big: let them hang on, stand aside, come back when the core can take its last stand
      if (!this.trap) { const R = Math.max(1, dist(home, { x: 0, y: 0 })), px = -home.y / R / C, py = home.x / R / C, off = (b.x - home.x) * px + (b.y - home.y) * py; this.trap = { px, py, side: off > 0 ? -1 : 1, at: t }; }
      const T = this.trap, W = { x: home.x + T.px * T.side * 12 * C, y: home.y + T.py * T.side * 12 * C }; this.rallyAt(W);
      if (me.stood || t - T.at > sec(50) || this.foeAt(W, 6, 160) > f * 0.5) { this.trap = null; this.go(90, all, b, 'surround', 'must' + (t / 160 | 0), 160); return true; }
      this.saving = share > 0.7; if (share < 0.8) this.go(91, all, toward(home, W, 7), 'hold', 'edge', 200); else this.go(91, all, W, 'ignore', 'aside', 200); this.escort(false); const F = this.lines().flag; if (F && dist(F, W) > 4) this.go(87, [F], W, 'ignore', 'aside', 200); return true;
    }
    const close = dist(b, home) < 9; this.go(90, all, close ? b : this.front(4), close ? 'surround' : 'hold', 'wall' + (t / every | 0) + close, every); return true;
  }
  want(w, cmd, tag, at) { super.want(cmd.type === 'buy' && this.me.money > 260 ? 94 : w, cmd, tag, at); }
  shop(mix = this.thrown && this.P.fallMix ? this.P.fallMix[this.P.raidFrom && this.t > sec(this.P.raidFrom - 25) ? 1 : 0] : this.P.raidFrom && (this.early || this.t > sec(this.P.raidFrom - 25)) ? this.P.raidMix : this.P.mix) { if (this.thrown && this.t < sec(60)) { this.buy({ frigate: 4, picket: 2, lancer: 1 }, ['frigate', 'frigate']); return; } if (this.trap && this.saving) return; const tugs = this.lines().tugs.length + (this.me.queue || []).filter((q) => q.unit === 'tug').length; this.buy({ ...mix, tug: tugs < this.P.tug && this.t < sec(200) && this.t > sec(25) ? 2.2 : 0 }, this.P.first); }
  free_(l) { const B = this.busy || new Set(); return l.filter((s) => !B.has(s.id) && !this.rope(s)); }
  won() { if (this.thrown && this.t < sec(this.P.stormFrom)) return false; return this.rival && this.power > 300 && this.foePower(this.rival.owner) < this.power * this.P.odds && this.t > sec(90); } // he is beaten and has not bought himself new squads yet
}
export const bot = (P, plan) => (o = {}) => { const m = new Hand(o, P); return { due: (t) => m.due(t), flush: (t) => m.flush(t), think: (v) => m.think(v, (q) => { q.busy = null; if (q.live.length) plan(q); else q.shop(); }), persona: P.name, opening: P.name, style: P.name, level: 4, faction: 'man', debug: () => m }; };
