// Ground, cracks, water and scenery. All baked once per map on the CPU into three small textures:
//  height (half float, 4 texels per cell), light (normal xz, occlusion, cast shadow), surface (crack distance, tide arrival, snow, wear).
import * as T from '../../vendor/three.module.js';
import { COMMON, FCOMMON } from './glsl.js';

export const MARGIN = 18, HR = 4, LR = 6, SR = 8;
export const LOW = 0, HIGH = 1, CLIFF = 2, DEEP = 3;
export const SUN = new T.Vector3(-0.66, 0.60, 0.20).normalize();
const H_HIGH = 1.25, H_DEEP = -1.7, WATER_LOW = -0.62, WATER_HIGH = 0.17;

export function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function noise2(seed) {
  const r = rng(seed), p = new Float32Array(65536); for (let i = 0; i < 65536; i++) p[i] = r();
  const f = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (yi & 255) << 8, b = ((yi + 1) & 255) << 8, c = xi & 255, d = (xi + 1) & 255; return (p[a + c] * (1 - u) + p[a + d] * u) * (1 - v) + (p[b + c] * (1 - u) + p[b + d] * u) * v; };
  f.fbm = (x, y, o = 4) => { let s = 0, k = .5, n = 0; for (let i = 0; i < o; i++) { s += f(x, y) * k; n += k; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; k *= .5; } return s / n; };
  return f;
}
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

export function bakeTerrain(map, seed = 7) {
  const w = map.w, h = map.h, M = MARGIN, src = map.terrain, ns = noise2(seed), n3 = noise2(seed + 99);
  const cell = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return -1; return src ? (src[y * w + x] ?? 0) : 0; };
  const TW = w + 2 * M, TH = h + 2 * M;
  // broken-block field: one height per crooked cell, so walls read as split ice and not as cloth
  const blk = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let a = 9, v = 0, b = 9, v2 = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = xi + i, Y = yi + j, px = X + ns(X * 7.31 + 3, Y * 3.17 + 8), py = Y + ns(X * 2.91 + 50, Y * 8.13), d = Math.hypot(px - x, py - y), q = ns(X * 5.77 + 21, Y * 6.43 + 33); if (d < a) { b = a; v2 = v; a = d; v = q; } else if (d < b) { b = d; v2 = q; } } const k = Math.min(1, (b - a) * 5); return v * (.5 + .5 * k) + v2 * (.5 - .5 * k); };
  // --- height
  const hw = TW * HR, hh = TH * HR, H = new Float32Array(hw * hh), K = new Float32Array(hw * hh); // K = cliffness
  for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) {
    const X = (i + .5) / HR - M, Y = (j + .5) / HR - M;
    const wx = X + (ns(X * .9 + 40, Y * .9) - .5) * .75, wy = Y + (ns(X * .9, Y * .9 + 40) - .5) * .75;
    const cx = Math.floor(wx), cy = Math.floor(wy); let sh = 0, sd = 0, sc = 0, so = 0, sl = 0;
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
      const dx = x + .5 - wx, dy = y + .5 - wy, d2 = dx * dx + dy * dy, c = cell(x, y), a = Math.exp(-d2 * 1.5), b = Math.exp(-d2 * 3.4);
      if (c === HIGH) sh += a; else if (c === LOW) sl += a; else if (c === DEEP) { sl += a; } else if (c === CLIFF) { sh += a * .5; sl += a * .5; } else { sl += a; }
      if (c === DEEP) sd += b; if (c === CLIFF) sc += b; if (c < 0) so += b; else so += 0; H[j * hw + i] += b;
    }
    const tot = H[j * hw + i]; const hi = ss(.30, .72, sh / (sh + sl)), de = ss(.36, .62, sd / tot), cl = ss(.34, .60, sc / tot), out = ss(.3, .75, so / tot);
    const ridge = 1 - Math.abs(n3.fbm(X * .42, Y * .42, 4) * 2 - 1), rough = ns.fbm(X * .5, Y * .5, 4) - .5;
    let y = hi * H_HIGH + rough * (.30 + hi * .22); y += (H_DEEP - y + rough * .4) * de;
    const top = 1.15 + blk(X * .62, Y * .62) * 1.75 + ridge * .5 + rough * .5; y += (Math.max(y, top) - y) * cl;
    if (out > 0) { const d = Math.max(-X, X - w, -Y, Y - h, 0); const rim = .8 + blk(X * .5 + 9, Y * .5) * 1.9 + ridge * 1.2 + Math.min(d, 9) * .24 + rough; y += (rim - y) * out; }
    H[j * hw + i] = y; K[j * hw + i] = Math.max(cl, out);
  }
  const at = (X, Y) => { let x = clamp((X + M) * HR - .5, 0, hw - 1.001), y = clamp((Y + M) * HR - .5, 0, hh - 1.001); const i = x | 0, j = y | 0; x -= i; y -= j; const o = j * hw + i; return (H[o] * (1 - x) + H[o + 1] * x) * (1 - y) + (H[o + hw] * (1 - x) + H[o + hw + 1] * x) * y; };

  // --- cracks: branching walks over the low ground, stored as a distance
  const sw = TW * SR, sh = TH * SR, crack = new Float32Array(sw * sh).fill(9); const r = rng(seed + 5); const seams = [];
  const seg = (x0, y0, x1, y1, w0) => { const pad = 1.1, i0 = Math.max(0, Math.floor((Math.min(x0, x1) - pad + M) * SR)), i1 = Math.min(sw - 1, Math.ceil((Math.max(x0, x1) + pad + M) * SR)), j0 = Math.max(0, Math.floor((Math.min(y0, y1) - pad + M) * SR)), j1 = Math.min(sh - 1, Math.ceil((Math.max(y0, y1) + pad + M) * SR)); const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = (i + .5) / SR - M, py = (j + .5) / SR - M, t = clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1), d = Math.hypot(px - x0 - dx * t, py - y0 - dy * t) / w0; if (d < crack[j * sw + i]) crack[j * sw + i] = d; } };
  const walk = (x, y, a, n, wd, depth) => { for (let i = 0; i < n; i++) { const L = .5 + r() * .7; a += (r() - .5) * 1.15; const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L, c = cell(Math.floor(X), Math.floor(Y)); if (c !== LOW && c !== DEEP) { a += 1.3; if (depth > 0 && i > 2) break; continue; } const ww = wd * (1 - .75 * i / n); seg(x, y, X, Y, ww); if (wd > .8 && i % 3 === 1) seams.push([X, Y]); x = X; y = Y; if (depth < 2 && r() < .16) walk(x, y, a + (r() < .5 ? -1 : 1) * (.7 + r() * .6), Math.floor(n * .45), wd * .55, depth + 1); } };
  const cells = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (cell(x, y) === LOW) cells.push([x, y]);
  if (cells.length) for (let i = 0; i < Math.min(34, cells.length / 40); i++) { const c = cells[Math.floor(r() * cells.length)]; walk(c[0] + .5, c[1] + .5, r() * 6.28, 9 + Math.floor(r() * 10), 1, 0); }

  // --- tide arrival: 0 at deep lanes and cracks, 1 at the farthest low ground (chamfer distance, 2 per cell)
  const DR = 2, dw = TW * DR, dh = TH * DR, dist = new Float32Array(dw * dh).fill(1e3);
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { const X = (i + .5) / DR - M, Y = (j + .5) / DR - M; if (at(X, Y) < -.5) dist[j * dw + i] = 0; else { const k = Math.floor((Y + M) * SR) * sw + Math.floor((X + M) * SR); if (crack[k] < .25) dist[j * dw + i] = 1.6; } }
  const rel = (o, p, d) => { const v = dist[p] + d; if (v < dist[o]) dist[o] = v; };
  for (let j = 1; j < dh; j++) for (let i = 1; i < dw - 1; i++) { const o = j * dw + i; rel(o, o - 1, .5); rel(o, o - dw, .5); rel(o, o - dw - 1, .707); rel(o, o - dw + 1, .707); }
  for (let j = dh - 2; j >= 0; j--) for (let i = dw - 2; i > 0; i--) { const o = j * dw + i; rel(o, o + 1, .5); rel(o, o + dw, .5); rel(o, o + dw + 1, .707); rel(o, o + dw - 1, .707); }
  let far = 1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cell(x, y) === LOW) { const d = dist[Math.floor((y + .5 + M) * DR) * dw + Math.floor((x + .5 + M) * DR)]; if (d < 900 && d > far) far = d; }
  const dAt = (X, Y) => { let x = clamp((X + M) * DR - .5, 0, dw - 1.001), y = clamp((Y + M) * DR - .5, 0, dh - 1.001); const i = x | 0, j = y | 0; x -= i; y -= j; const o = j * dw + i; return (dist[o] * (1 - x) + dist[o + 1] * x) * (1 - y) + (dist[o + dw] * (1 - x) + dist[o + dw + 1] * x) * y; };

  const surf = new Uint8Array(sw * sh * 4);
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const o = j * sw + i, X = (i + .5) / SR - M, Y = (j + .5) / SR - M; const n = ns.fbm(X * .7 + 9, Y * .7, 3);
    surf[o * 4] = clamp(crack[o] * 220, 0, 255); surf[o * 4 + 1] = clamp((dAt(X, Y) / far * .88 + (n - .5) * .09 + .05) * 255, 0, 255);
    const y = at(X, Y); surf[o * 4 + 2] = clamp((ss(.45, 1.15, y) * .75 + (n - .42) * .9) * 255, 0, 255); surf[o * 4 + 3] = 255 * n3.fbm(X * 2.4, Y * 2.4, 4); }

  // --- light: normals, occlusion, one cast shadow from the key light
  const lw = TW * LR, lh = TH * LR, light = new Uint8Array(lw * lh * 4), e = .22, sx = SUN.x / SUN.y, sz = SUN.z / SUN.y;
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) { const X = (i + .5) / LR - M, Y = (j + .5) / LR - M, y = at(X, Y);
    let nx = at(X - e, Y) - at(X + e, Y), nz = at(X, Y - e) - at(X, Y + e), ny = 2 * e; const l = Math.hypot(nx, ny, nz); nx /= l; nz /= l;
    let sh = 1; for (let k = 1; k <= 13; k++) { const d = k * .27, over = at(X + sx * d, Y + sz * d) - (y + d + .03); if (over > 0) sh = Math.min(sh, 1 - clamp(over * 5.5 / (1 + d * .8), 0, 1)); }
    let ao = 0; for (let k = 0; k < 8; k++) { const a = k * .785, R = k & 1 ? 1.5 : .7; ao += clamp((at(X + Math.cos(a) * R, Y + Math.sin(a) * R) - y) / R, 0, 1.2); }
    const o = (j * lw + i) * 4; light[o] = (nx * .5 + .5) * 255; light[o + 1] = (nz * .5 + .5) * 255; light[o + 2] = 255 * clamp(1 - ao / 8 * 1.15, .12, 1); light[o + 3] = 255 * sh; }
  return { w, h, hw, hh, H, K, at, cell, light, lw, lh, surf, sw, sh, seams, far, water: { low: WATER_LOW, high: WATER_HIGH }, arrive: (X, Y) => clamp(dAt(X, Y) / far * .85 + .06, 0, 1) };
}

function tex(data, w, h, type, fmt, opts = {}) { const t = new T.DataTexture(data, w, h, fmt, type); t.magFilter = T.LinearFilter; t.minFilter = opts.mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !!opts.mip; t.wrapS = t.wrapT = opts.wrap ? T.RepeatWrapping : T.ClampToEdgeWrapping; if (opts.aniso) t.anisotropy = opts.aniso; t.needsUpdate = true; return t; }
export function detailTexture(size = 256) { // tiling: rg = normal, b = grain, a = hairline fractures
  const r = rng(31), P = 64, g = [], g2 = []; for (let i = 0; i < P * P; i++) { g.push(r()); g2.push([r(), r()]); }
  const v = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, w = y - yi; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const q = (a, b) => g[((b % p + p) % p) * P + ((a % p + p) % p)]; return (q(xi, yi) * (1 - u) + q(xi + 1, yi) * u) * (1 - w) + (q(xi, yi + 1) * (1 - u) + q(xi + 1, yi + 1) * u) * w; };
  const cellD = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = g2[(((yi + j) % p + p) % p) * P + (((xi + i) % p + p) % p)], d = Math.hypot(xi + i + c[0] - x, yi + j + c[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  const H = new Float32Array(size * size), F = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size, w = y / size; const wx = v(u * 8, w * 8, 8) * .5, wy = v(u * 8 + 3, w * 8 + 5, 8) * .5; const c = cellD(u * 6 + wx, w * 6 + wy, 6), c2 = cellD(u * 16 + wx, w * 16 + wy, 16); F[y * size + x] = Math.max(1 - c * 22, (1 - c2 * 16) * .45, 0); H[y * size + x] = v(u * 8, w * 8, 8) * .5 + v(u * 16, w * 16, 16) * .28 + v(u * 32, w * 32, 32) * .16 + v(u * 64, w * 64, 64) * .09 - F[y * size + x] * .10; }
  const o = new Uint8Array(size * size * 4), h = (x, y) => H[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; o[i] = clamp(128 + (h(x - 1, y) - h(x + 1, y)) * 1100, 0, 255); o[i + 1] = clamp(128 + (h(x, y - 1) - h(x, y + 1)) * 1100, 0, 255); o[i + 2] = clamp(H[y * size + x] * 255, 0, 255); o[i + 3] = 255 * clamp(F[y * size + x], 0, 1); }
  return tex(o, size, size, T.UnsignedByteType, T.RGBAFormat, { mip: true, wrap: true, aniso: 4 });
}

const TERRAIN_VERT = COMMON + /* glsl */`
in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP;
void main(){ vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`;

const TERRAIN_FRAG = FCOMMON + /* glsl */`
uniform sampler2D uLight, uSurf, uDetail; uniform vec3 uCam; uniform float uWet; uniform float uLinkOn; uniform vec3 uLinkCol; uniform float uCrack;
in vec3 vP; out vec4 o;
void main(){
  vec2 uv = bakeUV(vP.xz);
  vec4 L = texture(uLight, uv), S = texture(uSurf, uv);
  vec4 d1 = texture(uDetail, vP.xz*0.16), d2 = texture(uDetail, vP.xz*0.51 + 0.37);
  vec2 nb = L.rg*2.0 - 1.0; float ny = sqrt(max(0.02, 1.0 - dot(nb,nb))); float slope = 1.0 - ny;
  vec2 side = vec2(vP.x + vP.z, vP.y*1.6);
  vec4 ds = texture(uDetail, side*0.30);
  float st = smoothstep(0.16, 0.42, slope);
  vec2 dn = mix((d1.rg-0.5)*0.55 + (d2.rg-0.5)*0.42, (ds.rg-0.5)*1.2, st);
  vec3 n = normalize(vec3(nb.x + dn.x, ny, nb.y + dn.y));
  vec3 fn = normalize(cross(dFdy(vP), dFdx(vP))); if(fn.y < 0.0) fn = -fn;
  float fs = smoothstep(0.10, 0.34, 1.0 - fn.y); st = max(st*0.6, fs);
  n = normalize(mix(n, fn + vec3(dn.x, 0.0, dn.y)*0.16, fs*0.92));              // walls are cut facets, like the troops
  vec3 v = normalize(uCam - vP);
  float high = smoothstep(0.5, 1.05, vP.y), deep = smoothstep(-0.35, -1.0, vP.y);
  float snow = clamp(S.b*1.25 + (d1.b-0.5)*0.9 - slope*1.6, 0.0, 1.0);
  vec3 low = mix(vec3(0.020,0.036,0.066), vec3(0.058,0.088,0.138), d1.b*0.75 + S.a*0.35);
  vec3 hi  = mix(vec3(0.080,0.112,0.170), vec3(0.150,0.190,0.262), S.a);
  float big = texture(uDetail, vP.xz*0.021 + 0.13).b, mid = texture(uDetail, vP.xz*0.055 + 0.61).b; float sheet = smoothstep(0.40, 0.66, big*0.65 + mid*0.45);   // swept black ice against frost
  low *= mix(vec3(0.50,0.55,0.62), vec3(1.25,1.18,1.10), sheet);
  vec3 alb = mix(low, hi, high*0.85);
  alb = mix(alb, vec3(0.40,0.47,0.58), smoothstep(0.45,1.0,snow)*(0.13*sheet + 0.34*high + 0.40*smoothstep(1.6,2.3,vP.y)));
  // walls: blue ice in layers
  float band = 0.5 + 0.5*sin(vP.y*9.0 + ds.b*7.0 + vP.x*0.25);
  vec3 wall = mix(vec3(0.030,0.085,0.150), vec3(0.105,0.235,0.350), band*0.35 + ds.b*0.55);
  wall = mix(wall, vec3(0.06,0.075,0.10), smoothstep(0.55,0.8,S.a)*0.7);
  alb = mix(alb, wall, st);
  alb = mix(alb, vec3(0.018,0.045,0.075), deep*0.85);
  alb *= 1.0 - 0.34*d1.a*(1.0-st) - 0.12*d2.a;
  // the tide leaves the low ground dark and shining
  float inMap = step(-0.4,vP.x)*step(-0.4,vP.z)*step(vP.x,uMap.x+0.4)*step(vP.z,uMap.y+0.4);
  float lowMask = (1.0 - smoothstep(0.22, 0.48, vP.y))*inMap;
  float wet = lowMask*smoothstep(S.g - 0.10, S.g + 0.02, uWet);
  alb *= 1.0 - 0.42*wet;
  float sh = L.a, ao = L.b;
  float key = max(0.0, dot(n, uSun))*sh;
  vec3 c = alb*(vec3(1.0,1.05,1.17)*2.9*key + vec3(0.13,0.20,0.35)*(0.35 + 0.65*n.y)*ao);
  c += alb*dynLight(vP, n)*1.25;
  // light carried inside the ice, shown on lit cliff edges
  c += st*vec3(0.006,0.050,0.085)*ao*(0.5 + 0.8*max(0.0,dot(nb,uSun.xz)))*(1.0-deep);
  vec3 h = normalize(uSun + v);
  float gl = mix(0.10, 0.55, wet) + (0.10 + 0.34*(1.0 - sheet))*(1.0-snow)*(1.0-high);
  c += pow(max(0.0, dot(n,h)), mix(26.0,70.0,wet))*gl*sh*vec3(0.85,0.95,1.1)*1.3;
  float spk = hash21(floor(vP.xz*22.0)); c += step(0.9965, spk)*snow*sh*(0.5+0.5*sin(uTime*2.0 + spk*900.0))*0.5;
  // cracks breathe: they gape as the flood comes, close at ebb
  float cd = S.r*255.0/220.0, open = (0.15 + 0.17*uCrack)*(0.8 + 0.4*d2.b), cm = (1.0 - smoothstep(open*0.5, open, cd))*lowMask;
  float lip = (1.0 - smoothstep(open, open + 0.13, cd))*(1.0-cm)*lowMask;
  c = mix(c, vec3(0.002,0.008,0.014) + vec3(0.03,0.36,0.44)*(0.22 + 1.1*uCrack)*(1.0 - smoothstep(0.0, open*0.8, cd))*(0.65 + 0.35*sin(uTime*1.7 + vP.x*0.8 + vP.z*0.6)), cm);
  c += lip*vec3(0.10,0.17,0.23)*(0.2 + key)*(1.0 - 0.8*uCrack);
  c += vec3(0.01,0.12,0.15)*(0.10 + uCrack)*(1.0 - smoothstep(0.0, 1.0, cd))*lowMask*0.7;
  // sight and link
  vec4 fg = texture(uFog, vP.xz/uMap.xy); float vis = mix(1.0, fg.r, inMap);
  float g = dot(c, vec3(0.3,0.5,0.2)); c = mix(vec3(g)*vec3(0.62,0.78,1.12), c, 0.25 + 0.75*vis)*(0.20 + 0.80*vis);
  if(uLinkOn > 0.0){ float f = (fg.g - 0.5)*32.0; // cells inside (+) or outside (-) the net
    float aa = 0.05 + fwidth(f); float edge = 1.0 - smoothstep(0.05, 0.05+aa, abs(f) - 0.05); float dash = step(0.32, fract((vP.x + vP.z)*0.42 - uTime*0.25));
    float inner = smoothstep(0.0,0.2,f)*(1.0 - smoothstep(0.0,2.4,f));
    float hatch = smoothstep(0.44,0.5,abs(fract((vP.x - vP.z)*0.36) - 0.5))*(1.0 - smoothstep(-0.2,0.1,f));
    c += inMap*uLinkOn*uLinkCol*(edge*(0.35+0.65*dash)*1.0 + inner*0.10); c *= 1.0 - inMap*uLinkOn*(1.0 - smoothstep(-0.3,0.2,f))*(0.30 + 0.16*hatch); }
  float od = max(max(-vP.x, vP.x-uMap.x), max(-vP.z, vP.z-uMap.y)); c *= 1.0 - 0.94*smoothstep(1.0, 10.0, od);
  o = vec4(grade(c), 1.0);
}`;

const WATER_FRAG = FCOMMON + /* glsl */`
uniform sampler2D uSurf, uDetail; uniform vec3 uCam; uniform float uLevel, uRise;
in vec3 vP; out vec4 o;
void main(){
  vec2 uv = bakeUV(vP.xz); float gh = texture(uHeight, uv).r; vec4 S = texture(uSurf, uv);
  float inMap = step(-0.6,vP.x)*step(-0.6,vP.z)*step(vP.x,uMap.x+0.6)*step(vP.z,uMap.y+0.6);
  if(inMap < 0.5) discard;
  float lane = 1.0 - smoothstep(-0.55, -0.35, gh);
  float front = uLevel*1.16 - S.g;                       // how long ago the tide reached this spot
  float flood = smoothstep(0.0, 0.05, front)*(1.0 - smoothstep(0.30, 0.44, gh));
  float tx = 0.3; vec2 gd = vec2(texture(uSurf, bakeUV(vP.xz + vec2(tx,0.0))).g - texture(uSurf, bakeUV(vP.xz - vec2(tx,0.0))).g, texture(uSurf, bakeUV(vP.xz + vec2(0.0,tx))).g - texture(uSurf, bakeUV(vP.xz - vec2(0.0,tx))).g)/(2.0*tx);
  float fd = front/max(length(gd), 0.022);              // the same, in cells behind the running edge
  float cover = max(lane, flood); if(cover < 0.01) discard;
  float depth = max(0.02, vP.y - gh);
  vec2 q = vP.xz; float t = uTime;
  vec2 w1 = texture(uDetail, q*0.075 + vec2(t*0.010, t*0.006)).rg - 0.5, w2 = texture(uDetail, q*0.19 - vec2(t*0.013, -t*0.017)).rg - 0.5;
  vec3 n = normalize(vec3((w1.x + w2.x)*0.55, 1.0, (w1.y + w2.y)*0.55));
  vec3 v = normalize(uCam - vP), h = normalize(uSun + v);
  float spec = pow(max(0.0, dot(n,h)), 160.0);
  float fres = 0.04 + 0.5*pow(1.0 - max(0.0,dot(n,v)), 4.0);
  float dk = smoothstep(0.1, 1.5, depth);
  vec3 c = mix(vec3(0.018,0.105,0.150), vec3(0.004,0.030,0.064), dk);
  c += fres*vec3(0.20,0.32,0.55); c += spec*vec3(1.5,1.65,1.9)*0.55;
  float big2 = texture(uDetail, q*0.018 + 0.3).b, fg0 = texture(uFog, vP.xz/uMap.xy).r; c *= 0.62 + 0.85*smoothstep(0.30,0.70,big2);
  float ca = abs(texture(uDetail, q*0.13 + w2*0.35 + t*0.004).b - texture(uDetail, q*0.13 - w1*0.35 - t*0.005 + 0.4).b);
  c += (1.0 - smoothstep(0.0, 0.045, ca))*vec3(0.03,0.10,0.12)*(1.0 - dk);
  float flow = texture(uDetail, vec2(q.x*0.05 + q.y*0.02 - t*0.02*(uRise*2.0+0.4), q.y*0.34)).b; c += lane*smoothstep(0.60,0.72,flow)*vec3(0.02,0.07,0.09);
  c += vec3(0.02,0.12,0.14)*dynLight(vP, n);
  // shore and advancing front
  float wob = (w1.x + w2.y)*0.5;
  float shore = 1.0 - smoothstep(0.0, 0.10, abs(depth - 0.05 + wob*0.10)); shore *= 1.0 - lane*0.6;
  float churn = texture(uDetail, q*0.42 - t*0.05).b; float bore = ((1.0 - smoothstep(0.10, 0.30, abs(fd - 0.42 + wob*0.5))) + (1.0 - smoothstep(0.0, 2.6, fd))*smoothstep(0.50,0.72,churn)*0.55)*(1.0 - lane)*smoothstep(0.02,0.25,abs(uRise));
  float gl1 = texture(uDetail, q*0.31 + vec2(t*0.021, -t*0.013)).b, gl2 = texture(uDetail, q*0.27 - vec2(t*0.017, t*0.019) + 0.5).b; float glint = smoothstep(0.38, 0.56, gl1*gl2 + (big2 - 0.5)*0.12);
  c += glint*vec3(0.12,0.17,0.21)*(0.35 + 0.65*step(0.4, fg0));
  c += (shore*0.13 + bore*0.95)*vec3(0.62,0.90,1.0);
  vec4 fg = texture(uFog, vP.xz/uMap.xy); c *= 0.42 + 0.58*fg.r;
  float a = cover*mix(0.50, 0.93, max(dk, lane*0.85)); a = max(a, bore*0.8*cover);
  o = vec4(grade(c), a);
}`;

/** Creates meshes and textures for one map. `shared` = uniforms shared by every material. */
export function createTerrain(bake, shared, detail) {
  const { w, h, hw, hh, H } = bake, M = MARGIN; const half = new Uint16Array(hw * hh); for (let i = 0; i < half.length; i++) half[i] = T.DataUtils.toHalfFloat(H[i]);
  const height = tex(half, hw, hh, T.HalfFloatType, T.RedFormat), light = tex(bake.light, bake.lw, bake.lh, T.UnsignedByteType, T.RGBAFormat), surf = tex(bake.surf, bake.sw, bake.sh, T.UnsignedByteType, T.RGBAFormat, { aniso: 4 });
  // mesh: 2.5 steps per cell; diagonals flipped to follow ridges
  const Q = 2.5, nx = Math.round((w + 2 * M) * Q), nz = Math.round((h + 2 * M) * Q), pos = new Float32Array((nx + 1) * (nz + 1) * 3), idx = new Uint32Array(nx * nz * 6);
  for (let j = 0, o = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const X = i / Q - M, Y = j / Q - M; pos[o++] = X; pos[o++] = bake.at(X, Y); pos[o++] = Y; }
  for (let j = 0, o = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1, y = k => pos[k * 3 + 1]; if (Math.abs(y(a) - y(d)) < Math.abs(y(b) - y(c))) { idx[o++] = a; idx[o++] = c; idx[o++] = d; idx[o++] = a; idx[o++] = d; idx[o++] = b; } else { idx[o++] = a; idx[o++] = c; idx[o++] = b; idx[o++] = b; idx[o++] = c; idx[o++] = d; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(new T.BufferAttribute(idx, 1));
  const u = { uLight: { value: light }, uSurf: { value: surf }, uDetail: { value: detail }, uWet: { value: 0 }, uCrack: { value: 0 }, uLinkOn: { value: 0 }, uLinkCol: { value: new T.Vector3(.35, .75, 1) }, uLevel: { value: 0 }, uRise: { value: 0 } };
  shared.uHeight.value = height;
  const mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG, uniforms: { ...shared, ...u } });
  const ground = new T.Mesh(g, mat); ground.frustumCulled = false; ground.renderOrder = 10; ground.matrixAutoUpdate = false;
  const wg = new T.PlaneGeometry(w, h, 1, 1); wg.rotateX(-Math.PI / 2); wg.translate(w / 2, 0, h / 2);
  const wm = new T.RawShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { ...shared, ...u }, fragmentShader: WATER_FRAG,
    vertexShader: COMMON + 'in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; void main(){ vP = position + vec3(0.0,uWaterY,0.0); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.0); }' });
  const water = new T.Mesh(wg, wm); water.frustumCulled = false; water.renderOrder = 20; water.matrixAutoUpdate = false;
  return { ground, water, u, dispose() { g.dispose(); wg.dispose(); mat.dispose(); wm.dispose(); height.dispose(); light.dispose(); surf.dispose(); } };
}
