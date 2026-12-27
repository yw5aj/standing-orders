// The score.
//
// MOTIF. Four notes over D: 1 - 5 - 4 - 2, lasting 1/2, 1, 2, 4 beats. Each note is twice as long as the one before: it leans out,
// comes most of the way back, and waits one step short of home. It is an order that nobody has called off.
// RULE. Home (1 after 2) is heard once in the whole game: in 'homeB', when the last card of mission 9 is on the screen. Not in a
// theme, not in the victory piece, not in an effect. tools/audio_check.py home  proves it. F sharp is kept for that moment too.
// The soft piano ('felt') belongs to Xiaoman. Nobody else plays it: the title, m1, the city that lives on her light, her question, home.
//
// Wheatport (wane): worn brass, low strings, radio. The Reef (chord): plucked filaments and sea, never a bow or a breath.
// The Swell (ebb): breath, rope, wind in silk; when the giant shrinks they sleep and one person holds one note.

const HALVING = [[-0.5, 0.5], [0, 1], [1, 2], [3, 4]]; // [beat, length] against the downbeat
const TRIES = { A: [0, 7, 5, 2], B: [0, 8, 7, 3], B2: [0, 9, 7, 3], C: [0, 10, 7, 5], D: [0, 12, 7, 2] }; // each reaches higher for the same slow fall
export const MOTIF = { degrees: TRIES.A, halving: HALVING };

const N = (i, t, m, d, v, o = {}) => ({ i, t, m, d, v, o });
/** one statement: root = midi of "1", scale 0.5 = the battle form, count < 4 = broken off */
const say = (i, bar, q, root, v, o = {}, scale = 1, count = 4) => TRIES[q].slice(0, count).map((s, k) => N(i, bar + HALVING[k][0] * scale, root + s, HALVING[k][1] * scale * 0.96, v * [0.78, 1, 0.94, 0.95][k], o));
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
const chordsOf = (list, i, v, o = {}, len = 8) => list.flatMap((ch, b) => ch.map((m, k) => N(i, b * len, m, len, v * (k === 0 ? 1.1 : 0.9), { pan: (k / Math.max(1, ch.length - 1) - 0.5) * (o.width ?? 0.9), ...o })));
const GATHER = [0, 4, 6, 7, 7.5]; // the clock of the last minutes: the motif's lengths backwards, so it gathers speed

// ---------------------------------------------------------------- The Swell: 60 bpm, waves of 8 beats
const eCh = [[50, 57, 62, 69], [46, 53, 62, 65, 67], [50, 55, 62, 65, 69], [45, 57, 62, 64, 67]];
const eRise = [[50, 57, 62, 64, 69, 74, 76], [46, 53, 60, 65, 67, 74, 77], [55, 62, 65, 67, 69, 74, 79], [57, 62, 64, 67, 69, 76, 79]];
const ebb = {
  bpm: 60, bar: 4, stems: {
    bed: { beats: 32, wet: 0.7, notes: [ ...chordsOf(eCh, 'pad', 0.9), ...each(4, b => [N('drone', b * 8, [50, 46, 43, 45][b], 9, 0.6), N('air', b * 8 + 0.5, 0, 7.4, 0.42, { f0: 420, f1: 2100, q: 1.4, peak: 0.6, pan: b % 2 ? 0.45 : -0.45 })]), N('creak', 6.4, 62, 1.1, 0.5, { pan: -0.5 }), N('creak', 21.8, 57, 1.5, 0.55, { pan: 0.55 }) ] },
    theme: { beats: 64, wet: 0.75, notes: [ ...['A', 'B', 'C', 'D'].flatMap((q, b) => [...say('voice', b * 8, q, 62, 1, { pan: -0.12 }), ...say('voice', b * 8, q, 74, 0.5, { pan: 0.2, air: 0.6 })]),
      ...say('voice', 32, 'A', 62, 0.9, { pan: 0.2 }), ...say('voice', 48, 'C', 62, 1, { pan: -0.12 }), ...say('voice', 48, 'C', 74, 0.5, { pan: 0.2 }), ...say('voice', 56, 'A', 62, 0.9) ] },
    flood: { beats: 32, wet: 0.7, notes: each(4, b => eRise[b].map((m, k) => N('pad', b * 8 + k * 0.72, m + 12, 3.6 - k * 0.12, 0.35 + k * 0.13, { pan: -0.7 + k * 0.23, peak: 0.6, send: 0.5 }))) }, // each wave climbs, and the next climbs over it
    held: { beats: 32, wet: 0.9, notes: [ N('voice', 0, 69, 16.6, 0.8, { att: 1.6, rel: 1.6, air: 0.5 }), N('voice', 16, 69, 16.6, 0.8, { att: 1.6, rel: 1.6, air: 0.5 }), N('creak', 11, 57, 0.8, 0.3, { pan: 0.3, r0: 14, r1: 30, send: 0.7 }) ] }, // everyone is asleep; one of them is holding the rope
    tension: { beats: 32, wet: 0.4, notes: [ ...each(4, b => [0, 0.75, 1.5, 2, 2.75, 3.5].flatMap(s => [0, 4].map(h => N('pulse', b * 8 + h + s, [50, 46, 43, 45][b] + (s === 1.5 || s === 3.5 ? 12 : s === 2.75 ? 19 : 0), 0.4, s === 0 ? 1 : 0.7, { cut: 1500, pan: (s % 1.5) ? 0.2 : -0.2 })))), ...each(8, b => N('creak', b * 4 + 3, b % 2 ? 57 : 62, 0.8, 0.55, { pan: b % 2 ? 0.55 : -0.55, r0: 26, r1: 60 })) ] },
    battle: { beats: 32, wet: 0.35, notes: [
      ...each(8, b => [[0, 41, 1], [0.75, 45, 0.6], [1.5, 41, 0.85], [2, 48, 0.7], [2.75, 41, 0.75], [3.25, 45, 0.55], [3.5, 48, 0.7]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.3, v, { pan: (m - 44) * 0.09 }))),
      ...each(8, b => [N('wood', b * 4 + 1, 69, 0.3, 0.7, { pan: 0.35 }), N('wood', b * 4 + 3, 62, 0.3, 0.8, { pan: -0.35 })]), ...each(8, b => N('air', b * 4 + 2.2, 0, 1.9, 0.55, { f0: 700, f1: 2300, q: 1.6, peak: 0.85, pan: b % 2 ? 0.5 : -0.5 })), // sails cracking full
      ...['A', 'B', 'C', 'D'].flatMap((q, b) => [...say('horn', b * 8 + 4, q, 62, 0.8, { pan: -0.1 }, 0.5), ...say('voice', b * 8 + 4, q, 62, 1.1, { pan: 0.2, att: 0.05, rel: 0.3 }, 0.5), ...say('horn', b * 8 + 4, q, 50, 0.5, { pan: 0.15 }, 0.5)]) ] },
    last: { beats: 32, wet: 0.6, notes: [ ...each(4, b => GATHER.map((g, k) => N('bell', b * 8 + g, [81, 77, 79, 76][b], 1, 0.5 + 0.1 * k, { pan: 0.3 }))), ...each(4, b => [N('voice', b * 8, [69, 74, 74, 79][b], 7.2, 0.62, { pan: -0.35 }), N('voice', b * 8, [62, 65, 67, 69][b], 7.2, 0.5, { pan: 0.35 })]) ] },
  },
};

// ---------------------------------------------------------------- Wheatport: 72 bpm, a band with fewer players each verse
const wCh = [[50, 57, 62, 69], [46, 53, 62, 65], [43, 55, 62, 67], [45, 57, 64, 69]];
const wane = {
  bpm: 72, bar: 4, losses: ['strings', 'horns', 'radio'], stems: {
    bed: { beats: 32, wet: 0.45, notes: each(4, b => [N('drone', b * 8, [50, 46, 43, 45][b], 9, 0.8), N('bow', b * 8, [50, 46, 43, 45][b], 7.4, 0.55, { att: 1.2, rel: 0.8, pan: -0.25 }), N('bow', b * 8, [57, 53, 50, 57][b], 7.4, 0.45, { att: 1.5, rel: 0.8, pan: 0.25 })]) },
    horns: { beats: 32, wet: 0.45, notes: [ ...[[57, 62], [58, 65], [55, 62], [57, 62]].flatMap((ch, b) => ch.map((m, k) => N('brass', b * 8, m, b === 3 ? 4.3 : b === 1 ? 4.3 : 7.4, 0.55, { lit: 0.15, att: 0.6, rel: 0.8, pan: k * 0.8 - 0.4 }))), N('brass', 28.5, 61, 2.6, 0.5, { lit: 0.15, att: 0.3 }) ] },
    strings: { beats: 32, wet: 0.5, notes: [[0, 65, 3], [3, 64, 5], [8, 65, 5], [13, 60, 3], [16, 62, 4], [20, 55, 4], [24, 62, 4.4], [28.5, 61, 3.3]].flatMap(([t, m, d]) => [N('bow', t, m, d, 0.6, { pan: 0.35, att: 0.5, rel: 0.6, send: 0.5 }), N('bow', t + 0.03, m - 12, d, 0.5, { pan: 0.65, att: 0.6, rel: 0.6, send: 0.5 })]) },
    radio: { beats: 32, wet: 0.5, notes: each(4, b => [[2, 0.12], [2.3, 0.12], [2.6, 0.3], [3.2, 0.6]].flatMap(([s, d], k) => [N('beep', b * 8 + s + (b % 2 ? 2.5 : 0), [81, 81, 86, 81][b], d, 0.55, { pan: b % 2 ? 0.6 : -0.6, send: 0.5 })])) }, // someone keying, far down the river: short, short, long, longer
    theme: { beats: 64, wet: 0.5, notes: [ ...['A', 'B', 'C', 'D'].flatMap((q, b) => say('brass', b * 8, q, 62, 1, { lit: 0.45 })), ...say('brass', 32, 'A', 62, 0.85, { lit: 0.3 }, 1, 3), ...say('brass', 48, 'C', 62, 0.95, { lit: 0.45 }), ...say('brass', 56, 'D', 62, 0.95, { lit: 0.5 }) ] },
    tension: { beats: 32, wet: 0.35, notes: [ ...each(4, b => each(16, s => (s % 8 === 3 || s % 8 === 6) ? [] : [N('pulse', b * 8 + s * 0.5, [50, 46, 43, 45][b] + (s % 8 === 4 ? 7 : s % 8 === 7 ? 12 : 0), 0.3, s % 8 === 0 ? 1 : 0.62, { cut: 1150, len: 0.26 })])), ...each(8, b => N('hull', b * 4 + 2.5, 57, 0.4, 0.3, { pan: 0.4, send: 0.6 })), ...each(4, b => N('brass', b * 8 + 6, [57, 58, 55, 57][b], 1.8, 0.5, { pan: -0.3, lit: 0.3, att: 0.5 })) ] },
    battle: { beats: 32, wet: 0.35, notes: [
      ...each(8, b => [[0, 40, 1], [1, 40, 0.7], [1.5, 40, 0.55], [2, 43, 0.95], [3, 40, 0.7], [3.25, 43, 0.5], [3.5, 40, 0.6], [3.75, 43, 0.65]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.3, v, { pan: (m - 41.5) * 0.12 }))),
      ...each(8, b => [N('hull', b * 4 + 2, 55, 0.5, 0.7, { pan: 0.25 }), N('hull', b * 4 + 3.5, 60, 0.5, 0.36, { pan: -0.4 })]), ...each(32, s => N('tick', s + 0.5, 94, 0.05, 0.3, { pan: s % 2 ? 0.45 : -0.45, len: 0.07 })),
      ...['A', 'B', 'C', 'D'].flatMap((q, b) => [...say('horn', b * 8 + 4, q, 62, 1, { pan: 0.1 }, 0.5), ...say('brass', b * 8 + 4, q, 50, 0.9, { pan: -0.15, lit: 0.9 }, 0.5)]) ] },
    last: { beats: 32, wet: 0.45, notes: [ ...each(4, b => GATHER.map((g, k) => N('hull', b * 8 + g, [69, 70, 67, 64][b], 1, 0.5 + 0.1 * k, { pan: -0.25, send: 0.5 }))), ...each(4, b => [N('bow', b * 8, [69, 65, 67, 64][b], 7.4, 0.5, { pan: 0.4, att: 1.6, send: 0.6 }), N('brass', b * 8, [57, 62, 55, 57][b], 7.4, 0.4, { pan: -0.3, lit: 0.2, att: 0.9 })]) ] },
  },
};

// ---------------------------------------------------------------- The Reef: 96 bpm, three currents through one net
const cCh = [[50, 57, 62, 69, 74], [53, 57, 62, 65, 69], [55, 62, 67, 69, 74], [57, 62, 64, 67, 69]];
const hand = (steps, pick, pan, v, o = {}) => each(4, b => each(2, h => steps.map((s, k) => N('pluck', b * 8 + h * 4 + s * 0.25, cCh[b][pick[(k + h) % pick.length]], 0.5, v * (k ? 0.72 : 1), { pan, ring: 1.1, bright: 0.35, ...o }))));
const hocket = (bar, q, root, v) => TRIES[q].flatMap((s, k) => { // the line passes left, right, left, both; the echo comes from the other side
  const side = [-0.55, 0.55, -0.55, 0.1][k], t = bar + HALVING[k][0], o = { ring: [1.2, 2, 2.6, 3.6][k], bright: 0.55, send: 0.4 }, a = [N('pluck', t, root + s, 1, v * [0.8, 1, 0.95, 1.05][k], { ...o, pan: side }), N('pluck', t + (k ? 0.25 : 0), root + s - 12, 1, v * 0.62, { ...o, pan: -side })];
  if (k > 1) for (let e = 1; e < HALVING[k][1]; e++) a.push(N('pluck', t + e, root + s, 1, v * (0.6 - 0.1 * e), { ...o, ring: 1.4, pan: e % 2 ? -side : side })); return a;
});
const sea = (beats, v, step = 10.667) => each(Math.round(beats / step), b => [N('air', b * step, 0, step * 1.15, v, { f0: 260, f1: 1100, q: 0.7, peak: 0.62, pan: b % 2 ? 0.6 : -0.6 }), N('air', b * step + 3, 0, step * 0.9, v * 0.7, { f0: 500, f1: 1700, q: 0.8, peak: 0.4, pan: b % 2 ? -0.5 : 0.5 })]); // three waves to four chords: it never lines up
const chord = {
  bpm: 96, bar: 4, stems: {
    bed: { beats: 32, wet: 0.6, notes: [ ...sea(32, 0.8), ...each(4, b => [N('drone', b * 8, [50, 53, 55, 45][b], 9, 0.6), N('pad', b * 8, [57, 57, 62, 57][b], 8, 0.5, { peak: 0.7 })]) ] },
    hands: { beats: 32, rate: 24000, wet: 0.4, notes: [...hand([0, 3, 6, 10, 12], [0, 1, 2, 3], -0.6, 0.8), ...hand([2, 5, 8, 14], [1, 2, 4], 0.6, 0.66)] },
    theme: { beats: 64, rate: 24000, wet: 0.5, notes: [ ...hocket(0, 'A', 74, 1), ...hocket(8, 'B2', 74, 1), ...hocket(16, 'C', 74, 1), ...hocket(24, 'D', 74, 1), ...hocket(32, 'A', 62, 1), ...hocket(48, 'C', 74, 0.95), ...hocket(56, 'A', 74, 0.95) ] },
    tension: { beats: 32, wet: 0.3, notes: [ ...hand([1, 4, 7, 9, 11, 13, 15], [3, 2, 1, 4, 2], 0, 0.62, { ring: 0.7, bright: 0.3 }), ...each(16, b => N('pulse', b * 2, [50, 53, 55, 45][b >> 2], 0.4, 0.9, { cut: 1100 })), ...each(16, b => N('pulse', b * 2 + 0.75, [57, 57, 62, 57][b >> 2], 0.4, 0.55, { cut: 1100 })) ] },
    battle: { beats: 32, wet: 0.3, notes: [
      ...each(8, b => [[0, 43, 1], [0.75, 47, 0.6], [1.5, 47, 0.7], [2.25, 43, 0.8], [3, 47, 0.7], [3.5, 50, 0.6]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.25, v, { len: 0.3, pan: (m - 46) * 0.12 }))), ...each(8, b => [N('hull', b * 4 + 1, 67, 0.4, 0.42, { pan: 0.5 }), N('hull', b * 4 + 3, 67, 0.4, 0.5, { pan: -0.5 })]),
      ...['A', 'B2', 'C', 'D'].flatMap((q, b) => TRIES[q].flatMap((s, k) => [0, 0.09, 0.18].flatMap((e, j) => [N('pluck', b * 8 + HALVING[k][0] + e, 62 + s, HALVING[k][1] - 0.2, 1.1 - j * 0.35, { pan: [-0.5, 0.5, 0][j], ring: 2.6, bright: 0.75, damp: true }), N('pluck', b * 8 + HALVING[k][0] + e, 74 + s, HALVING[k][1] - 0.2, 0.7 - j * 0.25, { pan: [0.5, -0.5, 0][j], ring: 2.6, bright: 0.6, damp: true })]))) ] }, // the whip: every note struck by three towers
    last: { beats: 32, wet: 0.45, notes: [ ...each(4, b => GATHER.map((g, k) => N('pluck', b * 8 + g, [81, 77, 79, 76][b], 1, 0.75 + 0.1 * k, { pan: k % 2 ? 0.5 : -0.5, ring: 1.6, bright: 0.7, send: 0.5 }))), ...each(32, s => N('pluck', s, [62, 62, 62, 64][s >> 3], 0.12, 0.5, { damp: true, ring: 0.7, bright: 0.25, pan: s % 2 ? 0.3 : -0.3 })), ...each(4, b => N('pad', b * 8, [74, 74, 74, 76][b], 8, 0.6, { peak: 0.75, send: 0.7 })) ] },
  },
};

// ---------------------------------------------------------------- scenes of their own
const title = { bpm: 60, bar: 4, stems: { piece: { beats: 56, rate: 12000, wet: 0.7, notes: [
  ...each(7, b => [N('drone', b * 8, [50, 50, 46, 43, 45, 46, 43][b], 9, 0.75), N('air', b * 8, 0, 8, 0.4, { f0: 240, f1: 800, pan: b % 2 ? 0.4 : -0.4 })]),
  ...say('felt', 4, 'A', 62, 1, { send: 0.6 }), ...say('brass', 16, 'B', 62, 0.7, { pan: -0.3, lit: 0.25 }), ...hocket(24, 'D', 74, 0.7), ...say('voice', 32, 'C', 62, 0.8, { pan: 0.25 }), // her, then three peoples, one at a time
  ...chordsOf([[46, 53, 62, 65], [43, 55, 62, 67]], 'pad', 0.75).map(n => ({ ...n, t: n.t + 32 })), ...say('brass', 40, 'D', 62, 0.6, { pan: -0.3, lit: 0.35 }), ...say('voice', 40, 'D', 62, 0.6, { pan: 0.3 }), ...say('felt', 48, 'A', 62, 0.95, { send: 0.6 }) ] } } };
// m6. The city in daylight. One instrument. B natural is the colour of daylight here and in 'dawn'.
const cityL = [[50, 57], [55, 59], [52, 59], [45, 57], [50, 57], [55, 59]];
const city = { bpm: 66, bar: 4, stems: { piece: { beats: 48, wet: 0.45, notes: [ ...cityL.flatMap(([a, b], k) => [N('felt', k * 8, a, 2, 0.5, { pan: -0.15 }), N('felt', k * 8 + 2, b, 2, 0.34, { pan: -0.1 }), N('felt', k * 8 + 4, a, 2, 0.38, { pan: -0.15 }), N('felt', k * 8 + 6, b, 2, 0.3, { pan: -0.1 })]),
  ...say('felt', 1, 'A', 74, 0.8, { pan: 0.15 }), N('felt', 10, 71, 2, 0.55, { pan: 0.15 }), N('felt', 12, 74, 2, 0.5, { pan: 0.15 }), N('felt', 14, 69, 2, 0.45, { pan: 0.15 }), ...say('felt', 17, 'B2', 74, 0.75, { pan: 0.15 }), N('felt', 27, 72, 3, 0.45, { pan: 0.15 }), ...say('felt', 33, 'A', 74, 0.8, { pan: 0.15 }), N('felt', 42, 71, 2, 0.5, { pan: 0.15 }), N('felt', 44, 67, 3, 0.42, { pan: 0.15 }) ] } } };
// m9. The last approach. Wheatport sets out alone; the Reef and the Swell join when they join on the map.
const aCh = [[50, 57], [46, 53], [43, 50], [45, 57]];
const approach = { bpm: 88, bar: 4, stems: {
  march: { beats: 32, wet: 0.35, notes: [ ...each(4, b => [N('drone', b * 8, aCh[b][0], 9, 0.7), ...aCh[b].map((m, k) => N('bow', b * 8, m, 7.5, 0.6, { att: 0.6, rel: 0.6, pan: k * 0.5 - 0.25 }))]), ...each(16, b => [N('tom', b * 2, 40, 0.3, b % 2 ? 0.55 : 0.8), N('tom', b * 2 + 1.5, 43, 0.3, 0.4, { pan: 0.2 })]), ...['A', 'B', 'C', 'D'].flatMap((q, b) => say('brass', b * 8 + 1, q, 62, 0.95, { lit: 0.5 })) ] },
  reef: { beats: 32, rate: 24000, wet: 0.4, notes: each(4, b => each(2, h => [0, 3, 6, 8, 10, 13].map((s, k) => N('pluck', b * 8 + h * 4 + s * 0.25, [[62, 69, 74, 81, 74, 69], [62, 65, 74, 77, 74, 65], [62, 67, 74, 79, 74, 67], [57, 64, 69, 76, 74, 64]][b][(k + h) % 6], 0.5, k ? 0.55 : 0.8, { pan: k % 2 ? 0.55 : -0.55, ring: 1.3, bright: 0.45 })))) },
  swell: { beats: 32, wet: 0.65, notes: [ ...each(4, b => eRise[b].slice(1).map((m, k) => N('pad', b * 8 + k * 0.9, m + 12, 3.4, 0.35 + k * 0.12, { pan: -0.6 + k * 0.24, peak: 0.6 }))), ...['A', 'B', 'C', 'D'].flatMap((q, b) => say('voice', b * 8 + 1, q, 62, 0.8, { pan: 0.25 })) ] },
  drive: { beats: 32, wet: 0.35, notes: [ ...each(8, b => [[0, 41, 1], [0.5, 45, 0.5], [1, 41, 0.7], [1.5, 45, 0.5], [2, 48, 0.9], [2.75, 41, 0.6], [3.25, 45, 0.6], [3.5, 48, 0.7]].map(([s, m, v]) => N('tom', b * 4 + s, m, 0.3, v, { pan: (m - 44) * 0.1 }))), ...each(4, b => N('pulse', b * 8, aCh[b][0], 0.4, 1, { cut: 1500 })), ...['A', 'B', 'C', 'D'].flatMap((q, b) => [...say('horn', b * 8 + 5, q, 62, 0.75, { pan: -0.2 }, 0.5)]) ] },
} };
export const SETS = { title, ebb, wane, chord, city, approach };

// ---------------------------------------------------------------- one-off pieces
const once = (bpm, beats, notes, o = {}) => ({ bpm, beats, loop: false, wet: 0.65, notes, ...o });
export const PIECES = {
  // a skirmish won: warm, proud, and not home
  win: once(66, 20, [ N('drone', 0, 50, 9, 0.6), N('drone', 8, 43, 12, 0.8), ...say('brass', 1, 'A', 62, 0.9, { pan: -0.2, lit: 0.4 }), ...[55, 62, 67, 71].map((m, k) => N('pad', 8, m, 9, 1, { pan: k * 0.4 - 0.6, peak: 0.35 })), ...say('brass', 9, 'D', 62, 1, { lit: 0.7 }), ...say('voice', 9, 'D', 62, 0.7, { pan: 0.35 }), ...hocket(9, 'D', 74, 0.6), N('bow', 12, 55, 6, 0.7, { rel: 1.8, pan: -0.3 }), N('bow', 12, 43, 6, 0.7, { rel: 1.8, pan: 0.3 }), N('brass', 16, 67, 3, 0.45, { rel: 1.6, lit: 0.2 }) ]),
  lose: once(60, 14, [ N('drone', 0, 46, 10, 0.8), N('drone', 7, 43, 7, 0.7), N('air', 6, 0, 8, 0.6, { f0: 900, f1: 260, peak: 0.3 }), ...[53, 58].map((m, k) => N('bow', 0.5, m, 7, 0.45, { att: 1, rel: 1, pan: k - 0.5 })), ...say('brass', 1.5, 'A', 62, 0.85, { lit: 0.2 }), N('brass', 9, 62, 0.45, 0.45, { lit: 0.1 }), N('brass', 9.5, 69, 0.9, 0.45, { lit: 0.1 }), N('brass', 10.5, 67, 1, 0.3, { lit: 0.1, rel: 1.6 }) ]), // asked once more; it does not finish
  // a mission done: nobody cheers. It loops under the closing cards.
  after: { bpm: 60, beats: 32, wet: 0.75, notes: [ ...each(4, b => [N('drone', b * 8, [43, 50, 46, 45][b], 9, 0.7), N('air', b * 8, 0, 8, 0.3, { f0: 260, f1: 700, pan: b % 2 ? 0.4 : -0.4 })]), ...say('bow', 5, 'A', 62, 0.6, { att: 0.3, rel: 0.8, pan: -0.2 }), ...say('bow', 21, 'C', 62, 0.5, { att: 0.3, rel: 0.8, pan: 0.2 }) ] },
  // m1. The gate opens, and far behind you it gets light.
  dawn: once(60, 15, [ N('air', 0, 0, 7, 1, { f0: 180, f1: 1500, peak: 0.75, q: 0.6 }), N('drone', 0, 43, 14, 1), ...[50, 55, 59, 62, 67, 71, 74].map((m, k) => N('pad', 0.8 + k * 0.55, m, 11.5 - k * 0.7, 0.7 + k * 0.05, { peak: 0.5, pan: k * 0.24 - 0.7 })), ...say('brass', 4.5, 'D', 62, 0.9, { lit: 0.35, rel: 1.2 }), N('bow', 5, 55, 6.5, 0.6, { att: 2, rel: 2, pan: -0.4 }), N('bow', 5, 62, 6.5, 0.5, { att: 2, rel: 2, pan: 0.4 }), N('felt', 11.5, 71, 2, 0.35), N('felt', 12, 74, 2, 0.3) ]),
  // m1. "Copy. Hold until--"  Three notes, and the fourth is taken away with the room around it.
  until: once(60, 6, [ ...say('felt', 0.5, 'A', 62, 1, { send: 0.8 }), N('drone', 0, 50, 5, 0.35) ], { cut: 3.72, wet: 0.8 }),
  // m3. The whole people breathe out, one after another, and sleep.
  asleep: once(60, 7, [ N('air', 0, 0, 5.5, 0.9, { f0: 1700, f1: 260, peak: 0.12, q: 1 }), ...[74, 69, 65, 62, 57].map((m, k) => N('voice', k * 0.62, m, 0.9, 0.7 - k * 0.09, { att: 0.12, rel: 1.4, pan: (k % 2 ? 1 : -1) * (0.6 - k * 0.1), air: 1.4 })), N('creak', 3.6, 57, 1.2, 0.35, { r0: 40, r1: 12, send: 0.8 }) ]),
  // m5. What the Reef has always said: 1, 5. Hard, from every tower.
  threat: once(60, 3.2, [0, 0.1, 0.21].flatMap((e, j) => [N('pluck', e, 50, 2, 1 - j * 0.2, { ring: 1.2, bright: 0.9, pan: j * 0.5 - 0.5 }), N('pluck', 0.55 + e, 57, 2, 1 - j * 0.2, { ring: 3, bright: 0.9, pan: 0.5 - j * 0.5 }), N('pluck', 0.55 + e, 69, 2, 0.6 - j * 0.15, { ring: 2.4, bright: 0.8, pan: j * 0.5 - 0.5 })]), { rate: 24000 }),
  // ...and the word that was always behind it: 4, 2. One tower, quite near.
  please: once(60, 6, [ N('pluck', 0.9, 67, 2, 0.95, { ring: 3.2, bright: 0.35, send: 0.5 }), N('pluck', 2.9, 64, 3, 0.9, { ring: 4, bright: 0.3, send: 0.6 }), N('pluck', 2.94, 52, 3, 0.45, { ring: 4, bright: 0.25, send: 0.6 }) ], { rate: 24000 }),
  // m8. A learned voice says her four notes, each exactly as long as it should be. Nothing answers but the wire.
  refused: once(72, 9, [ ...say('beep', 0.6, 'A', 74, 1, { send: 0.15 }).map(n => ({ ...n, d: n.d * 0.55 })), ...say('beep', 0.6, 'A', 62, 0.6, { send: 0.15 }).map(n => ({ ...n, d: n.d * 0.55 })), N('air', 5.4, 0, 3, 0.5, { f0: 1300, f1: 900, q: 2, peak: 0.1, send: 0.1 }) ]),
  // m8. Her question, as she plays it.
  question: once(60, 9, [ ...say('felt', 0.6, 'A', 62, 0.9, { send: 0.7 }) ]),
  // m9. The finger lifts. She hears it, and it still hangs.
  today: once(60, 13, [ ...say('felt', 0.6, 'A', 62, 0.9, { send: 0.7 }), ...[43, 55, 62, 67, 71].map((m, k) => N('pad', 5 + k * 0.3, m, 7.5, 0.6 + k * 0.05, { peak: 0.55, pan: k * 0.35 - 0.7 })), N('voice', 8, 67, 3.5, 0.35, { pan: 0.3, att: 1, rel: 1.6 }), N('brass', 8, 59, 3.5, 0.3, { pan: -0.3, att: 1, lit: 0.1, rel: 1.6 }) ]),
  // m9. On the way back: all of them play what is left of the tune, and it goes round for as long as the cards take.
  homeA: { bpm: 60, beats: 32, wet: 0.7, notes: [ ...each(4, b => [N('drone', b * 8, [43, 46, 50, 45][b], 9, 0.7), ...[[55, 59, 62], [53, 58, 62], [57, 62, 65], [57, 62, 64]][b].map((m, k) => N('pad', b * 8, m, 8, 0.8, { pan: k * 0.6 - 0.6 }))]), ...say('brass', 1, 'A', 62, 0.6, { lit: 0.2, pan: -0.25 }), ...hocket(9, 'A', 74, 0.6), ...say('voice', 17, 'C', 62, 0.65, { pan: 0.25 }), ...say('bow', 25, 'A', 62, 0.6, { pan: -0.1, rel: 0.8 }) ] },
  // m9, the last card. Home: the only one in the game. The third is there at last, once, late and quiet.
  homeB: once(60, 27, [ N('air', 0, 0, 5, 0.35, { f0: 700, f1: 260, peak: 0.2 }), N('drone', 0, 45, 8, 0.45), ...say('felt', 2, 'A', 62, 1, { send: 0.65 }),
    N('felt', 9, 62, 4, 1, { send: 0.6 }), N('felt', 9, 50, 4, 0.7, { send: 0.6 }), N('drone', 9, 50, 17, 0.75), ...[50, 57, 62, 66, 69].map((m, k) => N('pad', 9.2, m, 15, 0.7, { peak: 0.3, pan: k * 0.35 - 0.7 })),
    N('brass', 11, 62, 8, 0.6, { lit: 0.25, att: 0.5, rel: 2, pan: -0.35 }), N('voice', 12, 62, 8, 0.6, { att: 0.8, rel: 2, pan: 0.35 }), N('voice', 12, 74, 8, 0.3, { att: 1, rel: 2, pan: 0.2 }), N('pluck', 13, 74, 3, 0.7, { ring: 3.6, bright: 0.45, pan: 0.5, send: 0.5 }), N('pluck', 13.25, 69, 3, 0.6, { ring: 3.6, bright: 0.45, pan: -0.5, send: 0.5 }), N('bow', 11, 50, 9, 0.6, { att: 1, rel: 2.5 }),
    N('felt', 17, 78, 3, 0.5, { send: 0.7 }), N('felt', 19, 74, 4, 0.42, { send: 0.7 }) ]),
};
for (const s of Object.values(SETS)) for (const [k, d] of Object.entries(s.stems)) { d.bpm = s.bpm; d.seed = 5 + k.length * 3; }
