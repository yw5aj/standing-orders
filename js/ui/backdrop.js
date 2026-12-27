// The picture behind the title and the story cards: a red giant, a river of fire, a dam across it, a white dwarf that shines because the river falls on it.
// Drawn on a plain 2D canvas, so it is up before three.js is. World units: 1 = screen height, origin = the dwarf.
const G = [1.02, 0.9], R = 0.98, TAU = Math.PI * 2;
const PATH = [[0.335, 0.30], [0.285, 0.262], [0.243, 0.222], [0.208, 0.172], [0.178, 0.112], [0.150, 0.052], [0.120, 0.000], [0.078, -0.030], [0.020, -0.034]];
const AWAY = [[0.208, 0.172], [0.150, 0.185], [0.085, 0.255], [-0.02, 0.38], [-0.20, 0.56], [-0.5, 0.80]];
const DAM = 0.36; // where on PATH the dam stands
/** Camera per mood: where the dwarf sits on the screen (fractions of W, H), how close we are, how lit the world is. */
const CAM = {
  title: { x: 0.60, y: 0.27, z: 1 }, river: { x: 0.56, y: 0.30, z: 1.25 }, dam: { x: 0.30, y: -0.05, z: 2.9 }, fleet: { x: 0.18, y: -0.16, z: 2.5 }, disc: { x: 0.68, y: 0.42, z: 3.1 },
  city: { x: 0.74, y: 0.20, z: 0.62 }, wheat: { x: 0.70, y: 0.26, z: 0.55 }, rope: { x: 0.40, y: 0.12, z: 1.5 }, dark: { x: 0.70, y: 0.24, z: 0.7, dim: 1 },
};
function spline(P, u) { const n = P.length - 1, f = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(f), t = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; const q = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); return [q(0), q(1)]; }
const width = u => 0.034 * (1 - u) ** 1.7 + 0.0055;
const heat = u => (u < 0.55 ? [255, 120 + 110 * u, 48 + 120 * u] : [255 - 90 * (u - 0.55), 180 + 60 * (u - 0.55) * 2, 114 + 300 * (u - 0.55)]).map(v => Math.min(255, v | 0));
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 7, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 3) * 0.15 + noise(x * 9, y * 9) * 0.08;

/** dry: the gate has shut. No river any more, only what is left in the disc. */
export function backdrop(c, mood = 'title', dry = false) {
  let raf = 0, on = true, last = 0, base = null, key = ''; const g = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let m = CAM[mood] ? mood : 'river';
  const rnd = k => hash(k, 91), parts = Array.from({ length: 420 }, (_, i) => ({ u: rnd(i), v: (rnd(i + 500) + rnd(i + 900) - 1) * 0.95, s: 0.05 + rnd(i + 1300) * 0.05, b: rnd(i + 1700) }));
  const orb = Array.from({ length: 70 }, (_, i) => ({ r: 0.022 + rnd(i + 40) ** 0.8 * 0.095, a: rnd(i + 80) * TAU, b: rnd(i + 120) }));
  const ships = Array.from({ length: 9 }, (_, i) => ({ u: 0.62 - (i % 5) * 0.030 - rnd(i + 7) * 0.012, v: (i < 5 ? -1 : 1) * (0.55 + rnd(i + 17) * 0.5), b: 0.6 + rnd(i + 27) * 0.4 }));

  function still_layer(W, H, d) { // everything that does not move, once per size
    const K = CAM[m], S = K.z * H, X = x => K.x * W + x * S, Y = y => K.y * H + y * S, b = document.createElement('canvas'); b.width = W * d; b.height = H * d; const q = b.getContext('2d'); q.scale(d, d);
    q.fillStyle = '#060508'; q.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { const r = rnd(i + 3000), a = rnd(i + 5000) ** 3; q.fillStyle = `rgba(${r > 0.8 ? '255,214,190' : '222,230,255'},${(0.16 + a * 0.7).toFixed(2)})`; const s = a > 0.75 ? 1.6 : 1; q.fillRect(rnd(i + 1000) * W, rnd(i + 2000) * H, s, s); }
    // the giant, pixel by pixel at a low resolution: dark at the rim, slow cells of hot gas
    const lw = Math.ceil(W / 2), lh = Math.ceil(H / 2), im = q.createImageData(lw, lh), D = im.data, gx = X(G[0]), gy = Y(G[1]), gr = R * S, dimK = K.dim ? 0.55 : 1;
    for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
      const dx = (i * 2 - gx) / gr, dy = (j * 2 - gy) / gr, rr = Math.sqrt(dx * dx + dy * dy), p = (j * lw + i) * 4; if (rr > 1.35) continue;
      if (rr < 1) { const mu = Math.sqrt(1 - rr * rr), n = fbm(dx * 5.2 / (0.35 + mu) + 11, dy * 5.2 / (0.35 + mu) + 5), n2 = fbm(dx * 17 + 40, dy * 17), I = (0.10 + 0.95 * mu ** 0.75) * (0.62 + 0.72 * n) * (0.9 + 0.22 * n2) * dimK; D[p] = Math.min(255, 58 + I * 222); D[p + 1] = Math.min(150, 9 + I * I * 112); D[p + 2] = Math.min(90, 6 + I * I * I * 46); D[p + 3] = 255; }
      else { const o = (rr - 1) * gr, a = Math.exp(-(rr - 1) * 15) * 0.42 * dimK, k = Math.max(0, 1 - o / 2.2); D[p] = 214 * (1 - k) + 74 * k; D[p + 1] = 56 * (1 - k) + 13 * k; D[p + 2] = 22 * (1 - k) + 8 * k; D[p + 3] = 255 * Math.max(a, k); }
    }
    const lo = document.createElement('canvas'); lo.width = lw; lo.height = lh; lo.getContext('2d').putImageData(im, 0, 0); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(lo, 0, 0, lw * 2, lh * 2);
    if (K.dim) { const e = 0.5; q.fillStyle = 'rgba(200,220,255,.8)'; q.beginPath(); q.arc(X(0), Y(0), 1.6 + e, 0, TAU); q.fill(); vignette(q, W, H); return b; }
    // the river: many soft discs along the path, brightest in its middle
    q.globalCompositeOperation = 'lighter'; const blob = (x, y, r, col, a) => { const z = q.createRadialGradient(x, y, 0, x, y, r); z.addColorStop(0, `rgba(${col},${a})`); z.addColorStop(0.45, `rgba(${col},${a * 0.38})`); z.addColorStop(1, `rgba(${col},0)`); q.fillStyle = z; q.fillRect(x - r, y - r, 2 * r, 2 * r); };
    if (!dry) for (let i = 0; i <= 170; i++) { const u = i / 170, [x, y] = spline(PATH, u), w = width(u) * S * (u > DAM ? 0.62 : 1), k = Math.min(1, u / 0.2) ** 1.5, h = heat(u); blob(X(x), Y(y), w * 2.6, h, 0.055 * k); blob(X(x), Y(y), w * 1.05, h, 0.17 * k); }
    if (!dry) for (let i = 0; i <= 120; i++) { const u = i / 120, [x, y] = spline(AWAY, u); blob(X(x), Y(y), (0.012 + u * 0.075) * S, [255, 96, 44], 0.075 * (1 - u) ** 1.5); }
    // the disc and the dwarf
    q.save(); q.translate(X(0), Y(0)); q.rotate(-0.30); q.scale(1, 0.27); for (let i = 0; i < 26; i++) { const k = i / 25, r = (0.020 + k * 0.098) * S; q.lineWidth = 0.0086 * S; q.strokeStyle = `rgba(${Math.round(196 + 59 * k)},${Math.round(216 - 76 * k)},${Math.round(255 - 180 * k)},${(0.30 * (1 - k) ** 1.1 + 0.03).toFixed(3)})`; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.stroke(); } q.restore();
    const e = Math.sqrt(K.z); blob(X(0), Y(0), 0.30 * H * e, [120, 160, 255], 0.20); blob(X(0), Y(0), 0.085 * H * e, [186, 212, 255], 0.75); blob(X(0), Y(0), 0.022 * H * e, [255, 255, 255], 1); q.globalCompositeOperation = 'source-over'; q.fillStyle = '#fff'; q.beginPath(); q.arc(X(0), Y(0), 2.1 * e, 0, TAU); q.fill();
    // the dam: a black comb across the fire, with people living in it
    const [px, py] = spline(PATH, DAM), [ax, ay] = spline(PATH, DAM + 0.02), L = Math.hypot(ax - px, ay - py), tx = (ax - px) / L, ty = (ay - py) / L; const cell = 0.0052 * S;
    for (let i = -17; i <= 17; i++) { const k = i * 0.0062, bow = (i * i) * 0.000052, x = X(px - ty * k - tx * bow), y = Y(py + tx * k - ty * bow), tall = (0.010 + 0.011 * rnd(i + 60)) * S * (Math.abs(i) > 15 ? 0.6 : 1); q.save(); q.translate(x, y); q.rotate(Math.atan2(ty, tx)); q.fillStyle = '#050406'; q.fillRect(-tall * 0.45, -cell * 0.62, tall, cell * 1.04); q.fillStyle = 'rgba(255,170,104,.85)'; q.fillRect(-tall * 0.45 - 0.5, -cell * 0.62, Math.max(0.6, 0.0011 * S), cell * 1.04);
      for (let j = 0; j < 3; j++) if (rnd(i * 7 + j + 400) > 0.45) { q.fillStyle = rnd(i + j * 3) > 0.3 ? 'rgba(255,226,176,.95)' : 'rgba(190,216,255,.95)'; const s = Math.max(0.7, 0.0011 * S); q.fillRect(tall * (0.02 + 0.17 * j), (rnd(i * 3 + j) - 0.6) * cell * 0.7, s, s); } q.restore(); }
    if (m === 'city') skyline(q, W, H); if (m === 'wheat') wheat(q, W, H); if (m === 'rope') rope(q, W, H);
    vignette(q, W, H); return b;
  }
  function vignette(q, W, H) { const z = q.createLinearGradient(0, 0, W * 0.62, 0); z.addColorStop(0, 'rgba(6,5,8,.82)'); z.addColorStop(0.55, 'rgba(6,5,8,.45)'); z.addColorStop(1, 'rgba(6,5,8,0)'); q.fillStyle = z; q.fillRect(0, 0, W * 0.62, H); const y = q.createLinearGradient(0, H * 0.72, 0, H); y.addColorStop(0, 'rgba(6,5,8,0)'); y.addColorStop(1, 'rgba(6,5,8,.55)'); q.fillStyle = y; q.fillRect(0, H * 0.72, W, H * 0.28); }
  function skyline(q, W, H) { for (let l = 0; l < 2; l++) { let x = -6; const y0 = H * (0.80 + l * 0.09); while (x < W + 10) { const w = (5 + rnd(x * 3 + l * 77) * 15) * (1 + l * 0.7), t = (0.03 + rnd(x + l * 31) ** 2.4 * 0.20) * H * (1 - l * 0.35); q.fillStyle = l ? '#060508' : '#110c0f'; q.fillRect(x, y0 - t, w, H); q.fillStyle = 'rgba(176,200,255,.35)'; q.fillRect(x, y0 - t, w * 0.8, 1); for (let k = 0; k < t / 9; k++) if (rnd(x * 5 + k * 13 + l) > 0.62) { q.fillStyle = `rgba(255,214,158,${0.35 + rnd(k + x) * 0.5})`; q.fillRect(x + 2 + rnd(k * 3 + x) * Math.max(1, w - 5), y0 - t + 5 + k * 8, 1.4, 1.4); } x += w + rnd(x + 9) * 5; } } }
  function wheat(q, W, H) { const z = q.createLinearGradient(0, H * 0.6, 0, H); z.addColorStop(0, 'rgba(60,44,30,0)'); z.addColorStop(1, 'rgba(92,66,34,.75)'); q.fillStyle = z; q.fillRect(0, H * 0.6, W, H * 0.4); q.lineCap = 'round'; for (let i = 0; i < 620; i++) { const f = i / 620, x = rnd(i + 11) * W, y = H * (0.76 + f * 0.30), h = (12 + f * 62) * (0.7 + rnd(i + 5) * 0.5), b = (rnd(i + 21) - 0.35) * h * 0.35, li = 0.25 + f * 0.35 + (x / W) * 0.25; q.strokeStyle = `rgba(${200 * li + 30 | 0},${158 * li + 18 | 0},${88 * li + 12 | 0},.95)`; q.lineWidth = 0.7 + f * 1.1; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x, y - h * 0.6, x + b, y - h); q.stroke(); q.lineWidth = 1.8 + f * 3.0; q.beginPath(); q.moveTo(x + b * 0.72, y - h * 0.86); q.lineTo(x + b * 1.12, y - h * 1.08); q.stroke(); } }
  function rope(q, W, H) { q.strokeStyle = 'rgba(236,214,190,.75)'; q.lineWidth = 1.2; const P = t => [W * (0.30 + 0.75 * t), H * (0.62 + 0.22 * Math.sin(t * 4.2 + 0.4) - 0.12 * t)]; q.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = P(i / 60); i ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); for (let i = 1; i < 15; i++) { const [x, y] = P(i / 15), s = 9 + rnd(i) * 10; q.fillStyle = 'rgba(12,9,12,.94)'; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x - s * 0.9, y + s * 0.8, x - s * 0.25, y + s * 2); q.quadraticCurveTo(x + s * 0.2, y + s, x, y); q.fill(); q.strokeStyle = 'rgba(255,150,96,.65)'; q.lineWidth = 1; q.stroke(); q.fillStyle = i === 1 ? '#ffe9c4' : 'rgba(150,120,100,.55)'; q.fillRect(x - 1, y - 1, i === 1 ? 3 : 2, i === 1 ? 3 : 2); } }

  const draw = now => {
    if (!on) return; raf = requestAnimationFrame(draw); if (now - last < 30) return; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W || !H) return; const k = `${W}x${H}x${d}${m}`; if (k !== key) { key = k; c.width = W * d; c.height = H * d; base = still_layer(W, H, d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.drawImage(base, 0, 0, W, H); const K = CAM[m]; if (K.dim) { if (still) cancelAnimationFrame(raf); return; }
    const S = K.z * H, X = x => K.x * W + x * S, Y = y => K.y * H + y * S; g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    if (!dry) for (const p of parts) { p.u += p.s * dt * (0.5 + 1.6 * p.u); if (p.u > 1) p.u -= 1; if (p.u > DAM && p.b > 0.62) p.u -= DAM; const w = width(p.u) * (p.u > DAM ? 0.62 : 1), a = spline(PATH, p.u), b = spline(PATH, Math.min(1, p.u + 0.05 + 0.03 * p.b)), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = -(b[1] - a[1]) / L * p.v * w, oy = (b[0] - a[0]) / L * p.v * w, h = heat(p.u), al = Math.min(1, p.u / 0.2) * Math.min(1, (1 - p.u) / 0.1) * (0.10 + 0.26 * p.b); g.strokeStyle = `rgba(${h},${al.toFixed(2)})`; g.lineWidth = Math.max(0.5, 0.0017 * S * (0.5 + p.b * 0.7)); g.beginPath(); g.moveTo(X(a[0] + ox), Y(a[1] + oy)); g.lineTo(X(b[0] + ox), Y(b[1] + oy)); g.stroke(); }
    for (const o of orb) { o.a -= dt * 0.055 / Math.pow(o.r, 1.05) * 0.35; const k2 = (o.r - 0.02) / 0.1, cs = Math.cos(-0.30), sn = Math.sin(-0.30); g.strokeStyle = `rgba(${Math.round(205 + 50 * k2)},${Math.round(222 - 70 * k2)},${Math.round(255 - 160 * k2)},${(0.34 * (1 - k2) + 0.08).toFixed(2)})`; g.lineWidth = Math.max(0.5, 0.0013 * S); g.beginPath(); for (let i = 0; i < 9; i++) { const a = o.a + i * 0.085, x = Math.cos(a) * o.r, y = Math.sin(a) * o.r * 0.27, u = X(x * cs - y * sn), v = Y(x * sn + y * cs); i ? g.lineTo(u, v) : g.moveTo(u, v); } g.stroke(); }
    // your fleet: a row of small blue lights going up against the fire
    g.globalCompositeOperation = 'source-over'; if (!dry && m !== 'city' && m !== 'wheat') for (const s of ships) { s.u -= dt * 0.0016; if (s.u < DAM + 0.035) s.u = 0.66; const [x, y] = spline(PATH, s.u), [x2, y2] = spline(PATH, s.u - 0.01), L = Math.hypot(x2 - x, y2 - y) || 1, w = 0.017, ox = -(y2 - y) / L * s.v * w, oy = (x2 - x) / L * s.v * w, sx = X(x + ox), sy = Y(y + oy), l = Math.max(2.4, 0.0085 * S * s.b); g.save(); g.translate(sx, sy); g.rotate(Math.atan2(y2 - y, x2 - x)); g.fillStyle = '#070507'; g.fillRect(-l / 2, -l * 0.16, l, l * 0.32); g.fillRect(-l * 0.2, -l * 0.26, l * 0.32, l * 0.52); g.fillStyle = '#bcd6ff'; const z = Math.max(1, l * 0.16); g.fillRect(-l / 2 - z, -z / 2, z * 1.3, z); g.restore(); }
    if (still) cancelAnimationFrame(raf);
  };
  raf = requestAnimationFrame(draw); return { stop() { on = false; cancelAnimationFrame(raf); }, set(n) { m = CAM[n] ? n : 'river'; key = ''; } };
}
