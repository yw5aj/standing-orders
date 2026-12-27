// Every effect, as a recipe for the kit. Pitched parts use only D E G A, so they sit inside any faction's music.
// Three families: the Swell is silk and rope in a wind (cracks, gusts, creaks). Wheatport is old guns (coughs, embers, cooling iron).
// The Reef is living wire (twangs, snaps, ringing).
const V = (n, f) => Array.from({ length: n }, (_, i) => f(i)); // small variations of one sound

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

// --- weapons -------------------------------------------------------------
const ebbShot = (f, d, body) => (i => ({ len: d + 0.3, wet: 0.25, seed: 3 + i, make: k => { // a sail snaps full and throws a lash of fire
  const j = 1 + (i - 1) * 0.06;
  k.noise(0, { colour: 'pink', f: 620 * j, f2: 1900 * j, slide: 0.05, a: 0.03, d: 0.05, g: 0.5 * body, q: 1.2 }); // the gust
  k.noise(0.04, { f: 1500 * j, f2: 520, d: d * 0.5, g: 0.8, q: 1, sat: 1.6 }); // the crack
  k.tone(0.04, { type: 'triangle', f: 640 * j, f2: 240 * j, slide: 0.09, d: d * 0.8, g: 0.45 * body, sat: 1.8 }); k.tone(0.04, { f: f * 2 * j, f2: f * 0.8 * j, d, slide: 0.09, g: 0.5 * body });
  k.noise(0.07, { colour: 'pink', f: 1300, f2: 380, d: d + 0.1, g: 0.4 * body, q: 0.8, am: [23, 9] }); // silk settling
} }));
const waneShot = (f, d, body) => (i => ({ len: d + 0.3, wet: 0.2, seed: 9 + i, make: k => {
  const j = 1 + (i - 1) * 0.06;
  k.noise(0, { f: 900 * j, f2: 320, d, g: 0.75 * body, q: 0.7, sat: 2.5 }); // cough
  k.tone(0, { type: 'sawtooth', f: f * 1.5 * j, f2: f * 0.7, d: d * 0.7, g: 0.35 * body, lp: 1100, lp2: 300 });
  for (let e = 0; e < 4; e++) k.noise(0.05 + k.r() * d, { f: 1500 + k.r() * 1500, d: 0.02, g: 0.16, q: 3, pan: 0 }); // embers
} }));
const chordShot = (m, ring, body) => (i => ({ len: ring * 0.6 + 0.2, wet: 0.2, seed: 15 + i, make: k => {
  k.string(0, m, { ring, bright: 0.75, g: 0.85 * body, rate: 1.12 + i * 0.02, rate2: 1, slide: 0.05 });
  k.string(0.004, m + (m < 57 ? 12 : 7), { ring: ring * (m < 57 ? 1.2 : 0.6), bright: 0.5, g: (m < 57 ? 0.8 : 0.3) * body }); // low strings need their octave on a small speaker
  k.noise(0, { f: 2100, f2: 900, d: 0.02, g: 0.16, q: 1 });
} }));
const add = (name, make, n = 3) => { fx[name] = { variants: V(n, make) }; };
add('shot.ebb.heavy', ebbShot(150, 0.26, 1.2)); add('shot.ebb.ranged', ebbShot(262, 0.15, 1)); add('shot.ebb.fast', ebbShot(370, 0.1, 0.8)); add('shot.ebb.caster', ebbShot(220, 0.3, 0.8)); add('shot.ebb.siege', ebbShot(112, 0.42, 1.5), 2);
add('shot.wane.heavy', waneShot(120, 0.3, 1.2)); add('shot.wane.ranged', waneShot(196, 0.24, 1)); add('shot.wane.fast', waneShot(300, 0.12, 0.8)); add('shot.wane.caster', waneShot(165, 0.2, 0.9)); add('shot.wane.siege', waneShot(98, 0.5, 1.5), 2);
add('shot.chord.heavy', chordShot(50, 0.6, 1.2)); add('shot.chord.ranged', chordShot(62, 0.5, 1)); add('shot.chord.fast', chordShot(81, 0.3, 0.8)); add('shot.chord.caster', chordShot(69, 0.6, 0.8)); add('shot.chord.siege', chordShot(45, 1.1, 1.4), 2);

add('hit', i => ({ len: 0.16, wet: 0.1, seed: i, make: k => { k.noise(0, { f: 1150 + 200 * i, f2: 600, d: 0.07, g: 0.9, q: 1 }); k.tone(0, { f: 520 + i * 60, f2: 260, d: 0.07, g: 0.3 }); } }));
add('death', i => ({ len: 0.7, wet: 0.35, seed: 20 + i, make: k => { k.noise(0, { colour: 'pink', f: 1300, f2: 260, d: 0.34, g: 0.9, sat: 2 }); k.tone(0, { type: 'triangle', f: 330 - i * 30, f2: 90, d: 0.3, g: 0.5 }); k.modal(0.03, 57 + i * 2, 0.4, 0.45, { kind: 'hull' }); } }));

Object.assign(fx, {
  squadLost: { len: 2.2, ch: 2, space: 'deep', wet: 0.5, make: k => { k.noise(0, { colour: 'pink', f: 1100, f2: 180, d: 0.9, g: 0.8, sat: 2, send: 0.4 }); k.tone(0, { type: 'triangle', f: 294, f2: 73, d: 0.8, g: 0.5 }); k.bow(0.12, 64, 0.9, 0.9, { rel: 0.8, send: 0.6 }); k.bow(0.12, 52, 0.9, 0.7, { rel: 0.8 }); } },
  coreHit: { len: 1.3, ch: 2, wet: 0.5, make: k => { k.modal(0, 50, 1, 1.4, { kind: 'hull' }); k.modal(0.01, 69, 1, 1.1, { kind: 'hull' }); k.modal(0.02, 74, 1, 0.7, { kind: 'hull' }); k.tone(0, { f: 190, f2: 60, d: 0.4, g: 0.7 }); k.noise(0, { f: 1200, f2: 400, d: 0.3, g: 0.9, sat: 2 }); } },

  // --- link. Lost: the motif's last two notes, G E, and the second is cut off mid-word, twice, fainter. It never gets home.
  // Regained: E rises to A. The line is open again; it does not mean anyone is home.
  // The voice is a narrow radio carrier that nothing in the music uses, so Ebb's glass cannot be mistaken for it.
  linkLost: { len: 1.15, ch: 2, space: 'deep', wet: 0.25, make: k => {
    const say = (t, f, hold, g, end = 0.02) => { k.tone(t, { type: 'square', f, a: 0.006, hold, d: end, g: 0.3 * g, bp: 1500, q: 0.9, send: 0.25 }); k.tone(t, { f: f * 2, a: 0.006, hold, d: end, g: 0.26 * g, send: 0.3, vib: [23, 14, 0] }); };
    say(0, 784, 0.09, 1, 0.05); say(0.15, 659, 0.2, 1.1); say(0.47, 659, 0.05, 0.6); say(0.62, 659, 0.03, 0.32);
    k.noise(0.36, { f: 1900, d: 0.09, g: 0.32, q: 2.5 }); k.noise(0.53, { f: 1700, d: 0.08, g: 0.22, q: 2.5 }); k.noise(0.66, { colour: 'pink', f: 1300, f2: 500, a: 0.02, d: 0.3, g: 0.25, q: 1.5, send: 0.3 });
  } },
  linkBack: { len: 1.2, ch: 2, space: 'deep', wet: 0.35, make: k => {
    const say = (t, f, hold, g, end) => { k.tone(t, { type: 'square', f, a: 0.008, hold, d: end, g: 0.22 * g, bp: 1400, q: 0.8, send: 0.3 }); k.tone(t, { f: f * 2, a: 0.008, hold, d: end, g: 0.24 * g, send: 0.35 }); };
    k.noise(0, { f: 1700, d: 0.05, g: 0.2, q: 2.5 }); say(0.02, 659, 0.08, 0.9, 0.05); say(0.16, 880, 0.2, 0.9, 0.45); k.tone(0.18, { f: 440, a: 0.02, hold: 0.2, d: 0.5, g: 0.2, send: 0.4 }); k.modal(0.16, 69, 0.5, 0.4, { kind: 'drop' });
  } },

  // --- fear
  shaken: { len: 0.7, ch: 1, wet: 0.2, make: k => { k.tone(0, { type: 'triangle', f: 440, f2: 392, a: 0.02, hold: 0.36, d: 0.16, g: 0.45, lp: 1600, vib: [11, 60, 0] }); k.noise(0, { f: 900, a: 0.02, hold: 0.36, d: 0.1, g: 0.25, am: [11] }); } },
  rout: { len: 1.5, ch: 2, wet: 0.35, make: k => { [69, 67, 64].forEach((m, i) => { k.bow(i * 0.17, m, 0.13 + i * 0.16, 1, { att: 0.02, rel: 0.12 }); k.horn(i * 0.17, m - 12, 0.13 + i * 0.16, 0.8, {}); }); k.noise(0, { colour: 'pink', f: 1200, f2: 300, a: 0.05, d: 0.9, g: 0.4, am: [16, 7] }); } },

  // --- economy
  minersAttacked: { len: 1.0, ch: 1, wet: 0.2, make: k => { for (const t of [0, 0.22, 0.44]) { k.modal(t, 74, 0.2, 1, { kind: 'hull', send: 0.2 }); k.tone(t, { type: 'triangle', f: 1175, d: 0.12, g: 0.22 }); } } }, // struck pipe, three times
  minersKilled: { len: 1.6, ch: 2, space: 'deep', wet: 0.4, make: k => { k.modal(0, 74, 0.2, 1, { kind: 'hull' }); k.modal(0.2, 67, 0.2, 1, { kind: 'hull' }); k.tone(0.2, { type: 'triangle', f: 392, f2: 98, slide: 0.9, a: 0.02, d: 0.9, g: 0.4, lp: 1200 }); k.noise(0.2, { colour: 'pink', f: 900, f2: 200, d: 0.8, g: 0.45, am: [14, 2] }); } }, // the pump runs down
  claimed: { len: 1.9, ch: 2, space: 'deep', wet: 0.4, make: k => { k.tone(0, { f: 110, f2: 220, a: 0.1, d: 0.5, g: 0.35 }); k.noise(0, { colour: 'pink', f: 350, f2: 1100, a: 0.25, d: 0.5, g: 0.35 }); [62, 69, 74].forEach((m, i) => k.modal(0.16 + i * 0.12, m, 1, 0.75, { kind: 'felt', send: 0.4 })); } },
  techDone: { len: 1.8, ch: 2, space: 'deep', wet: 0.4, make: k => { [69, 74, 79, 81].forEach((m, i) => k.modal(i * 0.1, m, 1, 0.6, { kind: 'bell', pan: (i - 1.5) * 0.3 })); } },
  seenTech: { len: 0.9, ch: 1, wet: 0.3, make: k => { k.modal(0, 76, 0.5, 0.7, { kind: 'bell' }); k.modal(0.16, 76, 0.5, 0.7, { kind: 'bell' }); } },
  gate: { len: 2.4, ch: 2, space: 'deep', wet: 0.5, make: k => { k.noise(0, { colour: 'pink', f: 260, f2: 700, a: 0.5, d: 0.9, g: 0.7, am: [9, 3] }); k.modal(0.75, 50, 1, 1.3, { kind: 'hull' }); k.modal(0.76, 69, 1, 0.9, { kind: 'hull' }); k.horn(0.8, 62, 0.7, 0.8, {}); } },
  burned: { len: 2.6, ch: 2, wet: 0.35, make: k => { k.noise(0, { colour: 'pink', f: 260, f2: 1500, slide: 0.35, a: 0.22, d: 1.9, g: 0.9, q: 0.6, sat: 1.8 }); k.tone(0, { type: 'sawtooth', f: 73, f2: 147, slide: 0.4, a: 0.2, d: 1.5, g: 0.4, lp: 900, lp2: 250 }); for (let e = 0; e < 26; e++) k.noise(0.25 + k.r() * k.r() * 2, { f: 900 + k.r() * 2200, d: 0.012 + k.r() * 0.03, g: 0.15 + k.r() * 0.3, q: 2.5, pan: k.r() * 1.4 - 0.7 }); k.brass(0.3, 57, 0.8, 0.6, { lit: 0.3 }); k.brass(0.3, 62, 0.5, 0.6, { lit: 0.3 }); } },
  sacrifice: { len: 2.0, ch: 2, wet: 0.4, make: k => { k.bow(0, 57, 0.5, 1, { att: 0.3, rel: 0.1 }); k.bow(0, 62, 0.5, 1, { att: 0.3, rel: 0.1 }); k.noise(0.5, { f: 1100, f2: 220, d: 0.8, g: 0.8, sat: 2.5 }); k.horn(0.5, 62, 0.35, 1, {}); k.horn(0.5, 69, 0.6, 1, {}); } },
  sling: { len: 3.1, ch: 2, wet: 0.3, make: k => { // draw, release, whirr down the line; the catch is its own event
    k.string(0, 45, { ring: 1.2, bright: 0.8, g: 1, rate: 0.7, rate2: 1.4, slide: 0.35 }); k.string(0.38, 57, { ring: 1.4, bright: 0.9, g: 1.1, rate: 1.5, rate2: 1, slide: 0.12 });
    k.tone(0.38, { type: 'triangle', f: 294, f2: 587, slide: 2.4, a: 0.15, hold: 2, d: 0.4, g: 0.2, lp: 1500, vib: [19, 40, 0] }); k.noise(0.38, { f: 600, f2: 1700, slide: 2.4, a: 0.1, hold: 2, d: 0.4, g: 0.3, q: 2, am: [24, 40] }); } },
  slingLand: { len: 0.9, ch: 1, wet: 0.35, make: k => { k.string(0, 62, { ring: 0.8, bright: 0.7, g: 0.9, rate: 1.12, rate2: 1, slide: 0.08 }); k.string(0.01, 69, { ring: 0.7, bright: 0.6, g: 0.5 }); k.modal(0, 57, 0.3, 0.8, { kind: 'hull' }); k.noise(0, { colour: 'pink', f: 900, f2: 350, d: 0.16, g: 0.5 }); } },
  overload: { len: 2.2, ch: 2, wet: 0.35, make: k => { for (let i = 0; i < 9; i++) k.string(i * i * 0.012 , 50 + [0, 7, 12, 14, 19, 24, 26, 31, 36][8 - i], { ring: 1, bright: 0.8, g: 0.5, pan: i % 2 ? 0.5 : -0.5 }); k.tone(0.75, { type: 'sawtooth', f: 147, a: 0.03, hold: 0.7, d: 0.5, g: 0.35, lp: 1500, q: 3, vib: [31, 50, 0] }); } },
  lineCut: { len: 1.3, ch: 2, wet: 0.35, make: k => { k.string(0, 57, { ring: 1, bright: 1, g: 1.2, rate: 1.7, rate2: 0.5, slide: 0.5 }); k.string(0.02, 64, { ring: 0.8, bright: 1, g: 0.7, rate: 1.4, rate2: 0.6, slide: 0.4, pan: 0.4 }); k.noise(0, { f: 1900, f2: 500, d: 0.12, g: 0.8 }); } },
  retreat: { len: 0.7, ch: 1, wet: 0.3, make: k => { k.bow(0, 69, 0.13, 0.9, { att: 0.02, rel: 0.1 }); k.bow(0.16, 62, 0.25, 0.9, { att: 0.02, rel: 0.2 }); } },

  // --- abilities
  vortexOmen: { len: 1.9, ch: 2, wet: 0.3, make: k => { k.noise(0, { colour: 'pink', f: 260, f2: 1300, slide: 1.5, a: 1.35, d: 0.4, g: 1, q: 2.2, am: [3, 13] }); k.tone(0, { type: 'triangle', f: 147, f2: 440, slide: 1.5, a: 1.3, d: 0.4, g: 0.35, vib: [7, 50, 0] }); k.tone(0, { f: 294, f2: 880, slide: 1.5, a: 1.3, d: 0.35, g: 0.14 }); } },
  vortex: { len: 2.6, ch: 2, space: 'deep', wet: 0.4, make: k => { k.noise(0, { colour: 'pink', f: 1500, f2: 240, slide: 1.2, a: 0.02, d: 1.9, g: 1.1, q: 1.3, am: [13, 3], sat: 1.6 }); k.tone(0, { f: 420, f2: 62, slide: 0.7, d: 1.3, g: 0.75 }); k.tone(0, { type: 'triangle', f: 880, f2: 147, slide: 0.9, d: 1, g: 0.25 }); k.modal(0.02, 45, 0.6, 0.8, { kind: 'hull' }); } },
  'cast.ebb': { len: 0.9, ch: 2, wet: 0.4, make: k => { k.tone(0, { f: 196, f2: 587, slide: 0.25, a: 0.05, d: 0.45, g: 0.4 }); k.noise(0, { colour: 'pink', f: 500, f2: 1600, slide: 0.3, a: 0.1, d: 0.4, g: 0.6, q: 1.6 }); k.modal(0.2, 81, 0.3, 0.4, { kind: 'drop' }); } },
  'cast.wane': { len: 1.0, ch: 2, wet: 0.35, make: k => { k.noise(0, { f: 400, f2: 1100, slide: 0.2, a: 0.08, d: 0.6, g: 0.8, sat: 2.2 }); k.horn(0.04, 57, 0.25, 0.9, {}); k.modal(0.05, 55, 0.4, 0.7, { kind: 'hull' }); } },
  'cast.chord': { len: 1.1, ch: 2, wet: 0.35, make: k => { [50, 57, 62, 67].forEach((m, i) => k.string(i * 0.045, m, { ring: 1.2, bright: 0.6, g: 0.6, pan: (i - 1.5) * 0.4 })); } },

  // --- tide
  tideWarning: { len: 3.6, ch: 2, space: 'deep', wet: 0.55, make: k => { // the giant draws breath: A falling to D below, ship's horns down the whole line
    for (const [m, g] of [[57, 1], [62, 0.45], [50, 0.7]]) k.horn(0.02, m, 1.1, g, { send: 0.6 }); for (const [m, g] of [[50, 1], [57, 0.8], [62, 0.6]]) k.horn(1.25, m, 1.2, g, { send: 0.6 }); k.noise(0, { colour: 'pink', f: 420, a: 0.2, hold: 1.9, d: 0.7, g: 0.35 }); } },
  tideFlood: { len: 4.6, ch: 2, space: 'deep', wet: 0.5, make: k => { // one long wave lifts everything
    k.noise(0, { colour: 'pink', f: 240, f2: 1500, slide: 2.2, a: 2, d: 2.4, g: 1, q: 0.7, pan: -0.4 }); k.noise(0.4, { colour: 'pink', f: 200, f2: 1000, slide: 2.4, a: 2.1, d: 2, g: 0.8, q: 0.7, pan: 0.45 });
    [50, 57, 62, 69, 74].forEach((m, i) => k.pad(0.1 + i * 0.38, m + (i > 2 ? 0 : 12), 2.6, 0.8, { pan: (i - 2) * 0.3, peak: 0.65 })); k.creak(1.5, 62, 0.8, 0.6, { r0: 20, r1: 80, pan: 0.2 }); } },
  tideEbb: { len: 4.4, ch: 2, space: 'deep', wet: 0.55, make: k => { // it goes out of them
    k.noise(0, { colour: 'pink', f: 1300, f2: 220, slide: 2.8, a: 0.4, d: 3.4, g: 1, q: 0.7, pan: 0.2 }); [74, 69, 64, 57].forEach((m, i) => k.voice(0.1 + i * 0.5, m, 0.5, 0.7 - i * 0.12, { pan: (1.5 - i) * 0.3, att: 0.1, rel: 1.3, air: 1.4 })); k.creak(2.2, 57, 1, 0.35, { r0: 44, r1: 12, send: 0.7 }); } },

  // --- the light ring and the flag. The order is a pure tone that nothing else in the game uses; it goes out rising and arrives as its own octave, far off.
  'light.sent': { len: 0.6, ch: 1, space: 'deep', wet: 0.4, make: k => { k.tone(0, { f: 587, f2: 604, a: 0.03, d: 0.45, g: 0.4, send: 0.5 }); k.tone(0.02, { f: 1175, a: 0.05, d: 0.3, g: 0.14, send: 0.5 }); } },
  'light.here': { len: 0.5, ch: 1, space: 'deep', wet: 0.5, make: k => { k.tone(0, { f: 1175, a: 0.008, d: 0.3, g: 0.3, send: 0.7 }); k.tone(0, { f: 587, a: 0.01, d: 0.22, g: 0.2, send: 0.5 }); } },
  'flag.lift': { len: 0.9, ch: 1, wet: 0.3, make: k => { k.noise(0, { colour: 'pink', f: 700, f2: 1800, a: 0.12, d: 0.5, g: 0.7, q: 1, am: [9, 17] }); k.tone(0.05, { type: 'triangle', f: 440, a: 0.05, d: 0.4, g: 0.25 }); } }, // cloth coming down
  'flag.set': { len: 1.2, ch: 2, space: 'deep', wet: 0.35, make: k => { k.noise(0, { colour: 'pink', f: 1500, f2: 600, a: 0.03, d: 0.3, g: 0.8, q: 1, am: [15, 6] }); k.modal(0.1, 62, 0.3, 0.7, { kind: 'wood' }); k.brass(0.1, 62, 0.14, 0.8, { lit: 0.3, rel: 0.1 }); k.brass(0.28, 69, 0.4, 0.9, { lit: 0.3, rel: 0.4 }); } },
  'flag.lost': { len: 2.6, ch: 2, space: 'deep', wet: 0.5, make: k => { k.noise(0, { colour: 'pink', f: 1200, f2: 200, d: 0.8, g: 0.9, sat: 2 }); k.brass(0.05, 69, 0.3, 0.9, { lit: 0.5, rel: 0.1 }); k.brass(0.42, 67, 0.3, 0.9, { lit: 0.4, rel: 0.1 }); k.brass(0.8, 63, 0.9, 1, { lit: 0.3, rel: 0.7 }); k.modal(0, 50, 0.6, 1, { kind: 'hull' }); k.tone(0.8, { f: 311, f2: 294, slide: 1, a: 0.02, hold: 0.7, d: 0.6, g: 0.3 }); } }, // the calls stop on a note outside the key, and for eight seconds nobody speaks
  firewave: { len: 3.6, ch: 2, space: 'deep', wet: 0.5, make: k => { k.noise(0, { colour: 'pink', f: 260, f2: 1400, slide: 0.8, a: 0.7, d: 2.6, g: 1.3, q: 0.6, sat: 1.6, pan: -0.3 }); k.noise(0.1, { colour: 'pink', f: 200, f2: 900, slide: 0.9, a: 0.8, d: 2.5, g: 1.1, q: 0.6, pan: 0.3 }); k.tone(0.5, { f: 180, f2: 70, slide: 0.9, a: 0.1, d: 1.6, g: 0.6, sat: 2 }); } },
  starflash: { len: 4.5, ch: 2, space: 'deep', wet: 0.7, make: k => { [62, 69, 74, 76, 81].forEach((m, i) => k.glass(0.02 * i, m, 0.2, 0.9 - i * 0.1, { att: 0.012, rel: 2.6, pan: (i - 2) * 0.35 })); k.noise(0, { colour: 'pink', f: 2200, f2: 300, slide: 2, a: 0.02, d: 3, g: 0.7, q: 0.6 }); k.tone(0, { f: 220, f2: 55, slide: 0.6, d: 1.6, g: 0.7, sat: 1.8 }); } }, // the star blinks

  // --- the strike
  strikeCalled: { len: 2.6, ch: 2, space: 'deep', wet: 0.5, make: k => { k.glass(0, 74, 0.22, 0.9, { rel: 0.2 }); k.glass(0.24, 81, 1.0, 1, { rel: 1.1, send: 0.8 }); k.horn(0, 50, 0.9, 0.7, {}); k.noise(0.25, { colour: 'pink', f: 1600, f2: 500, a: 0.05, d: 1.5, g: 0.25 }); } }, // the hail goes out
  'pulse.out': { len: 0.5, ch: 1, space: 'deep', wet: 0.3, make: k => { k.tone(0, { f: 880, d: 0.16, a: 0.008, g: 0.3 }); k.tone(0, { f: 440, d: 0.22, a: 0.012, g: 0.35 }); k.tone(0, { f: 220, d: 0.26, a: 0.012, g: 0.2 }); } },
  'pulse.heard': { len: 1.4, ch: 2, space: 'deep', wet: 0.5, make: k => { k.glass(0, 76, 0.5, 0.8, { rel: 0.6 }); k.modal(0, 64, 0.5, 0.5, { kind: 'bell' }); } }, // 10 s: they have it
  'pulse.in': { len: 0.5, ch: 1, space: 'deep', wet: 0.3, make: k => { k.tone(0, { f: 1175, d: 0.15, a: 0.005, g: 0.3 }); k.tone(0, { f: 587, d: 0.2, a: 0.008, g: 0.4 }); k.tone(0, { f: 294, d: 0.26, a: 0.008, g: 0.25 }); k.noise(0, { f: 900, d: 0.03, g: 0.15 }); } },
  strikeWarning: { len: 3.1, ch: 2, wet: 0.3, make: k => { for (let i = 0; i < 9; i++) { const t = [0, 0.6, 1.1, 1.5, 1.85, 2.15, 2.4, 2.62, 2.8][i]; k.tone(t, { type: 'triangle', f: 784, d: 0.16, g: 0.45, lp: 2200, sat: 1.5 }); k.tone(t, { type: 'triangle', f: 659, d: 0.16, g: 0.35, lp: 2200 }); k.modal(t, 55, 0.2, 0.7, { kind: 'hull' }); } k.noise(0, { colour: 'pink', f: 300, f2: 1500, slide: 3, a: 2.7, d: 0.3, g: 0.8, q: 1 }); } },
  strikeLand: { len: 6.5, ch: 2, space: 'deep', wet: 0.75, drive: 2.1, make: k => {
    k.noise(0, { f: 1700, f2: 500, d: 0.5, g: 1, q: 0.5, sat: 3, send: 0.5 });                             // crack, kept under 3 kHz
    k.noise(0.015, { colour: 'pink', type: 'low', f: 2200, f2: 160, slide: 2.2, a: 0.01, d: 3.4, g: 1.6, sat: 2.5, send: 0.6, pan: -0.25 }); k.noise(0.03, { colour: 'pink', type: 'low', f: 1800, f2: 140, slide: 2.6, a: 0.02, d: 3.6, g: 1.6, sat: 2.5, send: 0.6, pan: 0.25 });
    k.noise(0.02, { colour: 'pink', f: 1100, f2: 480, slide: 2, a: 0.01, d: 2.6, g: 1.5, q: 0.7, sat: 2, send: 0.6 });                   // the roar at the pitch of a small speaker
    k.tone(0, { f: 260, f2: 41, slide: 0.8, d: 2.2, g: 1.2, sat: 2, send: 0.1 });                                       // body, saturated so small speakers get its harmonics
    k.tone(0, { type: 'sawtooth', f: 440, f2: 98, slide: 1.1, d: 2, g: 1.1, lp: 2200, lp2: 420, sat: 3, send: 0.4 });
    for (const [m, g, p] of [[38, 1.1, 0], [45, 1, -0.4], [50, 1.2, 0.4], [57, 1, -0.2], [64, 0.7, 0.3], [69, 0.5, -0.5]]) k.modal(0.03, m, 2, g * 1.4, { kind: 'hull', pan: p, send: 0.8 });     // the ground rings
    for (let e = 0; e < 22; e++) { const t = 0.7 + k.r() * 3.6; k.noise(t, { f: 350 + k.r() * 900, d: 0.05 + k.r() * 0.12, g: 0.4 * (1 - t / 6), q: 1.5, pan: k.r() * 1.6 - 0.8, send: 0.5 }); }   // debris
    k.horn(0.5, 50, 1.8, 0.8, { send: 0.9 }); k.horn(0.5, 57, 1.8, 0.7, { send: 0.9 });
  } },
  // --- the last minutes begin: one low bell and hull, the motif's lengths backwards, gathering
  endgame: { len: 4.6, ch: 2, space: 'deep', wet: 0.5, make: k => { [0, 1.2, 1.8, 2.1, 2.25].forEach((t, i) => { k.modal(t, 81, 1, 0.8 + i * 0.08, { kind: 'bell', pan: i % 2 ? 0.3 : -0.3, send: 0.5 }); k.modal(t, i < 4 ? 74 : 69, 1, 0.55, { kind: 'hull' }); k.modal(t, 57, 1, 0.4, { kind: 'hull' }); }); k.horn(2.25, 62, 1.1, 0.5, { send: 0.6 }); k.horn(2.25, 69, 1.1, 0.5, { send: 0.6 }); } },
  mission: { len: 1.2, ch: 1, space: 'deep', wet: 0.3, make: k => { k.noise(0, { f: 1500, d: 0.05, g: 0.4, q: 2 }); k.modal(0.05, 74, 0.5, 0.6, { kind: 'drop' }); k.modal(0.2, 79, 0.5, 0.6, { kind: 'drop' }); } }, // radio opens
});

// --- the squads answer. No words, no throats: three peoples who each found another way to say "heard".
// The Swell draws one breath and a rope takes the strain; Wheatport keys a worn-out radio; the Reef plucks its lines, several bodies at once.
// go / back / here share the motif's proportion, each gap twice the last; back turns it round.
const GAPS = { go: [0, 0.095, 0.285], back: [0, 0.19, 0.285], here: [0, 0.12] };
const ackEbb = kind => i => ({ len: 1.05, ch: 2, space: 'deep', wet: 0.35, seed: 40 + i, make: k => {
  const M = { go: [62, 69], back: [69, 62], here: [69] }[kind], up = kind !== 'back';
  k.noise(0, { colour: 'pink', f: up ? 600 : 1500, f2: up ? 1600 : 550, slide: 0.35, a: up ? 0.2 : 0.06, d: 0.3, g: 0.9, q: 1.3, pan: -0.15 }); // breath
  M.forEach((m, n) => k.voice(0.05 + n * 0.19, m, n === M.length - 1 ? 0.3 : 0.14, 1, { att: 0.05, rel: 0.25, pan: n * 0.3 - 0.15, send: 0.35 })); // half a note under it
  if (kind !== 'here' || i === 0) k.creak(kind === 'back' ? 0.02 : 0.2, [62, 60, 64][i], 0.22 + i * 0.03, 0.8, { r0: up ? 30 : 75, r1: up ? 85 : 28, pan: 0.35 }); // rope
} });
const key = (k, t, f, d, g) => { k.tone(t, { type: 'square', f, a: 0.002, hold: d, d: 0.006, g: 0.5 * g, bp: 1500, q: 1.3, sat: 3, vib: [27, 22, 0], send: 0.1 }); k.tone(t, { type: 'sawtooth', f: f / 2, a: 0.002, hold: d, d: 0.006, g: 0.16 * g, bp: 900, q: 1, sat: 3, send: 0.1 }); };
const ackWane = kind => i => ({ len: 0.62, ch: 1, wet: 0.15, seed: 50 + i, make: k => {
  const F = { go: [587, 587, 880], back: [880, 784, 587], here: [587, 587] }[kind], G = GAPS[kind], n = F.length; k.noise(0, { f: 2300, a: 0.004, hold: G[n - 1] + 0.12, d: 0.02, g: 0.12, q: 0.9 }); // the carrier stays open while they key
  F.forEach((f, j) => { const d = (j === n - 1 ? 0.16 : Math.min(0.075, G[j + 1] - G[j] - 0.03)), t = 0.02 + G[j]; if (j === 1 && i === 1 && n > 2) return; key(k, t, f * (1 - i * 0.004), d, 1); if (i === 2 && j === n - 1) k.noise(t + 0.05, { f: 1400, d: 0.02, g: 0.5, q: 1 }); }); // some calls lose a piece
  k.noise(0.02 + G[n - 1] + 0.17, { colour: 'pink', f: 1700, f2: 900, a: 0.003, d: 0.07, g: 0.6, q: 0.9 }); // squelch tail
} });
const ackChord = kind => i => ({ len: 1.1, ch: 2, wet: 0.3, seed: 60 + i, make: k => {
  const M = { go: [62, 69, 74], back: [74, 69, 62], here: [69, 74] }[kind], G = GAPS[kind];
  M.forEach((m, n) => [-0.55, 0.05, 0.6].forEach((pan, b) => k.string(G[n] * 0.8 + b * 0.017 + k.r() * 0.01, m, { ring: n === M.length - 1 ? 1 : 0.5, bright: 0.75, g: 0.42, rate: 1 + (b - 1) * 0.0035, pan: pan * (i % 2 ? -1 : 1), send: 0.25 }))); // three bodies, one string each
} });
for (const kind of ['go', 'back', 'here']) { add(`ack.ebb.${kind}`, ackEbb(kind)); add(`ack.wane.${kind}`, ackWane(kind)); add(`ack.chord.${kind}`, ackChord(kind)); }

/** flat list: name -> recipe; variants become name~0, name~1 ... */
export const EFFECTS = {}, VARIANTS = {};
for (const [name, d] of Object.entries(fx)) {
  if (d.variants) { VARIANTS[name] = d.variants.map((v, i) => (EFFECTS[`${name}~${i}`] = v, `${name}~${i}`)); }
  else { EFFECTS[name] = d; VARIANTS[name] = [name]; }
}
