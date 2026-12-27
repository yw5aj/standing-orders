// The opening shot (docs/story.md): the giant, a river falling from its tip into one blinding point; then the camera
// tears backwards and there is a dam across the fire, spray that could swallow a moon, and a line of small blue lights going up against it.
// Own scene, own camera; shares only the shader chunks, the detail texture and the models.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';
import { FIRE, SKY } from './river.js';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;

// World: camera looks down -z. Giant far right, dwarf far left, the river swings toward us between them (a cubic curve), the dam crosses it at DAM.
const GIANT = [216, 44, -270], GR = 178, DWARF = [-196, 62, -360], DAM = .40;
const BZ = [[70, -26, -196], [52, -16, -14], [-6, -12, 6], DWARF], N0 = new T.Vector3(0, .80, .60).normalize();
const at = t => { const u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return new T.Vector3(...[0, 1, 2].map(i => w.reduce((s, q, k) => s + q * BZ[k][i], 0))); };
const tan = t => at(Math.min(1, t + .004)).sub(at(Math.max(0, t - .004))).normalize(), side = t => new T.Vector3().crossVectors(tan(t), N0).normalize();
const half = t => (t < DAM ? lerp(30, 13, ss(0, DAM, t)) : lerp(13, .5, Math.pow((t - DAM) / (1 - DAM), .62)));

export class Title {
  constructor(shared, detail, fx, mkBatch, tier) {
    this.t = 0; this.shared = shared; this.fx = fx; this.scene = new T.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new T.PerspectiveCamera(40, 2, .5, 900); this.disp = [];
    const u = this.u = { uDetail: { value: detail }, uInv: { value: new T.Matrix4() }, uG: { value: new T.Vector4(...GIANT, GR) }, uD: { value: new T.Vector3(...DWARF) }, uDs: { value: new T.Vector2() }, uGs: { value: new T.Vector3() }, uFade: { value: 0 } };
    const mat = (v, f, o = {}) => { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...shared, ...u }, depthTest: false, depthWrite: false, ...o }); this.disp.push(m); return m; };
    const add = (g, m, o) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = o; this.scene.add(x); this.disp.push(g); return x; };
    const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    // sky, giant and dwarf in screen space: their centres are projected on the CPU
    add(tri, mat(COMMON + 'in vec3 position; out vec2 vS; void main(){ vS = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }', FCOMMON + `uniform sampler2D uDetail; uniform vec2 uDs; uniform vec3 uGs; uniform float uFade; in vec2 vS; out vec4 o;\n${SKY}
void main(){ vec2 s = vec2(vS.x*uRes.x/uRes.y, vS.y)*0.5; float t = uTime; vec3 c = vec3(0.0035,0.0032,0.0075); vec2 k = s - uDs*0.35;
  float neb = texture(uDetail, k*0.19 + 0.1).b*0.6 + texture(uDetail, k*0.57 + 0.5).b*0.4; c += vec3(0.016,0.005,0.011)*smoothstep(0.42,0.75,neb) + vec3(0.003,0.009,0.022)*smoothstep(0.55,0.25,neb);
  c += vec3(0.80,0.86,1.0)*(starLayer(k*38.0, 0.78, 0.07) + 0.55*starLayer(k*83.0 + 9.0, 0.76, 0.10));
  c = giant(s - uGs.xy, uGs.z, t*2.0, c); c += dwarf(s - uDs, t); o = vec4(grade(c*uFade), 1.0); }`), -10);
    // the river: a ribbon; v across -1..1, u in cells along
    const N = 240, M = 10, p = [], a = [], ix = []; let run = 0, last = at(0); for (let i = 0; i <= N; i++) { const t = i / N, c = at(t), W = half(t), sd = side(t); run += c.distanceTo(last); last = c; for (let j = 0; j <= M; j++) { const v = j / M * 2 - 1; p.push(c.x + sd.x * v * W, c.y + sd.y * v * W, c.z + sd.z * v * W); a.push(run, v, W, t); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); rg.setAttribute('aU', new T.Float32BufferAttribute(a, 4)); rg.setIndex(ix);
    add(rg, mat(COMMON + 'in vec3 position; in vec4 aU; uniform mat4 viewMatrix, projectionMatrix; out vec4 vU; void main(){ vU = aU; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }', FCOMMON + `uniform sampler2D uDetail; uniform float uFade; in vec4 vU; out vec4 o;\n${FIRE}
void main(){ float x = vU.x, v = vU.y, W = vU.z, k = vU.w, t = uTime; float n = texture(uDetail, vec2(x*0.010 - t*0.030, v*0.30)).b; float e = 1.0 - smoothstep(0.50, 0.98, abs(v) + (n - 0.45)*0.9);
  float up = 1.0 - smoothstep(${DAM.toFixed(3)} - 0.006, ${DAM.toFixed(3)} + 0.006, k); float h = flow(vec2(x*0.55, v*W*0.80), t*2.4, 0.12); h = mix(h, 0.52, 0.34) + 0.10*up - 0.06*(1.0 - up) + 0.30*exp(-abs(k - ${DAM.toFixed(3)})*70.0)*up + 0.42*smoothstep(0.80, 1.0, k);
  vec3 c = ember(h*(0.40 + 0.60*e))*mix(0.42, 0.78, up)*uFade; float a = e*smoothstep(0.0, 0.10, k); o = vec4(grade(c)*a, a); }`, { transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), -5);
    // the dam and the fleet
    this.dam = mkBatch('pylon', 0, 90); this.keep = mkBatch('keep', 0, 16); this.ships = ['wane_heavy', 'wane_ranged', 'wane_siege'].map(id => mkBatch(id, 0, 40)); for (const b of [this.dam, this.keep, ...this.ships]) this.scene.add(b.mesh);
    const P0 = this.P0 = at(DAM), sd = this.sd = side(DAM), S = 1.55, yaw = Math.atan2(sd.z, sd.x), tilt = Math.asin(sd.y); for (let i = -44; i <= 44; i++) { const q = P0.clone().addScaledVector(sd, i * S); this.dam.put(q.x, q.y + .9, q.z, yaw, 0, 0, 0, 0, 7, 0, S * 1.02, 0, 0, (i * .37 + 40) % 1, tilt, 1); if (i % 7 === 0) this.keep.put(q.x, q.y + 1.7, q.z, yaw, 0, 0, 0, 0, 7, 0, S * 1.3, 0, 0, (i * .37 + 40) % 1, tilt, 1); }
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; this.fleet = Array.from({ length: 36 }, (_, i) => { const row = i % 18, big = i % 13 === 6; return { m: big ? 2 : r() < .4 ? 0 : 1, o: (row - 8.5) * 1.55 + (r() - .5) * .8, x: Math.abs(row - 8.5) * .9 + (i > 17 ? 6 : 0) + r() * 2, y: 1.4 + r() * 1.8, k: r(), s: big ? 1.15 : .95 }; });
    this.next = 0;
  }
  /** One frame. hold = seconds after which the camera only breathes. */
  draw(gl, W, H, dt, teamU) {
    this.t += dt; const t = this.t, sh = this.shared, c = this.cam; sh.uTime.value = t + 40; sh.uTide.value = 1; sh.uExpo.value = 1.1; sh.uUnder.value.set(.85, .24, .06); sh.uKeyC.value.set(1.3, 1.6, 2.1); sh.uGiC.value.set(1.9, .44, .18); sh.uSun.value.set(.72, .36, -.60).normalize(); sh.uGi.value.set(-.80, .34, -.50).normalize(); sh.uFall.value.set(-30, 3.2, 0); teamU.value[6].set(.05, .42, 1.0);
    // act one: above the river, beyond the dam, nothing but the two stars. act two: hurled back over the dam. act three: almost still.
    const k = ss(3.0, 5.2, t), h = 1 - Math.exp(-Math.max(0, t - 5) * .16), b = Math.sin(t * .10), P = [lerp(-16, -13, k) + b * .5 - h * 1.0, lerp(20, 13, k) + h * 1.2, lerp(-74, 6, k) + h * 4 - (3 - Math.min(3, t)) * 2.4], L = [P[0] + lerp(4, 9, k), P[1] + lerp(-9, -7, k), P[2] - 100];
    c.fov = lerp(50, 42, k) + 9 * Math.sin(Math.PI * k); c.aspect = W / H; c.position.set(...P); c.up.set(0, 1, 0); c.lookAt(...L); c.updateProjectionMatrix(); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); sh.uCam.value.copy(c.position); const q = new T.Vector3(), asp = c.aspect;
    q.set(...GIANT).project(c); const D = c.position.distanceTo(new T.Vector3(...GIANT)), foc = .5 / Math.tan(c.fov * Math.PI / 360); this.u.uGs.value.set(q.x * asp * .5, q.y * .5, GR / Math.sqrt(D * D - GR * GR) * foc); q.set(...DWARF).project(c); this.u.uDs.value.set(q.z < 1 ? q.x * asp * .5 : 9, q.y * .5); this.u.uFade.value = ss(0, 1.6, t);
    const fx = this.fx; if (fx.time > t + 40 || t < dt * 1.5) fx.clear(); fx.begin(t + 40); for (const s of this.ships) s.n = 0; const go = Math.max(0, t - 3.4);
    const tg = this.tg ||= tan(DAM + .03), sd = this.sd, yaw = Math.atan2(-tg.z, -tg.x);
    for (const f of this.fleet) { const x = Math.max(4 + f.k * 5, 8 + f.x + 24 * Math.exp(-go * .22) + Math.sin(t * .6 + f.k * 20) * .3), q = this.P0.clone().addScaledVector(tg, x).addScaledVector(sd, f.o).addScaledVector(N0, f.y + Math.sin(t * .9 + f.k * 30) * .14); this.ships[f.m].put(q.x, q.y, q.z, yaw, 0, 1, 0, 0, 6, 0, f.s, .1, 0, f.k, 0, 1); const e = (f.m === 2 ? 1.5 : .72) * f.s, L = 2.6 + Math.sin(t * 9 + f.k * 40) * .3, X = q.x + tg.x * e, Y = q.y + .2, Z = q.z + tg.z * e; fx.glow(X, Y, Z, .26, 0x3f9cff, 1, tg.x * L, tg.y * L, tg.z * L); fx.glow(X, Y, Z, .42, 0x8fccff, .9);
      if (t > 5 && Math.sin(t * 1.7 + f.k * 60) > .985 && fx.rand() < .5) { const d = this.P0.clone().addScaledVector(sd, f.o + f.k * 4 - 2); fx.streak([q.x, q.y + .3, q.z], [d.x, d.y + 1.6, d.z], .4, 0xffe2a0, 0, .06, .05, .3); fx.later(.4, () => fx.part(5, d.x, d.y + 1.6, d.z, 0, 0, 0, .3, 1.4, .3, 0xffd890, 1)); } }
    if (t > .6 && t > this.next) { this.next = t + .045; for (let i = 0; i < 4 + fx.tier * 2; i++) { const o = (fx.rand() * 2 - 1) * 12, big = fx.rand() < .22, q = this.P0.clone().addScaledVector(sd, o).addScaledVector(tg, -1.2), up = (big ? 9 : 4) * (.5 + fx.rand() * .7), bk = -1 - fx.rand() * 3; if (i & 1) fx.part(0, q.x, q.y + .6, q.z, tg.x * bk, up * .7, tg.z * bk, 1.7 + fx.rand(), .5, big ? 2.4 : 1.4, i % 4 === 1 ? 0xff5a14 : 0xff8a2a, .30, -2.6, .12); else fx.part(2, q.x, q.y + .6, q.z, tg.x * bk + (fx.rand() - .5) * 3, up * 1.25, tg.z * bk + (fx.rand() - .5) * 3, 2.3, .07, .02, 0xffb050, .95, -3.2, .08, .10); } }
    this.dam.mesh.renderOrder = 2; if (t > 3.4) for (let i = -44; i <= 44; i += 2) { const q = this.P0, on = (i * 7919 % 13 + 13) % 13; if (on < 9) fx.glow(q.x + sd.x * i * 1.55, q.y + sd.y * i * 1.55 + 2.1 - (on % 3) * .8, q.z + sd.z * i * 1.55 + .6, i % 14 === 0 ? 1.1 : .42, i % 14 === 0 ? 0xffd9a0 : 0xffb45a, .9); }
    fx.dim = fx.flash = 0; for (const s of [this.dam, this.keep, ...this.ships]) s.flush(); this.dam.mesh.visible = this.keep.mesh.visible = t > 3.4; fx.end(dt); const g = fx.group.parent; this.scene.add(fx.group); gl.render(this.scene, c); if (g) g.add(fx.group);
  }
  dispose() { for (const d of this.disp) d.dispose(); for (const b of [this.dam, this.keep, ...this.ships]) { b.g.dispose(); b.mesh.material.dispose(); } }
}
