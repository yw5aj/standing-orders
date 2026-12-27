// Shared by the battle's world and the title: the gas noise, the colour of fire, the two stars.
import * as T from '../../vendor/three.module.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

/** Smooth tiling gas noise, no hairlines anywhere: r broad, g granulation cells, b fine, a a second broad field. Mean 0.5 each. */
export function gasTexture(N = 256) {
  let s = 4711; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, L = Array.from({ length: 4096 }, r), sm = u => u * u * u * (u * (u * 6 - 15) + 10);
  const v = (x, y, p, o) => { const a = Math.floor(x), b = Math.floor(y), u = sm(x - a), w = sm(y - b), q = (i, j) => L[(((j % p + p) % p) * 61 + ((i % p + p) % p) * 7 + o * 577) & 4095]; return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - w) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * w; };
  const fbm = (x, y, p, n, o) => { let t = 0, k = 1, m = 0; for (let i = 0; i < n; i++) { t += v(x * p, y * p, p, o + i) * k; m += k; k *= .55; p *= 2; } return t / m; };
  const P = 12, pts = Array.from({ length: P * P }, () => [r(), r()]);
  const cells = (x, y) => { x *= P; y *= P; const a = Math.floor(x), b = Math.floor(y); let t = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = pts[((b + j + P) % P) * P + (a + i + P) % P], d = (a + i + q[0] - x) ** 2 + (b + j + q[1] - y) ** 2; t += Math.exp(-d * 3.6) * (.6 + q[0] * .8); } return t; };   // soft bright bubbles, no borders between them
  const ch = [[], [], [], []]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, w = y / N; ch[0].push(fbm(u, w, 4, 4, 0)); ch[1].push(cells(u + (v(u * 6, w * 6, 6, 9) - .5) * .05, w + (v(u * 6, w * 6, 6, 11) - .5) * .05)); ch[2].push(fbm(u, w, 14, 3, 20)); ch[3].push(fbm(u, w, 3, 3, 40)); }
  const o = new Uint8Array(N * N * 4); ch.forEach((c, k) => { const m = c.reduce((a, b) => a + b) / c.length, sd = Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / c.length); c.forEach((q, i) => { o[i * 4 + k] = clamp(.5 + (q - m) / sd * .18, 0, 1) * 255; }); });
  const t = new T.DataTexture(o, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export const FIRE = /* glsl */`
vec3 ember(float h){ // thin gas to white core: always a smooth ramp, never black inside
  vec3 c = mix(vec3(0.060,0.006,0.006), vec3(0.42,0.040,0.012), smoothstep(0.0,0.34,h));
  c = mix(c, vec3(1.30,0.27,0.036), smoothstep(0.28,0.62,h)); c = mix(c, vec3(2.3,1.00,0.25), smoothstep(0.58,0.86,h)); return mix(c, vec3(3.0,2.35,1.4), smoothstep(0.84,1.08,h)); }
float stream(vec2 p, float t, float mid){ // p.x along, p.y across, in cells; mid 1 in the middle, 0 at the edge. Long smooth threads, three speeds
  float w = texture(uGas, vec2(p.x*0.0040 - t*0.006, p.y*0.030)).r - 0.5;
  float a = texture(uGas, vec2(p.x*0.0070 - t*0.018, p.y*0.090 + w*0.30)).r, b = texture(uGas, vec2(p.x*0.0110 - t*0.052, p.y*0.150 - w*0.36 + 0.31)).a, f = texture(uGas, vec2(p.x*0.0170 - t*0.075, p.y*0.260 + w*0.55)).b;
  return 0.5 + (mix(a, b, mid*0.8) - 0.5)*1.15 + (f - 0.5)*0.30; }
`;
/** Sky: q = screen coordinates from the star's centre (height = 1). play 1 = backdrop to a battle (dark, soft), 0 = the title. */
export const SKY = /* glsl */`
float starLayer(vec2 p, float dens, float sz){ vec2 i = floor(p); float h = hash21(i); if(h < dens) return 0.0; vec2 f = fract(p) - 0.5, j = vec2(hash21(i + 7.1), hash21(i + 3.7)) - 0.5; return smoothstep(sz, 0.0, length(f - j*0.6))*(0.25 + 0.75*fract(h*91.0)); }
vec3 giant(vec2 q, float R, float t, float play, vec3 c){ // granules, slow convection under them, limb darkening, prominences
  vec2 e = q/R; float r = length(e);
  if(r < 1.0){ float z = sqrt(1.0 - r*r); vec2 s = e*asin(r)/max(r, 0.001);
    vec2 w = texture(uGas, s*0.45 + t*0.0010).ra - 0.5; float conv = texture(uGas, s*0.30 + w*0.16 - t*0.0007).a, g1 = texture(uGas, s*1.05 + w*0.10 + vec2(t*0.0016, -t*0.0010)).g, g2 = texture(uGas, s*2.90 - w*0.16 - vec2(t*0.0026, -t*0.0018)).g, fil = texture(uGas, s*vec2(0.55,1.7) + w*0.40 + 0.3).r;
    float gran = 0.5 + (g1 - 0.5)*0.45 + (g2 - 0.5)*0.50, h = clamp(gran*0.42 + conv*0.80 - 0.16, 0.0, 1.0);
    vec3 m = mix(vec3(0.20,0.016,0.006), vec3(0.50,0.070,0.014), smoothstep(0.12,0.62,h)); m = mix(m, vec3(1.05,0.270,0.048), smoothstep(0.50,0.95,h)*0.8); m *= 1.0 - 0.30*smoothstep(0.62,0.80,fil);
    m = mix(m, vec3(0.058,0.0052,0.0032)*(0.35 + 1.3*smoothstep(0.25,0.75,conv*0.93 + gran*0.07)), play*0.93);
    float mu = pow(z, 0.62); m *= vec3(0.30 + 0.70*mu, 0.16 + 0.84*mu, 0.10 + 0.90*mu); return m + mix(vec3(1.4,0.33,0.07), vec3(0.62,0.100,0.018), play)*exp(-z*mix(16.0,11.0,play))*mix(0.9, smoothstep(0.0,0.16,z)*0.55 + 0.35, play); }
  float an = atan(e.y, e.x)*0.159155, d = r - 1.0; float k = textureLod(uGas, vec2(an*3.0, t*0.0012), 1.0).r, th = textureLod(uGas, vec2(an*17.0 + d*1.6, d*2.2 - t*0.006), 1.0).r, th2 = textureLod(uGas, vec2(an*9.0 - d*2.5, d*1.1 - t*0.004 + 0.4), 1.0).a;
  float tall = smoothstep(0.50, 0.74, k), prom = exp(-d*mix(95.0, 9.0, tall))*smoothstep(0.42, 0.72, th*0.55 + th2*0.50)*(0.25 + 2.0*tall);
  return c + vec3(1.25,0.20,0.045)*prom*mix(1.0,0.22,play) + vec3(1.5,0.40,0.09)*exp(-d*mix(190.0,70.0,play))*mix(0.8,0.16,play) + vec3(0.30,0.040,0.014)*exp(-d*19.0) + vec3(0.050,0.0055,0.006)*exp(-d*4.5); }
/** The giant behind a battle: broad slow convection only, and a limb without any edge. The glow is the same function on both sides of the limb. */
vec3 giantFar(vec2 q, float R, float t, vec3 c){ vec2 e = q/R; float r = length(e), d = r - 1.0, z = sqrt(max(0.0, 1.0 - r*r)); vec2 s = e*asin(min(r, 1.0))/max(r, 0.001);
  float w = texture(uGas, s*0.45 + t*0.0010).r - 0.5, conv = textureLod(uGas, s*0.30 + w*0.16 - t*0.0007, 1.0).a; vec3 m = vec3(0.105,0.0105,0.0050)*(0.45 + 1.1*smoothstep(0.25,0.75,conv))*(0.45 + 0.55*z);
  float an = atan(e.y, e.x)*0.159155, k = textureLod(uGas, vec2(an*3.0, t*0.0012), 2.0).r, a = abs(d);
  c = mix(m, c, smoothstep(-0.030, 0.022, d)); return c + vec3(0.105,0.0165,0.0045)*exp(-a*a*1500.0) + vec3(0.085,0.0110,0.0042)*exp(-a*(d > 0.0 ? 13.0 - 6.0*k : 9.0)) + vec3(0.026,0.0028,0.0030)*exp(-max(d, 0.0)*4.5); }
vec3 dwarf(vec2 q, float t){ // a point that hurts, with its disc
  float r = length(q); vec2 e = mat2(0.94,0.34,-0.34,0.94)*q; e.y *= 3.1; float rd = length(e), an = atan(e.y, e.x);
  float sw = textureLod(uGas, vec2(an*0.31831 + log(rd + 0.004)*0.55 + t*0.020, rd*3.0), 0.0).r, disc = smoothstep(0.100, 0.030, rd)*smoothstep(0.004,0.012,rd);
  vec3 c = mix(vec3(1.4,0.30,0.05), vec3(1.6,1.45,1.5), smoothstep(0.085,0.018,rd))*disc*(0.35 + 1.15*sw)*(1.0 + 0.55*e.x/max(rd,0.01));
  c += vec3(0.75,0.88,1.25)*(0.0000060/(r*r*r*0.30 + 0.00000050) + 0.00030/(r*r*9.0 + 0.0009));
  float cr = exp(-abs(q.y)*420.0)*exp(-abs(q.x)*13.0) + exp(-abs(q.x)*420.0)*exp(-abs(q.y)*20.0); return c + vec3(0.65,0.80,1.2)*cr*0.8*(0.9 + 0.1*sin(t*7.0)); }
`;
