// The score. The universe is silent; the players are falling.
//
// THE REPORT. Four even notes, 2 5 4 1 over D: E A G D. It is how one says 一切正常, and it always ends at home, because everything is always in order.
// The three civilisations have the same four notes and nothing else in common:
//   man   sings them one after another, on a small harmonium that somebody carried across a galaxy (with breath, a kettle, and metal that gives);
//   slow  thinks them all at once: one chord, which crosses the field from star to star and then sounds everywhere at the same instant;
//   fall  throws them: every pitch is a height, the three high notes are the tops of three arcs, and the fourth is where they land.
// THE TONE. One held note under everything ('m/tone/tone'). It sinks one step a mission, D C Bb A G F E Eb D: an octave in nine missions, which is where the real
// redshift stands on day 3199. The music above never leaves D E G A C; only its floor moves. What is heard from outside is not written here: the engine plays the
// same recording at the rate redshift.js gives. RULE: nothing in the score knows the date of the door. F sharp, the warm third, is kept for the outpost's lamp ('lamp').
export const REPORT = [[0, 1, 2], [1, 1, 7], [2, 1, 5], [3, 4, 0]]; // [beat, length, semitones over D]
export const SINK = [0, -2, -4, -5, -7, -9, -10, -11, -12];
export const LAMP = [0, 0, 0, 2, 2, 2, 5, 7, 10]; // and high above it, faintly, the lamp as they see it, which climbs: its light turns blue on the way down to them

const N = (i, t, m, d, v, o = {}) => ({ i, t, m, d, v, o });
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
const tune = (i, t, list, v, o = {}, up = 0) => list.map(([b, d, m, a = 1]) => N(i, t + b, m + up, d * 0.97, v * a, o));
const report = (i, t, root, v, o = {}, scale = 1, turn = [2, 7, 5, 0]) => REPORT.map(([b, d], k) => N(i, t + b * scale, root + turn[k], d * scale * 0.96, v * [0.88, 1, 0.92, 0.96][k], o));
const chords = (i, list, len, v, o = {}, t = 0) => list.flatMap((c, b) => c.map((m, k) => N(i, t + b * len, m, len, v * (k ? 0.85 : 1), { pan: (k / Math.max(1, c.length - 1) - 0.5) * (o.width ?? 0.8), ...o })));

// ---------------------------------------------------------------- mankind: 'Forty Watts', a song of sixteen bars for a harmonium. 72 bpm.
const SONG = [
  [0, 1, 64], [1, 1, 69], [2, 1, 67], [3, 4, 62, 0.95],                          // everything is in order
  [8, 1, 64], [9, 1, 69], [10, 1, 72], [11, 3, 69], [14, 1.4, 67, 0.85],          // it asks a little more
  [16, 1.5, 76, 1.1], [17.5, 0.5, 74], [18, 1, 72], [19, 1, 69], [20, 2, 67], [22, 1.6, 64, 0.85],
  [24, 1, 62], [25, 1, 67], [26, 1, 69], [27, 4, 64, 0.9],                        // and waits on the second step
  [32, 1, 64], [33, 1, 69], [34, 1, 67], [35, 4, 62, 0.95],
  [40, 1, 64], [41, 1, 69], [42, 1, 72], [43, 3, 76, 1.1], [46, 1.4, 74, 0.9],
  [48, 1.5, 72, 1.05], [49.5, 0.5, 69], [50, 1, 67], [51, 1, 69], [52, 2, 72], [54, 1.6, 67, 0.85],
  [56, 1, 64], [57, 1, 69], [58, 1, 67], [59, 4.4, 62, 0.95]];
const UNDER = [[32, 3, 57], [35, 4, 55], [40, 3, 60], [43, 3, 67], [46, 1.4, 64], [48, 2, 64], [50, 2, 60], [52, 2, 64], [54, 1.6, 60], [56, 3, 57], [59, 4.4, 57]]; // a second voice, from the ninth bar
const mCh = [[50, 57, 62], [45, 57, 60, 64], [48, 55, 60, 64], [43, 55, 60, 62]];
const lungs = (beats, v, pan = 0) => each(beats / 8, b => [N('breath', b * 8 + 0.3, 0, 2.6, v, { pan }), N('breath', b * 8 + 3.6, 0, 3.4, v * 0.8, { out: true, pan })]);
const man = { bpm: 72, bar: 4, stems: {
  bed: { beats: 32, rate: 12000, wet: 0.35, notes: [...chords('reed', mCh, 7.6, 0.5, { swell: 0.5, dark: 1500, air: 1.6, send: 0.35 }), ...lungs(32, 0.42, -0.35)] },
  theme: { beats: 64, wet: 0.35, notes: [...tune('reed', 0, SONG, 1, { pan: 0.08 }), ...tune('reed', 0, UNDER, 0.6, { pan: -0.35 })] },
  theme2: { beats: 64, rate: 12000, wet: 0.45, notes: [ // the second time nobody plays it; two people hum it over their work, and leave half of it out
    ...tune('voice', 0, SONG.slice(0, 9), 0.8, { pan: -0.25, air: 0.7, att: 0.09, rel: 0.4 }, -12), ...tune('voice', 0, SONG.slice(0, 9), 0.4, { pan: -0.1, air: 0.5, att: 0.12, rel: 0.4 }), ...tune('voice', 32, [[0, 3, 64], [3, 4, 62], [8, 3, 64], [11, 4, 67], [16, 4, 69], [20, 3, 67], [24, 3, 64], [27, 4.4, 62]], 0.65, { pan: 0.3, air: 0.7, att: 0.2, rel: 0.6 }), ...tune('reed', 48, SONG.slice(-4).map(([b, ...r]) => [b - 48, ...r]), 0.5, { pan: 0.1, dark: 1800 })] },
  kettle: { beats: 40, rate: 12000, wet: 0.3, notes: [N('kettle', 14, 86, 15, 0.8, { pan: 0.45 }), N('hull', 29.4, 74, 0.3, 0.35, { pan: 0.45 }), N('wood', 30.6, 67, 0.2, 0.3, { pan: 0.4 })] }, // five bars against four: it never boils at the same place in the song
  tension: { beats: 32, wet: 0.3, notes: [ // the winch: a pawl that clicks over, a frame that takes the load
    ...each(8, b => [[0, 1], [1.5, 0.55], [2, 0.75], [3.5, 0.5]].flatMap(([s, v]) => [N('wood', b * 4 + s, s ? 64 : 57, 0.2, v * 0.9, { pan: 0.3 }), N('tick', b * 4 + s + 0.02, 88, 0.05, v * 0.3, { pan: 0.35 })])),
    ...each(4, b => [N('reed', b * 8, [50, 45, 48, 43][b], 0.5, 0.75, { dark: 1300, sub: 0.3 }), N('reed', b * 8 + 1.5, [62, 57, 60, 55][b], 0.4, 0.6, { dark: 1500 }), N('reed', b * 8 + 4, [50, 45, 48, 43][b], 0.5, 0.6, { dark: 1300, sub: 0.3 }), N('reed', b * 8 + 5.5, [64, 60, 64, 60][b], 0.9, 0.55, { dark: 1600 })]),
    N('strain', 5, 57, 4.5, 0.55, { pan: -0.5, r0: 27, r1: 41 }), N('strain', 20.5, 52, 6, 0.6, { pan: 0.5, r0: 38, r1: 25, up: 0.9 })] },
  battle: { beats: 32, wet: 0.3, notes: [ // people beating on the hull of their own ship
    ...each(8, b => [[0, 43, 1], [0.75, 43, 0.45], [1.5, 50, 0.6], [2, 43, 0.75], [2.5, 43, 0.4], [3.25, 50, 0.65]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.3, v * (b % 4 === 3 && s > 2 ? 1.1 : 0.9), { pan: (m - 46) * 0.06 }))),
    ...each(8, b => [N('hull', b * 4 + 1, 57, 0.4, 0.42, { pan: -0.4 }), N('hull', b * 4 + 3, 62, 0.4, b % 2 ? 0.5 : 0.36, { pan: 0.4 })]),
    ...each(4, b => each(8, s => (s === 3 || s === 6 ? [] : [N('reed', b * 8 + s, [50, 45, 48, 43][b] + (s % 4 === 2 ? 12 : 0), 0.34, s ? 0.5 : 0.75, { dark: 1700, sub: 0.35, pan: -0.15, rel: 0.1 })])))] },
  lead: { beats: 64, rate: 12000, wet: 0.35, notes: [ // the report, short of breath: at half length, then answered
    ...each(4, b => [...report('reed', b * 16, 62, 1, { pan: 0.15, sub: 0.4, rel: 0.12 }, 0.5, [[2, 7, 5, 0], [5, 10, 7, 2], [7, 10, 14, 7], [2, 7, 5, 0]][b]), ...report('reed', b * 16 + 4, 62, 0.8, { pan: -0.2, sub: 0.3, rel: 0.12 }, 0.5, [[2, 7, 10, 7], [5, 10, 12, 7], [14, 12, 10, 7], [2, 7, 5, 0]][b])]), N('voice', 32, 69, 7, 0.5, { att: 0.6 }), N('voice', 40, 72, 6, 0.55, { att: 0.5 }), N('voice', 48, 74, 7, 0.55, { att: 0.5 })] },
  fury: { beats: 32, rate: 12000, wet: 0.3, notes: [ // both fronts: the same notes in eighths, grouped in threes against the drum
    ...each(64, s => N('reed', s * 0.5, [76, 81, 79, 74, 76, 79][(s % 32) % 6], 0.26, s % 3 ? 0.42 : 0.75, { pan: s % 2 ? 0.45 : -0.45, rel: 0.09, air: 0.5 })), ...each(16, b => [N('tom', b * 2 + 1.25, 52, 0.2, 0.45, { pan: 0.4, len: 0.25 }), N('tom', b * 2 + 1.75, 55, 0.2, 0.4, { pan: -0.4, len: 0.25 })]), ...tune('voice', 0, [[0, 7, 69], [8, 7, 72], [16, 7, 76], [24, 3, 74], [27, 4.4, 69]], 0.6, { att: 0.4, pan: 0.1 }), N('strain', 12, 62, 4, 0.5, { pan: -0.55, r0: 40, r1: 66 }), N('strain', 27, 57, 4, 0.5, { pan: 0.55, r0: 62, r1: 38, up: 0.88 })] },
} };

// ---------------------------------------------------------------- the Slow: no melody, no player, no hurry. 72 bpm, so that it can stand beside mankind in the last mission.
const STARS = [-0.92, -0.71, -0.62, -0.33, -0.12, 0.05, 0.31, 0.44, 0.78, 0.93]; // where its stars are, left to right; the thought needs time in proportion
const MIND = [50, 57, 64, 67, 69, 74], cross = (t, len, v, dir = 1, up = 0) => STARS.map((p, k) => N('ice', t + (p + 0.92) / 1.85 * len, [76, 69, 79, 74, 81, 76, 69, 74, 79, 81][k] + up, 1, v * (0.55 + 0.05 * k), { pan: p * dir, send: 0.6 }));
const act = (t, len, v, top) => [...MIND.map((m, k) => N('pad', t, m, len, v * (k ? 0.8 : 1), { pan: [-0.9, 0.9, -0.5, 0.5, -0.15, 0.2][k], peak: 0.07, send: 0.5 })), N('ice', t, top, 1, v * 1.1, { pan: -0.8, send: 0.3 }), N('ice', t, top, 1, v * 1.1, { pan: 0.8, send: 0.3 }), N('ice', t, top - 12, 1, v * 0.9, { send: 0.3 })];
const blow = (t, v) => [N('stone', t, 45, 1, v, { pan: 0, boom: 1 }), N('stone', t, 57, 1, v * 0.6, { pan: -0.7, boom: 0 }), N('stone', t, 62, 1, v * 0.6, { pan: 0.7, boom: 0 })];
const slow = { bpm: 72, bar: 4, stems: {
  bed: { beats: 64, wet: 0.7, notes: each(4, b => [...cross(b * 16, 11, 0.42, b % 2 ? -1 : 1), ...act(b * 16 + 12, 11, 0.8, [76, 81, 79, 74][b])]) }, // the four chords differ in one note, the loudest: E, A, G, D, one every thirteen seconds. Nobody will notice that it is the report.
  theme: { beats: 64, wet: 0.8, notes: each(4, b => [N('glass', b * 16 + 12, [64, 69, 67, 62][b], 9, 0.8, { att: 1.2, rel: 3, pan: -0.6 }), N('glass', b * 16 + 12, [76, 81, 79, 74][b], 8, 0.45, { att: 2, rel: 3, pan: 0.6 })]) },
  tension: { beats: 32, wet: 0.5, notes: each(4, b => [...cross(b * 8, 5.4, 0.5, b % 2 ? -1 : 1), ...act(b * 8 + 6, 4, 0.6, [76, 81, 79, 74][b]), ...blow(b * 8 + 6, 0.35)]) }, // a smaller circle thinks faster
  battle: { beats: 32, wet: 0.4, notes: each(8, b => [...cross(b * 4, 2.6, 0.5, b % 2 ? -1 : 1), ...act(b * 4 + 3, 2.4, 0.75, [76, 81, 79, 74, 76, 81, 86, 74][b]), ...blow(b * 4 + 3, b % 4 === 3 ? 1 : 0.75), N('drone', b * 4, 45, 5, 0.5)]) },
  fury: { beats: 32, wet: 0.35, notes: each(16, b => [...cross(b * 2 + 0.05, 0.85, 0.42, b % 2 ? 1 : -1, b % 4 === 3 ? 5 : 0), ...(b % 4 === 1 ? [] : blow(b * 2 + 1, 0.8)), ...MIND.slice(2).map((m, k) => N('glass', b * 2 + 1, m + 12, 0.5, 0.3, { att: 0.01, rel: 0.5, pan: [-0.8, 0.8, -0.3, 0.3][k] }))]) },
} };

// ---------------------------------------------------------------- the Falling: no beat anywhere. The parts are 41, 67, 29, 37 and 23 seconds long, so they never meet twice the same way.
const arc = (t, land, m, top, end, v, o = {}) => N('arc', t, m, land - t, v, { top, end, ...o });
const landing = (t, v, m = 50, boom = 0.7) => [N('stone', t, m, 1, v, { boom, send: 0.5 }), N('stone', t + 0.012, m + 12, 1, v * 0.6, { pan: 0.35, boom: 0, send: 0.6 }), N('stone', t + 0.02, m + 19, 1, v * 0.4, { pan: -0.35, boom: 0, send: 0.6 })];
const together = (t, from, v, m = 50) => [...from.map(([dt, top, pan], k) => arc(t - dt, t, top - 9 + k, top, 45 + k * 2, v * 0.75, { pan, near: 0.96 })), ...landing(t, v, m)]; // several throws, one arrival
const rain = (len, n, seed, v) => { let a = seed; const r = () => (a = a * 16807 % 2147483647) / 2147483647; return each(n, () => { const t = r() * (len - 1.2), d = 0.35 + 0.6 * r(), p = r() * 1.6 - 0.8, top = [93, 88, 86, 91, 81][r() * 5 | 0]; return [arc(t, t + d, top, top, top - 20 - 8 * r(), v * (0.4 + 0.5 * r()), { pan: p, near: 0.9, wind: 0.5 }), N('stone', t + d, [62, 67, 69, 74, 57][r() * 5 | 0], 0.4, v * (0.25 + 0.3 * r()), { pan: p, boom: 0.35 })]; }); };
const fall = { bpm: 60, bar: 2, stems: {
  bed: { beats: 41, rate: 12000, wet: 0.3, notes: [N('endless', 0, 26, 41, 1, { octaves: 1, at: 330, width: 1 }), N('air', 6, 0, 17, 0.35, { f0: 900, f1: 260, peak: 0.3, pan: -0.5 }), N('air', 25, 0, 15, 0.3, { f0: 700, f1: 200, peak: 0.25, pan: 0.5 })] },
  theme: { beats: 67, wet: 0.65, notes: [ // three throws, each comes back; the tops are E, A, G. The fourth is let go from the top and does not come back until D.
    arc(1, 7.4, 62, 76, 50, 0.85, { pan: -0.3 }), ...landing(7.4, 0.4, 50, 0.4), arc(9.2, 17.1, 62, 81, 50, 0.95, { pan: 0.3 }), ...landing(17.1, 0.45, 50, 0.4), arc(19.3, 26.7, 62, 79, 50, 0.9, { pan: -0.1 }), ...landing(26.7, 0.45, 50, 0.4), arc(30, 42.5, 81, 86, 38, 1, { pan: 0, sub: 0.3, near: 0.95 }), ...landing(42.5, 0.9, 50, 1),
    arc(48.5, 54.8, 64, 76, 50, 0.4, { pan: 0.6 }), arc(50.1, 56.9, 64, 81, 50, 0.4, { pan: -0.6 }), ...landing(56.9, 0.3, 57, 0)] },
  tension: { beats: 29, wet: 0.45, notes: [...together(8.3, [[6.8, 79, -0.7], [4.1, 84, 0.6], [2.2, 88, 0]], 0.6), ...together(17.9, [[7.5, 81, 0.7], [3.3, 86, -0.5]], 0.5, 45), ...together(27.2, [[8, 76, -0.6], [5.7, 81, 0.7], [3.6, 84, -0.2], [1.7, 91, 0.3]], 0.7)] },
  battle: { beats: 37, wet: 0.35, notes: [...[[4.6, 0.85, 50], [8.1, 0.6, 45], [13.9, 1, 50], [16.6, 0.55, 57], [22.3, 0.9, 45], [27.4, 0.7, 50], [30.2, 0.6, 57], [35.8, 1, 50]].flatMap(([t, v, m], i) => together(t, [[3.9, 79, -0.7], [2.4, 86, 0.65], [1.3, 91, i % 2 ? 0.2 : -0.2]].slice(0, v > 0.65 ? 3 : 2), v, m)), ...rain(37, 26, 41, 0.6), ...[[0, 11], [12.4, 9], [23.1, 13]].map(([t, d]) => N('drone', t, 38, d, 0.7))] },
  fury: { beats: 23, wet: 0.3, notes: [...rain(23, 44, 97, 0.8), ...[3.1, 7.7, 10.4, 16.2, 21.5].flatMap((t, i) => together(t, [[2.6, 88, -0.8], [1.9, 91, 0.8], [1.1, 93, 0], [0.6, 96, 0.4]], 0.85, i % 2 ? 45 : 50))] },
} };

// ---------------------------------------------------------------- the title, and the one note
const title = { bpm: 60, bar: 4, stems: { piece: { beats: 60, rate: 12000, wet: 0.7, notes: [ // the four notes in the dark, then one people after another, then all three; then the dark
  N('air', 0, 0, 14, 0.25, { f0: 220, f1: 520, pan: -0.4 }), N('drop', 5, 74, 1, 0.3, { pan: 0.1, send: 0.8 }), ...report('reed', 8, 62, 0.8, { send: 0.55, air: 1.4 }), N('breath', 6.6, 0, 1.6, 0.35, {}),
  arc(17, 24.5, 62, 81, 50, 0.55, { pan: 0.55 }), ...landing(24.5, 0.3, 50, 0.3), ...cross(26, 7, 0.4), ...act(34, 13, 0.75, 81),
  ...tune('reed', 34, [[0, 1.5, 76], [1.5, 0.5, 74], [2, 1, 72], [3, 1, 69], [4, 2, 67], [6, 2, 64], [8, 1, 62], [9, 1, 67], [10, 1, 69], [11, 4, 64]], 0.75, { pan: -0.12, send: 0.5 }), ...chords('reed', [[48, 55, 60], [45, 57, 60]], 7.6, 0.4, { swell: 0.5, dark: 1300, send: 0.5 }, 34),
  ...report('voice', 50, 62, 0.7, { att: 0.12, rel: 0.7, send: 0.6 }), ...report('reed', 50, 62, 0.7, { send: 0.5, pan: -0.15 }), ...chords('reed', [[50, 57, 62]], 9, 0.45, { swell: 0.35, dark: 1400, send: 0.5 }, 50), arc(50, 57, 86, 86, 38, 0.35, { pan: 0.6, near: 0.95 }), N('ice', 53, 74, 1, 0.5, { pan: -0.7 }), N('ice', 53, 81, 1, 0.4, { pan: 0.7 }), N('drop', 58.6, 74, 1, 0.22, { pan: 0.1, send: 0.8 })] } } };
// D3 with its octaves, beating once in some seconds. Every period fits the loop exactly. The engine sinks it by playing it slower.
const tone = { bpm: 60, bar: 4, stems: { tone: { beats: 16, rate: 12000, wet: 0, notes: [N('held', 0, 50, 16, 1, {})] } } };
export const SETS = { title, man, slow, fall, tone };
/** the last mission has all three on the field, so it borrows: 'slow/bed' = that part of another set */
export const LAST = ['slow/bed', 'fall/bed'];

// ---------------------------------------------------------------- one-off pieces
const once = (bpm, beats, notes, o = {}) => ({ bpm, beats, loop: false, rate: 12000, wet: 0.55, notes, ...o });
const swell = (t, c, len, v, o = {}) => c.map((m, k) => N('reed', t, m, len, v * (k ? 0.85 : 1), { swell: 0.4, dark: 1500, pan: k * 0.4 - 0.5, send: 0.45, ...o }));
export const PIECES = {
  // 一切正常. A key goes down, four notes, the key comes up. Every mission begins with it; the outpost hears the same recording, slower.
  report: once(72, 6, [N('tick', 0, 86, 0.05, 0.5), ...report('reed', 0.25, 62, 1, { send: 0.12, air: 1.6, rel: 0.12 }), N('tick', 7.4, 80, 0.05, 0.35)], { wet: 0.25, rate: 12000 }),
  // from Luo Ying, one light year out: 这边都好。你们那边亮吗？ A statement, a question; the question stays up.
  letter: once(66, 9, [N('tick', 0, 84, 0.05, 0.3), ...tune('whistle', 0.3, [[0, 1, 74], [1, 1, 76], [2, 2.4, 74, 0.9], [5, 0.5, 69], [5.5, 0.5, 74], [6, 1, 76], [7, 3, 81, 0.95]], 0.9, {})], { rate: 12000 }),

  // the openings, played under the first words of each mission
  m1: once(66, 16, [...swell(0, [50, 57, 62], 8, 0.55), ...tune('reed', 1, SONG.slice(0, 9), 0.8, { pan: 0.1 }), ...swell(8.5, [45, 57, 64], 7.5, 0.5), N('strain', 11, 57, 4, 0.4, { pan: -0.5, r0: 50, r1: 22, up: 0.85 }), N('stone', 15.2, 50, 1, 0.6), arc(15.2, 19, 81, 81, 50, 0.6, { pan: 0.4, near: 0.6 })]), // 松手: the rope is let go on the last note
  m2: once(66, 15, [...report('reed', 1, 62, 0.85, { pan: -0.5 }), ...report('reed', 4, 62, 0.5, { pan: 0.55, dark: 1500, send: 0.7 }), ...report('reed', 9, 62, 0.7, { pan: -0.5 }, 1, [5, 10, 7, 2]), ...report('reed', 9, 62, 0.4, { pan: 0.55, dark: 1100, send: 0.8 })]), // 旧光: what answers is only what one said before
  m3: once(66, 18, [...report('reed', 0.5, 62, 0.85, {}), ...cross(6, 3, 0.4), ...act(10, 6, 0.75, 81), arc(12, 14.4, 62, 76, 50, 0.6, { pan: -0.4 }), arc(12.8, 15.4, 62, 81, 50, 0.6, { pan: 0.4 }), arc(13.6, 16.2, 62, 79, 50, 0.6, {}), ...landing(16.2, 0.7)]), // 那张表: three peoples, one table, not one figure different
  m4: once(66, 17, [...act(1, 9, 0.8, 76), N('stone', 6, 57, 1, 0.8), ...MIND.map((m, k) => N('glass', 6.2, m + (k % 2 ? 0 : 1) + 12, 9 - k * 0.6, 0.45, { att: 0.05, rel: 2, pan: k % 2 ? -0.9 : 0.9 }))]), // 切: one chord, cut; the right half has already become something else
  m5: once(60, 17, [...swell(0, [45, 57, 60, 64], 9, 0.5), arc(0, 13.6, 88, 93, 45, 0.5, { pan: 0.2, near: 0.96 }), arc(3, 13.6, 84, 91, 45, 0.45, { pan: -0.6, near: 0.96 }), arc(6, 13.6, 86, 88, 47, 0.45, { pan: 0.7, near: 0.96 }), arc(9.5, 13.6, 91, 91, 49, 0.4, { pan: -0.2, near: 0.96 }), ...landing(13.6, 1, 45, 1), ...landing(13.7, 0.7, 52, 0.4)]), // 雨
  m6: once(72, 18, [...swell(0, [48, 55, 60, 64], 8, 0.7, { dark: 2400 }), ...swell(8, [50, 57, 62, 69], 9, 0.75, { dark: 2400 }), ...tune('reed', 0.5, [[0, 1.5, 76], [1.5, 0.5, 74], [2, 1, 72], [3, 1, 69], [4, 2, 67], [6, 1, 69], [7, 1, 72], [8, 3, 74], [11, 1, 76], [12, 4, 74]], 1, { sub: 0.4 }), ...tune('voice', 4.5, [[0, 3.4, 64], [4, 3, 69], [8, 4, 69]], 0.7, { att: 0.2, rel: 1 }), N('hull', 8.5, 62, 1, 0.5)]), // 抢中央: the only time the harmonium is played with all the stops out
  m7: once(60, 17, [...swell(0.5, [50, 57, 62, 64], 6, 0.6), ...act(0.5, 7, 0.5, 74), ...tune('reed', 1, [[0, 2, 69], [2, 2, 67], [4, 4, 62]], 0.7, {}), arc(4, 10.8, 81, 86, 45, 0.35, { near: 0.97, pan: 0.5 }), ...landing(10.8, 0.9, 45, 1), arc(9, 13.1, 81, 84, 43, 0.4, { near: 0.97, pan: -0.5 }), ...landing(13.1, 0.7, 50, 0.7), N('reed', 13.8, 57, 2, 0.35, { dark: 900 })]), // 停火: everybody agrees; what was thrown before still arrives
  m8: once(60, 15, [...each(13, b => N('wood', b, b % 4 ? 64 : 57, 0.2, 0.4 + b * 0.03, { pan: b % 2 ? 0.3 : -0.3 })), ...report('reed', 2, 62, 0.7, { dark: 1700 }, 1, [2, 7, 5, 1]), ...report('reed', 8, 62, 0.8, { sub: 0.3 }, 1, [2, 7, 5, 1]), N('strain', 5, 51, 7, 0.45, { r0: 24, r1: 48, pan: 0.4 })]), // 期限: the report, and for once its last note is a half step off
  // m9 has none. After its report nothing is said for a while.

  win: once(66, 17, [...swell(0, [48, 55, 60, 64], 8, 0.7, { dark: 2200 }), ...swell(8, [50, 57, 62], 11, 0.7, { dark: 1900 }), ...tune('reed', 0.5, [[0, 1.5, 72], [1.5, 0.5, 69], [2, 1, 67], [3, 1, 69], [4, 2.5, 72], [7, 1, 64], [8, 1, 69], [9, 1, 67], [10, 5, 62]], 0.95, { sub: 0.3 }), ...tune('voice', 7.5, [[0, 1, 64], [1, 1, 69], [2, 1, 67], [3, 5, 62]], 0.5, { att: 0.1, rel: 1.2, pan: 0.3 }), arc(9, 17, 74, 76, 30, 0.35, { pan: 0.8, near: 0.2 })]), // and somebody is leaving
  lose: once(60, 14, [N('stone', 0.2, 45, 1, 0.8), N('arc', 0.3, 81, 12, 0.7, { top: 81, end: 36, near: 0.12, sub: 0.4, pan: 0.2 }), ...tune('reed', 2.5, [[0, 1, 64], [1, 1, 69], [2, 1.6, 67, 0.7]], 0.7, { dark: 1500, send: 0.7 })]), // flung out: three notes, and too far for the fourth
  after: { bpm: 60, beats: 40, rate: 12000, wet: 0.6, notes: [...swell(0, [50, 57, 62], 10, 0.5), ...swell(10, [48, 55, 60], 10, 0.5), ...swell(20, [45, 57, 60], 10, 0.5), ...swell(30, [43, 55, 62], 10, 0.5), ...report('voice', 4, 62, 0.5, { att: 0.15, rel: 0.8, pan: -0.2 }), ...tune('reed', 24, [[0, 1, 64], [1, 1, 69], [2, 1, 72], [3, 4, 69]], 0.45, { dark: 1700, pan: 0.2 }), ...lungs(40, 0.25, -0.3)] },
  // after the door light still crosses three times: the order goes out, the answer comes back, and the next order arrives together with the end. 30 : 10.7 : 2.5, a quarter of its length.
  crossings: once(60, 13, [...[[0, 76, 81], [7.5, 79, 74], [10.2, 76, 81]].flatMap(([t, a, b]) => [N('glass', t, a, 0.16, 0.8, { rel: 0.3, send: 0.7 }), N('glass', t + 0.2, b, 0.5, 0.9, { rel: 1.2, send: 0.7 })])], { cut: 10.8, wet: 0.8, rate: 12000 }),
  // the outpost strikes its lamp: two brown stars, one blow, and the only F sharp in the game
  lamp: once(60, 20, [arc(0, 3.6, 69, 74, 50, 0.6, { pan: -0.6, near: 0.97 }), arc(0.4, 3.6, 69, 74, 50, 0.6, { pan: 0.6, near: 0.97 }), ...landing(3.6, 0.9, 50, 1), ...[50, 57, 62, 66, 69, 74].map((m, k) => N('reed', 4.2 + k * 0.5, m, 13 - k * 0.5, 0.5, { swell: 0.45, pan: k * 0.3 - 0.75, dark: 2200, send: 0.5 })), ...tune('whistle', 8, [[0, 1, 76], [1, 1, 81], [2, 1, 79], [3, 5, 78, 0.8]], 0.7, {})]),
};
for (const s of Object.values(SETS)) for (const [k, d] of Object.entries(s.stems)) { d.bpm = s.bpm; d.seed = 5 + k.length * 3; }
