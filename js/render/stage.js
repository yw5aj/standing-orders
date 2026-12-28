// One stage for everything: battle, stills, films. begin() -> body(), ship(), thread(), rope(), ... -> end().
import * as T from '../../vendor/three.module.js';
import { Pipe } from './pipe.js';
import { Bodies } from './bodies.js';
import { Field } from './field.js';
import { Marks, BK, DK, SK } from './marks.js';
import { Ships } from './ships.js';
import { lin, factionLook } from './palette.js';
export { BK, DK, SK };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, TAU = Math.PI * 2;
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;

/** Colour of a glowing body, linear. */
export function kelvin(t) { t = clamp(t, 1000, 15000) / 100; const r = t <= 66 ? 1 : 1.2929 * Math.pow(t - 60, -.1332), g = t <= 66 ? .39008 * Math.log(t) - .63184 : 1.1299 * Math.pow(t - 60, -.0755), b = t >= 66 ? 1 : t <= 19 ? 0 : .54321 * Math.log(t - 10) - 1.19625; const f = v => Math.pow(clamp(v, 0, 1), 2.2); return [f(r), f(g), f(b)]; }
/** What the lamp looks like when its light arrives `f` times quicker. 1 = dark red, 1.74 = yellow-white, 3 and more = blue-white. No kink anywhere. */
export function lampColour(f) { const c = kelvin(2050 * f), k = ss(1, 1.9, f); return [c[0] * 1.02, mix(c[1] * .56, c[1] * .95, k), mix(c[2] * .5 + .022, c[2] * .95, k)]; }

/** Cooling pieces: metal, crystal, drops of the Falling. White, hot, dull, dark. */
const COOL = [[[5, 4.6, 3.9], [3.2, 1.35, .34], [.75, .13, .02], [.05, .01, 0]], [[3.6, 5, 4.6], [.7, 2.6, 2], [.12, .55, .42], [.01, .04, .03]], [[4, 4.6, 6], [1.7, 1.6, 3.6], [.45, .36, 1.1], [.03, .02, .08]]];

export class Stage {
  constructor(gl, tier, share) {
    this.gl = gl; this.tier = tier; this.sh = share || Stage.uniforms(); this.pipe = new Pipe(gl, this.sh, tier); this.scene = new T.Scene(); this.back = new T.Scene(); this.scene.matrixWorldAutoUpdate = this.back.matrixWorldAutoUpdate = false; this.cam = new T.PerspectiveCamera(26, 2, .5, 400);
    this.bodies = new Bodies(this.sh); this.marks = new Marks(this.sh); this.field = new Field(this.sh, tier); this.ships = new Ships(this.sh); this.ships.parent = this.scene;
    for (const b of [...this.bodies.main, ...this.marks.main]) this.scene.add(b.mesh); for (const b of [...this.bodies.back, ...this.marks.back]) this.back.add(b.mesh); this.back.add(this.field.sheet, this.field.far); this.scene.add(this.field.snow, this.pipe.lensMesh); this.L = { x: 0, y: 3, z: 0 }; this._v = new T.Vector3(); this.parts = []; this.seed = 9; this.look = {}; this.lens = []; this.lampC = [1, .33, .1];
  }
  static uniforms() { const V = (...a) => ({ value: new T.Vector3(...a) }), n = () => ({ value: null }); return { uTime: { value: 0 }, uTM: { value: 0 }, uExpo: { value: 1 }, uLampR: { value: 12 }, uBlue: { value: 0 }, uCam: V(), uLampC: V(1, .33, .1), uAmb: V(.016, .019, .028), uLamp: { value: new T.Vector4(0, 3, 0, 5) }, uStar: { value: new T.Vector4(0, 0, 0, 0) }, uF: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 0, 1)) }, uFC: { value: [0, 1, 2].map(() => new T.Vector3()) }, uRes: { value: new T.Vector2(1, 1) }, uPx: { value: .001 }, uDp: { value: 1 }, uLift: { value: 0 }, uCr: n(), uCf: n(), uNo: n(), uTile: n() }; }
  rnd() { return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647; }
  begin(time) { this.time = time; this.sh.uLift.value = 0; this.marks.mute = 1; this.sh.uTime.value = time % 3600; this.bodies.begin(); this.marks.begin(); this.ships.begin(); this.lens = []; this.look = {}; this.sh.uStar.value.w = 0; for (const c of this.sh.uFC.value) c.set(0, 0, 0); }
  /** power 0..; f = blue-shift of its light. The body itself is drawn with lampBody(). */
  lamp(x, y, z, power = 5, { R = 12, f = 1, colour } = {}) { this.L = { x, y, z }; this.sh.uLamp.value.set(x, y, z, power); this.sh.uLampR.value = R; const c = colour || lampColour(f); this.lampC = c; this.sh.uLampC.value.set(...c); }
  view(pos, look, fov, up = [0, 1, 0]) { const c = this.cam, r = this.sh.uRes.value; c.view = null; c.fov = fov; c.near = .5; c.far = 400; c.aspect = r.x / r.y; c.position.set(...pos); c.up.set(...up); c.lookAt(...look); this.camDone(); }
  /** Slide the picture without turning the camera: x right, y down, in pixels of a w x h picture. For the next camDone() only; view() takes it back. */
  shift(x, y, w, h) { this.cam.view = x || y ? { enabled: true, fullWidth: w, fullHeight: h, offsetX: -x, offsetY: -y, width: w, height: h } : null; }
  camDone() { const c = this.cam; c.updateProjectionMatrix(); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.sh.uCam.value.copy(c.position); this.sh.uPx.value = 2 * Math.tan(c.fov * Math.PI / 360) / this.sh.uRes.value.y; }
  project(x, y, z) { const v = this._v.set(x, y, z).project(this.cam); return { x: v.x * .5 + .5, y: v.y * .5 + .5, on: v.z < 1, d: this.cam.position.distanceTo(this._v.set(x, y, z)) }; }
  /** Heavy body: light bends here. e = radius of the ring in cells, s = radius of a shadow (black hole) or 0, k = how bright the ring itself burns. */
  bend(x, y, z, e, { s = 0, k = 1, c = null, plain = false, win = 1, thin = 0 } = {}) { const p = this.project(x, y, z); if (!p.on) return; const q = 1 / (this.sh.uPx.value * p.d * this.sh.uRes.value.y), asp = this.cam.aspect; if (p.x < -.3 || p.x > 1.3 || p.y < -.5 || p.y > 1.5) return; if (plain || (this.tier === 0 && !s)) return this.halo(x, y, z, e, k, c, thin); const l = this.project(this.L.x, this.L.y, this.L.z), dx = (l.x - p.x) * asp, dy = l.y - p.y, D = Math.hypot(dx, dy) || 1, w = Math.hypot(this.L.x - x, this.L.y - y, this.L.z - z), I = this.sh.uLamp.value.w / (1 + w * w / this.sh.uLampR.value ** 2); this.lens.push({ x: p.x, y: p.y, e: e * q, s: s * q, a: l.on ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx), k: k * Math.min(1.6, .10 + I * .30), near: Math.exp(-D * 1.4), c: c || this.lampC, win, thin, w: e * q * (s ? 3 : 1) }); }
  /** The same ring as a plain sprite: for bodies beyond the first few, and for the low tier. */
  halo(x, y, z, e, k = 1, c = null, thin = 0) { const p = this.project(x, y, z), l = this.project(this.L.x, this.L.y, this.L.z), w = Math.hypot(this.L.x - x, this.L.z - z), I = this.sh.uLamp.value.w / (1 + w * w / this.sh.uLampR.value ** 2); this.marks.g(SK.halo, x, y, z, e / .86, c || this.lampC, k * Math.min(1.6, .10 + I * .30) * 1.2, { p: Math.atan2(l.y - p.y, (l.x - p.x) * this.cam.aspect), q: thin }); }
  body(kind, x, y, z, r, o = {}) { if (o.vis === undefined) o.vis = 1; this.bodies.put(kind, x, y, z, r, o); if (kind === 'neutron') { const h = o.heat ?? .5, q = this.sh.uStar.value; if (h * r > q.w * .2) q.set(x, y, z, h * r * 5); if (o.bend !== 0) this.bend(x, y, z, r * (o.bend ?? 3.4), { k: o.ringK ?? 1, c: [.55, .7, 1.1] }); this.marks.g(SK.glow, x, y, z, r * 13, [.42, .62, 1], h * 1.0, { near: r * 1.5 }); if (h > .4) this.marks.g(SK.glow, x, y, z, r * 34, [.35, .48, 1], h * .07, { near: r * 1.5 }); } else if (kind !== 'brown' && kind !== 'lamp' && o.bend) this.bend(x, y, z, r * o.bend, { k: o.ringK ?? 1, c: o.ringC }); }
  lampBody(x, y, z, r, k = 1, corona = 1) { this.bodies.put('lamp', x, y, z, r, { seed: .3, heat: k, shadow: 0, back: true }); if (k > .02 && corona > 0) { const c = this.lampC; this.marks.g(SK.corona, x, y, z, r * 13, [c[0] * 1.5, c[1] * 1.35, c[2] * 1.3], k * corona, { p: 1 / 13, back: true }); } }
  ship(id, x, y, z, s, yaw, o = {}) { if (o.vis === undefined) o.vis = mix(.12, 1, this.bodies.light(x, z, this.L)); this.ships.put(id, x, y, z, s, yaw, o); }
  flame(x, y, z, yaw, s, k, c = [1, .55, .25]) { this.marks.b(BK.trail, [x, y, z], [x - Math.cos(yaw) * s * (.4 + k * 2.2), y, z - Math.sin(yaw) * s * (.4 + k * 2.2)], s * .16, c, k * 1.4, { p: 1, q: 0, taper: .3 }); this.marks.g(SK.glow, x, y, z, s * .8, c, k * .8); }
  /** The winch: a taut line, momentum running both ways along it. */
  rope(a, b, hex = 0xffc890, k = 1, w = .16, tremble = 1) { this.marks.b(BK.winch, a, b, w, hex, k, { q: tremble, min: 2.6 }); }
  /** A curve made of beams. pts [[x,y,z]]. */
  curve(kind, pts, w, hex, al = 1, o = {}) { let L = 0; const n = pts.length - 1, p0 = o.p0 ?? 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], tr = kind === BK.trail; this.marks.b(kind, a, b, w, hex, al, { ...o, p: tr ? p0 + (1 - p0) * i / n : L, q: tr ? p0 + (1 - p0) * (i + 1) / n : o.q ?? 1 }); L += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); } }
  /** One body of the Slow: a splinter of crystal with a light inside. */
  mote(x, y, z, r, c, k, spin = 0, seed = .3, glow = 1) { this.bodies.put('white', x, y, z, r, { seed, spin, heat: 0, vis: this.bodies.light(x, z, this.L), hold: [c[0], c[1], c[2], .5 + k * 1.6], shadow: 0 }); this.marks.g(SK.glow, x, y, z, r * 3.6, c, (.22 + k * .9) * glow, { near: r }); }
  /** A thread between two of them; pulse 0..1 = where the thought is on its way, below 0 = none. */
  thread(a, b, c, base = .25, pulse = -1, w = .10) { this.marks.b(BK.thread, a, b, w, c, 1, { p: pulse, q: base, min: 1.6 }); }

  // --- short-lived light
  part(o) { if (this.parts.length < 1800) this.parts.push({ t0: this.time, life: 1, vx: 0, vy: 0, vz: 0, drag: 0, s: .2, s1: null, k: 0, a: 1, ...o }); }
  spray(x, y, z, n, c, v, life = .8, dir = null) { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, e = this.rnd() * 1.6 - .5, q = v * (.25 + this.rnd()); this.part({ x, y, z, vx: Math.cos(a) * q + (dir ? dir[0] : 0), vy: e * q * .6, vz: Math.sin(a) * q + (dir ? dir[1] : 0), life: life * (.4 + this.rnd()), c, s: .05, streak: .10, drag: 1.2 }); } }
  runParts() {
    const P = this.parts, M = this.marks, now = this.time; let n = 0;
    for (const p of P) {
      const t = now - p.t0; if (t > p.life) continue; P[n++] = p; if (t < 0) continue; // not yet: keep it
      const k = t / p.life, d = p.drag ? (1 - Math.exp(-p.drag * t)) / p.drag : t, x = p.x + p.vx * d, y = p.y + p.vy * d, z = p.z + p.vz * d, h = p.hold ? (t < p.hold ? 1 : (1 - (t - p.hold) / (p.life - p.hold + 1e-4)) ** 2) : (1 - k) * (1 - k);
      if (p.cool) { const c = COOL[p.cool - 1], u = k * 3, i = Math.min(2, u | 0), f = u - i, a = c[i], b = c[i + 1], e = Math.min(p.streak, t); M.b(BK.trail, [x, y, z], [x - p.vx * e, y - p.vy * e, z - p.vz * e], p.s, [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)], p.a, { p: 1, q: .15, min: .95 }); }
      else if (p.needle) { const top = p.needle; M.b(BK.line, [x, 0, z], [x, top, z], p.s, p.c, p.a * h, { min: 1.6 }); M.b(BK.line, [x, 0, z], [x, top, z], p.s * .3, [1, 1, 1.1], p.a * 2 * h, { min: 1 }); }
      else if (p.streak) { const e = Math.exp(-p.drag * t) * p.streak; M.b(BK.trail, [x, y, z], [x - p.vx * e, y - p.vy * e, z - p.vz * e], p.s, p.c, p.a * (1 - k) * (1 - k) * 2, { p: 1, q: 0, min: .7 }); }
      else if (p.glint) { const g = Math.max(0, Math.sin(t * p.glint + p.q)) ** 14; if (g > .02) M.g(SK.spark, x, y, z, p.s, p.c, p.a * g * Math.min(1, (1 - k) * 3)); }
      else if (p.haul) { // a scrap on its way home: slow at first, then steady, gone when it arrives
        const u = k * k * (1.6 - .6 * k), at = q => { const w = Math.sin(q * Math.PI) * p.bow; return [mix(p.x, p.tx, q) - p.nz * w, .3, mix(p.z, p.tz, q) + p.nx * w]; }, a = at(u), b = at(Math.max(0, u - .7 / p.len)), f = Math.min(1, t * 2.5, (1 - k) * 6); M.b(BK.trail, a, b, .05, p.c, p.a * f * .7, { p: 1, q: 0, min: 1 }); M.g(SK.glow, ...a, .5, p.c, p.a * f); }
      else if (p.husk) { // one of the Slow: its light goes out at p.off, what is left is a dark ball that drifts
        const u = t - p.off, L = u < 0 ? 1 : u < .05 ? 1.7 : u < .22 ? (1 - (u - .05) / .17) ** 2 : 0, e = Math.max(0, u), g = p.s * Math.min(1, (1 - k) * 4), X = p.x + p.vx * e, Y = p.y + p.vy * e, Z = p.z + p.vz * e; this.bodies.put('white', X, Y, Z, g, { seed: p.q, spin: p.w1 * t, heat: 0, vis: Math.max(.5, this.bodies.light(X, Z, this.L)), shadow: 0, hold: [p.c[0], p.c[1], p.c[2], 1.1 * L] }); if (L > .02) M.g(SK.glow, X, Y, Z, g * 3.8, p.c, .5 * L, { near: g }); }
      else if (p.chunk) { const e = 1 - Math.exp(-t * .9), a = t * p.w1 + (p.yaw ?? p.q), b = t * p.w2 + p.q * 2; if (p.chunk === 'crystal') this.bodies.put('white', x, y, z, p.s, { seed: p.q % 1, spin: a, heat: 0, vis: .8, shadow: 0, hold: [p.c[0], p.c[1], p.c[2], .9 * (1 - k) ** 2] }); else this.ships.put(p.chunk, x, y, z, p.s * Math.min(1, (1 - k) * 5), a, { pitch: b, roll: a * .7, vis: p.wreck ? 2.4 : .9, team: p.c, glow: Math.max(0, 1.6 * (1 - e * 1.4)), seed: p.q }); if (t < .7 && !p.wreck) M.b(BK.trail, [x, y, z], [x - p.vx * .10, y - p.vy * .10, z - p.vz * .10], p.s * .5, [2.4, 1.0, .3], 1 - t / .7, { p: 1, q: 0, min: 1 }); }
      else if (p.k === SK.burst) M.g(SK.burst, x, y, z, p.s * (1 + t * 1.5), p.c, p.a * h * h, { p: p.q, near: p.near || 0, back: !!p.back });
      else if (p.k === SK.splash || p.k === SK.shell) M.g(p.k, x, y, z, p.s, p.c, p.a, { p: p.from ? mix(p.from, .95, k) : 1 - (1 - k) ** 2.2, q: p.k === SK.shell ? k : p.q || 0, near: p.near || .3 });
      else if (p.mark !== undefined) M.d(p.mark, x, z, p.s, p.c, p.mark === DK.shock ? p.a : p.a * h, k); else { const s = p.s1 === null ? p.s : mix(p.s, p.s1, Math.sqrt(k)); M.g(p.k, x, y, z, s, p.c, p.a * h, { near: p.near || 0, back: !!p.back }); }
    } P.length = n;
  }
  /** Something of the Falling hits: X-rays, a point too bright to look at, very short. */
  splash(x, y, z, r, big = 1) { this.part({ x, y, z, k: SK.splash, s: r * 3.2, c: [.75, .88, 1.25], a: 2.2 * big, life: .9, q: this.rnd(), near: r * .4 }); this.part({ x, y, z, k: SK.glow, s: r * 5, c: [.6, .75, 1.3], a: 3 * big, life: .30, near: r * .4 }); this.part({ x, y, z, mark: DK.shock, s: r * 2.6, c: [.6, .7, 1.2], a: 1.0, life: .8 }); this.spray(x, y, z, Math.round(10 * big), [.8, .95, 1.4], r * 3.2, .6); }

  end(look = {}) { this.runParts(); this.bodies.flush(); this.marks.flush(); this.ships.flush(); this.lens.sort((a, b) => b.w - a.w); this.pipe.render(this.back, this.scene, this.cam, this.lens, { ...this.look, ...look }); }
  resize(w, h, dpr = 1) { this.sh.uDp.value = dpr; this.sh.uRes.value.set(w, h); this.pipe.size(w, h); }
  dispose() { this.bodies.dispose(); this.marks.dispose(); this.field.dispose(); this.ships.dispose(); this.pipe.dispose(); }
}
export const teamLin = (f, alt) => lin(alt ? factionLook(f).alt : factionLook(f).team);
