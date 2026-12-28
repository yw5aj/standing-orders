// Dead stars, the lamp, and what they do to the light around them. Every body is a quad on which the pixel shader meets a true sphere.
import * as T from '../../vendor/three.module.js';
import { HEAD, FHEAD } from './glsl.js';
import { Inst, quad, raw, ADD, OVER, MUL } from './inst.js';

export const B = { white: 0, black: 1, brown: 2, lamp: 3, neutron: 4 };
const VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC; uniform mat4 viewMatrix, projectionMatrix; out vec3 vW; flat out vec4 fA; flat out vec4 fB; flat out vec4 fC; flat out mat3 fR; flat out float fPx;
void main(){ vec3 c = iA.xyz, f = uCam - c; float D = length(f), r = iA.w; f /= D; vec3 R = normalize(cross(vec3(0.0,1.0,0.02), f)), U = cross(f, R); fPx = uPx*D; float s = r*D/sqrt(max(D*D - r*r, 0.01)) + fPx*1.5;
  vW = c + (R*position.x + U*position.y)*s; gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.0); fA = iA; fB = iB; fC = iC;
  float t = (h11(iB.x*91.7) - 0.5)*0.9, a = iB.y, ca = cos(a), sa = sin(a), ct = cos(t), st = sin(t); fR = mat3(1,0,0, 0,ct,-st, 0,st,ct); fR = mat3(ca,0,sa, 0,1,0, -sa,0,ca)*fR; }`;
const TOP = FHEAD + /* glsl */`
in vec3 vW; flat in vec4 fA; flat in vec4 fB; flat in vec4 fC; flat in mat3 fR; flat in float fPx; out vec4 o; uniform samplerCube uCr, uCf, uNo;
float cov; vec3 P, N, V, Q; float mu;
void hit(){ vec3 rd = normalize(vW - uCam), oc = uCam - fA.xyz; float b = dot(oc, rd), r = fA.w, h = r*r - (dot(oc,oc) - b*b); float pr = sqrt(max(dot(oc,oc) - b*b, 0.0)); cov = clamp((r - pr)/fPx + 0.5, 0.0, 1.0); if(cov <= 0.0) discard; P = uCam + rd*(-b - sqrt(max(h, 0.0))); N = normalize(P - fA.xyz); V = -rd; mu = clamp(dot(N, V), 0.0, 1.0); Q = fR*N; }
`;
// A white dwarf a hundred trillion years on: crystal through and through, and colder than anything alive. No light of its own.
// Light in the seams belongs to the Slow (iC), who live there.
const WHITE = TOP + /* glsl */`
void main(){ hit(); float seed = fB.x, heat = fB.z, vis = fB.w; vec3 q = Q; q = seed > 0.5 ? q.yzx : q.zxy; q *= vec3(h11(seed*13.1) > 0.5 ? 1.0 : -1.0, 1.0, h11(seed*7.3) > 0.5 ? 1.0 : -1.0);
  float lod = clamp(fA.w/fPx/26.0, 0.0, 1.0); vec4 A = texture(uCr, q), F = texture(uCf, q), M = texture(uNo, q); vec3 fa = normalize(A.xyz*2.0 - 1.0), ff = normalize(F.xyz*2.0 - 1.0);
  vec3 no = normalize(q + (fa - q)*0.10 + (ff - q)*0.17*lod); vec3 dq = no - q; dq = seed > 0.5 ? dq.zxy : dq.yzx; dq *= seed > 0.5 ? vec3(1.0) : vec3(1.0); vec3 n = normalize(N + transpose(fR)*dq);
  vec3 L = uLamp.xyz - P; float dl = length(L); L /= dl; float I = lampAt(P)*vis; float geom = dot(N, L), term = smoothstep(-0.05, 0.22, geom); float d = max(dot(n, L), 0.0)*term;
  float id = fract(dot(A.xyz, vec3(17.3, 31.7, 47.1))), id2 = fract(dot(F.xyz, vec3(27.3, 11.7, 37.1)));
  vec3 ax = normalize(cross(fa, vec3(0.31, 0.77, 0.55))); float ph = dot(q, ax)*150.0; float twin = 0.5 + 0.5*sin(ph + id*30.0); twin = mix(0.5, twin, 0.55*clamp(1.2 - fwidth(ph)*2.2, 0.0, 1.0));   // growth lines of the crystal
  vec3 alb = mix(vec3(0.078,0.083,0.095), vec3(0.098,0.100,0.106), id)*(0.82 + 0.36*id2)*(0.92 + 0.15*twin)*(0.6 + 0.8*M.r)*0.72;
  float ec = smoothstep(0.0, 0.05, A.w), ef = smoothstep(0.0, 0.06, F.w); alb *= mix(1.0, 0.80 + 0.20*ef, lod);
  vec3 H = normalize(L + V); float sp = pow(max(dot(n, H), 0.0), mix(26.0, 130.0, id2))*term*(0.22 + 0.9*id2*id2)*ef; float fr = pow(1.0 - mu, 4.0);
  float graze = pow(1.0 - mu, 2.2)*smoothstep(-0.12, 0.35, geom); vec3 K = coldLight()*I;
  vec3 c = K*(alb*d*1.9 + sp*0.55*(0.35 + fr*3.0)) + uLampC*I*(graze*0.42*(0.35 + 0.65*ef) + fr*term*0.9) + uLampC*I*alb*d*0.22;
  vec3 Ls = normalize(uStar.xyz - P); c += flashOn(P, n)*(alb*1.6 + 0.02); c += starAt(P)*(alb*max(dot(n, Ls), 0.0)*1.6 + 0.35*pow(max(dot(n, normalize(Ls + V)), 0.0), 60.0) + fr*0.2*max(dot(N, Ls) + 0.2, 0.0));
  c += uAmb*alb*(0.8 + 3.2*pow(max(dot(n, normalize(vec3(-0.35,0.75,0.55))), 0.0), 3.0) + 5.0*pow(max(dot(n, normalize(V + vec3(-0.3,0.8,0.2))), 0.0), 40.0)) + uAmb*fr*0.35*(0.5 + 0.5*N.y);
  c += (uLampC*0.02 + vec3(0.026,0.029,0.036))*pow(1.0 - mu, 2.6)*(0.25 + 0.75*smoothstep(-0.9, 0.3, geom))*(0.5 + ef*0.5);   // the thin line by which one knows there is something there
  if(fC.w != 0.0){ float k = abs(fC.w); float seam = exp(-F.w*26.0)*step(0.45, fract(id2*7.1 + M.r*3.0)) + 0.7*exp(-A.w*34.0); float tw = 0.75 + 0.25*sin(uTime*1.3 + id2*40.0); c += fC.rgb*seam*k*0.95*tw*(0.25 + 0.75*mu)*(1.0 - 0.7*term); }
  o = vec4(outc(c)*cov, cov); }`;
// A home under the tide: the same crystal, drawn out along the fall. fD = (axis x, z, length, width); fB.z = how far it has cracked; fC = the light inside, a = 1 if somebody lives in the seams anyway.
const HVERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC, iD; uniform mat4 viewMatrix, projectionMatrix; out vec3 vW; flat out vec4 fA; flat out vec4 fB; flat out vec4 fC; flat out vec4 fD; flat out mat3 fR; flat out float fPx;
void main(){ vec3 c = iA.xyz, f = uCam - c; float D = length(f), r = iA.w; f /= D; vec3 R = normalize(cross(vec3(0.0,1.0,0.02), f)), U = cross(f, R); fPx = uPx*D; float s = r*max(iD.z, 1.0)*1.02 + fPx*1.5; vW = c + (R*position.x + U*position.y)*s; gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.0); fA = iA; fB = iB; fC = iC; fD = iD; float a = iB.y, ca = cos(a), sa = sin(a); fR = mat3(ca,0,sa, 0,1,0, -sa,0,ca); }`;
const HOME = FHEAD + /* glsl */`
in vec3 vW; flat in vec4 fA; flat in vec4 fB; flat in vec4 fC; flat in vec4 fD; flat in mat3 fR; flat in float fPx; out vec4 o; uniform samplerCube uCr, uCf, uNo;
void main(){ mat3 T = mat3(fD.x, 0.0, -fD.y, 0.0, 1.0, 0.0, fD.y, 0.0, fD.x); vec3 k = 1.0/(fA.w*vec3(fD.z, fD.w, fD.w)), rw = normalize(vW - uCam), rd = (T*rw)*k, oc = (T*(uCam - fA.xyz))*k;
  float A2 = dot(rd,rd), b = dot(oc,rd)/A2, m = dot(oc,oc) - b*b*A2, pr = sqrt(max(m, 0.0)), cov = clamp((1.0 - pr)*fA.w*fD.w/fPx + 0.5, 0.0, 1.0); if(cov <= 0.0) discard; float t = -b - sqrt(max(1.0 - m, 0.0)/A2); vec3 S = normalize(oc + rd*t), P = uCam + rw*t, N = normalize((S*k)*T), V = -rw; float mu = clamp(dot(N, V), 0.0, 1.0); vec3 q = fR*S;
  vec4 A = texture(uCr, q), F = texture(uCf, q), M = texture(uNo, q); float id = fract(dot(A.xyz, vec3(17.3,31.7,47.1))), id2 = fract(dot(F.xyz, vec3(27.3,11.7,37.1))); vec3 fa = normalize(A.xyz*2.0 - 1.0), n = normalize(N + ((fa - q)*0.18)*fR*T);
  vec3 L = normalize(uLamp.xyz - P); float I = lampAt(P)*fB.w, g = dot(N, L), d = max(dot(n, L), 0.0)*smoothstep(-0.05, 0.22, g), fr = pow(1.0 - mu, 4.0); vec3 alb = mix(vec3(0.074,0.080,0.092), vec3(0.098,0.100,0.106), id)*(0.75 + 0.5*id2)*(0.6 + 0.8*M.r)*0.8, K = coldLight()*I;
  vec3 c = K*alb*d*2.0 + uLampC*I*(pow(1.0 - mu, 2.2)*smoothstep(-0.12, 0.35, g)*0.42 + alb*d*0.25) + flashOn(P, n)*(alb*1.6 + 0.02) + uAmb*alb*3.0 + vec3(0.026,0.029,0.036)*pow(1.0 - mu, 2.6);
  // cracks: first where it is stretched most, in the waist, then everywhere; wider and whiter the nearer it is to breaking
  float s = fB.z, belt = exp(-S.x*S.x*4.0), at = 1.18 - 0.80*belt + (M.g - 0.5)*0.35, op = smoothstep(at - 0.22, at, s*1.30)*step(0.30, fract(id*5.3 + 0.2) + 0.5*belt), px = max(fwidth(A.w), 1e-4), w = 0.014 + 0.120*s; float line = 1.0 - smoothstep(w, w + px*1.5 + 0.012, A.w), halo = exp(-A.w/(w*2.2)), deep = 1.0 - smoothstep(0.0, w*0.60 + px, A.w);
  // black gaps; deep in them, once it is half gone, the dull red of what rubs there. White only in the moment it parts (s above 1.05)
  float e = smoothstep(0.42, 0.80, s), snap = smoothstep(1.05, 1.45, s); vec3 hot = mix(vec3(1.0,0.42,0.16), vec3(1.0,1.02,1.08), snap); c *= 1.0 - op*max(line*0.96, halo*0.85); c += hot*(deep*(0.3 + 1.6*s) + halo*0.25*s)*op*e*(0.45 + 0.55*mu); c += fC.rgb*fC.a*exp(-A.w*34.0)*0.6*(0.3 + 0.7*mu)*max(1.0 - s, 0.0); c += hot*snap*2.4*belt;
  o = vec4(outc(c)*cov, cov); }`;
// A brown dwarf: never lit, never quite dark. Bands under a skin of soot.
const BROWN = TOP + /* glsl */`
void main(){ hit(); float seed = fB.x, heat = fB.z, vis = fB.w; vec4 M = texture(uNo, Q*vec3(1.0,0.45,1.0) + 0.001), M2 = texture(uNo, normalize(Q*vec3(1.0,2.6,1.0)).zxy); float lat = Q.y + (M.r - 0.5)*0.16 + (M2.g - 0.5)*0.07;
  float x = lat*11.0 + seed*20.0, b1 = 0.5 + 0.5*sin(x), b2 = 0.5 + 0.5*sin(x*2.7 + 1.3), b3 = 0.5 + 0.5*sin(x*6.1 + M.b*3.0); float band = b1*0.55 + b2*0.28 + b3*0.17; float curl = M2.b*0.6 + M.b*0.6;
  vec3 a = mix(vec3(0.028,0.027,0.031), vec3(0.145,0.128,0.118), smoothstep(0.15, 0.95, band)); a = mix(a, vec3(0.215,0.205,0.20), smoothstep(0.72, 0.96, b2*curl)*0.8); a = mix(a, vec3(0.070,0.070,0.082), smoothstep(0.55, 1.0, abs(Q.y))); a *= 0.55 + 0.85*curl;
  vec3 sq = normalize(vec3(cos(seed*17.0), 0.42*sin(seed*31.0), sin(seed*17.0))); vec3 sd = (Q - sq)*vec3(1.0,1.9,1.0); float s = length(sd); a = mix(a, vec3(0.19,0.155,0.135)*(0.7 + 0.5*sin(s*46.0 - M.r*5.0)), smoothstep(0.26, 0.17, s));
  vec3 L = normalize(uLamp.xyz - P); float I = lampAt(P)*vis, g = dot(N, L), d = smoothstep(-0.12, 1.0, g); vec3 c = (coldLight()*1.7 + uLampC*0.16)*I*a*d + flashOn(P, N)*a*1.4; float fr = pow(1.0 - mu, 3.0); c += uLampC*I*fr*smoothstep(-0.15, 0.4, g)*0.34;
  c += uAmb*a*2.0; c += vec3(0.022,0.024,0.030)*pow(1.0 - mu, 2.6);
  if(fC.w < 0.0){ float q = length(P - uStar.xyz), h = -fC.w*exp(-q*fC.x)*(0.72 + 0.6*curl); c = c*(1.0 - 0.6*min(h, 1.0)) + ember(min(h, 1.02))*1.1; }   // where two of them touch
  else if(fC.w > 0.0){ float gr = step(0.90, fract(sin(floor(Q.y*22.0)*7.1 + floor(atan(Q.z,Q.x)*14.0)*3.7)*43.7)); c += fC.rgb*gr*abs(fC.w)*0.7*(1.0 - d); }
  o = vec4(outc(c)*cov, cov); }`;
// The lamp: a red dwarf somebody lit. Granules, two or three dark spots, no more than that.
const LAMP = TOP + /* glsl */`
void main(){ hit(); float t = uTime*0.010, k = fB.z; vec3 q1 = vec3(Q.x*cos(t) - Q.z*sin(t), Q.y, Q.x*sin(t) + Q.z*cos(t)); vec4 M = texture(uNo, q1), F = texture(uCf, normalize(Q + (M.xyz - 0.5)*0.12)), G = texture(uNo, normalize(q1.zxy + (M.gbr - 0.5)*0.35));
  // one ember, a sphere: deep orange, the hottest grains amber, never white; the edge gives less than half of the middle
  float gran = smoothstep(-0.25, 0.60, F.w)*0.26 + G.b*0.52 + 0.25*smoothstep(0.50, 0.80, G.g); float spot = smoothstep(0.42, 0.30, texture(uNo, Q.yzx).r); float limb = 0.42 + 0.58*pow(mu, 0.85), T0 = (0.80 + 0.28*gran)*(1.0 - 0.45*spot);
  float hot = smoothstep(0.42, 0.95, gran)*(1.0 - spot)*limb; vec3 c = uLampC*mix(vec3(1.45,0.62,0.55), vec3(2.6,1.75,2.2), hot*0.8)*pow(T0*limb, 1.5); float e = max(k, 0.0); c = mix(ember(0.55*T0*limb), c*e, smoothstep(0.02, 0.5, e)); c += shiftc(vec3(0.0), 0.0); c = uBlue < 0.0 ? shiftc(c, uBlue) : c; o = vec4(outc(c)*cov, cov); }`;
// A neutron star is drawn after the light has been bent: it is what bends it.
const NEUTRON = TOP + /* glsl */`
void main(){ hit(); float heat = fB.z; vec4 M = texture(uNo, Q); float cap = smoothstep(0.72, 0.97, abs(Q.y)), gr = smoothstep(0.35, 0.7, M.g); float limb = 0.55 + 0.45*mu;
  vec3 cold = vec3(0.020,0.024,0.034)*(0.4 + gr) + uLampC*lampAt(P)*0.10*max(dot(N, normalize(uLamp.xyz - P)), 0.0); vec3 hot = vec3(1.7, 2.3, 3.6)*(0.55 + 0.5*gr) + vec3(4.0,4.4,5.0)*cap; vec3 c = mix(cold, hot*limb, heat) + vec3(0.5,0.7,1.2)*pow(1.0 - mu, 3.0)*(0.25 + heat); o = vec4(outc(c*1.3)*cov, cov); }`;
// A star's shadow: a long wedge of nothing, away from the lamp.
const SHV = HEAD + /* glsl */`
in vec3 position; in vec4 iA; uniform mat4 viewMatrix, projectionMatrix; out vec2 vP; flat out vec3 fS;
void main(){ vec2 c = iA.xy, d = c - uLamp.xz; float D = max(length(d), 0.01); d /= D; float r = iA.z, L = r*13.0; float x = position.x*0.5 + 0.5; vec2 s = vec2(-d.y, d.x); float w = r*(1.0 + x*0.55)*1.25; vec2 p = c + d*x*L + s*position.y*w; vP = vec2(x*L/r, position.y*w/r); fS = vec3(iA.w, 13.0, 0.0); gl_Position = projectionMatrix*viewMatrix*vec4(p.x, -1.6, p.y, 1.0); }`;
const SHF = FHEAD + `in vec2 vP; flat in vec3 fS; out vec4 o; void main(){ float x = vP.x, u = 1.0 - x*0.030, pe = 0.03 + x*0.050; float a = smoothstep(u + pe, u - pe, abs(vP.y))*(1.0 - smoothstep(4.0, 13.0, x))*fS.x; o = vec4(0.0, 0.0, 0.0, a); }`;

export class Bodies {
  constructor(sh) {
    this.sh = sh; const cap = 160, mk = (f, n, o) => new Inst(quad(), raw(sh, VERT, f, { ...OVER, depthWrite: true }), n, 3, o);
    this.white = mk(WHITE, cap, 4); this.home = new Inst(quad(), raw(sh, HVERT, HOME, { ...OVER, depthWrite: true }), 12, 4, 4); this.brown = mk(BROWN, 40, 4); this.lamp = mk(LAMP, 4, 4); this.neutron = mk(NEUTRON, 24, 5); this.shade = new Inst(quad(), raw(sh, SHV, SHF, { ...MUL, depthTest: false }), 200, 1, -6); this.lampB = mk(LAMP, 4, 4); this.whiteB = mk(WHITE, 40, 4); this.brownB = mk(BROWN, 16, 4); this.main = [this.white, this.home, this.brown, this.lamp, this.neutron]; this.back = [this.shade, this.lampB, this.whiteB, this.brownB];
  }
  begin() { for (const b of [...this.main, ...this.back]) b.n = 0; this.occ = []; }
  /** heat 0..1.3; vis = how much lamp light arrives; hold = [r,g,b,k] lights of whoever lives there. */
  put(kind, x, y, z, r, { seed = 0, spin = 0, heat = .5, vis = 1, hold = [0, 0, 0, 0], shadow = 1, back = false } = {}) {
    const b = kind === 'brown' ? (back ? this.brownB : this.brown) : kind === 'lamp' ? (back ? this.lampB : this.lamp) : kind === 'neutron' ? this.neutron : back ? this.whiteB : this.white; b.put(x, y, z, r, seed, spin, heat, vis, ...hold);
    if (kind !== 'lamp' && shadow > 0) { this.shade.put(x, z, r, shadow * Math.min(1, Math.max(0, 1 - Math.abs(y) / (r * 3)))); this.occ.push([x, z, r]); }
  }
  /** 0 in the shadow of a body, 1 in the light. */
  light(x, z, L) { let v = 1; for (const [bx, bz, r] of this.occ) { const dx = bx - L.x, dz = bz - L.z, D = Math.hypot(dx, dz) || 1, ux = dx / D, uz = dz / D, a = (x - bx) * ux + (z - bz) * uz; if (a < r * .1 || a > r * 13) continue; const p = Math.abs((x - bx) * -uz + (z - bz) * ux), k = Math.min(1, Math.max(0, (p - r * .85) / (r * .4))); v = Math.min(v, Math.max(k, a / (r * 13) - .1)); } return Math.min(1, v); }
  flush() { for (const b of [...this.main, ...this.back]) b.flush(); }
  dispose() { for (const b of [...this.main, ...this.back]) b.dispose(); }
}
