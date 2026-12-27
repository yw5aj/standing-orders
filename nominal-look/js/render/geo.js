// Tiny modelling kit: builds one merged, flat-shaded, non-indexed geometry with per-vertex
// colour, material (team mask / emissive / gloss) and animation channel. Forward is +X, up is +Y.
import * as T from '../../vendor/three.module.js';
import { lin } from './palette.js';

export const ANIM = { none: 0, leg: 1, spin: 2, wheel: 3, recoil: 4, sway: 5, hinge: 6, pendulum: 7, flame: 8, bob: 9, pump: 10, saw: 11, oar: 12, gyro: 13, door: 14, blink: 15, shed: 16, silk: 17, wing: 18, heart: 19 };
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();

export class Kit {
  constructor(minSize = 0) { this.min = minSize; this.pos = []; this.nor = []; this.col = []; this.mat = []; this.ani = []; this.base = _identity(); this.st = { c: 0xffffff, team: 0, em: 0, gl: 0, a: 0, ph: 0, pv: [0, 0, 0] }; this.lamps = []; }
  /** A small lamp of the ship's own: its light on the plates around is baked into the corners. */
  lamp(p, k = .1, c = [1, .72, .38]) { const v = new T.Vector3(...p).applyMatrix4(this.base); this.lamps.push([v.x, v.y, v.z, k, c]); return this; }
  /** Set the current surface and animation; unspecified fields reset to defaults. */
  set(o) { this.st = { c: 0xffffff, team: 0, em: 0, gl: 0, a: 0, ph: 0, pv: [0, 0, 0], ...o }; return this; }
  /** Add a three geometry with position p, euler r, scale s; opt overrides surface for this piece. */
  add(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], opt) {
    const st = opt ? { c: 0xffffff, team: 0, em: 0, gl: 0, a: 0, ph: 0, pv: [0, 0, 0], ...opt } : this.st;
    if (typeof s === 'number') s = [s, s, s];
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...s)); _m.premultiply(this.base);
    const pv = _p.set(...st.pv).applyMatrix4(this.base).toArray();
    const ng = g.index ? g.toNonIndexed() : g.clone();
    ng.applyMatrix4(_m);
    if (this.min && !st.em) { g.computeBoundingBox(); const b = g.boundingBox, q = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v, i) => v * Math.abs(s[i])).sort((a, c) => c - a); if (q[0] < this.min || q[1] < this.min * .16) { g.dispose(); return this; } }   // far away: leave the small parts out
    const part = ((this.parts = (this.parts || 0) + 1) * .61803) % 1;
    const a = ng.attributes.position.array, c = lin(st.c), flip = s[0] * s[1] * s[2] < 0;
    for (let i = 0; i < a.length; i += 9) {
      const o = flip ? [0, 6, 3] : [0, 3, 6];
      const [i0, i1, i2] = o.map(k => i + k);
      const ux = a[i1] - a[i0], uy = a[i1 + 1] - a[i0 + 1], uz = a[i1 + 2] - a[i0 + 2], vx = a[i2] - a[i0], vy = a[i2 + 1] - a[i0 + 1], vz = a[i2 + 2] - a[i0 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) continue;
      nx /= l; ny /= l; nz /= l;
      for (const k of [i0, i1, i2]) {
        this.pos.push(a[k], a[k + 1], a[k + 2]); this.nor.push(nx, ny, nz);
        // cheap baked occlusion: low and downward faces are darker
        const ao = (0.62 + 0.38 * Math.min(1, Math.max(0, a[k + 1] * 1.4 + 0.25))) * (0.8 + 0.2 * (ny * 0.5 + 0.5));
        this.col.push(c[0] * ao, c[1] * ao, c[2] * ao); this.mat.push(st.team, st.em, st.gl + (st.win ? 2 : 0), part);
        this.ani.push(pv[0], pv[1], pv[2], st.a + Math.min(0.998, Math.max(0, st.ph)));
      }
    }
    ng.dispose(); if (g !== ng) g.dispose();
    return this;
  }
  /** Draw fn's parts moved, turned about up and scaled. */
  at(x, y, z, s, ry, fn) { const old = this.base; this.base = old.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(s, s, s))); fn(this); this.base = old; return this; }
  box(w, h, d, p, r, opt) { return this.add(new T.BoxGeometry(w, h, d), p, r, 1, opt); }
  /** Box whose top is scaled: a wedge or a tapered hull plate. */
  taper(w, h, d, tw, td, p, r, opt, shift = 0) {
    const g = new T.BoxGeometry(w, h, d), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) { a.setX(i, a.getX(i) * tw + shift); a.setZ(i, a.getZ(i) * td); }
    return this.add(g, p, r, 1, opt);
  }
  cyl(rt, rb, h, n, p, r, opt, open = false) { return this.add(new T.CylinderGeometry(rt, rb, h, n, 1, open), p, r, 1, opt); }
  cone(rad, h, n, p, r, opt) { return this.add(new T.ConeGeometry(rad, h, n), p, r, 1, opt); }
  ball(rad, p, s = 1, r = [0, 0, 0], opt, d = 1) { return this.add(new T.IcosahedronGeometry(rad, d), p, r, s, opt); }
  dome(rad, p, s = 1, r = [0, 0, 0], opt, wseg = 10, hseg = 4, th = Math.PI / 2) { return this.add(new T.SphereGeometry(rad, wseg, hseg, 0, Math.PI * 2, 0, th), p, r, s, opt); }
  ring(rad, tube, p, r, opt, seg = 20, arc = Math.PI * 2, ts = 4) { return this.add(new T.TorusGeometry(rad, tube, ts, seg, arc), p, r, 1, opt); }
  /** Straight strut between two points. */
  bar(a, b, w, opt, n = 4, w2 = w) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const g = new T.CylinderGeometry(w2, w, L, n); _q.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    g.applyQuaternion(_q); return this.add(g, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, 0, 0], 1, opt);
  }
  /** Tapering bent rib through points. */
  rib(pts, w0, w1, opt, n = 4) { for (let i = 0; i < pts.length - 1; i++) { const k = i / (pts.length - 1), k2 = (i + 1) / (pts.length - 1); this.bar(pts[i], pts[i + 1], w0 + (w1 - w0) * k, opt, n, w0 + (w1 - w0) * k2); } return this; }
  /** Surface from a grid function f(u,v)->[x,y,z], double sided with thickness-free back faces. */
  sheet(f, nu, nv, opt, two = true) {
    const v = []; const q = (i, j) => f(i / nu, j / nv);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = q(i, j), b = q(i + 1, j), c = q(i + 1, j + 1), d = q(i, j + 1);
      v.push(...a, ...b, ...c, ...a, ...c, ...d); if (two) v.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); return this.add(g, [0, 0, 0], [0, 0, 0], 1, opt);
  }
  build() {
    const g = new T.InstancedBufferGeometry(), gl = new Float32Array(this.pos.length), P = this.pos, N = this.nor;
    for (let i = 0; i < P.length; i += 3) for (const [x, y, z, k, c] of this.lamps) { const dx = x - P[i], dy = y - P[i + 1], dz = z - P[i + 2], q = dx * dx + dy * dy + dz * dz + .004, l = Math.sqrt(q), w = k * Math.max(0, .12 + .88 * (dx * N[i] + dy * N[i + 1] + dz * N[i + 2]) / l) * .02 / q; if (w > .001) { const m = Math.min(w, 1.2); gl[i] += m * c[0]; gl[i + 1] += m * c[1]; gl[i + 2] += m * c[2]; } }
    g.setAttribute('aGlow', new T.BufferAttribute(gl, 3));
    const f = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), k));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('aCol', this.col, 3); f('aMat', this.mat, 4); f('aAnim', this.ani, 4);
    g.userData.tris = this.pos.length / 9; return g;
  }
}
function _identity() { return new T.Matrix4(); }
export const TAU = Math.PI * 2, PI = Math.PI;
