// WORLD 'river': open space over a river of fire, between a red giant and a white dwarf.
// One full-screen pass paints everything that is not a body: the sky (at infinity), the great river far below the plane of battle,
// and the plane itself (the dam's crest = high ground, tongues of the river = deep, the flood's veil on low ground, sight and link).
// Nothing is rendered twice and nothing is transparent, so the cost is one shader per pixel. LITE drops layers on the low tier.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
export const DWARF_DIR = new T.Vector3(.66, .52, -.54).normalize(), GIANT_DIR = new T.Vector3(-.72, .38, -.58).normalize();
export const LIGHT = { key: [1.35, 1.65, 2.1], giant: [2.0, .46, .19], amb: [.050, .060, .092], under: [.62, .17, .045] };

/** Fire: detail-texture lookups only. fire(uv along/across, heat 0..1) -> linear colour. */
export const FIRE = /* glsl */`
vec3 ember(float h){ // black crust, blood, orange, straw
  vec3 c = mix(vec3(0.010,0.004,0.006), vec3(0.30,0.022,0.008), smoothstep(0.05,0.36,h));
  c = mix(c, vec3(1.25,0.24,0.030), smoothstep(0.30,0.62,h)); c = mix(c, vec3(2.3,1.02,0.26), smoothstep(0.58,0.84,h)); return mix(c, vec3(3.0,2.3,1.35), smoothstep(0.84,1.05,h)); }
float flow(vec2 p, float t, float crust){ // p: x along the stream, y across, in cells
#ifdef LITE
  float a0 = texture(uDetail, vec2(p.x*0.021 - t*0.036, p.y*0.105), 0.8).b, b0 = texture(uDetail, vec2(p.x*0.082 - t*0.105, p.y*0.330 + a0*0.3)).b; return (0.24 + (a0 - 0.45)*1.35 + (b0 - 0.45)*1.05)*(1.0 - crust*0.35);
#endif
  vec2 w = texture(uDetail, vec2(p.x*0.030 - t*0.024, p.y*0.075)).rg - 0.5;
  float a = texture(uDetail, vec2(p.x*0.021 - t*0.036, p.y*0.105) + w*0.20, 0.8).b;
  float b = texture(uDetail, vec2(p.x*0.082 - t*0.105, p.y*0.330 + 0.4) - w*0.32, 0.9).b;
  vec4 k = texture(uDetail, vec2(p.x*0.060 - t*0.045, p.y*0.150) + w*0.16);
  float plates = smoothstep(0.40, 0.62, k.b + (a - 0.5)*0.5);                        // floating slag, glowing in the joints
  float h = 0.24 + (a - 0.45)*1.35 + (b - 0.45)*1.05; h *= 1.0 - crust*plates*0.72; return h + crust*k.a*0.10; }
`;
/** Sky: d = direction-like screen coordinates (x right, y up, height = 1). */
export const SKY = /* glsl */`
float starLayer(vec2 p, float dens, float sz){ vec2 i = floor(p), f = fract(p) - 0.5; float h = hash21(i); if(h < dens) return 0.0; vec2 j = vec2(hash21(i + 7.1), hash21(i + 3.7)) - 0.5; return smoothstep(sz, 0.0, length(f - j*0.6))*(0.25 + 0.75*fract(h*91.0)); }
vec3 giant(vec2 q, float R, float t, inout vec3 c){ // q from the centre, R radius. Slow boiling cells, dark spots, limb, prominences
  float r = length(q)/R; vec2 e = q/R; 
  if(r < 1.0){ float z = sqrt(max(0.0, 1.0 - r*r)); vec2 s = e/(0.45 + z*0.9)*R;                            // cells crowd toward the limb
    vec2 w = texture(uDetail, s*0.42 + t*0.0030).rg - 0.5; float a = texture(uDetail, s*0.62 + w*0.22 + vec2(t*0.0022, -t*0.0015), 1.6).b, b = texture(uDetail, s*2.10 - w*0.40 - vec2(t*0.0050, t*0.0036), 1.2).b; vec4 g = texture(uDetail, s*1.45 + w*0.34 + vec2(-t*0.0020, t*0.0026));
    float boil = a*0.62 + b*0.46; float h = smoothstep(0.32, 0.78, boil);
    vec3 m = mix(vec3(0.050,0.003,0.003), vec3(0.30,0.026,0.008), h); m = mix(m, vec3(0.70,0.130,0.022), smoothstep(0.55,1.15,h + (b - 0.45)*1.3)*0.70); m += g.a*vec3(0.10,0.018,0.004)*h; m *= 0.72 + 0.62*smoothstep(0.35,0.65,texture(uDetail, s*0.13 + 0.3).b);
    float limb = 0.30 + 0.70*pow(z, 0.55); m *= limb; m += vec3(1.35,0.30,0.06)*pow(1.0 - z, 9.0)*(0.55 + 0.8*b); return m; }
  float an = atan(e.y, e.x); float fl = textureLod(uDetail, vec2(an*2.2282, r*0.8 - t*0.0035), 1.0).b, f2 = textureLod(uDetail, vec2(an*7.0028, r*2.4 - t*0.009), 1.0).b; float d = r - 1.0;
  c += vec3(1.15,0.17,0.035)*exp(-d*(24.0 - 13.0*fl))*0.55*(0.4 + f2) + vec3(1.5,0.42,0.09)*exp(-d*170.0)*0.7 + vec3(0.070,0.007,0.007)*exp(-d*4.5); return c; }
vec3 dwarf(vec2 q, float t){ // a point that hurts, with its disc. q in heights
  float r = length(q); vec2 e = mat2(0.94,0.34,-0.34,0.94)*q; e.y *= 3.1; float rd = length(e), an = atan(e.y, e.x);
  float sw = textureLod(uDetail, vec2(an*0.31831 + log(rd + 0.004)*0.55 + t*0.020, rd*3.0), 0.0).b; float disc = smoothstep(0.100, 0.030, rd)*smoothstep(0.004,0.012,rd);
  vec3 c = mix(vec3(1.4,0.30,0.05), vec3(1.6,1.45,1.5), smoothstep(0.085,0.018,rd))*disc*(0.35 + 1.15*sw)*(1.0 + 0.55*e.x/max(rd,0.01));
  c += vec3(0.75,0.88,1.25)*(0.0000060/(r*r*r*0.30 + 0.00000050) + 0.00030/(r*r*9.0 + 0.0009))*1.0;
  float cr = exp(-abs(q.y)*420.0)*exp(-abs(q.x)*13.0) + exp(-abs(q.x)*420.0)*exp(-abs(q.y)*20.0); return c + vec3(0.65,0.80,1.2)*cr*0.8*(0.9 + 0.1*sin(t*7.0)); }
`;

const FIELD_VERT = COMMON + /* glsl */`
in vec3 position; uniform vec3 uRight, uUp, uFwd; out vec3 vD; out vec2 vS;
void main(){ vS = position.xy; vD = uFwd + uRight*position.x + uUp*position.y; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const FIELD_FRAG = FCOMMON + /* glsl */`
uniform sampler2D uTerr, uDetail; uniform vec3 uCam; uniform float uLinkOn, uLevel, uRise, uZoom; uniform vec2 uAim; in vec3 vD; in vec2 vS; out vec4 o;
${FIRE}${SKY}
float path(float x){ return 27.0 + 9.5*sin(x*0.052 + 2.6) + 3.0*sin(x*0.121 + 0.7); }      // the great river's bed, in cells of its own layer
void main(){
  vec3 d = vD/-vD.y; vec2 g = uCam.xz + d.xz*uCam.y; float t = uTime;
  vec2 far = uCam.xz + d.xz*(uCam.y + 13.0); vec2 s = vec2(vS.x*uRes.x/uRes.y, vS.y)*0.5 - uAim*vec2(0.34,-0.26);
  float inMap = step(0.0,g.x)*step(0.0,g.y)*step(g.x,uMap.x)*step(g.y,uMap.y);
  vec4 K = texture(uTerr, (g + 4.0)/(uMap.xy + 8.0)); float hi = (K.r - 0.5)*8.0, dp = (K.g - 0.5)*8.0, cl = (K.b - 0.5)*8.0;   // signed cells: inside > 0
  vec4 dt = texture(uDetail, g*0.115); float fl = uTide;
  vec4 fg = texture(uFog, g/uMap.xy); float vis = mix(0.75, fg.r, inMap);

  // the deck hides everything beneath it: where it covers, nothing else is worked out
  float wall = 0.0, wy = 0.0; for(int i = 1; i <= 4; i++){ float k = float(i)*0.36; float a = (texture(uTerr, (vec2(g.x, g.y - k) + 4.0)/(uMap.xy + 8.0)).r - 0.5)*8.0; if(a > 0.0 && wall < 0.5){ wall = 1.0; wy = k - min(a, 0.36); } }
  vec3 c = vec3(0.0045,0.0040,0.0085); float sol = max(hi, cl);
  if(hi < 0.04 && wall < 0.5){
  // ---- infinity
  float neb = texture(uDetail, s*0.23 + 0.17).b;
#ifndef LITE
  neb = neb*0.6 + texture(uDetail, s*0.61 + 0.55).b*0.4;
#endif
  c += vec3(0.017,0.0045,0.0095)*smoothstep(0.42,0.75,neb) + vec3(0.004,0.010,0.024)*smoothstep(0.55,0.25,neb);
  c += vec3(0.80,0.86,1.0)*(starLayer(s*34.0, 0.80, 0.07) 
#ifndef LITE
  + 0.55*starLayer(s*71.0 + 9.0, 0.78, 0.10)
#endif
  );
  vec2 gc = s - vec2(-1.30, 1.31); float bulge = 1.0 + 0.018*fl; c = giant(gc, 1.42*bulge, t, c);
  c += dwarf(s - vec2(0.80, 0.335), t);

  // ---- the great river, thirteen cells below
  float across = far.y - path(far.x), wide = mix(4.4, 6.8, fl); vec2 rv = vec2(far.x + 0.25*across*sin(far.x*0.05), across);
  float edge = (texture(uDetail, vec2(far.x*0.045 - t*0.018, across*0.03)).b - 0.45)*5.5; float in1 = 1.0 - smoothstep(wide*0.55, wide, abs(across) + edge);
  if(in1 > 0.002){ float h = flow(rv, t*(0.7 + 0.8*fl), mix(0.95, 0.30, fl)); h = h*mix(0.74, 1.02, fl) + 0.05*fl; vec3 f = ember(h*(0.35 + 0.65*in1)); c = mix(c, f*mix(0.40,0.50,fl), in1*in1); }
  c += vec3(0.20,0.030,0.008)*exp(-max(0.0, abs(across) - wide*0.5)*0.42)*mix(0.22, 0.75, fl);              // its light on the dust

  // ---- the plane: the flood spreads a thin burning veil over low ground
  float front = uLevel*1.18 - K.a + (dt.b - 0.45)*0.10, cover = smoothstep(0.0, 0.07, front)*inMap*(1.0 - smoothstep(-0.15, 0.05, hi));
  if(cover > 0.003){ float v1 = texture(uDetail, vec2(g.x*0.016 - t*0.030, g.y*0.120 + 0.02*sin(g.x*0.3)) + (dt.rg - 0.5)*0.07, 0.8).b, v2 = texture(uDetail, vec2(g.x*0.040 - t*0.070, g.y*0.27 + 0.3) - (dt.rg - 0.5)*0.08, 0.8).b;
    float w = smoothstep(0.52, 0.80, v1*0.62 + v2*0.46); float lead = (1.0 - smoothstep(0.012, 0.055, front + (v2 - 0.45)*0.10))*smoothstep(0.35, 0.62, v2)*smoothstep(0.02,0.25,abs(uRise));
    c = c*(1.0 - 0.18*cover) + cover*(vec3(0.013,0.0016,0.0010) + ember(0.30 + 0.34*w + lead*0.45)*(0.50*w + lead)*0.50); }
  // tongues of the river that rise into the plane: nobody but light craft crosses these
  float wob = (texture(uDetail, vec2(g.x*0.09 - t*0.030, g.y*0.09)).b - 0.45)*2.4*(1.0 - smoothstep(-1.2, -0.2, cl)); float dd = dp + wob + 0.35*fl;
  if(dd > -1.6){ float inn = smoothstep(-0.05, 0.22, dd); float h = flow(vec2(g.x*1.5, g.y*1.9), t*1.5, mix(0.80,0.25,fl)); h = mix(h*mix(0.72,1.05,fl) + 0.06*fl, mix(0.34,0.52,fl), 0.28); float bank = exp(-abs(dd - 0.12)*5.5);
    vec3 f = ember(h) *0.70 + bank*vec3(1.9,0.72,0.17)*(0.45 + 0.55*fl)*(0.5 + dt.b); c = mix(c, f, inn); c += vec3(0.62,0.12,0.02)*exp(-max(0.0,-dd)*2.6)*(1.0 - inn)*(0.45 + 0.55*fl); }

  }
  // ---- the crest of the dam: a deck wider than a moon, its south wall falling away into the dark
  float px = fwidth(g.x) + 0.001;
  if(hi > -0.03){
    vec2 p1 = floor(g*vec2(0.34,0.5) + vec2(0.0, 0.25)), p2 = floor(g*vec2(0.6,1.7) + vec2(hash21(vec2(floor(g.y*1.7),1.0))*3.0, 0.0)); float big = step(0.70, hash21(floor(g*vec2(0.17,0.25) + 5.0))); float tone = 0.62 + 0.55*big + 0.42*hash21(p1 + 3.0) + 0.14*hash21(p2); vec3 deck = vec3(0.028,0.026,0.031)*tone*(0.55 + 0.9*dt.b);
    vec2 a1 = abs(fract(g*vec2(0.34,0.5) + vec2(0.0,0.25)) - 0.5), a2 = abs(fract(g*vec2(0.6,1.7) + vec2(hash21(vec2(floor(g.y*1.7),1.0))*3.0, 0.0)) - 0.5); float seam = max(smoothstep(0.5 - px*0.9, 0.5, a1.x), smoothstep(0.5 - px*0.9, 0.5, a1.y)); deck *= 1.0 - 0.55*seam - 0.08*max(smoothstep(0.46,0.5,a2.x), smoothstep(0.42,0.5,a2.y));
    vec3 lit = deck*(LKEY*0.52*(0.8 + 0.4*dt.r) + LGI*0.62*(0.6 + 0.8*dt.g)); lit *= 1.45; lit += deck*vec3(1.0,0.25,0.08)*fl*0.8;
    vec2 lp = g*vec2(5.0,7.0); float lh = hash21(floor(lp)); float road = smoothstep(0.045, 0.0, abs(fract(g.y*0.25 + 0.5) - 0.5)*4.0 - 0.02) ; vec2 lf = fract(lp) - 0.5;
    lit += (step(0.965, lh) + step(0.72, lh)*road)*smoothstep(0.34,0.10,length(lf))*mix(vec3(1.5,0.85,0.30), vec3(0.6,0.9,1.4), step(0.985, lh))*0.75;
    vec2 gr = vec2(texture(uTerr, (g + vec2(0.3,0.0) + 4.0)/(uMap.xy + 8.0)).r - K.r, texture(uTerr, (g + vec2(0.0,0.3) + 4.0)/(uMap.xy + 8.0)).r - K.r); vec2 nn = -gr/(length(gr) + 0.002);
    float rim = 1.0 - smoothstep(0.05, 0.05 + px*1.5, abs(hi - 0.06)); lit += rim*(LKEY*0.42*max(0.0, dot(nn, vec2(0.77,-0.63))) + LGI*0.70*max(0.0, dot(nn, vec2(-0.78,-0.62))) + vec3(0.035,0.014,0.008)); lit += smoothstep(0.9,0.0,hi)*0.45*deck*LKEY;
    c = mix(c, lit, smoothstep(-0.03, 0.03, hi)); }
  else if(wall > 0.5){ float k = wy/1.44; vec2 wq = vec2(g.x*6.0, wy*7.0); float hh = hash21(floor(wq)); vec2 wf = fract(wq); float rib = smoothstep(0.38,0.5,abs(fract(g.x*0.8) - 0.5));
    vec3 w = vec3(0.016,0.013,0.018)*(1.2 - 0.6*rib) + vec3(0.42,0.085,0.018)*k*k*(0.35 + 0.65*fl)*(1.0 - 0.5*rib); w += step(0.84,hh)*step(0.3,wf.x)*step(0.35,wf.y)*vec3(1.5,0.80,0.28)*0.75*(1.0 - k)*(1.0 - rib); c = w; }

  // ---- sight, link, borders
  c += vec3(0.10,0.045,0.02)*dynLight(vec3(g.x, 0.0, g.y), vec3(0.0,1.0,0.0))*(0.35 + smoothstep(-0.03,0.03,hi));
  float gy = dot(c, vec3(0.35,0.45,0.2)); c = mix(vec3(gy)*vec3(0.80,0.72,0.95), c, 0.45 + 0.55*vis)*(0.42 + 0.58*vis);
  if(uLinkOn > 0.0){ float f = (fg.g - 0.5)*32.0; float aa = 0.05 + fwidth(f); float ed = 1.0 - smoothstep(0.05, 0.05 + aa, abs(f) - 0.05), dash = step(0.32, fract((g.x + g.y)*0.42 - t*0.25)); float inner = smoothstep(0.0,0.2,f)*(1.0 - smoothstep(0.0,2.4,f));
    c *= 1.0 - inMap*uLinkOn*(1.0 - smoothstep(-0.3,0.2,f))*0.42; c += inMap*uLinkOn*vec3(0.42,0.78,1.0)*(ed*(0.35 + 0.65*dash) + inner*0.10); }
  float od = max(max(-g.x, g.x - uMap.x), max(-g.y, g.y - uMap.y)); c += vec3(0.16,0.20,0.30)*(1.0 - smoothstep(0.03, 0.03 + px*1.5, abs(od)))*step(0.55, fract((g.x + g.y)*0.5))*0.6; c *= 1.0 - 0.35*smoothstep(0.0, 3.0, od);
  o = vec4(grade(c), 1.0);
}`;

const DUST_VERT = COMMON + /* glsl */`
in vec3 position; in vec4 iA; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uCam; uniform float uSpan; out vec2 vU; out vec4 vCol;
void main(){ // sparks and dust in a box that follows the camera: the near ones slide faster, which is what makes the gulf below feel deep
  vec3 q = iA.xyz; q.x += uTime*(0.25 + 0.5*iA.w); q.z += sin(uTime*0.21 + iA.w*40.0)*0.6; vec2 b = vec2(uSpan, uSpan*0.8); vec2 c0 = uCam.xz - vec2(0.0, uCam.y*0.78); vec2 w = mod(q.xz - c0, b) - b*0.5 + c0; float y = q.y;
  vec4 v = viewMatrix*vec4(w.x, y, w.y, 1.0); float s = 0.018 + 0.030*fract(iA.w*7.0); vU = position.xy; v.xy += position.xy*s*vec2(2.6,1.0); gl_Position = projectionMatrix*v;
  float hot = step(0.45, fract(iA.w*13.0)); vCol = mix(vec4(0.42,0.52,0.70,0.5), vec4(1.0,0.48,0.14,0.95), hot*(0.35 + 0.65*uTide)); vCol.a *= 0.45 + 0.55*sin(uTime*(1.0 + iA.w*3.0) + iA.w*60.0); }`;
const DUST_FRAG = FCOMMON + `in vec2 vU; in vec4 vCol; out vec4 o; void main(){ float a = max(0.0, 1.0 - length(vU)); a *= a*max(vCol.a, 0.0); o = vec4(vCol.rgb*a*1.3, 0.0); }`;

/** Signed distances to the three kinds of ground and the order in which the flood arrives, 4 texels per cell, 4 cells of margin. */
function bake(map) {
  const w = map.w, h = map.h, M = 4, Q = 4, W = (w + 2 * M) * Q, H = (h + 2 * M) * Q, src = map.terrain, o = new Uint8Array(W * H * 4);
  const cell = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src ? src[y * w + x] : 0), edge = (x, y) => x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1;
  const kind = (x, y, k) => { const c = cell(x, y); if (k === 2 && edge(x, y)) return false; return c === k || (k === 1 && c === 2 && !edge(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => cell(x + a, y + b) === 1).length >= 1); };
  for (const [ch, k] of [[0, 1], [1, 3], [2, 2]]) { const g = new Uint8Array((w + 2 * M) * (h + 2 * M)), gw = w + 2 * M; for (let y = -M; y < h + M; y++) for (let x = -M; x < w + M; x++) g[(y + M) * gw + x + M] = kind(x, y, k) ? 1 : 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const X = (i + .5) / Q, Y = (j + .5) / Q, cx = Math.floor(X), cy = Math.floor(Y), me = g[cy * gw + cx]; let best = 4; for (let y = Math.max(0, cy - 3); y <= Math.min(h + 2 * M - 1, cy + 3); y++) for (let x = Math.max(0, cx - 3); x <= Math.min(gw - 1, cx + 3); x++) if (g[y * gw + x] !== me) { const dx = Math.max(x - X, 0, X - x - 1), dy = Math.max(y - Y, 0, Y - y - 1), d = Math.hypot(dx, dy); if (d < best) best = d; } o[(j * W + i) * 4 + ch] = clamp((me ? best : -best) / 8 + .5, 0, 1) * 255; } }
  // arrival: how far from the nearest tongue of the river
  const gw = w + 2 * M, gh = h + 2 * M, D = new Float32Array(gw * gh).fill(999); let deep = false; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cell(x, y) === 3) { D[(y + M) * gw + x + M] = 0; deep = true; } if (!deep) for (let x = 0; x < gw; x++) D[x] = 0;
  for (let p = 0; p < 2; p++) { for (let i = gw + 1; i < gw * gh; i++) D[i] = Math.min(D[i], D[i - 1] + 1, D[i - gw] + 1, D[i - gw - 1] + 1.41, D[i - gw + 1] + 1.41); for (let i = gw * gh - gw - 2; i >= 0; i--) D[i] = Math.min(D[i], D[i + 1] + 1, D[i + gw] + 1, D[i + gw + 1] + 1.41, D[i + gw - 1] + 1.41); }
  let far = 1; for (const v of D) if (v < 900) far = Math.max(far, v); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, N = Array.from({ length: 1024 }, r), n = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, q = (i, j) => N[((j & 31) << 5) + (i & 31)]; return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = clamp((i + .5) / Q - .5, 0, gw - 1.01), y = clamp((j + .5) / Q - .5, 0, gh - 1.01), a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, k = b * gw + a; const d = (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + gw] * (1 - u) + D[k + gw + 1] * u) * v; o[(j * W + i) * 4 + 3] = clamp(d / far * .84 + (n(i / Q * .55, j / Q * .55) - .5) * .20 + .06, .01, 1) * 255; }
  { const s = o.slice(); for (let j = 3; j < H - 3; j++) for (let i = 3; i < W - 3; i++) for (const ch of [0, 1]) { const R = ch ? 5 : 3; if (j < R || i < R || j >= H - R || i >= W - R) continue; let a = 0, n = 0; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = x * x + y * y > R * R + 1 ? 0 : 1; a += s[((j + y) * W + i + x) * 4 + ch] * q; n += q; } o[(j * W + i) * 4 + ch] = a / n; } } // round the corners of the grid
  const t = new T.DataTexture(o, W, H); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return { t, cell, edge, kind };
}

export function createRiver(map, { shared, detail, place, tier = 1 }) {
  shared.uMap.value.set(map.w, map.h, 18, 4); shared.uWaterY.value = -9; shared.uTide.value = 0; shared.uSun.value.copy(DWARF_DIR); shared.uGi.value.copy(GIANT_DIR); shared.uKeyC.value.set(...LIGHT.key); shared.uGiC.value.set(...LIGHT.giant); shared.uAmb.value.set(...LIGHT.amb); shared.uFall.value.set(-13, 3.2, 1);
  const zero = new T.DataTexture(new Uint16Array(1), 1, 1, T.RedFormat, T.HalfFloatType); zero.needsUpdate = true; shared.uHeight.value = zero; const B = bake(map);
  const v3 = () => ({ value: new T.Vector3() }), u = { uTerr: { value: B.t }, uDetail: { value: detail }, uLinkOn: { value: 0 }, uLevel: { value: 0 }, uRise: { value: 0 }, uZoom: { value: 1 }, uAim: { value: new T.Vector2() }, uRight: v3(), uUp: v3(), uFwd: v3() };
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const V = a => `vec3(${a.map(x => x.toFixed(3)).join(',')})`;
  const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...shared, ...u }, vertexShader: FIELD_VERT, fragmentShader: FIELD_FRAG, defines: { LKEY: V(LIGHT.key), LGI: V(LIGHT.giant), ...(tier < 1 ? { LITE: 1 } : {}) } });
  const field = new T.Mesh(g, m); field.frustumCulled = false; field.renderOrder = -10; field.matrixAutoUpdate = false;
  field.onBeforeRender = (r, s, c) => { const e = c.matrixWorld.elements, t = Math.tan(c.fov * Math.PI / 360); u.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(t * c.aspect); u.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(t); u.uFwd.value.set(-e[8], -e[9], -e[10]); };
  // dust
  const n = [60, 140, 220][tier], q = new T.PlaneGeometry(2, 2), dg = new T.InstancedBufferGeometry(); dg.index = q.index; dg.setAttribute('position', q.attributes.position); let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; dg.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, () => [r() * 50, -9 + r() * 15, r() * 40, r()]).flat()), 4));
  const dm = new T.RawShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...shared, uSpan: { value: 44 } }, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG }); const dust = new T.Mesh(dg, dm); dust.frustumCulled = false; dust.renderOrder = 58; dust.matrixAutoUpdate = false;
  // walls: dam modules along the river, wrecks elsewhere. All stay under one cell high.
  const banks = [];
  { const P = place('pylon'), W = place('wreck'), R = place('rubble'), K = place('keep'); for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) { const c = B.cell(x, y); if (c === 3) { if (B.cell(x, y + 1) !== 3 || B.cell(x, y - 1) !== 3) banks.push([x + .5, y + .5]); continue; } if (c !== 2) continue;
      const line = B.cell(x - 1, y) === 2 && B.cell(x + 1, y) === 2, near = [-1, 0, 1].some(a => [-1, 0, 1].some(b => B.cell(x + a, y + b) === 3)), crest = B.kind(x, y, 1);
      if (near) P(x + .5, 0, y + .5, 0, 1, r()); else if (crest) { if ((x + y * 2) % 3 === 0) K(x + .5, 0, y + .5, r() * 6.28, .9, r()); } else (r() < .22 ? W : R)(x + .5 + (r() - .5) * .5, -.15 + r() * .25, y + .5 + (r() - .5) * .5, r() * 6.28, .75 + r() * .45, r()); } }
  let level = null, rise = 0, last = null; const flat = () => 0, lineH = () => 0;
  return {
    objects: [field, dust], at: flat, surface: flat, lineH, blocked: (x, z) => B.cell(Math.floor(x), Math.floor(z)) === 2, level: () => level || 0,
    reset() { level = null; last = null; rise = 0; },
    setTier(t) { if ((t < 1) === !!m.defines.LITE) return; if (t < 1) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; },
    update({ view, dt, cam, cast, linkOn }) {
      const td = view.tide || { phase: 'ebb', ticksLeft: 900 }, flood = td.phase === 'flood' || td.phase === 0, target = flood ? 1 : 0, since = 45 - (td.ticksLeft ?? 900) / 20;
      if (level === null) level = flood ? clamp(since / 6, 0, 1) : clamp(1 - since / 8, 0, 1); const b = level; level = clamp(level + Math.sign(target - level) * dt / (flood ? 6 : 8), 0, 1); if (Math.abs(level - target) < .001) level = target; if (dt > 0) rise = (level - b) / dt * 5;
      const lv = ease(level), warn = !flood && 45 - since < 5 ? (since - 40) / 5 : 0; shared.uTide.value = Math.max(lv, warn * .22); u.uLevel.value = lv; u.uRise.value = rise; u.uLinkOn.value = linkOn; u.uAim.value.set(cam.x / map.w - .5, cam.z / map.h - .5);
      const f = .55 + .75 * lv; shared.uUnder.value.set(LIGHT.under[0] * f, LIGHT.under[1] * f, LIGHT.under[2] * f);
      if (last !== null && last !== flood && cast.floodTurn) cast.floodTurn(flood, banks, cam); last = flood;
      if (dt > 0 && banks.length && cast.plume && cast.often('plume', lerp(.55, .16, lv))) { for (let k = 0; k < 8; k++) { const p = banks[Math.floor(cast.fx.rand() * banks.length)]; if (Math.abs(p[0] - cam.x) < 20 && Math.abs(p[1] - cam.z) < 12) { cast.plume(p[0], p[1], .5 + .8 * lv); break; } } }
    },
    dispose() { g.dispose(); m.dispose(); dg.dispose(); dm.dispose(); zero.dispose(); B.t.dispose(); },
  };
}
