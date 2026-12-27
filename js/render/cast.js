// Choreography: turns sim events and zones into effects. Positions here are in cells, heights in world units.
import { DK, PK } from './fx.js';
import { FACTIONS, UI } from './palette.js';
import { modelOf } from './units.js';
const TAU = Math.PI * 2, C = 256;
const EBB = FACTIONS.ebb, WANE = FACTIONS.wane, CHORD = FACTIONS.chord;
const near = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export class Cast {
  constructor(fx, env) { this.fx = fx; this.e = env; this.cool = new Map(); }
  reset() { this.cool.clear(); }
  often(key, gap) { const t = this.fx.time, l = this.cool.get(key) ?? -9; if (t - l < gap) return false; this.cool.set(key, t); return true; }
  r(a = 1) { return (this.fx.rand() - .5) * 2 * a; }
  y(x, z) { return this.e.h(x, z); }

  // ---------------------------------------------------------------- weapons
  shot(model, a, b, big) { // a, b = [x,y,z] muzzle and target
    const fx = this.fx, d = near(a, b), dx = (b[0] - a[0]) / (d || 1), dz = (b[2] - a[2]) / (d || 1); let hit = 0;
    switch (model) {
      case 'ebb_ranged': hit = d / 21; fx.streak(a, b, hit, 0xf0dcff, 0, .10, .22, .30); fx.part(PK.glow, ...a, 0, 0, 0, .12, .30, .12, EBB.team, .8); fx.later(hit, () => this.spray(b, EBB.glow, 3, 2.2)); break;
      case 'ebb_caster': hit = d / 13; fx.streak(a, b, hit, 0xc58fff, 0, .20, .9, .22); fx.later(hit, () => { this.spray(b, EBB.glow, 5, 2.4); fx.decal; }); break;
      case 'ebb_siege': hit = .42; fx.streak(a, b, .75, 0xf0dcff, 2, .34, 1.3, .75); fx.later(hit, () => { fx.part(PK.star, ...b, 0, 0, 0, .25, 2.0, .4, 0xe9d2ff, 1); for (let i = 0; i < 6; i++) fx.part(PK.glow, b[0] + this.r(.4), b[1], b[2] + this.r(.4), this.r(1.6), .6 * fx.rand(), this.r(1.6), .6, .4, .1, 0xc58fff, .7, 0, 1.4); this.spray(b, 0xffffff, 9, 4); fx.light(b[0], b[1] + .8, b[2], 4, 0xc58fff, 1.2, .35); }); break;
      case 'wane_ranged': case 'wane_siege': { const big = model === 'wane_siege', s = big ? 1.7 : 1; hit = .12 + d / 26; for (let i = 0; i < (big ? 5 : 1); i++) { const o = big ? (i - 2) * .42 : 0, dl = i * .035, p = [a[0] - dz * o - dx * .3 * (big ? 1 : 0), a[1], a[2] + dx * o - dz * .3 * (big ? 1 : 0)], q = [b[0] + this.r(.3 * s - .3), b[1], b[2] + this.r(.3 * s - .3)]; fx.streak(p, q, hit, 0xffc05a, 0, .10 * s, .10 + d * .02, .22, dl); fx.part(PK.star, p[0] + dx * .2, p[1], p[2] + dz * .2, 0, 0, 0, .13, .55 * s, .2, 0xffd890, 1, 0, 0, .05, dl); fx.part(PK.glow, p[0], p[1], p[2], dx * 2, 0, dz * 2, .28, .5 * s, .9 * s, 0xff7a20, .5, 0, 2, .05, dl); } if (big && this.often('bs', .3)) fx.light(a[0], a[1] + .5, a[2], 6, 0xffb050, 2.2, .22);
        fx.later(hit, () => { this.embers(b, 5 * s, 2.6); fx.part(PK.star, b[0], b[1] + .2, b[2], 0, 0, 0, .16, .9 * s, .4, 0xffb45a, .9); fx.part(PK.flame, b[0], b[1] + .1, b[2], this.r(.3), .3, this.r(.3), .5, .2 * s, .5 * s, 0xffffff, .8, 0, 1); if (s > 1 || this.often('coal', .22)) fx.light(b[0], b[1] + .7, b[2], 3.4 * s, 0xff7a20, 1.5, .4); }); break; }
      case 'chord_ranged': fx.streak(a, b, .24, 0x9fe8ff, 1, .11, .0); fx.part(PK.star, ...b, 0, 0, 0, .15, .55, .2, 0xdcf8ff, .8); this.spray(b, CHORD.glow, 2, 2.2); break;
      case 'chord_caster': fx.streak(a, b, .30, 0x5fd0ff, 1, .07, .35); break;
      case 'chord_siege': { hit = d / 15; const n = 3; for (let i = 0; i < n; i++) fx.streak(a, b, hit, 0x8fe2ff, 0, .30 - i * .06, .15, .10 + i * .02, i * .07); fx.later(hit, () => { fx.timer(.5, k => fx.decal(DK.shock, b[0], b[2], 1.7, CHORD.team, k, .9)); this.spray(b, CHORD.glow, 6, 3); fx.light(b[0], b[1] + .8, b[2], 4, 0x38b0ff, 1.3, .35); }); break; }
      case 'wane_caster': this.sparks(b, dx, dz, 6, 0xffc46a); break;
      case 'wane_fast': case 'wane_heavy': this.sparks(b, dx, dz, model === 'wane_heavy' ? 5 : 3, 0xff9a3c); if (model === 'wane_heavy') fx.part(PK.glow, ...b, 0, 0, 0, .2, .7, .2, 0xff7a20, .6); break;
      case 'chord_heavy': fx.timer(.32, k => fx.decal(DK.shock, b[0], b[2], .95, CHORD.team, k, .8)); this.dust(b, 3); break;
      case 'chord_fast': fx.streak([a[0] - dz * .5, a[1], a[2] + dx * .5], [b[0] + dz * .4, b[1], b[2] - dx * .4], .16, 0x9fe8ff, 0, .12, 0, .8); break;
      default: if (big) { hit = d / 18; fx.streak(a, b, hit, 0xffffff, 0, .16, .2, .3); } else { fx.streak([a[0] - dz * .45, a[1], a[2] + dx * .45], [b[0] + dz * .35, b[1], b[2] - dx * .35], .18, 0xf0dcff, 0, .13, .1, .8); this.spray(b, 0xf6e8ff, 2, 2); }
    }
    return hit;
  }
  spray(p, hex, n, v) { for (let i = 0; i < n; i++) this.fx.part(PK.drop, p[0], p[1] + .1, p[2], this.r(v * .7), v * (.5 + this.fx.rand() * .7), this.r(v * .7), .5, .07, .03, hex, .95, -12, 0, .06); }
  sparks(p, dx, dz, n, hex) { for (let i = 0; i < n; i++) this.fx.part(PK.spark, p[0], p[1] + .1, p[2], dx * 2 + this.r(2.4), 1.2 + this.fx.rand() * 2.6, dz * 2 + this.r(2.4), .32, .06, .02, hex, 1, -9, 0, .07); }
  embers(p, n, v) { for (let i = 0; i < n; i++) this.fx.part(PK.spark, p[0], p[1] + .15, p[2], this.r(v), v * (.5 + this.fx.rand()), this.r(v), .45 + this.fx.rand() * .4, .07, .02, 0xffa23c, 1, -8, .4, .06); }
  dust(p, n, hex = 0x8fb4d6) { for (let i = 0; i < n; i++) this.fx.part(PK.steam, p[0] + this.r(.3), p[1] - .2, p[2] + this.r(.3), this.r(1.2), .5, this.r(1.2), .7, .15, .55, hex, .35, 0, 2); }

  // ---------------------------------------------------------------- deaths
  death(model, x, y, z) {
    const fx = this.fx, f = model.split('_')[0], big = model.endsWith('siege'), s = big ? 2 : 1, n = big ? 5 : 1 + (fx.tier > 0 ? 1 : 0);
    const cols = f === 'ebb' ? [EBB.hull, EBB.mid, EBB.dark] : f === 'wane' ? [WANE.hull, WANE.mid, 0x14100f] : [CHORD.hull, CHORD.mid, CHORD.dark];
    for (let i = 0; i < n; i++) fx.chunk(x + this.r(.25 * s), y + .4 * s, z + this.r(.25 * s), this.r(2.2 * s), 2.4 + fx.rand() * 2.6 * s, this.r(2.2 * s), 2.6 + fx.rand(), (.07 + fx.rand() * .08) * s, cols[i % 3]);
    const p = [x, y + .4, z]; const fall = big ? 2.9 : 1.9; fx.later(fall, () => { fx.part(PK.flame, x, -5.2, z, 0, 1.6, 0, .9, .3 * s, 1.6 * s, 0xffffff, .8, 0, .6); fx.part(PK.glow, x, -5, z, 0, 0, 0, .8, .8 * s, 2.2 * s, 0xff6a18, .7); for (let i = 0; i < 4 * s; i++) fx.part(PK.spark, x, -5, z, this.r(1.6), 3 + fx.rand() * 3, this.r(1.6), .9, .09, .02, 0xffb050, 1, -4, .2, .08); });   // the river takes it
    if (f === 'ebb') { this.spray(p, 0xf0dcff, 8 * s, 3); for (let i = 0; i < 5 * s; i++) fx.part(PK.dot, x + this.r(.3), y + .5, z + this.r(.3), this.r(1.2), .4 + fx.rand(), this.r(1.2), 1.6, .10, .05, 0xe9e2f2, .8, -.8, .8); fx.part(PK.glow, x, y + .5, z, 0, 0, 0, .25, .9 * s, .2, EBB.team, .8); }
    else if (f === 'wane') { this.embers(p, 9 * s, 3.4); fx.part(PK.star, ...p, 0, 0, 0, .2, 1.2 * s, .4, 0xffb45a, 1); fx.part(PK.flame, x, y + .3, z, this.r(.3), .5, this.r(.3), .7, .35 * s, .8 * s, 0xffffff, .9, 0, .8); if (big || this.often('dl', .18)) fx.light(x, y + 1, z, 4.5 * s, 0xff6a18, 2.2, .5); }
    else { for (let i = 0; i < 4; i++) { const a = fx.rand() * TAU; fx.streak(p, [x + Math.cos(a) * 1.5 * s, y + .2 + fx.rand(), z + Math.sin(a) * 1.5 * s], .28, 0x9fe8ff, 1, .06, .4); } fx.part(PK.star, ...p, 0, 0, 0, .22, 1.0 * s, .2, 0xa8f0ff, 1); this.spray(p, CHORD.glow, 5 * s, 3); }
    if (big) this.blast(x, z, 2.6, f === 'ebb' ? 0xc58fff : f === 'wane' ? 0xff9a3c : 0x38c6ff, .5);
  }
  blast(x, z, r, hex, k = 1) { const fx = this.fx, y = this.y(x, z); fx.timer(.55, q => fx.decal(DK.shock, x, z, r, hex, q, k)); fx.light(x, y + 1.2, z, r * 2.2, hex, 2.4 * k, .5); fx.shake = Math.max(fx.shake, .10 * k * r / 3); }
  structDown(x, z, faction, r = 1.6) {
    const fx = this.fx, y = this.y(x, z), full = fx.claim(2, 2); for (let i = 0; i < 22 * full; i++) fx.chunk(x + this.r(r * .7), y + .5 + fx.rand() * 1.6, z + this.r(r * .7), this.r(4), 2.5 + fx.rand() * 5, this.r(4), 3.5, .2 + fx.rand() * .34, [0x8b97a8, 0x47536a, 0x1c2433][i % 3]);
    for (let i = 0; i < 12 * full; i++) fx.part(PK.smoke, x + this.r(r * .6), y + .4, z + this.r(r * .6), this.r(1.6), 1.2 + fx.rand() * 1.8, this.r(1.6), 2.2 + fx.rand(), .6, 2.4, 0x39404c, .8, 0, .9);
    this.embers([x, y + .8, z], 18 * full, 5); fx.part(PK.star, x, y + 1, z, 0, 0, 0, .3, 4, 1, 0xffd9a0, 1); this.blast(x, z, r * 2.2, 0xffb060, 1);
  }

  // ---------------------------------------------------------------- continuous emitters (called every frame while something is alive)
  fire(id, x, y, z, k) { // licking flames low down, a black leaning column above: reads as "burning" from across the map
    const fx = this.fx, R = .75 * Math.min(1.2, k + .3); if (this.often('f' + id, .055)) { const h = fx.rand(); fx.part(PK.flame, x + this.r(R), y + .25 + h * .9, z + this.r(R), .25, 1.7 + fx.rand() * .9, 0, .55 + fx.rand() * .3, .55 * k + .22, .22, 0xffffff, .95, .6, .4); }
    if (this.often('e' + id, .13)) fx.part(PK.spark, x + this.r(R), y + 1, z + this.r(R), .5 + this.r(.6), 2.4 + fx.rand() * 1.4, this.r(.6), 1.1, .055, .02, 0xffb04a, 1, .6, .4, .05);
    if (this.often('g' + id, .22)) fx.part(PK.smoke, x + this.r(.35), y + 1.2, z + this.r(.35), .75, .8, -.25, 2.2, .35 * k + .1, 1.2, 0x15131a, .55 * Math.min(1, k), 0, .3);
    if (this.often('fl' + id, .16)) fx.light(x, y + 1.3, z, 4.6 * Math.min(1.2, k + .2), 0xff6a1c, 1.5 + fx.rand() * .8, .32); }
  scorch(id, x, z, r) { if (!this.often('z' + id, .04)) return; const fx = this.fx, a = fx.rand() * TAU, R = r * .92 * Math.sqrt(fx.rand()), X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R, y = this.y(X, Z); fx.part(PK.flame, X, y + .22, Z, .2, 1.1 + fx.rand() * .6, 0, .6 + fx.rand() * .3, .46, .16, 0xffffff, .9, .5, .4); if (fx.rand() < .28) fx.part(PK.smoke, X, y + .9, Z, .6, 1.2, -.1, 1.9, .3, 1.1, 0x15131a, .45, 0, .3); if (fx.rand() < .4) fx.part(PK.spark, X, y + .3, Z, .4, 2 + fx.rand(), 0, .9, .05, .02, 0xffb04a, 1, .6, .4, .05); }
  steam(id, x, y, z, gap, s = 1, a = .30) { if (this.often('s' + id, gap)) this.fx.part(PK.steam, x + this.r(.12), y, z + this.r(.12), .30 + this.r(.12), .8 * s, -.10, 2.4, .22 * s, 1.15 * s, 0xc8d9ea, a, 0, .4); }
  chimney(id, x, y, z, s = 1) { if (this.often('c' + id, .22)) this.fx.part(PK.smoke, x, y, z, .35, .9, -.08, 1.5, .10 * s, .55 * s, 0x3a3331, .5, 0, .4); }

  // ---------------------------------------------------------------- the vortex: pulls the eye first, then the troops
  vortex(z, k) { // z: {x,z,r} cells; k = seconds since the pull began
    const fx = this.fx, y = Math.max(this.y(z.x, z.z), this.e.water()) + .02, r = z.r, al = Math.min(1, k / .22) * (z.left < .4 ? Math.max(0, z.left / .4) : 1);
    fx.decal(DK.swirl, z.x, z.z, r * 1.02, EBB.team, al, 1); fx.crown(1, z.x, y, z.z, r, k, al);
    if (this.often('v' + z.id, .035)) for (let i = 0; i < 2 + fx.tier; i++) { const a = fx.rand() * TAU, R = r * (.55 + fx.rand() * .5), sp = 5.2; fx.part(PK.drop, z.x + Math.cos(a) * R, y + .1 + fx.rand() * .7, z.z + Math.sin(a) * R, -Math.sin(a) * -sp - Math.cos(a) * 4, .8 + fx.rand(), Math.cos(a) * -sp - Math.sin(a) * 4, .5, .09, .04, 0xffd9a0, .9, -2, 0, .09); fx.part(PK.flame, z.x + Math.cos(a) * r * .9, y + .2, z.z + Math.sin(a) * r * .9, Math.sin(a) * 3.4 - Math.cos(a) * 2, .5, -Math.cos(a) * 3.4 - Math.sin(a) * 2, .7, .22, .5, 0xffffff, .6); }
    if (this.often('vl' + z.id, .3)) fx.light(z.x, y + .8, z.z, r * 1.5, 0xff8a4a, 1.6, .6);
  }
  vortexEnd(z) { const fx = this.fx, y = Math.max(this.y(z.x, z.z), this.e.water()); fx.crown(0, z.x, y, z.z, 1, 0, 0); fx.timer(.7, k => fx.crown(0, z.x, y, z.z, z.r * .34, k, 1, .6)); for (let i = 0; i < 16; i++) fx.part(PK.drop, z.x + this.r(.5), y + .2, z.z + this.r(.5), this.r(2.6), 5 + fx.rand() * 4, this.r(2.6), 1.1, .13, .05, 0xffd9a0, .95, -12, 0, .05); this.blast(z.x, z.z, z.r * .8, 0x7fffe6, .8); }

  // ---------------------------------------------------------------- the strike. 3 s of dread, one frame of day, ten seconds of falling ice
  strikeWarn(s, left) { // left = seconds to impact, 3..0
    const fx = this.fx, k = 1 - left / 3, y = this.y(s.x, s.z); fx.decal(DK.strike, s.x, s.z, s.r, UI.danger, k, 1, 0); fx.beam(s.x, y, s.z, s.r, -1 + k * .999, .9); fx.dim = Math.max(fx.dim, k * .62); fx.shake = Math.max(fx.shake, k * k * .05);
    if (this.often('sw' + s.id, .05)) for (let i = 0; i < 1 + k * 4; i++) { const a = fx.rand() * TAU, R = s.r * Math.sqrt(fx.rand()); fx.part(PK.dot, s.x + Math.cos(a) * R, y + .05, s.z + Math.sin(a) * R, 0, 1.2 + k * 4, 0, .9, .045, .03, 0xe8f2ff, .8, 2); }
    if (k > .5 && this.often('sl' + s.id, .1)) fx.light(s.x, y + 2, s.z, s.r * 2.4, 0xffc0a8, .4 + k * 1.2, .2);
  }
  strikeHit(s) { // a tongue of the giant, called down: white column, two walls of fire, the river leaping up to meet it
    const fx = this.fx, y = this.y(s.x, s.z), r = s.r, q = [.55, .8, 1][fx.tier]; fx.claim(9, 4.5);
    fx.shake = Math.max(fx.shake, 1); fx.timer(.20, k => { fx.flash = Math.max(fx.flash, (1 - k) * .55); }); fx.timer(1.5, k => { fx.dim = Math.max(fx.dim, .34 * (1 - k)); });
    fx.timer(1.5, k => fx.beam(s.x, y, s.z, r, k, 1)); fx.timer(1.9, k => fx.crown(0, s.x, y - .1, s.z, r * 1.25, k, 1, .37)); fx.timer(1.2, k => fx.crown(0, s.x, y - .1, s.z, r * .62, k, 1, .81), .06);
    fx.timer(.95, k => fx.decal(DK.shock, s.x, s.z, r * 3.4, 0xffe2b0, k, 1)); fx.timer(1.5, k => fx.decal(DK.shock, s.x, s.z, r * 2.2, 0xff8a3a, k, .8), .16);
    fx.timer(9, k => fx.decal(DK.fire, s.x, s.z, r * 1.15, 0xff7a20, (1 - k) * (1 - k), 1));
    fx.light(s.x, y + 3.2, s.z, r * 6.5, 0xffd9a8, 9, 1.1); fx.light(s.x, y + 1.2, s.z, r * 3, 0xff6a18, 3.4, 4.5);
    for (let i = 0; i < 50 * q; i++) { const a = fx.rand() * TAU, v = 3 + fx.rand() * 9; fx.chunk(s.x + Math.cos(a) * r * .4, y + .2, s.z + Math.sin(a) * r * .4, Math.cos(a) * v, 2 + fx.rand() * 7, Math.sin(a) * v, 3.2 + fx.rand() * 2, .10 + Math.pow(fx.rand(), 2.2) * .5, [0x3a3b42, 0x54382c, 0x1f2027][i % 3]); }
    for (let i = 0; i < 90 * q; i++) { const a = fx.rand() * TAU, v = 5 + fx.rand() * 14; fx.part(PK.spark, s.x, y + .4, s.z, Math.cos(a) * v, 2 + fx.rand() * 10, Math.sin(a) * v, .8 + fx.rand() * .9, .13, .03, i % 3 ? 0xffa040 : 0xfff0d0, 1, -5, .7, .07); }
    for (let i = 0; i < 46 * q; i++) { const a = fx.rand() * TAU, v = 3 + fx.rand() * 5; fx.part(PK.flame, s.x + Math.cos(a) * r * .7, y + .3, s.z + Math.sin(a) * r * .7, Math.cos(a) * v, .6 + fx.rand() * 1.4, Math.sin(a) * v, 1.0 + fx.rand() * .9, .9, 1.9, 0xffffff, .9, 0, 1.6, .05, fx.rand() * .2); }
    for (let i = 0; i < 26 * q; i++) fx.part(PK.flame, s.x + this.r(r * .35), y + .6 + fx.rand(), s.z + this.r(r * .35), this.r(.9), 4.5 + fx.rand() * 5, this.r(.9), 1.8 + fx.rand() * 1.4, 1.0, 2.6, 0xffffff, .9, -1, .85, .05, .1 + fx.rand() * .6);
    for (let i = 0; i < 70 * q; i++) fx.part(PK.dot, s.x + this.r(r * 2.4), y + 1 + fx.rand() * 5, s.z + this.r(r * 2.4), this.r(.5) + .3, -.5 - fx.rand() * .7, this.r(.5), 3 + fx.rand() * 3, .06, .03, i % 2 ? 0xffb060 : 0xff6a20, .95, 0, 0, .05, .6 + fx.rand() * 2);
  }

  // ---------------------------------------------------------------- others
  splash(x, z, r, hex, kind) { const fx = this.fx, y = this.y(x, z);
    if (kind === 'jet') { for (let i = 0; i < 26; i++) { const a = fx.rand() * TAU, v = 3 + fx.rand() * 5; fx.part(PK.steam, x, y + .5, z, Math.cos(a) * v, 1 + fx.rand() * 1.6, Math.sin(a) * v, .9, .3, 1.2, 0xd9b8ff, .55, 0, 1.8); } this.spray([x, y + .4, z], 0xf6e8ff, 26, 6); this.blast(x, z, r, 0xc58fff, 1); }
    else if (kind === 'volley') { for (let i = 0; i < 16; i++) { const a = fx.rand() * TAU, R = r * Math.sqrt(fx.rand()), X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R, d = fx.rand() * .35; fx.streak([X - 2.2, y + 7, Z - 1], [X, y, Z], .22, 0xf0dcff, 0, .10, 0, .7, d); fx.later(d + .2, () => this.spray([X, y, Z], 0xf0dcff, 3, 2.6)); } this.blast(x, z, r, EBB.team, .6); }
    else if (kind === 'toll') { for (let i = 0; i < 3; i++) fx.timer(.9, k => fx.decal(DK.shock, x, z, r, CHORD.team, k, .9), i * .22); fx.light(x, y + 1.6, z, r * 1.3, 0x38b0ff, 2, .8); }
    else if (kind === 'mend') { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; fx.streak([x, y + 1.5, z], [x + Math.cos(a) * r * .8, y + .4, z + Math.sin(a) * r * .8], .5, 0xa8f0ff, 1, .05, .6); } fx.timer(.8, k => fx.decal(DK.shock, x, z, r, 0xa8f0ff, k, .6)); }
    else if (kind === 'pin') { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; fx.streak([x + Math.cos(a) * r, y + 3.4, z + Math.sin(a) * r], [x + Math.cos(a + 2.4) * r * .8, y + .05, z + Math.sin(a + 2.4) * r * .8], .5, 0x8fe2ff, 1, .08, 0); } this.blast(x, z, r, CHORD.team, .6); }
    else if (kind === 'fire') { this.embers([x, y + .4, z], 34, 5.5); for (let i = 0; i < 18; i++) { const a = fx.rand() * TAU; fx.part(PK.flame, x, y + .5, z, Math.cos(a) * r * 1.3, 1 + fx.rand() * 3, Math.sin(a) * r * 1.3, .5 + fx.rand() * .4, .7, r * .42, 0xffffff, 1, 0, 1.6); } for (let i = 0; i < 9; i++) fx.part(PK.smoke, x + this.r(r * .4), y + .4, z + this.r(r * .4), this.r(1.6), 1.6 + fx.rand(), this.r(1.6), 1.9, .5, 2, 0x2a2422, .8, 0, .9); fx.part(PK.star, x, y + .7, z, 0, 0, 0, .28, r * 1.2, .6, 0xffc87a, 1); this.blast(x, z, r, 0xff8a2a, 1.1); }
    else { fx.timer(.7, k => fx.decal(DK.shock, x, z, r, hex, k, .8)); fx.light(x, y + 1, z, r * 1.8, hex, 1.6, .5); } }
  overload(s, k, left) { const fx = this.fx, y = this.y(s.x, s.z), al = Math.min(1, k * 3) * Math.min(1, left * 2); fx.decal(DK.field, s.x, s.z, s.r, CHORD.team, 0, al * .9); fx.crown(2, s.x, y, s.z, s.r * .42, k, al * .8); if (this.often('ov' + s.id, .09)) { const a = fx.rand() * TAU, R = 1 + fx.rand() * s.r * .4; fx.streak([s.x, y + 2.4, s.z], [s.x + Math.cos(a) * R, y + .1, s.z + Math.sin(a) * R], .22, 0xc8f4ff, 1, .09, .6); } if (this.often('ol' + s.id, .22)) fx.light(s.x, y + 2.2, s.z, s.r, 0x38b0ff, 2.2, .4); }
  /** One squad thrown along a cable: bright beads and a tearing trail. */
  sling(id, p, q) { const fx = this.fx; if (this.often('sg' + id, .03)) { fx.part(PK.glow, p[0], p[1], p[2], 0, 0, 0, .45, .75, .1, CHORD.team, .9); fx.part(PK.spark, p[0], p[1], p[2], this.r(2), this.r(1.5), this.r(2), .5, .07, .02, 0xdcf8ff, 1, -3, 0, .08); if (q) fx.streak(q, p, .35, 0xa8f0ff, 0, .22, 0, .9); } }
  /** Spray thrown up where the river strikes the dam: an arc that could swallow a moon, seen from very far away. */
plume(x, z, k = 1) { const fx = this.fx, lean = this.r(.8), n = 5 + fx.tier * 3; for (let i = 0; i < n; i++) { const q = fx.rand(), v = (1.6 + 3.4 * q) * k; fx.part(PK.spark, x + this.r(.45), 0, z + this.r(.2), lean * (.6 + q) + this.r(.35), v, this.r(.5), 1.1 + q * .8, .10 * k, .03, q > .6 ? 0xffd890 : 0xff8a30, .95, -3.0, .10, .13, fx.rand() * .5); } for (let i = 0; i < 3; i++) fx.part(PK.glow, x + this.r(.3), .1 + i * .35 * k, z, lean * .7, 1.4 * k, 0, 1.2, .35, .95 * k, 0xff5a14, .34, -1.2, .2, .05, i * .14); }
  /** m2: the river comes up under the fleet. */
  uprise(x, z, r) { const fx = this.fx; this.blast(x, z, r, 0xffa050, .8); fx.shake = Math.max(fx.shake, .35); for (let i = 0; i < 18 + fx.tier * 16; i++) { const a = fx.rand() * TAU, R = r * (.35 + .75 * fx.rand()); fx.part(PK.spark, x + Math.cos(a) * R, .1, z + Math.sin(a) * R * 1.2, Math.cos(a) * 1.4, 4 + fx.rand() * 6, Math.sin(a) * 1.4, 1.1 + fx.rand() * .5, .12, .03, i % 3 ? 0xff9a3c : 0xffe2b0, 1, -6, .2, .11, fx.rand() * .35); } }
  /** m9: the tongue of fire shuts where the tower let go of it: from both banks towards the middle, then one jet. */
  closeGap(x, z0, z1) { const fx = this.fx, n = 5 + fx.tier * 3, zm = (z0 + z1) / 2; for (let i = 0; i < n; i++) { const k = i / (n - 1), z = z0 + (z1 - z0) * k, d = (1 - Math.abs(z - zm) / (zm - z0)) * .30; fx.later(d, () => this.plume(x + this.r(1.6), z, 2.2)); }
    fx.shake = Math.max(fx.shake, .45); fx.light(x, 2.5, zm, 17, 0xff8a30, 5, 1.3, .1); fx.later(.3, () => this.blast(x, zm, 6, 0xffb060, 1)); }
  /** A wall of fire rolling over a stretch of the field, in the direction it pushes. */
  surge(x0, y0, x1, y1, dx, dy, dur) { const fx = this.fx, h = Math.abs(dx) >= Math.abs(dy), T = Math.max(1.2, dur), s = h ? Math.sign(dx) || 1 : Math.sign(dy) || 1; fx.shake = Math.max(fx.shake, .5); fx.timer(T, k => { const f = s > 0 ? k : 1 - k, n = 5 + fx.tier * 4; for (let i = 0; i < n; i++) { const q = fx.rand(), x = h ? x0 + (x1 - x0) * f : x0 + (x1 - x0) * q, z = h ? y0 + (y1 - y0) * q : y0 + (y1 - y0) * f, vx = h ? s * 4 : 0, vz = h ? 0 : s * 4; if (i % 3) fx.part(PK.spark, x, .1, z, vx + this.r(1.5), 2 + fx.rand() * 5, vz + this.r(1.5), 1.1, .14, .03, 0xffc060, 1, -4, .3, .12); else fx.part(PK.glow, x, .3, z, vx * .6, 1.4, vz * .6, 1.0, 1.1, 2.2, 0xff6a18, .42, 0, .4); } if (this.often('surge', .2)) fx.light(h ? x0 + (x1 - x0) * f : (x0 + x1) / 2, 1.5, h ? (y0 + y1) / 2 : y0 + (y1 - y0) * f, 9, 0xff8a2a, 2.2, .4); }); }
  floodTurn(flood, banks, cam) { let n = 0; if (!flood) return; for (const b of banks) { if (Math.abs(b[0] - cam.x) > 22 || Math.abs(b[1] - cam.z) > 14 || this.fx.rand() < .55 || n > 12 + this.fx.tier * 6) continue; n++; this.fx.later(this.fx.rand() * 1.8, () => this.plume(b[0], b[1], 1.6)); } }
  tideTurn(flood, seams, cam) { const fx = this.fx; let n = 0; for (const s of seams) { if (Math.abs(s[0] - cam.x) > 24 || Math.abs(s[1] - cam.z) > 14 || n > 26 + fx.tier * 14) continue; n++; const y = this.y(s[0], s[1]), d = fx.rand() * 2.2; if (flood) { fx.part(PK.steam, s[0], y + .1, s[1], this.r(.3) + .3, 2.2 + fx.rand() * 1.6, this.r(.3), 2.4, .22, 1.7, 0xc4e6ee, .38, 0, 1.1, .05, d); for (let i = 0; i < 3; i++) fx.part(PK.drop, s[0] + this.r(.2), y + .1, s[1] + this.r(.2), this.r(1), 3 + fx.rand() * 2.4, this.r(1), .8, .07, .03, 0xc9fff4, .8, -10, 0, .05, d); } else fx.part(PK.steam, s[0], y + .1, s[1], this.r(.4), .5, this.r(.4), 2.6, .3, 1.5, 0xb8cbe0, .22, 0, .6, .05, d); } }
}
export const abilityFlavour = id => ({ jet: 'jet', volley: 'volley', toll: 'toll', mend: 'mend', pin: 'pin', flash: 'fire', kindle: 'fire', strip: 'fire', scorch: 'fire', burnDown: 'fire' }[id]);
