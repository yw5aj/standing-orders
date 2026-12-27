// Effects: one draw call each for particles, debris, projectile streaks, ground decals (under), danger rims (over),
// blob shadows, crowns (ejecta / vortex wall / overload dome) and strike beams. Everything is stateless on the GPU:
// an item is written once and animated from its birth time. All colours here are display-space, premultiplied alpha.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON, MODEL_FRAG } from './glsl.js';
import { srgb, lin } from './palette.js';
import { buildStruct } from './structs.js';

export const DK = { ring: 1, danger: 2, swirl: 3, shock: 4, crater: 5, light: 6, unsure: 7, ping: 8, field: 9, claim: 10, fire: 11, heat: 12, strike: 13, frost: 14 };
export const PK = { glow: 0, smoke: 1, spark: 2, dot: 3, steam: 4, star: 5, drop: 6, flame: 7 };
const PRE = { transparent: true, depthWrite: false, glslVersion: T.GLSL3, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
const HEAD = COMMON + 'uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uCam;\n';

const PART_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC, iD, iE; out vec2 vUv; out vec4 vCol; flat out int vK; out float vAge; out float vSeed;
void main(){
  float a = uTime - iA.w, k = a/iB.w; vK = int(iC.w + 0.5); vSeed = iE.w; vAge = k; vUv = position.xy;
  if(k < 0.0 || k >= 1.0){ gl_Position = vec4(2.0,2.0,2.0,1.0); vCol = vec4(0.0); return; }
  float dr = max(iE.y, 0.001), e = (1.0 - exp(-dr*a))/dr;
  vec3 p = iA.xyz + iB.xyz*e; p.y += 0.5*iE.x*a*a;
  vec3 vel = iB.xyz*exp(-dr*a) + vec3(0.0, iE.x*a, 0.0);
  float s = mix(iC.x, iC.y, 1.0 - pow(1.0 - k, 2.2));
  vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec2 q = position.xy; float ang = iC.z + (vK == 1 || vK == 4 ? a*(iE.w - 0.5)*0.9 : 0.0);
  vec3 off;
  if(vK == 2 || vK == 6){ vec2 sv = vec2(dot(vel, rt), dot(vel, up)); float L = length(sv); vec2 d = L > 0.001 ? sv/L : vec2(0.0,1.0);
    off = (rt*d.x + up*d.y)*q.y*(s + L*iE.z) + (rt*d.y - up*d.x)*q.x*s*0.42; }
  else { float c = cos(ang), sn = sin(ang); vec2 r = vec2(c*q.x - sn*q.y, sn*q.x + c*q.y); if(vK == 5) r = q; off = (rt*r.x + up*r.y)*s; }
  vec3 w = p + off; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.0);
  vec4 b = projectionMatrix*viewMatrix*vec4(w + normalize(uCam - w)*(vK == 1 || vK == 4 ? s*0.9 + 0.2 : 0.35), 1.0); gl_Position.z = b.z/b.w*gl_Position.w;
  vCol = iD; vCol.a *= (vK == 1 || vK == 4) ? smoothstep(0.0,0.12,k)*pow(1.0 - k, 1.4) : (vK == 7 ? smoothstep(0.0,0.08,k)*(1.0 - k*k*k) : (1.0 - k*k));
}`;
const PART_FRAG = FCOMMON + /* glsl */`
uniform sampler2D uPuff; in vec2 vUv; in vec4 vCol; flat in int vK; in float vAge, vSeed; out vec4 o;
void main(){
  float r = length(vUv); if(vK != 2 && vK != 6 && r > 1.0) discard; float a = 0.0; vec3 c = vCol.rgb; float solid = 0.0;
  if(vK == 0){ a = pow(1.0 - r, 2.2); }
  else if(vK == 1 || vK == 4){ vec4 t = texture(uPuff, (vUv*0.5+0.5)*0.5 + vec2(step(0.5,fract(vSeed*7.0)), step(0.5,fract(vSeed*13.0)))*0.5);
    float d = smoothstep(0.02 + vAge*0.45, 0.75, t.a); a = d*(1.0 - smoothstep(0.55,1.0,r)); float li = clamp(0.62 + dot(t.rg - 0.5, vec2(-1.5, 1.2)), vK == 4 ? 0.62 : 0.25, 1.35); c *= li; solid = vK == 1 ? 1.0 : 0.72; }
  else if(vK == 2){ a = pow(max(0.0,1.0 - abs(vUv.x)),1.5)*pow(max(0.0,1.0 - abs(vUv.y)),0.7); c = mix(c, vec3(1.0), 0.45*a); }
  else if(vK == 3){ a = 1.0 - smoothstep(0.5,1.0,r); solid = 0.6; }
  else if(vK == 5){ a = pow(1.0 - r, 3.0)*1.4 + (1.0 - smoothstep(0.0,0.05,abs(vUv.x)))*pow(1.0-abs(vUv.y),2.0)*0.7 + (1.0 - smoothstep(0.0,0.05,abs(vUv.y)))*pow(1.0-abs(vUv.x),2.0)*0.9; }
  else if(vK == 7){ vec4 t = texture(uPuff, (vUv*0.5+0.5)*0.5 + vec2(step(0.5,fract(vSeed*7.0)), step(0.5,fract(vSeed*13.0)))*0.5); float d = t.a*(1.0 - r*r*0.7), th = vAge*0.62; a = smoothstep(th, th + 0.14, d); float h = smoothstep(th, th + 0.55, d)*(1.0 - vAge*0.75); c = mix(vec3(0.62,0.07,0.01), vec3(1.0,0.46,0.06), smoothstep(0.0,0.45,h)); c = mix(c, vec3(1.0,0.90,0.55), smoothstep(0.42,0.95,h)); solid = 0.45; }
  else { a = (1.0 - smoothstep(0.3,1.0,abs(vUv.x)))*(1.0 - abs(vUv.y)); solid = 0.5; }
  a *= vCol.a; o = vec4(c*a, a*solid);
}`;

const STREAK_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC, iD; out vec2 vUv; out vec4 vCol; flat out int vK; out float vT;
void main(){ // a: from + t0, b: to + duration, c: rgb + kind, d: width, arc, tail, seed
  float k = (uTime - iA.w)/iB.w; vK = int(iC.w + 0.5); vT = k; vCol = vec4(iC.rgb, 1.0);
  if(k < 0.0 || k > 1.0){ gl_Position = vec4(2.0,2.0,2.0,1.0); vUv = vec2(0.0); return; }
  float u = position.x; float s;
  if(vK == 1) s = u; else { float hd = k*(1.0 + iD.z); s = clamp(hd - iD.z*(1.0-u), 0.0, 1.0); }
  vec3 ax = iB.xyz - iA.xyz; vec3 p = iA.xyz + ax*s; p.y += iD.y*4.0*s*(1.0 - s);
  vec3 tg = ax; tg.y += iD.y*4.0*(1.0 - 2.0*s); vec3 sd = normalize(cross(tg, uCam - p));
  if(vK == 1){ p += sd*sin(s*3.1416*3.0)*sin(k*38.0)*0.13*(1.0-k); }
  float w = iD.x*(vK == 1 ? 1.0 : (vK == 2 ? 0.35 + 0.65*u : u)); p += sd*position.y*w; vUv = vec2(u, position.y);
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const STREAK_FRAG = FCOMMON + /* glsl */`
in vec2 vUv; in vec4 vCol; flat in int vK; in float vT; out vec4 o;
void main(){ float e = 1.0 - abs(vUv.y); float a = smoothstep(0.0,0.6,e); vec3 c = vCol.rgb;
  if(vK == 1){ a = pow(e,2.0)*(1.0 - vT); c = mix(c, vec3(1.0), pow(e,6.0)); }
  else if(vK == 2){ float n = vnoise(vec2(vUv.x*9.0 - uTime*22.0, vUv.y*2.5)); a *= smoothstep(0.0,0.2,vUv.x)*(0.55 + 0.6*n); c = mix(c, vec3(0.95,1.0,1.0), n*0.7); o = vec4(c*a, a*0.55); return; }
  else { a *= vUv.x*vUv.x; c = mix(c, vec3(1.0), pow(e,3.0)*vUv.x); }
  o = vec4(c*a, a*0.25); }`;

const DECAL_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC; out vec2 vP; out vec4 vB; out vec4 vC; out float vR;
void main(){ // a: x,z,r,kind  b: progress, alpha, rot, extra  c: rgb, seed
  vP = position.xz; vB = iB; vC = iC; vR = iA.z; vec2 w = iA.xy + position.xz*iA.z; float hx = texture(uHeight, bakeUV(w)).r; float wy = hx < -0.35 ? max(hx, uWaterY) : (uTide > 0.4 ? max(hx, uWaterY) : hx);
  gl_Position = projectionMatrix*viewMatrix*vec4(w.x, wy + 0.05, w.y, 1.0); gl_Position.z -= 0.0022*gl_Position.w; }`;
const DECAL_FRAG = FCOMMON + /* glsl */`
uniform float uOver; uniform sampler2D uDetail; in vec2 vP; in vec4 vB; in vec4 vC; in float vR; flat in int vK; out vec4 o;
#define SAT(x) clamp(x,0.0,1.0)
float line(float d, float w){ float a = fwidth(d) + 0.0001; return 1.0 - smoothstep(w, w + a*1.4, abs(d)); }
void main(){
  float r = length(vP), an = atan(vP.y, vP.x), px = 1.0/vR, t = uTime, pr = vB.x; vec3 c = vC.rgb; float a = 0.0, solid = 0.5;
  if(r > 1.0) discard;
  if(vK == 1){ // calm ring: aim, range
    float R = 0.97; a = line(r - R, 0.035*px)*0.95 + smoothstep(0.55,R,r)*step(r,R)*0.16; if(vB.w > 0.5) a *= mix(1.0, step(0.4, fract(an*vR*0.75 + t*0.3)), step(0.9,r)); }
  else if(vK == 2){ // danger: loud rim, inward sweep, tick marks
    float R = 0.965; float pulse = 0.72 + 0.28*sin(t*9.0); float rim = line(r - R, 0.085*px); float tick = step(0.5, fract(an*vR*0.55 - t*0.5));
    if(uOver > 0.5){ a = rim*(0.45 + 0.55*tick)*pulse; }
    else { float fr = 1.0 - pr; float stripes = smoothstep(0.40,0.5,abs(fract((vP.x+vP.y)*vR*0.5) - 0.5)); a = rim + line(r - R*fr, 0.05*px)*0.9 + step(r,R)*(0.13 + 0.10*stripes*smoothstep(0.35,1.0,r) + 0.16*step(R*fr, r)); solid = 0.75; } }
  else if(vK == 3){ // vortex
    float tw = an + 5.5/(r + 0.22) - t*5.0; float arms = 0.5 + 0.5*sin(tw*3.0); float n = texture(uDetail, vec2(tw*0.159*2.0, r*0.9 + t*0.55)).b; arms = SAT(arms*0.75 + (n-0.45)*1.5);
    float hole = 1.0 - smoothstep(0.05,0.34,r); float body = smoothstep(1.0,0.72,r); vec3 deep = vec3(0.10,0.010,0.02); c = mix(deep, mix(vec3(0.62,0.11,0.03), vec3(1.0,0.84,0.55), smoothstep(0.62,0.98,arms)), smoothstep(0.10,0.75,r)); c = mix(c, vec3(0.01,0.0,0.015), hole);
    a = body*(0.62 + 0.38*arms)*pr; a = max(a, hole*pr); solid = 0.95; c += vC.rgb*line(r - 0.94, 0.06*px)*0.8; }
  else if(vK == 4){ // shock ring, pr = age
    float R = 0.1 + 0.88*pow(pr,0.55), w = 0.16*(1.0-pr) + 0.02; float d = (r - R)/w; a = exp(-d*d*2.2)*(1.0-pr) + step(r,R)*0.20*pow(1.0-pr,3.0)*r; c = mix(c, vec3(1.0), exp(-d*d*9.0)); solid = 0.15; }
  else if(vK == 5){ // crater: glowing scar that cools to black glass
    float ca = an + (vnoise(vP*vR*0.9 + 3.0) - 0.5)*0.55 + (vnoise(vP*vR*2.4) - 0.5)*0.16, sp = ca*1.751; float sid = floor(sp); float sj = hash21(vec2(sid, floor(vC.w*64.0 + 0.5))); float sl = 0.62 + 0.36*sj; float rad = (0.014 + 0.026*sj)*(1.0 - r/sl); float split = smoothstep(rad + 0.016 + 2.0*fwidth(r), rad*0.6, abs(fract(sp) - 0.35 - 0.3*sj)*r*0.57)*step(0.06,r)*step(r, sl);
    float n = vnoise(vP*vR*1.7 + vC.w*31.0)*0.6 + vnoise(vP*vR*4.3)*0.4; float R = 0.56 + (vnoise(vec2(cos(an),sin(an))*2.6 + vC.w*31.0) - 0.5)*0.26 + (vnoise(vec2(cos(an),sin(an))*8.0) - 0.5)*0.10; float in_ = 1.0 - smoothstep(R-0.05, R, r); float rays = smoothstep(0.50,0.85,vnoise(vec2(an*5.0 + vC.w*20.0, 1.0)))*smoothstep(1.0,0.35,r);
    float heat = vB.w; float q = r/R; vec3 nn = vec3(vP/max(r,0.001)*smoothstep(0.35,0.95,q)*-1.0, 0.6); float li = clamp(dot(normalize(nn), normalize(vec3(uSun.xz, uSun.y))), 0.0, 1.0);
    c = mix(vec3(0.02,0.045,0.08), vec3(0.20,0.33,0.47), li*smoothstep(0.25,0.95,q))*(0.7 + 0.6*vnoise(vP*vR*3.0)); c = mix(c, vec3(0.0,0.01,0.02), split*0.85*step(0.25,1.0 - heat));
    c += vC.rgb*heat*(split*1.1*smoothstep(0.75,0.2,r) + pow(max(0.0,1.0 - r*1.7),1.5)*1.5 + 0.25*smoothstep(0.10,0.0,abs(q - 1.0)));
    c += in_*vec3(1.5,1.75,2.0)*smoothstep(1.12,1.5,heat)*(1.25 - q*q); float skirt = smoothstep(1.0, R, r)*(1.0 - in_); c = mix(c, vec3(0.62,0.72,0.84)*0.55, skirt*(0.55 + 0.45*rays)); a = max(in_*0.95, skirt*(0.30 + 0.45*rays)*(1.0 - smoothstep(0.7,1.3,heat)))*vB.y; o = vec4(c*a, a*0.95); return; }
  else if(vK == 6){ a = pow(1.0 - r, 2.0); solid = 0.0; }
  else if(vK == 7){ // where a lost squad may be: grows, soft, dashed
    float R = 0.96; a = line(r - R, 0.05*px)*step(0.45, fract(an*vR*0.55 + t*0.12))*0.95 + vB.w*step(r,R)*(0.05 + 0.13*smoothstep(0.35,1.0,r) + line(fract((vP.x*vR + vP.y*vR)*0.55) - 0.5, 0.035)*0.16); }   // extra: how much of the inside is painted
  else if(vK == 8){ float R = mix(0.95,0.35,pow(pr,0.5)); a = line(r - R, 0.07*px)*(1.0-pr) + line(r - 0.30, 0.05*px)*(1.0-pr)*0.8; }
  else if(vK == 9){ // overload field
    float sg = an*3.8197; float amp = sin(r*3.1416)*0.16*sin(t*26.0 + floor(sg)*1.7)*sin(r*12.0 + floor(sg)); float n = abs(fract(sg) - 0.5 + amp)*r*vR*0.26; a = smoothstep(0.075,0.02,n)*smoothstep(0.08,0.25,r)*(0.35 + 0.65*step(0.55, fract(floor(sg)*0.37 + t*1.6)))*0.8 + line(fract(r*3.0 - t*1.4) - 0.5, 0.012)*(1.0 - r)*0.5 + line(r - 0.965, 0.07*px) + step(r,0.965)*(0.08 + 0.16*pow(r,4.0)); solid = 0.1; }
  else if(vK == 10){ // progress around a site
    float f = fract(an/6.28318 + 0.25); float on = step(f, pr); a = (1.0 - smoothstep(0.0,0.012,abs(r - 0.90) - 0.045))*(0.16 + 0.84*on); solid = 0.4; }
  else if(vK == 11){ float n = vnoise(vP*vR*1.3 + vec2(0.0,-t*0.7))*0.65 + vnoise(vP*vR*3.1 + vec2(t*0.6,-t*1.6))*0.35; float m = smoothstep(1.0,0.72,r); float f = smoothstep(0.42,0.75,n)*m; c = mix(vec3(0.75,0.10,0.01), vec3(1.0,0.78,0.30), smoothstep(0.55,0.85,n)); a = (f*0.85 + m*0.16)*pr; solid = 0.35; a += line(r - 0.965, 0.05*px)*0.6*pr; }
  else if(vK == 12){ float w = 0.5 + 0.5*sin(r*9.0 - t*2.0); a = pow(1.0-r,1.3)*(0.30 + 0.25*w); solid = 0.1; }
  else if(vK == 13){ // strike telegraph. pr 0..1 over the last seconds; extra = 1 while only the caller may see it
    float R = 0.965; if(vB.w > 0.5){ a = line(r - R, 0.045*px)*step(0.5,fract(an*vR*0.42 - t*0.15)) + line(vP.x,0.03*px)*step(0.80,abs(vP.y)) + line(vP.y,0.03*px)*step(0.80,abs(vP.x)) + step(fract(an/6.28318+0.25), pr)*line(r - 0.86, 0.07*px)*0.7; if(uOver > 0.5) a *= 0.35; }
    else { float pu = 0.7 + 0.3*sin(t*(12.0 + pr*22.0)); float rim = line(r - R, 0.11*px); float sq = pow(pr,1.6); float rg = 0.0; for(int i=0;i<3;i++){ float q = fract(pr*1.6 + float(i)/3.0); rg += line(r - R*(1.0-q), 0.05*px)*q; }
      float tick = step(0.5, fract(an*vR*0.6 + t*1.2)); if(uOver > 0.5){ a = rim*(0.35 + 0.65*tick)*pu; } else { a = rim*pu + rg*0.9 + step(r,R)*(0.26 + 0.30*sq*(1.0 - r)); c = mix(c*0.55, c, clamp(rim + rg, 0.0, 1.0)); c = mix(c, vec3(1.0,0.96,0.90), sq*smoothstep(0.55,0.0,r)); } solid = 0.9; } }
  else if(vK == 14){ float n = vnoise(vP*vR*2.0 + vC.w*17.0); a = smoothstep(1.0,0.45,r + (n-0.5)*0.5)*0.5; solid = 0.8; }
  if(uOver > 0.5 && vK != 2 && vK != 13) discard;
  a = SAT(a*vB.y); o = vec4(c*a, a*solid);
}`;

const BLOB_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB; out vec2 vP; out vec4 vB; out float vH;
uniform vec2 uShDir;
void main(){ vec2 l = vec2(mix(-1.35, 2.9, position.x + 0.5), position.z*2.7); vP = l; vB = iB; vH = iA.w > 50.0 ? 0.0 : 1.0; float r = iA.z;
  vec2 w = iA.xy + (uShDir*l.x + vec2(-uShDir.y, uShDir.x)*l.y)*r; float hx = texture(uHeight, bakeUV(w)).r; float y = max(hx, iA.w - 0.25);
  gl_Position = projectionMatrix*viewMatrix*vec4(w.x, min(y, iA.w + 0.3) + 0.04, w.y, 1.0); gl_Position.z -= 0.0018*gl_Position.w; }`;
const BLOB_FRAG = FCOMMON + /* glsl */`
in vec2 vP; in vec4 vB; out vec4 o; uniform vec2 uShDir; uniform float uRing;
void main(){ vec2 q = vec2(vP.x - 0.55, vP.y*1.25); q.x *= q.x > 0.0 ? 0.52 : 1.0; float s = 1.0 - smoothstep(0.35, 1.12, length(q)); float cr = 1.0 - smoothstep(0.2,1.0,length(vP)); float sh = max(s*0.62, cr*0.70)*abs(vB.w); if(uFall.z > 0.5) sh = cr*0.72*abs(vB.w);   // no ground, no shadow: only a quiet pool so the hull stands off the fire
 
  float r = length(vP), aa = fwidth(r); float ring = vB.w > 0.0 ? (1.0 - smoothstep(0.055, 0.055+aa*1.3, abs(r - 1.12))) : 0.0; ring *= 0.80; float halo = vB.w > 0.0 ? smoothstep(1.3,0.6,r)*0.16 : 0.0;
  if(uRing > 1.5){ if(vB.w < 0.0 || r > 1.12) discard; float a = 0.80; o = vec4(vB.rgb*a, a); return; }   // rim: everything the mask left free
  if(uRing > 0.5){ if(vB.w < 0.0 || r > 1.055) discard; o = vec4(0.0); return; }                                   // mask
  vec3 c = vB.rgb*halo; o = vec4(c, sh); }`;

const CROWN_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB; out vec2 vUv; out vec4 vB; out float vT;
void main(){ // a: xyz r   b: kind, progress, alpha, seed ; position.x = angle 0..1, position.y = v 0..1
  float an = position.x*6.28318, v = position.y, k = iB.y; vUv = vec2(position.x, v); vB = iB; vT = k; float R, y; float n = vnoise(vec2(cos(an),sin(an))*4.0 + iB.w*9.0);
  if(iB.x < 0.5){ float e = 1.0 - pow(1.0 - k, 2.4); R = iA.w*(0.25 + 1.0*e)*(0.72 + 0.55*v*(0.6+0.6*n)); y = iA.w*(1.75*sin(min(1.0,k*1.25)*2.5)*(0.55 + 0.9*n))*v; }
  else if(iB.x < 1.5){ an += v*1.4 - uTime*2.4; R = iA.w*(0.98 - 0.30*v); y = iA.w*0.36*v*(0.6 + 0.7*n)*iB.z; }
  else { float th = v*1.5708; R = iA.w*cos(th); y = iA.w*0.62*sin(th); }
  vec3 p = iA.xyz + vec3(cos(an)*R, y, sin(an)*R); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); gl_Position.z -= 0.001*gl_Position.w; }`;
const CROWN_FRAG = FCOMMON + /* glsl */`
in vec2 vUv; in vec4 vB; in float vT; out vec4 o; uniform vec3 uCrownCol;
void main(){ float u = vUv.x, v = vUv.y, a; vec3 c; float w = u*6.28318;
  if(vB.x < 0.5){ float n = vnoise(vec2(cos(w),sin(w))*9.0 + vec2(0.0, v*2.0 - vT*3.0)), f = vnoise(vec2(u*160.0, v*5.0 - vT*7.0)); float s = smoothstep(0.10 + v*0.50 + vT*0.30, 0.62 + v*0.25, n*0.62 + f*0.50); a = s*(1.0 - v*v)*pow(1.0 - vT, 0.7)*1.5; float ed = smoothstep(0.25,0.9,v + (f - 0.5)*0.5); c = mix(vec3(0.80,0.13,0.02), vec3(1.0,0.86,0.55), clamp(ed + (1.0 - vT)*0.45*n, 0.0, 1.0)); a = clamp(a*1.25,0.0,0.95); o = vec4(c*a, a*0.95); }
  else if(vB.x < 1.5){ float n = vnoise(vec2(u*46.0 + v*7.0, v*3.0 + uTime*3.0)); a = smoothstep(0.35 + v*0.5, 0.9, n + (1.0-v)*0.35)*vB.z*0.85; c = mix(vec3(0.75,0.16,0.05), vec3(1.0,0.86,0.62), n); o = vec4(c*a, a*0.6); }
  else { float g = min(abs(fract(u*18.0) - 0.5), abs(fract(v*7.0) - 0.5)); float n = vnoise(vec2(u*30.0 + uTime*2.0, v*8.0 - uTime*3.0)); a = (smoothstep(0.07,0.0,g)*0.28*n + pow(1.0 - v,5.0)*0.45 + smoothstep(0.04,0.0,abs(n - 0.5))*0.6)*vB.z; c = mix(vec3(0.20,0.70,1.0), vec3(0.90,0.98,1.0), n*0.6); o = vec4(c*a, 0.0); } }`;

const BEAM_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB; out vec2 vUv; out vec4 vB;
void main(){ // a: xyz r, b: phase(-1..0 warning, 0..1 after hit), alpha, seed
  vec3 ax = normalize(vec3(-0.10, 1.0, -0.30)); vec3 p = iA.xyz + ax*position.y*46.0; vec3 sd = normalize(cross(ax, uCam - p)); float w = iA.w*(iB.x < 0.0 ? 0.55 : 2.4); p += sd*position.x*w; vUv = vec2(position.x, position.y*46.0); vB = iB; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); gl_Position.z -= 0.012*gl_Position.w; }`;
const BEAM_FRAG = FCOMMON + /* glsl */`
in vec2 vUv; in vec4 vB; out vec4 o;
void main(){ float x = abs(vUv.x), k = vB.x; vec3 c; float a;
  if(k < 0.0){ float q = 1.0 + k; float wd = mix(0.85, 0.06, q*q); a = (1.0 - smoothstep(0.03,0.05 + 0.03*q, abs(x - wd)))*(0.18 + 0.55*q) + pow(1.0-x,3.0)*0.10*q + (1.0-smoothstep(0.0,0.07,x))*q*q*0.75; a *= 0.75 + 0.25*sin(vUv.y*2.2 + uTime*30.0*q); c = mix(vec3(1.0,0.42,0.30), vec3(1.0,0.92,0.85), q*q); }
  else { float f = pow(1.0 - k, 1.5); float cw = 0.24*f + 0.012; float n = vnoise(vec2(vUv.x*5.0, vUv.y*0.55 + uTime*9.0)), n2 = vnoise(vec2(vUv.x*15.0 + 9.0, vUv.y*0.35 + uTime*14.0));
    float core = 1.0 - smoothstep(cw*0.55, cw, x + (n-0.5)*0.05), sheath = pow(max(0.0,1.0 - x/(0.36 + 0.5*k)),2.6); float st = smoothstep(0.60 + k*0.12,0.86,n2)*pow(max(0.0,1.0 - x),1.8);
    a = core*(1.0 - smoothstep(0.45,0.85,k)) + sheath*0.62*f*(0.65 + 0.5*n) + st*0.55*(1.0-k); c = mix(vec3(1.0,0.42,0.10), vec3(1.0,0.97,0.90), clamp(core + sheath*0.5,0.0,1.0)); }
  a = clamp(a*vB.y,0.0,1.0)*smoothstep(0.0,0.6,vUv.y + 0.4); o = vec4(c*a, a*0.12); }`;

const GLOW_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC; out vec2 vP; out vec4 vCol; out float vJ;
void main(){ // a: xyz, size  b: tail xyz (0 = round), alpha  c: rgb, -
  vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 w; float L = dot(iB.xyz,iB.xyz); vP = position.xy; vJ = L > 0.0001 ? 1.0 : 0.0;
  if(vJ > 0.5){ vec3 ax = iB.xyz; vec3 sd = normalize(cross(ax, uCam - iA.xyz)); w = iA.xyz + ax*(position.y*0.5 + 0.5) + sd*position.x*iA.w; } else w = iA.xyz + (rt*position.x + up*position.y)*iA.w;
  vCol = vec4(iC.rgb, iB.w); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); gl_Position.z -= 0.0020*gl_Position.w; }`;
const GLOW_FRAG = FCOMMON + /* glsl */`
in vec2 vP; in vec4 vCol; in float vJ; out vec4 o;
void main(){ float a, k; if(vJ > 0.5){ float v = vP.y*0.5 + 0.5, x = abs(vP.x); a = pow(max(0.0, 1.0 - x/(1.0 - 0.72*v)), 1.6)*pow(1.0 - v, 1.5)*smoothstep(0.0,0.04,v); k = pow(max(0.0, 1.0 - x*2.6), 2.0)*pow(1.0 - v, 3.0); }
  else { float r = length(vP); a = pow(max(0.0, 1.0 - r), 2.4); k = a*a*0.6; }
  o = vec4((vCol.rgb*a + vec3(k)*0.8)*vCol.a, 0.0); }`;
const WAVE_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iA, iB, iC; out vec2 vU; out vec4 vCol; out float vF;
void main(){ // the ring of light an order travels on.  a: x, z, radius, width  b: alpha, aim angle, height, -  c: rgb
  float an = position.x*6.28318, r = iA.z - iA.w*position.y; r = max(r, 0.0); vU = vec2(position.x*iA.z*6.28318, position.y); vCol = vec4(iC.rgb, iB.x); vF = pow(max(0.0, cos(an - iB.y)), 24.0);
  gl_Position = projectionMatrix*viewMatrix*vec4(iA.x + cos(an)*r, iB.z, iA.y + sin(an)*r, 1.0); }`;
const WAVE_FRAG = FCOMMON + /* glsl */`
in vec2 vU; in vec4 vCol; in float vF; out vec4 o;
void main(){ float v = vU.y; float aa = fwidth(v); float head = smoothstep(0.0, aa*1.2, v)*(1.0 - smoothstep(0.05, 0.05 + aa*1.5, v)); float tail = pow(1.0 - v, 3.0); vec3 c = vCol.rgb;
  float a = (head*(0.42 + 0.58*vF) + tail*(0.10 + 0.42*vF))*vCol.a; o = vec4(mix(c, vec3(1.0), head*0.6)*a, a*0.25); }`;

const DEB_VERT = HEAD + /* glsl */`
in vec3 position, normal; in vec4 iA, iB, iC; uniform vec3 uTeam[8]; out vec3 vP,vN,vC,vM,vTeam,vL; out vec4 vX;
void main(){ float a = uTime - iA.w, k = a/iB.w; if(k < 0.0 || k > 1.0){ gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  float seed = fract(iA.w*7.13 + iB.x*3.7 + iB.z*5.1); vec3 p0 = iA.xyz + iB.xyz*a; p0.y -= 0.5*uFall.y*a*a; float gy = uFall.x > -50.0 ? uFall.x : texture(uHeight, bakeUV(p0.xz)).r + iC.w*0.25;
  float fly = 1.0; if(p0.y < gy){ p0.y = gy; fly = 0.0; } float sp = fly*a*(6.0 + seed*9.0) + seed*20.0; float c = cos(sp), s = sin(sp); mat3 m = mat3(c,s,0.0,-s,c,0.0,0.0,0.0,1.0)*mat3(1.0,0.0,0.0,0.0,cos(seed*9.0+sp*0.6),sin(seed*9.0+sp*0.6),0.0,-sin(seed*9.0+sp*0.6),cos(seed*9.0+sp*0.6));
  vec3 q = m*position*vec3(1.0,0.6 + seed*0.8,1.0)*iC.w*(1.0 - smoothstep(0.8,1.0,k)); vP = p0 + q; vL = position; vN = m*normal; vC = iC.rgb; vM = vec3(0.0, step(1.4, iC.r + iC.g)*0.7*(1.0-k), 0.5); vTeam = vec3(0.0); vX = vec4(0.0,0.0,1.0,0.0); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.0); }`;

/** Ring buffer of instances, `n` vec4 per item, uploaded only where written. */
class Pool {
  constructor(base, attrs, cap, mat, order) { this.cap = cap; this.k = attrs.length * 4; this.a = new Float32Array(cap * this.k); this.at = 0; this.lo = 1e9; this.hi = -1; this.used = 0;
    const g = base; this.buf = new T.InstancedInterleavedBuffer(this.a, this.k, 1); this.buf.setUsage(T.DynamicDrawUsage); attrs.forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0; this.g = g; this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; }
  put(v) { const o = this.at * this.k; for (let i = 0; i < v.length; i++) this.a[o + i] = v[i]; if (this.at < this.lo) this.lo = this.at; if (this.at > this.hi) this.hi = this.at; this.at++; if (this.at > this.used) this.used = this.at; if (this.at >= this.cap) this.at = 0; }
  reset() { this.at = 0; this.lo = 1e9; this.hi = -1; }                       // per-frame pools
  clear() { this.a.fill(0); this.at = 0; this.used = 0; this.lo = 0; this.hi = this.cap - 1; }
  flush(perFrame) { if (this.hi >= 0) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.lo * this.k, (this.hi - this.lo + 1) * this.k); this.buf.needsUpdate = true; } this.g.instanceCount = perFrame ? this.hi + 1 : this.used; this.mesh.visible = this.g.instanceCount > 0; this.lo = 1e9; this.hi = -1; }
}
const inst = g => { const i = new T.InstancedBufferGeometry(); i.index = g.index; for (const k of ['position', 'normal']) if (g.attributes[k]) i.setAttribute(k, g.attributes[k]); return i; };

function puffTexture() { // 2x2 sheet: rg = slope for fake light, a = density
  const N = 128, S = N * 2, o = new Uint8Array(S * S * 4), H = new Float32Array(S * S); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let q = 0; q < 4; q++) { const ox = (q & 1) * N, oy = (q >> 1) * N, bl = []; for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .56; bl.push([Math.cos(a) * d, Math.sin(a) * d, .16 + r() * .24]); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * 2 - 1, v = y / N * 2 - 1; let h = 0; for (const b of bl) { const d = 1 - Math.hypot(u - b[0], v - b[1]) / b[2]; if (d > 0) h = Math.max(h, Math.sqrt(d) * b[2] * 2.4) * .86 + Math.sqrt(d) * .14; } H[(oy + y) * S + ox + x] = h * Math.max(0, 1 - Math.pow(Math.hypot(u, v), 4)); } }
  const h = (x, y) => H[Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; o[i] = Math.max(0, Math.min(255, 128 + (h(x - 3, y) - h(x + 3, y)) * 210)); o[i + 1] = Math.max(0, Math.min(255, 128 + (h(x, y - 3) - h(x, y + 3)) * 210)); o[i + 3] = Math.min(255, h(x, y) * 255); }
  const t = new T.DataTexture(o, S, S); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; }

export class Fx {
  constructor(shared, detail, teamU, tier, flat = false) {
    this.s = shared; this.tier = tier; this.time = 0; this.big = []; this.timed = []; this.lights = []; this.shake = 0; this.dim = 0; this.flash = 0; this.queue = []; this.group = new T.Group(); this.disposables = [];
    const mat = (v, f, u = {}, o = {}) => { const m = new T.RawShaderMaterial({ ...PRE, vertexShader: v, fragmentShader: f, uniforms: { ...shared, ...u }, ...o }); this.disposables.push(m); return m; };
    const quad = new T.PlaneGeometry(2, 2); const cap = [900, 1700, 3000][tier]; const puff = puffTexture(); this.disposables.push(puff);
    this.parts = new Pool(inst(quad), ['iA', 'iB', 'iC', 'iD', 'iE'], cap, mat(PART_VERT, PART_FRAG, { uPuff: { value: puff } }), 60);
    const sg = new T.PlaneGeometry(1, 2, 14, 1); sg.translate(.5, 0, 0);
    this.streaks = new Pool(inst(sg), ['iA', 'iB', 'iC', 'iD'], 240, mat(STREAK_VERT, STREAK_FRAG, {}, { side: T.DoubleSide }), 55);
    const dg = new T.PlaneGeometry(2, 2, flat ? 1 : 18, flat ? 1 : 18); dg.rotateX(-Math.PI / 2); const flatK = s => s.replace('out float vR;', 'out float vR; flat out int vK;').replace('vR = iA.z;', 'vR = iA.z; vK = int(iA.w + 0.5);');
    this.decals = new Pool(inst(dg), ['iA', 'iB', 'iC'], 200, mat(flatK(DECAL_VERT), DECAL_FRAG, { uDetail: { value: detail }, uOver: { value: 0 } }), 30);
    const over = new T.Mesh(this.decals.g, mat(flatK(DECAL_VERT), DECAL_FRAG, { uDetail: { value: detail }, uOver: { value: 1 } }, { depthTest: false })); over.frustumCulled = false; over.matrixAutoUpdate = false; over.renderOrder = 70; this.over = over;
    const bg = new T.PlaneGeometry(1, 1, flat ? 1 : 3, flat ? 1 : 2); bg.rotateX(-Math.PI / 2); const L = Math.hypot(shared.uSun.value.x, shared.uSun.value.z), sd = { value: new T.Vector2(-shared.uSun.value.x / L, -shared.uSun.value.z / L) };
    this.blobs = new Pool(inst(bg), ['iA', 'iB'], 420, mat(BLOB_VERT, BLOB_FRAG, { uShDir: sd, uRing: { value: 0 } }), 25);
    const st = { stencilWrite: true, stencilRef: 1, stencilFail: T.KeepStencilOp, stencilZFail: T.KeepStencilOp }, rim = (o, ring, x) => { const m = new T.Mesh(this.blobs.g, mat(BLOB_VERT, BLOB_FRAG, { uShDir: sd, uRing: { value: ring } }, { ...st, ...x })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = o; return m; };
    this.rims = [rim(26, 1, { colorWrite: false, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp }), rim(27, 2, { stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.KeepStencilOp })];
    const cg = new T.PlaneGeometry(1, 1, 56, 6); cg.translate(.5, .5, 0); this.crowns = new Pool(inst(cg), ['iA', 'iB'], 8, mat(CROWN_VERT, CROWN_FRAG, {}, { side: T.DoubleSide }), 50);
    const mg = new T.PlaneGeometry(2, 1, 1, 12); mg.translate(0, .5, 0); this.beams = new Pool(inst(mg), ['iA', 'iB'], 4, mat(BEAM_VERT, BEAM_FRAG, {}, { side: T.DoubleSide }), 65);
    this.debris = new Pool(inst(buildStruct('chunk')), ['iA', 'iB', 'iC'], [120, 220, 360][tier], mat(DEB_VERT, MODEL_FRAG, { uTeam: teamU }, { transparent: false, depthWrite: true, blending: T.NoBlending }), 5);
    this.glows = new Pool(inst(new T.PlaneGeometry(2, 2)), ['iA', 'iB', 'iC'], 480, mat(GLOW_VERT, GLOW_FRAG, {}, { side: T.DoubleSide }), 40);
    const wg = new T.PlaneGeometry(1, 1, 120, 1); wg.translate(.5, .5, 0); this.waves = new Pool(inst(wg), ['iA', 'iB', 'iC'], 16, mat(WAVE_VERT, WAVE_FRAG, {}, { side: T.DoubleSide, depthTest: false }), 72);
    this.pools = [this.glows, this.waves, this.parts, this.streaks, this.decals, this.blobs, this.crowns, this.beams, this.debris]; for (const p of this.pools) this.group.add(p.mesh); this.group.add(over, ...this.rims); this.rand = Math.random;
  }
  dispose() { for (const d of this.disposables) d.dispose(); for (const p of this.pools) p.g.dispose(); }
  clear() { for (const p of this.pools) p.clear(); this.big = []; this.timed = []; this.lights = []; this.queue = []; this.shake = 0; }
  // ---- primitives
  part(k, x, y, z, vx, vy, vz, life, s0, s1, hex, a = 1, g = 0, drag = 0, stretch = .05, delay = 0) { const c = typeof hex === 'number' ? srgb(hex) : hex, r = this.rand(); this.parts.put([x, y, z, this.time + delay, vx, vy, vz, life, s0, s1, r * 6.28, k, c[0], c[1], c[2], a, g, drag, stretch, r]); }
  chunk(x, y, z, vx, vy, vz, life, s, hex) { const c = lin(hex); this.debris.put([x, y, z, this.time, vx, vy, vz, life, c[0], c[1], c[2], s]); }
  streak(a, b, dur, hex, kind, w, arc, tail = .35, delay = 0) { const c = srgb(hex); this.streaks.put([a[0], a[1], a[2], this.time + delay, b[0], b[1], b[2], dur, c[0], c[1], c[2], kind, w, arc, tail, this.rand()]); }
  decal(kind, x, z, r, hex, pr = 0, al = 1, ex = 0, seed = 0) { const c = srgb(hex); if (this.decals.at < this.decals.cap - 1) this.decals.put([x, z, r, kind, pr, al, 0, ex, c[0], c[1], c[2], seed]); }
  blob(x, y, z, r, hex, al) { const c = srgb(hex); if (this.blobs.at < this.blobs.cap - 1) this.blobs.put([x, z, r, y, c[0], c[1], c[2], al]); }
  crown(kind, x, y, z, r, k, al, seed = .3) { if (this.crowns.at < 7) this.crowns.put([x, y, z, r, kind, k, al, seed]); }
  /** Soft light on a body: round, or a tail of light along (tx,ty,tz). */
  glow(x, y, z, r, hex, al, tx = 0, ty = 0, tz = 0) { const c = srgb(hex); if (this.glows.at < this.glows.cap - 1) this.glows.put([x, y, z, r, tx, ty, tz, al, c[0], c[1], c[2], 0]); }
  /** Ring of light: centre, radius, width of the tail, angle toward the one it is meant for. */
  wave(x, z, r, w, hex, al, aim = 0) { const c = srgb(hex); if (this.waves.at < 15) this.waves.put([x, z, r, Math.min(w, r), al, aim, .08, 0, c[0], c[1], c[2], 0]); }
  beam(x, y, z, r, k, al) { if (this.beams.at < 3) this.beams.put([x, y, z, r, k, al, 0, 0]); }
  light(x, y, z, r, hex, power, dur, delay = 0) { const c = lin(hex); this.lights.push({ x, y, z, r, c, power, t0: this.time + delay, dur }); }
  timer(dur, fn, delay = 0) { this.timed.push({ t0: this.time + delay, dur, fn }); }
  later(delay, fn) { this.queue.push({ t: this.time + delay, fn }); }
  /** At most two large effects at once: the third runs in its small version. Returns 1 (full) or a small scale. */
  claim(prio, dur) { this.big = this.big.filter(b => b.end > this.time); const higher = this.big.filter(b => b.prio >= prio).length; if (higher >= 2) return .3; if (this.big.length >= 2) { this.big.sort((a, b) => a.prio - b.prio); this.big[0].cut = true; this.big.shift(); } const b = { prio, end: this.time + dur, cut: false }; this.big.push(b); return 1; }
  // ---- frame
  begin(time) { if (time < this.time - .5) this.clear(); this.time = time; for (const p of [this.decals, this.blobs, this.crowns, this.beams, this.glows, this.waves]) p.reset(); this.dim = 0; this.flash = 0;
    if (this.queue.length) { const due = this.queue.filter(q => q.t <= time); if (due.length) { this.queue = this.queue.filter(q => q.t > time); for (const q of due) q.fn(); } }
    this.timed = this.timed.filter(t => { const k = (time - t.t0) / t.dur; if (k < 0) return true; if (k >= 1) return false; t.fn(k, time - t.t0); return true; }); }
  end(dt) { for (const p of [this.parts, this.streaks, this.debris]) p.flush(false); for (const p of [this.decals, this.blobs, this.crowns, this.beams, this.glows, this.waves]) p.flush(true); this.over.visible = this.decals.g.instanceCount > 0; for (const m of this.rims) m.visible = this.blobs.g.instanceCount > 0;
    const t = this.time; this.lights = this.lights.filter(l => t < l.t0 + l.dur); const L = this.lights.filter(l => t >= l.t0).map(l => { const k = (t - l.t0) / l.dur; return { l, p: l.power * Math.pow(1 - k, 1.7) }; }).sort((a, b) => b.p * b.l.r - a.p * a.l.r);
    for (let i = 0; i < 4; i++) { const v = this.s.uL.value[i], c = this.s.uLC.value[i], e = L[i]; if (e) { v.set(e.l.x, e.l.y, e.l.z, e.l.r); c.set(e.l.c[0] * e.p, e.l.c[1] * e.p, e.l.c[2] * e.p); } else v.w = 0; }
    this.shake *= Math.exp(-dt * 4.2); }
}
