// The opening shot (docs/story.md): the giant, a river falling from its tip into one blinding point; then the camera
// tears backwards and there is a dam across the fire, spray that could swallow a moon, and a line of small blue lights going up against it.
// Own scene, own camera; shares only the shader chunks, the detail texture and the models.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';
import { FIRE, SKY } from './sky.js';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;

// The held frame is composed in screen terms (percent across, percent down, distance) and unprojected once: name and menu own the left third,
// the dwarf hangs at 50 / 16, the giant fills the right, the river comes over the dam towards us, swings left and climbs away to the dwarf.
const HOLD = { p: [-14, 14.2, 10], l: [-5, 7.2, -90], fov: 42 }, hold = new T.PerspectiveCamera(HOLD.fov, 915 / 412, .5, 900); hold.position.set(...HOLD.p); hold.lookAt(...HOLD.l); hold.updateMatrixWorld(true);
const pt = (x, y, d) => new T.Vector3(x / 50 - 1, 1 - y / 50, .5).unproject(hold).sub(hold.position).normalize().multiplyScalar(d).add(hold.position);
const GIANT = pt(97, 34, 372), GR = 172, DWARF = pt(50, 16, 420), N0 = new T.Vector3(0, .80, .60).normalize();
const WAY = [[74, 36, 235, 27], [81, 42.5, 130, 16], [76, 46, 94, 12], [73, 53, 83, 12], [71.5, 79, 79, 12.5], [62, 93, 66, 13], [47, 76, 112, 10], [43.5, 46, 220, 7], [46, 27, 330, 3.4], [50, 16, 420, .5]].map(([x, y, d, w]) => ({ p: pt(x, y, d), w }));
const CURVE = new T.CatmullRomCurve3(WAY.map(q => q.p), false, 'centripetal'), nW = WAY.length - 1, CREST = 2.6 / nW, FOOT = 4 / nW;
const at = t => CURVE.getPoint(t), tan = t => at(Math.min(1, t + .004)).sub(at(Math.max(0, t - .004))).normalize(), DIR = new T.Vector3(.985, 0, -.17).normalize(), side = t => new T.Vector3().crossVectors(tan(t), N0).normalize().multiplyScalar(-1).lerp(DIR, ss(CREST - .16, CREST - .03, t) * (1 - ss(FOOT + .01, FOOT + .10, t))).normalize();
const half = t => { const x = t * nW, i = Math.min(nW - 1, Math.floor(x)); return lerp(WAY[i].w, WAY[i + 1].w, ss(0, 1, x - i)); };

export class Title {
  constructor(shared, detail, fx, mkBatch, tier) {
    this.t = 0; this.shared = shared; this.fx = fx; this.scene = new T.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new T.PerspectiveCamera(40, 2, .5, 900); this.disp = [];
    const u = this.u = { uInv: { value: new T.Matrix4() }, uG: { value: new T.Vector4(GIANT.x, GIANT.y, GIANT.z, GR) }, uD: { value: DWARF.clone() }, uDs: { value: new T.Vector2() }, uGs: { value: new T.Vector3() }, uFade: { value: 0 } };
    const mat = (v, f, o = {}) => { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...shared, ...u }, depthTest: false, depthWrite: false, ...o }); this.disp.push(m); return m; };
    const add = (g, m, o) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = o; this.scene.add(x); this.disp.push(g); return x; };
    const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    // sky, giant and dwarf in screen space: their centres are projected on the CPU
    add(tri, mat(COMMON + 'in vec3 position; out vec2 vS; void main(){ vS = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }', FCOMMON + `uniform sampler2D uGas; uniform vec2 uDs; uniform vec3 uGs; uniform float uFade; in vec2 vS; out vec4 o;\n${SKY}
void main(){ vec2 s = vec2(vS.x*uRes.x/uRes.y, vS.y)*0.5; float t = uTime; vec3 c = vec3(0.0035,0.0032,0.0075); vec2 k = s - uDs*0.35;
  float neb = texture(uGas, k*0.19 + 0.1).r*0.6 + texture(uGas, k*0.57 + 0.5).a*0.4; c += vec3(0.016,0.005,0.011)*smoothstep(0.42,0.75,neb) + vec3(0.003,0.009,0.022)*smoothstep(0.55,0.25,neb);
  c += vec3(0.80,0.86,1.0)*(starLayer(k*38.0, 0.78, 0.07) + 0.55*starLayer(k*83.0 + 9.0, 0.76, 0.10));
  c = giant(s - uGs.xy, uGs.z, t*4.0, 0.0, c); c += dwarf(s - uDs, t); o = vec4(grade(c*uFade), 1.0); }`), -10);
    // the river: a ribbon; v across -1..1, u in cells along
    const N = 240, M = 10, p = [], a = [], ix = []; let run = 0, last = at(0); for (let i = 0; i <= N; i++) { const t = i / N, c = at(t), W = half(t), sd = side(t); run += c.distanceTo(last); last = c; for (let j = 0; j <= M; j++) { const v = j / M * 2 - 1; p.push(c.x + sd.x * v * W, c.y + sd.y * v * W, c.z + sd.z * v * W); a.push(run, v, W, t); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); rg.setAttribute('aU', new T.Float32BufferAttribute(a, 4)); rg.setIndex(ix);
    add(rg, mat(COMMON + 'in vec3 position; in vec4 aU; uniform mat4 viewMatrix, projectionMatrix; out vec4 vU; void main(){ vU = aU; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }', FCOMMON + `uniform sampler2D uGas; uniform float uFade; in vec4 vU; out vec4 o;\n${FIRE}
void main(){ float x = vU.x, v = vU.y, W = vU.z, k = vU.w, t = uTime; float n = texture(uGas, vec2(x*0.006 - t*0.016, v*0.22)).r, mid = 1.0 - abs(v), e = smoothstep(-0.02, 0.50, mid + (n - 0.5)*0.55);
  float past = k - ${CREST.toFixed(4)}, up = 1.0 - smoothstep(-0.006, 0.006, past), fall = smoothstep(0.0, 0.02, past)*(1.0 - smoothstep(${(FOOT - CREST).toFixed(4)} - 0.02, ${(FOOT - CREST).toFixed(4)} + 0.02, past)), foot = exp(-abs(k - ${FOOT.toFixed(4)} - 0.01)*38.0);
  float h = 0.30 + 0.34*mid + (stream(vec2(x*mix(0.80, 0.45, fall), v*W*mix(1.05, 0.95, fall)), t*mix(1.7, 3.4, fall), mid) - 0.5)*mix(0.62, 0.85, fall) + 0.14*up + 0.22*fall + 0.30*foot + 0.50*smoothstep(0.82, 1.0, k);
  float sh = smoothstep(0.015, 0.05, past - ${(FOOT - CREST).toFixed(4)})*(1.0 - smoothstep(0.05, 0.17, past - ${(FOOT - CREST).toFixed(4)}))*(0.55 + 0.45*smoothstep(0.35, 0.75, abs(fract(v*2.5 + 0.5 + (n - 0.5)*0.15) - 0.5)*2.0)); h -= 0.34*sh;   // the towers' shadow lies on the river
  vec3 c = ember(h)*mix(0.48, 0.74, max(up, fall))*(1.0 - 0.45*sh)*uFade; float a = e*smoothstep(0.0, 0.12, k); o = vec4(grade(c)*a, a); }`, { transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), -5);
    // the dam and the fleet
    this.dam = mkBatch('rampart', 0, 40); this.keep = mkBatch('citadel', 0, 24); this.ships = ['wane_heavy', 'wane_ranged', 'wane_siege'].map(id => mkBatch(id, 0, 40)); for (const b of [this.dam, this.keep, ...this.ships]) this.scene.add(b.mesh); for (const b of [this.dam, this.keep]) { b.mesh.material.uniforms.uWin = { value: 30 }; b.mesh.material.uniforms.uStruct01 = { value: 1 }; b.mesh.renderOrder = 2; }
    // the dam stands across the fall, square to the river, receding to the right
    const crest = at(CREST), foot = at(FOOT), S = this.S = 5.9, dir = this.sd = DIR.clone(), yaw = Math.atan2(dir.z, dir.x), base = this.base = new T.Vector3(crest.x, foot.y - 1.6, (crest.z + foot.z) / 2 - 1.5); this.top = base.y + 3.2 * S;
    for (let i = -3; i <= 13; i++) { const o = i * S + (i < 0 ? -9.5 : 12.5); const q = base.clone().addScaledVector(dir, o); this.dam.put(q.x, q.y, q.z, yaw, 0, 0, 0, 0, 7, 0, S * 1.01, 0, 0, (i * .37 + 40) % 1, 0, 1); if ((i + 30) % 3 === 0 || i === -1) this.keep.put(q.x + dir.x * S * (i < 0 ? .5 : -.5), q.y, q.z + 1.0, yaw, 0, 0, 0, 0, 7, 0, S * (.96 + ((i + 9) * 5 % 4) * .05), 0, 0, (i * .37 + 40) % 1, 0, 1); }
    for (const o of [-4.2, 4.4]) { const q = base.clone().addScaledVector(dir, o + 1); this.keep.put(q.x, q.y, q.z + 1.5, yaw, 0, 0, 0, 0, 7, 0, 3.6, 0, 0, .3, 0, 1); }
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; this.fleet = Array.from({ length: 40 }, (_, i) => { const row = i % 20, big = i % 13 === 6; return { m: big ? 2 : r() < .4 ? 0 : 1, o: (row - 9.5) * 1.05 + (r() - .5) * .7, x: Math.abs(row - 9.5) * .8 + (i > 19 ? 5 : 0) + r() * 2, y: 1.2 + r() * 2.4, k: r(), s: big ? .52 : .34 }; });
    this.next = 0;
  }
  /** One frame. hold = seconds after which the camera only breathes. */
  draw(gl, W, H, dt, teamU) {
    this.t += dt; const t = this.t, sh = this.shared, c = this.cam; sh.uTime.value = t + 40; sh.uTide.value = 1; sh.uExpo.value = 1.1; sh.uUnder.value.set(.85, .24, .06); sh.uKeyC.value.set(1.3, 1.6, 2.1); sh.uGiC.value.set(1.9, .44, .18); sh.uSun.value.set(.72, .36, -.60).normalize(); sh.uGi.value.set(-.80, .34, -.50).normalize(); sh.uFall.value.set(-30, 3.2, 0); teamU.value[6].set(.05, .42, 1.0);
    // act one: above the river, beyond the dam, nothing but the two stars. act two: hurled back over the dam. act three: almost still.
    const k = ss(3.0, 5.2, t), h = 1 - Math.exp(-Math.max(0, t - 5) * .16), b = Math.sin(t * .10), P = [lerp(-8, HOLD.p[0], k) + b * .4, lerp(33, HOLD.p[1], k) + b * .2 - h * .3, lerp(-48, HOLD.p[2], k) + h * 1.5 - (3 - Math.min(3, t)) * 2.4], L = [P[0] + 9, P[1] - lerp(4, 7, k), P[2] - 100];
    c.fov = lerp(48, HOLD.fov, k) + 9 * Math.sin(Math.PI * k); c.aspect = W / H; c.position.set(...P); c.up.set(0, 1, 0); c.lookAt(...L); c.updateProjectionMatrix(); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); sh.uCam.value.copy(c.position); const q = new T.Vector3(), asp = c.aspect;
    q.copy(GIANT).project(c); const D = c.position.distanceTo(GIANT), foc = .5 / Math.tan(c.fov * Math.PI / 360); this.u.uGs.value.set(q.x * asp * .5, q.y * .5, GR / Math.sqrt(D * D - GR * GR) * foc); q.copy(DWARF).project(c); this.u.uDs.value.set(q.z < 1 ? q.x * asp * .5 : 9, q.y * .5); this.u.uFade.value = ss(0, 1.6, t);
    const fx = this.fx; if (fx.time > t + 40 || t < dt * 1.5) fx.clear(); fx.begin(t + 40); for (const s of this.ships) s.n = 0; const go = Math.max(0, t - 3.4);
    const tf = FOOT + .055, F0 = this.F0 ||= pt(56, 71, 58), tg = this.tg ||= F0.clone().sub(this.base.clone().add(new T.Vector3(3, 12, 0))).normalize(), fs = this.fs ||= new T.Vector3().crossVectors(tg, new T.Vector3(0, 1, 0)).normalize().multiplyScalar(-1), sd = this.sd, S = this.S, B = this.base, yaw = Math.atan2(-tg.z, -tg.x);
    for (const f of this.fleet) { const x = -4 + f.x + 26 * Math.exp(-go * .22) + Math.sin(t * .6 + f.k * 20) * .3, q = F0.clone().addScaledVector(tg, x).addScaledVector(fs, f.o * .82).addScaledVector(N0, f.y * .8 - 1 + Math.sin(t * .9 + f.k * 30) * .14); this.ships[f.m].put(q.x, q.y, q.z, yaw, 0, 1, 0, 0, 6, 0, f.s, .1, 0, f.k, 0, 1); const e = (f.m === 2 ? 1.5 : .72) * f.s, L = 1.5 + Math.sin(t * 9 + f.k * 40) * .2, X = q.x + tg.x * e, Y = q.y + .08, Z = q.z + tg.z * e; fx.glow(X, Y, Z, .16, 0x3f9cff, 1, tg.x * L, tg.y * L, tg.z * L); fx.glow(X, Y, Z, .36, 0x5fb4ff, 1);
      if (t > 5 && Math.sin(t * 1.7 + f.k * 60) > .985 && fx.rand() < .5) { const d = B.clone().addScaledVector(sd, (f.k - .5) * 50); d.y += 6 + f.k * 9; d.z += 3; fx.streak([q.x, q.y + .1, q.z], [d.x, d.y, d.z], .5, 0xffe2a0, 0, .05, .05, .25); fx.later(.5, () => fx.part(5, d.x, d.y, d.z, 0, 0, 0, .3, 1.2, .3, 0xffd890, 1)); } }
    if (t > .6 && t > this.next) { this.next = t + .045; const n = 5 + fx.tier * 2; for (let i = 0; i < n; i++) { const over = fx.rand() < .45, o = over ? -20 + fx.rand() * 80 : (fx.rand() * 2 - 1) * 12, big = fx.rand() < .2; // fire that will not stay behind the wall
        const X = B.x + sd.x * o, Z = B.z + sd.z * o - 1.5, Y = over ? this.top : B.y + (i & 1 ? 1 : 3.05 * S), v = big ? 1.7 : 1; if (i & 1) fx.part(0, X, Y, Z, fx.rand() - .5, (2 + fx.rand() * 3) * v, .8, 2.2 + fx.rand(), 1.2, (over ? 2.8 : 3.6) * v, i % 4 === 1 ? 0xff5a14 : 0xff8a2a, over ? .22 : .30, -1.2, .12); else fx.part(2, X, Y, Z, (fx.rand() - .5) * 4, (5 + fx.rand() * 6) * v, 1 + fx.rand() * 2.5, 2.6, .10, .03, 0xffb050, .95, -3.4, .08, .12); } }
    if (t > 3.3) for (let i = 0; i < 26; i++) { const o = -24 + i * 4.1, a = i * 7919 % 13; if (o > -10 && o < 12) continue; fx.glow(B.x + sd.x * o, B.y + S * (1.55 + (a % 3) * .75), B.z + sd.z * o + 2.6, a < 3 ? 1.3 : .5, a < 3 ? 0xffd9a0 : 0xffb45a, .75); }
    fx.dim = fx.flash = 0; for (const s of [this.dam, this.keep, ...this.ships]) s.flush(); this.dam.mesh.visible = this.keep.mesh.visible = t > 3.15; fx.end(dt); const g = fx.group.parent; this.scene.add(fx.group); gl.render(this.scene, c); if (g) g.add(fx.group);
  }
  dispose() { for (const d of this.disp) d.dispose(); for (const b of [this.dam, this.keep, ...this.ships]) { b.g.dispose(); b.mesh.material.dispose(); } }
}
