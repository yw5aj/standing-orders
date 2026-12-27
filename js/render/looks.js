// Look test: one great still of each thing, on the same stage the game uses. tools/look.html?s=title&t=4
import { Stage, BK, DK, SK, ss, mix, teamLin } from './stage.js';
import { FACTIONS, lin } from './palette.js';
const TAU = Math.PI * 2, H = (n, k = 1) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const M = teamLin('man'), S = teamLin('slow'), F = teamLin('fall');

/** A squad of the Slow: n bodies in a figure, threads between them, one thought crossing. */
export function figure(st, cx, y, cz, n, R, c, t, k = 1, seed = 1, o = {}) {
  const P = []; for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed, r = R * Math.sqrt((i + .35) / n); P.push([cx + Math.cos(a) * r, y + (H(i, seed) - .5) * R * .35, cz + Math.sin(a) * r * .9]); }
  const ph = o.pulse ?? (t * .45 + H(seed, 3)) % 1.6, front = ph * R * 2.4;
  for (let i = 0; i < n; i++) { const d = Math.hypot(P[i][0] - cx + R, P[i][2] - cz), near = Math.exp(-((d - front) ** 2) / (R * R * .10)); st.mote(...P[i], (o.r || .16) * (.8 + .5 * H(i, seed + 4)), c, k * (.28 + near * 1.1), t * .1 + i, H(i, 5)); }
  const done = new Set(); for (let i = 0; i < n; i++) { const L = P.map((q, j) => [Math.hypot(q[0] - P[i][0], q[2] - P[i][2]), j]).filter(q => q[1] !== i).sort((a, b) => a[0] - b[0]).slice(0, 2); for (const [, j] of L) { const key = Math.min(i, j) + ':' + Math.max(i, j); if (done.has(key)) continue; done.add(key); const x = (P[i][0] + P[j][0]) / 2 - cx + R, near = Math.exp(-((x - front) ** 2) / (R * R * .2)); st.thread(P[i], P[j], c, k * (.22 + near * .9), -1, .07); } } return P;
}
/** A drop on its way: body, light in the tail, and the long tear behind it. */
export function tear(st, id, pts, s, c, seed = 0, k = 1) { const n = pts.length - 1, a = pts[n - 1], b = pts[n], yaw = Math.atan2(b[2] - a[2], b[0] - a[0]), p = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])); st.ship('fall_' + id, ...b, s, yaw, { pitch: p, team: c, glow: k, seed }); st.curve(BK.trail, pts, .22 * s, c, .75 * k, { min: 1.2 }); st.curve(BK.trail, pts, .05 * s, [1, 1, 1.2], .8 * k, { min: .8, p0: .35 * 0 }); }
const arc = (a, b, h, n = 24, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => { const k = from + (to - from) * i / n, dx = b[0] - a[0], dz = b[2] - a[2], q = 4 * k * (1 - k) * h; return [a[0] + dx * k - dz * q, a[1] + (b[1] - a[1]) * k, a[2] + dz * k + dx * q]; });

export const LOOKS = {
  title(st, t) { // one dead star between us and the only light there is
    st.lamp(0, 0, 0, 5.5, { R: 16 }); st.field.set({ fill: .22, dust: 1.0, snow: 1, R: 110, snowR: 70, y: -5, deep: 60 });
    const a = Math.sin(t * .05) * .02; st.view([16 + a * 30, 5.2, 25], [3.2, 1.2, 0], 34); st.lampBody(0, 0, 0, .62, 1, 1);
    const q = [10.6, 3.0, 13.2]; st.body('white', ...q, 1.0, { seed: .62, spin: .9 + t * .012, heat: .34, shadow: .7, bend: 2.9, ringK: 2.4 });
    st.body('brown', -13, -2.0, -9, 2.0, { seed: .37, spin: t * .02, heat: .25, back: true }); st.body('black', 15.5, -3.0, -8, .85, { seed: .2, spin: 1, heat: .2, back: true }); st.body('white', -4.5, 1.6, 8, .30, { seed: .8, spin: 2, heat: .3, back: true }); st.body('black', 6.5, -1.2, -12, .5, { seed: .1, spin: 2, heat: .3, back: true }); st.body('neutron', 23, 1.5, -22, .12, { heat: .55, seed: .4 });
    st.ship('man_flagship', 5.2, 1.9, 15.3, .52, 2.75, { roll: .12, pitch: -.05, team: M, thrust: .6, seed: .4 }); for (const [x, y, z, s] of [[3.7, 1.5, 14.0, .26], [4.7, 1.25, 12.9, .24], [6.4, 1.3, 16.3, .25]]) st.ship('man_frigate', x, y, z, s, 2.75, { team: M, thrust: .5, seed: x });
    return { vig: .7 }; },
  battle(st, t) {
    st.lamp(0, 2.2, 0, 6, { R: 13 }); st.field.set({ fill: .10, dust: 1, snow: 1 }); topdown(st, 9.5, 5, 1); st.lampBody(0, 0, 0, 1.25, 1);
    const stars = [['white', 6, 5.5, 1.15, .62, .4], ['black', 14.5, 1.0, .9, .2, .25], ['white', 17, 9.3, 1.0, .8, .35], ['brown', -1.5, 9.8, 1.9, .37, .3], ['black', 20, -1.5, .7, .1, .2]]; for (const [k, x, z, r, s, h] of stars) st.body(k, x, 0, z, r, { seed: s, spin: t * .04 + s * 9, heat: h, bend: 1.55, ringK: .8 }); st.body('neutron', 10.6, 0, -1.8, .22, { heat: .8, seed: .4 });
    // the winch: one falls in, one is flung out
    st.marks.d(DK.ring, 6, 5.5, 1.9, M, .5); st.rope([6, .9, 5.5], [8.7, .35, 7.0], M, .9); st.rope([6, .9, 5.5], [3.2, .3, 6.4], M, .9); st.ship('man_tug', 9.2, .3, 7.3, .62, .5, { team: M, thrust: 1 }); st.ship('man_tug', 2.7, .3, 6.6, .62, 2.8, { team: M, thrust: 1 });
    const sq = (id, x, z, n, yaw, s, sp = .9) => { for (let i = 0; i < n; i++) { const c = i % 2 ? 1 : -1, r = Math.ceil(i / 2); const X = x - Math.cos(yaw) * r * sp * .8 - Math.sin(yaw) * c * r * sp * .62, Z = z - Math.sin(yaw) * r * sp * .8 + Math.cos(yaw) * c * r * sp * .62; st.ship('man_' + id, X, .2, Z, s, yaw, { team: M, thrust: .7, seed: H(i, x) }); st.flame(X - Math.cos(yaw) * s * .75, .2, Z - Math.sin(yaw) * s * .75, yaw, s * .55, .5); } };
    sq('frigate', 11.6, 6.4, 5, -.35, .62); sq('lancer', 9.4, 3.2, 4, -.1, .62); sq('picket', 13.4, 9.2, 3, -.6, .5);
    figure(st, 16.2, .3, 4.6, 9, 1.35, S, t, 1, 2); figure(st, 19.0, .3, 6.8, 7, 1.1, S, t, 1, 5); for (const [a, b] of [[[17.2, .3, 5.2], [18.2, .3, 6.2]]]) st.thread(a, b, S, .6, (t * .8) % 1, .12);
    for (const [a, b] of [[[12.3, .4, 6.1], [15.6, .3, 4.9]], [[10.2, .4, 3.1], [15.2, .3, 4.3]], [[12.0, .4, 7.0], [16.0, .3, 5.4]]]) st.marks.b(BK.trail, b, a, .09, [1, .8, .5], 1.6, { p: 1, q: .1, min: 1 }); st.marks.b(BK.line, [16.8, .4, 4.2], [12.0, .3, 6.3], .10, S, 1.5, { min: 1.4 });
    tear(st, 'stone', arc([20, .5, -2], [12.4, .5, 4.4], .22, 26, 0, .82), .85, F); tear(st, 'needle', arc([10.6, .3, -1.8], [15.2, .4, 9.8], -.30, 26, .05, .6), .75, F, 2);
    st.splash(13.6, .3, 5.6, .7); st.marks.d(DK.wave, 6, 5.5, 7.4, 0xffeccb, .9, 0, .16); st.marks.d(DK.select, 11.2, 6.6, 1.7, M, .9); return {}; },
  man(st, t) { st.lamp(-14, 5, -9, 6, { R: 14 }); st.field.set({ fill: .15, dust: .9, snow: .6, y: -7, snowR: 40 }); st.view([1.8, 1.6, 7.4], [.2, .1, 0], 30); st.lampBody(-14, 0, -20, 1.2, 1);
    st.body('black', 7, -3.5, -9, 3.0, { seed: .62, spin: .4, heat: .25, shadow: .6, bend: 1.35, ringK: 1 });
    st.ship('man_flagship', -.2, .35, .2, 1.05, 2.78, { roll: .08, team: M, thrust: .7, vis: 1 }); st.ship('man_frigate', 2.7, -.55, 2.0, .62, 2.7, { team: M, thrust: .6, vis: 1 }); st.ship('man_lancer', -2.7, -1.0, 2.3, .62, 2.9, { team: M, thrust: .6, vis: 1 }); st.ship('man_tug', 3.3, 1.35, -1.6, .8, 2.5, { team: M, thrust: .4, vis: 1 }); st.ship('man_picket', -1.7, 1.55, 1.2, .5, 2.95, { team: M, thrust: 1, vis: 1 }); st.rope([4.0, 1.35, -2.1], [6.6, -2.4, -7], M, 1.0, .10); return {}; },
  slow(st, t) { st.lamp(-26, 7, -16, 6, { R: 20 }); st.field.set({ fill: .12, dust: .55, snow: .5, y: -8, snowR: 40 }); st.view([0, 8.5, 15], [0, -.3, 0], 32); const c = S, P = []; const N = 26; for (let i = 0; i < N; i++) { const a = i * 2.39996, r = 7.6 * Math.sqrt((i + .4) / N); P.push([Math.cos(a) * r * 1.35, (H(i) - .5) * 3.4, Math.sin(a) * r]); }
    const front = 3.2 + (t % 6) * 1.6; P.forEach((p, i) => { const d = Math.hypot(...p), near = Math.exp(-((d - front) ** 2) / 1.4), r = .20 + .34 * H(i, 2) ** 2; st.body('white', ...p, r, { seed: H(i, 7), spin: t * .05 + i, heat: 0, hold: [...c, .35 + near * 2.4], shadow: 0, bend: i % 5 === 0 ? 1.8 : 0, ringK: .7 }); st.marks.g(SK.glow, ...p, r * 5, c, .10 + near * .9, { near: r }); });
    P.forEach((p, i) => { P.map((q, j) => [Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), j]).filter(q => q[1] > i).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([, j]) => { const q = P[j], da = Math.hypot(...p), db = Math.hypot(...q), ph = (front - da) / (db - da || .01); st.thread(p, q, c, .16, ph > 0 && ph < 1 ? ph : -1, .09); }); }); return { vig: .6 }; },
  fall(st, t) { st.lamp(-20, 6, -10, 6, { R: 16 }); st.field.set({ fill: .12, dust: .8, snow: .5, y: -7, snowR: 40 }); st.view([-1.5, 3.6, 9.5], [.3, .1, 0], 32); st.body('neutron', 3.6, 0, -3.2, .34, { heat: 1, seed: .4, spin: t, bend: 3.6, ringK: 3 });
    const end = [3.6, 0, -3.2]; tear(st, 'stone', arc([-9, 2, 4], end, -.10, 40, 0, .62), 1.25, F, 1); tear(st, 'needle', arc([-6, -2, 6.5], end, -.16, 40, 0, .60), 1.0, F, 2); tear(st, 'shard', arc([-8, 3.5, -6], end, .12, 40, 0, .66), .8, F, 3); tear(st, 'anchor', arc([5.5, -2, 7], end, .24, 40, 0, .48), .8, F, 4);
    st.splash(3.5, .1, -2.9, .9, .8); return {}; },
  sky9(st, t) { const f = 1.74; st.lamp(0, 0, 0, 9, { R: 16, f }); st.sh.uBlue.value = .55; st.field.set({ fill: 1, dust: .8, snow: 1, R: 120, y: -14, deep: 90, snowR: 90 }); st.view([22, 9, 30], [2, 3.2, 0], 46); st.lampBody(0, 0, 0, .8, 1);
    st.body('white', 12, 4.4, 14, 1.2, { seed: .62, spin: .5, heat: .3, bend: 2.5, ringK: 1.6 }); st.body('black', -8, -1, 6, .9, { seed: .3, spin: 1, heat: .3, bend: 2.2, ringK: 1 }); st.body('brown', 22, -4, -2, 2.4, { seed: .8, heat: .3, back: true }); st.body('black', 4, 7, 6, .4, { seed: .5, heat: .3, bend: 2.4 }); st.body('neutron', -18, 6, -10, .15, { heat: .6 });
    st.ship('man_flagship', 15.8, 5.2, 20.5, .55, 2.6, { team: M, thrust: .6 }); for (let i = 0; i < 7; i++) st.ship('man_frigate', 13.5 + (i % 4) * 1.1, 4.4 + (i % 3) * .4, 19.5 + Math.floor(i / 4) * 1.5, .24, 2.6, { team: M, thrust: .6, seed: i }); return { vig: .5 }; },
  outside(st, t) { // k: 0 the field as it was, 1 nothing there but bent light
    const k = ss(0, 12, t); st.lamp(0, 0, 0, 5 * (1 - k), { R: 16 }); st.sh.uBlue.value = -k; st.field.set({ fill: .8, dust: 1 - k, snow: 0, gain: .9 }); st.view([0, 14, 62], [0, 0, 0], 26); st.lampBody(0, 0, 0, .7, 1 - k); if (k > .2) st.bend(0, 0, 0, 9.5 * ss(.2, 1, k), { s: 6.2 * ss(.35, 1, k), k: .6 * ss(.5, 1, k), c: [1, .4, .15] }); return { fade: 1 }; },
};
/** The battle camera at phone zoom. */
export function topdown(st, x, z, zoom) { const H = 16.5 / zoom, P = 52 * Math.PI / 180, fov = 26, d = H / 2 / Math.tan(fov * Math.PI / 360); const c = st.cam; c.fov = fov; c.aspect = st.sh.uRes.value.x / st.sh.uRes.value.y; c.near = Math.max(1, d - 30); c.far = d + 160; c.position.set(x, Math.sin(P) * d, z + Math.cos(P) * d); c.rotation.set(-P, 0, 0); st.camDone(); }
