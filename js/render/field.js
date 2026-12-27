// The falling field: a thin sheet of dust sliding towards the lamp, snow above it, and far below, small as sand, the other dead stars.
import * as T from '../../vendor/three.module.js';
import { HEAD, FHEAD } from './glsl.js';
import { raw, ADD, OVER } from './inst.js';

const PV = HEAD + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uSheet; out vec3 vW; void main(){ vW = vec3(position.x*uSheet.w + uSheet.x, uSheet.y, position.y*uSheet.w + uSheet.z); gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.0); }`;
const PF = FHEAD + /* glsl */`
in vec3 vW; out vec4 o; uniform sampler2D uTile; uniform float uDust, uFill;
void main(){ vec2 d = vW.xz - uLamp.xz; float r = length(d) + 0.01, a = atan(d.y, d.x)/6.28318530718; float I = uLamp.w/(1.0 + r*r/(uLampR*uLampR*0.55)); float lr = log(r)*0.9;
  // thin threads drawn out along the fall, crossed by slow clots; the pattern slides inward
  vec2 g = vec2(dFdx(r), dFdy(r)); vec2 w = texture(uTile, vW.xz*0.012 + 0.3).rg - 0.5;
  float s1 = textureGrad(uTile, vec2(a*9.0 + w.x*0.35, lr*0.55 + uTime*0.0045), dFdx(d)*0.02, dFdy(d)*0.02).g, s2 = textureGrad(uTile, vec2(a*23.0 + w.y*0.6, lr*0.8 + uTime*0.007 + 0.4), dFdx(d)*0.04, dFdy(d)*0.04).b, s3 = texture(uTile, vW.xz*0.021 - d/r*uTime*0.0012 + 0.7).a;
  float dens = pow(s1, 3.2)*0.55 + pow(s2, 5.0)*0.9*smoothstep(1.0, 7.0, r); dens *= 0.10 + 1.3*pow(s3, 2.4); dens += 0.020;
  vec3 c = (coldLight()*0.9 + uLampC*0.35*exp(-r*0.16))*I*dens*0.024*uDust;
  o = vec4(uTM > 0.5 ? outc(c)*0.9 : c, 0.0); }`;
const SV = HEAD + /* glsl */`
in vec4 position;
#define aS position
 uniform mat4 viewMatrix, projectionMatrix; uniform float uR, uMode, uSpeed, uFill, uDpr, uGain, uDeep, uBall, uSmall, uCap, uCold; out vec4 vC; flat out vec2 vL; flat out float vSz;
void main(){ float far = uMode; vec2 L = uLamp.xz; float sp = uSpeed*(0.6 + 0.8*aS.z)*(far > 0.5 ? 0.25 : 1.0); float u = fract(aS.x - uTime*sp), r = uR*sqrt(u), a = aS.y*6.28318530718; vec3 p; p.xz = L + r*vec2(cos(a), sin(a));
  float hz = h11(aS.w*917.0); if(far > 0.5 && uBall > 0.0){ r = uR*pow(u, uBall); float cz = aS.w*2.0 - 1.0; p = uLamp.xyz + r*vec3(sqrt(1.0 - cz*cz)*vec2(cos(a), sin(a)), cz).xzy; } else p.y = far > 0.5 ? -mix(9.0, uDeep, aS.w) : mix(-1.4, 7.0, aS.w*aS.w); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); float D = max(gl_Position.w, 0.1);
  float edge = smoothstep(0.0, 0.02, u)*smoothstep(1.0, 0.90, u); vec3 l = uLamp.xyz - p; float I = lampAt(p);
  if(far > 0.5){ float big = pow(hz, 9.0); float sz = mix(0.050, 0.40, big)*(0.7 + 0.6*aS.z)*uSmall; vSz = clamp(sz/(uPx*D), 1.6, uCap*uRes.y/720.0); float fade = min(1.0, sz/(uPx*D)/1.6); fade *= fade; float h = 0.30 + 0.55*pow(h11(aS.x*331.0 + aS.w*77.0), 2.0); vC.rgb = mix(shiftc(ember(h)*0.42 + uLampC*I*0.16, uBlue), (vec3(0.105,0.112,0.128)*h*(0.55 + 1.2*max(uBlue, 0.0)) + coldLight()*I*0.22)*(1.0 + 2.2*max(uBlue, 0.0)) + uLampC*I*0.05, uCold)*(0.25 + 0.75*fade)*edge*uGain; vC.a = 1.0; }
  else { float sz = mix(0.045, 0.16, pow(hz, 4.0)); vSz = clamp(sz/(uPx*D), 2.0, 9.0*uRes.y/720.0); float fade = min(1.0, sz/(uPx*D)/2.0)*mix(0.34, 0.16, pow(hz, 4.0)); vC.rgb = (coldLight()*I*0.75 + uLampC*I*0.16 + uAmb*0.8)*fade*edge*(0.35 + 0.9*aS.z)*uGain; vC.a = 0.0; }
  vec4 v = projectionMatrix*viewMatrix*vec4(uLamp.xyz, 1.0); vec2 s = v.xy/max(v.w, 0.1) - gl_Position.xy/D; vL = normalize(vec2(s.x*uRes.x/uRes.y, s.y) + 1e-4); gl_PointSize = min(vSz + 1.0, 64.0); if(edge <= 0.0 || aS.x > 2.0) gl_Position = vec4(9.0, 9.0, 9.0, 1.0); }`;
const SF = FHEAD + /* glsl */`
in vec4 vC; flat in vec2 vL; flat in float vSz; out vec4 o; void main(){ vec2 p = (gl_PointCoord*2.0 - 1.0)*vec2(1.0,-1.0)*(vSz + 1.0)/vSz; float r = length(p), a; vec3 c = vC.rgb;
  if(vC.a > 0.5){ a = smoothstep(1.0 + 1.2/vSz, 1.0 - 1.2/vSz, r); if(vSz > 4.0){ float z = sqrt(max(0.0, 1.0 - r*r)); float d = dot(p, vL)*0.82 + z*0.30; float bl = h21(floor(p*3.0 + 9.0) + vL); c = c*(0.30 + 0.35*z + 0.25*bl) + c*vec3(2.6,2.0,1.6)*max(d, 0.0); } } else a = exp(-r*r*2.6);
  o = vec4(outc(c)*a, vC.a > 0.5 ? a : 0.0); }`;

export class Field {
  constructor(sh, tier) {
    this.sh = sh; const u = this.u = { uSheet: { value: new T.Vector4(0, -1.7, 0, 160) }, uDust: { value: 1 }, uFill: { value: 0 } };
    const pg = new T.PlaneGeometry(2, 2); this.sheet = new T.Mesh(pg, raw(sh, PV, PF, { ...ADD, depthTest: false, side: T.DoubleSide }, u)); this.sheet.renderOrder = -10; this.sheet.frustumCulled = false;
    const pts = (n, mode, R, speed, order) => { const a = new Float32Array(n * 4); let s = 7 + mode * 99; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647; for (let i = 0; i < a.length; i++) a[i] = rnd(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 4)); const e = { uR: { value: R }, uMode: { value: mode }, uSpeed: { value: speed }, uGain: { value: 1 }, uDeep: { value: 46 }, uBall: { value: 0 }, uSmall: { value: 1 }, uCap: { value: 40 }, uCold: { value: 1 }, uDpr: { value: 1 }, ...u };
      const m = new T.Points(g, raw(sh, SV, SF, { ...OVER, depthTest: mode === 0 }, e)); m.frustumCulled = false; m.renderOrder = order; m.max = n; g.setDrawRange(0, n); m.u = e; return m; };
    this.far = pts([2600, 9000, 16000][tier] * 4, 1, 120, .0011, -5); this.snow = pts([2500, 7000, 14000][tier], 0, 80, .0032, 20); this.set({});
  }
  /** fill 0 = the empty field, 1 = mission 9: a sky full of the dead. */
  set({ fill = 0, dust = 1, snow = 1, gain = 1, deep = 46, R = 120, snowR = 80, y = -1.7, speed = 1, ball = 0, small = 1, cap = 40, cold = 1 }) { this.far.u.uCold.value = cold; this.far.u.uCap.value = cap; this.far.u.uBall.value = ball; this.far.u.uSmall.value = small; this.far.geometry.setDrawRange(0, Math.round(this.far.max * fill)); this.snow.geometry.setDrawRange(0, Math.round(this.snow.max * Math.min(1, snow))); this.snow.visible = snow > 0; this.u.uDust.value = dust; this.sheet.visible = dust > 0; this.u.uFill.value = fill; this.far.u.uGain.value = gain; this.far.u.uDeep.value = deep; this.far.u.uR.value = R; this.snow.u.uR.value = snowR; this.u.uSheet.value.y = y; this.snow.u.uSpeed.value = .0032 * speed; this.far.u.uSpeed.value = .0011 * speed; }
  dispose() { for (const m of [this.sheet, this.far, this.snow]) { m.geometry.dispose(); m.material.dispose(); } }
}
