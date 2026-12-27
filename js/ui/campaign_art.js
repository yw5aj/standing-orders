// The drawn things of the campaign: pencil figures, one voice, one glass of water, a light meter, the outpost's two last films. No text in here.
import { makeFall, inward } from '../sim/fall.js';
import { seen } from './awake.js'; // every film stands still while nobody can see it
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, at, ...kids) { const e = document.createElementNS(NS, tag); for (const k in at) if (at[k] !== undefined) e.setAttribute(k, at[k]); for (const c of kids.flat(3)) if (c) e.append(c); return e; }
/** Always the same numbers for the same seed: a page looks the same every time it is opened. */
export const rnd = seed => { let a = seed * 2654435761 >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };
export const clamp01 = x => Math.max(0, Math.min(1, x)), ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- Ruta's hand: one stroke a figure, sevens crossed. Box 10 x 16.
const G = {
  0: [9.6, 'M5 1C1 1 .5 5 1 9C1.5 14 3 15.5 5 15.3C8.5 15 9.3 10 8.8 6C8.4 2.5 7 .8 4.4 1.2'], 1: [7, 'M1.8 4.6L5 1L4.6 15.5'], 2: [9.4, 'M1.2 4C1.5 1.5 4 .5 6 1.2C8.8 2.2 8.4 5.5 6.5 8L1 15L9 14.6'],
  3: [9.2, 'M1.5 2.5C4 0 8.5 1 8 4.3C7.7 6.5 5.5 7.4 4 7.4C7 7.2 9 9 8.6 11.6C8 15.5 3.5 16.2 1 13.6'], 4: [9.6, 'M6.6 1L1 10L9.2 9.8M7 6.5L6.6 15.6'], 5: [9.2, 'M8.2 1.2L2.6 1.4L2 7C4.5 5.6 8.6 6.6 8.6 10.4C8.6 14.6 4.2 16.4 1 14'],
  6: [9.2, 'M7.4 1C4 2.6 1.2 7 1.4 11C1.6 15 5.6 16.4 7.8 13.8C9.6 11.4 7.8 8 5 8.4C3 8.7 1.8 10 1.5 11.6'], 7: [9.2, 'M1 1.6L8.8 1.2C6.5 5.5 5 10 4.4 15.6M2.8 8L7.6 7.6'], 8: [9.4, 'M7.8 3.4C6.4 .2 2 .8 2.2 4C2.4 7 8.6 8.2 8.6 11.8C8.4 16 1.4 16.2 1.4 12C1.4 8.6 7.6 7.4 7.8 3.4'],
  9: [9.2, 'M8 4.6C7.6 .4 2 .2 1.6 4.6C1.4 8.6 6.8 8.6 8 5C8.2 9 7 13 4.8 15.6'], '±': [10, 'M1 6L8.6 5.8M4.8 2.2L4.7 9.8M1 13.2L8.6 13'], '.': [4.4, 'M1.4 14.7L1.9 15.3'], '-': [8, 'M1 9L6.6 8.8'], ' ': [5.5, ''],
};
const SP = 1.7;
export const pencilWidth = (str, h = 16) => [...str].reduce((a, c) => a + ((G[c] || G[' '])[0] + SP) * h / 16, 0);
/** Figures written by hand, as one SVG path. h: height in px. */
export function pencilPath(str, x, y, h = 16, seed = 1) {
  const r = rnd(seed), k = h / 16; let d = '', cx = x;
  for (const c of str) { const [w, p] = G[c] || G[' '], dy = (r() - 0.5) * 1.1, sl = -0.07 + (r() - 0.5) * 0.06; let odd = 0, px = 0; d += p.replace(/-?\d*\.?\d+|[MLC]/g, m => { if (/[MLC]/.test(m)) return m; const v = +m + (r() - 0.5) * 0.5; if (!odd) { odd = 1; px = v; return ''; } odd = 0; return `${(cx + (px + (16 - v) * -sl) * k).toFixed(1)} ${(y + (v + dy) * k).toFixed(1)} `; }); cx += (w + SP) * k; }
  return d;
}
/** The line of the thumb. L: offsets kept from the signing, about -1..1. */
export function linePath(L, x0, x1, y, amp = 4.5) {
  const n = L.length; if (n < 2) return ''; const X = i => x0 + (x1 - x0) * i / 40, Y = i => y + L[i] * amp; let d = `M${X(0).toFixed(1)} ${Y(0).toFixed(1)}`;
  for (let i = 1; i < n; i++) d += `Q${X(i - 0.5).toFixed(1)} ${((Y(i - 1) + Y(i)) / 2).toFixed(1)} ${X(i).toFixed(1)} ${Y(i).toFixed(1)}`; return d;
}
/** Graphite on paper: the stroke breaks where the paper is rough. Once per page. */
export const graphite = () => s('defs', {}, s('filter', { id: 'cm-gr', x: '-5%', y: '-20%', width: '110%', height: '140%' }, s('feTurbulence', { type: 'fractalNoise', baseFrequency: '.9', numOctaves: 2, seed: 4, result: 'n' }), s('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.6 2.15', result: 'g' }), s('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 1.1, result: 'd' }), s('feComposite', { in: 'd', in2: 'g', operator: 'in' })));

// ---------------------------------------------------------------- one voice, four syllables. The same words every morning give the same line.
const SYL = [[0.1, 0.055, 0.62, 41], [0.32, 0.05, 1, 58], [0.57, 0.065, 0.86, 47], [0.83, 0.085, 0.95, 36]];
export function voice(u) { if (u <= 0 || u >= 1) return 0; let y = 0; for (const [c, w, a, f] of SYL) { const d = (u - c) / w; if (d > -2.6 && d < 3) y += a * Math.exp(-d * d * (d < 0 ? 2.2 : 1)) * (Math.sin(u * f * 6.283) * 0.72 + Math.sin(u * f * 13.7 + 1) * 0.28); } return y; }
/** A canvas that knows its size. draw(g, W, H, t) runs until the element leaves the page. */
export function live(cv, draw) {
  let W = 0, H = 0, on = true; const t0 = seen(), g = cv.getContext('2d');
  const loop = () => { if (!on) return; if (!cv.isConnected && W) { on = false; return; } requestAnimationFrame(loop); if (document.hidden) return; const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (w !== W || h !== H) { W = w; H = h; cv.width = w * d; cv.height = h * d; } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); draw(g, W, H, seen() - t0); };
  requestAnimationFrame(loop); return { stop() { on = false; } };
}
/** The desk of the reporter: a line, a glass standing on it, and the voice written on the same line once the water is level. */
export function desk(cv, { quiet = false, x0 = 0, still = 1.0 } = {}) {
  return live(cv, (g, W, H, t) => {
    const y = H - 27.5, gx = W - 74, gw = 27, gh = 40, a = Math.exp(-t * 3.4) * (t < still * 1.6 ? 1 : 0), lv = y - 25; g.lineCap = 'round';
    const L = g.createLinearGradient(0, 0, W, 0); L.addColorStop(0, 'rgba(205,218,240,.5)'); L.addColorStop(0.8, 'rgba(205,218,240,.34)'); L.addColorStop(1, 'rgba(205,218,240,0)'); g.strokeStyle = L; g.lineWidth = 1;
    const u = clamp01((t - still) / 3.2), X0 = x0, X1 = W - 130; g.beginPath(); g.moveTo(0, y); if (!quiet && u > 0) { for (let x = X0; x <= X0 + (X1 - X0) * u; x += 0.75) g.lineTo(x, y - voice((x - X0) / (X1 - X0)) * 24); g.lineTo(X0 + (X1 - X0) * u + 1, y); } g.lineTo(W, y); g.stroke();
    g.fillStyle = 'rgba(160,196,240,.13)'; g.beginPath(); g.moveTo(gx + 2.4, y - 1); for (let i = 0; i <= 12; i++) { const k = i / 12; g.lineTo(gx + 1.2 + (gw - 2.4) * k, lv + Math.sin(k * 5 - t * 17) * 4.5 * a + (k - 0.5) * 9 * a * Math.cos(t * 11)); } g.lineTo(gx + gw - 2.4, y - 1); g.fill();
    g.strokeStyle = 'rgba(226,238,255,.9)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 12; i++) { const k = i / 12; g[i ? 'lineTo' : 'moveTo'](gx + 1.4 + (gw - 2.8) * k, lv + Math.sin(k * 5 - t * 17) * 4.5 * a + (k - 0.5) * 9 * a * Math.cos(t * 11)); } g.stroke();
    g.strokeStyle = 'rgba(205,220,245,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(gx - 0.5, y - gh); g.lineTo(gx + 2, y - 1); g.lineTo(gx + gw - 2, y - 1); g.lineTo(gx + gw + 0.5, y - gh); g.stroke();
  });
}
/** The outpost's pen. st: {k: how many times slower, from: when it began, ink}. One screen is ten seconds of paper. */
export function pen(cv, st) {
  return live(cv, (g, W, H) => {
    const y = H / 2, now = seen(), el = now - st.from, SEC = 10, px = Math.min(1, el / SEC) * W * 0.86; g.strokeStyle = 'rgba(176,196,226,.1)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 10; i++) { const x = Math.round(W * 0.086 * i) + 0.5; g.moveTo(x, 4); g.lineTo(x, H - 4); } g.stroke();
    if (st.k === null) { g.strokeStyle = 'rgba(176,196,226,.3)'; g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); return; }
    const right = Math.max(0, el - SEC), T = x => right + x / (W * 0.86) * SEC, len = 3.2 * st.k; g.strokeStyle = st.ink; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); let Y = y; const full = st.lift !== undefined, L = full ? ease((now - st.lift) / 2.2) : 0, k = full ? Math.exp(Math.log(st.k) * (1 - L)) : 0;
    if (full) { for (let x = 0; x <= W; x += 0.8) g.lineTo(x, y - voice(x / W / k) * H * 0.4 * (0.35 + 0.65 * L)); g.stroke(); return; }
    for (let x = 0; x <= px; x += 0.8) { Y = y - voice(T(x) / len) * H * 0.4 * Math.max(0.3, st.k ** -0.2); g.lineTo(x, Y); } g.stroke(); g.fillStyle = st.ink; g.beginPath(); g.arc(px, Y, 2.4, 0, 7); g.fill();
  });
}

// ---------------------------------------------------------------- the outpost's instruments
/** Light meter: a quarter of a circle, ten marks, one needle. */
export function meter(v, w = 92) {
  const A = q => Math.PI * (1.18 + 0.64 * q), P = (q, r) => [(46 + Math.cos(A(q)) * r).toFixed(1), (58 + Math.sin(A(q)) * r).toFixed(1)], g = []; for (let i = 0; i <= 20; i++) { const [a, b] = P(i / 20, 47), [c, d] = P(i / 20, i % 5 ? 43 : i % 10 ? 40 : 37); g.push(`M${a} ${b}L${c} ${d}`); }
  const [x, y] = P(clamp01(v), 44), [p, q] = P(clamp01(v), 12); return s('svg', { viewBox: '0 6 92 47', width: w, class: 'cm-meter', 'aria-hidden': true }, s('path', { d: g.join(''), class: 'tk' }), s('path', { d: `M${p} ${q}L${x} ${y}`, class: 'nd' }));
}
/** Heads counted by hand: strokes of 正 for those who learned to write that way, five-barred gates for the others. */
export function tally(n, zh, h = 20) {
  const Z = ['M3 3L17 2.6', 'M10 3L9.7 17.5', 'M10 9.5L16 9.2', 'M4.6 8.5L4.8 17.4', 'M1.5 17.7L18.5 17.2'], E = ['M3 2L2.6 18', 'M7 2.4L6.8 18', 'M11 2L10.8 17.7', 'M15 2.3L14.6 18', 'M.5 14.5L18 5'], K = zh ? Z : E, g = []; let d; for (let i = 0; i < n; i++) { if (i % 5 === 0) g.push(d = s('g', { transform: `translate(${(i / 5 | 0) * 24 + 1} 1)` })); d.append(s('path', { d: K[i % 5] })); }
  const W = Math.ceil(n / 5) * 24; return s('svg', { viewBox: `0 0 ${W} 20`, height: h, width: W * h / 20, class: 'cm-tally', 'aria-hidden': true }, g);
}
const BODY = makeFall(1000);
/** When a letter written on that day comes in, and how long it was under way. */
export function road(day, at) { const o = inward(BODY, Math.round(day * 1000)), a = at !== undefined && (!o || Math.abs(o.arrive / 1000 - at) < 16 || day < 0) ? at : o ? Math.round(o.arrive / 1000) : null; return a === null ? null : { at: a, days: a - day }; }

// ---------------------------------------------------------------- pictures behind the words. Everything is far away and does not move, or almost.
let LAMP = null, ALONE = null;
/** The lamp of the still without the bodies around it: cut out softly, so that ours can drift past. */
function lampAlone() {
  if (ALONE || !LAMP.complete || !LAMP.naturalWidth) return ALONE; const n = 440, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; g.drawImage(LAMP, 915 - n / 2, 0, n, 198 + n / 2, 0, n / 2 - 198, n, 198 + n / 2);
  const m = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); m.addColorStop(0, '#000'); m.addColorStop(0.32, '#000'); m.addColorStop(0.95, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, n, n); return ALONE = c;
}
export function still(cv, name) {
  if ((name === 'lamp' || name === 'fall') && !LAMP) { LAMP = new Image(); LAMP.src = new URL('../../css/img/card_lamp.webp', import.meta.url).href; }
  const r = rnd(name.length * 7 + 3), D = Array.from({ length: 90 }, () => [r(), r(), r()]);
  return live(cv, (g, W, H, t) => {
    const glow = (x, y, R, a, c = '255,140,78') => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(255,214,176,${a})`); q.addColorStop(0.05, `rgba(${c},${a * 0.7})`); q.addColorStop(0.3, `rgba(${c},${a * 0.13})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); };
    const ball = (x, y, R, a) => { a *= clamp01((H * 0.6 - y) / (H * 0.14)); if (a <= 0) return; const l = Math.hypot(x - W * 0.5, y - H * 0.24) || 1, ux = (x - W * 0.5) / l, uy = (y - H * 0.24) / l; g.fillStyle = `rgba(176,84,50,${a * 0.9})`; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.fillStyle = `rgba(9,7,9,${0.35 + a * 0.6})`; g.beginPath(); g.arc(x + ux * R * 0.42, y + uy * R * 0.42, R * 0.92, 0, 7); g.fill(); }; // a crescent, lit from the lamp
    if (name === 'lamp') { const k = Math.max(W / 1830, H / 824); if (LAMP.complete && LAMP.naturalWidth) g.drawImage(LAMP, (W - 1830 * k) / 2, 0, 1830 * k, 824 * k); } // a still of the real lamp
    if (name === 'fall') { const x = W * 0.5, y = H * 0.24, L = lampAlone(); for (let i = 0; i < 90; i++) { const [a, b, c] = D[i], side = i % 3, u = 1 - ((t * 0.006 + b) % 1), q = -1.57 + (side - 1) * 1.35 + 3.14159 + (a - 0.5) * 0.62, R = 34 + u * W * 0.56; ball(x + Math.cos(q) * R * 1.15, y + Math.sin(q) * R * (side === 1 ? 0.5 : 0.75), 0.7 + c * c * 5.5 * (0.35 + u), Math.min(1, u * 5) * (0.35 + 0.65 * (1 - u))); } if (L) { const k = Math.max(W / 1830, H / 824) * 0.6 * L.width; g.globalCompositeOperation = 'lighter'; g.drawImage(L, x - k / 2, y - k / 2, k, k); g.globalCompositeOperation = 'source-over'; } } // the lamp of the first card, further away
    if (name === 'outpost') { glow(W * 0.1, H * 0.17, 44, 0.95); const x = W * 0.6, y = H * 0.32, k = Math.min(W / 740, 1.3); g.strokeStyle = 'rgba(196,212,240,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 172 * k, y); g.lineTo(x + 172 * k, y); g.moveTo(x, y - 52 * k); g.lineTo(x, y + 52 * k); g.stroke(); g.beginPath(); g.ellipse(x, y, 66 * k, 23 * k, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, y, 40 * k, 14 * k, 0, 0, 7); g.stroke(); for (let i = 0; i < 17; i++) { const X = x + (i - 8) * 20 * k; g.fillStyle = 'rgba(255,196,130,.16)'; g.beginPath(); g.arc(X, y, 7 * k, 0, 7); g.fill(); g.fillStyle = `rgba(255,230,192,${0.8 + 0.2 * Math.sin(t * 0.5 + D[i][0] * 6)})`; g.fillRect(X - 1.7 * k, y - 1.7 * k, 3.4 * k, 3.4 * k); } } // seventeen lights
    if (name === 'glass') { g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.strokeStyle = `rgba(150,190,255,${0.17 - i * 0.025})`; g.beginPath(); g.ellipse(W * 0.5, H * 1.02, W * 0.13 * i, H * 0.2 * i, 0, 0, 7); g.stroke(); } }
    if (name === 'ship') { g.fillStyle = 'rgba(255,170,110,.05)'; g.fillRect(0, H * 0.8, W, H * 0.2); g.fillStyle = 'rgba(255,190,140,.2)'; g.fillRect(0, H * 0.8, W, 1); }
    if (name === 'dark') for (const [a, b, c] of D) { g.fillStyle = `rgba(214,128,92,${0.1 + c * 0.24})`; g.beginPath(); g.arc(a * W, b * H, 0.6 + c, 0, 7); g.fill(); }
  });
}

// ---------------------------------------------------------------- the last films, seconds since they began
const body = (g, x, y, r, a = 1) => { if (r < 0.3) return; const q = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, `rgba(126,60,44,${a})`); q.addColorStop(0.75, `rgba(56,24,20,${a})`); q.addColorStop(1, `rgba(26,11,10,${a})`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
/** Big and Little, waiting. go: null | {at, how: 'lamp' | 'dark'} */
export function dwarfs(cv, S) {
  return live(cv, (g, W, H) => {
    const now = seen(), t = S.at ? now - S.at : -1, m = Math.min(W, H), cx = W * 0.5, cy = H * 0.4;
    if (t < 0 || S.how === 'dark') { const w = Math.max(0, now - S.born), near = t < 0 ? 0.17 * m + 0.26 * m * Math.exp(-w / 14) : 0, u = t < 0 ? 0 : t / 7; if (t < 0) { S.gap = near; body(g, cx - near, cy - m * 0.012, m * 0.082); if (!S.one) body(g, cx + near, cy + m * 0.03, m * 0.056); return; }
      const f = Math.max(0, 1 - Math.max(0, t - 7) / 2.5), q = u * u * 0.6 + u * 0.5, d = S.gap * (1 - 2.7 * q), off = m * 0.074 * ease(u * 1.6); body(g, cx - d, cy - m * 0.012 - off, m * 0.082, f); body(g, cx + d, cy + m * 0.03 + off, m * 0.056, f); return; }
    const back = ease((t - 9.5) / 6.5), Z = Math.exp(-back * 4.2), x = cx + (S.x = 0), y = cy, meet = clamp01(t / 2.6), lit = ease((t - 2.6) / 4) * (0.94 + 0.06 * Math.sin(t * 2.1)); // what is lit stays lit
    if (t < 3.4) { const d = S.gap * (1 - meet * meet) * Z; body(g, x - d - m * 0.02, y, m * 0.082, 1 - clamp01((t - 2.7) / 0.7)); body(g, x + d + m * 0.02, y + m * 0.03 * (1 - meet), m * 0.056, 1 - clamp01((t - 2.7) / 0.7)); }
    if (lit > 0) { const R = m * (0.5 * Z + 0.05) * (0.4 + 0.6 * lit), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(255,220,184,${lit})`); q.addColorStop(0.055, `rgba(255,140,74,${lit * 0.95})`); q.addColorStop(0.13, `rgba(214,62,26,${lit * 0.32})`); q.addColorStop(1, 'rgba(120,20,8,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    const ring = ease((t - 5) / 3.5) * (1 - ease((t - 11) / 3)), bx = x + W * 0.25 * Z, by = y - H * 0.12 * Z, br = m * 0.115 * Z; // a patch that cannot be seen, except for what goes round it
    if (ring > 0) { g.fillStyle = `rgba(0,0,0,${ring})`; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill(); const A = Math.atan2(y - by, x - bx); for (let i = 0; i < 72; i++) { const a = i / 72 * 6.2832, w = 0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.cos(a - A), 1.6); g.strokeStyle = `rgba(255,${150 + 40 * w | 0},${100 + 50 * w | 0},${ring * w})`; g.lineWidth = 0.7 + 0.7 * w; g.beginPath(); g.arc(bx, by, br, a, a + 0.1); g.stroke(); } }
    const far = ease((t - 14) / 3), go = Math.max(0, t - 22), out = 1 - ease((t - 28) / 3); if (far > 0) for (let i = 0; i < 3; i++) { const a = -1.75 + i * 2.0944, R = m * 0.4 * Math.max(0.1, 1 - go * go * 0.011), fx = x + Math.cos(a) * R * 1.75, fy = y + H * 0.05 + Math.sin(a) * R * 0.92; g.fillStyle = `rgba(168,92,66,${far * 0.85 * out})`; g.beginPath(); g.arc(fx, fy, 2.6, 0, 7); g.fill(); } // three, the same distance; quiet for long, then in one moment
    if (out < 1) { g.fillStyle = `rgba(0,0,0,${1 - out})`; g.fillRect(0, 0, W, H); }
  });
}
