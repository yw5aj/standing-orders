// The far rims: three banks of dead stars, a light year out, one people behind each. In mission 1 the light of the letting-go arrives:
// all three begin to fall in the same second. Used by the battle (flag rimFalls) and by the films.
import * as T from '../../vendor/three.module.js';
import { HEAD, FHEAD } from './glsl.js';
import { raw, OVER } from './inst.js';
const V = HEAD + /* glsl */`
in vec4 position; uniform mat4 viewMatrix, projectionMatrix; uniform float uFall, uIn, uSpan; uniform vec3 uAng; uniform float uNear; out vec4 vC; flat out vec2 vL; flat out float vSz;
void main(){ vec4 S = position; float side = floor(S.x*2.9999), u = fract(S.x*2.9999), a = side < 0.5 ? uAng.x : side < 1.5 ? uAng.y : uAng.z; float g = (u - 0.5)*2.0, w = g*(1.0 - 0.45*abs(g)); a += w*uSpan;
  float r0 = uNear + 92.0*pow(S.y, 1.5) + abs(g)*abs(g)*26.0, r = r0*(1.0 - uFall*(0.75 + 0.5*S.w)); float lift = smoothstep(uNear - 6.0, uNear + 90.0, r0); vec3 p = vec3(cos(a)*r, (S.z - 0.42)*(9.0 + 62.0*lift)*(1.0 - 0.6*uFall) - 4.0, sin(a)*r);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); float D = max(gl_Position.w, 0.1), hz = h11(S.w*713.0), sz = mix(0.10, 0.62, pow(hz, 7.0)); vSz = clamp(sz/(uPx*D), 1.5, 26.0*uRes.y/720.0); float fade = min(1.0, sz/(uPx*D)/1.5);
  float I = uLamp.w*26.0/(26.0 + r); vec3 c = coldLight()*I*0.055*(0.5 + 1.1*h11(S.z*331.0)) + uLampC*I*0.018; c *= 1.0 + 7.0*uFall*(1.0 - uFall); vC = vec4(c*(0.35 + 0.65*fade)*uIn, 1.0);
  vec4 v = projectionMatrix*viewMatrix*vec4(uLamp.xyz, 1.0); vec2 s = v.xy/max(v.w, 0.1) - gl_Position.xy/D; vL = normalize(vec2(s.x*uRes.x/uRes.y, s.y) + 1e-4); gl_PointSize = vSz + 1.0; }`;
const F = FHEAD + /* glsl */`
in vec4 vC; flat in vec2 vL; flat in float vSz; out vec4 o; void main(){ vec2 p = (gl_PointCoord*2.0 - 1.0)*vec2(1.0,-1.0)*(vSz + 1.0)/vSz; float r = length(p), a = smoothstep(1.0 + 1.2/vSz, 1.0 - 1.2/vSz, r); vec3 c = vC.rgb; if(vSz > 3.5){ float z = sqrt(max(0.0, 1.0 - r*r)); c = c*0.12 + c*2.6*max(dot(p, vL)*0.90 + z*0.16, 0.0)*(0.75 + 0.5*h21(floor(p*4.0) + vL)); c += uLampC*0.10*max(vC.r, 0.0)*pow(r, 5.0)*max(dot(p, vL), 0.0)*8.0; } o = vec4(outc(c)*a, a); }`;
export class Rim {
  constructor(st) { const n = [6000, 15000, 24000][st.tier], a = new Float32Array(n * 4); let s = 77; for (let i = 0; i < a.length; i++) a[i] = (s = (s * 48271) % 2147483647) / 2147483647; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 4)); this.u = { uFall: { value: 0 }, uIn: { value: 1 }, uSpan: { value: .72 }, uNear: { value: 54 }, uAng: { value: new T.Vector3(Math.PI, Math.PI / 3, -Math.PI / 3) } }; this.m = new T.Points(g, raw(st.sh, V, F, OVER, this.u)); this.m.frustumCulled = false; this.m.renderOrder = -4; this.st = st; st.back.add(this.m); }
  set(fall, inn = 1, near = 54) { this.u.uFall.value = fall; this.u.uIn.value = inn; this.u.uNear.value = near; this.m.visible = inn > .002; }
  dispose() { this.st.back.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
