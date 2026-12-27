// The synthesiser. Plain arithmetic on Float32Arrays: no Web Audio in here, so it runs in a Worker (or in Node for the tests)
// and never touches the frame rate. The game only ever plays finished buffers.
export const hz = m => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2, SIZE = 2048, MASK = SIZE - 1;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cache = new Map();
export function clearCache() { cache.clear(); }
const cached = (key, make) => { let v = cache.get(key); if (v === undefined) cache.set(key, v = make()); return v; };

// ---------------------------------------------------------------- raw material
const SINE = new Float32Array(SIZE); for (let i = 0; i < SIZE; i++) SINE[i] = Math.sin(TAU * i / SIZE);
/** one cycle built from harmonics: amp(k, frequency of k). Nothing above 42 % of the sample rate, so nothing folds back. */
function cycle(f, rate, amp, most = 48) {
  const d = new Float32Array(SIZE + 1), n = Math.max(1, Math.min(most, Math.floor(rate * 0.42 / f))); let e = 0;
  for (let k = 1; k <= n; k++) { const a = amp(k, f * k); if (Math.abs(a) < 1e-4) continue; e += a * a; for (let i = 0; i < SIZE; i++) d[i] += a * SINE[(i * k) & MASK]; }
  const g = 1 / Math.sqrt(e || 1); for (let i = 0; i < SIZE; i++) d[i] *= g; d[SIZE] = d[0]; return d;
}
const bump = (f, at, width, g) => g * Math.exp(-(((f - at) / width) ** 2));
const SHAPE = {
  sine: k => (k === 1 ? 1 : 0), triangle: k => (k & 1 ? (k & 2 ? -1 : 1) / (k * k) : 0), sawtooth: k => 1 / k, square: k => (k & 1 ? 1 / k : 0),
  string: (k, f) => (1 / k) * (0.35 + bump(f, 290, 110, 0.8) + bump(f, 720, 220, 0.8) + bump(f, 1350, 420, 0.7)) / (1 + (f / 2600) ** 4),
  brassDark: (k, f) => 1 / k ** 1.9, brassLit: (k, f) => (0.4 + bump(f, 620, 330, 1.1) + bump(f, 1250, 500, 0.6)) / k ** 0.55 / (1 + (f / 2300) ** 3),
  voice: (k, f) => (0.12 + bump(f, 460, 150, 1) + bump(f, 860, 170, 0.6) + bump(f, 2450, 280, 0.2)) / k ** 0.5,
  padDark: k => 1 / k ** 2.4, padLit: (k, f) => 1 / k / (1 + (f / 1500) ** 2), glass: k => [0, 1, 0.26, 0.1, 0.03][k] || 0,
  reed: (k, f) => (k & 1 ? 1 : 0.62) * (0.3 + bump(f, 560, 260, 1) + bump(f, 1180, 380, 0.75) + bump(f, 2300, 500, 0.25)) / k ** 0.75 / (1 + (f / 3000) ** 4), // a free reed in a small wooden box
  groan: (k, f) => (0.1 + bump(f, 410, 70, 1.2) + bump(f, 655, 80, 1) + bump(f, 1010, 120, 0.8) + bump(f, 1590, 160, 0.45)) / k ** 0.25 / (1 + (f / 2600) ** 4), // steel plates answering a slow stick and slip
  low: k => [0, 0.45, 0.75, 0.7, 0.2, 0.12][k] || 0, high: k => [0, 0, 0, 0, 0.6, 0.1, 0.5, 0, 0.3][k] || 0, radio: k => (k & 1 ? 1 / k : 0.25 / k),
};
const tableOf = (shape, f, rate) => { const q = Math.round(12 * Math.log2(f / 440) * 2) / 2; return cached(`t/${shape}/${rate}/${q}`, () => cycle(440 * 2 ** (q / 12), rate, SHAPE[shape])); };
const noiseOf = (rate, colour) => cached(`n/${rate}/${colour}`, () => {
  const d = new Float32Array(rate * 3 | 0), r = rng(colour === 'pink' ? 11 : 7); let a = 0, b = 0, c = 0;
  for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; if (colour === 'pink') { a = 0.997 * a + 0.029591 * w; b = 0.985 * b + 0.032534 * w; c = 0.95 * c + 0.048056 * w; d[i] = (a + b + c + 0.05 * w) * 2.2; } else d[i] = w * 0.6; }
  return d;
});
const settle = (d, top = 0.8, tail = 900) => { let pk = 0; const n = d.length; for (let i = 0; i < n; i++) { const q = Math.abs(d[i]); if (q > pk) pk = q; } const g = top / (pk || 1); for (let i = 0; i < n; i++) d[i] *= n - i < tail ? g * (n - i) / tail : g; return d; };

/** plucked filament: ring = seconds to fall 60 dB, bright 0..1 */
const pluckOf = (rate, m, ring, bright) => cached(`p/${rate}/${m}/${ring}/${bright}`, () => {
  const f = hz(m), P = rate / f, N = Math.floor(P - 0.6), frac = P - 0.5 - N, ap = (1 - frac) / (1 + frac), loss = 10 ** (-3 / (ring * f)), n = Math.floor(rate * Math.min(ring * 0.75, 3.2)), d = new Float32Array(n), r = rng(m * 31 + 5), e = new Float32Array(N), line = new Float32Array(N);
  let lp = 0, mean = 0; for (let i = 0; i < N; i++) { lp += (0.12 + 0.8 * bright) * ((r() * 2 - 1) - lp); e[i] = lp; }
  const pick = Math.max(1, Math.floor(N * 0.19)); for (let i = 0; i < N; i++) { line[i] = e[i] - e[(i + pick) % N]; mean += line[i] / N; } for (let i = 0; i < N; i++) line[i] -= mean;
  let p = 0, x1 = 0, a1 = 0, y1 = 0; for (let i = 0; i < n; i++) { const x = line[p], avg = loss * 0.5 * (x + x1); x1 = x; const y = ap * avg + a1 - ap * y1; a1 = avg; y1 = y; line[p] = y; if (++p === N) p = 0; d[i] = i < 24 ? x * i / 24 : x; }
  return settle(d);
});
const MODES = { // [ratio, level, seconds]
  felt: { p: Array.from({ length: 8 }, (_, i) => [(i + 1) * Math.sqrt(1 + 0.0006 * (i + 1) ** 2), 1 / (i + 1) ** 1.45, 2.8 / (1 + 0.5 * i)]), len: 3.2, att: 0.006 },
  drop: { p: [[1, 1, 0.9], [2, 0.22, 0.6], [3.98, 0.2, 0.22]], len: 1.4, att: 0.004 },
  bell: { p: [[0.5, 0.35, 3.4], [1, 1, 2.8], [1.19, 0.32, 1.9], [2, 0.5, 1.5], [2.74, 0.24, 0.9], [4.1, 0.1, 0.45]], len: 3.2, att: 0.003 },
  hull: { p: [[1, 1, 0.8], [1.51, 0.7, 0.62], [2.17, 0.62, 0.45], [2.93, 0.42, 0.3], [3.61, 0.3, 0.22]], len: 1.2, att: 0.002 },
  ice: { p: [[1, 1, 3.2], [1.0035, 0.5, 3], [2.76, 0.3, 1.3], [5.4, 0.12, 0.5]], len: 3.4, att: 0.012 }, // a frozen star answers: no blow in it, only ringing
  stone: { p: [[1, 1, 1.1], [1.34, 0.5, 0.7], [2.02, 0.7, 0.6], [2.63, 0.4, 0.4], [3.9, 0.25, 0.2]], len: 1.9, att: 0.002 }, // something heavy arrives on something heavier
  wood: { p: [[1, 1, 0.16], [1.62, 0.7, 0.11], [2.9, 0.4, 0.07]], len: 0.35, att: 0.002 }, // a block on a mast
};
const modalOf = (rate, kind, m) => cached(`m/${rate}/${kind}/${m}`, () => {
  const { p, len, att } = MODES[kind], n = Math.floor(rate * len), f = hz(m), d = new Float32Array(n), long = Math.min(1.5, Math.sqrt(400 / f) * 0.6 + 0.5);
  for (const [ratio, amp, rt] of p) {
    if (f * ratio > rate * 0.42) continue; const T = rt * long, w = TAU * f * ratio / rate, dec = 10 ** (-3 / (T * rate)), c = 2 * Math.cos(w) * dec, dd = dec * dec, end = Math.min(n, Math.ceil(T * 1.4 * rate));
    let y1 = 0, y2 = -amp * Math.sin(w) / dec; for (let i = 0; i < end; i++) { const y = c * y1 - dd * y2; y2 = y1; y1 = y; d[i] += y; }
  }
  const a = att * rate; for (let i = 0; i < a; i++) d[i] *= i / a; return settle(d);
});

// ---------------------------------------------------------------- the kit: one per piece. Notes are written round a loop, so the seam is exact.
export class Kit {
  constructor(rate, len, { loop = false, wet = 0.5, seed = 1, mono = false } = {}) {
    this.rate = rate; this.len = len; this.loop = loop; this.wet = wet; this.r = rng(seed); this.L = new Float32Array(len); this.R = mono ? this.L : new Float32Array(len); this.S = wet > 0 ? new Float32Array(len) : null; this.mono = mono; this.pool = new Float32Array(rate * 4);
  }
  buf(sec) { const n = Math.max(8, Math.ceil(sec * this.rate)); if (this.pool.length < n) this.pool = new Float32Array(n); const x = this.pool.subarray(0, n); x.fill(0); return x; }
  /** add a finished voice to left, right and the send to the room */
  put(x, t, g, { pan = 0, send = 0.3 } = {}) {
    const { L, R, S, len, loop } = this, a = (pan + 1) * Math.PI / 4, gl = this.mono ? g : g * Math.cos(a) * Math.SQRT2, gr = g * Math.sin(a) * Math.SQRT2, gs = S ? g * send * this.wet : 0; let q = Math.max(0, Math.round(t * this.rate));
    for (let i = 0; i < x.length; i++, q++) { if (q >= len) { if (!loop) break; q %= len; } const v = x[i]; L[q] += v * gl; if (!this.mono) R[q] += v * gr; if (gs) S[q] += v * gs; }
  }
  // --- building blocks, all in place on x
  wave(x, shape, f, g, { cents = 0, f2 = 0, slide = 0, vib = 0, depth = 0, late = 0, scoop = 0, fm = null, path = null, top = 0 } = {}) { // f..f2 is exponential over slide seconds
    const { rate } = this, tab = tableOf(shape, Math.max(f, f2 || 0, top), rate), n = x.length, base = f * 2 ** (cents / 1200) * SIZE / rate, k = f2 ? Math.log(f2 / f) : 0, sl = (slide || n / rate) * rate; let ph = this.r() * SIZE, inc = base, mp = 0; const lp = this.r() * TAU;
    for (let i = 0; i < n; i++) {
      if (!(i & 31)) { inc = base; const t = i / rate; if (k) inc *= Math.exp(k * Math.min(1, i / sl)); if (path) inc *= path(i / n); if (vib) { const w = Math.min(1, Math.max(0, (t - late) / 0.6)); inc *= 1 + depth * w * 0.000578 * Math.sin(lp + TAU * vib * t); } if (scoop && t < 0.09) inc *= 1 - scoop * 0.000578 * (1 - t / 0.09); }
      let d = inc; if (fm) { mp += inc * fm[0]; d += inc * fm[1] * Math.exp(-3.9 * i / (fm[2] * rate)) * SINE[mp & MASK]; }
      const j = ph | 0, a = tab[j]; x[i] += g * (a + (tab[j + 1] - a) * (ph - j)); ph += d; while (ph >= SIZE) ph -= SIZE; while (ph < 0) ph += SIZE;
    }
  }
  hiss(x, colour, g) { const d = noiseOf(this.rate, colour), n = d.length; let j = (this.r() * n) | 0; for (let i = 0; i < x.length; i++) { x[i] += d[j] * g; if (++j === n) j = 0; } }
  filt(x, type, f, { f2 = 0, slide = 0, back = false, q = 0.7 } = {}) { // state-variable filter; sweeps f..f2, or there and back
    const { rate } = this, n = x.length, k = 1 / Math.max(q, 0.3), top = rate * 0.45, sl = (slide || n / rate) * rate, L = f2 ? Math.log(f2 / f) : 0; let g = 0, a1 = 0, a2 = 0, a3 = 0, c1 = 0, c2 = 0;
    for (let i = 0; i < n; i++) {
      if (i === 0 || (L && !(i & 31))) { let u = Math.min(1, i / sl); if (back) u = u < back ? u / back : 1 - (u - back) / (1 - back); g = Math.tan(Math.PI * Math.min(top, f * Math.exp(L * u)) / rate); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      const v0 = x[i], v3 = v0 - c2, v1 = a1 * c1 + a2 * v3, v2 = c2 + a2 * c1 + a3 * v3; c1 = 2 * v1 - c1; c2 = 2 * v2 - c2; x[i] = type === 'low' ? v2 : type === 'band' ? k * v1 : v0 - k * v1 - v2;
    }
  }
  sat(x, a) { const g = 1 / Math.tanh(a); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * a) * g; }
  ahr(x, a, hold, r) { const { rate } = this, A = Math.max(1, a * rate), H = A + hold * rate, k = Math.exp(-5 / (r * rate)), n = x.length; let e = 1; for (let i = 0; i < n; i++) { if (i < A) x[i] *= i / A; else if (i > H) { e *= k; x[i] *= n - i < 300 ? e * (n - i) / 300 : e; } } }
  fall(x, a, d) { const A = Math.max(1, a * this.rate), k = 10 ** (-3 / (d * this.rate)), n = x.length; let e = 1; for (let i = 0; i < n; i++) { if (i < A) x[i] *= i / A; else { e *= k; x[i] *= n - i < 60 ? e * (n - i) / 60 : e; } } }
  arch(x, peak = 0.5) { const n = x.length, p = n * peak; for (let i = 0; i < n; i++) { const u = i < p ? i / p : (n - i) / (n - p); x[i] *= u * u * (3 - 2 * u); } }

  // --- sustained: (t, midi, seconds, velocity, opts)
  glass(t, m, dur, v, o) { const f = hz(m), rel = o.rel ?? 0.9, a = o.att ?? Math.min(0.07, dur * 0.3), x = this.buf(dur + rel); this.wave(x, 'glass', f, 1, { vib: 4.6, depth: 7, late: 0.45 }); this.wave(x, 'triangle', f, 0.3, { cents: 5 }); this.ahr(x, a, Math.max(0, dur - a), rel); this.put(x, t, 0.3 * v, { pan: o.pan, send: o.send ?? 0.55 }); }
  voice(t, m, dur, v, o) { // the Swell's people: many mouths, half of it air
    const f = hz(m), rel = o.rel ?? 0.8, a = o.att ?? Math.min(0.4, dur * 0.35), x = this.buf(dur + rel); this.hiss(x, 'pink', 0.9 * (o.air ?? 1)); this.filt(x, 'band', Math.max(900, f * 2), { q: 1.2 });
    this.wave(x, 'voice', f, 0.55, { cents: -7, vib: 4.7, depth: 14, late: 0.4 }); this.wave(x, 'voice', f, 0.55, { cents: 6, vib: 5.3, depth: 12, late: 0.3 }); this.ahr(x, a, Math.max(0, dur - a), rel); this.put(x, t, 0.26 * v, { pan: o.pan, send: o.send ?? 0.6 });
  }
  bow(t, m, dur, v, o) { const f = hz(m), rel = o.rel ?? 0.35, a = o.att ?? Math.min(0.16, dur * 0.35), x = this.buf(dur + rel); this.wave(x, 'string', f, 0.6, { cents: -4, vib: 5.2, depth: 12, late: 0.35 }); this.wave(x, 'string', f, 0.6, { cents: 4, vib: 4.6, depth: 10, late: 0.5 }); this.hiss(x, 'white', 0.02); this.ahr(x, a, Math.max(0, dur - a), rel); this.put(x, t, 0.26 * v, { pan: o.pan, send: o.send ?? 0.35 }); }
  brass(t, m, dur, v, o) { // worn: a scoop into the note, a pitch that is not quite steady, more metal the harder it is blown
    const f = hz(m), rel = o.rel ?? 0.3, a = o.att ?? 0.07, lit = o.lit ?? 0.5, x = this.buf(dur + rel), w = { vib: 3.1, depth: 9, late: 0.1, scoop: 45 }; this.wave(x, 'brassLit', f, lit, w); this.ahr(x, a * 1.6, Math.max(0, dur * 0.55 - a), dur * 0.45 + rel); this.wave(x, 'brassDark', f, 0.9 - lit * 0.4, w); this.hiss(x, 'pink', 0.012);
    this.ahr(x, a, Math.max(0, dur - a), rel); this.put(x, t, 0.27 * v, { pan: o.pan, send: o.send ?? 0.35 });
  }
  horn(t, m, dur, v, o) { const f = hz(m), rel = 0.22, x = this.buf(dur + rel); for (const c of [-8, 7]) this.wave(x, 'brassLit', f, 0.55, { cents: c, scoop: 30 }); this.wave(x, 'brassDark', f, 0.35); this.ahr(x, 0.04, Math.max(0, dur - 0.04), rel); this.put(x, t, 0.27 * v, { pan: o.pan, send: o.send ?? 0.3 }); }
  pad(t, m, dur, v, o) { // swells in, swells out: one breath
    const f = hz(m), x = this.buf(dur), pk = o.peak ?? 0.55; for (const c of [-8, 7]) this.wave(x, 'padLit', f, 0.5, { cents: c + this.r() * 3 }); this.arch(x, pk); for (const c of [-5, 6]) this.wave(x, 'padDark', f, 0.45, { cents: c }); this.arch(x, pk); this.put(x, t, 0.2 * v, { pan: o.pan, send: o.send ?? 0.6 });
  }
  drone(t, m, dur, v, o) { const f = hz(m), x = this.buf(dur), n = x.length; this.wave(x, 'high', f, 0.8, { cents: 3 }); const w = TAU * (0.1 + this.r() * 0.1) / this.rate, p = this.r() * 6; for (let i = 0; i < n; i++) x[i] *= 0.6 + 0.4 * Math.sin(p + w * i); this.wave(x, 'low', f, 0.6, { cents: -2 }); this.wave(x, 'low', f, 0.4, { cents: 2.5 }); const e = Math.min(2, dur * 0.25) * this.rate; for (let i = 0; i < e; i++) { x[i] *= i / e; x[n - 1 - i] *= i / e; } this.put(x, t, 0.15 * v, { pan: o.pan, send: o.send ?? 0.3 }); }
  air(t, m, dur, v, o) { const x = this.buf(dur), pk = o.peak ?? 0.5; this.hiss(x, 'pink', 1); this.filt(x, 'band', o.f0 ?? 450, { f2: o.f1 ?? 1300, back: pk, q: o.q ?? 0.9 }); this.arch(x, pk); this.put(x, t, 0.4 * v, { pan: o.pan, send: o.send ?? 0.3 }); }
  creak(t, m, dur, v, o) { // rope under load: stick and slip, a run of tiny knocks that speeds up, then lets go
    const x = this.buf(dur + 0.12), b = modalOf(this.rate, 'wood', m); let at = 0, i = 0; const total = dur * this.rate; while (at < total) { const u = at / total, g = (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.1))) * (0.6 + 0.4 * this.r()); const n = Math.min(b.length, x.length - (at | 0), 900); for (let j = 0; j < n; j++) x[(at | 0) + j] += b[j] * g * (1 - j / n); at += this.rate / ((o.r0 ?? 22) + ((o.r1 ?? 70) - (o.r0 ?? 22)) * u) * (0.8 + 0.4 * this.r()); if (++i > 400) break; }
    this.put(x, t, 0.32 * v, { pan: o.pan, send: o.send ?? 0.3 });
  }
  // --- mankind: things that need a hand or a lung
  reed(t, m, dur, v, o) { // a small harmonium: two ranks that beat, a bellows that is never quite even, air leaking at the pallet
    const f = hz(m), rel = o.rel ?? 0.22, a = o.att ?? 0.07, x = this.buf(dur + rel), n = x.length; this.wave(x, 'reed', f, 0.55, { cents: -5, scoop: 12 }); this.wave(x, 'reed', f, 0.45, { cents: 5, scoop: 18 }); if (o.sub) this.wave(x, 'reed', f / 2, o.sub, { cents: 2 });
    const w = TAU * (0.21 + 0.1 * this.r()) / this.rate, p = this.r() * TAU, w2 = w * 7.3; for (let i = 0; i < n; i++) x[i] *= 0.86 + 0.1 * Math.sin(p + w * i) + 0.04 * Math.sin(w2 * i);
    this.hiss(x, 'pink', 0.05 * (o.air ?? 1)); if (o.dark) this.filt(x, 'low', o.dark, { q: 0.6 }); if (o.swell) this.arch(x, o.swell); else this.ahr(x, a, Math.max(0, dur - a), rel); this.put(x, t, 0.26 * v, { pan: o.pan, send: o.send ?? 0.3 });
  }
  breath(t, m, dur, v, o) { const x = this.buf(dur); this.hiss(x, 'pink', 1); const z = x.slice(); this.filt(x, 'band', o.out ? 900 : 620, { f2: o.out ? 480 : 1150, q: 1.3 }); this.filt(z, 'band', o.out ? 1900 : 1500, { f2: o.out ? 1300 : 2400, q: 2 }); for (let i = 0; i < x.length; i++) x[i] += 0.45 * z[i]; this.arch(x, o.out ? 0.22 : 0.6); this.put(x, t, 0.4 * v, { pan: o.pan, send: o.send ?? 0.15 }); }
  kettle(t, m, dur, v, o) { // begins as a mutter, becomes a thin note, and somebody takes it off
    const x = this.buf(dur), n = x.length, b = modalOf(this.rate, 'wood', 64); this.hiss(x, 'pink', 0.4); this.filt(x, 'band', 380, { f2: 1200, q: 0.8 }); for (let e = 0; e < dur * 9; e++) { const j = this.r() * n | 0, g = 0.12 + 0.25 * this.r(); for (let i = 0; i < 700 && j + i < n; i++) x[j + i] += b[i] * g; }
    const y = new Float32Array(n), top = hz(m); this.wave(y, 'sine', top, 1, { path: u => 0.72 + 0.28 * Math.min(1, u * 1.35) ** 0.5, top, vib: 7, depth: 10 }); for (let i = 0; i < n; i++) { const u = i / n; x[i] += y[i] * 0.3 * Math.max(0, (u - 0.35) / 0.65) ** 2; } this.arch(x, 0.82); this.put(x, t, 0.24 * v, { pan: o.pan, send: o.send ?? 0.25 });
  }
  strain(t, m, dur, v, o) { // metal under load: it slips, holds, slips. r0..r1 = slips a second
    const x = this.buf(dur), n = x.length, r0 = o.r0 ?? 34, r1 = o.r1 ?? 52, w = [this.r() * 6, this.r() * 6], f = hz(m), k = r1 / r0; this.wave(x, 'groan', r0, 1, { top: r0, path: u => k ** u * (1 + 0.05 * Math.sin(w[0] + u * dur * 5.1) + 0.035 * Math.sin(w[1] + u * dur * 12.7)) });
    const y = new Float32Array(n); this.wave(y, 'triangle', f, 0.35, { path: u => (o.up ?? 1.12) ** u * (1 + 0.006 * Math.sin(w[1] + u * dur * 31)), top: f * 1.3 }); for (let i = 0; i < n; i++) x[i] = x[i] * (0.65 + 0.35 * Math.sin(w[0] + i * 19 / this.rate)) + y[i]; this.sat(x, 1.4); this.arch(x, o.peak ?? 0.7); this.put(x, t, 0.3 * v, { pan: o.pan, send: o.send ?? 0.4 });
  }
  whistle(t, m, dur, v, o) { const f = hz(m), x = this.buf(dur + 0.18); this.wave(x, 'glass', f, 1, { vib: 5.1, depth: 16, late: 0.25, scoop: 40 }); this.hiss(x, 'pink', 0.18); this.filt(x, 'band', f * 1.3, { q: 0.8 }); this.ahr(x, 0.05, Math.max(0, dur - 0.05), 0.18); this.put(x, t, 0.3 * v, { pan: o.pan, send: o.send ?? 0.45 }); } // one person, seventeen colleagues, one light year out
  // --- the Slow
  ice(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'ice' }); }
  // --- the Falling: a pitch is a height. m = where it is let go, top = as high as it gets, end = where it lands; the curve between is a real parabola
  arc(t, m, dur, v, o) {
    const top = o.top ?? m, end = o.end ?? m - 24, a = Math.sqrt(Math.max(0, top - m)), b = Math.sqrt(Math.max(1e-6, top - end)), u0 = a / (a + b), k = (a + b) ** 2, h = u => top - k * (u - u0) ** 2, x = this.buf(dur), n = x.length, f = hz(m), path = u => 2 ** ((h(u) - m) / 12);
    this.wave(x, 'glass', f, 0.7, { path, top: hz(top) }); this.wave(x, 'triangle', f, 0.4, { path, top: hz(top), cents: 7 }); if (o.sub) this.wave(x, 'triangle', f / 2, o.sub, { path, top: hz(top) / 2 }); const y = new Float32Array(n); this.hiss(y, 'pink', o.wind ?? 0.25); this.filt(y, 'band', hz(top), { f2: Math.max(140, hz(end)), q: 1.2 });
    const p = o.near ?? 0.8; for (let i = 0; i < n; i++) { const u = i / n, e = Math.min(1, u * 12) * (0.35 + 0.65 * (u / p) ** 1.5) * (u > p ? Math.max(0, (1 - u) / (1 - p)) ** 0.7 : 1); x[i] = (x[i] + y[i]) * e; } this.put(x, t, 0.3 * v, { pan: o.pan, send: o.send ?? 0.45 });
  }
  stone(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'stone' }); const l = o.boom ?? 0.6; if (l) { const x = this.buf(0.5); this.wave(x, 'sine', 170, 1.2, { f2: 52, slide: 0.16 }); this.fall(x, 0.003, 0.5); this.put(x, t, 0.4 * v * l, { pan: (o.pan ?? 0) * 0.5, send: 0.1 }); const y = this.buf(0.12); this.hiss(y, 'pink', 1); this.filt(y, 'band', 760, { f2: 330, q: 0.7 }); this.fall(y, 0.002, 0.12); this.put(y, t, 0.6 * v * l, { pan: o.pan, send: 0.35 }); } }
  /** Always falling, never lower: octaves of one tone sink together through a fixed window. Written round the loop, phases and all. */
  endless(t, m, dur, v, o) {
    const { L, R, len, rate } = this, N = 7, f0 = hz(m), oct = o.octaves ?? 1, mid = Math.log2((o.at ?? 420) / f0), wide = o.width ?? 1.15, ph = new Float64Array(N + 1); // partial k ends where partial k-1 began
    const total = k => { let s = 0; for (let i = 0; i < len; i += 32) s += f0 * 2 ** (k - oct * i / len) * Math.min(32, len - i) / rate; return s; }; for (let k = N; k > 0; k--) ph[k - 1] = (ph[k] + total(k)) % 1;
    for (let k = 0; k <= N; k++) { let p = ph[k]; for (let i = 0; i < len; i += 32) { const e = k - oct * i / len, f = f0 * 2 ** e, z = f > rate * 0.42 ? 0 : Math.exp(-(((e - mid) / wide) ** 2)), e2 = k - oct * (i + 32) / len, z2 = f > rate * 0.42 ? 0 : Math.exp(-(((e2 - mid) / wide) ** 2)), d = f / rate * SIZE; let q = p * SIZE; const pan = 0.5 + 0.35 * Math.sin(TAU * (i / len + k * 0.5)); if (z > 1e-3 || z2 > 1e-3) for (let j = 0; j < 32 && i + j < len; j++) { const s = SINE[(q | 0) & MASK] * (z + (z2 - z) * j / 32) * v * 0.2; L[i + j] += s * (1 - pan); R[i + j] += s * pan; q += d; } p = (p + f * Math.min(32, len - i) / rate) % 1; } }
  }
  /** The one note. Partials at whole numbers of turns in the loop, so it has no seam at any speed; pairs of them beat. */
  held(t, m, dur, v) {
    const { L, R, len, rate } = this, turns = hz(m) * len / rate, P = [[1, 0.5], [2, 0.75], [3, 0.42], [4, 0.6], [6, 0.24], [8, 0.13]]; // [harmonic, level]
    P.forEach(([h, g], k) => { for (const [off, amp, pan] of [[0, 0.6, 0.5], [k + 2, 0.4, k % 2 ? 0.25 : 0.75]]) { const d = Math.round(turns * h + off) * SIZE / len; let q = this.r() * SIZE; const l = g * amp * v * (1 - pan), r = g * amp * v * pan; for (let i = 0; i < len; i++) { const s = SINE[(q | 0) & MASK]; L[i] += s * l; R[i] += s * r; q += d; } } });
  }
  // --- struck and plucked
  modal(t, m, d, v, o) { this.put(modalOf(this.rate, o.kind, m), t, v * 0.5, { pan: o.pan, send: o.send ?? 0.35 }); }
  felt(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'felt' }); }
  drop(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'drop' }); }
  bell(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'bell' }); }
  hull(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'hull' }); }
  wood(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'wood' }); }
  pluck(t, m, dur, v, o) { let x = pluckOf(this.rate, m, o.ring ?? 1.6, o.bright ?? 0.4); if (o.damp) { const y = this.buf(dur + 0.15), h = dur * this.rate, k = Math.exp(-1 / (0.03 * this.rate)); let e = 1; for (let i = 0; i < y.length && i < x.length; i++) { if (i > h) e *= k; y[i] = x[i] * e; } x = y; } this.put(x, t, v * 0.55, { pan: o.pan, send: o.send ?? 0.25 }); }
  beep(t, m, dur, v, o) { const x = this.buf(dur + 0.02); this.wave(x, 'radio', hz(m), 1, { vib: 6, depth: 8 }); this.hiss(x, 'white', 0.25); this.filt(x, 'band', 1300, { q: 1.4 }); this.ahr(x, 0.004, dur, 0.015); this.put(x, t, 0.3 * v, { pan: o.pan, send: o.send ?? 0.3 }); }
  pulse(t, m, dur, v, o) { const f = hz(m), d = o.len ?? 0.34, x = this.buf(d); this.wave(x, 'sawtooth', f, 0.6, { cents: 5 }); this.wave(x, 'square', f, 0.4, { cents: -6 }); this.filt(x, 'low', (o.cut ?? 1300) * 1.6, { f2: 420, slide: 0.22, q: 1.8 }); this.fall(x, 0.008, d); this.put(x, t, 0.42 * v, { pan: o.pan, send: o.send ?? 0.15 }); }
  tom(t, m, dur, v, o) { const f = hz(m), d = o.len ?? 0.42, x = this.buf(d); this.wave(x, 'sine', f * 2.1, 1, { f2: f, slide: 0.07 }); this.wave(x, 'triangle', f * 4.2, 0.45, { f2: f * 2.02, slide: 0.07 }); this.fall(x, 0.004, d); this.put(x, t, 0.6 * v, { pan: o.pan, send: o.send ?? 0.2 }); const y = this.buf(0.09); this.hiss(y, 'white', 1); this.filt(y, 'band', 620, { q: 0.8 }); this.fall(y, 0.002, 0.09); this.put(y, t, 0.5 * v, { pan: o.pan, send: 0.2 }); }
  tick(t, m, dur, v, o) { const x = this.buf(o.len ?? 0.045); this.hiss(x, 'white', 1); this.filt(x, 'band', hz(m), { q: o.q ?? 3 }); this.fall(x, 0.002, o.len ?? 0.045); this.put(x, t, 0.6 * v, { pan: o.pan, send: o.send ?? 0.12 }); }

  // --- free-form layers for effects
  tone(t, { type = 'sine', f, f2 = 0, slide = 0, a = 0.004, hold = 0, d = 0.2, g = 0.3, lp, lp2, q = 0.8, hp, bp, sat, pan = 0, send = 0.1, det = 0, fm, vib }) {
    const x = this.buf(a + hold + d + 0.02); this.wave(x, type, f, type === 'sine' ? 1.41 : 1.1, { f2, slide: slide || a + hold + d, cents: det, vib: vib?.[0], depth: vib?.[1], late: vib?.[2] ?? 0, fm }); this.finish(x, t, { a, hold, d, g: g * 0.75, lp, lp2, q, hp, bp, sat, pan, send });
  }
  noise(t, { colour = 'white', type = 'band', f = 1000, f2 = 0, slide = 0, a = 0.003, hold = 0, d = 0.2, g = 0.3, q = 0.8, hp, sat, pan = 0, send = 0.1, am }) {
    const x = this.buf(a + hold + d + 0.02); this.hiss(x, colour, 1); this.filt(x, type, f, { f2, slide: slide || a + hold + d, q });
    if (am) { const n = x.length; let p = 0; for (let i = 0; i < n; i++) { p += TAU * (am[0] + ((am[1] || am[0]) - am[0]) * i / n) / this.rate; x[i] *= 0.5 + 0.5 * Math.sin(p); } }
    this.finish(x, t, { a, hold, d, g, hp, sat, pan, send });
  }
  // --- destruction, heard through one's own hull. Five layers, each with its own place in time and pitch. A phone plays nothing under 200 Hz,
  // so the sub is driven until its overtones carry it, and 'punch' puts the weight again between 200 and 900.
  crack(t, g, { pan = 0, f = 2600 } = {}) { const x = this.buf(0.09), n = x.length, r = this.rate; this.hiss(x, 'white', 1.6); this.filt(x, 'high', 700, { q: 0.7 }); for (let i = 0; i < n; i++) x[i] *= i < 0.005 * r ? 1 : 0.6 * Math.exp(-(i / r - 0.005) / 0.014); for (let i = 0; i < 8; i++) x[i] += (i & 1 ? -1 : 1) * (1.4 - i * 0.16); this.sat(x, 2.4); this.put(x, t, g * 2.6, { pan, send: 0.2 }); this.noise(t + 0.002, { f, f2: f * 0.32, a: 0.001, d: 0.09, g: g * 0.9, q: 0.5, sat: 2.5, pan, send: 0.25 }); }
  sub(t, g, d, { f = 92, f2 = 35 } = {}) { this.tone(t, { f, f2, slide: Math.min(0.5, d * 0.45), a: 0.003, d, g: g * 1.5, sat: 3.2, send: 0.03 }); }
  punch(t, g, d, { f = 560, pan = 0 } = {}) {
    this.tone(t, { type: 'triangle', f, f2: f * 0.36, slide: 0.09, a: 0.001, d: d * 0.6, g: g * 1.1, sat: 3.5, pan, send: 0.12 }); this.tone(t, { type: 'sawtooth', f: f * 0.5, f2: f * 0.19, slide: 0.16, a: 0.002, d, g: g * 0.6, lp: 1500, lp2: 420, sat: 3, pan: -pan, send: 0.12 });
    for (const p of this.mono ? [0] : [-0.4, 0.4]) this.noise(t, { colour: 'pink', f: 820, f2: 270, a: 0.001, d: d * 1.1, g: g * (this.mono ? 1.5 : 1.1), q: 0.45, sat: 4, pan: p, send: 0.22 });
  }
  /** plate tearing: a groan whose grip slips faster and then slower, a scream above it, and the frame ringing out of tune with itself */
  torn(t, g, d, { m = 64, pan = 0 } = {}) { const w = 0.9 + this.r() * 0.2; this.strain(t, m, d, g * 4, { r0: 150 * w, r1: 38 * w, up: 0.62, peak: 0.12, pan, send: 0.3 }); this.noise(t, { f: 1900 * w, f2: 620, slide: d * 0.8, a: 0.008, d: d * 1.5, g: g * 1.7, q: 5, sat: 2, am: [83 * w, 19], pan: -pan, send: 0.3 }); for (const [k, v] of [[0, 1], [3.4, 0.8], [7.7, 0.6]]) this.modal(t + this.r() * 0.02, Math.round(m - 7 + k + this.r() * 2), 1, g * v * 2, { kind: 'hull', pan: this.r() - 0.5, send: 0.35 }); }
  /** what is left of it comes down on us */
  debris(t, d, n, g) { for (let i = 0; i < n; i++) { const u = this.r() ** 1.8, at = t + u * d, v = 2.6 * g * (1 - 0.6 * u) * (0.35 + 0.65 * this.r()), pan = this.r() * 1.6 - 0.8; this.modal(at, 62 + (this.r() * 9 | 0) * 3, 0.2, v, { kind: this.r() < 0.6 ? 'hull' : 'wood', pan, send: 0.2 }); this.noise(at, { f: 900 + this.r() * 2600, a: 0.0008, d: 0.012 + 0.03 * this.r(), g: v * 0.9, q: 1.4, pan, send: 0.2 }); } }
  /** their carrier, coming apart */
  breakup(t, d, g, notes = [659, 880]) { let at = 0, i = 0; while (at < d) { const u = at / d, on = 0.018 + 0.075 * this.r() * (1 - u), f = notes[i++ % notes.length] * (1 - 0.22 * u * u), v = 3 * g * (1 - 0.6 * u), pan = this.r() - 0.5; this.tone(t + at, { type: 'square', f, f2: f * (0.9 + 0.13 * this.r()), a: 0.001, hold: on, d: 0.004, g: v * 0.55, bp: 1500, q: 0.9, sat: 2.5, pan, send: 0.2 }); this.noise(t + at + on * this.r(), { f: 1600 + 1200 * this.r(), a: 0.001, hold: on * 0.6, d: 0.02, g: v * 0.6, q: 1.1, pan: -pan, send: 0.2 }); at += on + 0.02 + 0.13 * this.r() * (0.3 + u); } }
  finish(x, t, { a, hold, d, g, lp, lp2, q, hp, bp, sat, pan, send }) { if (lp) this.filt(x, 'low', lp, { f2: lp2 || 0, q }); if (bp) this.filt(x, 'band', bp, { q }); if (sat) this.sat(x, sat); if (hp) this.filt(x, 'high', hp, { q: 0.7 }); if (hold) this.ahr(x, a, hold, d); else this.fall(x, a, d); this.put(x, t, g, { pan, send }); }
  string(t, m, { ring = 0.6, bright = 0.5, g = 0.4, rate = 1, rate2 = 0, slide = 0.2, pan = 0, send = 0.12 }) { // a pluck whose pitch bends
    const b = pluckOf(this.rate, m, ring, bright), x = this.buf(b.length / this.rate / Math.min(rate, rate2 || rate) + 0.01), k = rate2 ? Math.log(rate2 / rate) : 0, sl = slide * this.rate; let p = 0; for (let i = 0; i < x.length; i++) { const j = p | 0; if (j + 1 >= b.length) break; x[i] = b[j] + (b[j + 1] - b[j]) * (p - j); p += k ? rate * Math.exp(k * Math.min(1, i / sl)) : rate; } this.put(x, t, g, { pan, send });
  }

  /** The room, once, on everything together: eight delays that feed each other. 'deep' is the dark between two stars, 'hull' a steel box. */
  * room(kind) {
    if (!this.S) return; const { S, L, R, len, rate, mono, loop } = this, [rt, damp, size, g0] = kind === 'hull' ? [0.75, 2600, 0.45, 0.5] : [2.9, 3000, 1, 0.34], N = 8, D = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0709, 0.0823].map(s => Math.round(s * size * rate)), B = D.map(n => new Float32Array(n)), P = new Int32Array(N), Y = new Float32Array(N), G = D.map(n => 10 ** (-3 * n / (rt * rate))), c = 1 - Math.exp(-TAU * damp / rate), hc = 1 - Math.exp(-TAU * 130 / rate);
    const A = [0.0051, 0.0127].map(s => new Float32Array(Math.round(s * rate))); let p0 = 0, p1 = 0, hl = 0, hr = 0; const pre = loop ? Math.min(len, Math.round(rt * 0.9 * rate)) : 0;
    for (let i = -pre; i < len; i++) {
      let x = S[i < 0 ? i + len : i]; let z = A[0][p0], y = z - 0.6 * x; A[0][p0] = x + 0.6 * y; if (++p0 === A[0].length) p0 = 0; x = y; z = A[1][p1]; y = z - 0.6 * x; A[1][p1] = x + 0.6 * y; if (++p1 === A[1].length) p1 = 0; x = y;
      let sum = 0, l = 0, r = 0; for (let k = 0; k < N; k++) { const v = B[k][P[k]] * G[k]; Y[k] += c * (v - Y[k]); sum += Y[k]; if (k & 1) r += k & 2 ? -Y[k] : Y[k]; else l += k & 2 ? -Y[k] : Y[k]; }
      sum *= 2 / N; for (let k = 0; k < N; k++) { B[k][P[k]] = Y[k] - sum + (k & 1 ? -x : x); if (++P[k] === D[k]) P[k] = 0; }
      if (i >= 0) { hl += hc * (l - hl); hr += hc * (r - hr); if (mono) L[i] += (l - hl + r - hr) * 0.5 * g0; else { L[i] += (l - hl) * g0; R[i] += (r - hr) * g0; } } if (!(i & 8191)) yield;
    }
  }
}

/** Render a piece of the score. Yields often, so the page itself can do the work in small slices where there is no Worker. */
export function* renderPiece(def) {
  const rate = def.rate ?? 16000, spb = 60 / def.bpm, loop = def.loop !== false, total = def.beats * spb, len = Math.round((total + (loop ? 0 : 3.6)) * rate), r = rng(def.seed ?? 5), still = { tick: 1, air: 1, drone: 1, pad: 1, ice: 1, arc: 1, stone: 1, endless: 1, breath: 1, held: 1 }, k = new Kit(rate, len, { loop, wet: def.wet ?? 0.5, seed: (def.seed ?? 5) * 100 });
  for (const n of def.notes) { let t = n.t * spb; if (loop) t = ((t % total) + total) % total; const s = still[n.i]; k[n.i](Math.max(0, t + (s ? 0 : (r() - 0.5) * 0.012)), n.m, n.d * spb, n.v * (s ? 1 : 0.94 + r() * 0.12), n.o ?? {}); yield; }
  yield* k.room(def.space); if (!loop && !def.cut) { const n = rate * 0.8 | 0; for (const d of [k.L, k.R]) for (let x = 0; x < n; x++) d[len - 1 - x] *= x / n; }
  if (def.cut) { const c = Math.round(def.cut * spb * rate); for (const d of [k.L, k.R]) for (let x = 0; x < len - c; x++) d[c + x] *= x < 90 ? 1 - x / 90 : 0; } // stopped dead, room and all
  return { rate, data: [k.L, k.R] };
}
/** Render one effect. def: {len, ch, space, wet, drive, fade, make(k)}; fade = seconds of fade-out at the end */
export function* renderEffect(def) {
  const rate = def.rate ?? 24000, k = new Kit(rate, Math.ceil(def.len * rate), { wet: def.wet ?? 0.4, seed: def.seed ?? 3, mono: (def.ch ?? 1) === 1 }); def.make(k); yield; yield* k.room(def.space ?? 'hull');
  let top = 0; if (def.drive) for (const d of k.mono ? [k.L] : [k.L, k.R]) for (let x = 0; x < d.length; x++) top = Math.max(top, Math.abs(d[x])); // driven from its own peak, so that the blow stays on top of the roar
  const out = k.mono ? [k.L] : [k.L, k.R], n = Math.min(k.len, rate * (def.fade ?? 0.03) | 0); for (const d of out) { if (def.drive) { for (let x = 0; x < d.length; x++) d[x] /= top || 1; k.sat(d, def.drive); } for (let x = 0; x < n; x++) d[k.len - 1 - x] *= x / n; } return { rate, data: out };
}
export function drain(gen) { let r; do r = gen.next(); while (!r.done); return r.value; }
