// Things that must always read: squad emblems with one health bar, order lines, cables.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';
import { srgb } from './palette.js';

// 24x24 stroke glyphs. The five roles use the same drawings as the HUD cards, so a badge and its card are one thing.
const G = {
  heavy: 'M5 5h14v8l-7 7-7-7z', ranged: 'M3 12h12M15 7l6 5-6 5zM6 8v8', fast: 'M4 6l6 6-6 6M12 6l6 6-6 6', caster: 'M12 12a2 2 0 1 1 2 2 4.5 4.5 0 1 1 2.5-6.500A8 8 0 1 0 19 16',
  siege: 'M4 20v-7a8 8 0 0 1 16 0v7M9 20v-6a3 3 0 0 1 6 0v6', scout: 'M2.5 12c5-7 14-7 19 0-5 7-14 7-19 0zM12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
  pick: 'M5 9c4-5 10-5 14 0M12 5v15', cut: 'M3 12h6M15 12h6M9 7l6 10',
};
export const GLYPHS = Object.keys(G);
const CELL = 128, COLS = 8;
function atlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  GLYPHS.forEach((k, i) => { g.save(); g.translate((i % COLS) * CELL + 10, Math.floor(i / COLS) * CELL + 10); g.scale(4.5, 4.5); g.lineWidth = 2.7; g.stroke(new Path2D(G[k])); g.restore(); });
  g.font = '800 104px system-ui,-apple-system,Roboto,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  '0123456789'.split('').forEach((d, i) => { const n = 8 + i; g.fillText(d, (n % COLS) * CELL + 64, Math.floor(n / COLS) * CELL + 70); });
  const t = new T.CanvasTexture(c); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 2; t.colorSpace = T.NoColorSpace; return t;
}
export const F = { own: 1, lost: 2, sel: 4, shaken: 8, rout: 16, cargo: 32, warn: 64 };

const EM_VERT = COMMON + /* glsl */`
in vec3 position; in vec4 iA, iB, iC, iD; uniform mat4 viewMatrix, projectionMatrix; uniform float uDpr; out vec2 vP; flat out vec4 vB; flat out vec4 vC; flat out vec4 vD;
void main(){ vec4 c = projectionMatrix*viewMatrix*vec4(iA.xyz,1.0); float s = iD.w; vP = position.xy*vec2(38.0,44.0); vec2 px = vP*s + vec2(iB.x, iA.w); px.y = px.y; c.xy += px*2.0*uDpr/uRes*c.w; c.z = -c.w*0.99; gl_Position = c; vB = iB; vC = iC; vD = iD; vP.y = -vP.y; }`;
const EM_FRAG = FCOMMON + /* glsl */`
uniform sampler2D uAtlas; uniform float uUi; in vec2 vP; flat in vec4 vB; flat in vec4 vC; flat in vec4 vD; out vec4 o;
float bit(float f, float b){ return step(0.5, mod(floor(f/b), 2.0)); }
float glyph(float i, vec2 q){ if(abs(q.x) > 0.5 || abs(q.y) > 0.5) return 0.0; vec2 c = vec2(mod(i,8.0), floor(i/8.0)); return smoothstep(0.35,0.62, texture(uAtlas, (c + q + 0.5)*vec2(0.125,0.25), -0.6).r); }
void over(inout vec4 d, vec3 c, float a){ d = vec4(c*a + d.rgb*(1.0-a), a + d.a*(1.0-a)); }
void main(){
  float fl = vB.w, own = bit(fl,1.0), lost = bit(fl,2.0), sel = bit(fl,4.0), rout = bit(fl,16.0), warn = bit(fl,64.0); vec2 p = vP; vec4 c = vec4(0.0); vec3 tm = vC.rgb, ink = vec3(0.030,0.065,0.090); float aa = fwidth(p.x);
  #define FILL(d) (1.0 - smoothstep(-aa*0.6, aa*0.6, d))
  float bar = 18.0;
  if(vB.z < 0.5){
    vec2 q = abs(p); float d = own > 0.5 ? length(max(q - 9.0, 0.0)) + min(max(q.x,q.y) - 9.0, 0.0) - 5.0 : (q.x + q.y - 15.5)*0.7071 - 3.0;
    float peri = own > 0.5 ? (q.x > q.y ? p.y*sign(p.x) : -p.x*sign(p.y)) : (p.x*sign(p.y)); 
    over(c, vec3(0.0), (1.0 - smoothstep(-1.0,5.0,d - 0.5 + max(0.0,-p.y)*0.05))*0.42);
    if(sel > 0.5){ over(c, vec3(1.0), FILL(abs(d - 4.6) - 1.0)*(0.8+0.2*sin(uUi*6.0))); }
    if(lost < 0.5){ over(c, ink, FILL(d - 1.6)); vec3 f = own > 0.5 ? tm*(1.05 - 0.22*smoothstep(-13.0,13.0,p.y)) : mix(ink*1.3, tm*0.35, smoothstep(12.0,-14.0,p.y)*0.6); over(c, f, FILL(d)); if(own < 0.5) over(c, tm, FILL(abs(d + 1.1) - 1.15)); else over(c, vec3(1.0), FILL(abs(d + 0.7) - 0.6)*0.42*smoothstep(4.0,-12.0,p.y)); }
    else { over(c, ink, FILL(d)*0.50); float dash = smoothstep(0.42,0.5,abs(fract(peri/7.2 + uUi*0.35) - 0.5)*1.25); over(c, ink, FILL(abs(d) - 2.3)*dash*0.8); over(c, tm, FILL(abs(d) - 1.25)*dash); }
    vec3 ic = own > 0.5 ? (lost > 0.5 ? tm : ink*0.8) : vec3(0.97); over(c, ic, glyph(vB.y, p/(own > 0.5 ? 23.0 : 18.5)));
    bar = own > 0.5 ? 20.5 : 24.0;
    for(int i = 0; i < 3; i++){ if(float(i) < vC.w && vC.w > 1.5){ vec2 e = abs(p - vec2((float(i) - (vC.w - 1.0)*0.5)*6.0, own > 0.5 ? -19.5 : -23.0)); float g = e.x + e.y - 2.6; over(c, ink, FILL(g*0.7 - 1.2)); over(c, vec3(1.0), FILL(g*0.7)); } }
    if(bit(fl,32.0) > 0.5){ float g = length(p - vec2(14.0,-14.0)); over(c, ink, FILL(g - 5.0)); over(c, vec3(1.0), FILL(g - 3.4)); }
  }
  if(vB.z < 1.5){ float hp = vC.w < -0.5 ? -vC.w - 1.0 : vD.x; vec2 e = abs(p - vec2(0.0, bar)); float w = vB.z < 0.5 ? 17.0 : 20.0; float b = max(e.x - w, e.y - 2.6); over(c, ink, FILL(b - 1.0)*0.92); float x = (p.x + w)/(2.0*w); vec3 hc = rout > 0.5 || vD.x < 0.33 ? vec3(1.0,0.36,0.28) : (own > 0.5 ? vec3(0.94,0.98,1.0) : tm); float tr = FILL(max(e.x - w + 0.5, e.y - 1.8)); over(c, vec3(0.75,0.22,0.16), tr*step(x, vD.z)*0.8); over(c, hc, tr*step(x, vD.x)); }
  if(vD.y >= 0.0){ float n = floor(vD.y + 0.5), dn = n > 99.5 ? 3.0 : (n > 9.5 ? 2.0 : 1.0); float yy = vB.z < 0.5 ? (own > 0.5 ? -26.0 : -30.0) : 0.0; vec2 q = p - vec2(0.0, yy); float w = dn*7.2; float bx = max(abs(q.x) - w*0.5 - 3.5, abs(q.y) - 6.8); over(c, ink, FILL(bx)*0.86);
    float k = floor((q.x + w*0.5)/7.2); if(k >= 0.0 && k < dn){ float dv = floor(mod(n/pow(10.0, dn - 1.0 - k) + 0.001, 10.0)); vec2 g = vec2(q.x + w*0.5 - (k + 0.5)*7.2, q.y)/14.5; over(c, warn > 0.5 ? vec3(1.0,0.75,0.4) : vec3(0.90,0.96,1.0), glyph(8.0 + dv, g)); } }
  if(c.a < 0.004) discard; o = c;
}`;

const RIB_VERT = COMMON + /* glsl */`
in vec3 position; in vec3 aUv; in vec4 aCol; uniform mat4 viewMatrix, projectionMatrix; out vec3 vUv; out vec4 vCol;
void main(){ vUv = aUv; vCol = aCol; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); if(aUv.z < 3.5) gl_Position.z -= 0.006*gl_Position.w; if(aUv.z > 9.5){ vUv.z -= 10.0; vCol.a *= 0.62; gl_Position.z = -0.98*gl_Position.w; } }`;
const RIB_FRAG = FCOMMON + /* glsl */`
uniform float uUi; in vec3 vUv; in vec4 vCol; out vec4 o;
void main(){ float d = vUv.x, x = vUv.y, k = floor(vUv.z + 0.5); vec3 c = vCol.rgb; float e = abs(x), aa = fwidth(x), a = 0.0; vec3 ink = vec3(0.02,0.05,0.07);
  if(k < 0.5){ a = 1.0 - smoothstep(0.5,0.5+aa,e); }                                                   // plain
  else if(k < 1.5){ float cas = 1.0 - smoothstep(0.96-aa,0.96,e); float ch = fract((d + e*0.34 - uUi*1.5)*0.95); float ar = smoothstep(0.36,0.42,ch)*(1.0-smoothstep(0.80,0.86,ch)); float body = 1.0 - smoothstep(0.74-aa,0.74,e); c = mix(ink, c*(0.52 + 0.48*ar) + ar*0.12, body); a = cas*0.92; } // order: running chevrons
  else if(k < 2.5){ float ds = step(0.42, fract(d*0.8)); float body = 1.0 - smoothstep(0.42-aa,0.42,e); float cas = 1.0 - smoothstep(0.68-aa,0.68,e); c = mix(ink, c, body); a = cas*ds*0.95; }          // beyond the link
  else if(k < 3.5){ float ln = 1.0 - smoothstep(0.17,0.17+aa,abs(e - 0.55)); float cas = 1.0 - smoothstep(0.96-aa,0.96,e); float ch = step(0.5,fract(d*1.3 - uUi*3.0)); c = mix(ink, c*(0.75+0.35*ch), ln); a = cas*(0.55 + 0.4*ln); }  // one-way burn
  else if(k < 4.5){ float w = pow(1.0 - e, 2.0); float ps = fract(d*0.11 - uTime*0.55); float pl = smoothstep(0.86,0.985,ps)*(1.0 - smoothstep(0.985,1.0,ps)); a = (1.0 - smoothstep(0.20,0.20+aa,e))*0.95 + w*(0.20 + 1.0*pl); c = mix(c, vec3(1.0), (1.0-smoothstep(0.15,0.2+aa,e))*0.55 + pl*w*0.6); a = min(a,1.0)*vCol.a; o = vec4(c*a, a*0.6); return; }   // live cable
  else if(k < 5.5){ a = (1.0 - smoothstep(0.22,0.22+aa,e))*0.75; c = vec3(0.35,0.38,0.45); }                    // dead cable
  else { a = (1.0 - smoothstep(0.25,1.0,e))*0.5; }
  a *= vCol.a; o = vec4(c*a, a); }`;

const BL = { transparent: true, depthWrite: false, glslVersion: T.GLSL3, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
export class Overlay {
  constructor(shared) {
    this.u = { uUi: { value: 0 }, uDpr: { value: 1 }, uAtlas: { value: atlas() } }; this.group = new T.Group();
    this.cap = 48; this.a = new Float32Array(this.cap * 16); const q = new T.PlaneGeometry(2, 2), g = this.eg = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.buf = new T.InstancedInterleavedBuffer(this.a, 16, 1); this.buf.setUsage(T.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    this.em = new T.Mesh(g, new T.RawShaderMaterial({ ...BL, depthTest: false, vertexShader: EM_VERT, fragmentShader: EM_FRAG, uniforms: { ...shared, ...this.u } })); this.em.frustumCulled = false; this.em.renderOrder = 80;
    this.rc = 9600; this.rp = new Float32Array(this.rc * 10); const rg = this.rg = new T.BufferGeometry(); this.rb = new T.InterleavedBuffer(this.rp, 10); this.rb.setUsage(T.DynamicDrawUsage); rg.setAttribute('position', new T.InterleavedBufferAttribute(this.rb, 3, 0)); rg.setAttribute('aUv', new T.InterleavedBufferAttribute(this.rb, 3, 3)); rg.setAttribute('aCol', new T.InterleavedBufferAttribute(this.rb, 4, 6));
    const mk = o => { const m = new T.Mesh(rg, new T.RawShaderMaterial({ ...BL, side: T.DoubleSide, vertexShader: RIB_VERT, fragmentShader: RIB_FRAG, uniforms: { ...shared, ...this.u } })); m.frustumCulled = false; m.renderOrder = o; return m; };
    this.rib = mk(35); this.group.add(this.em, this.rib); this.begin();
  }
  begin() { this.n = 0; this.v = 0; }
  emblem(x, y, z, offX, offY, glyph, kind, flags, hex, level, hp, num, ghost, scale) { if (this.n >= this.cap) return; const c = srgb(hex); this.a.set([x, y, z, offY, offX, glyph, kind, flags, c[0], c[1], c[2], level, hp, num, ghost, scale], this.n++ * 16); }
  _vert(x, y, z, d, s, k, c, a) { const o = this.v++ * 10, p = this.rp; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = d; p[o + 4] = s; p[o + 5] = k; p[o + 6] = c[0]; p[o + 7] = c[1]; p[o + 8] = c[2]; p[o + 9] = a; }
  /** Line lying on the ground. pts: [[x,z],...] in cells; hAt(x,z) height. Returns end point and heading. */
  ground(pts, w, hex, kind, al, hAt, d0 = 0) {
    const c = srgb(hex), P = resample(smooth(pts), .45); if (P.length < 2) return null; let d = d0, prev = null;
    for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * w, nz = (b[0] - a[0]) / L * w; const p = P[i], y = Math.max(hAt(p[0], p[1]), hAt(p[0] + nx, p[1] + nz), hAt(p[0] - nx, p[1] - nz)) + .07; const cur = [p[0] + nx, y, p[1] + nz, p[0] - nx, y, p[1] - nz, d]; const hid = hAt.over && hAt.over(p[0], p[1]) ? 10 : 0;
      if (prev && this.v + 6 <= this.rc) { const q = prev, k = kind + hid; this._vert(q[0], q[1], q[2], q[6], 1, k, c, al); this._vert(q[3], q[4], q[5], q[6], -1, k, c, al); this._vert(cur[0], cur[1], cur[2], d, 1, k, c, al); this._vert(cur[0], cur[1], cur[2], d, 1, k, c, al); this._vert(q[3], q[4], q[5], q[6], -1, k, c, al); this._vert(cur[3], cur[4], cur[5], d, -1, k, c, al); }
      prev = cur; if (i < P.length - 1) d += Math.hypot(P[i + 1][0] - p[0], P[i + 1][1] - p[1]); }
    const e = P[P.length - 1], f = P[Math.max(0, P.length - 3)]; return { x: e[0], z: e[1], a: Math.atan2(e[1] - f[1], e[0] - f[0]), d };
  }
  arrow(x, z, a, s, hex, al, hAt) { const c = srgb(hex), ink = [.02, .05, .07], y = hAt(x, z) + .12; const tri = (k, col, dy) => { const P = [[1.15 * k, 0], [-.75 * k, .95 * k], [-.32 * k, 0], [-.75 * k, -.95 * k]].map(([u, v]) => [x + (u * Math.cos(a) - v * Math.sin(a)) * s, z + (u * Math.sin(a) + v * Math.cos(a)) * s]); if (this.v + 6 > this.rc) return; for (const i of [0, 1, 2, 0, 2, 3]) this._vert(P[i][0], y + dy, P[i][1], 0, 0, 0, col, al); }; tri(1.28, ink, 0); tri(1, c, .01); }
  /** Hanging cable between two points in the air. */
  cable(a, b, w, hex, kind, al, sag, cam) { const c = srgb(hex), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), N = Math.max(6, Math.min(18, Math.round(L / 1.1))); let prev = null; for (let i = 0; i <= N; i++) { const t = i / N, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t); const tx = b[0] - a[0], ty = b[1] - a[1] - sag * 4 * (1 - 2 * t), tz = b[2] - a[2], vx = cam.x - x, vy = cam.y - y, vz = cam.z - z; let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx; const l = Math.hypot(sx, sy, sz) || 1; sx *= w / l; sy *= w / l; sz *= w / l; const cur = [x + sx, y + sy, z + sz, x - sx, y - sy, z - sz, t * L];
    if (prev && this.v + 6 <= this.rc) { const q = prev; this._vert(q[0], q[1], q[2], q[6], 1, kind, c, al); this._vert(q[3], q[4], q[5], q[6], -1, kind, c, al); this._vert(cur[0], cur[1], cur[2], cur[6], 1, kind, c, al); this._vert(cur[0], cur[1], cur[2], cur[6], 1, kind, c, al); this._vert(q[3], q[4], q[5], q[6], -1, kind, c, al); this._vert(cur[3], cur[4], cur[5], cur[6], -1, kind, c, al); } prev = cur; } }
  end(dpr, dt) { this.u.uUi.value += dt; this.u.uDpr.value = dpr; this.eg.instanceCount = this.n; this.em.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * 16); this.buf.needsUpdate = true; } this.rg.setDrawRange(0, this.v); this.rib.visible = this.v > 0; if (this.v) { this.rb.clearUpdateRanges(); this.rb.addUpdateRange(0, this.v * 10); this.rb.needsUpdate = true; } }
  dispose() { this.u.uAtlas.value.dispose(); this.eg.dispose(); this.rg.dispose(); this.em.material.dispose(); this.rib.material.dispose(); }
}
function smooth(p) { if (p.length < 3) return p; let q = p; for (let k = 0; k < 2; k++) { const o = [q[0]]; for (let i = 0; i < q.length - 1; i++) { const a = q[i], b = q[i + 1]; if (i > 0) o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25]); if (i < q.length - 2) o.push([a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(q[q.length - 1]); q = o; } return q; }
function resample(p, st) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / st)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; }
