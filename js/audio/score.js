// The score.
//
// MOTIF. Four notes over D: 1 - 5 - 4 - 2, lasting 1/2, 1, 2, 4 beats.
// Each note is twice as long as the one before, as each halving of the ship's speed costs the same water.
// It slows and slows and stops one step short of home. The fifth note, home (1), is the catch: a ship cannot play it
// for itself. In a match it comes late (Ebb), never (Wane), or passed from hand to hand (Chord).
// Only the victory piece lands it plainly.
// THEME. Four tries, each reaching higher for the same slow fall: a fifth, a sixth, a seventh, an octave.
// The notes 1 2 4 5 carry no third, so each faction colours them differently. All effects are tuned to them too.

const HALVING = [[-0.5, 0.5], [0, 1], [1, 2], [3, 4]]; // [beat, length] against the downbeat
const TRIES = { A: [0, 7, 5, 2], B: [0, 8, 7, 3], B2: [0, 9, 7, 3], C: [0, 10, 7, 5], D: [0, 12, 7, 2] };

export const MOTIF = { degrees: TRIES.A, halving: HALVING };

const N = (i, t, m, d, v, o) => ({ i, t, m, d, v, o });
/** one statement of a try: root = midi of "1", scale = 1 for full length, 0.5 for the battle form */
function say(i, bar, tryName, root, v, o = {}, scale = 1, count = 4) {
  return TRIES[tryName].slice(0, count).map((s, k) => N(i, bar + HALVING[k][0] * scale, root + s, HALVING[k][1] * scale * (o.legato ?? 0.96), v * [0.78, 1, 0.94, 0.9][k], o));
}
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
const chordsOf = (list, i, v, o = {}, len = 8) => list.flatMap((ch, b) => ch.map((m, k) => N(i, b * len, m, len, v * (k === 0 ? 1.1 : 0.9), { pan: (k / (ch.length - 1) - 0.5) * (o.width ?? 0.9), ...o })));
// The clock of the last minutes: the motif's lengths backwards, so it gathers speed. Every 8 beats.
const GATHER = [0, 4, 6, 7, 7.5];

// ---------------------------------------------------------------- Ebb: 60 bpm, breath of 8 beats
const eCh = [[50, 57, 62, 69], [46, 53, 62, 65, 67], [50, 55, 62, 65, 69], [45, 57, 62, 64, 67]];
const eTop = [[62, 64, 69, 74, 76, 81], [62, 65, 69, 74, 77, 81], [62, 67, 69, 74, 77, 79], [62, 64, 69, 74, 76, 79]];
const WAVE = [0, 1, 2, 3, 4, 5, 4, 5, 4, 3, 4, 3, 2, 1, 2, 0];
const ebb = {
  bpm: 60, bar: 4, stems: {
    bed: { beats: 32, wet: 0.7, notes: [
      ...chordsOf(eCh, 'pad', 0.9),
      ...each(4, b => [N('drone', b * 8, [50, 46, 43, 45][b], 9, 0.7, {}), N('air', b * 8 + 0.5, 0, 7.6, 0.32, { f0: 380, f1: 1900, peak: 0.45, pan: b % 2 ? 0.35 : -0.35 })]) ] },
    theme: { beats: 64, wet: 0.75, notes: [
      ...say('glass', 0, 'A', 74, 1), ...say('glass', 8, 'B', 74, 1), ...say('glass', 16, 'C', 74, 1), ...say('glass', 24, 'D', 74, 1),
      ...say('voice', 32, 'A', 62, 0.85, { pan: -0.15 }),
      ...say('glass', 48, 'C', 74, 0.9), ...say('glass', 56, 'A', 74, 0.95),
      N('voice', 68, 62, 6, 0.75, { pan: 0.15 }), N('voice', 68, 57, 3.8, 0.4, { pan: -0.2 }) ] }, // home, one bar late
    flood: { beats: 32, wet: 0.7, notes: each(4, b => WAVE.map((k, s) => N('drop', b * 8 + s * 0.5, eTop[b][k], 0.5, 0.34 + 0.5 * Math.sin(Math.PI * (s + 0.5) / 16), { pan: Math.sin(s * 0.8) * 0.6, send: 0.5 }))) },
    ebbing: { beats: 32, wet: 0.9, notes: each(4, b => [N('drop', b * 8 + 2.5, eTop[b][3], 1, 0.7, { pan: -0.5, send: 0.9 }), N('drop', b * 8 + 5, eTop[b][1], 1, 0.6, { pan: 0.45, send: 0.9 }), N('drop', b * 8 + 5.75, eTop[b][0], 1, 0.45, { pan: 0.55, send: 0.9 })]) },
    tension: { beats: 32, wet: 0.4, notes: [
      ...each(4, b => [0, 0.75, 1.5, 2, 2.75, 3.5].flatMap(s => [0, 4].map(h => N('pulse', b * 8 + h + s, [50, 46, 43, 45][b] + (s === 1.5 || s === 3.5 ? 12 : s === 2.75 ? 19 : 0) + (b === 2 ? 0 : 0), 0.4, s === 0 ? 1 : 0.7, { cut: 1500, pan: (s % 1.5) ? 0.2 : -0.2 })))),
      ...each(4, b => N('bow', b * 8 + 4, [69, 65, 67, 64][b], 3.6, 0.42, { att: 2.4, pan: 0.4, send: 0.6 })),
      ...each(32, b => N('tick', b + 0.5, 100, 0.1, 0.22, { pan: b % 2 ? 0.5 : -0.5 })) ] },
    battle: { beats: 32, wet: 0.35, notes: [
      ...each(8, b => [[0, 41, 1], [0.75, 45, 0.6], [1.5, 41, 0.85], [2, 48, 0.7], [2.75, 41, 0.75], [3.25, 45, 0.55], [3.5, 48, 0.7]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.3, v, { pan: (m - 44) * 0.09 }))),
      ...each(8, b => [N('hull', b * 4 + 1, 63, 0.5, 0.42, { pan: 0.35 }), N('hull', b * 4 + 3, 58, 0.5, 0.5, { pan: -0.35 })]),
      ...each(64, s => N('tick', s * 0.5, s % 4 === 2 ? 98 : 108, 0.05, s % 2 ? 0.2 : 0.36, { pan: s % 2 ? 0.4 : -0.4 })),
      ...['A', 'B', 'C', 'D'].flatMap((q, b) => [...say('horn', b * 8 + 4, q, 62, 1, { pan: -0.1 }, 0.5), ...say('horn', b * 8 + 4, q, 50, 0.6, { pan: 0.15 }, 0.5)]) ] },
    last: { beats: 32, wet: 0.6, notes: [
      ...each(4, b => GATHER.map((g, k) => N('bell', b * 8 + g, [81, 77, 79, 76][b], 1, 0.5 + 0.1 * k, { pan: 0.3 }))),
      ...each(4, b => [N('voice', b * 8, [69, 74, 74, 76][b], 7.4, 0.62, { pan: -0.35 }), N('voice', b * 8, [62, 65, 67, 69][b], 7.4, 0.5, { pan: 0.35 })]),
      ...each(64, s => N('tick', s * 0.5, 105, 0.03, s % 2 ? 0.16 : 0.32, { pan: 0 })) ] },
  },
};

// ---------------------------------------------------------------- Wane: 72 bpm, a hymn with fewer players each verse
const wCh = [[50, 57, 62, 69], [46, 53, 62, 65], [43, 55, 62, 67], [45, 57, 64, 69]];
const wane = {
  bpm: 72, bar: 4, losses: ['strings', 'organ', 'piano'], stems: {
    bed: { beats: 32, wet: 0.5, notes: [
      ...each(4, b => [N('drone', b * 8, [50, 46, 43, 45][b], 9, 0.95, {}), N('air', b * 8, 0, 8, 0.22, { f0: 300, f1: 700, peak: 0.6, pan: b % 2 ? -0.3 : 0.3 })]),
      ...[1.6, 4.35, 6.8, 11.2, 13.9, 17.4, 18.1, 22.6, 27.3, 30.2].map((t, k) => N('tick', t, 88 + (k * 5) % 11, 0.05, 0.34, { pan: Math.sin(k * 2) * 0.7, len: 0.03, send: 0.3 })) ] },
    organ: { beats: 32, wet: 0.45, notes: [
      ...chordsOf(wCh, 'reed', 0.95), N('reed', 0, 65, 2.9, 0.8, {}), N('reed', 3, 64, 5, 0.8, {}), // the third gives way as the motif lands on 2
      N('reed', 20, 62, 4, 0.6, { pan: 0.2 }), N('reed', 24, 62, 4.4, 0.7, {}), N('reed', 28.5, 61, 2.7, 0.8, {}) ] },
    strings: { beats: 32, wet: 0.6, notes: [
      ...[[0, 77, 3], [3, 76, 5], [8, 74, 5], [13, 72, 3], [16, 74, 4], [20, 67, 4], [24, 74, 4.4], [28.5, 73, 3.5]].flatMap(([t, m, d]) => [N('bow', t, m, d, 0.6, { pan: 0.4, att: 0.5, rel: 0.6, send: 0.6 }), N('bow', t + 0.03, m, d, 0.45, { pan: 0.7, att: 0.6, rel: 0.6, send: 0.6 })]) ] },
    piano: { beats: 32, wet: 0.5, notes: each(4, b => [0, 2, 1, 3, 2, 1, 3, 2].map((k, s) => N('felt', b * 8 + s + (s % 2 ? 0 : 0), wCh[b][k] + (k ? 12 : 12), 1, s ? 0.55 : 0.75, { pan: -0.35 }))) },
    theme: { beats: 64, wet: 0.5, notes: [
      ...say('bow', 0, 'A', 62, 1), ...say('bow', 8, 'B', 62, 1), ...say('bow', 16, 'C', 62, 1), ...say('bow', 24, 'D', 62, 1),
      ...say('bow', 32, 'A', 62, 0.85, {}, 1, 3), // stops a note early
      ...say('bow', 48, 'C', 62, 0.95), ...say('bow', 56, 'D', 62, 0.95) ] }, // no home note, ever
    tension: { beats: 32, wet: 0.35, notes: [
      ...each(4, b => each(16, s => (s % 8 === 3 || s % 8 === 6) ? [] : [N('pulse', b * 8 + s * 0.5, [50, 46, 43, 45][b] + (s % 8 === 4 ? 7 : s % 8 === 7 ? 12 : 0), 0.3, s % 8 === 0 ? 1 : 0.62, { cut: 1150, len: 0.26 })])),
      ...each(8, b => N('hull', b * 4 + 2.5, 57, 0.4, 0.3, { pan: 0.4, send: 0.6 })),
      ...each(4, b => N('reed', b * 8 + 6, [64, 65, 62, 64][b], 1.8, 0.7, { pan: -0.3 })) ] },
    battle: { beats: 32, wet: 0.35, notes: [
      ...each(8, b => [[0, 40, 1], [1, 40, 0.7], [1.5, 40, 0.55], [2, 43, 0.95], [3, 40, 0.7], [3.25, 43, 0.5], [3.5, 40, 0.6], [3.75, 43, 0.65]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.3, v, { pan: (m - 41.5) * 0.12 }))),
      ...each(8, b => [N('hull', b * 4 + 2, 55, 0.5, 0.7, { pan: 0.25 }), N('hull', b * 4 + 3.5, 60, 0.5, 0.36, { pan: -0.4 })]),
      ...each(32, s => N('tick', s + 0.5, 96, 0.05, 0.34, { pan: s % 2 ? 0.45 : -0.45, len: 0.07 })),
      ...['A', 'B', 'C', 'D'].flatMap((q, b) => [...say('horn', b * 8 + 4, q, 62, 1, { pan: 0.1 }, 0.5), ...say('horn', b * 8 + 4, q, 50, 0.7, { pan: -0.15 }, 0.5)]) ] },
    last: { beats: 32, wet: 0.45, notes: [
      ...each(4, b => GATHER.map((g, k) => N('hull', b * 8 + g, [69, 70, 67, 64][b], 1, 0.5 + 0.1 * k, { pan: -0.25, send: 0.5 }))),
      ...each(4, b => [N('bow', b * 8, [81, 77, 79, 76][b], 7.6, 0.42, { pan: 0.4, att: 1.6, send: 0.6 }), N('reed', b * 8, [57, 62, 55, 57][b], 8, 0.8, { pan: -0.3 })]),
      ...each(32, s => N('tick', s, 94, 0.03, 0.4, {})) ] },
  },
};

// ---------------------------------------------------------------- Chord: 96 bpm, three hands on one net
const cCh = [[50, 57, 62, 69, 74], [53, 57, 62, 65, 69], [55, 62, 67, 69, 74], [57, 62, 64, 67, 69]];
const hand = (steps, pick, pan, v, o = {}) => each(4, b => each(2, h => steps.map((s, k) => N('pluck', b * 8 + h * 4 + s * 0.25, cCh[b][pick[(k + h) % pick.length]] + (o.up ?? 0), 0.5, v * (k ? 0.72 : 1), { pan, ring: 1.1, bright: 0.35, ...o }))));
const hocket = (bar, q, root, v) => TRIES[q].flatMap((s, k) => { // the line passes left, right, left, both; the echo comes from the other hand
  const side = [-0.55, 0.55, -0.55, 0.1][k], t = bar + HALVING[k][0], o = { ring: [1.2, 2, 2.6, 3.6][k], bright: 0.55, send: 0.4 };
  const a = [N('pluck', t, root + s, 1, v * [0.8, 1, 0.95, 1][k], { ...o, pan: side }), N('pluck', t + (k ? 0.25 : 0), root + s - 12, 1, v * 0.62, { ...o, pan: -side })];
  if (k > 1) for (let e = 1; e < HALVING[k][1]; e++) a.push(N('pluck', t + e, root + s, 1, v * (0.6 - 0.1 * e), { ...o, ring: 1.4, pan: e % 2 ? -side : side })); // the others keep the long note alive
  return a;
});
const chord = {
  bpm: 96, bar: 4, stems: {
    bed: { beats: 32, wet: 0.6, notes: [ ...each(4, b => [N('drone', b * 8, [50, 53, 55, 45][b], 9, 0.75, {}), N('bow', b * 8 + 1, [69, 69, 74, 69][b], 6.4, 0.2, { att: 2, rel: 1.2, pan: b % 2 ? 0.5 : -0.5, send: 0.8 })]) ] },
    hands: { beats: 32, wet: 0.4, notes: [...hand([0, 3, 6, 10, 12], [0, 1, 2, 3], -0.6, 0.8), ...hand([2, 5, 8, 14], [1, 2, 4], 0.6, 0.66)] },
    theme: { beats: 64, wet: 0.5, notes: [
      ...hocket(0, 'A', 74, 1), ...hocket(8, 'B2', 74, 1), ...hocket(16, 'C', 74, 1), ...hocket(24, 'D', 74, 1),
      ...hocket(32, 'A', 62, 1), ...hocket(48, 'C', 74, 0.95), ...hocket(56, 'A', 74, 0.95),
      N('pluck', 63.25, 74, 2, 0.8, { ring: 2.6, bright: 0.5, pan: 0.55 }), N('pluck', 63.5, 62, 2, 0.7, { ring: 2.6, bright: 0.5, pan: -0.55 }) ] }, // home, handed over at the last moment
    tension: { beats: 32, wet: 0.3, notes: [
      ...hand([1, 4, 7, 9, 11, 13, 15], [3, 2, 1, 4, 2], 0, 0.62, { ring: 0.7, bright: 0.3 }),
      ...each(16, b => N('pulse', b * 2, [50, 53, 55, 45][b >> 2], 0.4, 0.9, { cut: 1100 })),
      ...each(16, b => N('pulse', b * 2 + 0.75, [57, 57, 62, 57][b >> 2], 0.4, 0.55, { cut: 1100 })) ] },
    battle: { beats: 32, wet: 0.3, notes: [
      ...each(8, b => [[0, 43, 1], [0.75, 47, 0.6], [1.5, 47, 0.7], [2.25, 43, 0.8], [3, 47, 0.7], [3.5, 50, 0.6]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.25, v, { len: 0.3, pan: (m - 46) * 0.12 }))),
      ...each(8, b => [N('hull', b * 4 + 1, 67, 0.4, 0.42, { pan: 0.5 }), N('hull', b * 4 + 3, 67, 0.4, 0.5, { pan: -0.5 })]),
      ...each(64, s => N('tick', s * 0.5 + 0.25, 101, 0.04, 0.24, { pan: s % 2 ? 0.5 : -0.5 })),
      ...['A', 'B2', 'C', 'D'].flatMap((q, b) => [...say('horn', b * 8 + 4, q, 62, 0.9, {}, 0.5), ...TRIES[q].flatMap((s, k) => [N('pluck', b * 8 + 4 + HALVING[k][0] / 2, 62 + s, 1, 1.1, { pan: k % 2 ? 0.5 : -0.5, ring: 2.2, bright: 0.7 }), N('pluck', b * 8 + 4 + HALVING[k][0] / 2, 50 + s, 1, 0.9, { pan: k % 2 ? -0.5 : 0.5, ring: 2.2, bright: 0.7 })])]) ] },
    last: { beats: 32, wet: 0.45, notes: [
      ...each(4, b => GATHER.map((g, k) => N('pluck', b * 8 + g, [81, 77, 79, 76][b], 1, 0.75 + 0.1 * k, { pan: k % 2 ? 0.5 : -0.5, ring: 1.6, bright: 0.7, send: 0.5 }))),
      ...each(64, s => N('pluck', s * 0.5, [62, 62, 62, 64][s >> 4] , 0.12, s % 2 ? 0.34 : 0.5, { damp: true, ring: 0.7, bright: 0.25, pan: s % 2 ? 0.3 : -0.3 })),
      ...each(4, b => N('bow', b * 8, [74, 74, 74, 76][b], 7.6, 0.34, { att: 2, pan: 0, send: 0.7 })) ] },
  },
};

// ---------------------------------------------------------------- title and results
const title = { bpm: 60, bar: 4, stems: { piece: { beats: 72, wet: 0.7, notes: [
  ...each(9, b => [N('drone', b * 8, [50, 50, 46, 43, 45, 50, 46, 43, 45][b], 9, 0.7, {}), N('air', b * 8, 0, 8, 0.24, { f0: 320, f1: 900, pan: b % 2 ? 0.4 : -0.4 })]),
  ...say('felt', 4, 'A', 62, 1, { send: 0.6 }),                                       // a call, alone
  ...say('glass', 16, 'B', 74, 0.8, { pan: 0.25 }), ...say('bow', 24, 'C', 62, 0.8, { pan: -0.3 }),       // three peoples, one at a time
  ...hocket(32, 'D', 74, 0.75),
  ...chordsOf([[50, 57, 62, 69], [46, 53, 62, 65], [43, 55, 62, 67], [45, 57, 62, 64]], 'pad', 0.75).map(n => ({ ...n, t: n.t + 40 })),
  ...say('voice', 40, 'A', 62, 0.8), ...say('glass', 40, 'A', 74, 0.6, { pan: 0.3 }),
  ...say('voice', 48, 'B', 62, 0.85), ...say('bow', 48, 'B', 62, 0.45, { pan: -0.35 }),
  ...say('voice', 56, 'C', 62, 0.85), ...hocket(56, 'C', 74, 0.5),
  ...say('felt', 64, 'A', 62, 0.95, { send: 0.6 }), ...say('glass', 64, 'A', 74, 0.35),   // left hanging on the second note
] } } };

const win = { bpm: 60, beats: 27, loop: false, wet: 0.65, notes: [
  N('drone', 0, 50, 9, 0.6, {}), N('drone', 8, 43, 9, 0.7, {}), N('drone', 15.5, 50, 11, 0.95, {}),
  ...say('bow', 1, 'A', 62, 0.95, { pan: -0.2 }), ...say('glass', 1, 'A', 74, 0.35, { pan: 0.3 }),
  ...[55, 62, 65, 67].map((m, k) => N('pad', 8, m, 3.2, 1, { pan: k * 0.4 - 0.6 })), ...[57, 62, 64, 67].map((m, k) => N('pad', 11, m, 6, 1.1, { pan: k * 0.4 - 0.6 })),
  ...say('voice', 9, 'D', 62, 1, {}), ...say('bow', 9, 'D', 62, 0.6, { pan: -0.35 }), ...hocket(9, 'D', 74, 0.7),
  // home. everyone plays it, one after another
  N('bow', 16, 62, 7, 1, { pan: -0.3, rel: 1.5 }), N('bell', 16, 62, 4, 0.8, {}), N('voice', 16, 62, 8, 0.9, { rel: 1.5 }), N('glass', 16.5, 74, 7, 0.75, { pan: 0.3, rel: 1.8 }), N('pluck', 17, 74, 3, 0.8, { ring: 3.6, bright: 0.5, pan: 0.5 }), N('pluck', 17.25, 69, 3, 0.7, { ring: 3.6, bright: 0.5, pan: -0.5 }),
  ...[50, 57, 62, 69].map((m, k) => N('reed', 16, m, 8.5, 0.7, { pan: k * 0.4 - 0.6 })),
  N('glass', 19, 78, 5, 0.42, { pan: -0.2, rel: 2 }), N('felt', 21, 69, 2, 0.5, {}), N('felt', 22, 74, 3, 0.45, {}), // the third, once, late and quiet: it cost something
] };
const lose = { bpm: 60, beats: 16, loop: false, wet: 0.75, notes: [
  N('drone', 0, 46, 10, 0.8, {}), N('drone', 7, 43, 8, 0.7, {}), N('air', 6, 0, 10, 0.4, { f0: 900, f1: 260, peak: 0.3 }),
  ...[53, 58, 62].map((m, k) => N('reed', 0.5, m, 7, 0.5, { pan: k * 0.5 - 0.5 })),
  ...say('bow', 1.5, 'A', 62, 0.95, {}), N('felt', 1, 50, 2, 0.6, {}), N('felt', 4.5, 50, 2, 0.45, {}),
  N('glass', 9, 74, 0.5, 0.5, {}), N('glass', 9.5, 81, 1, 0.5, {}), N('glass', 10.5, 79, 1.2, 0.36, { rel: 2 }), // asked once more; it does not finish
] };

export const SETS = { title, ebb, wane, chord };
export const PIECES = { win, lose };
for (const s of Object.values(SETS)) for (const [k, d] of Object.entries(s.stems)) { d.bpm = s.bpm; d.seed = 5 + k.length * 3; }
