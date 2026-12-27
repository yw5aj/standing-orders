// Instruments and render helpers. Runs inside an OfflineAudioContext; nothing here plays live.
// The game only ever plays finished buffers, so the live graph stays tiny on phones.

export const MUSIC_RATE = 24000; // nothing in the score lives above ~9 kHz; saves memory and render time
export const SFX_RATE = 32000;

export const hz = m => 440 * 2 ** ((m - 69) / 12);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- cooperative scheduling ------------------------------------------------
// Behind the title: come straight back after other work. During a match: leave a real gap, the game needs the thread more.
export const tempo = { gentle: false };
const wake = []; let port = null;
function nap() {
  if (tempo.gentle || typeof MessageChannel === 'undefined') return new Promise(r => setTimeout(r, 1));
  if (!port) { const c = new MessageChannel(); c.port1.onmessage = () => wake.shift()?.(); port = c.port2; }
  return new Promise(r => { wake.push(r); port.postMessage(0); });
}
let sliceStart = 0;
export const stats = { worst: 0, where: '' }; // longest main-thread stretch, read by the test tool
export async function breathe(budget = 8) {
  if (performance.now() - sliceStart > budget) { await nap(); sliceStart = performance.now(); }
}
export async function freshSlice() { await nap(); sliceStart = performance.now(); }
export function mark(where) {
  const d = performance.now() - sliceStart;
  if (d > stats.worst) { stats.worst = d; stats.where = where; }
}

// --- shared raw material ---------------------------------------------------
const cache = new Map();
export function clearCache() { cache.clear(); }
function mono(rate, n, fill) {
  const b = new AudioBuffer({ length: n, sampleRate: rate, numberOfChannels: 1 });
  fill(b.getChannelData(0));
  return b;
}
function cached(key, make) {
  let v = cache.get(key);
  if (!v) cache.set(key, v = make());
  return v;
}

function noiseBuffer(rate, colour) {
  return cached(`noise/${rate}/${colour}`, () => mono(rate, rate * 3, d => {
    const r = rng(colour === 'pink' ? 11 : 7);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = r() * 2 - 1;
      if (colour === 'pink') {
        b0 = 0.997 * b0 + 0.029591 * w; b1 = 0.985 * b1 + 0.032534 * w; b2 = 0.95 * b2 + 0.048056 * w;
        d[i] = (b0 + b1 + b2 + 0.05 * w) * 2.2;
      } else d[i] = w * 0.6;
    }
  }));
}

/** The two rooms. Built in pauses, then kept. Loading an impulse is one uninterruptible step for the browser, so the long one is handed
 *  over in two pieces, the second on a delay: the same sound. The scale is the one the node would apply itself (Web Audio spec, 'normalize'). */
async function impulse(rate, kind) {
  const key = `ir/${rate}/${kind}`; if (cache.has(key)) return cache.get(key);
  // 'ice': long and dark, the crevasse. 'hull': short, boxy.
  const [len, rt, dark, pre] = kind === 'hull' ? [0.9, 0.8, 2600, 0.006] : [2.7, 2.9, 3400, 0.028];
  const n = Math.floor(rate * len), step = Math.ceil(rate * 1.36), parts = []; let e = 0;
  for (let at = 0; at < n; at += step) parts.push({ b: new AudioBuffer({ length: Math.min(step, n - at), sampleRate: rate, numberOfChannels: 2 }), at: at / rate });
  for (let ch = 0; ch < 2; ch++) {
    const r = rng(100 + ch), p = Math.floor(pre * rate); let y = 0, z = 0, c = 0, env = 0; const fall = Math.exp(-6.9 / (rt * rate));
    parts.forEach(q => { q.d = q.b.getChannelData(ch); });
    for (let i = p; i < n; i++) {
      const x = i / n, t = (i - p) / rate;
      if (!((i - p) & 31)) { c = 1 - Math.exp(-2 * Math.PI * dark * (1 - 0.8 * Math.sqrt(x)) / rate); env = Math.exp(-6.9 * t / rt); }
      y += c * ((r() * 2 - 1) - y); z += 0.035 * (y - z); // takes the mud out below ~130 Hz
      const v = (y - z) * env * Math.min(1, t / 0.012) * Math.min(1, (1 - x) * 12); env *= fall; e += v * v;
      const k = i < step ? 0 : 1; parts[k].d[i - k * step] = v;
      if (!(i & 4095)) { mark('ir'); await breathe(4); }
    }
  }
  const scale = 0.00125 / Math.sqrt(e / (2 * n)) * 44100 / rate;
  for (const q of parts) { for (let ch = 0; ch < 2; ch++) { const d = q.b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= scale; } delete q.d; mark('ir'); await breathe(4); }
  cache.set(key, parts); return parts;
}
/** connect a room between two nodes, a piece at a time */
async function room(c, kind, from, to) {
  for (const p of await impulse(c.sampleRate, kind)) {
    await freshSlice(); const v = c.createConvolver(); v.normalize = false; v.buffer = p.b; let s = from;
    if (p.at) { const d = c.createDelay(p.at + 0.1); d.delayTime.value = p.at; s.connect(d); s = d; }
    s.connect(v); v.connect(to); mark('room');
  }
  await freshSlice();
}

// Plucked string. ring = seconds to fall 60 dB, bright 0..1.
function pluckBuffer(rate, m, ring, bright) {
  return cached(`pluck/${rate}/${m}/${ring}/${bright}`, () => {
    const f = hz(m), P = rate / f, damp = 0.5, N = Math.floor(P - damp - 0.1), frac = P - damp - N;
    const ap = (1 - frac) / (1 + frac), loss = 10 ** (-3 / (ring * f));
    const n = Math.floor(rate * Math.min(ring * 0.75, 3.2));
    return mono(rate, n, d => {
      const r = rng(m * 31 + 5), line = new Float32Array(N), exc = new Float32Array(N);
      let lp = 0;
      for (let i = 0; i < N; i++) { lp += (0.12 + 0.8 * bright) * ((r() * 2 - 1) - lp); exc[i] = lp; }
      const pick = Math.max(1, Math.floor(N * 0.19));
      let mean = 0;
      for (let i = 0; i < N; i++) { line[i] = exc[i] - exc[(i + pick) % N]; mean += line[i]; }
      mean /= N;
      for (let i = 0; i < N; i++) line[i] -= mean;
      let p = 0, x1 = 0, a1 = 0, y1 = 0, pk = 0;
      for (let i = 0; i < n; i++) {
        const x = line[p];
        const avg = loss * 0.5 * (x + x1); x1 = x;
        const y = ap * avg + a1 - ap * y1; a1 = avg; y1 = y;
        line[p] = y; if (++p === N) p = 0;
        const fade = i < 24 ? i / 24 : i > n - 900 ? (n - i) / 900 : 1;
        d[i] = x * fade; const q = Math.abs(d[i]); if (q > pk) pk = q;
      }
      for (let i = 0; i < n; i++) d[i] *= 0.8 / pk;
    });
  });
}

// Sum of decaying partials: felt piano, marimba-like drops, bells, hull metal.
const MODES = {
  felt: { p: Array.from({ length: 9 }, (_, i) => [(i + 1) * Math.sqrt(1 + 0.0006 * (i + 1) ** 2), 1 / (i + 1) ** 1.45, 2.6 / (1 + 0.5 * i)]), len: 3.2, att: 0.005 },
  drop: { p: [[1, 1, 0.9], [2.0, 0.22, 0.6], [3.98, 0.2, 0.22], [9.2, 0.07, 0.07]], len: 1.6, att: 0.003 },
  bell: { p: [[0.5, 0.35, 3.4], [1, 1, 2.8], [1.19, 0.32, 1.9], [2, 0.5, 1.5], [2.74, 0.24, 0.9], [4.1, 0.1, 0.45]], len: 3.4, att: 0.003 },
  hull: { p: [[1, 1, 0.8], [1.51, 0.7, 0.62], [2.17, 0.62, 0.45], [2.93, 0.42, 0.3], [3.61, 0.3, 0.22], [5.13, 0.14, 0.12]], len: 1.3, att: 0.002 },
};
function modalBuffer(rate, kind, m) {
  return cached(`modal/${rate}/${kind}/${m}`, () => {
    const { p, len, att } = MODES[kind], n = Math.floor(rate * len), f = hz(m);
    return mono(rate, n, d => {
      for (const [ratio, amp, rt] of p) {
        if (f * ratio > rate * 0.42) continue;
        const T = rt * Math.min(1.5, Math.sqrt(400 / f) * 0.6 + 0.5);
        const w = 2 * Math.PI * f * ratio / rate, dec = 10 ** (-3 / (T * rate)), c = 2 * Math.cos(w) * dec, dd = dec * dec;
        let y1 = 0, y2 = -amp * Math.sin(w) / dec; // resonator, no trig in the loop
        for (let i = 0; i < n; i++) { const y = c * y1 - dd * y2; y2 = y1; y1 = y; d[i] += y; }
      }
      const a = att * rate; let pk = 0;
      for (let i = 0; i < n; i++) { if (i < a) d[i] *= i / a; if (i > n - 800) d[i] *= (n - i) / 800; pk = Math.max(pk, Math.abs(d[i])); }
      for (let i = 0; i < n; i++) d[i] *= 0.8 / pk;
    });
  });
}

const REED = new Float32Array([0, 1, 0.62, 0.5, 0.34, 0.26, 0.15, 0.12, 0.06, 0.04]);
const satCurve = amt => cached(`sat/${amt}`, () => {
  const c = new Float32Array(513);
  for (let i = 0; i < 513; i++) c[i] = Math.tanh((i / 256 - 1) * amt) / Math.tanh(amt);
  return c;
});

// --- the kit: one per offline render --------------------------------------
export class Kit {
  constructor(c, { space = 'ice', wet = 1, seed = 1, drive = 0, split = false } = {}) {
    this.c = c; this.r = rng(seed); this.space = space; this.wet = wet;
    let end = c.destination;
    if (drive) { const w = c.createWaveShaper(); w.curve = satCurve(drive); w.connect(end); end = w; }
    this.out = c.createGain(); this.out.connect(end);
    this.send = c.createGain(); this.send.gain.value = wet; this.end = end;
    if (split) { // four channels: dry left and right, then what goes to the room; the room is added once, to the finished piece
      this.out.disconnect(); const m = c.createChannelMerger(4); m.connect(c.destination);
      [this.out, this.send].forEach((g, i) => { g.channelCount = 2; g.channelCountMode = 'explicit'; const s = c.createChannelSplitter(2); g.connect(s); s.connect(m, 0, i * 2); s.connect(m, 1, i * 2 + 1); });
    }
  }
  async open() { if (this.wet > 0) await room(this.c, this.space, this.send, this.end); return this; }
  gain(v = 0) { const g = this.c.createGain(); g.gain.value = v; return g; }
  filter(type, f, q = 0.7, g = 0) {
    const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(f, this.c.sampleRate * 0.45); b.Q.value = q; b.gain.value = g; return b;
  }
  osc(type, f, t, end, cents = 0) {
    const o = this.c.createOscillator();
    if (type === 'reed') o.setPeriodicWave(this.reedWave ??= this.c.createPeriodicWave(new Float32Array(REED.length), REED));
    else o.type = type;
    o.frequency.value = f; o.detune.value = cents; o.start(Math.max(0, t)); o.stop(end); return o;
  }
  buf(b, t, rate = 1, loop = false, end = 0) {
    const s = this.c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.loop = loop;
    s.start(Math.max(0, t), loop ? this.r() * 2 : 0); if (end) s.stop(end); return s;
  }
  // route a finished voice to dry + reverb, with pan
  place(node, pan = 0, send = 0.3) {
    let n = node;
    if (pan) { n = this.c.createStereoPanner(); n.pan.value = pan; node.connect(n); }
    n.connect(this.out);
    if (send > 0) { const s = this.gain(send); n.connect(s); s.connect(this.send); }
  }
  chain(...n) { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; }
  // attack / hold / release, all click-free
  ahr(p, t, a, hold, r, peak) {
    p.setValueAtTime(0, Math.max(0, t)); p.linearRampToValueAtTime(peak, t + a);
    p.setValueAtTime(peak, t + a + hold); p.setTargetAtTime(0, t + a + hold, r / 5);
    p.linearRampToValueAtTime(0, t + a + hold + r + 0.02);
    return t + a + hold + r + 0.03;
  }
  decay(p, t, a, d, peak) {
    p.setValueAtTime(0, Math.max(0, t)); p.linearRampToValueAtTime(peak, t + a);
    p.exponentialRampToValueAtTime(peak * 0.001, t + a + d); p.linearRampToValueAtTime(0, t + a + d + 0.01);
    return t + a + d + 0.02;
  }
  vibrato(targets, t, end, rate, cents, delay) {
    const l = this.osc('sine', rate, t, end), g = this.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0, t + delay); g.gain.linearRampToValueAtTime(cents, t + delay + 0.7);
    l.connect(g); for (const o of targets) g.connect(o.detune);
  }

  // ---- sustained instruments: (t, midi, seconds, velocity, opts)
  glass(t, m, dur, v, o) { // Ebb's lead: bowed ice
    const f = hz(m), a = Math.min(0.07, dur * 0.3), g = this.gain(), end = this.ahr(g.gain, t, a, Math.max(0, dur - a - 0.05), o.rel ?? 0.9, 0.3 * v);
    const s = [this.osc('sine', f, t, end), this.osc('sine', f * 2, t, end, 3), this.osc('sine', f * 3, t, end, -4), this.osc('triangle', f, t, end, 5)];
    [1, 0.26, 0.1, 0.35].forEach((x, i) => { const k = this.gain(x); s[i].connect(k); k.connect(g); });
    this.vibrato(s, t, end, 4.6, 9, 0.45);
    const n = this.buf(noiseBuffer(this.c.sampleRate, 'white'), t, 1, true, end), nf = this.filter('bandpass', f * 2, 9), ng = this.gain(0.10);
    this.chain(n, nf, ng, g);
    this.place(g, o.pan, o.send ?? 0.55);
    this.modal(t, m, dur, v * 0.32, { ...o, kind: 'drop', send: 0.4 });
  }
  voice(t, m, dur, v, o) { // wordless, close to "oh"
    const f = hz(m), g = this.gain(), end = this.ahr(g.gain, t, Math.min(0.35, dur * 0.35), Math.max(0, dur * 0.65), o.rel ?? 0.8, 0.5 * v);
    const s = [this.osc('sawtooth', f, t, end, -6), this.osc('sawtooth', f, t, end, 7)], mix = this.gain(0.5);
    s.forEach(x => x.connect(mix));
    this.vibrato(s, t, end, 5.1, 16, 0.4);
    for (const [ff, q, a] of [[Math.max(430, f), 5, 1], [860, 7, 0.55], [2450, 9, 0.13], [260, 2, 0.35]]) { const b = this.filter('bandpass', ff, q), k = this.gain(a); this.chain(mix, b, k, g); }
    const n = this.buf(noiseBuffer(this.c.sampleRate, 'pink'), t, 1, true, end), k = this.gain(0.06); this.chain(n, this.filter('bandpass', 1500, 1), k, g);
    this.place(g, o.pan, o.send ?? 0.6);
  }
  bow(t, m, dur, v, o) { // Wane's cello
    const f = hz(m), a = o.att ?? Math.min(0.16, dur * 0.35), g = this.gain(), end = this.ahr(g.gain, t, a, Math.max(0, dur - a), o.rel ?? 0.35, 0.34 * v);
    const s = [this.osc('sawtooth', f, t, end, -3), this.osc('sawtooth', f, t, end, 4)], mix = this.gain(0.5);
    s.forEach(x => x.connect(mix));
    const lp = this.filter('lowpass', Math.min(2600, f * 6), 0.5);
    lp.frequency.setValueAtTime(f * 2.2, Math.max(0, t)); lp.frequency.linearRampToValueAtTime(Math.min(2700, f * 6), t + a + 0.12);
    this.chain(mix, lp, this.filter('peaking', 290, 2, 5), this.filter('peaking', 720, 2, 4), this.filter('peaking', 1350, 2.5, 4), this.filter('highpass', 110, 0.6), g);
    this.vibrato(s, t, end, 5.4, 13, 0.35);
    const n = this.buf(noiseBuffer(this.c.sampleRate, 'white'), t, 1, true, end), k = this.gain(0.05); this.chain(n, this.filter('bandpass', 1900, 1.2), k, g);
    this.place(g, o.pan, o.send ?? 0.35);
  }
  reed(t, m, dur, v, o) { // harmonium
    const f = hz(m), g = this.gain(), end = this.ahr(g.gain, t, Math.min(0.4, dur * 0.3), Math.max(0, dur - 0.4), 0.5, 0.17 * v);
    const s = [this.osc('reed', f, t, end, -5), this.osc('reed', f, t, end, 5)], lp = this.filter('lowpass', 1700, 0.5);
    s.forEach(x => x.connect(lp)); this.chain(lp, this.filter('highpass', 120, 0.5), g);
    this.place(g, o.pan, o.send ?? 0.3);
  }
  pad(t, m, dur, v, o) { // swells in, swells out: one breath
    const f = hz(m), g = this.gain(), end = t + dur + 0.1, p = g.gain;
    p.setValueAtTime(0, Math.max(0, t)); p.linearRampToValueAtTime(0.12 * v, t + dur * 0.55); p.linearRampToValueAtTime(0, t + dur);
    const lp = this.filter('lowpass', 500, 0.8);
    lp.frequency.setValueAtTime(420, Math.max(0, t)); lp.frequency.linearRampToValueAtTime(o.open ?? 1500, t + dur * 0.55); lp.frequency.linearRampToValueAtTime(420, t + dur);
    for (const c of [-8, 7]) this.osc('sawtooth', f, t, end, c + this.r() * 3).connect(lp);
    this.chain(lp, this.filter('highpass', 130, 0.5), g); this.place(g, o.pan, o.send ?? 0.6);
  }
  horn(t, m, dur, v, o) { // battle voice; has its weight at 300-1200 Hz, so phones can say it
    const f = hz(m), a = 0.045, g = this.gain(), end = this.ahr(g.gain, t, a, Math.max(0, dur - a), 0.22, 0.3 * v);
    const lp = this.filter('lowpass', 500, 0.9);
    lp.frequency.setValueAtTime(f * 1.5, Math.max(0, t)); lp.frequency.linearRampToValueAtTime(Math.min(2400, f * 5.5), t + 0.09); lp.frequency.setTargetAtTime(Math.min(1500, f * 3.4), t + 0.12, 0.25);
    for (const c of [-9, 1, 8]) { const x = this.gain(0.36); this.chain(this.osc('sawtooth', f, t, end, c), x, lp); }
    this.chain(lp, this.filter('peaking', 640, 1.2, 4), this.filter('highpass', 140, 0.5), g);
    this.place(g, o.pan, o.send ?? 0.3);
  }
  drone(t, m, dur, v, o) { // partials drift separately; the upper ones carry it on small speakers
    const f = hz(m), end = t + dur + 0.1, g = this.gain(), p = g.gain, e = Math.min(2, dur * 0.25);
    p.setValueAtTime(0, Math.max(0, t)); p.linearRampToValueAtTime(0.16 * v, t + e); p.setValueAtTime(0.16 * v, t + dur - e); p.linearRampToValueAtTime(0, t + dur);
    [1, 2, 3, 4, 6, 8].forEach((k, i) => {
      const a = [0.45, 0.7, 0.65, 0.5, 0.32, 0.16][i], x = this.gain(a * 0.6), l = this.osc('sine', 0.07 + this.r() * 0.16, t, end), lg = this.gain(a * 0.4);
      this.chain(l, lg); lg.connect(x.gain); this.chain(this.osc('sine', f * k, t, end, (this.r() - 0.5) * 7), x, g);
    });
    this.place(g, o.pan, o.send ?? 0.3);
  }
  air(t, m, dur, v, o) { // tide breathing, or wind over a hull; m unused
    const g = this.gain(), end = t + dur + 0.05, f = this.filter('bandpass', o.f0 ?? 450, o.q ?? 0.9);
    g.gain.setValueAtTime(0, Math.max(0, t)); g.gain.linearRampToValueAtTime(0.3 * v, t + dur * (o.peak ?? 0.5)); g.gain.linearRampToValueAtTime(0, t + dur);
    f.frequency.setValueAtTime(o.f0 ?? 450, Math.max(0, t)); f.frequency.linearRampToValueAtTime(o.f1 ?? 1300, t + dur * (o.peak ?? 0.5)); f.frequency.linearRampToValueAtTime(o.f0 ?? 450, t + dur);
    this.chain(this.buf(noiseBuffer(this.c.sampleRate, 'pink'), t, 1, true, end), f, g); this.place(g, o.pan, o.send ?? 0.3);
  }

  // ---- struck instruments (buffers computed once per pitch)
  modal(t, m, dur, v, o) {
    const g = this.gain(v * 0.5); this.buf(modalBuffer(this.c.sampleRate, o.kind, m), t).connect(g);
    this.place(g, o.pan, o.send ?? 0.35);
  }
  felt(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'felt' }); }
  drop(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'drop' }); }
  bell(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'bell' }); }
  hull(t, m, d, v, o) { this.modal(t, m, d, v, { ...o, kind: 'hull' }); }
  pluck(t, m, dur, v, o) {
    const g = this.gain(v * 0.5), b = pluckBuffer(this.c.sampleRate, m, o.ring ?? 1.6, o.bright ?? 0.4);
    if (o.damp) { g.gain.setValueAtTime(v * 0.5, t + dur); g.gain.setTargetAtTime(0, t + dur, 0.04); }
    this.chain(this.buf(b, t), this.filter('peaking', 520, 1, 3), g); this.place(g, o.pan, o.send ?? 0.25);
  }
  pulse(t, m, dur, v, o) { // short, dark, pitched: tension ostinato
    const f = hz(m), g = this.gain(), end = this.decay(g.gain, t, 0.008, o.len ?? 0.34, 0.42 * v), lp = this.filter('lowpass', 900, 2);
    lp.frequency.setValueAtTime((o.cut ?? 1300) * 1.5, Math.max(0, t)); lp.frequency.exponentialRampToValueAtTime(420, t + 0.22);
    this.osc('sawtooth', f, t, end, 5).connect(lp); this.osc('sawtooth', f * 2, t, end, -3).connect(lp); this.osc('square', f, t, end, -6).connect(lp);
    lp.connect(g); this.place(g, o.pan, o.send ?? 0.15);
  }
  tom(t, m, dur, v, o) {
    const f = hz(m), g = this.gain(), end = this.decay(g.gain, t, 0.004, o.len ?? 0.42, 0.8 * v), s = this.osc('sine', f, t, end), k = this.osc('triangle', f * 2.02, t, end), kg = this.gain(0.4);
    for (const [x, q] of [[s, 1], [k, 2.02]]) { x.frequency.setValueAtTime(f * q * 2.1, Math.max(0, t)); x.frequency.exponentialRampToValueAtTime(f * q, t + 0.07); }
    s.connect(g); this.chain(k, kg, g);
    const n = this.gain(), ne = this.decay(n.gain, t, 0.002, 0.09, 0.55 * v); this.chain(this.buf(noiseBuffer(this.c.sampleRate, 'white'), t, 1, true, ne), this.filter('bandpass', 620, 0.8), n);
    this.place(g, o.pan, o.send ?? 0.2); this.place(n, o.pan, o.send ?? 0.2);
  }
  tick(t, m, dur, v, o) { // m sets the band, not a pitch
    const g = this.gain(), end = this.decay(g.gain, t, 0.002, o.len ?? 0.045, 0.6 * v);
    this.chain(this.buf(noiseBuffer(this.c.sampleRate, 'white'), t, 1, true, end), this.filter('bandpass', hz(m), o.q ?? 3), g); this.place(g, o.pan, o.send ?? 0.12);
  }

  // ---- free-form layers for effects
  tone(t, { type = 'sine', f, f2, slide, a = 0.004, hold = 0, d = 0.2, g = 0.3, lp, lp2, q = 0.8, hp, bp, sat, pan = 0, send = 0.1, det = 0, fm, vib }) {
    const amp = this.gain(), end = hold ? this.ahr(amp.gain, t, a, hold, d, g) : this.decay(amp.gain, t, a, d, g), o = this.osc(type, f, t, end, det);
    if (f2) { o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + (slide ?? a + hold + d)); }
    if (fm) { const mo = this.osc('sine', f * fm[0], t, end), mg = this.gain(); mg.gain.setValueAtTime(f * fm[1], t); mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f * fm[1] * 0.02), t + (fm[2] ?? d)); mo.connect(mg); mg.connect(o.frequency); }
    if (vib) this.vibrato([o], t, end, vib[0], vib[1], vib[2] ?? 0);
    this.shape(o, amp, t, end, { lp, lp2, q, hp, bp, sat, pan, send });
  }
  noise(t, { colour = 'white', type = 'bandpass', f = 1000, f2, slide, a = 0.003, hold = 0, d = 0.2, g = 0.3, q = 0.8, hp, sat, pan = 0, send = 0.1, am }) {
    const amp = this.gain(), end = hold ? this.ahr(amp.gain, t, a, hold, d, g) : this.decay(amp.gain, t, a, d, g), n = this.buf(noiseBuffer(this.c.sampleRate, colour), t, 1, true, end), b = this.filter(type, f, q);
    if (f2) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + (slide ?? a + hold + d)); }
    let x = this.chain(n, b);
    if (am) { const v = this.gain(0.5), l = this.osc('sine', am[0], t, end), lg = this.gain(0.5); if (am[1]) { l.frequency.setValueAtTime(am[0], t); l.frequency.linearRampToValueAtTime(am[1], end); } this.chain(l, lg); lg.connect(v.gain); x = this.chain(x, v); }
    this.shape(x, amp, t, end, { hp, sat, pan, send });
  }
  shape(src, amp, t, end, { lp, lp2, q, hp, bp, sat, pan, send }) {
    let x = src;
    if (lp) { const b = this.filter('lowpass', lp, q); if (lp2) { b.frequency.setValueAtTime(lp, t); b.frequency.exponentialRampToValueAtTime(lp2, end); } x = this.chain(x, b); }
    if (bp) x = this.chain(x, this.filter('bandpass', bp, q));
    if (sat) { const w = this.c.createWaveShaper(); w.curve = satCurve(sat); x = this.chain(x, w); }
    if (hp) x = this.chain(x, this.filter('highpass', hp, 0.7));
    x.connect(amp); this.place(amp, pan, send);
  }
  string(t, m, { ring = 0.6, bright = 0.5, g = 0.4, rate = 1, rate2, slide = 0.2, pan = 0, send = 0.12, hp, lp }) { // pluck with a pitch bend
    const s = this.buf(pluckBuffer(this.c.sampleRate, m, ring, bright), t, rate); if (rate2) { s.playbackRate.setValueAtTime(rate, t); s.playbackRate.exponentialRampToValueAtTime(rate2, t + slide); }
    this.shape(s, this.gain(g), t, t + 1, { hp, lp, q: 0.7, pan, send });
  }
}

const NEEDS = { felt: 'felt', drop: 'drop', bell: 'bell', hull: 'hull', glass: 'drop' };
async function warm(rate, n) { // compute the buffers a note will need, with pauses between
  if (NEEDS[n.i]) modalBuffer(rate, NEEDS[n.i], n.m);
  else if (n.i === 'pluck') pluckBuffer(rate, n.m, n.o.ring ?? 1.6, n.o.bright ?? 0.4);
  mark('warm ' + n.i);
  await breathe();
}

export async function warmShared(rate) {
  await freshSlice(); noiseBuffer(rate, 'white'); mark('noise'); await breathe(); noiseBuffer(rate, 'pink'); mark('noise'); await breathe();
  await impulse(rate, 'ice'); await impulse(rate, 'hull');
}

/** Render a piece in small slices and overlap-add. Tails wrap round the loop point, so the seam is exact. */
export async function renderPiece(def, pace = 0) {
  const rate = MUSIC_RATE, spb = 60 / def.bpm, loop = def.loop !== false, tailMax = 2.4;
  const total = def.beats * spb, len = Math.round((total + (loop ? 0 : 4.4)) * rate);
  await warmShared(rate);
  const r = rng(def.seed ?? 5), still = { tick: 1, air: 1, drone: 1, pad: 1 };
  const notes = def.notes.map(n => {
    let t = n.t * spb; if (loop) t = ((t % total) + total) % total;
    const j = still[n.i] ? 0 : (r() - 0.5) * 0.012;
    return { ...n, o: n.o ?? {}, t: Math.max(0, t + j), d: n.d * spb, v: n.v * (still[n.i] ? 1 : 0.94 + r() * 0.12) };
  }).sort((a, b) => a.t - b.t);
  const stereo = () => new AudioBuffer({ length: len, sampleRate: rate, numberOfChannels: 2 }), out = stereo(), wet = stereo(), L = [...[out, wet].flatMap(b => [b.getChannelData(0), b.getChannelData(1)])];
  const add = async (b, at) => {
    for (let ch = 0; ch < b.numberOfChannels; ch++) {
      const s = b.getChannelData(ch), d = L[ch];
      for (let x = 0; x < s.length; x += 32768) {
        const e = Math.min(s.length, x + 32768);
        for (let y = x; y < e; y++) { let q = at + y; if (q >= len) { if (!loop) break; q %= len; } d[q] += s[y]; }
        mark('mix'); await breathe(4);
      }
    }
  };
  let i = 0, slice = 0;
  while (i < notes.length) {
    const start = Math.floor(notes[i].t * rate) / rate; let j = i, end = 0;
    while (j < notes.length && j - i < 22 && notes[j].t - start < 9) { end = Math.max(end, notes[j].t - start + notes[j].d + 1.2); await warm(rate, notes[j]); j++; }
    await freshSlice();
    const c = new OfflineAudioContext(4, Math.ceil((end + tailMax) * rate), rate), k = new Kit(c, { split: true, wet: def.wet ?? 0.5, seed: (def.seed ?? 5) * 100 + slice++ });
    mark('kit');
    for (; i < j; i++) { const n = notes[i]; k[n.i](n.t - start + 0.0001, n.m, n.d, n.v, n.o); mark('build'); await breathe(4); }
    await freshSlice();
    const p = c.startRendering(); mark('start');
    const b = await p; await freshSlice(); await add(b, Math.round(start * rate));
    if (pace) await new Promise(z => setTimeout(z, pace));
  }
  if ((def.wet ?? 0.5) > 0) { // the room, once
    await freshSlice(); const c = new OfflineAudioContext(2, len + (loop ? Math.ceil(2.8 * rate) : 0), rate), s = c.createBufferSource(); s.buffer = wet; s.start(0); mark('kit');
    await room(c, def.space ?? 'ice', s, c.destination); const p = c.startRendering(); mark('start'); const b = await p; await freshSlice(); await add(b, 0);
  }
  if (!loop) { const n = rate * 0.8 | 0; for (const d of L) for (let x = 0; x < n; x++) d[len - 1 - x] *= x / n; }
  return out;
}

/** Dry run of a recipe: the list of calls it makes, so the graph can be built a piece at a time. */
function record(def) {
  const calls = [], k = { r: rng(def.seed ?? 3) };
  for (const n of ['tone', 'noise', 'bow', 'horn', 'reed', 'voice', 'pad', 'modal', 'glass', 'string']) k[n] = (...a) => { calls.push([n, a]); };
  def.make(k); return calls;
}

/** Render one effect. def: {len, ch, space, wet, make(k)} */
export async function renderEffect(def) {
  await warmShared(SFX_RATE);
  const calls = record(def);
  for (const [n, [, m, a, b, o]] of calls) {
    if (n === 'string') pluckBuffer(SFX_RATE, m, a.ring ?? 0.6, a.bright ?? 0.5); else if (n === 'modal') modalBuffer(SFX_RATE, o.kind, m); else if (n === 'glass') modalBuffer(SFX_RATE, 'drop', m); else continue;
    mark('warm ' + n); await breathe(4);
  }
  await freshSlice();
  const c = new OfflineAudioContext(def.ch ?? 1, Math.ceil(def.len * SFX_RATE), SFX_RATE), k = new Kit(c, { space: def.space ?? 'hull', wet: def.wet ?? 0.4, seed: def.seed ?? 3, drive: def.drive });
  mark('effect kit'); await freshSlice(); await k.open();
  for (const [n, a] of calls) { k[n](...a); mark('effect ' + n); await breathe(4); }
  await freshSlice(); const p = c.startRendering(); mark('effect start'); const b = await p; await freshSlice();
  const n = Math.min(b.length, SFX_RATE * 0.03 | 0);
  for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let x = 0; x < n; x++) d[b.length - 1 - x] *= x / n; }
  return b;
}
