// Light without bodies: beams (winch lines, filaments, trails, orders), marks lying on the field, and glows.
import { HEAD, FHEAD } from './glsl.js';
import { Inst, quad, raw, ADD, OVER } from './inst.js';
import { lin } from './palette.js';

export const BK = { line: 0, winch: 1, thread: 2, trail: 3, dash: 4, order: 5 };
export const DK = { ring: 0, dash: 1, wave: 2, arc: 3, disc: 4, select: 5, unsure: 6, danger: 7, shock: 8, hold: 9, foe: 10 };
export const SK = { glow: 0, corona: 1, spark: 2, splash: 3, flash: 4, hole: 5, beam: 6, halo: 7, shell: 8, burst: 9 };
const BV = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC, iD; uniform mat4 viewMatrix, projectionMatrix; out vec2 vP; out float vLen; flat out vec4 fC; flat out vec4 fD; flat out float fK;
void main(){ float x = position.x*0.5 + 0.5; vec3 p = mix(iA.xyz, iB.xyz, x), d = iB.xyz - iA.xyz; float L = length(d); vec3 v = uCam - p; float D = length(v); vec3 s = cross(d/max(L, 1e-4), v/D); float sl = length(s); s = sl > 1e-3 ? s/sl : vec3(0.0); float w0 = iA.w*mix(1.0, iD.z, x), w = max(w0, iD.w*uPx*D); vP = vec2(x, position.y); vLen = x*L; fC = iC; fC.a *= min(1.0, 0.35 + 0.65*w0/w); fD = iD; fK = iB.w; gl_Position = projectionMatrix*viewMatrix*vec4(p + s*position.y*w, 1.0); }`;
const BF = FHEAD + /* glsl */`
in vec2 vP; in float vLen; flat in vec4 fC; flat in vec4 fD; flat in float fK; out vec4 o;
void main(){ float x = vP.x, y = abs(vP.y), a = 0.0, k = floor(fK + 0.5); vec3 c = fC.rgb; float aa = fwidth(vP.y);
  if(k < 0.5) a = exp(-y*y*5.0);
  else if(k < 1.5){ float core = smoothstep(0.16 + aa, 0.16, abs(vP.y + 0.10*sin(vLen*2.2 - uTime*9.0)*sin(x*3.1416)*fD.y)); float hal = exp(-y*4.0)*0.30; float p1 = fract(vLen*0.16 - uTime*0.85), p2 = fract(vLen*0.16 + uTime*0.85 + 0.37); float pu = pow(p1, 14.0) + pow(p2, 14.0); a = core*(0.34 + 1.3*pu) + hal*(0.10 + 0.8*pu); float gr = h21(vec2(floor(vLen*26.0 - uTime*9.0), floor(vP.y*5.0) + 3.0)); a += step(0.93, gr)*exp(-y*2.6)*0.55; c = mix(c, vec3(1.0,0.9,0.78), 0.25*core); }
  else if(k < 2.5){ float core = exp(-y*y*14.0), ph = fD.x, q = abs(x - ph); float pu = exp(-q*q*160.0)*step(0.0, ph)*step(ph, 1.0); a = core*(fD.y*(0.12 + 0.88*pow(abs(x*2.0 - 1.0), 3.0))*(0.8 + 0.2*sin(vLen*9.0 - uTime*2.0)) + 3.4*pu) + exp(-y*3.0)*pu*0.7; }
  else if(k < 3.5){ float t = mix(fD.x, fD.y, x); a = (exp(-y*y*28.0) + 0.16*exp(-y*y*5.0))*t*t; c = mix(c, vec3(0.9,0.95,1.1), 0.45*t*exp(-y*y*40.0)); }
  else if(k < 4.5){ float ds = smoothstep(0.02, 0.08, abs(fract((vLen + fD.x)*1.15) - 0.5) - 0.18); a = smoothstep(0.5 + aa, 0.5, y)*ds; }
  else { float cas = smoothstep(1.0, 1.0 - aa*1.5, y); float ch = fract((vLen + fD.x + y*0.32 - uTime*1.6)*0.85), ar = smoothstep(0.30,0.40,ch)*(1.0 - smoothstep(0.80,0.90,ch)); float b = smoothstep(0.62, 0.62 - aa*1.5, y); a = b*(0.30 + 0.70*ar); o = vec4(outc(c*0.9)*a*fC.a, a*fC.a*0.75 + cas*0.35*fC.a); return; }
  a *= fC.a; o = vec4(outc(c*a), 0.0); }`;
const DV = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC; uniform mat4 viewMatrix, projectionMatrix; out vec2 vP; flat out vec4 fA; flat out vec4 fB; flat out vec4 fC; void main(){ float m = 1.0 + 0.10; vP = position.xy*m; fA = iA; fB = iB; fC = iC; vec3 p = iA.xyz + vec3(position.x, 0.0, position.y)*iA.w*m; if(iC.x > 0.0) p.y += 0.0; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); }`;
const DF = FHEAD + /* glsl */`
in vec2 vP; flat in vec4 fA; flat in vec4 fB; flat in vec4 fC; out vec4 o; uniform sampler2D uTile;
float ln(float d, float px, float w){ return 1.0 - smoothstep(px*(w - 0.6), px*(w + 0.6), abs(d)); }
void main(){ float r = length(vP), k = floor(fC.x + 0.5), px = max(length(vec2(dFdx(r), dFdy(r))), 1e-5), an = atan(vP.y, vP.x), a = 0.0, pr = fC.y, dk = 0.0; vec3 c = fB.rgb; float R = fA.w, w = max(0.75, 0.62*uDp);   // half of a 1.25 px line
  if(k < 0.5){ a = ln(r - 1.0, px, w) + (pr > 0.5 ? 0.0 : exp(-abs(r - 1.0)*R*5.0)*0.05); }
  else if(k < 1.5){ float n = floor(R*6.0); a = ln(r - 1.0, px, w)*smoothstep(0.30, 0.36, abs(fract(an/6.28318*n + uTime*0.05) - 0.5)*2.0 - 0.1)*0.9; }
  else if(k < 2.5){ float d = (1.0 - r)*R; float dir = 1.0; if(fC.z > -8.0){ float da = abs(mod(an - fC.z + 3.14159, 6.28318) - 3.14159); dir = 0.30 + 0.70*exp(-da*da*2.4); } a = d > -px*R ? (smoothstep(-px*R, 0.0, d)*(exp(-d*4.5)*0.16 + exp(-d*1.4)*0.014) + ln(r - 1.0, px, w*1.25)*1.0) : 0.0; a *= dir; }
  else if(k < 3.5){ float t = mod(an + 1.5708 + 6.28318, 6.28318)/6.28318; float b = ln(r - 0.985, px, w*1.2), tk = abs(fract(t*12.0 + 0.5) - 0.5)/12.0*6.28318*r, len = max(px*uDp*5.0, 0.0); float ti = (1.0 - smoothstep(px*w*0.7, px*w*1.5, tk))*step(0.985 - len, r)*step(r, 0.985); a = max(b, ti*0.8)*(t < pr ? 0.85 : 0.13);
    if(fC.z > -1.0){ float dt = abs(fract(t*48.0) - 0.5)/48.0*6.28318*r, dot = (1.0 - smoothstep(px*w*0.8, px*w*1.6, dt))*ln(r - 0.985, px, w*1.2); a = t < pr ? max(b, ti*0.8)*0.85 : dot*0.60;   // a star's work: done = a line, still to do = dots; never looks closed before it is
      float he = length(vec2((t - pr)*6.28318*r, r - 0.985)); if(fC.z > 0.5) a = max(a, 1.0 - smoothstep(px*w*2.6, px*w*3.8, he)); } }
  else if(k < 4.5){ a = pow(max(0.0, 1.0 - r), 1.6); }
  else if(k < 5.5){ float g = smoothstep(0.80, 0.70, abs(fract(an/1.5708 + 0.5) - 0.5)*2.0); a = ln(r - 1.0, px, w*1.6)*(0.25 + 0.75*g) + exp(-abs(r - 1.0)*R*6.0)*0.06; }
  else if(k < 6.5){ float h = smoothstep(0.42, 0.5, abs(fract((vP.x + vP.y)*R*0.7 + uTime*0.04) - 0.5)); a = step(r, 1.0)*h*0.03*smoothstep(0.0, 0.6, r) + ln(r - 1.0, px, w)*0.55; }
  else if(k < 7.5){ a = ln(r - 1.0, px, w*1.6) + step(r, 1.0)*0.018 + ln(r - pr, px, w*1.2)*0.8; }
  else if(k < 8.5){ float d = r - pr; float wd = max(220.0, R*R*11.0)*(d > 0.0 ? 4.0 : 0.6); a = (exp(-d*d*wd)*1.0 + step(r, pr)*0.02)*(1.0 - pr)*(1.0 - pr); }
  else if(k < 9.5){ a = ln(r - 1.0, px, w*1.5) + exp(-abs(r - 1.0)*R*6.0)*0.05; }
  else { float g = step(0.5, fract(an/6.28318*12.0)); a = ln(r - 1.0, px, w*1.5)*g + exp(-abs(r - 1.0)*R*6.0)*0.04; }
  a *= smoothstep(1.095, 1.05, r)*fB.a; o = vec4(outc(c*a), dk); }`;
const SV = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC; uniform mat4 viewMatrix, projectionMatrix; out vec2 vP; flat out vec4 fB; flat out vec4 fC; flat out float fS;
void main(){ vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), Z = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vP = position.xy; float D = length(uCam - iA.xyz), s = iA.w, m = 2.0*uPx*D, k = 1.0; if(iC.x < 0.5 || iC.x > 1.5 && iC.x < 2.5){ k = min(1.0, s/m); s = max(s, m); } fB = iB; fB.a *= k*k; fC = iC; fS = s/(uPx*D); gl_Position = projectionMatrix*viewMatrix*vec4(iA.xyz + (X*position.x + Y*position.y)*s + Z*iC.w, 1.0); }`;
const SF = FHEAD + /* glsl */`
in vec2 vP; flat in vec4 fB; flat in vec4 fC; flat in float fS; out vec4 o; uniform sampler2D uTile;
void main(){ float r = length(vP), k = floor(fC.x + 0.5), a = 0.0; vec3 c = fB.rgb; float edge = smoothstep(1.0, 0.75, r);
  if(k < 0.5){ a = (0.010/(r*r + 0.010) - 0.0099)*edge; c = mix(c, vec3(dot(c, vec3(0.4))*1.6), 0.55*exp(-r*r*160.0)); }
  else if(k < 1.5){ float an = atan(vP.y, vP.x)/6.28318, q = r/fC.y; float n = texture(uTile, vec2(an*2.0, log(max(r,0.01))*0.22 - uTime*0.006)).g, n2 = texture(uTile, vec2(an*5.0 + 0.3, log(max(r,0.01))*0.12 - uTime*0.004)).r; float f = max(q - 1.0, 0.0); a = exp(-f*2.6)*0.25*(0.80 + n*0.28) + exp(-f*0.62)*0.050*(0.75 + 0.45*n2) + 0.0030*exp(-f*0.20); a *= smoothstep(0.97, 1.03, q)*edge; }
  else if(k < 2.5){ a = exp(-r*r*7.0); }
  else if(k < 3.5){ float p = fC.y, an = atan(vP.y, vP.x); float ray = pow(texture(uTile, vec2(an*0.3183 + fC.z, r*0.25 - p*0.2)).g, 3.0)*1.6; float d = r - p*0.9; a = exp(-r*r*mix(60.0, 9.0, p))*(1.0 - p)*2.2 + exp(-d*d*1500.0)*(1.0 - p)*(1.0 - p)*0.45 + ray*exp(-r*5.0)*(1.0 - p)*(1.0 - p)*smoothstep(p + 0.25, p, r)*0.8; a *= edge; }
  else if(k < 4.5){ a = exp(-r*r*26.0)*1.4 + exp(-abs(vP.y)*46.0)*exp(-vP.x*vP.x*6.0)*0.8; a *= edge; }
  else if(k < 5.5){ float px = 1.5/fS; a = 1.0 - smoothstep(0.50 - px, 0.50 + px, r); float g = (r - 0.525)/(0.012 + px); o = vec4(outc(c*exp(-g*g)*fB.a), max(a, 0.0)); return; }
  else if(k > 8.5){ // a flash: a hard point and torn, uneven rays; no soft ball
    float an = atan(vP.y, vP.x)/6.28318, n1 = textureLod(uTile, vec2(an*2.0 + fC.y, 0.13 + fC.y), 0.0).b, n2 = textureLod(uTile, vec2(an*7.0 + fC.y*3.0, 0.61), 0.0).g; float L = 0.05 + 0.60*pow(n1, 2.5) + 0.45*pow(n2, 5.0); float ray = exp(-r*2.6/L)*(0.25 + 1.3*pow(n2, 2.0)); a = 0.0035/(r*r + 0.0016) - 0.0035 + ray*1.1 + exp(-r*r*16.0)*0.10; a *= edge; c = mix(c*c, c, clamp(1.2 - r*3.0, 0.0, 1.0)); }
  else if(k > 7.5){ float an = atan(vP.y, vP.x)/6.28318, sd = fract(fB.a*7.31 + fS*0.0 + fC.w), n = textureLod(uTile, vec2(an*2.0 + sd, 0.3 + sd), 5.0).g, n2 = textureLod(uTile, vec2(an*3.0 - sd, 0.8), 3.5).b; float R = max(fC.y, 0.02)*(0.80 + 0.30*n), px = 1.0/fS, g = (r - R)/(0.007 + 0.02*(1.0 - n2) + px), in1 = r < R ? pow(r/R, 9.0)*0.10 : 0.0; a = (exp(-g*g)*0.8 + in1)*smoothstep(0.25, 0.85, n2)*1.5*(1.0 - fC.z)*(1.0 - fC.z)*smoothstep(0.99, 0.94, r); }
  else if(k > 6.5){ float an = atan(vP.y, vP.x) - fC.y, ca = cos(an), t = r/0.86 - 1.0, to = pow(0.5 + 0.5*ca, 5.0), ag = pow(0.5 - 0.5*ca, 9.0), px = 1.2/fS, g = (t - 0.03*to + 0.04*ag)/((0.008 + 0.02*to)*(1.0 - fC.z) + px*(1.0 - 0.35*fC.z)); a = exp(-g*g)*(0.16 + 1.9*to + 0.75*ag) + exp(-abs(t)*18.0)*to*0.25; a *= smoothstep(0.995, 0.93, r); }
  else { a = exp(-abs(vP.x)*34.0)*exp(-vP.y*vP.y*2.6)*edge; }
  a *= fB.a; o = vec4(outc(c*a), 0.0); }`;

export class Marks {
  constructor(sh) { const O = { ...OVER, depthTest: false }; this.beam = new Inst(quad(), raw(sh, BV, BF, { ...OVER, side: 2 }), 3000, 4, 8); this.mark = new Inst(quad(), raw(sh, DV, DF, { ...O, side: 2 }), 260, 3, -3); this.glow = new Inst(quad(), raw(sh, SV, SF, OVER), 1600, 3, 10); this.glowB = new Inst(quad(), raw(sh, SV, SF, O), 300, 3, 2); this.line = new Inst(quad(), raw(sh, BV, BF, { ...O, side: 2 }), 700, 4, 30); this.main = [this.beam, this.mark, this.glow, this.line]; this.back = [this.glowB]; }
  begin() { for (const b of [...this.main, ...this.back]) b.n = 0; }
  b(k, a, b, w, hex, al = 1, { p = 0, q = 1, taper = 1, min = .8, over = false } = {}) { const c = typeof hex === 'number' ? lin(hex) : hex; (over ? this.line : this.beam).put(a[0], a[1], a[2], w, b[0], b[1], b[2], k, c[0], c[1], c[2], al, p, q, taper, min); }
  d(k, x, z, r, hex, al = 1, p = 0, q = -9, y = 0) { const c = typeof hex === 'number' ? lin(hex) : hex; this.mark.put(x, y, z, r, c[0], c[1], c[2], al * (this.mute ?? 1), k, p, q, 0); }
  g(k, x, y, z, s, hex, al = 1, { p = 0, q = 0, back = false, near = 0 } = {}) { const c = typeof hex === 'number' ? lin(hex) : hex; (back ? this.glowB : this.glow).put(x, y, z, s, c[0], c[1], c[2], al, k, p, q, near); }
  flush() { for (const b of [...this.main, ...this.back]) b.flush(); }
  dispose() { for (const b of [...this.main, ...this.back]) b.dispose(); }
}
