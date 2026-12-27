// Shared shader chunks. One light: the lamp. No shadow maps, no stars. Colours are linear and may exceed 1; the last pass
// (or outc() itself where there is no last pass) turns them into display values.
export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp samplerCube;
uniform float uTime, uTM, uExpo, uLampR, uBlue;
uniform vec3 uCam, uLampC, uAmb;
uniform vec4 uLamp;      // xyz, power
uniform vec4 uStar;      // the nearest burning neutron star: xyz, power
uniform float uLift;     // 1 in a match: human hulls must be seen at the size of a phone; 0 in films
uniform float uDp;       // drawing buffer px per CSS px
uniform vec2 uRes;       // drawing buffer px
uniform float uPx;       // size of one pixel at distance 1
float h11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float lampAt(vec3 p){ vec3 d = uLamp.xyz - p; return uLamp.w/(1.0 + dot(d,d)/(uLampR*uLampR)); }
uniform vec4 uF[3]; uniform vec3 uFC[3];   // flashes: place, 1/range^2; colour times power
/** Light of whatever has just been destroyed near by. */
vec3 flashOn(vec3 p, vec3 n){ vec3 s = vec3(0.0); for(int i = 0; i < 3; i++){ if(uFC[i].x + uFC[i].y <= 0.0) continue; vec3 d = uF[i].xyz - p; float r2 = dot(d,d); s += uFC[i]*max(0.18 + 0.82*dot(n, d)/sqrt(r2 + 0.01), 0.0)/(1.0 + 5.0*r2*uF[i].w); } return s; }
vec3 starAt(vec3 p){ vec3 d = uStar.xyz - p; return vec3(0.55,0.72,1.25)*uStar.w/(1.0 + dot(d,d)*0.35); }
vec3 ember(float h){ h = clamp(h, 0.0, 1.6); return vec3(1.0, 0.0, 0.0)*0.0 + vec3(pow(h, 1.6)*1.9, pow(h, 3.4)*0.62, pow(h, 6.5)*0.20); }
/** What the lamp does to rock: nothing but a little grey. Its colour is kept for edges that graze it. */
vec3 coldLight(){ return vec3(0.86,0.93,1.0)*dot(uLampC, vec3(0.50,0.42,0.20)); }
/** Doppler, by eye: b > 0 pulls embers through white to blue. */
vec3 shiftc(vec3 c, float b){ float l = dot(c, vec3(0.45,0.4,0.15)); vec3 bl = vec3(0.42,0.66,1.25)*l*1.9; vec3 w = vec3(1.05,0.92,0.82)*l*1.5; return b <= 0.0 ? c*mix(vec3(1.0), vec3(0.62,0.12,0.02), clamp(-b,0.0,1.0)) : mix(mix(c, w, clamp(b*2.0,0.0,1.0)), bl, clamp(b*2.0 - 1.0,0.0,1.0)); }
`;
export const FHEAD = HEAD + /* glsl */`
vec3 tone(vec3 c){ c *= uExpo; c = max(vec3(0.0), c); c = (c*(2.51*c + 0.03))/(c*(2.43*c + 0.59) + 0.14); return pow(clamp(c,0.0,1.0), vec3(1.0/2.2)); }
vec3 outc(vec3 c){ return uTM > 0.5 ? tone(c) : c; }
`;
export const NOISE = /* glsl */`
vec3 h33(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }
float h13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0 - 15.0) + 10.0); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
float ridge(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*(1.0 - abs(vn(p)*2.0 - 1.0)); p = p*2.07 + 9.7; a *= 0.5; } return s; }
/** Crystal: xyz facing of the nearest face, w distance to its seam. */
vec4 crystal(vec3 d, float f, float tilt){ vec3 p = d*f + 7.3, n = floor(p), g = fract(p), mg, mr; float md = 9.0;
  for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 c = vec3(i,j,k), r = c + h33(n + c) - g; float q = dot(r,r); if(q < md){ md = q; mr = r; mg = c; } }
  md = 9.0; for(int k=-2;k<=2;k++) for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec3 c = mg + vec3(i,j,k), r = c + h33(n + c) - g; vec3 e = r - mr; if(dot(e,e) > 1e-4) md = min(md, dot(0.5*(mr + r), normalize(e))); }
  vec3 id = n + mg, ce = normalize((id + h33(id) - 7.3)/f); return vec4(normalize(ce + tilt*(h33(id + 4.7) - 0.5)*2.0), md); }
`;
