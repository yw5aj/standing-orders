// Badges: which people, which kind of ship, how much of it is left. Drawn last, in display colours, never bloomed or bent.
import * as T from '../../vendor/three.module.js';
import { HEAD } from './glsl.js';
import { Inst, quad, raw, OVER } from './inst.js';
import { srgb } from './palette.js';
import { P } from '../ui/icons.js';
const NAMES = ['flagship', 'picket', 'frigate', 'lancer', 'tug', 'mote', 'bulk', 'spine', 'root', 'shard', 'stone', 'needle', 'anchor', 'star', 'hook', 'winch'];
export const GLYPH = Object.fromEntries(NAMES.map((k, i) => [k, i]));
export const BF = { own: 1, ghost: 2, sel: 4, flag: 8, pend: 16 };
function atlas() { const S = 96, c = document.createElement('canvas'); c.width = S * 8; c.height = S * 4; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; NAMES.forEach((k, i) => { g.save(); g.translate((i % 8) * S + 9, Math.floor(i / 8) * S + 9); g.scale(3.25, 3.25); g.lineWidth = 2.5; g.stroke(new Path2D(P[k] || 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12')); g.restore(); }); const t = new T.CanvasTexture(c); t.flipY = false; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 2; t.colorSpace = T.NoColorSpace; return t; }
const V = HEAD + `in vec3 position; in vec4 iA, iB, iC; uniform float uDpr; out vec2 vP; flat out vec4 fA; flat out vec4 fB; flat out vec4 fC; void main(){ vP = vec2(position.x*26.0, -position.y*30.0); vec2 c = (iA.xy + vP*iA.w)*uDpr/uRes*2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); fA = iA; fB = iB; fC = iC; }`;
const F = `precision highp float; uniform sampler2D uAtlas; uniform float uUi; in vec2 vP; flat in vec4 fA; flat in vec4 fB; flat in vec4 fC; out vec4 o;
float bit(float f, float b){ return step(0.5, mod(floor(f/b), 2.0)); }
float gl(float i, vec2 q){ if(max(abs(q.x), abs(q.y)) > 0.5) return 0.0; return smoothstep(0.32, 0.62, texture(uAtlas, (vec2(mod(i,8.0), floor(i/8.0)) + q + 0.5)*vec2(0.125,0.25), -0.5).r); }
void over(inout vec4 d, vec3 c, float a){ d = vec4(c*a + d.rgb*(1.0 - a), a + d.a*(1.0 - a)); }
void main(){ vec2 p = vP; float fl = fC.x, own = bit(fl,1.0), gh = bit(fl,2.0), sel = bit(fl,4.0), flag = bit(fl,8.0), pend = bit(fl,16.0), hp = fC.y, back = fC.z, aa = fwidth(vP.x)*0.7; vec4 c = vec4(0.0); vec3 tm = fB.rgb, ink = vec3(0.018,0.022,0.030);
  #define FI(d) (1.0 - smoothstep(-aa, aa, d))
  // own: a filled round plate. foe: an empty diamond with a thick edge. Told apart by shape, in any colour.
  vec2 m = p - vec2(0.0,-2.0), q = abs(m); float d = own > 0.5 ? length(q) - 11.5 : (q.x + q.y - 15.5)*0.7071; float dim = gh > 0.5 ? 0.42 : 1.0;
  over(c, vec3(0.0), (1.0 - smoothstep(0.0, 6.0, d))*0.45*dim);
  if(sel > 0.5) over(c, vec3(1.0), FI(abs(d - 3.6) - 0.8));
  if(own > 0.5){ over(c, gh > 0.5 ? ink : tm*(1.0 - 0.012*(p.y + 12.0)), FI(d)*mix(0.95, 0.6, gh)); over(c, gh > 0.5 ? tm : ink, gl(fB.a, m/20.0)*0.94); if(gh > 0.5) over(c, tm, FI(abs(d) - 0.7)); }
  else { over(c, ink, FI(d - 0.5)*0.90*mix(1.0, 0.6, gh)); over(c, tm, FI(abs(d + 0.6) - 1.25)*(gh > 0.5 ? step(0.45, fract((p.x - p.y)*0.16)) : 1.0)); over(c, mix(tm, vec3(1.0), 0.25), gl(fB.a, m/16.0)*dim); }
  if(flag > 0.5) over(c, vec3(1.0,0.95,0.86), FI(abs(length(m) - 14.6) - 0.55)*0.9);
  if(pend > 0.5){ float g = length(p - vec2(12.0,-12.0)); over(c, ink, FI(g - 3.6)); over(c, vec3(1.0,0.93,0.80), FI(g - 2.3)*(0.6 + 0.4*sin(uUi*7.0))); }
  vec2 e = abs(p - vec2(0.0, 17.0)); float w = 14.0; over(c, ink, FI(max(e.x - w - 1.2, e.y - 2.8))*0.9*dim); float x = (p.x + w)/(2.0*w), tr = FI(max(e.x - w, e.y - 1.6)); vec3 hc = hp < 0.34 ? vec3(1.0,0.45,0.32) : own > 0.5 ? vec3(0.96,0.98,1.0) : tm; over(c, vec3(0.62,0.22,0.16), tr*step(x, back)*0.8*dim); over(c, hc, tr*step(x, hp)*dim);
  if(fC.w > 1.5){ float s = 2.0*w/fC.w, u = abs(fract((p.x + w)/s + 0.5) - 0.5)*s; over(c, ink, tr*(1.0 - smoothstep(0.35, 0.35 + aa*1.5, u))*0.9); }
  if(c.a < 0.004) discard; o = c*fA.z; }`;
export class Badges {
  constructor(sh) { this.u = { uAtlas: { value: atlas() }, uUi: { value: 0 }, uDpr: { value: 1 } }; this.b = new Inst(quad(), raw(sh, V, F, { ...OVER, depthTest: false, side: 2 }, this.u), 96, 3, 90); this.scene = new T.Scene(); this.scene.add(this.b.mesh); this.cam = new T.Camera(); }
  begin() { this.b.n = 0; }
  put(x, y, scale, hex, glyph, flags, hp, back, n, alpha = 1) { const c = srgb(hex); this.b.put(x, y, alpha, scale, c[0], c[1], c[2], GLYPH[glyph] ?? 13, flags, hp, back, n > 12 ? 0 : n); }
  draw(gl, dpr, dt) { this.u.uUi.value += dt; this.u.uDpr.value = dpr; this.b.flush(); if (!this.b.n) return; const a = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(null); gl.render(this.scene, this.cam); gl.autoClear = a; }
  dispose() { this.u.uAtlas.value.dispose(); this.b.dispose(); }
}
