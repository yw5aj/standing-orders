// Deaths. In vacuum there is no fireball and no smoke: a flash, light on everything near, and pieces on straight lines that never slow down.
// Beats in milliseconds after the event, the same as the sound's (docs/RENDER.md): the picture dims just before a heavy hit, then burns.
import { BK, DK, SK, ss, mix } from './stage.js';
const TAU = Math.PI * 2, WHITE = [1, .97, .92], XRAY = [.62, .80, 1.25], clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const SIG = { // each people breaks in its own way
  man: { flash: [1, .90, .74], hot: 0, light: [1, .82, .58] }, slow: { flash: [.72, 1, .92], hot: 1, light: [.45, 1, .82] }, fall: { flash: XRAY, hot: 2, light: [.62, .74, 1.2] },
};
export class Blasts {
  constructor(st) { this.st = st; this.clear(); this.calm = false; }
  clear() { this.near = []; this.lights = []; this.darks = []; this.kicks = []; this.whips = []; this.lens = []; this.full = []; this.push = []; }
  get n() { return [.5, .8, 1][this.st.tier]; }
  /** No more than three big flashes a second, whatever happens; with `calm` they are a quarter as bright. Returns how much of one is allowed now. */
  allow(t) { const F = this.full = this.full.filter(q => q > t - 1); if (F.length >= 3) return .22; F.push(t); return this.calm ? .25 : 1; }
  small() { return this.calm ? .35 : 1; }
  light(t, x, y, z, c, p, range, life) { this.lights.push({ t, x, y, z, c, p: p * this.small(), r: range, life }); if (this.lights.length > 24) this.lights.shift(); }
  dark(t, len, k = .5) { if (!this.calm) this.darks.push({ t, len, k }); }
  kick(t, x, z, k) { if (!this.calm) this.kicks.push({ t, x, z, k }); }
  /** The flash itself: two frames at full, gone in a tenth of a second. */
flash(t, x, y, z, s, c, a, lens = false) { const k = this.small(), q = this.st.rnd(), P = o => this.st.part({ t0: t, x, y, z, near: .8, q, ...o }); P({ k: SK.burst, s: s * 3.0, c, a: a * 5.5 * k, life: .17, hold: .035 }); P({ k: SK.glow, s: s * .45, c: WHITE, a: a * 8 * k, life: .10, hold: .035 }); P({ k: SK.glow, s: s * 5.5, c: [c[0], c[1] * .82, c[2] * .66 + (c[2] > 1 ? .5 : 0)], a: a * .55 * k, life: .26, hold: .035, back: lens }); }
  /** Pieces: straight, for ever, cooling. hot 0 metal, 1 crystal, 2 drops. */
  pieces(t, x, y, z, n, v, life, hot, w = .055, dir = null, spread = TAU) { const st = this.st; for (let i = 0, N = Math.max(2, Math.round(n * this.n)); i < N; i++) { const a = dir === null ? st.rnd() * TAU : dir + (st.rnd() - .5) * spread, q = v * (.22 + 1.1 * st.rnd() ** 1.7), e = (st.rnd() - .45) * .8; st.part({ t0: t, x, y, z, vx: Math.cos(a) * q, vy: e * q, vz: Math.sin(a) * q, cool: hot + 1, s: w * (.6 + st.rnd()), streak: .075, life: life * (.55 + .95 * st.rnd()), a: 1.25 }); } }
  /** Big pieces that turn: hull, crystal, drops. They are real bodies and take the light of the flash. */
  chunks(t, f, x, y, z, n, v, s, col, dir = null, spread = TAU) { const st = this.st; for (let i = 0, N = Math.max(1, Math.round(n * this.n)); i < N; i++) { const a = dir === null ? (i / N + st.rnd() * .2) * TAU : dir + (st.rnd() - .5) * spread, q = v * (.4 + .9 * st.rnd()); st.part({ t0: t, x, y, z, vx: Math.cos(a) * q, vy: (st.rnd() - .4) * q * .35, vz: Math.sin(a) * q, chunk: f === 'man' ? 'man_chunk' : f === 'slow' ? 'crystal' : 'fall_stone', s: s * (.6 + .7 * st.rnd()) * (f === 'fall' ? .8 : f === 'slow' ? .5 : 1), w1: (st.rnd() - .5) * 14, w2: (st.rnd() - .5) * 11, q: st.rnd() * 6, c: col, life: 2.6 + 2.4 * st.rnd() }); } }
  shell(t, x, y, z, r, c, a, life = .34) { this.st.part({ t0: t, x, y, z, k: SK.shell, s: r, c, a, life, near: .5 }); }
  /** What stays: chips that turn and catch the light for ten seconds. */
  chips(t, x, y, z, n, v, c) { const st = this.st; for (let i = 0, N = Math.round(n * this.n); i < N; i++) { const a = st.rnd() * TAU, q = v * (.2 + st.rnd()); st.part({ t0: t, x, y, z, vx: Math.cos(a) * q, vy: (st.rnd() - .5) * q * .5, vz: Math.sin(a) * q, glint: 2 + st.rnd() * 5, q: st.rnd() * 6, k: SK.spark, s: .10, c, a: 1.5, life: 6 + 5 * st.rnd() }); } }

  // ---------------------------------------------------------------- one ship
  ship(t, f, x, y, z, s, col, vx = 0, vz = 0) {
    const S = SIG[f], st = this.st; this.near = (this.near || []).filter(q => q > t - .5); const m = 1 / (1 + .30 * this.near.length); this.near.push(t); /* many at once: more pieces, not more white */ this.flash(t, x, y, z, 1.25 * s + .5, S.flash, .9 * m); this.light(t, x, y + .6, z, S.light, 5.5, 4.5, .22); this.shell(t, x, y, z, 2.3 * s + .8, S.flash, 1.1);
    if (f === 'man') { this.pieces(t, x, y, z, 30, 11, 1.0, 0, .06); this.chunks(t, f, x, y, z, 2, 3.2, .26, col); this.chips(t, x, y, z, 3, .9, [.9, .84, .74]); // the drive tears loose and cooks off a beat later
      const a = st.rnd() * TAU, d = .26 + .22 * st.rnd(), q = 4.5; st.part({ t0: t, x, y, z, vx: Math.cos(a) * q, vz: Math.sin(a) * q, k: SK.glow, s: .8, c: [1, .62, .28], a: 1.6, life: d + .02, hold: d }); const X = x + Math.cos(a) * q * d, Z = z + Math.sin(a) * q * d; this.flash(t + d, X, y, Z, .8 * s, [1, .72, .42], .55); this.light(t + d, X, y + .5, Z, [1, .62, .3], 2.4, 3, .16); this.pieces(t + d, X, y, Z, 9, 7, .6, 0, .045); }
    else if (f === 'slow') { this.pieces(t, x, y, z, 22, 8, 1.2, 1, .06); this.chunks(t, f, x, y, z, 3, 2.6, .22 * s, col); this.chips(t, x, y, z, 4, .7, [.6, 1, .9]); }
    else { this.pieces(t, x, y, z, 34, 13, .8, 2, .055); this.chunks(t, f, x, y, z, 2, 4, .22, col); st.part({ t0: t, x, y: 0, z, mark: DK.shock, s: 2.4 * s + .6, c: col, a: .9, life: .35 }); }
  }
  /** A heavy one, or the last of a squad: dark 60, hit, held 50, then it comes apart; second burst at `two`. */
  heavy(t, f, x, y, z, s, col, two = .21) {
    const S = SIG[f], h = t + .06, b = h + .05, st = this.st, k = this.allow(h); this.dark(t, .06, .62); st.part({ t0: t, x, y, z, k: SK.glow, s: 3.2 * s, s1: .3, c: S.flash, a: 1.2, life: .07, hold: .07 });
    this.flash(h, x, y, z, 2.7 * s + .6, S.flash, 1.2 * k); this.light(h, x, y + 1, z, S.light, 11, 9, .34); this.shell(b, x, y, z, 5.2 * s + 1, S.flash, 1.5, .42); this.kick(h, x, z, .55 * s); this.shove(h, x, z, 4.5, 2.2);
    this.pieces(b, x, y, z, 56, 16, 1.25, S.hot, .075); this.pieces(b, x, y, z, 14, 5, 2.2, S.hot, .12); this.chunks(b, f, x, y, z, 5, 4.2, .46 * s, col); this.chips(b, x, y, z, 11, 1.1, f === 'slow' ? [.6, 1, .9] : f === 'fall' ? [.8, .82, 1.2] : [1, .92, .8]);
    const a = st.rnd() * TAU, X = x + Math.cos(a) * .8 * s, Z = z + Math.sin(a) * .8 * s, w = t + two; this.flash(w, X, y, Z, 1.7 * s, S.flash, .75 * k); this.light(w, X, y + .8, Z, S.light, 6, 6, .24); this.pieces(w, X, y, Z, 20, 10, 1, S.hot, .06); this.shell(w, X, y, Z, 3.4 * s, S.flash, .9);
    for (let i = 0; i < 3; i++) { const q = w + .16 + i * .17 + st.rnd() * .06, c = st.rnd() * TAU, r = 1 + i * .9; this.flash(q, x + Math.cos(c) * r, y, z + Math.sin(c) * r, .55, S.flash, .5); this.pieces(q, x + Math.cos(c) * r, y, z + Math.sin(c) * r, 5, 6, .5, S.hot, .045); }
  }

  // ---------------------------------------------------------------- the Slow: light runs along the threads, then node after node
  net(t, P, col, snaps = [0, .07, .13, .18], burst = .24) { const n = P.length, mx = P.reduce((a, p) => a + p.x, 0) / (n || 1), mz = P.reduce((a, p) => a + p.z, 0) / (n || 1); snaps.forEach((d, i) => { const p = P[i % Math.max(1, n)] || { x: mx, z: mz }, a = (i * 2.4) + .5, q = { x: p.x + Math.cos(a) * 3.2, z: p.z + Math.sin(a) * 3.2 }; this.whip(t + d, p, q, col); this.flash(t + d, (p.x + q.x) / 2, .3, (p.z + q.z) / 2, .5, [.8, 1, .95], .5); }); this.flash(t + burst, mx, .3, mz, 1.7, [.8, 1, .95], .8); this.shell(t + burst, mx, .3, mz, 4, [.6, 1, .88], .9, .4); this.light(t + burst, mx, 1.2, mz, [.5, 1, .85], 5, 6, .25); }
  /** A thread that snaps: both ends fly back from the break. */
  whip(t, a, b, c) { if (this.whips.length < 60) this.whips.push({ t, a: [a.x, a.y ?? .25, a.z], b: [b.x, b.y ?? .25, b.z], c, run: false }); }
  /** Light running from a dying node to its neighbours. */
  run(t, a, b, c) { if (this.whips.length < 60) this.whips.push({ t, a: [a.x, a.y ?? .25, a.z], b: [b.x, b.y ?? .25, b.z], c, run: true }); }

  // ---------------------------------------------------------------- the Falling come down
  land(t, x, z, k) {
    const st = this.st, hits = k >= 3 ? [.08, .15, .23] : k === 2 ? [.06, .15] : [0]; if (k > 1) this.dark(t, hits[0], k > 2 ? .72 : .5);
    hits.forEach((d, i) => { const last = i === hits.length - 1, big = last ? [1, 1.7, 3][Math.min(k, 3) - 1] : .7, h = t + d, K = last ? this.allow(h) : .5; st.part({ t0: h - .001, x, y: 0, z, needle: 30, s: .10 + .05 * big, c: XRAY, a: 2.6 * K, life: .16 + .05 * big, hold: .04 });
      this.flash(h, x, .2, z, 1.5 + 1.1 * big, XRAY, (.9 + .25 * big) * K); this.light(h, x, 1.4, z, XRAY, 7 + 5 * big, 5 + 5 * big, .20 + .06 * big); st.part({ t0: h, x, y: 0, z, mark: DK.shock, s: 2.8 + 2.6 * big, c: XRAY, a: 1.6, life: .30 + .12 * big }); this.pieces(h, x, .2, z, 16 + 16 * big, 9 + 4 * big, .7 + .2 * big, 2, .05 + .012 * big); this.shove(h, x, z, 2.6 + 1.3 * big, 2.4 + 1.6 * big); this.kick(h, x, z, .22 * big); });
    if (k >= 3) { const h = t + .23; st.part({ t0: h, x, y: 0, z, mark: DK.shock, s: 17, c: XRAY, a: 1.5, life: .9 }); st.part({ t0: h + .05, x, y: 0, z, mark: DK.shock, s: 11, c: [1, 1, 1.1], a: 1.3, life: .55 }); this.shell(h, x, .2, z, 9, XRAY, 1.6, .55); this.chips(h, x, .2, z, 14, 1.6, [.8, .85, 1.2]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + st.rnd(), r = 2 + 2.5 * st.rnd(); this.flash(h + .12 + i * .07, x + Math.cos(a) * r, .2, z + Math.sin(a) * r, .7, XRAY, .5); } }
  }

  // ---------------------------------------------------------------- the biggest things on the screen
  torn(t, x, z, cx, cz, col) { // hooks tear one star off a home
    const h = t + .07, k = this.allow(h), st = this.st; this.dark(t, .07, .6); this.flash(h, x, .2, z, 4, [1, .93, .84], 1.1 * k); this.light(h, x, 1.6, z, [1, .88, .7], 11, 11, .4); this.shell(h, x, .2, z, 6, [1, .92, .82], 1.4, .5); this.kick(h, x, z, .7); this.whip(h, { x, z }, { x: cx, z: cz }, [1, .92, .78]); this.pieces(h + .04, x, .2, z, 48, 13, 1.4, 0, .075); this.chunks(h + .04, 'man', x, .2, z, 4, 5, .5, [.6, .6, .6]); this.chips(h, x, .2, z, 10, 1.3, [1, .95, .85]);
    this.flash(t + .26, (x + cx) / 2, .2, (z + cz) / 2, 2.4, [1, .9, .78], .9 * k); this.light(t + .26, (x + cx) / 2, 1.2, (z + cz) / 2, [1, .82, .6], 7, 7, .3); const a = Math.atan2(z - cz, x - cx); for (let i = 0; i < 9; i++) this.pieces(t + .3 + i * .165, mix(cx, x, .35 + .6 * st.rnd()), .15, mix(cz, z, .35 + .6 * st.rnd()), 5, 6, .55, 0, .045, a, 1.1); }
  out(t, x, z, col, how) { // a home is flung out of the field
    const h = t + .08, k = this.allow(h), st = this.st; this.dark(t, .08, .8); st.part({ t0: t, x, y: .2, z, k: SK.glow, s: 10, s1: .5, c: [1, .95, .9], a: 1.6, life: .09, hold: .09 });
    this.flash(h, x, .2, z, 9, [1, .95, .88], 1.7 * k, true); this.light(h, x, 5, z, [1, .94, .86], 16, 46, .75); this.lens.push({ t: h, x, z, life: 1.7 }); this.kick(h, x, z, 1.5); this.shove(h, x, z, 11, 7); st.part({ t0: h, x, y: 0, z, mark: DK.disc, s: 44, c: [1, .92, .84], a: .085 * k, life: .5 });
    this.shell(h, x, .2, z, 13, [1, .95, .9], 2.2, .7); this.pieces(h + .05, x, .2, z, 110, 24, 2.2, 0, .11); this.chunks(h + .05, 'man', x, .2, z, 9, 7, .8, [.6, .6, .6]); this.chunks(h + .05, 'man', x, .2, z, 8, 15, .9, [.6, .6, .6], Math.atan2(z, x), 1); this.chips(h + .05, x, .2, z, 26, 2, [1, .95, .86]); const a = Math.atan2(z, x); this.pieces(h + .05, x, .2, z, 46, 30, 2.6, 0, .11, a, .9);
    this.flash(t + .42, x + Math.cos(a) * 1.5, .2, z + Math.sin(a) * 1.5, 6, [1, .86, .66], 1.0 * k, true); this.light(t + .42, x, 3, z, [1, .8, .55], 11, 24, .5); this.shell(t + .42, x, .2, z, 18, col, 1.3, .8); this.pieces(t + .44, x, .2, z, 40, 15, 2.4, 0, .08); this.kick(t + .42, x, z, .7);
    this.flash(t + .9, x + Math.cos(a) * 4, .2, z + Math.sin(a) * 4, 4.5, [1, .75, .5], .8 * k, true); this.light(t + .9, x, 3, z, [1, .7, .42], 7, 18, .6); this.pieces(t + .92, x + Math.cos(a) * 4, .2, z + Math.sin(a) * 4, 26, 24, 2.6, 0, .09, a, 1.3); for (let i = 0; i < 8; i++) { const c = st.rnd() * TAU, r = 1.5 + 3.5 * st.rnd(), q = t + 1.2 + i * .33; this.flash(q, x + Math.cos(c) * r, .2, z + Math.sin(c) * r, .9, [1, .8, .55], .45); this.pieces(q, x + Math.cos(c) * r, .2, z + Math.sin(c) * r, 7, 7, .9, 0, .05); } }
  stand(t, x, z, col) { // all stars let go at once: a wall of light outward
    const h = t + .08, k = this.allow(h); this.dark(t, .08, .7); this.flash(h, x, .2, z, 6, col, 1.3 * k, true); this.flash(h, x, .2, z, 3, WHITE, 1.1 * k); this.light(h, x, 3, z, col, 13, 20, .5); this.lens.push({ t: h, x, z, life: 1 }); this.kick(h, x, z, .9); this.shove(h, x, z, 9, 5); for (const [d, r, a] of [[0, 14, 2], [.09, 11.5, 1.2]]) this.st.part({ t0: h + d, x, y: 0, z, mark: DK.shock, s: r, c: d ? col : WHITE, a, life: .82 }); this.shell(h, x, .2, z, 9, col, 1.6, .6); this.pieces(h, x, .2, z, 48, 17, 1.1, 1 - 1, .07); }
  /** A flung star strikes. */
  star(t, x, z) { const k = this.allow(t); this.flash(t, x, .2, z, 3.6, [1, .95, .88], 1.1 * k); this.light(t, x, 1.6, z, [1, .92, .8], 11, 10, .34); this.shell(t, x, .2, z, 5.5, WHITE, 1.4, .45); this.pieces(t, x, .2, z, 36, 13, 1.1, 0, .07); this.chips(t, x, .2, z, 8, 1.2, [1, .95, .86]); this.kick(t, x, z, .6); this.shove(t, x, z, 4, 4); }

  // ---------------------------------------------------------------- hits, always below a death
  hit(t, a, b, f, big, shield) { const x = b[0], z = b[2], y = .28, d = Math.atan2(a[2] - z, a[0] - x), c = SIG[f].flash, st = this.st; st.part({ t0: t, x, y, z, k: SK.burst, q: st.rnd(), s: 1.0 + 7 * big, c, a: 2.4 * this.small(), life: .10, hold: .02, near: .6 }); this.pieces(t, x, y, z, big > .1 ? 6 : 3, 6, .3, SIG[f].hot, .035, d, 2.2); if (big > .1) this.light(t, x, y + .4, z, SIG[f].light, 1.6, 2, .10); if (shield) st.part({ t0: t, x, y, z, k: SK.shell, s: 1.15, c: [.8, .92, 1.2], a: 1.6, life: .24, near: .6, from: .55 }); }
  /** Everything loose near a blow is thrown outward (only in the picture: battle.js moves the ships, the rules know nothing of it). */
  shove(t, x, z, r, v) { this.push.push({ t, x, z, r, v: v * 1.7 }); }
  /** Pushes that are due now. */
  due(time) { const now = this.push.filter(p => p.t <= time); if (now.length) this.push = this.push.filter(p => p.t > time); return this.calm ? [] : now; }

  /** Once per frame, before Stage.end(). Returns the camera kick [x, z] in cells for 1 unit. */
  run_(time) {
    const st = this.st, sh = st.sh, live = L => L.filter(q => time <= q.t + q.life); this.lights = live(this.lights); const I = this.lights.map(q => { const k = time - q.t; return [k < 0 ? 0 : q.p * (k < .035 ? 1 : (1 - (k - .035) / q.life) ** 2), q]; }).filter(q => q[0] > .01).sort((a, b) => b[0] * b[1].r - a[0] * a[1].r); for (let i = 0; i < 3; i++) { const q = I[i], F = sh.uF.value[i], C = sh.uFC.value[i]; if (q) { F.set(q[1].x, q[1].y, q[1].z, 1 / (q[1].r * q[1].r)); C.set(q[1].c[0] * q[0], q[1].c[1] * q[0], q[1].c[2] * q[0]); } else C.set(0, 0, 0); }
    let fade = 1; this.darks = this.darks.filter(d => time <= d.t + d.len + .12); for (const d of this.darks) { const k = time - d.t; if (k >= 0 && k < d.len) fade = Math.min(fade, 1 - d.k * ss(0, d.len * .7, k)); } st.look.fade = fade;
    this.lens = live(this.lens); for (const l of this.lens) { const k = (time - l.t) / l.life; if (k >= 0) st.bend(l.x, .2, l.z, 2.2 + 4.2 * Math.sqrt(k), { k: 3.4 * (1 - k) ** 2, c: [1, .9, .78], win: .8 }); }
    this.whips = this.whips.filter(w => time <= w.t + .30); for (const w of this.whips) { const k = (time - w.t) / .30; if (k < 0) continue; const P = u => [mix(w.a[0], w.b[0], u), mix(w.a[1], w.b[1], u), mix(w.a[2], w.b[2], u)]; if (w.run) { const h = clamp(k * 2.2, 0, 1), l = clamp(k * 2.2 - .45, 0, 1); st.marks.b(BK.trail, P(h), P(l), .16, w.c, 3 * (1 - k), { p: 1, q: 0, min: 1.8 }); st.marks.g(SK.glow, ...P(h), .9, w.c, 1.6 * (1 - k)); } else { const m = .5 * k ** .6; for (const [e, s] of [[P(.5 - m), P(0)], [P(.5 + m), P(1)]]) { st.marks.b(BK.trail, e, s, .13, WHITE, 2.4 * (1 - k), { p: 1, q: .35, min: 1.8 }); st.marks.g(SK.glow, ...e, .7, w.c, 2 * (1 - k)); } } }
    this.kicks = this.kicks.filter(q => time < q.t + .30); let kx = 0, kz = 0; for (const q of this.kicks) { const k = time - q.t; if (k < 0) continue; const c = st.cam.position, dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz) || 1, near = 1 / (1 + (Math.max(0, d - 14) / 14) ** 2), e = q.k * near * Math.exp(-k * 15) * Math.cos(k * 52); kx += dx / d * e; kz += dz / d * e; } const m = Math.hypot(kx, kz); return m > 1 ? [kx / m, kz / m] : [kx, kz];
  }
}
