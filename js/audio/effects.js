// Every effect, as a recipe for the kit. Pitched parts use only D E G A (and C), so they sit inside any faction's music.
// Mankind: metal, breath, reeds, things with a grip. The Slow: ringing without a blow. The Falling: a curve and where it ends.
// A delay is something one hears. An order is the report cut in two: E A when it leaves (light.sent), G D when it has arrived (light.here),
// and the silence between them is the distance. A standing order that goes off by itself has only the second half: nobody sent it.
import { SAMPLES } from './samples.js';
const V = (n, f) => Array.from({ length: n }, (_, i) => f(i)); // small variations of one sound
const note = m => 440 * 2 ** ((m - 69) / 12);

// The interface's parts. knock: 60-140 Hz for headphones, 450-760 Hz for a phone, whose speaker plays nothing below about 300.
const knock = (k, t, g, d, size = 1) => { k.tone(t, { f: 138 * size, f2: 68 * size, slide: 0.05, a: 0.0015, d: d * 1.5, g: 0.2 * g, send: 0.1 }); k.tone(t, { type: 'triangle', f: 760 * size, f2: 450 * size, slide: 0.022, a: 0.001, d, g: 0.42 * g, lp: 1900, send: 0.3 }); k.noise(t, { f: 1000 * size, a: 0.0008, d: 0.014, g: 0.3 * g, q: 0.9, send: 0.3 }); };
// glass: two partials 9 cents apart, and one at 2.76 times (a bar, not a string) that dies three times sooner
const glass = (k, t, f, { f2 = 0, a = 0.003, d, g, lp = 0, lp2 = 0, slide = 0, send = 0.35 }) => { const o = { a, lp, lp2, slide, send }; k.tone(t, { ...o, f, f2, d, g: g * 0.6, det: -4 }); k.tone(t, { ...o, f, f2, d: d * 0.85, g: g * 0.5, det: 5 }); k.tone(t, { ...o, f: f * 2.76, f2: f2 * 2.76, d: d * 0.35, g: g * 0.2 }); };
const air = (k, t, f, f2, d, g, send = 0.3, a = 0.002) => k.noise(t, { colour: 'pink', f, f2, a, d, g, q: 0.8, send });

const fx = {
  // --- interface: the console of an old warship. Every sound is made of the same four things: a relay that knocks in the hull, one glassy
  // partial pair that beats slowly, a breath of static, the room behind it. They differ in shape: what comes first, and which way it moves.
  'ui.tap': { len: 0.085, wet: 0, make: k => { knock(k, 0, 0.8, 0.045); glass(k, 0, 587, { d: 0.05, g: 0.13 }); } }, // the contact alone
  'ui.select': { len: 0.34, fade: 0.15, space: 'deep', wet: 0.45, make: k => { knock(k, 0, 0.75, 0.06); glass(k, 0.004, 440, { f2: 466, d: 0.22, g: 0.26, slide: 0.12 }); air(k, 0, 1100, 1700, 0.07, 0.16); } }, // a lamp comes up
  'ui.order': { len: 0.62, fade: 0.3, space: 'deep', wet: 0.7, make: k => { knock(k, 0, 0.9, 0.06); glass(k, 0.006, 784, { f2: 698, d: 0.5, g: 0.34, slide: 0.36, lp: 5200, lp2: 620, send: 0.4 }); air(k, 0.004, 3200, 700, 0.3, 0.26, 0.4); } }, // contact, then it leaves: lower, duller, farther
  'ui.confirm': { len: 0.55, fade: 0.25, space: 'deep', wet: 0.5, make: k => { knock(k, 0, 0.6, 0.05); knock(k, 0.085, 0.95, 0.09, 0.9); glass(k, 0.088, 392, { d: 0.36, g: 0.3 }); air(k, 0.085, 1300, 800, 0.1, 0.18); } }, // pulls in, latches, holds
  'ui.back': { len: 0.52, fade: 0.16, space: 'deep', wet: 0.5, make: k => { knock(k, 0, 0.45, 0.04, 1.15); glass(k, 0, 698, { f2: 784, a: 0.2, d: 0.09, g: 0.34, lp: 700, lp2: 4200, slide: 0.22, send: 0.4 }); air(k, 0, 700, 2600, 0.06, 0.24, 0.3, 0.2); knock(k, 0.215, 0.9, 0.08, 0.85); } }, // the order turned round: it comes nearer and lands
  'ui.deny': { len: 0.26, fade: 0.05, wet: 0.12, make: k => { for (const [t, g] of [[0, 0.8], [0.1, 1]]) { knock(k, t, g, 0.06, 0.8); k.tone(t, { type: 'triangle', f: 440, f2: 415, a: 0.003, d: 0.08, g: 0.3 * g, sat: 2, lp: 1500 }); k.tone(t, { type: 'triangle', f: 466, f2: 440, a: 0.003, d: 0.08, g: 0.26 * g, lp: 1500 }); } } }, // the relay drops out, twice; no glass, no air
  'ui.open': { len: 0.42, fade: 0.18, space: 'deep', wet: 0.4, make: k => { knock(k, 0, 0.7, 0.05); air(k, 0, 480, 1900, 0.16, 0.6, 0.3, 0.07); glass(k, 0.01, 440, { f2: 587, a: 0.05, d: 0.2, g: 0.13, slide: 0.16 }); } }, // a seal lets go, air moves in
  'ui.close': { len: 0.36, fade: 0.14, space: 'deep', wet: 0.35, make: k => { knock(k, 0, 0.3, 0.03, 1.2); air(k, 0, 1700, 450, 0.13, 0.6, 0.2, 0.01); glass(k, 0, 587, { f2: 440, a: 0.004, d: 0.13, g: 0.12, slide: 0.12 }); knock(k, 0.115, 0.85, 0.07, 0.85); } }, // and shuts
  'ui.focusOn': { len: 0.85, fade: 0.35, space: 'deep', wet: 0.6, make: k => { knock(k, 0, 0.8, 0.12, 0.8); glass(k, 0, 587, { f2: 294, a: 0.012, d: 0.65, g: 0.36, lp: 3600, lp2: 500, slide: 0.45, send: 0.15 }); air(k, 0, 1800, 380, 0.5, 0.4, 0.4, 0.03); } }, // time thickens
  'ui.focusOff': { len: 0.55, fade: 0.2, space: 'deep', wet: 0.45, make: k => { knock(k, 0, 0.4, 0.05); glass(k, 0, 294, { f2: 587, a: 0.09, d: 0.3, g: 0.36, lp: 700, lp2: 3800, slide: 0.24, send: 0.3 }); air(k, 0, 420, 2000, 0.15, 0.35, 0.3, 0.12); } }, // and runs again
};

// --- destruction, weapons, hits, shields, the winch and the slings: REAL RECORDINGS, cut by tools/sfx_build.py into assets/sfx (js/audio/samples.js).
// A swept oscillator is heard as electronics, however loud; nothing that breaks may be made here again.
// BEATS in ms, shared with the picture. A first beat after 0 is a moment of nothing at all, and the music goes with it.
const add = (name, make, n = 3) => { fx[name] = { variants: V(n, make) }; };
export const BEATS = { hit: [0], death: [0], 'death.heavy': [60, 210], squadLost: [60, 190], 'sling.land': [0], 'star.hit': [0], 'sling.two': [60, 150], 'sling.many': [80, 150, 230], 'slow.cut': [0, 70, 130, 180, 240], 'star.torn': [70, 260], 'star.fell': [0], 'core.out': [80, 420, 900], 'core.stand': [80] };

const E5 = 659.3, A5 = 880, G5 = 784, D5 = 587.3, pure = (k, t, f, d, g, send = 0.5, a = 0.012) => { k.tone(t, { f, a, d, g: 0.4 * g, send }); k.tone(t, { f: f * 2, a, d: d * 0.6, g: 0.13 * g, send }); };
const pair = (k, a, b, g, gap = 0.14) => { pure(k, 0, a, 0.22, g); pure(k, gap, b, 0.5, g); };
Object.assign(fx, {
  // --- light. The two halves of the report.
  'light.sent': { len: 0.95, ch: 1, space: 'deep', wet: 0.45, make: k => pair(k, E5, A5, 1) },
  'light.here': { len: 1.2, ch: 1, space: 'deep', wet: 0.45, make: k => { pair(k, G5, D5, 0.9); k.tone(0.14, { type: 'triangle', f: D5 / 2, a: 0.02, d: 0.6, g: 0.16, lp: 1400, send: 0.4 }); } },
  'light.run': { len: 0.24, ch: 1, space: 'deep', wet: 0.5, make: k => k.tone(0, { f: A5, a: 0.01, d: 0.09, g: 0.3, send: 0.8 }) }, // still on its way
  standing: { len: 0.9, ch: 1, wet: 0.35, make: k => { for (const [t, m, d] of [[0, 67, 0.1], [0.14, 62, 0.34]]) { k.reed(t, m, d, 1, { rel: 0.12, air: 0.5 }); k.reed(t, m + 12, d, 0.5, { rel: 0.12, air: 0.5 }); } k.wood(0, 74, 0.2, 0.3, {}); } }, // the officer out there decides alone: the second half, on a human instrument
  seen: { len: 1.3, ch: 2, space: 'deep', wet: 0.6, make: k => { pure(k, 0, 1318.5, 0.6, 0.6, 0.7, 0.05); k.tone(0.06, { f: 440, f2: 466, a: 0.2, d: 0.7, g: 0.22, send: 0.5, vib: [5, 14, 0] }); } }, // old light brings somebody

  // --- the winch
  'star.out': { len: 2.2, ch: 1, space: 'deep', wet: 0.6, make: k => { k.tone(0, { f: 587, f2: 147, slide: 1.8, a: 0.12, d: 1.9, g: 0.35, lp: 1800, lp2: 300, send: 0.7 }); k.tone(0, { f: 1175, f2: 294, slide: 1.8, a: 0.12, d: 1.4, g: 0.14, send: 0.7 }); } },

  // --- a lamp: two brown stars come together, a blow, and then it is warm
  'lamp.off': { len: 2.4, ch: 1, space: 'deep', wet: 0.5, make: k => { k.reed(0, 62, 1.5, 0.7, { swell: 0.1, dark: 1400 }); k.reed(0, 57, 1.8, 0.7, { swell: 0.08, dark: 1000 }); k.wood(1.4, 74, 0.2, 0.25, {}); } },

  // --- slings. Release rises to the top of the curve and leaves you there; the landing is its own event, many seconds later.

  // --- the Slow. The thought crosses its stars; then all of them, at once.
  'slow.think': { len: 2, ch: 2, space: 'deep', wet: 0.6, make: k => [-0.9, -0.55, -0.3, 0.1, 0.4, 0.85].forEach((p, i) => k.ice(i * 0.17 + 0.04 * (i % 2), [69, 76, 74, 81, 79, 86][i], 1, 0.4 + 0.05 * i, { pan: p, send: 0.6 })) },
  'slow.weak': { len: 1.2, ch: 1, space: 'deep', wet: 0.45, make: k => { k.tone(0, { f: 880, a: 0.01, d: 0.8, g: 0.3, vib: [9, 60, 0] }); k.tone(0, { f: 932, a: 0.01, d: 0.6, g: 0.18 }); } },
  'slow.back': { len: 2.6, ch: 2, space: 'deep', wet: 0.5, make: k => [62, 69, 76].forEach(m => { k.glass(0, m, 1, 0.6, { att: 0.3, rel: 1, pan: -0.6 }); k.tone(0, { f: note(m + 1.3), f2: note(m), slide: 0.8, a: 0.1, hold: 0.8, d: 1.2, g: 0.3, pan: 0.6 }); }) },

  // --- the core star, and holding on to it
  'leave.start': { len: 2.6, ch: 2, space: 'deep', wet: 0.45, make: k => { k.breath(0, 0, 1.2, 0.8, { out: true }); [69, 64, 57].forEach((m, i) => k.reed(0.3 + i * 0.42, m, 0.4 + i * 0.3, 0.7, { rel: 0.4, dark: 1800 })); k.strain(0.2, 50, 2, 0.6, { r0: 46, r1: 18, up: 0.8, peak: 0.2 }); } },
  'flag.lift': { len: 1.2, ch: 1, wet: 0.35, make: k => { k.breath(0, 0, 0.7, 1, {}); k.wood(0.55, 62, 0.2, 0.6, {}); k.hull(0.6, 57, 0.3, 0.4, {}); } }, // you put your helmet on; a hatch
  'flag.set': { len: 1.4, ch: 2, wet: 0.35, make: k => { k.hull(0, 57, 0.3, 0.7, {}); k.wood(0.07, 64, 0.2, 0.5, {}); k.reed(0.16, 62, 0.16, 0.8, { rel: 0.1 }); k.reed(0.36, 69, 0.45, 0.9, { rel: 0.35 }); } },
  trained: { len: 0.9, ch: 1, wet: 0.35, make: k => { k.hull(0, 57, 0.2, 0.6, {}); k.wood(0.12, 69, 0.2, 0.5, {}); } },
  goal: { len: 1.4, ch: 1, space: 'deep', wet: 0.4, make: k => { k.reed(0, 67, 0.16, 0.8, { rel: 0.1 }); k.reed(0.2, 74, 0.6, 0.8, { rel: 0.4 }); } },
  radio: { len: 0.5, ch: 1, wet: 0.2, make: k => { k.noise(0, { f: 1700, d: 0.03, g: 0.5, q: 2 }); k.noise(0.03, { f: 1500, a: 0.01, hold: 0.12, d: 0.08, g: 0.1, q: 1 }); k.wood(0.02, 76, 0.1, 0.35, {}); } }, // a key goes down
  air: { len: 9, ch: 2, wet: 0, fade: 2.5, make: k => { for (const pan of [-0.5, 0.5]) k.noise(0, { colour: 'pink', type: 'low', f: 520, f2: 240, a: 2.4, hold: 2.6, d: 4, g: 1, q: 0.6, pan, am: [2.6, 0.7] }); } }, // the last report, unassisted: nothing to hear, only something that pushes, more and more slowly
});
// --- the squads answer. go / back / here. No words: a reed, a chord, a curve.
const ACK = { go: [62, 69], back: [69, 62], here: [69, 74] };
for (const kind of ['go', 'back', 'here']) { const [a, b] = ACK[kind], up = kind !== 'back';
  add(`ack.man.${kind}`, i => ({ len: 0.8, ch: 1, wet: 0.25, seed: 40 + i, make: k => { k.breath(0, 0, 0.22, 0.6, { out: !up }); k.reed(0.06, a, 0.09, 0.9, { rel: 0.06, air: 1.5 }); k.reed(0.19 + i * 0.012, b, 0.2, 1, { rel: 0.14, air: 1.5 }); if (i) k.wood(0.1 * i, [0, 62, 67][i], 0.1, 0.35, {}); } }));
  add(`ack.slow.${kind}`, i => ({ len: 1.3, ch: 2, space: 'deep', wet: 0.5, seed: 50 + i, make: k => { [a, b, b + 7].forEach((m, n) => { const pan = [-0.7, 0.7, 0][(n + i) % 3]; k.glass(0.02, m, 0.22, 0.7 - n * 0.12, { att: 0.03, rel: 0.7, pan }); k.ice(0.02, m + (up ? 12 : 0), 1, 0.3, { pan: -pan }); }); } })); // all its notes at once
  add(`ack.fall.${kind}`, i => ({ len: 0.75, ch: 2, wet: 0.35, seed: 60 + i, make: k => { k.arc(0, up ? a - 5 : b + 19, 0.5, 1.3, { top: (up ? b : a) + 17 + i, end: up ? b + 9 : b - 10, near: up ? 0.5 : 0.8, pan: (i - 1) * 0.4, wind: 0.4 }); if (!up) k.stone(0.48, b, 0.2, 0.3, { boom: 0.4 }); } }));
}

for (const [name, [n, len]] of Object.entries(SAMPLES)) fx[name] = { variants: V(n, i => ({ file: `${name}-${i}`, len, ch: 1 })) };
/** flat list: name -> recipe; variants become name~0, name~1 ... */
export const EFFECTS = {}, VARIANTS = {};
for (const [name, d] of Object.entries(fx)) {
  if (d.variants) { VARIANTS[name] = d.variants.map((v, i) => (EFFECTS[`${name}~${i}`] = v, `${name}~${i}`)); }
  else { EFFECTS[name] = d; VARIANTS[name] = [name]; }
}
