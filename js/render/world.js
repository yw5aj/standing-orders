// THE BATTLEFIELD, behind one contract. index.js knows nothing else about the place where the fight happens.
// To add a setting: write create<Name>(map, ctx) with the same shape and list it in WORLDS.
//
// ctx: { shared (uniforms used by every material), detail (tiling noise texture), place(id) -> put(x, y, z, yaw, scale, seed) for static scenery models from structs.js }
// world: {
//   objects: Object3D[]        added to the scene
//   at(x, z)                   solid height at a cell position        surface(x, z)  height troops stand on (water, deck...)
//   blocked(x, z)              nobody can stand here                   lineH(x, z)    height for drawn lines; lineH.over(x, z) = hidden from the camera there
//   update({view, dt, time, cam:{x,z}, cast, linkOn})                  per frame: the setting's own clock (here: the tide)
//   dispose()
// }
// Obligations: set shared.uHeight (red channel = height), shared.uWaterY, shared.uTide and shared.uMap; darken by shared.uFog.r (sight) and draw the link edge from uFog.g while linkOn > 0.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';
import { bakeTerrain, createTerrain, rng } from './terrain.js';
import { SUN } from './terrain.js';
import { createRiver } from './river.js';
export { detailTexture } from './terrain.js';

const C = 256, TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const hashMap = m => { let h = m.w * 31 + m.h; if (m.terrain) for (let i = 0; i < m.terrain.length; i += 3) h = (h * 33 + m.terrain[i]) % 99991; return h + 1; };

// ---------------------------------------------------------------- ice moon: cliffs, cracks, deep lanes, tide
function createIce(map, { shared, detail, place }) {
  const bake = bakeTerrain(map, hashMap(map)); shared.uMap.value.set(map.w, map.h, 18, 4); const terr = createTerrain(bake, shared, detail);
  let level = null, rise = 0, lastFlood = null;
  const surface = (x, z) => { const h = bake.at(x, z); return h < -.4 ? Math.max(h, shared.uWaterY.value) : h; };
  const lineH = (x, z) => Math.min(surface(x, z), 1.45); lineH.over = (x, z) => { for (const d of [0, .7, 1.5, 2.4]) if (bake.at(x, z + d) > 1.75 + d * .55) return true; return false; };
  { // broken ice along the cliffs and the rim, boulders on open ground; never where troops need to be read
    const S = place('serac'), R = place('rock'), r = rng(77), keep = [...(map.wells || []), ...(map.gates || []), ...(map.starts || []), ...(map.relays || []), map.centre].filter(Boolean).map(p => [p.x / C, p.y / C]);
    const free = (x, z, d) => keep.every(k => Math.hypot(k[0] - x, k[1] - z) > d), cell = (x, z) => bake.cell(Math.floor(x), Math.floor(z));
    for (let i = 0; i < 2600; i++) { const x = r() * (map.w + 22) - 11, z = r() * (map.h + 22) - 11, c = cell(x, z), y = bake.at(x, z); if (c === 2 || c < 0) { if (r() < .20) S(x, y - .25, z, r() * TAU, .35 + r() * .75, r()); }
      else if (free(x, z, 3.2)) { let edge = false; for (let a = 0; a < 8; a++) if (cell(x + Math.cos(a) * 1.4, z + Math.sin(a) * 1.4) === 2) edge = true; if (edge ? r() < .34 : r() < .035) (edge && r() < .4 ? S : R)(x, y - .1, z, r() * TAU, (edge ? .30 : .20) + r() * .28, r()); } }
  }
  return {
    objects: [terr.ground, terr.water], at: bake.at, surface, lineH, blocked: (x, z) => bake.cell(Math.floor(x), Math.floor(z)) === 2,
    reset() { level = null; lastFlood = null; rise = 0; },
    update({ view, dt, cam, cast, linkOn }) {
      const td = view.tide || { phase: 'ebb', ticksLeft: 900 }, flood = td.phase === 'flood' || td.phase === 0, target = flood ? 1 : 0, left = (td.ticksLeft ?? 900) / 20, since = 45 - left;
      if (level === null) level = flood ? clamp(since / 5.5, 0, 1) : clamp(1 - since / 7, 0, 1); const before = level; level = clamp(level + Math.sign(target - level) * dt / (flood ? 5.5 : 7), 0, 1); if (Math.abs(level - target) < .001) level = target; if (dt > 0) rise = (level - before) / dt * 5;
      const lv = ease(level), warn = !flood && left < 5 ? 1 - left / 5 : 0, u = terr.u; shared.uTide.value = lv; shared.uWaterY.value = lerp(bake.water.low, bake.water.high, Math.min(1, lv * 1.35)); u.uLevel.value = lv; u.uRise.value = rise; u.uWet.value = Math.max(lv * 1.15, flood ? 0 : clamp(1.15 - (45 - left) / 16, 0, 1.15)); u.uCrack.value = Math.max(lv, warn * .8); u.uLinkOn.value = linkOn;
      if (lastFlood !== null && lastFlood !== flood) cast.tideTurn(flood, bake.seams, cam); lastFlood = flood;
      if (warn > 0 && bake.seams.length && cast.often('tw', .16)) { const s = bake.seams[Math.floor(cast.fx.rand() * bake.seams.length)]; cast.steam('w' + s[0], s[0], bake.at(s[0], s[1]), s[1], 0, 1.1, .34); }
    },
    dispose() { terr.dispose(); },
  };
}

// ---------------------------------------------------------------- open space: a flat field over a planet, stars far below. Minimal, for trying other settings.
const VOID_FRAG = FCOMMON + /* glsl */`
uniform vec3 uCam; uniform float uLinkOn; uniform sampler2D uDetail; in vec3 vP; out vec4 o;
float stars(vec2 p, float d){ vec2 i = floor(p), f = fract(p) - 0.5; float h = hash21(i); vec2 j = vec2(hash21(i + 7.1), hash21(i + 3.7)) - 0.5; return step(d, h)*smoothstep(0.10, 0.0, length(f - j*0.7))*(0.4 + 0.6*fract(h*91.0)); }
void main(){
  vec3 dir = normalize(vP - uCam); vec2 g = vP.xz;                                   // g: the plane of battle
  vec2 far = uCam.xz*0.92 + (g - uCam.xz)*1.0; vec2 deep = g - uCam.xz*0.72;          // slower layers give depth when the camera pans
  float n = texture(uDetail, deep*0.011).b*0.6 + texture(uDetail, deep*0.027 + 0.3).b*0.4;
  vec3 c = vec3(0.004,0.007,0.014) + vec3(0.030,0.050,0.095)*smoothstep(0.45,0.75,n) + vec3(0.070,0.030,0.045)*smoothstep(0.55,0.80,texture(uDetail, deep*0.017 + 0.6).b);
  c += vec3(0.75,0.85,1.0)*(stars(deep*1.9, 0.90) + 0.5*stars((g - uCam.xz*0.85)*3.7, 0.86));
float R = 17.0; vec2 q = (g - (uCam.xz*0.75 + uMap.xy*0.125 + vec2(12.0,-9.0)))/R; float r2 = dot(q,q), r = sqrt(r2);   // the planet below
  if(r < 1.0){ vec3 pn = vec3(q.x, sqrt(1.0 - r2), q.y); float l = max(0.0, dot(pn, normalize(vec3(uSun.x, 0.25, uSun.z)))); float band = texture(uDetail, vec2(q.x*0.25 + q.y*0.05, (q.y + q.x*0.18)*1.1)).b; vec3 s = mix(vec3(0.10,0.075,0.065), vec3(0.34,0.27,0.21), smoothstep(0.3,0.7,band)); c = s*l*0.62 + vec3(0.10,0.20,0.42)*pow(1.0 - pn.y, 3.0)*l*1.6; }
  else c += vec3(0.10,0.22,0.50)*exp(-(r - 1.0)*16.0)*max(0.0, dot(q/r, normalize(uSun.xz)) + 0.35)*0.8;
  float inMap = step(0.0,g.x)*step(0.0,g.y)*step(g.x,uMap.x)*step(g.y,uMap.y); vec2 a4 = abs(fract(g/4.0 - 0.5) - 0.5)*4.0, w = fwidth(g); float grid = max(1.0 - smoothstep(0.0, w.x*1.3, a4.x), 1.0 - smoothstep(0.0, w.y*1.3, a4.y));
  c += grid*inMap*vec3(0.020,0.035,0.055);
  vec4 fg = texture(uFog, g/uMap.xy); c *= mix(1.0, 0.45 + 0.55*fg.r, inMap); c += vec3(0.02,0.04,0.07)*dynLight(vP, vec3(0.0,1.0,0.0));
  if(uLinkOn > 0.0){ float f = (fg.g - 0.5)*32.0; float aa = 0.05 + fwidth(f); c += inMap*uLinkOn*vec3(0.35,0.75,1.0)*((1.0 - smoothstep(0.05, 0.05 + aa, abs(f) - 0.05))*step(0.32, fract((g.x + g.y)*0.42 - uTime*0.25)) + smoothstep(0.0,0.2,f)*(1.0 - smoothstep(0.0,2.4,f))*0.10); }
  o = vec4(grade(c), 1.0);
}`;
function createVoid(map, { shared, detail }) {
  shared.uMap.value.set(map.w, map.h, 18, 4); shared.uWaterY.value = -9; shared.uTide.value = 0;
  const h = new T.DataTexture(new Uint16Array(1), 1, 1, T.RedFormat, T.HalfFloatType); h.needsUpdate = true; shared.uHeight.value = h;
  const g = new T.PlaneGeometry(map.w + 80, map.h + 80); g.rotateX(-Math.PI / 2); g.translate(map.w / 2, 0, map.h / 2); const linkOn = { value: 0 };
  const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthWrite: false, uniforms: { ...shared, uDetail: { value: detail }, uLinkOn: linkOn }, fragmentShader: VOID_FRAG, vertexShader: COMMON + 'in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }' });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.matrixAutoUpdate = false; const zero = () => 0, lineH = () => 0;
  return { objects: [mesh], at: zero, surface: zero, lineH, blocked: () => false, reset() {}, update({ linkOn: l }) { linkOn.value = l; }, dispose() { g.dispose(); m.dispose(); h.dispose(); } };
}

/** Light for the older settings: one white key, cold fill, nothing from below. */
const oldLight = s => { s.uSun.value.copy(SUN); s.uGi.value.set(0, 1, 0); s.uKeyC.value.set(2.5, 2.6, 2.9); s.uGiC.value.set(.10, .14, .24); s.uUnder.value.set(.05, .07, .10); s.uAmb.value.set(.11, .17, .28); s.uFall.value.set(-99, 11, 0); };
export const WORLDS = { river: createRiver, ice: createIce, void: createVoid };
export const createWorld = (id, map, ctx) => { oldLight(ctx.shared); return (WORLDS[id] || createRiver)(map, ctx); };
