// WORLD 'river': open space over a river of fire, between a red giant and a white dwarf.
// One full-screen pass paints everything that is not a body: the sky (at infinity), the great river far below the plane of battle,
// and the plane itself (the dam's crest = high ground, tongues of the river = deep, the flood's veil on low ground, sight and link).
// Nothing is rendered twice and nothing is transparent, so the cost is one shader per pixel. LITE drops layers on the low tier.
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';
import { FIELD_FRAG, SKY_FRAG } from './field.glsl.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
export const DWARF_DIR = new T.Vector3(.66, .52, -.54).normalize(), GIANT_DIR = new T.Vector3(-.72, .38, -.58).normalize();
export const LIGHT = { key: [1.35, 1.65, 2.1], giant: [2.0, .46, .19], amb: [.050, .060, .092], under: [.62, .17, .045] };

const FIELD_VERT = COMMON + /* glsl */`
in vec3 position; uniform vec3 uRight, uUp, uFwd; out vec3 vD; out vec2 vS;
void main(){ vS = position.xy; vD = uFwd + uRight*position.x + uUp*position.y; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const DUST_VERT = COMMON + /* glsl */`
in vec3 position; in vec4 iA; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uCam; uniform float uSpan; out vec2 vU; out vec4 vCol;
void main(){ // sparks and dust in a box that follows the camera: the near ones slide faster, which is what makes the gulf below feel deep
  vec3 q = iA.xyz; q.x += uTime*(0.25 + 0.5*iA.w); q.z += sin(uTime*0.21 + iA.w*40.0)*0.6; vec2 b = vec2(uSpan, uSpan*0.8); vec2 c0 = uCam.xz - vec2(0.0, uCam.y*0.78); vec2 w = mod(q.xz - c0, b) - b*0.5 + c0; float y = q.y;
  vec4 v = viewMatrix*vec4(w.x, y, w.y, 1.0); float s = 0.018 + 0.030*fract(iA.w*7.0); vU = position.xy; v.xy += position.xy*s*vec2(2.6,1.0); gl_Position = projectionMatrix*v;
  float hot = step(0.45, fract(iA.w*13.0)); vCol = mix(vec4(0.42,0.52,0.70,0.5), vec4(1.0,0.48,0.14,0.95), hot*(0.35 + 0.65*uTide)); vCol.a *= 0.45 + 0.55*sin(uTime*(1.0 + iA.w*3.0) + iA.w*60.0); }`;
const DUST_FRAG = FCOMMON + `in vec2 vU; in vec4 vCol; out vec4 o; void main(){ float a = max(0.0, 1.0 - length(vU)); a *= a*max(vCol.a, 0.0); o = vec4(vCol.rgb*a*1.3, 0.0); }`;

/** Does the current go round? Then: middle, stretch of the heights, sense (+1 clockwise on the screen). */
export function ring(map) {
  if (!map.flow) return null; if (map._ring !== undefined) return map._ring; const { w, h, flow } = map; let n = 0, cx = 0, cy = 0; for (let i = 0; i < w * h; i++) if (flow.x[i] || flow.y[i]) { n++; cx += i % w + .5; cy += Math.floor(i / w) + .5; } let R = null;
  if (n) { const dw = (map.look || []).find(l => l.kind === 'dwarf'); cx = dw ? dw.x : Math.round(cx / n * 2) / 2; cy = dw ? dw.y : Math.round(cy / n * 2) / 2; let L = 0, A = 0; const ks = []; for (let i = 0; i < w * h; i++) { const vx = flow.x[i], vy = flow.y[i]; if (!vx && !vy) continue; const x = i % w + .5 - cx, y = Math.floor(i / w) + .5 - cy; L += x * vy - y * vx; A += Math.hypot(x, y) * Math.hypot(vx, vy); if (Math.abs(x * vy) > 20 && Math.abs(y * vx) > 20) ks.push(-(vx * x) / (vy * y)); } ks.sort((a, b) => a - b); if (Math.abs(L) > A * .6) R = { x: cx, y: cy, k: Math.sqrt(clamp(ks[ks.length >> 1] || 1, .5, 4)), s: Math.sign(L) }; }
  try { Object.defineProperty(map, '_ring', { value: R }); } catch { /* frozen map */ } return R;
}
/** Signed distances to the three kinds of ground and the order in which the flood arrives, 4 texels per cell, 4 cells of margin. */
export function bake(map) {
  const w = map.w, h = map.h, M = 4, Q = 4, W = (w + 2 * M) * Q, H = (h + 2 * M) * Q, src = map.terrain, o = new Uint8Array(W * H * 4);
  const cell = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src ? src[y * w + x] : 0), edge = (x, y) => x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1;
  const dams = (map.look || []).filter(l => l.kind === 'dam'), dam = (x, y) => cell(x, y) === 2 && dams.some(l => x >= l.x0 && x <= l.x1 && y >= l.y0 && y <= l.y1), ford = (x, y) => !!(map.ford && x >= 0 && y >= 0 && x < w && y < h && map.ford[y * w + x]);
  const kind = (x, y, k) => { const c = cell(x, y); if (k === 4) return c === 3 || ford(x, y); if (k === 1 && dam(x, y)) return true; if (k === 2 && edge(x, y)) return false; return c === k || (k === 1 && c === 2 && !edge(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => cell(x + a, y + b) === 1).length >= 1); };
  for (const [ch, k] of [[0, 1], [1, 3], [2, 4]]) { const g = new Uint8Array((w + 2 * M) * (h + 2 * M)), gw = w + 2 * M; for (let y = -M; y < h + M; y++) for (let x = -M; x < w + M; x++) g[(y + M) * gw + x + M] = kind(x, y, k) ? 1 : 0;
    const same = new Uint8Array(gw * (h + 2 * M)); for (let cy = 0; cy < h + 2 * M; cy++) for (let cx = 0; cx < gw; cx++) { const v = g[cy * gw + cx]; let ok = 1; for (let y = Math.max(0, cy - 3); ok && y <= Math.min(h + 2 * M - 1, cy + 3); y++) for (let x = Math.max(0, cx - 3); x <= Math.min(gw - 1, cx + 3); x++) if (g[y * gw + x] !== v) { ok = 0; break; } same[cy * gw + cx] = ok; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const X = (i + .5) / Q, Y = (j + .5) / Q, cx = Math.floor(X), cy = Math.floor(Y), me = g[cy * gw + cx]; let best = 4; if (!same[cy * gw + cx]) for (let y = Math.max(0, cy - 3); y <= Math.min(h + 2 * M - 1, cy + 3); y++) for (let x = Math.max(0, cx - 3); x <= Math.min(gw - 1, cx + 3); x++) if (g[y * gw + x] !== me) { const dx = x > X ? x - X : X > x + 1 ? X - x - 1 : 0, dy = y > Y ? y - Y : Y > y + 1 ? Y - y - 1 : 0, d = Math.sqrt(dx * dx + dy * dy); if (d < best) best = d; } o[(j * W + i) * 4 + ch] = clamp((me ? best : -best) / 8 + .5, 0, 1) * 255; } }
  // arrival: how far from the nearest tongue of the river
  const gw = w + 2 * M, gh = h + 2 * M, D = new Float32Array(gw * gh).fill(999); let deep = false; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cell(x, y) === 3) { D[(y + M) * gw + x + M] = 0; deep = true; } if (!deep) for (let x = 0; x < gw; x++) D[x] = 0;
  for (let p = 0; p < 2; p++) { for (let i = gw + 1; i < gw * gh; i++) D[i] = Math.min(D[i], D[i - 1] + 1, D[i - gw] + 1, D[i - gw - 1] + 1.41, D[i - gw + 1] + 1.41); for (let i = gw * gh - gw - 2; i >= 0; i--) D[i] = Math.min(D[i], D[i + 1] + 1, D[i + gw] + 1, D[i + gw + 1] + 1.41, D[i + gw - 1] + 1.41); }
  let far = 1; for (const v of D) if (v < 900) far = Math.max(far, v); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, N = Array.from({ length: 1024 }, r), n = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, q = (i, j) => N[((j & 31) << 5) + (i & 31)]; return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = clamp((i + .5) / Q - .5, 0, gw - 1.01), y = clamp((j + .5) / Q - .5, 0, gh - 1.01), a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, k = b * gw + a; const d = (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + gw] * (1 - u) + D[k + gw + 1] * u) * v; o[(j * W + i) * 4 + 3] = clamp(d / far * .84 + (n(i / Q * .55, j / Q * .55) - .5) * .20 + .06, .01, 1) * 255; }
  { const tmp = new Uint8Array(W * H); for (const [ch, rs] of [[0, [2, 1]], [1, [3, 2]], [2, [3, 2]]]) for (const R of rs) { const n = 2 * R + 1; // box blurs round the corners of the grid
      for (let j = 0; j < H; j++) { let a = 0; for (let i = -R; i <= R; i++) a += o[(j * W + clamp(i, 0, W - 1)) * 4 + ch]; for (let i = 0; i < W; i++) { tmp[j * W + i] = a / n; a += o[(j * W + Math.min(W - 1, i + R + 1)) * 4 + ch] - o[(j * W + Math.max(0, i - R)) * 4 + ch]; } }
      for (let i = 0; i < W; i++) { let a = 0; for (let j = -R; j <= R; j++) a += tmp[clamp(j, 0, H - 1) * W + i]; for (let j = 0; j < H; j++) { o[(j * W + i) * 4 + ch] = Math.round(a / n); a += tmp[Math.min(H - 1, j + R + 1) * W + i] - tmp[Math.max(0, j - R) * W + i]; } } } }
  const t = new T.DataTexture(o, W, H); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; // which way the river runs: principal axis of the wet cells around, signs made to agree along the channel; b = half width / 8, a = speed of the current / 3 cells per s
  const n4 = [1, -1, gw, -gw], fx = new Float32Array(gw * gh), fy = new Float32Array(gw * gh), hw = new Float32Array(gw * gh), sp = new Float32Array(gw * gh), wet = (x, y) => kind(x, y, 4), seen = new Uint8Array(gw * gh), at = (x, y) => (y + M) * gw + x + M;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (wet(x, y)) { let sx = 0, sy = 0, c = 0, xx = 0, yy = 0, xy = 0, e = 5; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (wet(x + i, y + j)) { if (i * i + j * j < 42) { c++; sx += i; sy += j; xx += i * i; yy += j * j; xy += i * j; } } else e = Math.min(e, Math.hypot(i, j)); xx -= sx * sx / c; yy -= sy * sy / c; xy -= sx * sy / c; const a = .5 * Math.atan2(2 * xy, xx - yy), k = at(x, y); fx[k] = Math.cos(a); fy[k] = Math.sin(a); hw[k] = e; }
  for (let i0 = 0; i0 < gw * gh; i0++) if (hw[i0] && !seen[i0]) { if (fx[i0] + fy[i0] * .3 < 0) { fx[i0] *= -1; fy[i0] *= -1; } const q = [i0]; seen[i0] = 1; for (let p = 0; p < q.length; p++) for (const d of n4) { const a = q[p], b = a + d; if (hw[b] && !seen[b]) { seen[b] = 1; if (fx[a] * fx[b] + fy[a] * fy[b] < 0) { fx[b] *= -1; fy[b] *= -1; } q.push(b); } } }
  { const H2 = hw.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (wet(x, y)) { let e = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (wet(x + i, y + j)) e = Math.max(e, H2[at(x + i, y + j)]); hw[at(x, y)] = e; } }
  if (map.flow) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const vx = map.flow.x[y * w + x], vy = map.flow.y[y * w + x], v = Math.hypot(vx, vy), k = at(x, y); if (v > .5) { fx[k] = vx / v; fy[k] = vy / v; sp[k] = v * 20 / 256; hw[k] = hw[k] || .5; } }
  for (let p = 0; p < 22; p++) { const X = fx.slice(), Y = fy.slice(), Z = hw.slice(), S = sp.slice(); for (let i = gw + 1; i < gw * gh - gw - 1; i++) { let a = 0, b = 0, c = 0, m = 0, v = 0; for (const d of [0, ...n4]) if (Z[i + d]) { a += X[i + d]; b += Y[i + d]; c += Z[i + d]; v += S[i + d]; m++; } if (m) { fx[i] = a / m; fy[i] = b / m; hw[i] = c / m; sp[i] = v / m; } } }
  // coordinates that run with the river: along (phi) and across (psi), relaxed so that their slopes follow the direction field. Threads drawn in them bend with every bend
  const phi = new Float32Array(gw * gh), psi = new Float32Array(gw * gh), list = [], tsil = []; for (let i = gw + 1; i < gw * gh - gw - 1; i++) if (hw[i]) { const l = Math.hypot(fx[i], fy[i]) || 1; fx[i] /= l; fy[i] /= l; phi[i] = i % gw; psi[i] = Math.floor(i / gw); list.push(i); tsil.unshift(i); }
  if (!map.flow || !ring(map)) for (let p = 0; p < 240; p++) for (const i of p & 1 ? tsil : list) { let a = 0, b = 0, m = 0; for (const d of n4) { const j = i + d; if (!hw[j]) continue; const ox = d === 1 ? -1 : d === -1 ? 1 : 0, oy = d === gw ? -1 : d === -gw ? 1 : 0, X = (fx[i] + fx[j]) / 2, Y = (fy[i] + fy[j]) / 2; a += phi[j] + X * ox + Y * oy; b += psi[j] - Y * ox + X * oy; m++; } if (m) { phi[i] = a / m; psi[i] = b / m; } }
  if (list.length) { const m0 = list.reduce((a, i) => a + phi[i], 0) / list.length, m1 = list.reduce((a, i) => a + psi[i], 0) / list.length; for (const i of list) { phi[i] -= m0; psi[i] -= m1; } }
  { const has = Uint8Array.from(hw, v => v > 0 ? 1 : 0); for (let p = 0; p < 3; p++) { const H2 = has.slice(); for (let i = gw + 1; i < gw * gh - gw - 1; i++) if (!H2[i]) { let a = 0, b = 0, c = 0, m = 0; for (const d of n4) if (H2[i + d]) { a += phi[i + d]; b += psi[i + d]; c += hw[i + d]; m++; } if (m) { phi[i] = a / m; psi[i] = b / m; hw[i] = c / m; has[i] = 1; } } } }
  const hf = T.DataUtils.toHalfFloat, fo = new Uint16Array(gw * gh * 4); for (let i = 0; i < gw * gh; i++) { fo[i * 4] = hf(phi[i]); fo[i * 4 + 1] = hf(psi[i]); fo[i * 4 + 2] = hf(Math.max(.4, hw[i])); fo[i * 4 + 3] = hf(sp[i]); } const flowT = new T.DataTexture(fo, gw, gh, T.RGBAFormat, T.HalfFloatType); flowT.magFilter = flowT.minFilter = T.LinearFilter; flowT.needsUpdate = true;
  return { t, flowT, cell, edge, kind, dam, wet, flow: (x, y) => { const k = at(Math.floor(clamp(x, 0, w - 1)), Math.floor(clamp(y, 0, h - 1))); return [fx[k], fy[k], sp[k]]; } };
}

export function createRiver(map, { shared, detail, place, tier = 1 }) {
  shared.uMap.value.set(map.w, map.h, 18, 4); shared.uWaterY.value = -9; shared.uTide.value = 0; shared.uSun.value.copy(DWARF_DIR); shared.uGi.value.copy(GIANT_DIR); shared.uKeyC.value.set(...LIGHT.key); shared.uGiC.value.set(...LIGHT.giant); shared.uAmb.value.set(...LIGHT.amb); shared.uFall.value.set(-13, 3.2, 1);
  const zero = new T.DataTexture(new Uint16Array(1), 1, 1, T.RedFormat, T.HalfFloatType); zero.needsUpdate = true; shared.uHeight.value = zero; const B = bake(map);
  const v3 = () => ({ value: new T.Vector3() }), rt = new T.WebGLRenderTarget(8, 8, { depthBuffer: false, stencilBuffer: false }), u = { uSky: { value: rt.texture }, uFlow: { value: B.flowT }, uRing: { value: new T.Vector4(...(ring(map) ? [ring(map).x, ring(map).y, ring(map).k, ring(map).s] : [0, 0, 1, 1])) }, uTerr: { value: B.t }, uLinkOn: { value: 0 }, uLevel: { value: 0 }, uRise: { value: 0 }, uZoom: { value: 1 }, uAim: { value: new T.Vector2() }, uRight: v3(), uUp: v3(), uFwd: v3() };
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const V = a => `vec3(${a.map(x => x.toFixed(3)).join(',')})`;
  const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...shared, ...u }, vertexShader: FIELD_VERT, fragmentShader: FIELD_FRAG, defines: { LKEY: V(LIGHT.key), LGI: V(LIGHT.giant), ...(ring(map) ? { CURRENT: 1 } : {}), ...(tier < 1 ? { LITE: 1 } : {}) } });
  const field = new T.Mesh(g, m); field.frustumCulled = false; field.renderOrder = -10; field.matrixAutoUpdate = false;
  field.onBeforeRender = (r, s, c) => { const e = c.matrixWorld.elements, t = Math.tan(c.fov * Math.PI / 360); u.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(t * c.aspect); u.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(t); u.uFwd.value.set(-e[8], -e[9], -e[10]); };
  const SIZE = [[640, 320], [960, 480], [1280, 640]], sm = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: shared, vertexShader: 'in vec3 position; out vec2 vS; void main(){ vS = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }', fragmentShader: SKY_FRAG }), skyScene = new T.Scene(), skyMesh = new T.Mesh(g, sm); skyMesh.frustumCulled = false; skyScene.add(skyMesh); let age = 1e9, tr = tier;
  // dust
  const n = [60, 140, 220][tier], q = new T.PlaneGeometry(2, 2), dg = new T.InstancedBufferGeometry(); dg.index = q.index; dg.setAttribute('position', q.attributes.position); let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; dg.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, () => [r() * 50, -9 + r() * 15, r() * 40, r()]).flat()), 4));
  const dm = new T.RawShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...shared, uSpan: { value: 44 } }, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG }); const dust = new T.Mesh(dg, dm); dust.frustumCulled = false; dust.renderOrder = 58; dust.matrixAutoUpdate = false;
  // walls: dam modules along the river, wrecks elsewhere. All stay under one cell high.
  const banks = [];
  { const P = place('pylon'), W = place('wreck'), R = place('rubble'), K = place('keep'); for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) { const c = B.cell(x, y); if (B.dam(x, y)) { const l = B.dam(x - 1, y), q = B.dam(x + 1, y); if (l !== q) P(x + (l ? .9 : .1), 0, y + .5, Math.PI / 2, 1, r()); else if ((x + y) % 5 === 0) K(x + .5, 0, y + .5, 0, 1, r()); continue; } if (c === 3) { if (B.cell(x, y + 1) !== 3 || B.cell(x, y - 1) !== 3) banks.push([x + .5, y + .5]); continue; } if (c !== 2) continue;
      const line = B.cell(x - 1, y) === 2 && B.cell(x + 1, y) === 2, near = [-1, 0, 1].some(a => [-1, 0, 1].some(b => B.cell(x + a, y + b) === 3)), crest = B.kind(x, y, 1);
      if (near) P(x + .5, 0, y + .5, 0, 1, r()); else if (crest) { if ((x + y * 2) % 3 === 0) K(x + .5, 0, y + .5, r() * 6.28, .9, r()); } else (r() < .22 ? W : R)(x + .5 + (r() - .5) * .5, -.15 + r() * .25, y + .5 + (r() - .5) * .5, r() * 6.28, .75 + r() * .45, r()); } }
  let lamps = null; for (const l of map.look || []) { // landmarks the story asks for
    if (l.kind === 'wheat') place('wheat', 4)(l.x, -.02, l.y, 0, l.r / 1.6, .3); else if (l.kind === 'dwarf') lamps = l; else if (l.kind === 'wreck') place('wreck', 4)(l.x, 0, l.y, .6, 2.6, .4);
    else if (l.kind === 'city') { const C = place('block', 260); for (let i = 0; i < 230; i++) { const a = r() * 6.2832, q = l.r * (.62 + .38 * Math.sqrt(r())), x = l.x + Math.cos(a) * q, y = l.y + Math.sin(a) * q * .8; if (x < 1 || y < 1 || x > map.w - 1 || y > map.h - 1 || B.cell(Math.floor(x), Math.floor(y)) !== 2) continue; C(x, 0, y, Math.floor(r() * 4) * 1.5708, .7 + r() * .7, r()); } } }
  let level = null, rise = 0, last = null; const flat = () => 0, lineH = () => 0;
  return {
    objects: [field, dust], at: flat, surface: flat, lineH, blocked: (x, z) => B.cell(Math.floor(x), Math.floor(z)) === 2, level: () => level, setLevel(v) { level = v; },
    reset() { level = null; last = null; rise = 0; },
    /** Redraw the backdrop: every tenth frame is enough for a star. */
    prepass(gl, cam3, force) { if (!force && ++age < 10) return; age = 0; const [w, h] = SIZE[tr]; if (rt.width !== w) rt.setSize(w, h); gl.setRenderTarget(rt); gl.render(skyScene, cam3); gl.setRenderTarget(null); },
    setTier(t) { tr = t; age = 1e9; if ((t < 1) === !!m.defines.LITE) return; if (t < 1) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; },
    update({ view, dt, cam, cast, linkOn }) {
      const td = view.tide || { phase: 'ebb', ticksLeft: 900 }, flood = td.phase === 'flood' || td.phase === 0, target = flood ? 1 : 0, since = 45 - (td.ticksLeft ?? 900) / 20;
      if (level === null) level = flood ? clamp(since / 6, 0, 1) : clamp(1 - since / 8, 0, 1); const b = level; level = clamp(level + Math.sign(target - level) * dt / (flood ? 6 : 8), 0, 1); if (Math.abs(level - target) < .001) level = target; if (dt > 0) rise = (level - b) / dt * 5;
      const lv = ease(level), warn = !flood && 45 - since < 5 ? (since - 40) / 5 : 0; shared.uTide.value = Math.max(lv, warn * .22); u.uLevel.value = lv; u.uRise.value = rise; u.uLinkOn.value = linkOn; u.uAim.value.set(cam.x / map.w - .5, cam.z / map.h - .5);
      const f = .55 + .75 * lv; shared.uUnder.value.set(LIGHT.under[0] * f, LIGHT.under[1] * f, LIGHT.under[2] * f);
      if (last !== null && last !== flood && cast.floodTurn) cast.floodTurn(flood, banks, cam); last = flood;
      if (lamps) { const q = cast.fx, z = lamps, k = 1 + .06 * Math.sin(shared.uTime.value * 5); q.glow(z.x, .3, z.y, z.r * 1.5 * k, 0xa8c8ff, 1); q.glow(z.x, .3, z.y, z.r * .75, 0xffffff, 1); q.glow(z.x, .3, z.y, z.r * .4, 0xffffff, 1); }
      if (dt > 0 && map.flow) for (let k = 0; k < 3; k++) { const x = cam.x + (cast.fx.rand() - .5) * 38, y = cam.z + (cast.fx.rand() - .5) * 24, f = B.flow(x, y); if (x > 1 && y > 1 && x < map.w - 1 && y < map.h - 1 && f[2] > .2 && B.cell(Math.floor(x), Math.floor(y)) !== 2) cast.fx.part(2, x, .06, y, f[0] * f[2], 0, f[1] * f[2], 1.8, .055, .03, B.cell(Math.floor(x), Math.floor(y)) === 1 ? 0xbcd4ff : f[2] > 1.7 ? 0xffe0a0 : f[2] > .9 ? 0xff9a48 : 0xc05a38, .8, 0, 0, .55); }
      if (dt > 0 && banks.length && cast.plume && cast.often('plume', lerp(.55, .16, lv))) { for (let k = 0; k < 8; k++) { const p = banks[Math.floor(cast.fx.rand() * banks.length)]; if (Math.abs(p[0] - cam.x) < 20 && Math.abs(p[1] - cam.z) < 12) { cast.plume(p[0], p[1], .5 + .8 * lv); break; } } }
    },
    dispose() { g.dispose(); m.dispose(); dg.dispose(); dm.dispose(); zero.dispose(); B.t.dispose(); B.flowT.dispose(); rt.dispose(); sm.dispose(); },
  };
}
