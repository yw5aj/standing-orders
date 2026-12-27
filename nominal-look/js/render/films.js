// The wordless scenes. draw(name, t, opts) once per frame; t in seconds and free to run on past the end: the last picture breathes.
import { BK, DK, SK, ss, mix, teamLin } from './stage.js';
import { LOOKS, figure, tear } from './looks.js';
import { Rim } from './rim.js';
const TAU = Math.PI * 2, H = (n, k = 1) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, M = teamLin('man'), S = teamLin('slow'), F = teamLin('fall');
/** Seconds. outside, lamp and dark hold their last picture for as long as they are drawn. */
export const LENGTH = { title: 1e9, opening: 21, rim: 12, outside: 17, lamp: 24, dark: 15 };

/** Embers thrown out long ago: all that is left to be seen from the outpost. */
function embers(st, k = 1) { for (let i = 0; i < 130; i++) { const a = H(i) * TAU, r = 24 + 60 * H(i, 2), y = (H(i, 3) - .5) * 60, X = Math.cos(a) * r, Z = -Math.abs(Math.sin(a) * r) * 1.6 - 14; st.marks.g(SK.spark, X, y, Z, .16 + .3 * H(i, 4) ** 5, [.9, .22, .06], (.5 + .8 * H(i, 5)) * k, { back: true }); } }

const F_ = {
  title(st, t, o) { const q = LOOKS.title(st, t, o); q.fade = ss(0, 2.2, t); return q; },
  outside(st, t, o) { return LOOKS.outside(st, o.k !== undefined ? 1 + 13 * invss(o.k) : t); },
  // Two that never burned are brought together. A lamp. Its light goes out in all directions and is three places at once.
  opening(st, t) {
    const hit = 6.2, lit = ss(hit, hit + 3.2, t), out = ss(hit + 1.7, hit + 6.2, t), wave = Math.max(0, t - hit - 2.6), R = wave * wave * 1.0 + wave * 1.6, arrive = 4.0, W = Math.min(R, 60), here = hit + 2.6 + arriveAt(21), a = t < hit ? 1 - ss(0, hit, t) : 0;
    st.field.set({ fill: 0, dust: 1.3 * lit, snow: .45, y: -4, snowR: 60, ball: .8, R: 70, small: .6, gain: .4, cap: 2.2 }); st.lamp(0, 0, 0, 6.5 * lit, { R: mix(5, 15, out) });
    const cam = [mix(1.2, 0, out), mix(.9, 12.5, out), mix(8.6, 35, out)]; st.view(cam, [0, mix(0, .6, out), mix(0, 3, out)], mix(30, 47, out));
    const sep = 1.02 + 5.2 * a ** 1.3, th = 1.0 + 6.5 * (1 - a) ** 2.2 + (t > hit ? (t - hit) * 2.0 : 0), merge = ss(hit - .15, hit + 1.5, t), k = sep * (1 - merge);
    if (merge < 1) { const heat = ss(hit - 1.1, hit + .9, t) * 1.5, sp = mix(1.7, .10, ss(hit - .4, hit + 1.4, t)); for (const s of [1, -1]) st.body('brown', Math.cos(th) * k * s, 0, Math.sin(th) * k * s, mix(.92, 1.0, merge), { seed: s > 0 ? .37 : .74, spin: t * .25 * s, shadow: 0, hold: [sp, 0, 0, heat > 0 ? -heat : 0] }); st.sh.uStar.value.set(0, 0, 0, 0); st.sh.uAmb.value.setScalar(.05); if (heat > 0) { st.marks.g(SK.glow, 0, 0, 0, 2 + 3.2 * heat, [1.2, .24, .04], heat * .55, { near: -1.1 }); st.marks.g(SK.glow, 0, 0, 0, 9, [1, .20, .03], heat * .12); } }
    if (t > hit + .9) { st.lampBody(0, 0, 0, mix(1.03, .82, lit), Math.max(.04, ss(hit + .9, hit + 3.4, t)), lit); if (t < hit + 2.6) { for (let i = 0; i < 26; i++) { const q = (t - hit) * (1.2 + H(i) * 2.2), an = H(i, 2) * TAU, e = (H(i, 3) - .5) * 1.1, z = 1 - ss(.5, 2.6, t - hit); st.marks.g(SK.spark, Math.cos(an) * (.9 + q), e * q, Math.sin(an) * (.9 + q), .05 + .06 * H(i, 4), [1.3, .35, .08], z); } } }
    if (merge >= 1) st.sh.uAmb.value.set(.016, .019, .028); if (wave > 0) { st.marks.d(DK.wave, 0, 0, W, [1, .42, .17], 1.3 * (1 - ss(24, 44, W))); }
    // three places, one distance
    const on = ss(here - .05, here + .6, t), go = Math.max(0, t - here - 2.2), fall = go * go * .055, P = [[Math.PI * .79, 21], [Math.PI * .19, 21], [-Math.PI * .36, 21]].map(([q, r]) => [Math.cos(q) * (r - fall * 3), Math.sin(q) * (r - fall * 3), q]); if (out > .3) { const v = .02 + on;
      { const [x, z, q] = P[0], y = q + Math.PI; st.ship('man_flagship', x, 0, z, 1.25, y, { team: M, glow: .10 + 1.1 * on, vis: v, thrust: Math.min(1, go) }); for (let i = 0; i < 5; i++) { const X = x + (i % 3 - 1) * 1.9 - 1.2, Z = z + 1.6 + Math.floor(i / 3) * 1.4; st.ship('man_' + ['frigate', 'tug', 'picket', 'frigate', 'lancer'][i], X, -.4 + .3 * (i % 2), Z, .62, y, { team: M, glow: (i + 1) * .16 < on * 1.2 ? 1.2 : .05, vis: v, thrust: Math.min(1, go), seed: i }); if (go > .1) st.flame(X - Math.cos(y) * .5, -.4 + .3 * (i % 2), Z - Math.sin(y) * .5, y, .36, Math.min(1, go) * .7); } if (go > .1) st.flame(x - Math.cos(y) * 1.7, .1, z - Math.sin(y) * 1.7, y, .8, Math.min(1, go) * .8); }
      { const [x, z] = P[1], p = t - here; figure(st, x, 0, z, 13, 2.9, S, t, .10 + 1.0 * on, 3, { r: .27, pulse: p > 0 ? p * .55 : -9 }); }
      { const [x, z] = P[2], h = .06 + .94 * ss(here, here + .5, t); st.body('neutron', x, 0, z, .22, { heat: h, seed: .4, spin: t, bend: 4.4, ringK: 2 * h }); for (let i = 0; i < 4; i++) { const q = t - here - .35 - i * .55; if (q < 0) continue; const an = i * 2.1 + .5, A = [x + Math.cos(an) * 9, 3 - i, z + Math.sin(an) * 5], e = Math.min(1, q / 1.1), f = e * e; if (q < 1.1) { const pts = Array.from({ length: 12 }, (_, j) => { const u = f * j / 11; return [mix(A[0], x, u) + Math.sin(u * 3.1) * 1.2, mix(A[1], 0, u), mix(A[2], z, u)]; }); tear(st, 'stone', pts, .55, F, i, 1.2); } else if (q - 1.1 < .7) { const u = (q - 1.1) / .7; st.marks.g(SK.splash, x, 0, z, 4.5, [.75, .88, 1.25], 1.8, { p: u, q: H(i), near: .3 }); } } } }
    return { fade: ss(0, 1.8, t) * (1 - ss(20, 21, t) * 0), vig: .6 };
  },
  rim(st, t, o, me) { return rimScene(st, me.rim ||= new Rim(st), t, 1); },
  // The last choice, taken: a red point in the dark, and its light comes round something one cannot see.
  lamp(st, t) {
    const hit = 4.2, lit = ss(hit, hit + 3.4, t), back = ss(hit + 4.2, hit + 12.5, t), a = 1 - ss(0, hit, t), still = hit + 13.5, go = Math.max(0, t - still), z = mix(16, 150, back * back); st.lamp(mix(-6.5, 0, 0), .6, 0, 5 * lit, { R: 8, colour: [1, .24, .055] }); st.field.set({ fill: 0, dust: 0, snow: 0 }); st.view([mix(-3.2, 0, back), mix(1.2, 26, back), z], [mix(-3.2, 0, back), mix(.4, 0, back), 0], 32); embers(st, .7);
    const L = [-6.5, .6, 0], sep = .30 + 1.7 * a ** 1.2, th = .6 + 4.5 * (1 - a) ** 2, m = ss(hit - .1, hit + 1.1, t), k = sep * (1 - m), s0 = mix(1, 2.2, back); if (m < 1) { st.sh.uAmb.value.setScalar(.045); for (const s of [1, -1]) st.body('brown', L[0] + Math.cos(th) * k * s, L[1], L[2] + Math.sin(th) * k * s, .29, { seed: s > 0 ? .37 : .74, spin: t * .2 * s, shadow: 0 }); } else st.sh.uAmb.value.set(.016, .019, .028); if (t > hit) st.lampBody(...L, .27 * s0, Math.max(.05, lit), lit * mix(1, .45, back));
    // the ring: behind the black, light that set out the other way arrives as well
    const ring = ss(hit + 2.2, hit + 6.5, t); st.bend(9.5, 1.2, -26, 9.5 * mix(1, .9, back), { s: 6.4, k: 2.6 * ring * mix(1, .7, back), c: [1, .27, .07] });
    for (let i = 0; i < 3; i++) { const q = [2.62, .52, -1.12][i], f = go * go * .9, r = 58 - f, x = Math.cos(q) * r * 1.25, zz = Math.sin(q) * r * .62 - 6, k = ss(hit + 9, hit + 12.5, t); for (let j = 0; j < 110; j++) { const u = H(j, i) ** .5 * 7.5, w = H(j, i + 9) * TAU; st.marks.g(SK.spark, x + Math.cos(w) * u * 1.3, 2 + Math.sin(w) * u * .55, zz + (H(j, i + 5) - .5) * 9, .22 + .3 * H(j, 3) ** 3, [.40, .42, .48], (.18 + .3 * H(j, i + 2)) * k * (1 + Math.min(1.4, go)), {}); } }
    return { vig: .5 };
  },
  // Or not: they pass each other, close, and each goes its own way. o.ship: there is only one left.
  dark(st, t, o) { const u = (t - 7) * .62, one = o && o.ship; st.lamp(0, 0, 0, 0, {}); st.field.set({ fill: 0, dust: 0, snow: 0 }); st.view([0, 1.1, 13], [0, 0, 0], 30); embers(st, .8); st.sh.uAmb.value.set(.055, .060, .075); const x = u * 1.15, y = .75 + .06 * u * u * .12; st.body('brown', one ? -1.6 + t * .03 : x, one ? 0 : y * .55, .4, 1.0, { seed: .37, spin: t * .10, shadow: 0 }); if (!one) st.body('brown', -x, -y * .85, -1.8, .86, { seed: .74, spin: -t * .12, shadow: 0 }); return { fade: ss(0, 2.5, t), vig: .7 }; },
};
const invss = k => { let a = 0, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (m * m * (3 - 2 * m) < k) a = m; else b = m; } return a; }, arriveAt = R => (-1.6 + Math.sqrt(2.56 + 4 * R)) / 2;
/** The three rims seen from high above home. t: seconds since the pull-back began; they fall from 2.6 on. k: 1 = whole scene, else only camera-free parts. */
export function rimScene(st, rim, t, full = 0, fall0 = 2.6) { const f = Math.max(0, t - fall0), fall = Math.min(.62, .5 * .016 * f * f); rim.set(fall, ss(0, 1.8, t)); if (full) { st.lamp(0, 2.4, 0, 6, { R: 17 }); st.field.set({ fill: 0, dust: 1.4, snow: .5, R: 110, snowR: 66 }); wide(st, 1); st.lampBody(0, 0, 0, 1.25, 1, 1); } return { vig: .5 }; }
export function wide(st, k, from) { const to = { p: [-10, 50, 118], l: [2, 2, -8], f: 46 }, a = from || to, m = (x, y) => mix(x, y, k); st.view([0, 1, 2].map(i => m(a.p[i], to.p[i])), [0, 1, 2].map(i => m(a.l[i], to.l[i])), m(a.f, to.f)); }

export class Films {
  constructor(st) { this.st = st; }
  draw(name, t, o = {}) { const st = this.st; st.begin(t); st.sh.uBlue.value = 0; st.sh.uAmb.value.set(.016, .019, .028); if (this.rim) this.rim.set(0, 0); const q = F_[name](st, t, o, this) || {}; st.end(q); }
  dispose() { this.st.sh.uAmb.value.set(.016, .019, .028); if (this.rim) this.rim.dispose(); }
}
