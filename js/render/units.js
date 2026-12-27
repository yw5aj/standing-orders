// PLACEHOLDER BODIES. The only file to change when the troops get their final design. Nothing else in js/render knows
// what a body looks like; it reads MODELS[id](kit) and LOOK[id]. Ids are <faction>_<heavy|ranged|fast|caster|siege>, plus miner and scout.
// Model space: forward +X, up +Y, 1 unit = 1 cell, feet at y = 0. Surfaces: c colour, team 0..1 mask, em glow, gl gloss, a/ph/pv animation (geo.js ANIM).
// Silhouette rule until then: ebb = domes and curves, wane = slabs and boxes, chord = hoops and thin masts.
import * as T from '../../vendor/three.module.js';
import { Kit, ANIM as A, PI, TAU } from './geo.js';
import { FACTIONS as F } from './palette.js';

const E = F.ebb, W = F.wane, C = F.chord;
const eHull = { c: E.hull, gl: .55 }, eMid = { c: E.mid, gl: .3 }, eDark = { c: E.dark, gl: .3 }, eTeam = { c: 0xffffff, team: 1, gl: .4 }, eGlow = { c: E.glow, team: .55, em: 1 };
const wHull = { c: W.hull, gl: .15 }, wPlate = { c: W.mid, gl: .1 }, wDark = { c: W.dark, gl: .1 }, wBone = { c: 0xcabfb0, gl: .1 }, wTeam = { c: 0xffffff, team: 1 }, wGlow = { c: 0xff5a14, em: .8 };
const cHull = { c: C.hull, gl: .7 }, cMid = { c: C.mid, gl: .5 }, cDark = { c: C.dark, gl: .5 }, cTeam = { c: 0xffffff, team: 1, gl: .5 }, cGlow = { c: C.glow, team: .5, em: 1.1 };

const legs = (k, n, x0, x1, z, h, w, opt, foot) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = n > 1 ? x0 + (x1 - x0) * i / (n - 1) : x0, o = { ...opt, a: A.leg, ph: ((i % 2) * .5 + (s > 0 ? .5 : 0)) % 1, pv: [x, h, s * z * .6] };
  k.bar([x, h, s * z * .6], [x + .04, h * .55, s * z], w, o, 5, w * .8); k.bar([x + .04, h * .55, s * z], [x, 0.02, s * z * 1.12], w * .8, o, 5, w * (foot || .5)); } };
const flame = (k, x, y, z, r, h, rot = [0, 0, 0], ph = 0) => { k.cone(r, h, 5, [x, y, z], rot, { c: 0xff5a10, em: 1.0, a: A.flame, ph, pv: [x, y, z] }); k.cone(r * .55, h * .7, 5, [x, y, z], rot, { c: 0xffb050, em: 1.4, a: A.flame, ph: ph + .3, pv: [x, y, z] }); };

export const MODELS = {
  // ------------------------------------------------ EBB
  ebb_heavy(k) { // reef guard: a limpet behind one great scallop shield
    legs(k, 3, -.32, .22, .5, .34, .075, eDark);
    k.set(eHull).dome(.62, [-.12, .26, 0], [1.05, .95, .95], [0, 0, .12], undefined, 9, 4);
    k.set(eDark).cyl(.6, .5, .12, 9, [-.12, .24, 0]);
    for (let i = 0; i < 5; i++) { const a = -1.0 + i * .5; k.rib([[-.68, .36, a * .3], [-.35, .78, a * .5], [.1, .84, a * .55], [.4, .5, a * .6]], .045, .03, eMid); }
    const sh = (u, v) => { const a = (u - .5) * 2.5, r = .16 + v * .86, rib = 1 + .06 * Math.cos(u * PI * 14); return [.50 + .20 * Math.cos(a) - v * .26 + v * v * .16, .12 + r * Math.cos(a) * rib * .98, r * Math.sin(a) * rib * .98]; };
    k.sheet(sh, 14, 4, eHull); k.sheet((u, v) => { const p = sh(u, .80 + v * .2); p[0] += .035; return p; }, 14, 1, eTeam);
    k.set(eGlow).box(.05, .07, .34, [.68, .34, 0]);
  },
  ebb_ranged(k) { // spindle hand: upright teardrop with a long spindle harpoon
    legs(k, 1, 0, 0, .2, .42, .07, eDark, .9);
    k.set(eHull).cone(.25, .82, 7, [0, .80, 0], [0, 0, -.16]); k.set(eMid).cone(.25, .26, 7, [-.01, .30, 0], [PI, 0, -.16]);
    k.sheet((u, v) => [-.12 - v * .36 * Math.sin(u * PI), .45 + u * .92 - v * .1, 0], 6, 1, eTeam);
    k.set({ ...eDark, a: A.recoil }).bar([-.5, .62, .26], [.75, .72, .26], .045, undefined, 5, .035);
    k.set({ ...eHull, a: A.recoil }).cone(.10, .46, 6, [.32, .69, .26], [0, 0, -PI / 2 + .08]).cone(.10, .3, 6, [-.02, .66, .26], [0, 0, PI / 2 + .08]);
    k.set({ ...eGlow, a: A.recoil }).cone(.075, .42, 5, [.96, .735, .26], [0, 0, -PI / 2 + .08]);
    k.set(eGlow).ball(.075, [.17, .84, 0], 1, [0, 0, 0], undefined, 0);
  },
  ebb_fast(k) { // ferry shell: a flat bivalve that opens, rows with fins
    const half = (sgn, o) => k.sheet((u, v) => { const a = (u - .5) * PI * 1.06, r = v * (1 + .05 * Math.cos(u * PI * 18)); return [-.62 + r * 1.42 * Math.cos(a), .30 + sgn * (.02 + .34 * Math.sqrt(Math.max(0, 1 - r * r * .96)) * (.35 + .65 * Math.min(1, v * 3))) , r * .72 * Math.sin(a)]; }, 14, 5, o);
    half(1, { ...eHull, a: A.hinge, ph: 0, pv: [-.66, .3, 0] }); half(-1, { ...eMid, a: A.hinge, ph: .7, pv: [-.66, .3, 0] });
    k.sheet((u, v) => { const a = (u - .5) * PI * 1.06, r = .9 + v * .13; return [-.62 + r * 1.42 * Math.cos(a), .33, r * .73 * Math.sin(a)]; }, 14, 1, { ...eTeam, a: A.hinge, ph: 0, pv: [-.66, .3, 0] });
    k.set(eGlow).box(.9, .08, .5, [-.05, .29, 0]);
    k.set(eDark).ball(.17, [-.66, .32, 0], [1, .9, 1.7], [0, 0, 0], undefined, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = .28 - i * .34, z = s * (.52 + (i === 1 ? .08 : 0)); k.sheet((u, v) => [x - u * .30 - v * .1, .24 - u * .04, z + s * u * .52 + (v - .5) * .02], 2, 1, { ...eTeam, a: A.oar, ph: i * .16, pv: [x, .24, z] }); k.sheet((u, v) => [x - u * .28 - v * .17 + .08, .235 - u * .04, z + s * u * .46], 2, 1, { ...eDark, a: A.oar, ph: i * .16, pv: [x, .24, z] }); }
  },
  ebb_caster(k) { // caller: a floating bell with trailing threads and a turning horn ring
    k.set(eHull).dome(.46, [0, .98, 0], [1, 1.05, 1], [0, 0, 0], undefined, 10, 5, PI * .56);
    k.set(eTeam).ring(.445, .05, [0, .93, 0], [PI / 2, 0, 0], undefined, 14);
    k.set(eGlow).ball(.23, [0, .92, 0], [1, .8, 1]);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, x = Math.cos(a) * .32, z = Math.sin(a) * .32; k.rib([[x, .9, z], [x * 1.12, .62, z * 1.12], [x * .9, .36, z * .9], [x * 1.15, .1, z * 1.15]], .055, .012, { ...(i % 2 ? eMid : eGlow), a: A.sway, ph: i / 7, pv: [x, .95, z] }, 3); }
    const sp = []; for (let i = 0; i <= 13; i++) { const a = i / 13 * TAU * .84, r = .78 - i * .013; sp.push([Math.cos(a) * r, 1.02 + .20 * Math.sin(a * 1.0), Math.sin(a) * r]); }
    k.rib(sp, .085, .015, { ...eTeam, a: A.spin }, 5); k.set({ ...eGlow, a: A.spin }).ball(.10, sp[0], 1, [0, 0, 0], undefined, 0);
  },
  ebb_siege(k) { // dyke beast: a segmented whale-backed isopod with a water cannon mouth
    legs(k, 5, -1.0, .75, .72, .36, .085, eDark);
    const seg = [[-1.28, .34, .40], [-.92, .52, .58], [-.48, .68, .76], [.0, .76, .86], [.48, .72, .80]];
    seg.forEach(([x, h, w], i) => { k.set(i % 2 ? eHull : { c: 0xc7d8d0, gl: .5 }).dome(1, [x, .22, 0], [.42, h, w], [0, 0, -.10], undefined, 9, 4); k.set(i === 4 ? eTeam : eMid).add(new T.TorusGeometry(1, .055, 4, 9, PI), [x + .2, .22, 0], [0, PI / 2, 0], [w, h * .98, 1]); k.set(eDark).cone(.09, .3, 4, [x - .12, .22 + h * 1.03, 0], [0, 0, .5]); });
    k.set(eHull).ball(.52, [.95, .50, 0], [1.05, .78, 1]); k.set(eDark).cyl(.30, .36, .3, 9, [1.38, .48, 0], [0, 0, -PI / 2]);
    k.set({ ...eGlow, a: A.recoil }).cyl(.22, .22, .1, 9, [1.52, .48, 0], [0, 0, -PI / 2]);
    for (const s of [-1, 1]) { k.set(eGlow).ball(.085, [1.2, .74, s * .33], 1, [0, 0, 0], undefined, 0); k.rib([[1.1, .7, s * .3], [1.45, .98, s * .55], [1.75, .92, s * .75]], .05, .02, eTeam); }
  },
  // ------------------------------------------------ WANE
  wane_fast(k) { // tinder: one-man rocket sled on a single big wheel, tail on fire
    k.set({ ...wDark, a: A.wheel, pv: [.42, .30, 0] }).cyl(.30, .30, .17, 8, [.42, .30, 0], [PI / 2, 0, 0]);
    k.set({ ...wBone, a: A.wheel, pv: [.42, .30, 0] }).box(.46, .09, .20, [.42, .30, 0]);
    k.set(wPlate).taper(.95, .26, .34, .55, .7, [-.08, .47, 0], [0, 0, .20], undefined, -.12);
    k.set(wTeam).box(.40, .05, .37, [-.20, .62, 0], [0, 0, .2]);
    for (const s of [-1, 1]) { k.set(wDark).box(.62, .08, .10, [-.22, .10, s * .28], [0, 0, .06]).bar([.42, .30, s * .13], [-.05, .5, s * .15], .04); }
    k.set(wBone).box(.2, .24, .2, [-.08, .78, 0], [0, 0, -.2]); k.set(wGlow).box(.03, .07, .14, [.03, .80, 0], [0, 0, -.2]);
    k.set(wDark).cyl(.17, .13, .42, 6, [-.56, .55, 0], [0, 0, PI / 2 + .15]);
    flame(k, -.98, .50, 0, .16, .72, [0, 0, PI / 2 + .1]);
  },
  wane_ranged(k) { // coal thrower: walking hopper with a slanted mortar pipe
    legs(k, 1, 0, 0, .24, .42, .12, wDark, 1.4);
    k.set(wHull).taper(.52, .50, .56, .86, .9, [-.04, .70, 0]); k.set(wPlate).box(.10, .34, .46, [.25, .70, 0], [0, 0, -.12]);
    k.set(wDark).taper(.42, .34, .50, 1.35, 1.2, [-.30, 1.04, 0], [0, 0, .12]); k.set(wGlow).ball(.21, [-.32, 1.22, 0], [1.05, .45, 1.15], [0, .4, 0], undefined, 0);
    k.set({ ...wDark, a: A.recoil }).cyl(.15, .12, .95, 7, [.28, 1.10, .22], [0, 0, -.72]); k.set({ ...wTeam, a: A.recoil }).cyl(.185, .185, .13, 7, [.54, 1.39, .22], [0, 0, -.72]); k.set({ ...wGlow, a: A.recoil }).cyl(.11, .11, .04, 7, [.60, 1.47, .22], [0, 0, -.72]);
    k.set(wBone).box(.22, .2, .22, [.16, 1.03, -.14]); k.set(wGlow).box(.03, .06, .15, [.28, 1.05, -.14]);
  },
  wane_heavy(k) { // hearth martyr: a boiler on legs, grate glowing, slab fists
    legs(k, 1, 0, 0, .34, .44, .19, wDark, 1.25);
    k.set(wHull).taper(.78, .84, .98, .82, .92, [-.06, .84, 0]); k.set(wPlate).taper(.66, .22, 1.16, .7, .8, [-.10, 1.30, 0]);
    k.set(wGlow).box(.05, .44, .50, [.345, .80, 0], [0, 0, .08]); for (let i = 0; i < 4; i++) k.set(wDark).box(.09, .5, .055, [.365, .80, -.21 + i * .14], [0, 0, .08]);
    for (const s of [-1, 1]) { const o = { a: A.leg, ph: s > 0 ? 0 : .5, pv: [0, 1.15, s * .62] }; k.set({ ...wTeam, ...o }).taper(.46, .26, .36, .8, .8, [-.05, 1.26, s * .68]); k.set({ ...wDark, ...o }).box(.2, .4, .2, [.0, .95, s * .72]); k.set({ ...wPlate, ...o }).taper(.42, .52, .36, .8, .8, [.12, .56, s * .74]); }
    k.set(wDark).cyl(.11, .13, .5, 6, [-.32, 1.58, .24]).cyl(.09, .11, .36, 6, [-.32, 1.52, -.2]); k.set(wGlow).cyl(.075, .075, .03, 6, [-.32, 1.84, .24]).cyl(.06, .06, .03, 6, [-.32, 1.71, -.2]);
    k.set(wBone).box(.24, .18, .3, [.2, 1.36, 0]); k.set(wGlow).box(.03, .06, .2, [.33, 1.37, 0]);
  },
  wane_caster(k) { // bone breaker: lopsided salvage crawler, crane arm and ripping saw
    for (const s of [-1, 1]) { k.set(wDark).taper(1.15, .30, .26, .78, 1, [0, .17, s * .38]); for (let i = 0; i < 3; i++) k.set({ ...wBone, a: A.wheel, pv: [-.34 + i * .34, .16, s * .5] }).cyl(.10, .10, .05, 6, [-.34 + i * .34, .16, s * .52], [PI / 2, 0, 0]); }
    k.set(wHull).box(.86, .2, .66, [-.02, .42, 0]); k.set(wPlate).taper(.46, .46, .42, .8, .9, [-.16, .74, -.20]); k.set(wGlow).box(.03, .16, .26, [.055, .80, -.20]); k.set(wTeam).box(.5, .07, .46, [-.18, 1.0, -.2]);
    k.set(wDark).box(.36, .42, .24, [-.38, .72, .24]);
    k.set({ ...wBone, a: A.recoil }).bar([-.18, .5, .24], [.18, 1.62, .24], .085, undefined, 4, .07).bar([.18, 1.62, .24], [.92, 1.12, .24], .07, undefined, 4, .05);
    k.set(wTeam).ball(.12, [.18, 1.62, .24], 1, [0, 0, 0], undefined, 0);
    k.set({ c: 0xdcd6cc, gl: .8, a: A.saw, pv: [.96, .92, .24] }).cyl(.31, .31, .05, 7, [.96, .92, .24], [PI / 2, 0, 0]); k.set({ ...wGlow, a: A.saw, pv: [.96, .92, .24] }).cyl(.09, .09, .09, 6, [.96, .92, .24], [PI / 2, 0, 0]);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.set({ c: 0xdcd6cc, a: A.saw, pv: [.96, .92, .24] }).cone(.075, .17, 4, [.96 + Math.cos(a) * .35, .92 + Math.sin(a) * .35, .24], [0, 0, a - PI / 2 - .5]); }
  },
  wane_siege(k) { // furnace cart: a rolling foundry, three stacks and a plough
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = -.92 + i * .82; k.set({ ...wDark, a: A.wheel, pv: [x, .34, s * .66] }).cyl(.34, .34, .24, 9, [x, .34, s * .66], [PI / 2, 0, 0]); k.set({ ...wBone, a: A.wheel, pv: [x, .34, s * .66] }).box(.42, .09, .05, [x, .34, s * .79]); }
    k.set(wHull).box(2.5, .26, 1.0, [-.1, .55, 0]); k.set(wPlate).cyl(.52, .52, 1.5, 8, [-.02, 1.02, 0], [0, 0, PI / 2]); for (const x of [-.6, 0, .55]) k.set(wDark).cyl(.55, .55, .10, 8, [x, 1.02, 0], [0, 0, PI / 2]);
    k.set(wGlow); for (const s of [-1, 1]) for (const x of [-.3, .28]) k.box(.34, .20, .05, [x, 1.0, s * .51]);
    k.set(wTeam).box(.52, .62, .94, [-1.05, 1.0, 0]); k.set(wDark).box(.56, .10, 1.0, [-1.05, 1.36, 0]); k.set(wGlow).box(.4, .16, .98, [-1.05, 1.12, 0]);
    [[.38, .95, .15], [-.02, .78, .13], [-.42, 1.05, .15]].forEach(([x, h, r], i) => { k.set(wDark).cyl(r * .85, r, h, 7, [x, 1.45 + h / 2, (i - 1) * .14]); k.set(wTeam).cyl(r * 1.05, r * 1.05, .10, 7, [x, 1.38 + h, (i - 1) * .14]); k.set(wGlow).cyl(r * .7, r * .7, .05, 7, [x, 1.46 + h, (i - 1) * .14]); });
    k.set(wBone).add(new T.CylinderGeometry(.75, .75, .62, 3, 1), [1.12, .40, 0], [0, PI / 6 + PI / 3, 0], [.62, 1, .95]); k.set(wGlow).cyl(.3, .3, .06, 8, [.78, 1.02, 0], [0, 0, PI / 2]);
  },
  // ------------------------------------------------ CHORD
  chord_heavy(k) { // pile soldier: a tripod that carries, and drives, a great pile
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .0, x = Math.cos(a), z = Math.sin(a), o = { a: A.leg, ph: i / 3, pv: [x * .2, 1.0, z * .2] }; k.bar([x * .2, 1.05, z * .2], [x * .66, .62, z * .66], .10, { ...cHull, ...o }, 5, .085); k.bar([x * .66, .66, z * .66], [x * .78, .0, z * .78], .10, { ...cDark, ...o }, 5, .05); k.set({ ...cTeam, ...o }).ball(.13, [x * .66, .65, z * .66], 1, [0, 0, 0], undefined, 0); }
    k.set({ ...cHull, a: A.pump }).cyl(.21, .21, 1.35, 6, [0, 1.28, 0]).cone(.21, .42, 6, [0, .40, 0], [PI, 0, 0]); k.set({ ...cGlow, a: A.pump }).cyl(.225, .225, .07, 6, [0, 1.62, 0]).cyl(.225, .225, .07, 6, [0, 1.45, 0]); k.set({ ...cDark, a: A.pump }).cyl(.30, .24, .2, 6, [0, 2.02, 0]);
    k.set(cMid).cyl(.40, .40, .24, 6, [0, 1.02, 0]); k.set(cTeam).ring(.47, .055, [0, 1.04, 0], [PI / 2, 0, 0], undefined, 12);
  },
  chord_ranged(k) { // line bow: a very wide bow on a thin mast
    for (const s of [-1, 1]) k.bar([0, .55, 0], [-.05, 0, s * .22], .04, { ...cDark, a: A.leg, ph: s > 0 ? 0 : .5, pv: [0, .55, 0] }, 4, .03);
    k.set(cHull).cone(.14, .75, 5, [0, .85, 0]).ball(.12, [0, 1.28, 0], [1, 1.2, 1]); k.set(cGlow).box(.05, .05, .15, [.10, 1.30, 0]);
    const bow = [], N = 10; for (let i = 0; i <= N; i++) { const a = (i / N - .5) * 2.3; bow.push([.62 * Math.cos(a) - .15, .82, .86 * Math.sin(a)]); }
    for (let i = 0; i < N; i++) { const e = 1 - Math.abs(i + .5 - N / 2) / (N / 2); k.bar(bow[i], bow[i + 1], .035 + e * .045, i === 0 || i === N - 1 ? cTeam : cHull, 5); }
    k.bar(bow[0], [-.30, .82, 0], .016, { ...cGlow, a: A.recoil }, 3); k.bar(bow[N], [-.30, .82, 0], .016, { ...cGlow, a: A.recoil }, 3);
    k.set({ ...cTeam, a: A.recoil }).bar([-.35, .82, 0], [.72, .82, 0], .035); k.set({ ...cGlow, a: A.recoil }).cone(.07, .24, 4, [.80, .82, 0], [0, 0, -PI / 2]);
    k.set(cTeam).box(.05, .5, .22, [-.15, .85, 0], [0, 0, .1]);
  },
  chord_fast(k) { // shuttle: a weaving shuttle flying inside its own hoop
    k.set(cHull).cone(.21, .82, 6, [.46, .55, 0], [0, 0, -PI / 2]).cone(.21, .78, 6, [-.34, .55, 0], [0, 0, PI / 2]); k.set(cDark).cyl(.215, .215, .12, 6, [.03, .55, 0], [0, 0, PI / 2]); k.set(cGlow).cone(.07, .26, 6, [.84, .55, 0], [0, 0, -PI / 2]);
    k.set({ ...cTeam, a: A.gyro, pv: [0, .55, 0] }).add(new T.TorusGeometry(.46, .05, 4, 16), [0, .55, 0], [0, PI / 2, 0]); k.set({ ...cGlow, a: A.gyro, pv: [0, .55, 0] }).ball(.09, [0, 1.01, 0], 1, [0, 0, 0], undefined, 0).ball(.09, [0, .09, 0], 1, [0, 0, 0], undefined, 0);
    for (let i = 0; i < 2; i++) k.rib([[-.7, .55, (i - .5) * .1], [-1.05, .58, (i - .5) * .2], [-1.45, .52, (i - .5) * .28]], .03, .006, { ...cGlow, a: A.sway, ph: i * .5, pv: [-.6, .55, 0] }, 3);
  },
  chord_caster(k) { // mender: an open parasol over a spool, on stilts
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4, x = Math.cos(a), z = Math.sin(a); const o = { a: A.leg, ph: (i % 2) * .5, pv: [0, .62, 0] }; k.bar([x * .08, .62, z * .08], [x * .42, .78, z * .42], .032, { ...cHull, ...o }, 4); k.bar([x * .42, .78, z * .42], [x * .56, 0, z * .56], .03, { ...cDark, ...o }, 4, .012); }
    k.set({ ...cTeam, a: A.spin }).cyl(.24, .24, .06, 10, [0, .50, 0]).cyl(.24, .24, .06, 10, [0, .74, 0]); k.set({ ...cGlow, a: A.spin }).cyl(.17, .17, .22, 10, [0, .62, 0]);
    k.bar([0, .7, 0], [0, 1.45, 0], .035, cHull);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, a2 = a + TAU / 8 * .62; k.bar([0, 1.45, 0], [Math.cos(a) * .70, 1.20, Math.sin(a) * .70], .02, cDark, 3); if (i % 2 === 0) k.sheet((u, v) => { const b = a + (a2 * 1.0 - a) * u * 1.55, r = .12 + v * .58; return [Math.cos(b) * r, 1.45 - .27 * (r / .7) * (r / .7), Math.sin(b) * r]; }, 3, 2, i % 4 ? cHull : cTeam); }
    k.set(cGlow).ball(.07, [0, 1.5, 0], 1, [0, 0, 0], undefined, 0);
  },
  chord_siege(k) { // bell cart: a gantry on two tall hoops with a great bell
    for (const s of [-1, 1]) { const o = { a: A.wheel, pv: [0, .74, s * .78] }; k.set({ ...cHull, ...o }).add(new T.TorusGeometry(.70, .055, 4, 18), [0, .74, s * .78]); for (let i = 0; i < 4; i++) { const a = i / 4 * PI; k.bar([Math.cos(a) * .7, .74 + Math.sin(a) * .7, s * .78], [-Math.cos(a) * .7, .74 - Math.sin(a) * .7, s * .78], .018, { ...cMid, ...o }, 3); } k.set({ ...cTeam, ...o }).cyl(.12, .12, .1, 8, [0, .74, s * .78], [PI / 2, 0, 0]);
      k.bar([-.5, .62, s * .64], [0, 2.35, s * .22], .06, cHull, 4, .045); k.bar([.5, .62, s * .64], [0, 2.35, s * .22], .06, cHull, 4, .045); }
    k.bar([0, 2.35, -.34], [0, 2.35, .34], .07, cTeam, 5); k.set(cDark).box(1.2, .08, 1.3, [0, .60, 0]);
    const b = { a: A.pendulum, pv: [0, 2.3, 0] };
    k.set({ ...cHull, ...b }).add(new T.LatheGeometry([[0, .62], [.13, .60], [.20, .46], [.24, .20], [.34, 0], [.47, -.10]].map(p => new T.Vector2(p[0], p[1])), 12), [0, 1.45, 0], [0, 0, 0], [1.05, 1.1, 1.05]); k.set({ ...cDark, ...b }).cyl(.44, .44, .03, 12, [0, 1.37, 0]); k.set({ ...cTeam, ...b }).ring(.49, .045, [0, 1.35, 0], [PI / 2, 0, 0], undefined, 16); k.set({ ...cGlow, ...b }).ball(.13, [0, 1.24, 0]);
    k.bar([0, 2.3, 0], [0, 2.1, 0], .04, { ...cDark, ...b });
  },
  // ------------------------------------------------ others
  miner(k) { // same body for all; the team shows on the pack
    legs(k, 1, 0, 0, .13, .32, .06, { c: 0x2a3444 }, 1);
    k.set({ c: 0xd9dde2 }).taper(.24, .36, .30, .85, .85, [0, .50, 0]).ball(.14, [.03, .78, 0], 1, [0, 0, 0], undefined, 1); k.set({ c: 0xffe2a0, em: 1.2 }).box(.05, .08, .17, [.15, .79, 0]); k.set({ c: 0xffffff, team: 1 }).box(.15, .32, .26, [-.18, .54, 0]); k.set({ c: 0x4a5568, a: A.recoil }).bar([0, .50, .2], [.42, .62, .12], .03);
  },
  scout(k) { // free scout / message boat: a tiny paper-dart drone
    k.set({ c: 0xf2f5fa, gl: .6 }).taper(.6, .08, .5, .1, .1, [0, .9, 0], [0, 0, -.1]); k.set({ c: 0xffffff, team: 1 }).sheet((u, v) => [.3 - u * .7, .9 + u * .1, (v - .5) * u * 1.0], 1, 4); k.set({ c: 0xffffff, team: .7, em: 1.4 }).ball(.08, [-.3, .92, 0], 1, [0, 0, 0], undefined, 0);
  },
};

/** Per-type motion and size: [bobAmp, bobFreq, stomp, hover], scale, blob radius, emblem height. */
export const LOOK = {
  // m motion [bob, bob speed, stomp, hover]; s scale; b footprint radius; h height for the badge; pulse = breathing; string = members joined by a thread at this height; trail = what it leaves behind
  ebb_heavy: { m: [.01, 2.0, .03, 0], s: .92, b: .74, h: 1.0, pulse: .045, trail: 'wet' }, ebb_ranged: { m: [.02, 2.4, .04, 0], s: .90, b: .46, h: 1.2, pulse: .04 }, ebb_fast: { m: [.05, 2.6, 0, .12], s: 1.04, b: .84, h: .9, pulse: .025, trail: 'wake' }, ebb_caster: { m: [.06, 1.8, 0, .06], s: .95, b: .62, h: 1.4, pulse: .03 }, ebb_siege: { m: [.02, 1.6, .03, 0], s: 1.08, b: 1.35, h: 1.3, pulse: .03, trail: 'wet' },
  wane_heavy: { m: [.010, 14, .09, 0], s: .90, b: .72, h: 1.8, trail: 'smoke' }, wane_ranged: { m: [.008, 12, .07, 0], s: .88, b: .50, h: 1.6 }, wane_fast: { m: [.02, 26, .03, 0], s: .96, b: .60, h: 1.0, trail: 'sparks' }, wane_caster: { m: [.012, 18, .03, 0], s: .98, b: .70, h: 1.7 }, wane_siege: { m: [.014, 19, .02, 0], s: 1.0, b: 1.35, h: 2.4, trail: 'stack' },
  chord_heavy: { m: [.012, 1.5, .02, 0], s: .86, b: .78, h: 2.1, string: 1.5 }, chord_ranged: { m: [.04, 1.6, .01, 0], s: .92, b: .54, h: 1.4, string: 1.2 }, chord_fast: { m: [.06, 3.2, 0, .14], s: .98, b: .56, h: 1.1, string: .75, trail: 'light' }, chord_caster: { m: [.02, 1.7, .01, 0], s: .98, b: .62, h: 1.6, string: 1.45 }, chord_siege: { m: [.0, 1, 0, 0], s: 1.05, b: 1.1, h: 2.4, string: 2.3 },
  miner: { m: [.0, 2, .04, 0], s: .78, b: .24, h: 1 }, scout: { m: [.12, 3, 0, .5], s: 1.0, b: .3, h: 1.2 },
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
export function buildModel(id) { const k = new Kit(); MODELS[id](k); return k.build(); }
