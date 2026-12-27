// Frame plumbing: background -> bent around heavy bodies -> everything else on top (HDR) -> bloom -> tone and grain.
// Low tier and machines without float targets draw straight to the canvas (every material then tone-maps itself).
import * as T from '../../vendor/three.module.js';
import { HEAD, FHEAD, NOISE } from './glsl.js';

const FS = 'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const triGeo = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
export const NLENS = 8;

export class Pipe {
  constructor(gl, shared, tier) {
    this.gl = gl; this.sh = shared; this.cam = new T.Camera(); this.sc = new T.Scene(); this.sc.matrixWorldAutoUpdate = false; this.geo = triGeo(); this.mesh = new T.Mesh(this.geo); this.mesh.frustumCulled = false; this.sc.add(this.mesh); this.bl = []; this.rt = null;
    const ctx = gl.getContext(); this.hdr = !!(ctx.getExtension('EXT_color_buffer_float') || ctx.getExtension('EXT_color_buffer_half_float')); this.tier = tier;
    const m = (f, u) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float;' + FS, fragmentShader: f, uniforms: { ...shared, ...u }, depthTest: false, depthWrite: false, blending: T.NoBlending });
    this.down = m('precision highp float; uniform sampler2D tA; uniform vec2 uT; uniform float uFirst; in vec2 vUv; out vec4 o; vec3 s(vec2 d){ vec3 c = min(texture(tA, vUv + d*uT).rgb, vec3(24.0)); return uFirst > 0.5 ? c/(1.0 + 0.12*max(c.r,max(c.g,c.b))) : c; } void main(){ o = vec4(s(vec2(0.0))*0.25 + 0.1875*(s(vec2(1,1)) + s(vec2(-1,1)) + s(vec2(1,-1)) + s(vec2(-1,-1))), 1.0); }', { tA: { value: null }, uT: { value: new T.Vector2() }, uFirst: { value: 0 } });
    this.up = m('precision highp float; uniform sampler2D tA, tB; uniform vec2 uT; uniform float uK; in vec2 vUv; out vec4 o; vec3 s(vec2 d){ return texture(tA, vUv + d*uT).rgb; } void main(){ vec3 c = s(vec2(0.0))*4.0 + 2.0*(s(vec2(1,0)) + s(vec2(-1,0)) + s(vec2(0,1)) + s(vec2(0,-1))) + s(vec2(1,1)) + s(vec2(-1,1)) + s(vec2(1,-1)) + s(vec2(-1,-1)); o = vec4(texture(tB, vUv).rgb + uK*c/16.0, 1.0); }', { tA: { value: null }, tB: { value: null }, uT: { value: new T.Vector2() }, uK: { value: .8 } });
    this.u = { tA: { value: null }, tB: { value: null }, uBloom: { value: .055 }, uTint: { value: new T.Vector3(1, 1, 1) }, uFade: { value: 1 }, uVig: { value: .35 }, uGrain: { value: .012 } };
    this.fin = m(FHEAD + `uniform sampler2D tA, tB; uniform float uBloom, uFade, uVig, uGrain; uniform vec3 uTint; in vec2 vUv; out vec4 o;
void main(){ vec3 c = texture(tA, vUv).rgb + texture(tB, vUv).rgb*uBloom; vec2 v = vUv - 0.5; c *= 1.0 - uVig*dot(v,v)*2.0; c *= uTint*uFade; c = tone(c);
  float n = h21(gl_FragCoord.xy + fract(uTime*7.13)*311.0) + h21(gl_FragCoord.yx + 91.7 + fract(uTime*3.77)*173.0) - 1.0; float l = dot(c, vec3(0.333)); c += n*(uGrain*(0.35 + 0.9*sqrt(l)) + 0.0028)*min(1.0, uFade*4.0); o = vec4(c, 1.0); }`, this.u);
    // the bent background: the first thing drawn in the main scene
    const lu = this.lu = { tA: { value: null }, uOn: { value: 1 }, uL: { value: Array.from({ length: NLENS }, () => new T.Vector4()) }, uR: { value: Array.from({ length: NLENS }, () => new T.Vector4()) }, uRC: { value: Array.from({ length: NLENS }, () => new T.Vector3()) }, uNL: { value: 0 } };
    const lm = m(FHEAD + `uniform sampler2D tA; uniform vec4 uL[${NLENS}], uR[${NLENS}]; uniform vec3 uRC[${NLENS}]; uniform int uNL; uniform float uOn; in vec2 vUv; out vec4 o;
void main(){ float asp = uRes.x/uRes.y, dark = 1.0; vec2 p = vec2(vUv.x*asp, vUv.y), q = p; vec3 add = vec3(0.0);
  // beta = theta - thetaE^2/theta: outside the ring the world is pushed away, inside it stands on its head
  for(int i = 0; i < uNL; i++){ vec4 L = uL[i], K = uR[i]; vec2 d = p - L.xy; float r2 = dot(d,d), e2 = L.z*L.z; if(r2 > e2*81.0) continue; float r = sqrt(r2), px = 1.0/uRes.y, w = smoothstep(9.0*K.z, 3.5*K.z, r/L.z); dark *= mix(0.55, 1.0, smoothstep(0.55, 1.0, r/L.z)); q -= d*e2/max(r2, e2*0.02)*w;
    // the ring itself: the lamp's light come round every side at once, thickest where the lamp stands, a second thin image across from it
    float an = atan(d.y, d.x) - K.x, ca = cos(an), t = r/L.z - 1.0; float to = pow(0.5 + 0.5*ca, 5.0), ag = pow(0.5 - 0.5*ca, 9.0); float th = (0.006 + 0.016*to)*(1.0 - K.w) + 0.55*px/L.z*(1.0 - 0.35*K.w); float off = 0.035*to - 0.045*ag;
    float g = (t - off)/th, line = exp(-g*g), h2 = (t - off)/(0.05 + 0.10*to), halo = t > off ? exp(-h2) : exp(h2*2.2); float fine = exp(-pow((t + 0.115 - 0.02*to)/(0.004 + 0.55*px/L.z), 2.0))*0.16; float br = 0.10 + 1.9*to + 0.75*ag;
    vec3 hue = mix(uRC[i], vec3(1.0, 0.93, 0.86)*dot(uRC[i], vec3(0.55,0.45,0.2)), 0.38*line*(0.4 + to)); add += hue*K.y*br*(line*1.35 + halo*0.085 + fine);
    if(L.w > 0.0) dark *= smoothstep(L.w - px, L.w + px, r); }
  vec2 uv = vec2(q.x/asp, q.y), cl = clamp(uv, vec2(0.002), vec2(0.998)); float off = exp(-dot(uv - cl, uv - cl)*60.0); vec3 c = uOn > 0.5 ? texture(tA, cl).rgb*off : vec3(0.0); o = vec4(outc(c*dark + add), uOn > 0.5 ? 1.0 : 1.0 - dark); }`, lu);
    if (!this.on) { lm.transparent = true; lm.blending = T.CustomBlending; lm.blendSrc = T.OneFactor; lm.blendDst = T.OneMinusSrcAlphaFactor; }
    this.lensMesh = new T.Mesh(this.geo, lm); this.lensMesh.frustumCulled = false; this.lensMesh.renderOrder = -50;
    if (!shared.uCr.value) this.bake();
  }
  get on() { return this.hdr && this.tier > 0; }
  pass(mat, target) { this.mesh.material = mat; this.gl.setRenderTarget(target); this.gl.render(this.sc, this.cam); }
  size(w, h) {
    if (!this.on) return; if (this.w === w && this.h === h && this.rt) return; this.w = w; this.h = h; this.free(); const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false };
    this.rt = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.tier > 1 ? 4 : 2 }); const bs = this.tier > 1 ? 1 : .8; this.bk = new T.WebGLRenderTarget(Math.round(w * bs), Math.round(h * bs), { ...o, depthBuffer: true }); let x = w >> 1, y = h >> 1; for (let i = 0; i < 6 && x > 6 && y > 6; i++) { x >>= 1; y >>= 1; this.bl.push([new T.WebGLRenderTarget(Math.max(2, x), Math.max(2, y), o), new T.WebGLRenderTarget(Math.max(2, x), Math.max(2, y), o)]); if (!i) { x = Math.max(4, x); } }
  }
  free() { if (this.rt) { this.rt.dispose(); this.bk.dispose(); } for (const [a, b] of this.bl) { a.dispose(); b.dispose(); } this.bl = []; this.rt = null; }
  /** back: what lies behind and is bent; scene: everything else. lens: [{x, y (0..1, y up), e, s (picture heights), a, k, c}] */
  render(back, scene, cam, lens, look = {}) {
    const gl = this.gl, sh = this.sh, L = this.lu, asp = sh.uRes.value.x / sh.uRes.value.y; gl.info.reset(); let n = 0; for (const l of lens || []) if (n < NLENS) { L.uL.value[n].set(l.x * asp, l.y, l.e, l.s || 0); L.uR.value[n].set(l.a || 0, l.k ?? 0, l.win ?? 1, l.thin || 0); L.uRC.value[n++].set(...(l.c || [1, .4, .15])); } L.uNL.value = n; L.uOn.value = this.on ? 1 : 0; this.lensMesh.visible = this.on || n > 0;
    if (!this.on) { sh.uTM.value = 1; const e = sh.uExpo.value; sh.uExpo.value = e * (look.fade ?? 1); gl.setRenderTarget(null); gl.render(back, cam); gl.autoClear = false; gl.render(scene, cam); gl.autoClear = true; sh.uExpo.value = e; return; }
    this.size(sh.uRes.value.x, sh.uRes.value.y); sh.uTM.value = 0; gl.setRenderTarget(this.bk); gl.render(back, cam); L.tA.value = this.bk.texture; gl.setRenderTarget(this.rt); gl.render(scene, cam);
    gl.autoClear = false; let src = this.rt; this.bl.forEach(([a], i) => { const d = this.down.uniforms; d.tA.value = src.texture; d.uT.value.set((i ? .75 : 1.6) / src.width, (i ? .75 : 1.6) / src.height); d.uFirst.value = i ? 0 : 1; this.pass(this.down, a); src = a; });
    let up = this.bl[this.bl.length - 1][0]; for (let i = this.bl.length - 2; i >= 0; i--) { const u = this.up.uniforms; u.tA.value = up.texture; u.tB.value = this.bl[i][0].texture; u.uT.value.set(1 / up.width, 1 / up.height); u.uK.value = 1.05; this.pass(this.up, this.bl[i][1]); up = this.bl[i][1]; }
    const u = this.u; u.tA.value = this.rt.texture; u.tB.value = up.texture; u.uTint.value.set(...(look.tint || [1, 1, 1])); u.uFade.value = look.fade ?? 1; u.uBloom.value = look.bloom ?? .05; u.uVig.value = look.vig ?? .5; this.pass(this.fin, null); gl.autoClear = true;
  }
  /** Rock, cloud and dust are computed once into cube maps; everything on the field reads them. Called again after a lost context. */
  bake() {
    const gl = this.gl, sh = this.sh, S = this.tier > 1 ? 512 : this.tier ? 384 : 256; const cube = (body, size) => { const rt = new T.WebGLCubeRenderTarget(size, { type: T.UnsignedByteType, format: T.RGBAFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false });
      const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float;' + FS, fragmentShader: 'precision highp float;' + NOISE + `uniform int uF; in vec2 vUv; out vec4 o; void main(){ vec2 p = vUv*2.0 - 1.0; vec3 d = uF == 0 ? vec3(1.0,-p.y,-p.x) : uF == 1 ? vec3(-1.0,-p.y,p.x) : uF == 2 ? vec3(p.x,1.0,p.y) : uF == 3 ? vec3(p.x,-1.0,-p.y) : uF == 4 ? vec3(p.x,-p.y,1.0) : vec3(-p.x,-p.y,-1.0); d = normalize(d); ${body} }`, uniforms: { uF: { value: 0 } }, depthTest: false, depthWrite: false, blending: T.NoBlending });
      this.mesh.material = m; const mip = rt.texture.generateMipmaps; for (let i = 0; i < 6; i++) { m.uniforms.uF.value = i; m.uniformsNeedUpdate = true; rt.texture.generateMipmaps = mip && i === 5; gl.setRenderTarget(rt, i); gl.render(this.sc, this.cam); } gl.setRenderTarget(null); m.dispose(); return rt; };
    for (const r of this.baked || []) r.dispose();
    const a = cube('vec4 c = crystal(d, 2.1, 0.34); o = vec4(c.xyz*0.5 + 0.5, clamp(c.w*2.0, 0.0, 1.0));', S), b = cube('vec4 c = crystal(d + 0.03*vec3(vn(d*9.0),vn(d*9.0+5.0),vn(d*9.0+9.0)), 8.5, 0.55); o = vec4(c.xyz*0.5 + 0.5, clamp(c.w*2.0, 0.0, 1.0));', S), c = cube('float w = fbm(d*2.3); o = vec4(fbm(d*3.1 + w*1.6), ridge(d*3.7 + w), fbm(d*15.0 + 3.0), vn(d*70.0)*0.6 + 0.4*vn(d*141.0));', S >> 1);
    sh.uCr.value = a.texture; sh.uCf.value = b.texture; sh.uNo.value = c.texture; this.baked = [a, b, c];
    if (this.t2) this.t2.dispose(); const N = 512, t = this.t2 = new T.WebGLRenderTarget(N, N, { type: T.UnsignedByteType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false });
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float;' + FS, fragmentShader: 'precision highp float;' + NOISE + `in vec2 vUv; out vec4 o; const float P = 6.28318530718; vec4 tor(float f){ float a = vUv.x*P, b = vUv.y*P; return vec4(cos(a), sin(a), cos(b), sin(b))*f; }
float f4(vec4 q){ return 0.5*(fbm(q.xyz + q.w*vec3(0.7,1.3,-0.9)) + fbm(q.wzx*1.1 + q.y*vec3(-0.8,0.6,1.2) + 13.0)); }
void main(){ float a = f4(tor(1.1)), b = f4(tor(2.6) + a*2.0), c = f4(tor(6.0)), g = f4(tor(1.6) + vec4(b*3.0)); o = vec4(smoothstep(0.25,0.75,a), smoothstep(0.25,0.75,b), smoothstep(0.25,0.75,c), smoothstep(0.3,0.7,g)); }`, depthTest: false, depthWrite: false, blending: T.NoBlending });
    this.pass(m, t); m.dispose(); gl.setRenderTarget(null); sh.uTile.value = t.texture;
  }
  dispose() { this.free(); for (const r of this.baked || []) r.dispose(); this.t2.dispose(); this.geo.dispose(); this.down.dispose(); this.up.dispose(); this.fin.dispose(); this.lensMesh.material.dispose(); }
}
