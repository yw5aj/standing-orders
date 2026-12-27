// Every effect, as a recipe for the kit. Pitched parts use only D E G A (and C), so they sit inside any faction's music.
// Mankind: metal, breath, reeds, things with a grip. The Slow: ringing without a blow. The Falling: a curve and where it ends.
// A delay is something one hears. An order is the report cut in two: E A when it leaves (light.sent), G D when it has arrived (light.here),
// and the silence between them is the distance. A standing order that goes off by itself has only the second half: nobody sent it.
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

// --- weapons. In a vacuum nothing carries; what one hears is one's own hull, one's own mind, one's own fall.
const add = (name, make, n = 3) => { fx[name] = { variants: V(n, make) }; };
const manShot = (f, d, body) => i => ({ len: d + 0.32, wet: 0.25, seed: 3 + i, make: k => { // a breech slams, the frame answers
  const j = 1 + (i - 1) * 0.05; k.noise(0, { f: 1500 * j, f2: 480, d: d * 0.45, g: 0.75, q: 0.9, sat: 1.8 }); k.tone(0, { type: 'triangle', f: f * 3.1 * j, f2: f * 1.5 * j, slide: 0.05, d, g: 0.55 * body, sat: 1.6 }); k.tone(0, { f: f * 1.4 * j, f2: f * 0.6, slide: 0.08, d: d * 1.1, g: 0.5 * body });
  k.hull(0.012, 62 + i * 5, 0.3, 0.32 * body, { send: 0.3 }); k.noise(0.05, { f: 2300, d: 0.012, g: 0.18, q: 2 }); } });
const slowShot = (m, d, body) => i => ({ len: d + 0.3, wet: 0.45, seed: 9 + i, make: k => { // no blow in it: a tone that is suddenly there
  const f = note(m); for (const [r, g] of [[1, 0.5], [1.004, 0.3], [2.76, 0.22], ...(m < 65 ? [[2, 0.4]] : [])]) k.tone(0, { f: f * r, f2: f * r * 0.985, a: 0.014, d: d * (r > 2 ? 0.4 : 1), g: g * body, send: 0.4 }); k.tone(0, { type: 'triangle', f: f / 2, a: 0.01, d: d * 0.8, g: 0.3 * body, lp: 1500 }); k.noise(0, { f: 1700 + i * 200, f2: 800, a: 0.01, d: 0.07, g: 0.3, q: 2 }); } });
const fallShot = (m, d, body) => i => ({ len: d + 0.3, wet: 0.3, seed: 15 + i, make: k => { // it whistles down and is there
  const top = note(m + 17 + i); k.tone(0, { type: 'triangle', f: top, f2: top / 5, slide: d * 0.55, a: 0.01, d: d * 0.6, g: 0.4 * body }); k.noise(0, { colour: 'pink', f: 1900, f2: 500, slide: d * 0.5, a: 0.02, d: d * 0.5, g: 0.35, q: 1.4 }); k.stone(d * 0.42, m, 0.3, 0.42 * body, { boom: 0.8, send: 0.25 }); } });
add('shot.man.fast', manShot(300, 0.1, 0.75)); add('shot.man.heavy', manShot(150, 0.24, 1.15)); add('shot.man.far', manShot(215, 0.18, 1)); add('shot.man.special', manShot(250, 0.12, 0.8));
add('shot.slow.fast', slowShot(74, 0.2, 0.8)); add('shot.slow.heavy', slowShot(57, 0.5, 1.2)); add('shot.slow.far', slowShot(69, 0.45, 1)); add('shot.slow.special', slowShot(64, 0.4, 0.8));
add('shot.fall.fast', fallShot(69, 0.24, 0.8)); add('shot.fall.heavy', fallShot(50, 0.42, 1.2)); add('shot.fall.far', fallShot(62, 0.32, 1)); add('shot.fall.special', fallShot(57, 0.3, 0.8));

add('hit', i => ({ len: 0.16, wet: 0.1, seed: i, make: k => { k.noise(0, { f: 1100 + 200 * i, f2: 600, d: 0.07, g: 0.9, q: 1 }); k.tone(0, { f: 520 + i * 60, f2: 260, d: 0.07, g: 0.3 }); } }));
add('hull', i => ({ len: 1, wet: 0.4, seed: 70 + i, make: k => { k.hull(0, [50, 53, 48][i], 0.6, 1.1, {}); k.hull(0.008, [69, 67, 72][i], 0.4, 0.8, {}); k.noise(0, { f: 1000, f2: 400, d: 0.1, g: 0.8, sat: 1.8 }); k.strain(0.12, 57 + i, 0.6, 0.4, { r0: 60, r1: 30, up: 0.9, peak: 0.2 }); } })); // one's own plates
add('death', i => ({ len: 0.9, wet: 0.35, seed: 20 + i, make: k => { k.noise(0, { colour: 'pink', f: 1200, f2: 240, d: 0.36, g: 0.9, sat: 2 }); k.tone(0, { type: 'triangle', f: 330 - i * 30, f2: 85, d: 0.34, g: 0.5 }); k.hull(0.02, 57 + i * 2, 0.4, 0.55, {}); k.noise(0.1, { colour: 'pink', f: 2300, f2: 700, a: 0.03, d: 0.5, g: 0.22, q: 1.6 }); } })); // and the air goes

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
  'winch.start': { len: 3.4, ch: 2, wet: 0.4, make: k => { for (let i = 0, t = 0; i < 11; i++, t += 0.12 + i * 0.03) k.wood(t, i % 2 ? 74 : 69, 0.1, 1.5 - i * 0.09, { pan: 0.2 }); k.strain(0.25, 50, 3, 1.3, { r0: 26, r1: 54, up: 1.33, pan: -0.15 }); k.strain(0.8, 57, 2.3, 0.7, { r0: 48, r1: 37, up: 1.06, pan: 0.35 }); k.tone(0.1, { f: 73, f2: 110, a: 0.5, hold: 1.8, d: 0.7, g: 0.35 }); } }, // the pawl, the frame, and a star at the other end
  'winch.stop': { len: 1.1, ch: 1, wet: 0.35, make: k => { k.wood(0, 57, 0.2, 1, {}); k.hull(0.01, 62, 0.4, 0.6, {}); k.tone(0, { type: 'sawtooth', f: 196, f2: 73, slide: 0.5, d: 0.6, g: 0.3, lp: 1500, lp2: 400 }); } }, // slack
  'star.in': { len: 2.8, ch: 2, space: 'deep', wet: 0.45, make: k => { k.tone(0, { type: 'triangle', f: 440, f2: 110, slide: 0.7, a: 0.05, d: 0.9, g: 0.4 }); k.stone(0.62, 38, 1, 0.9, { boom: 1.2 }); k.stone(0.63, 57, 1, 0.9, { boom: 0 }); k.stone(0.64, 69, 1, 0.8, { boom: 0 }); k.ice(0.66, 74, 1, 0.8, { pan: 0.3 }); k.tone(0.64, { f: 73.4, a: 0.02, d: 1.6, g: 0.5 }); } }, // it has come to stay; the floor is a little heavier
  'star.fling': { len: 3.6, ch: 2, space: 'deep', wet: 0.45, make: k => { k.strain(0, 57, 0.7, 1.2, { r0: 40, r1: 95, up: 1.5, peak: 0.9 }); k.stone(0.62, 50, 1, 0.9, { boom: 1 }); k.tone(0.63, { type: 'triangle', f: 880, f2: 98, slide: 2.6, a: 0.02, d: 2.7, g: 0.6, lp: 3600, lp2: 300, send: 0.5 }); k.noise(0.63, { colour: 'pink', f: 1800, f2: 220, slide: 2.4, a: 0.02, d: 2.5, g: 0.8, q: 1.2, pan: 0.3 }); } }, // the rope parts, and it goes away for ever: down in pitch, as everything that leaves
  'star.out': { len: 2.2, ch: 1, space: 'deep', wet: 0.6, make: k => { k.tone(0, { f: 587, f2: 147, slide: 1.8, a: 0.12, d: 1.9, g: 0.35, lp: 1800, lp2: 300, send: 0.7 }); k.tone(0, { f: 1175, f2: 294, slide: 1.8, a: 0.12, d: 1.4, g: 0.14, send: 0.7 }); } },
  'star.hit': { len: 1.8, ch: 2, wet: 0.45, make: k => { k.stone(0, 45, 1, 0.9, { boom: 1 }); k.stone(0.01, 64, 1, 0.8, { boom: 0, pan: 0.3 }); k.stone(0.015, 76, 1, 0.6, { boom: 0, pan: -0.3 }); } },

  // --- a lamp: two brown stars come together, a blow, and then it is warm
  'lamp.on': { len: 5.2, ch: 2, space: 'deep', wet: 0.5, fade: 1, make: k => { for (const pan of [-0.8, 0.8]) k.tone(0, { type: 'triangle', f: pan < 0 ? 147 : 165, f2: 587, slide: 0.5, a: 0.4, d: 0.12, g: 0.4, pan }); k.stone(0.5, 38, 1, 1.1, { boom: 1.6 }); k.noise(0.5, { f: 1500, f2: 350, d: 0.5, g: 1, q: 0.5, sat: 2.2, send: 0.5 }); k.noise(0.55, { colour: 'pink', f: 380, f2: 1300, slide: 1.2, a: 0.7, d: 2.4, g: 0.55, q: 0.6 }); [50, 57, 62, 67, 69].forEach((m, i) => k.reed(0.8 + i * 0.16, m, 3.8 - i * 0.16, 0.75, { swell: 0.35, pan: i * 0.35 - 0.7, dark: 2400, send: 0.45 })); } },
  'lamp.off': { len: 2.4, ch: 1, space: 'deep', wet: 0.5, make: k => { k.reed(0, 62, 1.5, 0.7, { swell: 0.1, dark: 1400 }); k.reed(0, 57, 1.8, 0.7, { swell: 0.08, dark: 1000 }); k.wood(1.4, 74, 0.2, 0.25, {}); } },
  screen: { len: 1.4, ch: 2, wet: 0.35, make: k => { k.hull(0, 57, 0.3, 0.8, { pan: -0.4 }); k.hull(0.09, 64, 0.3, 0.7, { pan: 0.4 }); k.tone(0.1, { type: 'triangle', f: 294, f2: 330, a: 0.08, hold: 0.5, d: 0.5, g: 0.3, vib: [31, 18, 0] }); } },

  // --- slings. Release rises to the top of the curve and leaves you there; the landing is its own event, many seconds later.
  'sling.release': { len: 2.3, ch: 2, wet: 0.35, space: 'deep', make: k => { k.stone(0, 45, 0.3, 0.6, { boom: 0.8 }); k.arc(0.02, 50, 2.1, 1.5, { top: 81, end: 79, near: 0.25, sub: 0.3, wind: 0.6 }); } },
  'sling.many': { len: 3.4, ch: 2, wet: 0.5, space: 'deep', make: k => { [[-0.7, 1175], [0, 988], [0.7, 784]].forEach(([pan, f]) => k.tone(0, { type: 'triangle', f, f2: 110, slide: 0.2, a: 0.01, d: 0.2, g: 0.35, pan })); [38, 50, 57, 62, 69].forEach((m, i) => k.stone(0.17, m, 1, 1 - i * 0.12, { boom: i ? 0 : 1.8, pan: [0, -0.6, 0.6, -0.3, 0.3][i], send: 0.5 })); k.noise(0.17, { colour: 'pink', f: 1300, f2: 300, d: 1.1, g: 0.9, sat: 1.8, send: 0.4 }); } }, // all of them at once: what a master does

  // --- the Slow. The thought crosses its stars; then all of them, at once.
  'slow.think': { len: 2, ch: 2, space: 'deep', wet: 0.6, make: k => [-0.9, -0.55, -0.3, 0.1, 0.4, 0.85].forEach((p, i) => k.ice(i * 0.17 + 0.04 * (i % 2), [69, 76, 74, 81, 79, 86][i], 1, 0.4 + 0.05 * i, { pan: p, send: 0.6 })) },
  'slow.act': { len: 3.6, ch: 2, space: 'deep', wet: 0.5, make: k => { [50, 57, 64, 67, 74, 81].forEach((m, i) => { k.ice(0, m, 1, 0.8 - i * 0.05, { pan: [-0.9, 0.9, -0.5, 0.5, -0.2, 0.2][i], send: 0.4 }); if (i < 4) k.pad(0, m, 2.6, 0.9, { peak: 0.04, pan: [0.9, -0.9, 0.4, -0.4][i] }); }); k.stone(0, 38, 1, 0.8, { boom: 1.4 }); } },
  'slow.cut': { len: 4.2, ch: 2, space: 'deep', wet: 0.5, make: k => { k.noise(0, { f: 1700, f2: 500, d: 0.09, g: 0.8, q: 1.2 }); k.stone(0, 57, 1, 0.8, { boom: 0.7 }); [62, 69, 76].forEach((m, i) => { k.glass(0.02, m, 1.6, 0.7, { att: 0.02, rel: 1.8, pan: -0.8 }); k.tone(0.02, { f: note(m), f2: note(m + 1.3 + i * 0.4), slide: 2.6, a: 0.03, hold: 1.4, d: 1.8, g: 0.3, pan: 0.8, send: 0.5, vib: [4 + i, 20, 0.5] }); }); } }, // the left half stays the chord; the right half begins to have opinions
  'slow.weak': { len: 1.2, ch: 1, space: 'deep', wet: 0.45, make: k => { k.tone(0, { f: 880, a: 0.01, d: 0.8, g: 0.3, vib: [9, 60, 0] }); k.tone(0, { f: 932, a: 0.01, d: 0.6, g: 0.18 }); } },
  'slow.back': { len: 2.6, ch: 2, space: 'deep', wet: 0.5, make: k => [62, 69, 76].forEach(m => { k.glass(0, m, 1, 0.6, { att: 0.3, rel: 1, pan: -0.6 }); k.tone(0, { f: note(m + 1.3), f2: note(m), slide: 0.8, a: 0.1, hold: 0.8, d: 1.2, g: 0.3, pan: 0.6 }); }) },

  // --- the core star, and holding on to it
  'hook.on': { len: 1.6, ch: 2, wet: 0.4, make: k => { k.hull(0, 62, 0.4, 1, { pan: 0.3 }); k.hull(0.09, 57, 0.4, 1, { pan: 0.3 }); k.strain(0.15, 57, 1.3, 1.1, { r0: 70, r1: 30, up: 0.84, peak: 0.25, pan: 0.2 }); } }, // something has taken hold of the star you stand on
  'hook.off': { len: 1, ch: 1, wet: 0.35, make: k => { k.strain(0, 62, 0.25, 0.9, { r0: 60, r1: 120, up: 1.3, peak: 0.9 }); k.hull(0.24, 69, 0.4, 0.9, {}); k.wood(0.25, 74, 0.3, 0.5, {}); } },
  'grip.low': { len: 3, ch: 2, space: 'deep', wet: 0.45, make: k => { k.strain(0, 45, 2.2, 1.6, { r0: 58, r1: 21, up: 0.75, peak: 0.35 }); k.strain(0.3, 52, 1.8, 1, { r0: 34, r1: 60, up: 0.9, peak: 0.5, pan: 0.5 }); [[0.1, 69], [0.5, 67], [0.9, 62]].forEach(([t, m]) => k.hull(t, m, 0.4, 0.8, {})); } }, // the ground gives
  'core.out': { len: 6.5, ch: 2, space: 'deep', wet: 0.6, fade: 1.2, make: k => { k.strain(0, 45, 1.3, 1.6, { r0: 22, r1: 80, up: 1.6, peak: 0.95 }); k.strain(0.2, 57, 1.1, 1.1, { r0: 50, r1: 110, up: 1.7, peak: 0.95, pan: 0.5 }); [38, 50, 57, 69].forEach((m, i) => k.stone(1.28, m, 1, 1.1 - i * 0.12, { boom: i ? 0 : 2, pan: [0, -0.5, 0.5, 0][i], send: 0.6 })); k.noise(1.28, { colour: 'pink', f: 1500, f2: 180, slide: 3.4, d: 4, g: 1.3, sat: 2, send: 0.6 }); [440, 587, 659, 784].forEach((f, i) => k.tone(1.32, { type: 'triangle', f, f2: f / 6, slide: 4.6, a: 0.1, d: 4.8, g: 0.36, pan: i * 0.4 - 0.6, lp: 3200, lp2: 300, send: 0.6 })); } }, // a whole people goes, thirty billion stars and all, and every one of them says: moving away
  'leave.start': { len: 2.6, ch: 2, space: 'deep', wet: 0.45, make: k => { k.breath(0, 0, 1.2, 0.8, { out: true }); [69, 64, 57].forEach((m, i) => k.reed(0.3 + i * 0.42, m, 0.4 + i * 0.3, 0.7, { rel: 0.4, dark: 1800 })); k.strain(0.2, 50, 2, 0.6, { r0: 46, r1: 18, up: 0.8, peak: 0.2 }); } },
  squadLost: { len: 2.4, ch: 2, space: 'deep', wet: 0.5, make: k => { k.noise(0, { colour: 'pink', f: 1100, f2: 180, d: 0.9, g: 0.8, sat: 2, send: 0.4 }); k.tone(0, { type: 'triangle', f: 294, f2: 73, d: 0.8, g: 0.5 }); k.reed(0.14, 64, 0.5, 0.9, { rel: 0.2, dark: 2000 }); k.reed(0.68, 69, 0.22, 0.9, { rel: 0.02, dark: 2000 }); } }, // E A, and nobody says the rest

  'flag.lift': { len: 1.2, ch: 1, wet: 0.35, make: k => { k.breath(0, 0, 0.7, 1, {}); k.wood(0.55, 62, 0.2, 0.6, {}); k.hull(0.6, 57, 0.3, 0.4, {}); } }, // you put your helmet on; a hatch
  'flag.set': { len: 1.4, ch: 2, wet: 0.35, make: k => { k.hull(0, 57, 0.3, 0.7, {}); k.wood(0.07, 64, 0.2, 0.5, {}); k.reed(0.16, 62, 0.16, 0.8, { rel: 0.1 }); k.reed(0.36, 69, 0.45, 0.9, { rel: 0.35 }); } },
  'flag.lost': { len: 3, ch: 2, space: 'deep', wet: 0.5, make: k => { k.stone(0, 45, 1, 1.1, { boom: 1.4 }); k.noise(0, { colour: 'pink', f: 1200, f2: 200, d: 0.8, g: 0.9, sat: 2 }); [[0.15, 76], [0.5, 81]].forEach(([t, m]) => { k.reed(t, m - 12, 0.3, 1, { rel: 0.06 }); k.reed(t, m, 0.3, 0.6, { rel: 0.06 }); }); k.tone(0.85, { f: 784, a: 0.01, hold: 0.9, d: 0.8, g: 0.2, vib: [6, 25, 0] }); } },
  trained: { len: 0.9, ch: 1, wet: 0.35, make: k => { k.hull(0, 57, 0.2, 0.6, {}); k.wood(0.12, 69, 0.2, 0.5, {}); } },
  goal: { len: 1.4, ch: 1, space: 'deep', wet: 0.4, make: k => { k.reed(0, 67, 0.16, 0.8, { rel: 0.1 }); k.reed(0.2, 74, 0.6, 0.8, { rel: 0.4 }); } },
  radio: { len: 0.5, ch: 1, wet: 0.2, make: k => { k.noise(0, { f: 1700, d: 0.03, g: 0.5, q: 2 }); k.noise(0.03, { f: 1500, a: 0.01, hold: 0.12, d: 0.08, g: 0.1, q: 1 }); k.wood(0.02, 76, 0.1, 0.35, {}); } }, // a key goes down
  air: { len: 9, ch: 2, wet: 0, fade: 2.5, make: k => { for (const pan of [-0.5, 0.5]) k.noise(0, { colour: 'pink', type: 'low', f: 520, f2: 240, a: 2.4, hold: 2.6, d: 4, g: 1, q: 0.6, pan, am: [2.6, 0.7] }); } }, // the last report, unassisted: nothing to hear, only something that pushes, more and more slowly
});
add('sling.land', i => ({ len: 1.9, ch: 2, wet: 0.45, seed: 80 + i, make: k => { k.tone(0, { type: 'triangle', f: 587, f2: 110, slide: 0.13, a: 0.01, d: 0.13, g: 0.45 }); k.stone(0.1, [50, 45, 52][i], 1, 1, { boom: 1.2 }); k.stone(0.11, [74, 69, 76][i], 1, 1.1, { boom: 0, pan: i * 0.4 - 0.4 }); } }));

// --- the squads answer. go / back / here. No words: a reed, a chord, a curve.
const ACK = { go: [62, 69], back: [69, 62], here: [69, 74] };
for (const kind of ['go', 'back', 'here']) { const [a, b] = ACK[kind], up = kind !== 'back';
  add(`ack.man.${kind}`, i => ({ len: 0.8, ch: 1, wet: 0.25, seed: 40 + i, make: k => { k.breath(0, 0, 0.22, 0.6, { out: !up }); k.reed(0.06, a, 0.09, 0.9, { rel: 0.06, air: 1.5 }); k.reed(0.19 + i * 0.012, b, 0.2, 1, { rel: 0.14, air: 1.5 }); if (i) k.wood(0.1 * i, [0, 62, 67][i], 0.1, 0.35, {}); } }));
  add(`ack.slow.${kind}`, i => ({ len: 1.3, ch: 2, space: 'deep', wet: 0.5, seed: 50 + i, make: k => { [a, b, b + 7].forEach((m, n) => { const pan = [-0.7, 0.7, 0][(n + i) % 3]; k.glass(0.02, m, 0.22, 0.7 - n * 0.12, { att: 0.03, rel: 0.7, pan }); k.ice(0.02, m + (up ? 12 : 0), 1, 0.3, { pan: -pan }); }); } })); // all its notes at once
  add(`ack.fall.${kind}`, i => ({ len: 0.75, ch: 2, wet: 0.35, seed: 60 + i, make: k => { k.arc(0, up ? a - 5 : b + 19, 0.5, 1.3, { top: (up ? b : a) + 17 + i, end: up ? b + 9 : b - 10, near: up ? 0.5 : 0.8, pan: (i - 1) * 0.4, wind: 0.4 }); if (!up) k.stone(0.48, b, 0.2, 0.3, { boom: 0.4 }); } }));
}

/** flat list: name -> recipe; variants become name~0, name~1 ... */
export const EFFECTS = {}, VARIANTS = {};
for (const [name, d] of Object.entries(fx)) {
  if (d.variants) { VARIANTS[name] = d.variants.map((v, i) => (EFFECTS[`${name}~${i}`] = v, `${name}~${i}`)); }
  else { EFFECTS[name] = d; VARIANTS[name] = [name]; }
}
