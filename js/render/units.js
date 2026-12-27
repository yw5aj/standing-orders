// The troops' bodies. Nothing else in js/render knows what a body looks like; it reads MODELS[id](kit) and LOOK[id].
// Ids are <faction>_<heavy|ranged|fast|caster|siege>, plus miner and scout. Every body is a thing kilometres long: small windows, thin parts.
// Model space: forward +X, up +Y, 1 unit = 1 cell, floor at y = 0. Surfaces: c colour, team 0..1 mask, em glow, gl gloss, win lit windows, a/ph/pv animation (geo.js ANIM).
// Silhouette rule: Swell = sails, Wheatport = long hulls, Reef = upright lattices with one blue light.
import * as T from '../../vendor/three.module.js';
import { Kit, ANIM as A, PI, TAU } from './geo.js';
import { FACTIONS as F } from './palette.js';

const E = F.ebb, W = F.wane, C = F.chord;
// Wheatport: plates of three ages, lit windows. Reef: filament lattice around a heart. Swell: silk over a needle hull.
const iron = { c: W.hull, gl: .25, win: 1 }, plate = { c: 0x3f434d, gl: .2, win: 1 }, rust = { c: W.mid, gl: .1 }, soot = { c: W.dark, gl: .1 }, pale = { c: 0x77746c, gl: .15 }, wTeam = { c: 0xffffff, team: 1 }, hot = { c: 0xffa04a, em: 1.1 }, wJet = { c: 0xffffff, team: .9, em: .9 };
const fil = { c: C.hull, gl: .7 }, filD = { c: C.mid, gl: .5 }, filB = { c: C.dark, gl: .4 }, cTeam = { c: 0xffffff, team: 1, gl: .4, em: .25 }, sea = { c: 0x2fb4f0, team: .4, em: 1.15 };
const silk = { c: E.hull, gl: .25 }, silkT = { c: 0xffffff, team: 1, gl: .2, em: .10 }, spar = { c: 0x6a5f86, gl: .6 }, keel = { c: 0x3b3356, gl: .5, win: 1 }, lampE = { c: E.glow, team: .5, em: 1.4 };
const heart = (k, p, r) => { k.set({ ...sea, a: A.heart, ph: .2, pv: p }).ball(r, p, [1, 1.15, 1]); };
const jets = (k, x, y, zs, r) => { for (const z of zs) { k.set(soot).cyl(r, r * .8, r * 2, 6, [x + r, y, z], [0, 0, PI / 2]); k.set({ ...wJet, a: A.flame, ph: z, pv: [x, y, z] }).cone(r * .8, r * 3.4, 5, [x - r * 1.5, y, z], [0, 0, PI / 2]); } };
const turret = (k, x, y, z, s, a = 0) => { k.set(pale).taper(.17 * s, .08 * s, .15 * s, .75, .75, [x, y, z], [0, a, 0]); const c = Math.cos(a), n = -Math.sin(a); for (const d of [-.035, .035]) k.bar([x - n * d * s + c * .05 * s, y, z + c * d * s + n * .05 * s], [x - n * d * s + c * .27 * s, y + .03 * s, z + c * d * s + n * .27 * s], .016 * s, soot, 4); };
/** A walking leg: hip, knee, foot. */
const stilt = (k, a, r0, h0, r1, h1, r2, w, ph, o = fil) => { const x = Math.cos(a), z = Math.sin(a), an = { a: A.leg, ph, pv: [x * r0, h0, z * r0] }; k.bar([x * r0, h0, z * r0], [x * r1, h1, z * r1], w, { ...o, ...an }, 4, w * .8); k.bar([x * r1, h1, z * r1], [x * r2, 0, z * r2], w * .8, { ...o, ...an }, 4, w * .25); };
/** Lattice mast: three or four chords with crossed ties. */
const lattice = (k, h, r0, r1, n, bays, w, o = fil, y0 = 0, cx = 0, cz = 0) => { const P = (i, j) => { const a = i / n * TAU + PI / 4, u = j / bays, r = r0 + (r1 - r0) * Math.pow(u, .7); return [cx + Math.cos(a) * r, y0 + h * u, cz + Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { for (let j = 0; j < bays; j++) { k.bar(P(i, j), P(i, j + 1), w, o, 3); k.bar(P(i, j), P(i + 1, j + 1), w * .55, filD, 3); } } };
/** A square sail between two spars, bulging forward. */
const sail = (k, x, y, z, w, h, b, o, ph = 0, seg = 6) => k.sheet((u, v) => { const s = (u - .5) * 2, t = v; return [x + b * (1 - s * s) * Math.sin(t * PI * .86 + .25), y + h * t - .10 * h * s * s * (1 - t), z + w * .5 * s * (1 - .24 * t)]; }, seg, 4, { ...o, a: A.silk, ph, pv: [x, y, z] });

export const MODELS = {
  // ------------------------------------------------ THE SWELL (ebb). Mostly sail.
  ebb_heavy(k) { // shield sail: a great round belly of silk carried in front
    k.set(keel).taper(.95, .13, .17, .5, .6, [-.12, .20, 0]); k.set(spar).bar([-.10, .2, 0], [-.02, 1.02, 0], .025, undefined, 4); k.bar([.0, .30, -.42], [.0, .30, .42], .022, spar, 4);
    const f = (u, v) => { const a = u * TAU, r = v * .56; return [.12 + .40 * (1 - v * v), .62 + Math.sin(a) * r * .86, Math.cos(a) * r]; }; k.sheet(f, 14, 4, { ...silk, a: A.silk, pv: [.1, .2, 0] }); k.sheet((u, v) => { const p = f(u, .80 + v * .2); p[0] += .02; return p; }, 14, 1, { ...silkT, a: A.silk, pv: [.1, .2, 0] });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .8; k.bar([-.35, .24, 0], [.12, .62 + Math.sin(a) * .46, Math.cos(a) * .54], .008, { ...spar, a: A.silk, pv: [.1, .2, 0] }, 3); } k.set(lampE).ball(.055, [-.60, .22, 0], 1, undefined, undefined, 0);
  },
  ebb_ranged(k) { // needle with one tall lateen fin
    k.set(keel).taper(1.10, .09, .11, .4, .6, [.0, .16, 0]); k.bar([-.05, .16, 0], [-.18, 1.22, 0], .022, spar, 4, .01); k.bar([.1, .2, 0], [.82, .30, 0], .016, spar, 4, .008); k.set(lampE).ball(.05, [.84, .31, 0], 1, undefined, undefined, 0);
    k.sheet((u, v) => { const y = .24 + v * .96; return [-.10 - v * .10 - u * .52 * (1 - v), y, .16 * Math.sin(u * PI) * (1 - v * .6)]; }, 4, 5, { ...silk, a: A.silk, pv: [-.1, .24, 0] }); k.sheet((u, v) => { const y = .24 + v * .96; return [-.10 - v * .10 - (.86 + u * .16) * .52 * (1 - v) - .01, y, .165 * Math.sin((.86 + u * .14) * PI) * (1 - v * .6)]; }, 1, 5, { ...silkT, a: A.silk, pv: [-.1, .24, 0] });
    k.set(lampE).ball(.045, [-.55, .17, 0], 1, undefined, undefined, 0);
  },
  ebb_fast(k) { // ray: two wings of silk lying on the fire
    k.set(keel).cone(.09, 1.0, 5, [.12, .22, 0], [0, 0, -PI / 2]).cone(.09, .5, 5, [-.62, .22, 0], [0, 0, PI / 2]); k.set(lampE).box(.34, .04, .07, [.02, .31, 0]);
    for (const s of [-1, 1]) { const f = (u, v) => [.42 - v * .22 - u * (.72 - v * .42) - v * v * .34, .22 + .16 * Math.sin(u * PI) * (1 - v), s * v * .88]; k.sheet(f, 4, 6, { ...silk, a: A.wing, pv: [0, .22, 0] }); k.sheet((u, v) => { const p = f(.80 + u * .2, v); p[1] += .012; return p; }, 1, 6, { ...silkT, a: A.wing, pv: [0, .22, 0] }); k.sheet((u, v) => { const p = f(u * .10, v); p[1] += .012; return p; }, 1, 6, { ...spar, a: A.wing, pv: [0, .22, 0] }); }
    k.rib([[-.7, .22, 0], [-1.0, .20, .05], [-1.3, .24, -.03]], .02, .005, { ...lampE, a: A.sway, pv: [-.7, .22, 0] }, 3);
  },
  ebb_caster(k) { // caller: a parasol of petals that opens over a hanging light
    k.set(keel).cone(.10, .62, 6, [0, .30, 0], [PI, 0, 0]); k.bar([0, .3, 0], [0, 1.08, 0], .02, spar, 4); k.set({ ...lampE, a: A.heart, pv: [0, .56, 0] }).ball(.12, [0, .56, 0]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const f = (u, v) => { const b = a + (u - .5) * TAU / 8 * 1.02, r = .05 + v * .66 * (1 - .16 * Math.abs(u - .5) * 2); return [Math.cos(b) * r, 1.10 - .10 * v - .30 * v * v + .05 * Math.sin(u * PI), Math.sin(b) * r]; }; k.sheet(f, 2, 3, { ...(i % 2 ? silk : silkT), a: A.silk, ph: 0, pv: [0, .95, 0] }); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, x = Math.cos(a) * .5, z = Math.sin(a) * .5; k.rib([[x, .80, z], [x * 1.05, .45, z * 1.05], [x * .9, .12, z * .9]], .014, .005, { ...lampE, a: A.sway, ph: i / 5, pv: [x, .85, z] }, 3); }
  },
  ebb_siege(k) { // three-master, longer than a city, a lance along its spine
    k.set(keel).taper(2.5, .20, .30, .55, .5, [.0, .22, 0]); k.set({ ...keel, c: 0x544a78 }).taper(1.4, .12, .20, .8, .7, [-.25, .38, 0]); k.set(silkT).box(1.5, .025, .33, [-.2, .33, 0]);
    [[-.85, .92, .95], [-.12, 1.20, 1.18], [.62, .95, .98]].forEach(([x, w, h], i) => { k.bar([x, .3, 0], [x - .04, .42 + h, 0], .03, spar, 5, .015); k.bar([x, .50, -w * .5], [x, .50, w * .5], .018, spar, 4); sail(k, x + .03, .50, 0, w, h * .86, .32, i === 1 ? silk : { ...silk, c: 0xdcd2ea }, i * .2); sail(k, x + .05, .50 + h * .70, 0, w * .82, h * .17, .13, silkT, i * .2, 6); });
    k.set({ ...spar, a: A.recoil }).bar([.6, .42, 0], [1.72, .50, 0], .045, undefined, 5, .025); k.set({ ...lampE, a: A.recoil }).ball(.085, [1.74, .50, 0]); for (const s of [-1, 1]) k.set(lampE).ball(.05, [-1.2, .26, s * .10], 1, undefined, undefined, 0);
  },
  // ------------------------------------------------ WHEATPORT (wane). Old warships, long, patched, lit from inside.
  wane_fast(k) { // tinder: a cutter that is mostly engine
    k.set(plate).taper(.74, .11, .13, .30, .5, [.14, .21, 0], undefined, undefined, .10); k.set(wTeam).box(.26, .015, .06, [.02, .27, 0]); k.set(rust).box(.20, .13, .17, [-.22, .21, 0]); k.set(iron).box(.09, .08, .06, [-.08, .31, 0]); for (const s of [-1, 1]) { k.set(soot).box(.20, .025, .10, [-.22, .20, s * .13]); k.set(iron).box(.26, .07, .06, [-.26, .20, s * .20]); }
    jets(k, -.40, .20, [-.20, .20], .045);
  },
  wane_ranged(k) { // gun ship: thin hull built round one long gun, turrets down the side
    k.set(iron).taper(1.05, .16, .20, .72, .7, [-.06, .22, 0]); k.set(rust).box(.34, .17, .215, [-.28, .225, .0]); k.set(plate).box(.20, .16, .13, [-.24, .39, 0]); k.set(pale).box(.09, .14, .07, [-.24, .53, 0]); k.set(wTeam).box(.42, .02, .13, [.14, .315, 0]);
    k.set({ ...soot, a: A.recoil }).bar([-.1, .33, 0], [.80, .36, 0], .035, undefined, 6, .028); k.set({ ...hot, a: A.recoil }).cyl(.03, .03, .03, 6, [.81, .36, 0], [0, 0, PI / 2]); turret(k, .08, .35, .09, .7, -.5); turret(k, .08, .35, -.09, .7, .5); jets(k, -.60, .22, [0], .07);
  },
  wane_heavy(k) { // breaker: a blunt ram, broad as a dock, its grate open
    k.set(iron).taper(1.10, .26, .54, .86, .74, [-.04, .24, 0]); k.set(rust).taper(.40, .18, .60, .7, .9, [.50, .20, 0], undefined, undefined, -.05); k.set(pale).box(.09, .24, .50, [.68, .20, 0]); for (const s of [-1, 1]) { k.set(plate).box(.52, .17, .11, [-.18, .26, s * .30]); k.set(wTeam).box(.44, .03, .10, [-.18, .36, s * .30]); }
    k.set(plate).taper(.30, .22, .26, .8, .8, [-.30, .48, 0]); k.set(pale).taper(.14, .16, .12, .7, .7, [-.32, .66, 0]); k.set(hot).box(.20, .02, .20, [.12, .372, 0]); for (let i = 0; i < 3; i++) k.set(soot).box(.025, .04, .24, [.06 + i * .06, .38, 0]); turret(k, .36, .40, 0, .9); jets(k, -.62, .22, [-.16, 0, .16], .075);
  },
  wane_caster(k) { // stripper: a salvage tug, two claws out in front
    k.set(rust).taper(.60, .22, .44, .8, .8, [-.26, .24, 0]); k.set(plate).box(.22, .20, .22, [-.30, .44, -.05]); k.set(wTeam).box(.24, .025, .24, [-.30, .55, -.05]); k.set(pale).bar([-.36, .5, .12], [-.40, .95, .12], .02);
    for (const s of [-1, 1]) { const o = { a: A.recoil }; k.set(iron).box(.52, .10, .10, [.14, .22, s * .24]); k.set({ ...pale, ...o }).bar([.36, .22, s * .24], [.62, .24, s * .34], .045, undefined, 4).bar([.62, .24, s * .34], [.88, .22, s * .12], .04, undefined, 4, .015); } k.set({ ...hot, a: A.recoil }).ball(.07, [.66, .23, 0], 1, undefined, undefined, 0); k.bar([-.1, .34, 0], [.30, .70, 0], .03, soot, 4); k.bar([.30, .70, 0], [.62, .26, 0], .012, pale, 3); jets(k, -.60, .22, [-.11, .11], .08);
  },
  wane_siege(k) { // the old flagship: a street of windows, three great turrets, a furnace amidships
    k.set(iron).taper(2.55, .28, .50, .82, .72, [-.02, .26, 0]); k.set(rust).taper(.62, .22, .42, .35, .5, [1.36, .26, 0], undefined, undefined, .05); k.set(plate).box(.60, .30, .56, [-.62, .27, 0]); k.set(rust).box(.40, .29, .53, [.28, .27, 0]);
    k.set(plate).taper(.74, .20, .32, .85, .8, [-.52, .50, 0]).taper(.40, .24, .22, .8, .8, [-.52, .70, 0]); k.set(pale).taper(.16, .26, .12, .6, .6, [-.50, .92, 0]); k.bar([-.62, .8, 0], [-.68, 1.28, 0], .015, soot, 4); k.set(wTeam).box(.50, .03, .20, [-.52, .615, 0]).box(.06, .20, .12, [-.70, 1.10, 0]).box(.9, .02, .08, [.62, .415, .0]);
    turret(k, .86, .45, 0, 1.6); turret(k, .40, .47, 0, 1.6); turret(k, -1.06, .47, 0, 1.4, PI); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) turret(k, .55 - i * .32, .38, s * .22, .62, -s * 1.3); k.set(hot); for (const s of [-1, 1]) k.box(.30, .10, .02, [-.02, .24, s * .245]);
    k.set(soot).cyl(.07, .09, .26, 6, [-.02, .52, .06]).cyl(.06, .08, .22, 6, [-.16, .50, -.06]); jets(k, -1.32, .26, [-.16, 0, .16], .10);
  },
  // ------------------------------------------------ THE REEF (chord). Towers that walk; the heart is a palmful of sea.
  chord_heavy(k) { // stump: four thick legs round a big heart in a cage
    for (let i = 0; i < 4; i++) stilt(k, i / 4 * TAU + PI / 4, .20, .72, .52, .62, .58, .085, (i % 2) * .5, i % 2 ? fil : { ...fil, c: 0x2f394b }); k.set(filB).cyl(.26, .30, .12, 8, [0, .58, 0]); k.set(cTeam).ring(.32, .035, [0, .62, 0], [PI / 2, 0, 0], undefined, 12);
    heart(k, [0, .84, 0], .19); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.rib([[Math.cos(a) * .27, .62, Math.sin(a) * .27], [Math.cos(a) * .31, .88, Math.sin(a) * .31], [Math.cos(a) * .10, 1.18, Math.sin(a) * .10]], .032, .02, fil, 4); } k.set({ ...fil, a: A.pump }).cone(.12, .34, 6, [0, 1.30, 0]);
  },
  chord_ranged(k) { // tuning fork: a tall thin mast, two tines reaching up, the heart between
    for (let i = 0; i < 3; i++) stilt(k, i / 3 * TAU, .06, .55, .26, .34, .34, .035, i / 3); lattice(k, .62, .10, .05, 3, 3, .018, fil, .50); heart(k, [0, 1.22, 0], .105);
    for (const s of [-1, 1]) k.rib([[0, 1.08, 0], [0, 1.12, s * .20], [.02, 1.34, s * .25], [.04, 1.74, s * .19]], .035, .012, fil, 4); k.set(cTeam).ball(.04, [.04, 1.75, .19], 1, undefined, undefined, 0).ball(.04, [.04, 1.75, -.19], 1, undefined, undefined, 0); k.set(cTeam).ring(.10, .02, [0, 1.05, 0], [PI / 2, 0, 0], undefined, 8);
  },
  chord_fast(k) { // runner: long legs, no body, the heart slung low
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; stilt(k, a, .06, .34, .42, .56, .66, .028, (i * 2 % 5) / 5, i % 2 ? fil : { ...cTeam, em: .1 }); } heart(k, [.0, .36, 0], .115); k.set(cTeam).ring(.17, .022, [0, .36, 0], [PI / 2 - .3, 0, 0], undefined, 10); k.rib([[-.1, .4, 0], [-.4, .5, .02], [-.8, .42, 0]], .022, .004, { ...sea, a: A.sway, pv: [-.1, .4, 0] }, 3);
  },
  chord_caster(k) { // mender: a stalk under wide turning halos
    for (let i = 0; i < 3; i++) stilt(k, i / 3 * TAU + .5, .05, .46, .24, .30, .36, .035, i / 3); k.bar([0, .4, 0], [0, 1.30, 0], .04, fil, 5, .02); heart(k, [0, .92, 0], .13); k.set({ ...cTeam, a: A.spin }).ring(.56, .028, [0, 1.02, 0], [PI / 2, .16, 0], undefined, 22); k.set({ ...fil, a: A.spin, ph: .4 }).ring(.38, .024, [0, 1.24, 0], [PI / 2, -.22, 0], undefined, 18); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.set({ ...sea, a: A.spin }).ball(.05, [Math.cos(a) * .56, 1.02 + .09 * Math.cos(a), Math.sin(a) * .56], 1, undefined, undefined, 0); }
  },
  chord_siege(k) { // arch: two lattice towers leaning on each other, the heart hung between them like a bell
    for (const s of [-1, 1]) { for (const x of [-.42, .42]) { k.bar([x, 0, s * .82], [x * .35, 1.25, s * .52], .055, fil, 4, .045); k.bar([-x, .0, s * .82], [x * .6, .75, s * .65], .02, filD, 3); } k.rib([[0, 1.2, s * .54], [0, 1.72, s * .40], [0, 2.02, s * .14], [0, 2.06, 0]], .085, .06, fil, 5); k.bar([-.36, .32, s * .74], [.36, .32, s * .74], .03, filD, 3); k.bar([-.24, .80, s * .63], [.24, .80, s * .63], .03, { ...cTeam }, 4); k.set(filB).box(.98, .05, .16, [0, .03, s * .82]); }
    const b = { a: A.pendulum, pv: [0, 2.0, 0] }; k.bar([0, 2.0, 0], [0, 1.45, 0], .016, { ...fil, ...b }, 3); k.set({ ...sea, ...b }).ball(.27, [0, 1.20, 0], [1, 1.12, 1]); k.set({ ...cTeam, ...b }).ring(.34, .03, [0, 1.20, 0], [PI / 2, 0, 0], undefined, 16).ring(.34, .022, [0, 1.20, 0], [0, .6, 0], undefined, 16);
  },
  // ------------------------------------------------ others
  miner(k) { // tug: a tiny lamp pushing a bead of plasma
    k.set({ c: 0xb9bec8, gl: .3 }).taper(.36, .16, .22, .7, .7, [-.08, .22, 0]); k.set({ c: 0xffffff, team: 1 }).box(.18, .03, .20, [-.10, .315, 0]); k.set({ c: 0x4a5568 }).bar([.08, .22, .09], [.26, .22, .11], .02).bar([.08, .22, -.09], [.26, .22, -.11], .02); k.set({ c: 0xffc070, em: 1.7 }).ball(.10, [.30, .22, 0], 1, [0, 0, 0], undefined, 0); k.set({ c: 0xffffff, team: .7, em: 1.5 }).box(.05, .07, .14, [-.28, .22, 0]);
  },
  scout(k) { // free scout / message boat
    k.set({ c: 0xf2f5fa, gl: .6 }).taper(.6, .08, .5, .1, .1, [0, .9, 0], [0, 0, -.1]); k.set({ c: 0xffffff, team: 1 }).sheet((u, v) => [.3 - u * .7, .9 + u * .1, (v - .5) * u * 1.0], 1, 4); k.set({ c: 0xffffff, team: .7, em: 1.4 }).ball(.08, [-.3, .92, 0], 1, [0, 0, 0], undefined, 0);
  },
};

/** Per-type motion and size: [bobAmp, bobFreq, stomp, hover], scale, blob radius, emblem height. */
export const LOOK = {
  // m motion [bob, bob speed, stomp, hover]; s scale; b footprint radius; h height for the badge; string = members joined by a thread at this height; jet = [stern x, height, width, length, half gap] of the engine glow; halo = [height, size] of the heart's glow
  ebb_heavy: { m: [.035, 1.5, 0, .05], s: 1.28, b: .66, h: 1.2, string: .24, jet: [-.6, .2, .10, .5] }, ebb_ranged: { m: [.03, 1.7, 0, .05], s: 1.22, b: .48, h: 1.3, string: .2, jet: [-.55, .16, .08, .5] }, ebb_fast: { m: [.05, 2.2, 0, .10], s: 1.14, b: .80, h: .8, string: .24, jet: [-.8, .2, .12, 1.0] }, ebb_caster: { m: [.06, 1.4, 0, .10], s: 1.18, b: .62, h: 1.3, string: .3, halo: [.66, .55] }, ebb_siege: { m: [.03, 1.1, 0, .05], s: 1.16, b: 1.25, h: 1.8, string: .3, jet: [-1.25, .22, .16, .9] },
  wane_heavy: { m: [.010, 1.3, 0, .08], s: 1.14, b: .68, h: 1.0, jet: [-.70, .2, .20, .7] }, wane_ranged: { m: [.010, 1.6, 0, .08], s: 1.16, b: .50, h: .9, jet: [-.68, .2, .11, .6] }, wane_fast: { m: [.015, 3, 0, .08], s: 1.24, b: .48, h: .7, jet: [-.45, .2, .14, 1.1] }, wane_caster: { m: [.012, 1.8, 0, .08], s: 1.14, b: .64, h: 1.1, jet: [-.70, .2, .15, .5] }, wane_siege: { m: [.010, .9, 0, .08], s: 1.12, b: 1.3, h: 1.4, jet: [-1.45, .24, .28, 1.0] },
  chord_heavy: { m: [.010, 1.5, .02, 0], s: 1.08, b: .66, h: 1.5, string: .84, halo: [.84, .62] }, chord_ranged: { m: [.012, 1.6, .01, 0], s: 1.14, b: .44, h: 1.8, string: 1.22, halo: [1.22, .42] }, chord_fast: { m: [.03, 3.2, .02, 0], s: 1.12, b: .60, h: .9, string: .36, halo: [.36, .46], trail: 'light' }, chord_caster: { m: [.015, 1.7, .01, 0], s: 1.12, b: .60, h: 1.4, string: .92, halo: [.92, .55] }, chord_siege: { m: [.0, 1, 0, 0], s: 1.06, b: 1.05, h: 2.2, string: 1.2, halo: [1.2, 1.0] },
  miner: { m: [.03, 2, 0, .1], s: .95, b: .24, h: 1 }, scout: { m: [.12, 3, 0, .5], s: 1.0, b: .3, h: 1.2 },
};
export const modelHeight = m => (LOOK[m] ? LOOK[m].h : 1.2);
export const ROLES = ['heavy', 'ranged', 'fast', 'caster', 'siege'];
/** Any spelling of a unit type -> model id. The sim's own table (data.js) is registered at start-up. */
const ALIAS = new Map();
export function registerUnits(table) { // {typeId:{faction, role|class}}
  for (const [id, d] of Object.entries(table || {})) { const r = roleOf(d.role || d.cls || d.class || d.kind); if (d.faction && r) ALIAS.set(id, d.faction + '_' + r); }
}
export function roleOf(r) { return { heavy: 'heavy', ranged: 'ranged', range: 'ranged', fast: 'fast', caster: 'caster', special: 'caster', siege: 'siege' }[r]; }
export function modelOf(type, faction) { if (MODELS[type]) return type; const a = ALIAS.get(type); if (a) return a; const r = roleOf(type); return r && faction ? faction + '_' + r : 'ebb_ranged'; }
export function buildModel(id, minSize = 0) { const k = new Kit(minSize); MODELS[id](k); return k.build(); }
