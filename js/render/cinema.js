// The two wordless scenes. m9_end: the last order is lifted. m1_dawn: the gate opens and a city gets its day.
// One set for both: the dam seen from below on its dwarf side, gate at the left, the river running away to the dwarf at the upper right.
// Everything is a pure function of t, except sparks. Own scene and camera; shares shader chunks, models and effects.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';
import { FIRE, SKY } from './sky.js';
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lin = (a, b, x) => clamp((x - a) / (b - a), 0, 1), ss = (a, b, x) => { x = lin(a, b, x); return x * x * x * (x * (x * 6 - 15) + 10); }, lerp = (a, b, k) => a + (b - a) * k;
export const LENGTH = { m9_end: 10.5, m1_dawn: 4.8, m9_after: Infinity };   // m9_after: what is left behind the closing cards, no river in it

const HOLD = { p: V(0, 10, 40), l: V(0, 6, -40), fov: 42 }, hold = new T.PerspectiveCamera(HOLD.fov, 915 / 412, .5, 900); hold.position.copy(HOLD.p); hold.lookAt(HOLD.l); hold.updateMatrixWorld(true);
const pt = (x, y, d) => V(x / 50 - 1, 1 - y / 50, .5).unproject(hold).sub(hold.position).normalize().multiplyScalar(d).add(hold.position);   // percent across, percent down, distance
const G = V(-27, 0, -20), A = V(.35, 0, -.937).normalize(), N = V(.937, 0, .35).normalize(), S = 5.9, GAP = 7;       // gate, along the wall (away), out of the wall, size of a bay
const along = (o, n = 0, y = 0) => G.clone().addScaledVector(A, o).addScaledVector(N, n).setY(y);
const GIANT = pt(-7, 6, 372), GR = 150, DWARF = pt(81, 17, 420), N0 = V(0, .8, .6).normalize();
const WAY = [[along(0, -16, .6), 5.4], [along(0, 0, .2), 5.6], [along(0, 13, -.4), 6.2], [pt(47, 74, 53), 7.5], [pt(64, 68, 84), 9], [pt(75, 51, 160), 8], [pt(79.5, 32, 290), 4], [DWARF, .5]], nW = WAY.length - 1, GATE = 1 / nW;
const CURVE = new T.CatmullRomCurve3(WAY.map(q => q[0]), false, 'centripetal'), at = t => CURVE.getPoint(t), tan = t => at(Math.min(1, t + .004)).sub(at(Math.max(0, t - .004))).normalize();
const side = t => V().crossVectors(tan(t), N0).normalize().lerp(A.clone().negate(), 1 - ss(GATE + .03, GATE + .22, t)).normalize(), half = t => { const x = t * nW, i = Math.min(nW - 1, Math.floor(x)); return lerp(WAY[i][1], WAY[i + 1][1], ss(0, 1, x - i)); };
const yawTo = d => Math.atan2(d.z, d.x);

export class Cinema {
  constructor(name, shared, fx, ov, mk, tier) {
    this.name = name; this.t = -1; this.sh = shared; this.fx = fx; this.ov = ov; this.tier = tier; this.cam = new T.PerspectiveCamera(42, 2, .3, 900); this.disp = []; this.batches = {}; this.mk = mk; this.now = 0; this.scene = new T.Scene(); this.scene.matrixWorldAutoUpdate = false;
    const u = this.u = { uDs: { value: new T.Vector2() }, uGs: { value: V(0, 0, 1) }, uDay: { value: V(1, 1, 1) }, uHaze: { value: V(0, 0, 0) }, uDz: { value: 1 }, uHush: { value: 0 }, uCut: { value: V(-1, 9, 1) } };   // uDay: giant, dwarf, stars. uCut: gone below x, not yet above y, heat
    const mat = (v, f, o) => { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...shared, ...u }, depthWrite: false, ...o }); this.disp.push(m); return m; };
    const add = (g, m, o) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = o; this.scene.add(x); this.disp.push(g); return x; };
    const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    add(tri, mat('in vec3 position; out vec2 vS; void main(){ vS = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }', FCOMMON + `uniform sampler2D uGas; uniform vec2 uDs; uniform vec3 uGs, uDay, uHaze; uniform float uDz; in vec2 vS; out vec4 o;\n${SKY}
void main(){ vec2 s = vec2(vS.x*uRes.x/uRes.y, vS.y)*0.5; float t = uTime; vec3 c = vec3(0.0035,0.0032,0.0075); vec2 k = s - uDs*0.35;
  float neb = texture(uGas, k*0.19 + 0.1).r*0.6 + texture(uGas, k*0.57 + 0.5).a*0.4; c += vec3(0.016,0.005,0.011)*smoothstep(0.42,0.75,neb)*uDay.x + vec3(0.003,0.009,0.022)*smoothstep(0.55,0.25,neb);
  c += uDay.z*vec3(0.80,0.86,1.0)*(starLayer(k*38.0, 0.78, 0.07) + 0.55*starLayer(k*83.0 + 9.0, 0.76, 0.10));
  if(uGs.z > 0.0){ float r = length(s - uGs.xy)/uGs.z; vec3 g = giant(s - uGs.xy, uGs.z, t*4.0, 0.0, vec3(0.0))*uDay.x; c = mix(g, c + g, smoothstep(0.997, 1.003, r)); }
  c += uHaze*(0.30 + 1.1*exp(-abs(s.y - uDs.y + 0.10)*4.5) + 1.6*exp(-length(s - uDs)*3.2)) + uHaze.x*vec3(0.05,0.13,0.26)*smoothstep(-0.1, 0.6, s.y);
  c += dwarf((s - uDs)/uDz, t)*uDay.y; o = vec4(grade(c), 1.0); }`, { depthTest: false }), -10);
    if (name === 'm9_end' || name === 'm1_dawn') {
      const n = 260, M = 10, p = [], a = [], ix = []; let run = 0, last = at(0); for (let i = 0; i <= n; i++) { const t = i / n, c = at(t), W = half(t), sd = side(t); run += c.distanceTo(last); last = c; for (let j = 0; j <= M; j++) { const v = j / M * 2 - 1; p.push(c.x + sd.x * v * W, c.y + sd.y * v * W, c.z + sd.z * v * W); a.push(run, v, W, t); } } for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new T.Float32BufferAttribute(a, 4)); g.setIndex(ix);
      this.river = add(g, mat(COMMON + 'in vec3 position; in vec4 aU; uniform mat4 viewMatrix, projectionMatrix; out vec4 vU; void main(){ vU = aU; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }', FCOMMON + `uniform sampler2D uGas; uniform vec3 uCut; in vec4 vU; out vec4 o;\n${FIRE}
void main(){ float x = vU.x, v = vU.y, W = vU.z, k = vU.w, t = uTime; float n = texture(uGas, vec2(x*0.010 - t*0.022, v*0.22)).r, n2 = texture(uGas, vec2(x*0.030 - t*0.05, v*0.55)).a;
  float tail = k - uCut.x + (n2 - 0.5)*0.06, thin = smoothstep(0.0, 0.17, tail), head = uCut.y - k + (n2 - 0.5)*0.05, lead = smoothstep(0.0, 0.015, head);      // it runs dry from the middle of its bed outwards, a thread last of all
  float mid = 1.0 - abs(v)/max(0.08, thin), e = smoothstep(-0.02, 0.50, mid + (n - 0.5)*0.55);
  float h = 0.34 + 0.36*mid + (stream(vec2(x*0.85, v*W*1.05), t*1.9, mid) - 0.5)*0.62 + 0.12*exp(-abs(k - ${GATE.toFixed(4)})*14.0) + 0.40*smoothstep(0.84, 1.0, k) + 0.45*(1.0 - smoothstep(0.0, 0.05, head)); h = mix(h*0.55, h, thin);
  vec3 c = ember(h)*0.62*uCut.z; float a = e*thin*lead; float bed = (1.0 - smoothstep(0.5, 0.95, abs(v) + (n - 0.5)*0.6))*(1.0 - thin)*smoothstep(-0.55, 0.0, tail)*lead*0.40; vec3 cb = vec3(0.16,0.013,0.005)*smoothstep(0.45,0.75,n2);
  o = vec4(grade(c)*a + grade(cb)*bed*(1.0 - a), max(a, bed)); }`, { transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), 8);
    }
    if (name === 'm9_after') this.hush = add(tri.clone(), mat('in vec3 position; out vec2 vS; void main(){ vS = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', FCOMMON + `uniform float uHush; in vec2 vS; out vec4 o; void main(){ float a = 0.80*(1.0 - smoothstep(-1.0, 0.35, vS.x)) + 0.62*(1.0 - smoothstep(-1.0, -0.30, vS.y)); o = vec4(0.0, 0.0, 0.0, max(min(a, 0.88), uHush)); }`, { depthTest: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), 95);   // words stand on the left
    let s = 11; const r = this.r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (name === 'm9_end') { // the six, and everybody who came
      // two by two by two, stern first in the mouth, and the whole weight of the gate on their backs
      this.six = [[.2, .1, .15, 0, .06, .10], [2.15, -.2, .25, 1, -.22, -.10], [.05, .5, 1.62, 1, .26, -.16], [1.75, .2, 1.66, 0, -.12, .12], [.55, -.2, 3.10, 0, .16, .09], [2.3, .7, 3.22, 1, -.34, -.20]].map(([o, n, y, m, w, q], i) => ({ p: along(-GAP + .6 + o, .2 + n, y), roll: q, yaw: w, m, on: 1.3 + [0, 1.12, .62, .34, 1.5, .86][i], k: r() }));
      const T0 = this.T0 = pt(51, 80, 18.5); this.fleet = []; const apart = (x, y, d, m) => !this.fleet.some(f => Math.hypot(f.sx - x, (f.sy - y) * .5) < m * Math.sqrt(40 / Math.max(d, f.d)));
      for (let i = 0; this.fleet.length < 150 && i < 4000; i++) { const far = this.fleet.length >= 58, d = far ? 90 + r() * 200 : 28 + Math.pow(r(), 1.2) * 90, x = 30 + r() * 72, hi = far ? 40 : 52, y = far ? 61 + (r() + r() + r() - 1.5) * 34 : lerp(96, hi, Math.pow((d - 28) / 90, .5)) + (r() - .5) * 14; if (Math.hypot((x - 51) / 13, (y - 79) / 15) < 1 || Math.hypot((x - 71) / 8, (y - 86) / 14) < 1 || (y < 60 && x < 47) || y < 12 || y > 98 || (Math.hypot(x - 81, (y - 17) * 1.2) < 9) || !apart(x, y, d, far ? 1.8 : 4.6)) continue; const p = pt(x, y, d); this.fleet.push({ p, sx: x, sy: y, d, far, m: !far && i % 9 === 4 && d > 36 ? 2 : r() < .45 ? 0 : 1, k: r(), yaw: yawTo(T0.clone().sub(p)) + (r() - .5) * .8 }); }
      this.fleet.sort((a, b) => Math.hypot(a.sx - 51, (a.sy - 79) * 1.5) + a.d * .12 - Math.hypot(b.sx - 51, (b.sy - 79) * 1.5) - b.d * .12); this.fleet.forEach((f, i) => { const u = i / this.fleet.length; f.on = 7.7 + 2.5 * Math.pow(u, .55) + f.k * .14; });
    }
    this.towers = Array.from({ length: 40 }, () => [r(), r(), r()]);
  }
  put(id, p, yaw, scale, o = {}) { let b = this.batches[id]; if (!b) { b = this.batches[id] = this.mk(id); if (id === 'rampart' || id === 'citadel' || id === 'leaf' || id === 'city_wane' || id === 'core_wane' || id === 'stalks') { b.mesh.material.uniforms.uWin = { value: id.endsWith('wane') ? 26 : 62 }; b.mesh.material.uniforms.uStruct01 = { value: 1 }; } this.scene.add(b.mesh); } b.put(p.x, p.y, p.z, yaw, 0, o.spd ?? 0, 0, 0, o.team ?? 6, 0, scale, o.w ?? 0, o.burn ?? 0, o.k ?? .4, o.tilt ?? 0, o.dim ?? 1); }
  look(P, L, fov, shake = 0) { const c = this.cam, t = this.now; c.fov = fov; c.aspect = this.W / this.H; c.position.copy(P); if (shake > .002) c.position.add(V(Math.sin(t * 71) * shake, Math.cos(t * 93) * shake, 0)); c.up.set(0, 1, 0); c.lookAt(L); c.updateProjectionMatrix(); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.sh.uCam.value.copy(c.position); }
  sky(giant = true) { const c = this.cam, q = V(), asp = c.aspect, foc = .5 / Math.tan(c.fov * Math.PI / 360); q.copy(DWARF).project(c); this.u.uDs.value.set(q.z < 1 ? q.x * asp * .5 : 9, q.y * .5); q.copy(GIANT).applyMatrix4(c.matrixWorldInverse); if (!giant || q.z > -20) { this.u.uGs.value.set(0, 0, 0); return; } const D = q.length(); this.u.uGs.value.set(q.x / -q.z * foc, q.y / -q.z * foc, GR / Math.sqrt(D * D - GR * GR) * foc); }
  dam(leafY, dim = 1) { const yaw = yawTo(A), base = -4.2; for (let i = 0; i < 9; i++) { this.put('rampart', along(GAP + 5.2 + (i + .5) * S, -2.2, base), yaw + Math.PI, S * 1.01, { k: this.towers[i][0], dim }); this.put('rampart', along(-GAP - 5.2 - (i + .5) * S, -2.2, base), yaw + Math.PI, S * 1.01, { k: this.towers[i + 9][0], dim }); if (i % 3 === 1) this.put('citadel', along(GAP + 5.2 + i * S * 1.3, -1.8, base), yaw + Math.PI, S * 1.02, { k: .3, dim }); }
    for (const s of [-1, 1]) this.put('citadel', along(s * (GAP + 3.6), -2.6, base), yaw + Math.PI, S * .98, { k: .5, dim }); this.put('leaf', along(0, -1.4, leafY), yaw + Math.PI, 14.6, { dim }); }
  jet(p, d, on, s, hex = 0xffc04a) { if (on <= 0) return; const L = (1.0 + .25 * Math.sin(this.now * 23 + p.y * 9)) * on * 2.6 * s; this.fx.glow(p.x, p.y, p.z, .24 * s, hex, on, -d.x * L, -d.y * L, -d.z * L); this.fx.glow(p.x, p.y, p.z, .55 * s, 0xffdf9a, on); }

  draw(gl, W, H, t, teamU, mood) {
    if (mood !== this.mood) { this.mood = mood; this.since = t; }
    this.W = W; this.H = H; const sh = this.sh, fx = this.fx, dt = this.t < 0 || t < this.t ? 0 : Math.min(.1, t - this.t), fresh = this.t < 0 || t < this.t - .2; this.t = t; this.now = t; if (fresh) { fx.clear(); fx.time = 0; }
    sh.uTime.value = t + 60; fx.begin(t + 60); this.ov.begin(); for (const k in this.batches) this.batches[k].n = 0;
    sh.uTide.value = 1; sh.uFall.value.set(-30, 3.2, 0); sh.uAmb.value.set(.030, .036, .058); teamU.value[6].set(1.0, .62, .06); teamU.value[5].set(.55, .27, 1.0); teamU.value[4].set(.26, .19, .12); sh.uSun.value.copy(DWARF).normalize(); sh.uGi.value.copy(GIANT).normalize(); sh.uDawn.value.set(0, 0, 0, -1e4);
    this[this.name](t, dt, fresh);
    for (const k in this.batches) this.batches[k].flush(); fx.dim = fx.flash = 0; fx.end(dt); this.ov.end(gl.getPixelRatio(), dt); const ps = [fx.group, this.ov.group].map(g => [g, g.parent]); for (const [g] of ps) this.scene.add(g); gl.render(this.scene, this.cam); for (const [g, p] of ps) if (p) p.add(g); return t < LENGTH[this.name];
  }

  // ---------------------------------------------------------------- "Until today."
  m9_end(t, dt) {
    const fx = this.fx, sh = this.sh, IMPACT = 6.0, fall = lin(5.25, IMPACT, t), leafY = lerp(4.75 - .30 * ss(4.0, 4.7, t), -3.6, fall * fall * fall) + (t > IMPACT ? Math.abs(Math.sin((t - IMPACT) * 14)) * .35 * Math.exp(-(t - IMPACT) * 5) : 0);
    const drain = t < IMPACT ? -1 : lerp(GATE - .02, 1.12, Math.pow(lin(IMPACT, 8.6, t), 1.25)), fire = 1 - ss(IMPACT, 7.5, t), dark = ss(6.4, 8.7, t);
    this.u.uCut.value.set(drain, 9, 1); this.u.uDay.value.set(lerp(.8, .045, dark), lerp(.9, .20, ss(7.6, 9.0, t)), lerp(.55, 1.15, dark)); sh.uExpo.value = 1.12 * lerp(0, 1, ss(-.05, .5, t)) * (1 + (t > IMPACT ? .9 * Math.exp(-(t - IMPACT) * 9) : 0));
    sh.uUnder.value.set(.75, .20, .05).multiplyScalar(.10 + .90 * fire); sh.uKeyC.value.set(.62, .78, 1.05).multiplyScalar(lerp(1, .30, dark)); sh.uGiC.value.set(1.5, .34, .13).multiplyScalar(lerp(1, .14, dark));
    // one move: from arm's length to the whole valley
    const k = ss(2.6, 7.8, t), C0 = along(-GAP - 1.6, 11.8, 3.3).addScaledVector(N, -Math.min(t, 3) * .35), q = V().lerpVectors(C0, HOLD.p, k); q.y += Math.sin(Math.PI * k) * 2.2; const L = V().lerpVectors(along(-GAP + 2.6, 0, 2.5), HOLD.l, Math.pow(k, .85)); this.look(q, L, lerp(38, HOLD.fov, k), t > IMPACT ? .55 * Math.exp(-(t - IMPACT) * 4.5) : t > 3.1 && t < 3.9 ? .025 : 0); this.sky(); this.dam(leafY, lerp(.30, .03, dark));
    // light of the fire in the mouth of the gate
    if (fire > .02) { const g = along(0, 3, 2), f = .8 + .2 * Math.sin(t * 9) * Math.sin(t * 5.3); fx.light(g.x, g.y, g.z, 26, 0xff7a24, 1.5 * fire * f, .08); if (dt > 0) for (let i = 0; i < 2; i++) { const p = along((fx.rand() * 2 - 1) * 5.5, 1 + fx.rand() * 6, .2); fx.part(2, p.x, p.y, p.z, N.x * 4, 1.5 + fx.rand() * 3 * fire, N.z * 4, 1.4, .05, .015, 0xffb050, .9 * fire, -2, .1, .08); } }
    // the six
    const ORD = [1, 3, 0, 2, 5, 4], go = i => { const o = i < 0 ? i : ORD[i]; return .5 * ss(3.1 + o * .10, 5.7 + o * .07, t) + .5 * ss(4.6 + o * .08, 10.0, t); }, T0 = this.T0, mid = along(-GAP + 3, 15, 1.6); let prev = null; const lamp = { p: null };
    const pos = this.six.map((f, i) => { const e = go(i), end = T0.clone().add(V([1.5, -2.2, .1, 2.6, -4.2, -1.3][i], [.1, .5, -.4, .9, .2, 1.1][i], [1.0, .6, -2.4, -3.2, -1.8, -4.4][i])), a = V().lerpVectors(f.p, mid.clone().add(V(0, f.p.y * .35, 0)), e), b = V().lerpVectors(mid.clone().add(V(0, f.p.y * .35, 0)), end, e); return a.lerp(b, e); });
    this.six.forEach((f, i) => { const p = pos[i], e = go(i), d = e > .02 ? V().lerpVectors(N, pt(60, 92, 26).sub(p).normalize(), ss(.15, .8, e)).normalize() : N, on = lin(f.on, f.on + .25, t) * (t < f.on + .5 ? .55 + .45 * Math.sign(Math.sin(t * 61 + i)) : 1), jam = 1 - ss(0, .12, e), shudder = t > f.on ? jam * .018 * Math.sin(t * 57 + i * 2) : 0; p.y += shudder;
      this.put(['wane_heavy', 'wane_ranged'][f.m], p, yawTo(d) + f.yaw * jam, lerp(2.05, 1.3, e), { spd: on, burn: .03, team: 4, k: f.k, tilt: f.roll * jam, dim: lerp(-.22, .85, on * lin(f.on, f.on + 1.2, t)) }); const back = p.clone().addScaledVector(d, -1.25); back.y += .42; this.jet(back, d, on * lerp(.75, .5, dark), 1);
      if (i === 2) lamp.p = p.clone().addScaledVector(d, lerp(.75, .4, e)).add(V(0, lerp(1.05, .8, e), 0)); if (dark > 0) { const l = p.clone().addScaledVector(d, .5); fx.glow(l.x, l.y + .6, l.z, .42, 0xffe2a8, dark * .9); }
      if (e > .004 && e < .10 && dt > 0) for (let j = 0; j < 3; j++) fx.part(2, p.x - d.x * .7, p.y + .3, p.z - d.z * .7, N.x * 3 + fx.rand() * 2 - 1, fx.rand() * 3 - 1, N.z * 3 + fx.rand() * 2 - 1, .8, .05, .015, 0xffd890, 1, -4, .1, .1); });
    { const f = .82 + .18 * Math.sin(t * 7.3) * Math.sin(t * 3.1), p = lamp.p; fx.glow(p.x, p.y, p.z, .42, 0xffe0a4, f); fx.glow(p.x, p.y, p.z, 1.9, 0xffa94a, .42 * f); }
    // the Swell throws a rope and leans on it
    const pull = ss(1.6, 3.1, t), e = go(-1.5), swP = V().lerpVectors(along(-GAP + 5, 23, 5), pt(72, 85, 23), ss(3.0, 10.2, t)); if (t > 1.6) { this.put('ebb_siege', swP, yawTo(V().lerpVectors(N, pt(85, 96, 24).sub(swP).normalize(), .6)), 1.5, { team: 5, spd: 1, dim: 1 }); fx.glow(swP.x, swP.y + .4, swP.z, .8, 0xc58fff, .5);
      const bow = pos[3].clone().addScaledVector(N, .8).add(V(0, .4, 0)), tip = V().lerpVectors(swP, bow, ss(1.9, 2.7, t)), slack = lerp(2.2, .06, ss(2.7, 3.15, t)); this.ov.cable([swP.x, swP.y + .4, swP.z], [tip.x, tip.y, tip.z], .035, 0xf6e6c6, 7, 1.9, slack, this.cam.position); if (t > 2.6) pos.forEach((p, i) => { if (i !== 3) this.ov.cable([bow.x, bow.y, bow.z], [p.x + N.x * .7, p.y + .4, p.z + N.z * .7], .018, 0xf6e6c6, 7, 1.5 * ss(2.6, 3, t), lerp(.5, .05, ss(2.8, 3.2, t)), this.cam.position); }); }
    // the blow
    if (dt > 0 && t >= IMPACT && t - dt < IMPACT) { const o = () => (fx.rand() * 2 - 1) * 7; for (let i = 0; i < 90 + this.tier * 60; i++) { const p = along(o(), .5, .3), v = 3 + fx.rand() * 11; fx.part(2, p.x, p.y, p.z, N.x * v * .8 + fx.rand() * 4 - 2, 2 + fx.rand() * 9, N.z * v * .8 + fx.rand() * 4 - 2, 1.2 + fx.rand() * 1.4, .10, .02, i % 3 ? 0xff9a3c : 0xfff0d0, 1, -5, .3, .10); } for (let i = 0; i < 70; i++) { const p = along(o(), .6, .2 + fx.rand() * 3); fx.part(0, p.x, p.y, p.z, N.x * (3 + fx.rand() * 7), .6 + fx.rand() * 2.5, N.z * (3 + fx.rand() * 7), 1.0 + fx.rand() * .5, 1.6, 5.0, i % 3 ? 0xff6a1c : 0xffb060, .24, 0, .9); } fx.light(G.x + N.x * 4, 3, G.z + N.z * 4, 50, 0xffa050, 7, 1.0); }
    // and then, one after another
    for (const f of this.fleet) { const a = lin(f.on, f.on + .10, t) * (t < f.on + .22 && t > f.on + .10 ? .35 : 1), p = f.p, y = p.y + Math.sin(t * .7 + f.k * 30) * .10, s = f.m === 2 ? 1.5 : 1.15, d = V(Math.cos(f.yaw), 0, Math.sin(f.yaw)); if (!f.far) this.put(['wane_heavy', 'wane_ranged', 'wane_siege'][f.m], V(p.x, y, p.z), f.yaw, s, { k: f.k, team: 4, dim: lerp(-.15, .85, a) });
      if (a > 0) { const pop = 1 + 1.8 * Math.exp(-(t - f.on) * 5), z = f.d / 60; if (f.far) { fx.glow(p.x, y, p.z, z * (.42 + .30 * f.k) * pop, f.k > .8 ? 0xffffff : 0xffcf80, .95 * a); continue; } fx.glow(p.x + d.x * .3, y + .75 * s, p.z + d.z * .3, .62 * Math.max(.5, z) * pop, 0xffd890, .95 * a); fx.glow(p.x + d.x * 1.0 * s, y + .3 * s, p.z + d.z * 1.0 * s, .24 * Math.max(.5, z), 0xffffff, .9 * a); if (f.m === 2) fx.glow(p.x, y + .5, p.z, 2.2, 0xffa94a, .28 * a); } }
  }

  // ---------------------------------------------------------------- the first morning
  m1_dawn(t, dt) {
    const fx = this.fx, sh = this.sh, CUT = 2.42; const two = t >= CUT; if (this.river) this.river.visible = !two;
    if (!two) {
      const open = ss(.15, 1.1, t), front = t < .45 ? GATE - .06 : lerp(GATE - .02, 1.06, Math.pow(lin(.45, 2.15, t), 1.5)), arr = ss(2.0, 2.4, t); this.u.uCut.value.set(-1, front, 1.05); this.u.uDay.value.set(.55, .22 + .9 * arr, .9); sh.uExpo.value = 1.1 * ss(-.05, .3, t) * (1 + arr * .35);
      const gl = ss(.4, .9, t); sh.uUnder.value.set(.75, .20, .05).multiplyScalar(.1 + .9 * gl); sh.uKeyC.value.set(.30, .38, .55); sh.uGiC.value.set(1.2, .27, .10); const k = ss(.5, 2.5, t); this.look(V().lerpVectors(V(-9, 6.5, 17), V(4, 12, 30), k), V().lerpVectors(along(1, 0, 3), V(20, 12, -40), k), lerp(46, 40, k), .10 * gl * (1 - k)); this.sky(); this.dam(lerp(-3.6, 5.6, open), .6);
      if (gl > 0) { fx.light(G.x + N.x * 4, 2.5, G.z + N.z * 4, 40, 0xff8a30, 5 * gl, .08); if (dt > 0) for (let i = 0; i < 7; i++) { const p = along((fx.rand() * 2 - 1) * 6, .5, .3), v = 6 + fx.rand() * 10; if (i % 2) fx.part(2, p.x, p.y, p.z, N.x * v, 1 + fx.rand() * 5, N.z * v, 1.3, .08, .02, 0xffc060, 1, -4, .2, .10); else fx.part(0, p.x, p.y, p.z, N.x * v * .8, 1.5, N.z * v * .8, 1.1, 1.0, 3.0, 0xff6a1c, .26, 0, .6); } }
      if (arr > 0) { const p = DWARF.clone().sub(this.cam.position).normalize().multiplyScalar(60).add(this.cam.position); fx.glow(p.x, p.y, p.z, 30 * arr, 0xdfeaff, .95 * arr); fx.glow(p.x, p.y, p.z, 60 * arr, 0x9fb8ff, .5 * arr); }
      this.u.uHaze.value.set(0, 0, 0); return;
    }
    // the city: night, and a line of light coming over the wheat
    const u = t - CUT, sweep = lerp(-6.5, 9, ss(.05, 1.75, u)), day = ss(.2, 1.7, u); sh.uExpo.value = 1.05 * lerp(1.5, 1, ss(0, .28, u)); this.u.uDay.value.set(0, lerp(.9, 1.3, day), lerp(1.2, 0, day)); this.u.uHaze.value.set(.34, .185, .085).multiplyScalar(day); sh.uSun.value.set(.62, .42, -.66).normalize(); sh.uDawn.value.set(-.68, 0, .73, sweep); sh.uKeyC.value.set(1.75, 1.32, .80); sh.uGiC.value.set(.05, .03, .04); sh.uUnder.value.set(.03, .025, .02); sh.uAmb.value.set(lerp(.022, .125, day), lerp(.030, .098, day), lerp(.062, .10, day));
    this.town(u);
    if (dt > 0 && day > .1) for (let i = 0; i < 2; i++) fx.part(0, (fx.rand() - .5) * 3.2, .6 + fx.rand() * .3, (fx.rand() - .5) * 3.2, .12, .10 + fx.rand() * .1, .05, 1.8, .012, .03, 0xffe6a8, .8);
    if (day > .02) { const q = this.cam.position.clone().add(V(.40, .045, -.9).multiplyScalar(60)); fx.glow(q.x, q.y, q.z, 34, 0xffd090, .30 * day); }
  }
  /** The city round its field, from the height of a roof. */
  town(u, field = 1, busy = 9) {
    const fx = this.fx;
    const P = V(-1.75 + u * .20, 1.22 + u * .12, 3.0 + u * .10); this.look(P, V(.45, .42, -1.1), 46); { const q = this.cam.position.clone().add(V(.40, .045, -.9).multiplyScalar(300)); const s = q.project(this.cam); this.u.uDs.value.set(s.x * this.cam.aspect * .5, s.y * .5); this.u.uGs.value.set(0, 0, 0); }
    this.put('city_wane', V(0, 0, 0), .5, 1, { dim: 1 }); if (field > 0) this.put('stalks', V(0, .43, 0), 0, 1, { k: .3 }); for (const [x, y, z, s] of [[7.5, -1.0, -8, 1.2], [-6.5, -1.6, -9, 1.0], [14, -.5, -20, 1.8], [-2, -2.5, -22, 2.0], [-15, -1, -24, 2.2]]) this.put('core_wane', V(x, y, z), x, s, { dim: 1 });
    for (let i = 0; i < busy; i++) { const q = this.towers[i], p = V(lerp(-5, 6, q[0]) + u * .4, 1.2 + q[1] * 2.2, -3 - q[2] * 9); this.put('wane_ranged', p, .2 + q[1], .42, { k: q[0], spd: 1 }); fx.glow(p.x - .3, p.y + .1, p.z, .10, 0xffd24a, .8, -.5, 0, 0); }
  }

  // ---------------------------------------------------------------- behind the last cards: the gate is shut, nothing flows any more
  m9_after(t, dt) {
    const fx = this.fx, sh = this.sh, q = t - (this.since || 0), m = this.mood; this.u.uHush.value = 1 - ss(0, .7, q); this.u.uDz.value = 1; this.u.uHaze.value.set(0, 0, 0); sh.uExpo.value = 1.05; sh.uGiC.value.set(.05, .03, .04); sh.uUnder.value.set(.02, .018, .02);
    if (m === 'disc' || !m) { // the dwarf lives on what lies in its disc. A line of small lights, homeward
      this.look(V(0, 4, 40), V(0, 4, -40), 42); this.u.uGs.value.set(0, 0, 0); this.u.uDs.value.set(.50, .17); this.u.uDz.value = 3.1; this.u.uDay.value.set(.4, .62 + .05 * Math.sin(t * .9), 1.1); sh.uKeyC.value.set(.5, .6, .8); sh.uAmb.value.set(.02, .025, .04);
      for (let i = 0; i < 46; i++) { const a = this.towers[i % 40], u = (i / 46 + t * .0035) % 1, p = V(lerp(26, -30, u) + (a[0] - .5) * 5, lerp(7, -5.5, u) + Math.sin(u * 5) * 1.6 + (a[1] - .5) * 2.6, lerp(-46, 6, u) + a[2] * 6), k = ss(0, .08, u) * (1 - ss(.92, 1, u)); fx.glow(p.x, p.y, p.z, .32 + .22 * a[2], i % 5 ? 0xffd890 : 0xffffff, .9 * k); fx.glow(p.x + .3, p.y - .05, p.z, .12, 0xff9a40, .7 * k, 1.1, .1, -.6); }
      return;
    }
    const night = m === 'dark', dusk = night ? 0 : lerp(1, .42, ss(0, 14, q)); sh.uSun.value.set(.62, night ? .7 : .30, -.66).normalize(); sh.uDawn.value.set(-.68, 0, .73, night ? -60 : lerp(5.5, 1.4, ss(0, 14, q)));
    this.u.uDay.value.set(0, night ? 0 : .20 + .55 * dusk, night ? 1.3 : 1 - .8 * dusk); if (!night) this.u.uHaze.value.set(.30, .125, .065).multiplyScalar(.75 * dusk); sh.uKeyC.value.set(1.5, .92, .46).multiplyScalar(dusk); sh.uAmb.value.set(lerp(.030, .085, dusk), lerp(.036, .060, dusk), lerp(.070, .080, dusk)); this.town(1.2 + Math.min(q, 40) * .02, night ? 0 : 1, night ? 0 : 9);
    if (night) { // six lamps come in over the roofs, and one of them is the old one
      for (let i = 0; i < 6; i++) { const a = this.towers[i + 20], u = 1 - Math.exp(-q * .16), p = V(lerp(7.5, 1.6, u) + [0, .9, -.7, 1.5, .4, 2.1][i], lerp(3.4, 1.75, u) + [0, .28, .22, -.12, .55, .34][i], lerp(-11, -2.6, u) - [0, .6, 1.2, 1.5, 2.2, 2.6][i]); this.put(i % 2 ? 'wane_ranged' : 'wane_heavy', p, 2.35, .50, { team: 4, k: a[0], spd: .5, burn: .1, dim: .30 }); fx.glow(p.x - .12, p.y + .34, p.z, i ? .16 : .30, 0xffe2a8, 1); if (!i) fx.glow(p.x - .12, p.y + .34, p.z, 1.1, 0xffa94a, .34 + .08 * Math.sin(t * 6.1) * Math.sin(t * 2.7)); }
      for (let i = 0; i < 60; i++) { const a = this.towers[i % 40], b = this.towers[(i * 7 + 3) % 40], x = lerp(-1.4, 1.5, a[0]), z = lerp(-1.35, .9, b[1]); if (x * x + z * z < 2.2) fx.glow(x, .50 + .02 * a[2], z, .045 + .03 * b[2], 0xffc878, .55 + .35 * Math.sin(t * (1 + a[2]) + i)); }   // the field is cut; people stand on it with lamps
    }
  }
  dispose() { for (const d of this.disp) d.dispose(); for (const k in this.batches) { const b = this.batches[k]; b.g.dispose(); b.mesh.material.dispose(); } }
}
