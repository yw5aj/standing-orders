// The river standing up: one lifted sheet of fire, used for three things. rise() a mound under the ships, carry() a ridge that sweeps
// a stretch of the field, flare() a jet where a gap closes. Ships ask lift(x, z) and ride on it. One mesh, visible only while it runs;
// on the low tier the sheet is never drawn, only the ships move.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';
import { FIRE } from './sky.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

export class Swell {
  constructor(shared) { this.shared = shared; this.on = null; this.mesh = null; this.u = { uC: { value: new T.Vector4() }, uS: { value: new T.Vector4() }, uH: { value: 0 } }; }
  _build(tier) {
    const nx = tier > 1 ? 34 : 24, nz = tier > 1 ? 44 : 30, p = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) p.push(i / nx, 0, j / nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...this.shared, ...this.u },
      vertexShader: COMMON + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uGas; uniform vec4 uC, uS; uniform float uH; out vec3 vP; out float vK;   // uC: centre x z, half depth, sense  uS: width ahead, behind
void main(){ float d = mix(-2.2*uS.y, 2.2*uS.x, position.x), z = mix(-1.0, 1.0, position.z), w = d > 0.0 ? uS.x : uS.y; vec2 q = vec2(uC.x + d*uC.w, uC.y + z*uC.z);
  float n = textureLod(uGas, q*0.045 + vec2(uTime*0.05, 0.0), 0.0).r - 0.5; float k = exp(-d*d/(w*w))*smoothstep(1.0, 0.55, abs(z) + n*0.35); vK = k; vP = vec3(q.x, uH*k*(1.0 + n*0.7) - 0.22 + 0.22*k, q.y); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.0); }`,
      fragmentShader: FCOMMON + `uniform sampler2D uGas; uniform vec4 uC; uniform float uH; in vec3 vP; in float vK; out vec4 o;\n${FIRE}
void main(){ float t = uTime; float w = texture(uGas, vP.xz*0.05).a - 0.5, s = texture(uGas, vec2(vP.x*0.045 - uC.w*t*0.16 + w*0.2, vP.z*0.13)).r, f = texture(uGas, vec2(vP.x*0.11 - uC.w*t*0.34, vP.z*0.27 + w*0.4)).b;
  float h = 0.16 + 0.44*vK + (s - 0.5)*0.80 + (f - 0.5)*0.34; float a = smoothstep(0.06, 0.50, vK + (s - 0.5)*0.45)*min(1.0, uH*0.9)*0.94; o = vec4(grade(ember(h)*0.80)*a, a); }` });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 28; this.mesh.visible = false; return this.mesh;   // over the squads' rims, under everything that glows
  }
  /** next = arguments of carry() after its time, half a second later: a slow frame can swallow the sim's own event. */
  rise(t, x, z, next) { this.on = { k: 'rise', t, x, z, next }; }
  flare(t, x, z, rx, rz) { this.on = { k: 'flare', t, x, z, rx, rz }; }
  /** The box in cells, the push in cells, seconds. After a rise the same water goes on, so the ships stay on its back. */
  carry(t, x0, z0, x1, z1, dx, dur) { if (this.on && this.on.k === 'carry' && t - this.on.t < 1) return; const s = Math.sign(dx) || 1, up = this.on && this.on.k === 'rise' && t - this.on.t < 1.6, from = up ? this.on.x : s < 0 ? x1 : x0; this.on = { k: 'carry', t, s, up, from, to: up ? from + dx : (s < 0 ? x0 : x1), z: (z0 + z1) / 2, rz: (z1 - z0) / 2 + 2, rz0: up ? 11 : (z1 - z0) / 2 + 2, z00: up ? this.on.z : (z0 + z1) / 2, dur }; }
  _shape(t) { const o = this.on, k = t - o.t; if (o.k === 'rise') return k > 1.6 || k < 0 ? null : { x: o.x, z: o.z, rz: 11, a: 7, b: 7, s: -1, h: 2.3 * ss(0, .5, k) * (1 - ss(1.1, 1.6, k)) };
    if (o.k === 'flare') return k > 1.7 || k < 0 ? null : { x: o.x, z: o.z, rz: o.rz, a: o.rx, b: o.rx, s: 1, h: 3.4 * ss(0, .22, k) * (1 - ss(.35, 1.7, k)) };
    const q = k / o.dur, m = ss(0, .35, q); return q > 1.25 || q < 0 ? null : { x: o.from + (o.to - o.from) * Math.min(q, 1.05), z: o.z00 + (o.z - o.z00) * m, rz: o.rz0 + (o.rz - o.rz0) * m, a: 7 - 3.2 * m, b: 7 + 2 * m, s: o.s, h: (o.up ? 2.3 + .7 * m : 2.6 * ss(0, .15, q)) * (1 - ss(.85, 1.25, q)) }; }
  update(t, tier, scene) {
    const r = this.on; if (r && r.next && t - r.t >= .55) this.carry(r.t + .5, ...r.next);
    const S = this.now = this.on ? this._shape(t) : null; if (this.on && !S) this.on = null; if (!S || tier < 1) { if (this.mesh) this.mesh.visible = false; return S; }
    if (!this.mesh) scene.add(this._build(tier)); this.mesh.visible = S.h > .02; this.u.uC.value.set(S.x, S.z, S.rz, S.s); this.u.uS.value.set(S.a, S.b, 0, 0); this.u.uH.value = S.h; return S;
  }
  lift(x, z) { const S = this.now; if (!S || this.on.k === 'flare') return 0; const d = (x - S.x) * S.s, w = d > 0 ? S.a : S.b; return S.h * Math.exp(-d * d / (w * w)) * ss(1, .55, Math.abs(z - S.z) / S.rz); }
  carrying() { return this.now && this.on && this.on.k === 'carry'; }
  clear() { this.on = this.now = null; if (this.mesh) this.mesh.visible = false; }
  dispose() { if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } }
}
