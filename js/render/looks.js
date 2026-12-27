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
export function tear(st, id, pts, s, c, seed = 0, k = 1) { const n = pts.length - 1, a = pts[n - 1], b = pts[n], yaw = Math.atan2(b[2] - a[2], b[0] - a[0]), p = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])); st.ship('fall_' + id, ...b, s, yaw, { pitch: p, team: c, glow: k, seed }); const cut = pts.slice(0, -1); cut.push([(a[0] * 2 + b[0]) / 3 - Math.cos(yaw) * .3 * s, (a[1] * 2 + b[1]) / 3, (a[2] * 2 + b[2]) / 3 - Math.sin(yaw) * .3 * s]); st.curve(BK.trail, cut, .10 * s, c, .7 * k, { min: 1.5 }); }
const arc = (a, b, h, n = 24, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => { const k = from + (to - from) * i / n, dx = b[0] - a[0], dz = b[2] - a[2], q = 4 * k * (1 - k) * h; return [a[0] + dx * k - dz * q, a[1] + (b[1] - a[1]) * k, a[2] + dz * k + dx * q]; });

export const LOOKS = {
  title(st, t, { lamp = true } = {}) { // one dead star between us and the only light there is
    st.lamp(0, 0, 0, 5.5, { R: 16 }); st.field.set({ fill: 0, dust: 1.6, snow: .22, R: 70, snowR: 60, y: -5, ball: .75, small: .5, gain: .4, cap: 2.2 });
    const a = Math.sin(t * .05); st.view([16 + a * .5, 5.0, 26], [-1.4, 1.5, 0], 34); if (lamp) st.lampBody(0, 0, 0, .55, 1, 1); else st.lamp(0, 0, 0, .55, { R: 16 });
    const q = [10.9, 3.05, 14.2]; st.body('white', ...q, .98, { seed: .62, spin: 2.2 + t * .012, heat: .42, shadow: .7, bend: 2.9, ringK: 2.4 });
    st.body('black', 24, 3.2, -14, .5, { seed: .1, spin: 2, back: true });
    st.ship('man_flagship', 8.2, 1.5, 18.2, .50, 2.75, { roll: .12, pitch: -.05, team: M, thrust: .6, seed: .4 }); for (const [x, y, z, s] of [[7.0, 1.25, 16.6, .2], [6.6, 1.02, 17.5, .19], [9.1, .95, 18.3, .2]]) st.ship('man_frigate', x, y, z, s, 2.75, { team: M, thrust: .5, seed: x });
    return { vig: .7 }; },
  battle(st, t) {
    st.lamp(0, 2.2, 0, 6, { R: 13 }); st.field.set({ fill: .10, dust: 1, snow: 1 }); topdown(st, 9.5, 5, 1); st.lampBody(0, 0, 0, 1.25, 1);
    const stars = [['white', 6, 5.5, 1.15, .62, .4], ['black', 14.5, 1.0, .9, .2, .25], ['white', 17, 9.3, 1.0, .8, .35], ['brown', -1.5, 9.8, 1.9, .37, .3], ['black', 20, -1.5, .7, .1, .2]]; for (const [k, x, z, r, s, h] of stars) st.body(k, x, 0, z, r, { seed: s, spin: t * .04 + s * 9, heat: h, bend: 1.55, ringK: .8 }); st.body('neutron', 10.6, 0, -1.8, .22, { heat: .8, seed: .4 });
    // the winch: one falls in, one is flung out
    st.marks.d(DK.ring, 6, 5.5, 1.9, M, .5); st.rope([7.0, .3, 6.05], [8.7, .35, 7.0], M, .8, .1); st.rope([4.9, .3, 5.9], [3.2, .3, 6.4], M, .8, .1); st.ship('man_tug', 9.2, .3, 7.3, .62, .5, { team: M, thrust: 1 }); st.ship('man_tug', 2.7, .3, 6.6, .62, 2.8, { team: M, thrust: 1 });
    const sq = (id, x, z, n, yaw, s, sp = .9) => { for (let i = 0; i < n; i++) { const c = i % 2 ? 1 : -1, r = Math.ceil(i / 2); const X = x - Math.cos(yaw) * r * sp * .8 - Math.sin(yaw) * c * r * sp * .62, Z = z - Math.sin(yaw) * r * sp * .8 + Math.cos(yaw) * c * r * sp * .62; st.ship('man_' + id, X, .2, Z, s, yaw, { team: M, thrust: .7, seed: H(i, x) }); st.flame(X - Math.cos(yaw) * s * .75, .2, Z - Math.sin(yaw) * s * .75, yaw, s * .55, .5); } };
    sq('frigate', 11.6, 6.4, 5, -.35, .62); sq('lancer', 9.4, 3.2, 4, -.1, .62); sq('picket', 13.4, 9.2, 3, -.6, .5);
    figure(st, 16.2, .3, 4.6, 9, 1.35, S, t, 1, 2); figure(st, 19.0, .3, 6.8, 7, 1.1, S, t, 1, 5); for (const [a, b] of [[[17.2, .3, 5.2], [18.2, .3, 6.2]]]) st.thread(a, b, S, .6, (t * .8) % 1, .12);
    for (const [a, b] of [[[12.3, .4, 6.1], [15.6, .3, 4.9]], [[10.2, .4, 3.1], [15.2, .3, 4.3]], [[12.0, .4, 7.0], [16.0, .3, 5.4]]]) st.marks.b(BK.trail, b, a, .09, [1, .8, .5], 1.6, { p: 1, q: .1, min: 1 }); st.marks.b(BK.line, [16.8, .4, 4.2], [12.0, .3, 6.3], .10, S, 1.5, { min: 1.4 });
    tear(st, 'stone', arc([20, .5, -2], [12.4, .5, 4.4], .22, 26, 0, .82), .85, F); tear(st, 'needle', arc([10.6, .3, -1.8], [15.2, .4, 9.8], -.30, 26, .05, .6), .75, F, 2);
    st.splash(13.6, .3, 5.6, .7); st.marks.d(DK.wave, 6, 5.5, 7.4, 0xffeccb, .9, 0, .16); st.marks.d(DK.select, 11.2, 6.6, 1.7, M, .9); return {}; },
  man(st, t) { st.lamp(-9, 3.5, -7, 3.6, { R: 12 }); st.field.set({ fill: 0, dust: 1.4, snow: .4, y: -7, snowR: 40, ball: .8, R: 60, small: .6, gain: .5, cap: 2.6 }); st.view([1.5, 1.5, 7.0], [.35, -.12, 0], 31); st.lampBody(-9.5, 2.0, -17, .8, 1);
    st.body('black', 7.4, -3.3, -7.5, 3.0, { seed: .62, spin: .4, heat: .3, shadow: .6, bend: 1.4, ringK: 1.2 }); const go = (id, x, y, z, s, yaw, o) => { st.ship('man_' + id, x, y, z, s, yaw, { team: M, vis: 1, ...o }); };
    const Y = 2.42; go('flagship', -.1, .1, .3, 1.12, Y, { roll: .1, thrust: .9 }); for (const [y, z] of [[.15, .22], [.15, -.22], [-.18, .22], [-.18, -.22]]) st.flame(-.1 - Math.cos(Y) * 1.56 - z * Math.sin(Y), .1 + y, .3 - Math.sin(Y) * 1.56 + z * Math.cos(Y), Y, .36, .55);
    go('frigate', 1.75, -.72, 1.9, .52, 2.3, { thrust: .8 }); go('lancer', -1.55, -.78, 1.9, .55, 2.6, { thrust: .8 }); go('tug', 2.9, 1.05, -1.6, .8, 2.5, { thrust: .4 }); go('picket', -1.9, 1.05, .6, .42, 2.9, { thrust: 1 }); st.flame(-1.9 + .28, 1.05, .6 - .07, 2.9, .3, .8); st.rope([3.5, 1.0, -2.0], [5.6, -1.0, -6.2], M, .8, .06); return { vig: .6 }; },
  slow(st, t) { st.lamp(-22, 9, -20, 6, { R: 20 }); st.field.set({ fill: .008, dust: .8, snow: .4, y: -8, snowR: 40, ball: .8, R: 70, small: .6, gain: .45, cap: 2.4 }); st.view([0, 4.2, 13], [0, -.1, 0], 34); const c = S, P = [], N = 44; for (let i = 0; i < N; i++) { const a = i * 2.39996, r = 10.5 * Math.pow((i + .3) / N, .6); P.push([Math.cos(a) * r * 1.25, (H(i) - .5) * 4.2, Math.sin(a) * r - 1.5, .13 + .62 * H(i, 2) ** 4]); } P[3] = [-3.1, .9, 5.2, .95]; P[1] = [2.9, -1.0, 4.4, .55];
    const front = 2.2 + (t % 7) * 1.7, o = [P[3][0], P[3][1], P[3][2]], D = p => Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); P.forEach((p, i) => { const d = D(p), near = Math.exp(-((d - front) ** 2) / 1.6), wake = d < front ? Math.exp(-(front - d) * .35) * .5 : 0, r = p[3]; st.body('white', p[0], p[1], p[2], r, { seed: H(i, 7), spin: t * .05 + i, heat: .05, hold: [...c, .22 + near * 2.6 + wake], shadow: 0, bend: i === 3 ? 1.6 : 0, ringK: .9 }); st.marks.g(SK.glow, p[0], p[1], p[2], r * 3 + .35, c, .05 + near * 1.1 + wake * .3, { near: r }); });
    const far = (p, k) => [p[0], p[1], p[2]]; P.forEach((p, i) => { P.map((q, j) => [Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), j]).filter(q => q[1] !== i).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([, j]) => { const q = P[j], da = D(p), db = D(q), ph = (front - da) / (db - da || .01); st.thread(far(p), far(q), c, .20, ph > 0 && ph < 1 ? ph : -1, .055); }); }); return { vig: .7 }; },
  fall(st, t) { st.lamp(-16, 6, -12, 6, { R: 16 }); st.field.set({ fill: 0, dust: 1.2, snow: .4, y: -7, snowR: 40, ball: .8, R: 70, small: .6, gain: .5, cap: 2.4 }); st.view([-.9, 1.9, 7.2], [.5, 0, 0], 32); st.lampBody(-15, 3.4, -24, .9, 1); st.body('neutron', 3.4, .1, -3.0, .17, { heat: 1, seed: .4, spin: t, bend: 5.2, ringK: 2.2 });
    const end = [3.4, .1, -3.0]; tear(st, 'stone', arc([-9, 1.0, 5.6], end, -.10, 40, 0, .66), 1.05, F, 1); tear(st, 'needle', arc([-6, -2.6, 6], end, -.12, 40, 0, .66), .85, F, 2); tear(st, 'shard', arc([-9, 3.2, -5], end, .12, 40, 0, .70), .8, F, 3); tear(st, 'anchor', arc([5.6, -2.2, 6], end, .22, 40, 0, .46), .8, F, 4); tear(st, 'stone', arc([12, 3, -9], end, .10, 40, 0, .60), .55, F, 5);
    st.splash(3.38, .12, -2.9, .5, .55); return { vig: .6 }; },
  sky9(st, t) { const f = 1.74; st.lamp(0, 0, 0, 9, { R: 14, f }); st.sh.uBlue.value = .5; st.field.set({ fill: 1, dust: .5, snow: .6, R: 78, y: -16, snowR: 70, ball: .62, small: .30, gain: .55, cap: 2.6 }); st.view([20, 7, 30], [4.6, 1.6, 0], 44); st.lampBody(0, 0, 0, .7, 1);
    st.body('white', 13.6, 4.9, 16, 1.0, { seed: .62, spin: .5, heat: .3, bend: 2.7, ringK: 1.6 }); st.body('black', -13, -5, 6, .8, { seed: .3, spin: 1, heat: .3, bend: 2.2, ringK: 1 }); st.body('brown', 21, -4, -4, 2.2, { seed: .8, heat: .3, back: true }); st.body('black', 2, 8, 6, .4, { seed: .5, heat: .3, bend: 2.4 }); st.body('neutron', -18, 8, -10, .12, { heat: .6 });
    st.ship('man_flagship', 12.2, 2.2, 21.5, .62, 2.6, { team: M, thrust: .6, vis: 1 }); for (let i = 0; i < 7; i++) st.ship('man_frigate', 10.2 + (i % 4) * 1.0, 1.3 + (i % 3) * .3, 20.9 + Math.floor(i / 4) * 1.5, .26, 2.6, { team: M, thrust: .6, seed: i, vis: 1 }); return { vig: .5 }; },
  outside(st, t) { // a ball of embers with a lamp in it, seen from a light year away; k: 0 as it was, 1 nothing there at all but bent light
    const k = ss(1, 14, t), dim = 1 - ss(.30, .86, k), z = 78 - k * 6; st.lamp(0, 0, 0, 5 * (1 - k * .7) * dim, { R: 14 }); st.sh.uBlue.value = -k * .9; st.field.set({ fill: 1, dust: 0, snow: 0, gain: 1.3 * dim, R: mix(27, 19, k), ball: .62, cold: 0, small: .8, speed: 1 - k }); st.view([0, 5, z], [0, 0, 0], 32); if (dim > .01) st.lampBody(0, 0, 0, .55, dim, dim);
    // the far embers, thrown out long ago, stay where they are
    for (let i = 0; i < 130; i++) { const a = H(i) * TAU, r = 24 + 60 * H(i, 2), y = (H(i, 3) - .5) * 60, X = Math.cos(a) * r, Z = -Math.abs(Math.sin(a) * r) * 1.6 - 14; st.marks.g(SK.spark, X, y, Z, .16 + .3 * H(i, 4) ** 5, [.9, .22, .06], .5 + .8 * H(i, 5), { back: true }); }
    // never a hole while there is still something to see: only when all of it is dark does one notice that what lies behind is bent
    const e = ss(.86, 1, k); if (e > 0) st.bend(0, 0, 0, 10.5, { s: 7.2, k: .28 * e, c: [1, .36, .12] }); return { vig: .3 }; },
};
/** The battle camera at phone zoom. */
export function topdown(st, x, z, zoom) { const H = 16.5 / zoom, P = 52 * Math.PI / 180, fov = 26, d = H / 2 / Math.tan(fov * Math.PI / 360); const c = st.cam; c.fov = fov; c.aspect = st.sh.uRes.value.x / st.sh.uRes.value.y; c.near = Math.max(1, d - 30); c.far = d + 160; c.position.set(x, Math.sin(P) * d, z + Math.cos(P) * d); c.rotation.set(-P, 0, 0); st.camDone(); }
