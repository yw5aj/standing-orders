// Draws one view() on the stage: stars, homes, squads, throws, rings, what the finger asks. No simulation here, only memory for smooth pictures.
import { BK, DK, SK, ss, mix } from './stage.js';
import { FACTIONS, NEUTRAL, UI, lin } from './palette.js';
import { BF } from './badges.js';
import { Rim } from './rim.js';
import { Blasts } from './blasts.js';
import { rimScene } from './films.js';

const C = 256, TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const H1 = (n, k = 1) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** s: length of one ship in the picture; gap: distance between ships; both in cells. */
export const LOOK = {
  flagship: { f: 'man', s: 1.25, gap: 0 }, picket: { f: 'man', s: .95, gap: .85 }, frigate: { f: 'man', s: 1.05, gap: 1.2 }, lancer: { f: 'man', s: 1.0, gap: 1.15 }, tug: { f: 'man', s: .95, gap: 1.35 },
  mote: { f: 'slow', s: .24, gap: .62 }, bulk: { f: 'slow', s: .62, gap: 1.25 }, spine: { f: 'slow', s: .36, gap: .9 }, root: { f: 'slow', s: .56, gap: 0 },
  shard: { f: 'fall', s: .72, gap: .75 }, stone: { f: 'fall', s: 1.05, gap: 1.1 }, needle: { f: 'fall', s: .95, gap: .85 }, anchor: { f: 'fall', s: 1.25, gap: 0 },
};
const RANGE = { flagship: 5, picket: 3, frigate: 4, lancer: 7, tug: 3, mote: 3, bulk: 3.5, spine: 7, root: 4, shard: 3, stone: 3.5, needle: 7, anchor: 4 }, WARM = [1, .75, .45], GREY = [.35, .33, .32];
/** How much quicker the light of the lamp arrives, from the day (tenths). One smooth curve through the physicist's table; nothing happens in it on any particular day. */
export function blueOf(day10) { const L = Math.max(.8, 3247 - (day10 || 0) / 10); return 1 + 2.6 * Math.pow(L, -.39) * Math.pow(Math.max(0, 1 - L / 3400), 1.1); }
/** In a skirmish the sky follows the clock on the wall and nothing else: not the sum, not the day, never the door (docs/world/leaks.md 3). One slow curve, no end. */
export const matchBlue = tick => { const m = Math.max(0, tick) / 1200; return 1.04 + .62 * m / (m + 14); };
const slot = (u, i, n, gap) => { // place in the squad, forward = +x
  if (n <= 1 || !gap) return [0, 0]; if (LOOK[u].f === 'man') { if (u === 'lancer' || u === 'tug') return [-(i % 2) * gap * .35, (i - (n - 1) / 2) * gap * .92]; const r = Math.ceil(i / 2), s = i % 2 ? 1 : -1; return [gap * (n > 4 ? .8 : .5) - r * gap * .72, s * r * gap * .62]; } const a = i * 2.39996, q = gap * .92 * Math.sqrt(i + (n > 2 ? .15 : .3)); return [Math.cos(a) * q, Math.sin(a) * q]; };
const sel = p => (p && p.select !== undefined && p.select !== null ? (Array.isArray(p.select) ? p.select : [p.select]) : []);

/** Radius on the picture by kind, cells: mass 4 is 1.35 times mass 2 across. The rules keep their own radius. */
const HEAVY = new Set(['frigate', 'bulk', 'stone', 'flagship', 'root', 'anchor']);
const SIZE = { iron: .64, white: .864 };

export class Battle {
  /** cam: {camera, sees(x,z,margin), toScreen(X,Y,Z)} */
  constructor(st, badges, cam) { this.st = st; this.badges = badges; this.cam = cam; this.labels = []; this.badgePos = new Map(); this.blasts = new Blasts(st); for (const k of ['man_chunk', 'man_nose', 'man_stern', 'man_wall', 'fall_stone', 'fall_skin']) st.ships.get(k); /* built now, not in the middle of the first death */ this.kick = [0, 0]; this.reset(); }
  reset() { this.recs = new Map(); this.trails = new Map(); this.stars = new Map(); this.beams = []; if (this.blasts) this.blasts.clear(); this.strands = new Map(); this.warm = false; this.sweeps = []; this.pSq = new Map(); this.pSt = new Map(); this.pFl = new Map(); this.pRi = new Map(); this.badgePos.clear(); this.st.parts.length = 0; this.tick = -1; this.ref = null; this.time = 0; this.key = ''; this.rimT = 0; this.rimF = 0; if (this.rim) this.rim.set(0, 0); }
  dispose() { if (this.rim) this.rim.dispose(); this.rim = null; }
  hex(o) { const c = this.colours && this.colours[o]; if (c) return typeof c === 'string' ? parseInt(c.slice(1), 16) : c; if (o === 3) return 0xe6ffb0; const f = this.fac[o]; return f ? (o !== this.me && this.fac[this.me] === f ? FACTIONS[f].alt : FACTIONS[f].team) : NEUTRAL.team; }
  col(o) { return o < 0 || o === undefined ? GREY : lin(this.hex(o)); }
  at(map, o) { const p = map.get(o.id), a = this.alpha; return !p || Math.abs(p.x - o.x) + Math.abs(p.y - o.y) > 6 * C ? [o.x / C, o.y / C] : [mix(p.x, o.x, a) / C, mix(p.y, o.y, a) / C]; }
  /** Mission 1: one line before the light arrives (or, at the latest, with flag rimFalls) the eye draws back until it holds all three rims. 0..1 */
  wide(v) { const m = v.mission, now = Math.max(0, (v.tick - 1) / 20); if (!m || m.id !== 'm1') return 0; if (!this.rimT && (v.events || []).some(e => e.type === 'missionEvent' && /m1\.still$/.test(e.key || e.text || e.say || ''))) this.rimT = now || .01; if (m.flags && m.flags.rimFalls && !this.rimF) { this.rimF = now; if (!this.rimT) this.rimT = now; } if (!this.rimT) return 0; const t = now - this.rimT; this.rim ||= new Rim(this.st); return ss(0, 2.6, t); }
  /** Everything but the final end(). */
  draw(a, dt) {
    const v = this.v = a.view, st = this.st; this.alpha = a.alpha ?? 1; const now = Math.max(0, (v.tick - 1 + this.alpha) / 20); if (now < this.time - 1) this.reset(); const sdt = this.sdt = clamp(now - this.time, 0, .25); this.time = now; this.ui = (this.ui || 0) + dt; this.labels = []; this.colours = a.colors || null; this.zoom = this.cam.camera.zoom;
    this.me = v.me ? v.me.id ?? 0 : 0; this.fac = { 3: 'slow' }; (v.players || []).forEach((p, i) => { this.fac[i] = p.faction; }); if (v.me && v.me.faction) this.fac[this.me] = v.me.faction;
    if (a.prevView !== this.ref) { this.ref = a.prevView; const p = a.prevView || {}, M = (m, l) => { m.clear(); for (const o of l || []) m.set(o.id, o); }; M(this.pSq, p.squads); M(this.pSt, p.stars); M(this.pFl, p.flying); M(this.pRi, p.rings); }
    /* light is linear here: .03 is about 15 % on the screen */ const pv = a.preview || {}, mu = pv.wheel ? .03 : 1; this.mute = this.mute === undefined ? mu : this.mute + (mu - this.mute) * Math.min(1, dt * 14); st.marks.mute = this.mute; st.sh.uLift.value = 1; this.sel = sel(pv); this.starSel = pv.star; this.blasts.calm = !!a.calm; this.light(v); if (v.tick !== this.tick) { const fresh = this.tick >= 0; this.tick = v.tick; if (fresh) { this.gone = new Set((v.events || []).filter(e => e.type === 'squadLost').map(e => e.squad)); for (const e of v.events || []) this.event(e); } }
    if (v.field) st.marks.d(DK.ring, 0, 0, v.field.r / C, [.30, .32, .38], .30);
    this.drawStars(v); this.homes(v); this.squads(v); this.links(v); this.flying(v); this.shots(); this.zones(v); this.rings(v); this.waves(v); this.asked(v, a.preview); if (this.rimT) { const t = now - this.rimT, f = this.rimF ? Math.max(this.rimF - this.rimT + .15, 1.6) : 1e9; rimScene(st, this.rim, t, 0, f); this.labels.push({ key: 'scene', name: 'rim', value: ss(0, 1, t) }); }
    this.kick = this.blasts.run_(now); this.badges.begin(); if (a.badges !== false && !a.quiet && !this.rimT) this.emblems(v, a.preview);
  }
  light(v) {
    const st = this.st, f = v.mission ? blueOf(v.day) : matchBlue(v.tick), b = 1 - Math.exp(-(f - 1) * .94); st.lamp(0, 2.4, 0, 6 + 2 * b, { R: 17, f }); st.sh.uBlue.value = b; if (this.cam.sees(0, 0, 24)) st.lampBody(0, 0, 0, 1.25, 1, 1);
    const fill = v.mission && v.mission.id === 'm9' ? 1 : .007 + .993 * ss(.16, .72, b), key = Math.round(fill * 50); if (key !== this.key) { this.key = key; st.field.set({ fill, dust: 1.5, snow: 1, R: 110, small: mix(1, .7, fill), gain: mix(.8, 1.1, fill), cap: 9, snowR: 66 }); }
  }

  // ---------------------------------------------------------------- dead stars
  /** Is somebody pulling this star now, as far as this eye can tell? A rival's crew out of sight gets the benefit of the doubt. */
  held(v, s) { if (s.by < 0) return false; if (v.squads.some(q => q.owner === s.by && q.state === 'winch' && (q.star ? q.star === s.id : Math.hypot(q.x - s.x, q.y - s.y) < 5 * C))) return true; return s.by !== this.me && (s.visible === false || s.stale); }
  drawStars(v) {
    const st = this.st, list = [], core = new Map((v.cores || []).map(c => [c.owner, c]));
    for (const s of v.stars || []) { if (s.state === 'gone') continue; const [x, z] = this.at(this.pSt, s); let r = this.stars.get(s.id); if (!r) this.stars.set(s.id, r = { seed: H1(s.id, 3), spin: H1(s.id) * 6, hold: s.by >= 0 ? 1 : 0 }); r.spin += this.sdt * .05; if (this.cam.sees(x, z, 4)) list.push([s, r, x, z]); }
    list.sort((a, b) => b[0].r - a[0].r || a[0].id - b[0].id); let nl = 0; const maxL = st.tier > 1 ? 8 : 4;
    for (const [s, r, x, z] of list) {
      if (s.state === 'falling') { // still on its way in: a dim body and the way it came. Bright is only the place where it will lie (the interface's clock circle)
        const R = SIZE[s.kind] ?? s.r / C, dx = (s.tx ?? 0) / C - x, dz = (s.ty ?? 0) / C - z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, y = Math.min(2.5, d * .12); if (s.kind === 'neutron') st.body('neutron', x, y, z, R * .22, { seed: r.seed, spin: r.spin, heat: .16, bend: 0 }); else st.body(s.kind === 'iron' ? 'black' : s.kind, x, y, z, R * .8, { seed: r.seed, spin: r.spin + this.time * .5, vis: .20, shadow: 0 });
        for (const [w, l, a] of [[.34, 5, .16], [.07, 11, .42]]) st.marks.b(BK.trail, [x - ux * R * .7, y, z - uz * R * .7], [x - ux * l, y + l * .12, z - uz * l], w, [.42, .46, .54], a * this.mute, { p: 1, q: 0, min: 1 }); continue; }
      const own = s.by >= 0 && s.state !== 'free' && (s.state !== 'winched' || this.held(v, s)), col = this.col(own ? s.by : -1), R = (SIZE[s.kind] ?? s.r / C), held = s.state === 'winched' && this.held(v, s), hot = s.id === this.starSel || s.state === 'fling', inn = s.state === 'core', big = s.state === 'core' ? .72 : 1, dim = s.stale ? .45 : 1; r.hold += ((own ? 1 : 0) - r.hold) * Math.min(1, this.sdt * 3); const k = r.hold;
      const c = own ? [0, 1, 2].map(i => mix(st.lampC[i], col[i], .75 * k)) : null, plain = nl++ >= maxL, e = R * big * 1.62, o = { seed: r.seed, spin: r.spin, vis: dim * mix(.25, 1, st.bodies.light(x, z, st.L)), hold: [...col, own && this.fac[s.by] === 'slow' ? .35 * k : 0] };
      if (s.kind === 'neutron') { st.body('neutron', x, 0, z, R * .30 * big, { ...o, heat: s.stale ? .25 : own ? .75 : .45, bend: 0 }); st.bend(x, 0, z, R * 1.35 * big, { win: .42, thin: hot ? 0 : .5, k: (inn ? 0 : hot ? 1.1 : .24) * dim * this.mute, c: c || [.55, .7, 1.1], plain }); } else { st.body(s.kind === 'iron' ? 'black' : s.kind, x, 0, z, R * big, o); st.bend(x, 0, z, e, { win: .42, thin: hot ? 0 : .5, k: (inn ? 0 : hot ? 1.25 : .17) * dim * this.mute, c, plain }); }
      // colour, a bright head and a tail = somebody is pulling now; grey = so much of the work is done, and nobody is
      if (!held && s.prog > 0 && (s.state === 'winched' || s.state === 'free')) st.marks.d(DK.arc, x, z, e * 1.38, [.46, .50, .58], .75 * dim, s.progMax ? s.prog / s.progMax : 0, 0);
      if (held) { // the rope: this one falls in, something else has to go out
        const h = core.get(s.by), a = h ? Math.atan2(h.y / C - z, h.x / C - x) : 0, ca = Math.cos(a), sa = Math.sin(a); st.marks.d(DK.arc, x, z, e * 1.38, col, 1, s.progMax ? s.prog / s.progMax : 0, 1);
        for (const q of v.squads) if (q.state === 'winch' && q.owner === s.by && Math.hypot(q.x / C - x, q.y / C - z) < 5) { const g = this.recs.get(q.id); for (const p of g ? g.ships.slice(0, 3) : []) { const d = Math.hypot(p.x - x, p.z - z) || 1; st.rope([p.x, .25, p.z], [x + (p.x - x) / d * R * .9, .1, z + (p.z - z) / d * R * .9], col, .8, .075); } }
        st.marks.b(BK.trail, [x + ca * e, 0, z + sa * e], [x + ca * (e + 2.6), 0, z + sa * (e + 2.6)], .10, col, .8, { p: 1, q: 0, min: 1.2 }); st.marks.b(BK.trail, [x - ca * e, 0, z - sa * e], [x - ca * (e + 7), 0, z - sa * (e + 7)], .05, [.5, .52, .6], .6, { p: 1, q: 0, min: 1 }); }
      if (inn && s.pledged) { // bound for good: welded into a three-sided frame and barred to the home. The only triangle in the field
        r.oath = Math.min(1, (r.oath ?? (this.warm ? 0 : 1)) + this.sdt * 1.6); const u = ss(0, 1, r.oath), h = core.get(s.by), w = mix(2.4, 1, u) * R * big * 2.3, a0 = this.time * .10 + (1 - u) * 1.4, V = [0, 1, 2].map(i => [x + Math.cos(a0 + i * TAU / 3) * w, .1, z + Math.sin(a0 + i * TAU / 3) * w]), al = (.25 + .85 * u) * dim; V.forEach((p, i) => { const n = V[(i + 1) % 3]; st.marks.b(BK.line, p, n, .10, col, al, { min: 1.8 }); st.marks.g(SK.glow, ...p, .7, col, 1.1 * al); });
        if (h) { const hx = h.x / C, hz = h.y / C, d = Math.hypot(hx - x, hz - z) || 1, nx = (hx - x) / d, nz = (hz - z) / d; for (const q of [-.13, .13]) st.marks.b(BK.line, [x + nx * R * big - nz * q, .05, z + nz * R * big + nx * q], [hx - nx * .9 - nz * q, .05, hz - nz * .9 + nx * q], .06, col, .8 * al, { min: 1.2 }); } } else r.oath = undefined;
      if (s.state === 'fling') { const p = s.progMax ? s.prog / s.progMax : .5, h = core.get(s.by); st.marks.d(DK.arc, x, z, e * 1.38, 0xffeccb, .9, p); if (h) st.rope([h.x / C, 0, h.y / C], [x, 0, z], 0xffeccb, .5 + p * .6, .12, 1 + p * 3); }
    }
  }

  // ---------------------------------------------------------------- homes
  homes(v) {
    const st = this.st, t = this.time; for (const c of v.cores || []) { if (c.out) continue; const x = c.x / C, z = c.y / C; if (!this.cam.sees(x, z, 8)) continue; const R = Math.max(1.2, (c.r || 1.6 * C) / C), col = this.col(c.owner), f = this.fac[c.owner], g = clamp(c.gripMax ? c.grip / c.gripMax : 1, 0, 1);
      if (f === 'man') { st.body('white', x, -.35, z, R * .62, { seed: .31, spin: t * .03 }); st.ship('man_core', x, .05, z, R * .78, t * .04, { team: col, glow: 1, vis: 1 }); }
      else if (f === 'fall') { st.body('neutron', x, 0, z, R * .22, { heat: 1, spin: t, bend: 0 }); for (let i = 0; i < 5; i++) { const a = t * .5 + i * TAU / 5, q = R * (1.05 + .12 * Math.sin(t + i)); st.ship('fall_needle', x + Math.cos(a) * q, .1, z + Math.sin(a) * q, .4, a + Math.PI / 2, { team: col, seed: i, vis: 1 }); } }
      else { st.body('white', x, 0, z, R * .72, { seed: .62, spin: t * .03, hold: [...col, .55 + .45 * Math.sin(t * 1.1) ** 2] }); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + t * .03, q = R * (1.25 + .25 * H1(i)), P = [x + Math.cos(a) * q, .3 * H1(i, 2), z + Math.sin(a) * q]; st.mote(...P, .16, col, .4, t * .1, H1(i, 5)); st.thread([x, 0, z], P, col, .6, (t * .35 + i * .13) % 1.6, .08); } }
      st.bend(x, 0, z, R * 1.62, { win: .42, k: c.leaveAt ? 0 : .55 * this.mute, c: col.map((q, i) => mix(st.lampC[i], q, .6)) }); st.marks.d(DK.arc, x, z, R * 2.3, col, .35 + .65 * g, g); this.labels.push({ key: 'grip', core: c.id, owner: c.owner, value: g, ...this.cam.toScreen(x, 0, z + R * 2.4) });
      for (const h of c.hooks || []) { const s = v.squads.find(q => q.id === h.squad), hc = this.col(h.owner); if (!s) continue; const [hx, hz] = this.spot(s), a = Math.atan2(hz - z, hx - x), p = [x + Math.cos(a) * R * .9, .1, z + Math.sin(a) * R * .9], q = [hx, .3, hz]; if (h.on) { st.rope(q, p, hc, 1.2, .16, 2.2); st.marks.g(SK.glow, ...p, .8, hc, .9); } else { const k = h.progMax ? h.prog / h.progMax : .5; st.marks.b(BK.dash, q, [mix(q[0], p[0], k), .2, mix(q[2], p[2], k)], .06, hc, .9, { min: 1 }); } }
      if (c.leaveAt) { const k = clamp(1 - (c.leaveAt - v.tick) / 400, 0, 1); st.marks.d(DK.arc, x, z, R * 2.7, 0xffeccb, .9, k); }
    }
  }

  // ---------------------------------------------------------------- squads
  squads(v) {
    for (const q of this.blasts.due(this.time)) for (const g of this.recs.values()) for (const p of g.ships) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < q.r) { const k = q.v * (1 - d / q.r) * (g.unit === 'flagship' || g.unit === 'bulk' ? .35 : 1), a = d > .05 ? Math.atan2(dz, dx) : p.seed * TAU; p.ix = (p.ix || 0) + Math.cos(a) * k; p.iz = (p.iz || 0) + Math.sin(a) * k; p.iw = (p.iw || 0) + (p.seed - .5) * k * 1.6; } }
    const st = this.st, sdt = this.sdt, time = this.time, seen = new Set(), solid = (v.stars || []).filter(s => s.state !== 'gone').map(s => [s.x / C, s.y / C, s.r / C + .35]);
    for (const s of v.squads) {
      const L = LOOK[s.unit]; if (!L || s.state === 'fly') continue; seen.add(s.id); const [X, Z] = this.at(this.pSq, s), n = Math.max(0, s.n), face = (s.face || 0) * TAU / 32; let g = this.recs.get(s.id);
      if (!g) this.recs.set(s.id, g = { x: X, z: Z, yaw: face, ships: [], spd: 0, ghost: 1, fire: -9, aim: 0, ox: 0, oy: 0 }); const dx = X - g.x, dz = Z - g.z, d = Math.hypot(dx, dz); if (sdt > 0) g.spd += (Math.min(1, d / sdt / 2.2) - g.spd) * Math.min(1, sdt * 5); g.yaw += turn(g.yaw, s.state === 'move' && d > .002 ? Math.atan2(dz, dx) : face) * Math.min(1, sdt * 4); g.x = X; g.z = Z; g.unit = s.unit; g.owner = s.owner; g.fx = s.fx || 0;
      if (g.debt && (n < g.n || time - g.owed > 1)) g.debt = Math.max(0, time - g.owed > 1 ? 0 : g.debt - (g.n - n)); g.n = n; const left = Math.max(0, n - (g.debt || 0)); /* the event and the count may come a few ticks apart: a ship dies once */
      while (g.ships.length > left) { const p = g.ships.pop(); if (s.visible !== false && this.cam.sees(p.x, p.z, 6)) this.dies(p, s.unit, s.owner, g); } const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), put = i => { const [a, b] = slot(s.unit, i, n, L.gap); return [X + a * cy - b * sy, Z + a * sy + b * cy]; }; while (g.ships.length < left) { const [a, b] = put(g.ships.length); g.ships.push({ x: a, z: b, y: .2, yaw: g.yaw, seed: H1(s.id * 7 + g.ships.length), hit: -9 }); }
      if (!this.cam.sees(X, Z, 3)) { g.ships.forEach((p, i) => { [p.x, p.z] = put(i); }); continue; }
      const col = this.col(s.owner), fx = s.fx || 0, ghost = s.visible === false, k = ghost ? .30 : 1, mine = s.owner === this.me, q = Math.min(1, sdt * 5), aimed = time - g.fire < 1.6;
      g.ships.forEach((p, i) => { let [tx, tz] = put(i); tx += Math.sin(time * .9 + p.seed * 40) * .06; tz += Math.cos(time * .8 + p.seed * 50) * .06; for (const [sx, sz, sr] of solid) { const ex = tx - sx, ez = tz - sz, e = Math.hypot(ex, ez) || .01, m = sr + L.s * .5; if (e < m) { tx = sx + ex * m / e; tz = sz + ez * m / e; } } p.x += (tx - p.x) * q + dx * (1 - q); p.z += (tz - p.z) * q + dz * (1 - q); if (p.ix || p.iz) { p.x += p.ix * sdt; p.z += p.iz * sdt; p.yaw += p.iw * sdt; const e = Math.exp(-3.4 * sdt); p.ix *= e; p.iz *= e; p.iw *= e; if (Math.abs(p.ix) + Math.abs(p.iz) < .02) p.ix = p.iz = p.iw = 0; } p.yaw += turn(p.yaw, aimed ? g.aim : g.yaw) * Math.min(1, sdt * 4); });
      const lit = fx & 512 ? 0 : 1; // lights out: a hull and what the lamp makes of it, nothing of its own
      // a pool of its own light under a squad: at phone size this, not the hull, says whose it is
      const by = v.squads.filter(q => q.owner === s.owner && q.visible !== false && Math.hypot(q.x - s.x, q.y - s.y) < 3.2 * C), crowd = L.f === 'slow' ? by.length : 1, first = !by.some(q => q.id < s.id), rad = g.rad = L.gap ? L.gap * .74 * Math.sqrt(n) + .8 : 1.5; st.marks.d(DK.disc, X, Z, rad * 1.5, col, lit * (mine ? .030 : .034) * k / Math.max(1, crowd)); if (!mine && first) st.marks.d(DK.foe, X, Z, rad * 1.02, col, .42 * k * (lit ? 1 : .5));
      if (L.f === 'man') { const far = this.zoom < .55 ? '~' : ''; for (const p of g.ships) { st.ship('man_' + s.unit + far, p.x, .1, p.z, L.s * clamp(1.02 - .22 * this.zoom, .72, .90), p.yaw, { team: lit ? col : col.map(q => q * .35), glow: 1.3 * k * lit, thrust: g.spd * lit, hit: Math.max(0, 1 - (time - p.hit) * 5), seed: p.seed, roll: Math.sin(time * .7 + p.seed * 9) * .05, vis: ghost ? .2 : undefined }); if (ghost || !lit) continue; st.marks.g(SK.glow, p.x, .3, p.z, L.s * .8, col, .13); if (g.spd > .06) st.flame(p.x - Math.cos(p.yaw) * L.s * .55, .1, p.z - Math.sin(p.yaw) * L.s * .55, p.yaw, L.s * .55, g.spd * .8); } }
      else if (L.f === 'slow') this.thought(s, g, L, col, k, v); else for (const p of g.ships) { st.ship('fall_' + s.unit, p.x, .15 + .1 * Math.sin(time * 1.3 + p.seed * 30), p.z, L.s * .8, p.yaw, { team: col, glow: 1.6 * k, hit: Math.max(0, 1 - (time - p.hit) * 5), seed: p.seed, pitch: .12, vis: ghost ? .2 : undefined }); if (!ghost) st.marks.g(SK.glow, p.x - Math.cos(p.yaw) * L.s * .3, .2, p.z - Math.sin(p.yaw) * L.s * .3, L.s, col, .42); }
      if (fx & 256) g.ships.forEach((p, i) => { const n = Math.floor(time * 10), h = H1(n + i * 13, s.id); if (h > .55) st.marks.g(SK.spark, p.x + (H1(n, i) - .5) * L.s, .45, p.z + (H1(n, i + 5) - .5) * L.s * .5, .20, [1.3, 1.25, 1.1], 1.3 * h * this.mute); }); /* being refitted: somebody is welding */
      if (fx & 1) st.marks.d(DK.hold, X, Z, rad * 1.15, 0xdfeaff, .9 + .4 * Math.sin(time * 9)); if (fx & 2) st.marks.d(DK.hold, X, Z, rad * .9, col, .9); if (fx & 4) st.marks.d(DK.unsure, X, Z, rad, [.45, .5, .7], .9); if (fx & 8) st.marks.d(DK.shock, X, Z, rad * 1.3, 0xffe2a0, .5, (time * .8) % 1);
      if (s.cutIn > 0) this.labels.push({ key: 'cutIn', squad: s.id, value: Math.ceil(s.cutIn / 20), ...this.cam.toScreen(X, 0, Z + rad) });
    }
    for (const id of this.recs.keys()) if (!seen.has(id)) this.recs.delete(id);
  }
  /** The Slow have no ships: splinters of crystal, threads, and a light that goes from one to the next. */
  thought(s, g, L, col, k, v) {
    const near1 = v.squads.reduce((n, q) => n + (q.owner === s.owner && Math.hypot(q.x - s.x, q.y - s.y) < 3.2 * C ? 1 : 0), 0), calm = 1 / Math.max(1, near1), life = mix(.35, 1, clamp(s.hpMax ? s.hp / s.hpMax : 1, 0, 1)); // many in one place: less glow, so that bodies can be counted; the hurt think dimly
    const st = this.st, time = this.time, P = g.ships, stray = s.owner === 3, w = v.me && v.me.will, inside = w && s.owner === this.me && Math.hypot(s.x - w.x, s.y - w.y) < w.r + 200, ph = stray ? H1(Math.floor(time * 6), s.id) * 1.3 : inside ? clamp((time * 20 + 1 - w.t0) / Math.max(1, w.t1 - w.t0), 0, 1) * 1.15 : (time * (s.fx & 16 ? .85 : .35) + H1(s.id)) % 1.7, R = L.gap ? L.gap * Math.sqrt(P.length) + .4 : 1, fire = Math.max(0, 1 - (time - g.fire) * 2.4), cy = Math.cos(g.yaw), sy = Math.sin(g.yaw);
    P.forEach((p, i) => { const u = ((p.x - g.x) * cy + (p.z - g.z) * sy) / R * .5 + .5, near = Math.exp(-((u - ph) ** 2) * 30), q = (stray ? .15 + .85 * H1(Math.floor(time * 7) + i, 2) : .45 + near * .9) * k * life + fire, y = p.y = .25 + (H1(i, s.id) - .5) * .4, a = Math.cos(p.yaw), b = Math.sin(p.yaw); st.mote(p.x, y, p.z, L.s * (.85 + .35 * p.seed), col, q, time * .15 + p.seed * 6, p.seed, calm);
      if (s.unit === 'spine') st.marks.b(BK.line, [p.x - a * .55, y, p.z - b * .55], [p.x + a * .95, y, p.z + b * .95], .05, col, .7 * k + fire * 2, { min: 1 }); if (s.unit === 'bulk') st.marks.d(DK.ring, p.x, p.z, L.s * 1.6, col, .6 * k, 0, -9, y);
      if (s.unit === 'root') for (let j = 0; j < 6; j++) { const c = j * TAU / 6 + time * .08, r = 1.25 + .3 * Math.sin(time * .6 + j * 2); st.thread([p.x, y, p.z], [p.x + Math.cos(c) * r, y - .2, p.z + Math.sin(c) * r], col, .8 * k, (time * .5 + j * .17) % 1.5, .06, s.id + ':r' + j); } });
    const sl = P.map((_, i) => slot(s.unit, i, P.length, L.gap)); /* partners by formation, not by who is nearest this instant */ for (let i = 1; i < P.length; i++) { let b = 0, bd = 1e9; for (let j = 0; j < i; j++) { const d = (sl[j][0] - sl[i][0]) ** 2 + (sl[j][1] - sl[i][1]) ** 2; if (d < bd - 1e-6) { bd = d; b = j; } } st.thread([P[b].x, P[b].y, P[b].z], [P[i].x, P[i].y, P[i].z], col, (.75 * life + fire) * k, ph * 1.2 - H1(i, 9) * .3, .07, s.id + ':' + i); }
  }
  /** Light with no squad to find: the order to stop, a cease-fire. */
  waves(v) {
    // a home flung out: the light of it runs over the whole field. It is told when that light reaches the eye, so the front passes the eye (and whatever the player looks at) within a second.
    const L = this.sweeps.filter(q => this.time - q.t < 7); this.sweeps = L; for (const q of L) { const t = Math.max(0, this.time - q.t), k = 1 - ss(3.5, 7, t), R = q.r + 9.6 * t; this.st.marks.d(DK.wave, q.x, q.z, R, q.c, 1.5 * k); if (t > .35) this.st.marks.d(DK.wave, q.x, q.z, Math.max(.2, R - 2.2), q.c, .55 * k); }
 for (const r of v.rings || []) { const o = this.pRi.get(r.id), R = Math.max(.2, (o && r.r > o.r ? mix(o.r, r.r, this.alpha) : r.r) / C); this.st.marks.d(DK.wave, r.x / C, r.y / C, R, UI.light, 1.1); } }
  /** Where a squad is drawn at this very frame. view() moves 20 times a second, the picture 60: nothing that follows a squad may use s.x, s.y directly. */
  spot(s) { const g = this.recs.get(s.id); return g ? [g.x, g.z] : this.at(this.pSq, s); }
  /** Threads between squads. A thread that finds a nearer partner fades over, it does not jump. */
  links(v) {
    const st = this.st, time = this.time, K = this.strands, by = new Map(v.squads.map(s => [s.id, s])), step = this.sdt * 5; for (const q of K.values()) q.on = false;
    for (const l of v.links || []) { const k = l.a + ':' + l.b; let q = K.get(k); if (!q) K.set(k, q = { k: this.warm ? 0 : 1, a: l.a, b: l.b }); q.on = true; q.weak = l.weak; }
    this.warm = true; for (const [key, q] of K) { const A = by.get(q.a), B = by.get(q.b); q.k = clamp(q.k + (q.on ? step : -step), 0, 1); if (!A || !B || (!q.on && q.k <= 0)) { K.delete(key); continue; } const [ax, az] = this.spot(A), [bx, bz] = this.spot(B), a = [ax, .2, az], b = [bx, .2, bz], c = this.col(A.owner); if (!this.cam.sees((ax + bx) / 2, (az + bz) / 2, 14)) continue;
      if (q.weak) { if (H1(Math.floor(time * 12), q.a) > .35) st.marks.b(BK.dash, a, b, .05, c, .8 * q.k, { min: 1, p: time * .4 }); } else { const L = Math.hypot(ax - bx, az - bz) || 1; st.thread(a, b, c, .9 * q.k, ((time * 4.8 / Math.max(3, Math.round(L / 3) * 3)) + H1(q.a, q.b)) % 1.8, .08, 'l' + key); } }
  }
  /** One ship is destroyed. Heavy ones, and the last of a squad, take the long way. */
  dies(p, unit, owner, g, last = false) {
    const L = LOOK[unit], f = L.f, col = this.col(owner), t = this.time, y = p.y ?? .2, B = this.blasts, dir = p.yaw ?? (g ? g.yaw : 0);
    if (f === 'slow') { const N = (g ? g.ships : []).map(q => [Math.hypot(q.x - p.x, q.z - p.z), q]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(q => q[1]), R = L.s * 1.1; N.forEach((q, i) => { B.whip(t + i * .06, q, p, col); B.run(t + .05 + i * .06, p, q, col); }); if (HEAVY.has(unit)) { B.dim(t, [p], R, col, 1.2); for (let i = 0; i < 3; i++) B.fade(t + .21, p.x + Math.cos(i * 2.1) * R, y, p.z + Math.sin(i * 2.1) * R, R * .4, col, .02 + i * .08); } else B.fade(t, p.x, y, p.z, R, col, .06 + N.length * .06); return; }
    if (last || HEAVY.has(unit)) B.heavy(t, f, p.x, y, p.z, L.s, col, last ? .19 : .21, last, dir); else B.ship(t, f, p.x, y, p.z, L.s, col, dir);
  }

  // ---------------------------------------------------------------- what is thrown
  /** An empty hull (`shell`) looks like any other to everybody; only its owner's own list says so, and only there it gets a mark. */
  flying(v) {
    const sham = new Set(v.squads.filter(s => s.shell && s.owner === this.me).map(s => s.id));
    const st = this.st, live = new Set(); for (const f of v.flying || []) {
      live.add(f.id); const [x, z] = this.at(this.pFl, f), col = this.col(f.owner), yaw = Math.atan2(f.vy, f.vx), L = LOOK[f.unit] || { s: 1, gap: 0 }; let t = this.trails.get(f.id); if (!t) this.trails.set(f.id, t = []); const l = t[t.length - 1]; if (!l || Math.hypot(l[0] - x, l[2] - z) > .3) t.push([x, .5, z]); if (t.length > 34) t.shift(); const pts = [...t, [x, .5, z]];
      if (f.owner === this.me && f.path && f.path.length > 1) { const T = f.path[f.path.length - 1].t, P = f.path.filter(p => p.t === undefined || !f.ticksLeft || p.t > T - f.ticksLeft).map(p => [p.x / C, .1, p.y / C]); st.curve(BK.dash, [[x, .1, z], ...P], .05, col, .5, { min: .9 }); }
      if (f.tx !== undefined && f.unit !== 'star') { st.marks.d(DK.dash, f.tx / C, f.ty / C, 2.5, col, .9); if (f.ticksLeft !== undefined) this.labels.push({ key: 'landIn', squad: f.id, value: f.ticksLeft / 20, ...this.cam.toScreen(f.tx / C, 0, f.ty / C) }); }
      if (!this.cam.sees(x, z, 6)) continue; if (f.unit === 'star') { st.body('white', x, .4, z, .8, { seed: H1(f.id, 3), spin: this.time * 1.5 }); st.halo(x, .4, z, 1.3, 1.4, col); st.curve(BK.trail, pts, .22, [.75, .78, .9], .8, { min: 1.4 }); continue; }
      const n = Math.max(1, f.n), cy = Math.cos(yaw), sy = Math.sin(yaw); st.curve(BK.trail, pts, .16 + .015 * n, col, 1.25, { min: 1.8 }); for (let i = 0; i < n; i++) { const [a, b] = slot(f.unit, i, n, L.gap * .8), X = x + a * cy * 1.3 - b * sy * .7, Z = z + a * sy * 1.3 + b * cy * .7, h = L.s * .4; st.ship('fall_' + (LOOK[f.unit] ? f.unit : 'stone'), X, .5, Z, L.s * .85, yaw, { team: col, glow: 2, seed: H1(i, f.id), vis: 1 }); st.marks.b(BK.trail, [X - cy * h, .5, Z - sy * h], [X - cy * (h + 1.6), .5, Z - sy * (h + 1.6)], .07, col, 1.1, { p: 1, q: 0, min: 1.2 }); } st.marks.g(SK.glow, x, .5, z, 1.8, col, .5); if (sham.has(f.id)) st.marks.d(DK.unsure, x, z, 1.5, col, .9); }
    for (const id of this.trails.keys()) if (!live.has(id)) this.trails.delete(id);
  }
  zones(v) { const st = this.st; for (const z of v.zones || []) { const X = z.x / C, Z = z.y / C, R = z.r / C, k = clamp((v.tick - z.t0) / Math.max(1, z.t1 - z.t0), 0, 1), c = this.col(z.owner); if (!this.cam.sees(X, Z, R)) continue;
    if (z.kind === 'lamp') { const a = clamp(Math.min((v.tick - z.t0) / 30, (z.t1 - v.tick) / 60), 0, 1); st.bodies.put('lamp', X, .2, Z, .55, { seed: .6, heat: Math.max(.05, a), shadow: 0 }); st.marks.g(SK.glow, X, .3, Z, 5, st.lampC, .9 * a, { near: .6 }); st.marks.g(SK.glow, X, .3, Z, 13, st.lampC, .28 * a); st.marks.d(DK.disc, X, Z, R, st.lampC, .05 * a); st.marks.d(DK.ring, X, Z, R, st.lampC, .5 * a); st.marks.d(DK.arc, X, Z, 1.1, st.lampC, .8, 1 - k); }
    else if (z.kind === 'thought') { st.marks.d(DK.wave, X, Z, Math.max(.1, R * k), c, 1); st.marks.d(DK.ring, X, Z, R, c, .7); } else st.marks.d(DK.shock, X, Z, R, c, 1, k); } }

  // ---------------------------------------------------------------- orders travel as rings of light
  rings(v) {
    const st = this.st, M = st.marks, now = this.time * 20 + 1, by = new Map(v.squads.map(s => [s.id, s]));
    for (const o of v.orders || []) { const x = o.x0 / C, z = o.y0 / C, s = by.get(o.squad), [tx, tz] = s ? this.spot(s) : [o.x1 / C, o.y1 / C], D = Math.max(.5, Math.hypot(tx - x, tz - z)), k = (now - o.t0) / Math.max(1, o.t1 - o.t0); if (!(k >= 0 && k <= 1.02)) continue; const a = Math.atan2(tz - z, tx - x), R = D * Math.min(1, k); M.d(DK.wave, x, z, Math.max(.2, R), UI.light, .95, 0, a); M.g(SK.glow, x + Math.cos(a) * R, .1, z + Math.sin(a) * R, .7, UI.light, .9); }
    const m = v.me || {}, w = m.will; if (w) { const x = w.x / C, z = w.y / C, R = w.r / C, k = clamp((now - w.t0) / Math.max(1, w.t1 - w.t0), 0, 1), c = this.col(this.me); // there and back: light must cross the circle before anybody moves
      M.d(DK.hold, x, z, R, c, .85); M.d(DK.wave, x, z, Math.max(.1, R * (k < .5 ? k * 2 : 2 - 2 * k)), c, .9); M.d(DK.arc, x, z, R + .35, c, .9, k); this.goal(w, x, z, R, c); }
    const f = m.flag, s = f && f.squad && !f.movingUntil && by.get(f.squad); const atHome = s && (v.cores || []).some(c => !c.out && c.owner === s.owner && Math.hypot(c.x - s.x, c.y - s.y) / C < Math.max(1.2, c.r / C) * 2.3 + 2.1); if (s && !atHome && !this.sel.includes(s.id)) M.d(DK.ring, ...this.spot(s), 2.1, UI.light, .55, 1);
  }
  goal(w, x, z, R, c) { if (w.tx === undefined || w.act === 'hold') return; const M = this.st.marks, tx = w.tx / C, tz = w.ty / C, d = Math.hypot(tx - x, tz - z), hit = w.act === 'strike'; if (d < .5) return; const ux = (tx - x) / d, uz = (tz - z) / d; if (d > R) M.b(BK.order, [x + ux * R, .05, z + uz * R], [tx, .05, tz], .22, c, .8, { over: true, min: 2.4 }); M.d(hit ? DK.danger : w.act === 'close' ? DK.hold : DK.dash, tx, tz, hit ? 2.5 : w.act === 'close' ? 2 : R, hit ? 0xffffff : c, .8, hit ? .55 : 0); }

  // ---------------------------------------------------------------- what the finger asks (docs/RENDER.md, preview)
  asked(v, p) {
    if (!p) return; const st = this.st, M = st.marks, m = q => q === 1 ? UI.good : q === -1 ? UI.bad : q === 0 ? UI.even : 0xf2f5fa, w = clamp(.24 / this.zoom, .16, .5), O = { over: true, min: 2.4 }, off = 0x8a8f9a, own = this.hex(this.me);
    for (const l of p.lines || []) if (l.pts && l.pts.length > 1) { const P = l.pts.map(q => [q.x / C, .06, q.y / C]), e = P[P.length - 1], a = P[P.length - 2], c = l.hex ?? m(l.matchup), d = Math.hypot(e[0] - a[0], e[2] - a[2]) || 1, ux = (e[0] - a[0]) / d, uz = (e[2] - a[2]) / d; st.curve(l.dim ? BK.dash : BK.order, P, l.dim ? .06 : w, c, l.dim ? .4 : 1, O); if (!l.dim) { M.d(DK.ring, e[0], e[2], .9, c, 1); for (const s of [-1, 1]) M.b(BK.line, e, [e[0] - ux * .8 - s * uz * .55, .06, e[2] - uz * .8 + s * ux * .55], .10, c, 1.2, O); } }
    const q = p.path; if (q && q.pts && q.pts.length > 1) { const P = q.pts.map(o => [o.x / C, .06, o.y / C]), e = P[P.length - 1], c = q.ok === false ? off : q.together > 1 ? 0xffffff : own; st.curve(BK.order, P, w * .9, c, 1, O); M.d(DK.danger, e[0], e[2], (q.r || 2.5 * C) / C, c, 1, .3 + .1 * Math.sin(this.ui * 5)); }
    if (p.will) { const o = p.will, x = o.x / C, z = o.y / C, R = Math.max(.2, o.r / C), c = o.ok === false ? off : own; M.d(DK.hold, x, z, R, c, 1); M.d(DK.disc, x, z, R, c, .03); this.goal(o, x, z, R, c); }
    if (p.light) { const l = p.light, x = (l.x ?? (v.eye ? v.eye.x : 0)) / C, z = (l.y ?? (v.eye ? v.eye.y : 0)) / C, tx = l.tx / C, tz = l.ty / C, D = Math.hypot(tx - x, tz - z); M.d(DK.wave, x, z, Math.max(.2, D), UI.light, .4, 0, Math.atan2(tz - z, tx - x)); this.labels.push({ key: 'lightIn', value: l.secs ?? D / 9.6, ...this.cam.toScreen(tx, 0, tz) }); }
    if (p.aim && p.aim.x !== undefined) { const a = p.aim; if (a.range && a.from) M.d(DK.dash, a.from.x / C, a.from.y / C, a.range / C, 0xdfe6f0, .6); M.d(DK.danger, a.x / C, a.y / C, (a.r || 1.2 * C) / C, a.ok === false ? off : a.hex ?? 0xffffff, 1, .5); }
    if (p.target) M.d(DK.select, p.target.x / C, p.target.y / C, (p.target.r || 1.6 * C) / C, m(p.target.matchup), 1); if (p.star !== undefined && p.star !== null) { const s = (v.stars || []).find(o => o.id === p.star); if (s) M.d(DK.select, s.x / C, s.y / C, s.r / C * 2.1, 0xffffff, 1); }
    if (p.ping) { const k = (v.tick - (p.ping.t0 ?? v.tick)) / 14; if (k <= 1) M.d(DK.shock, p.ping.x / C, p.ping.y / C, 1.8, p.ping.color || 0xffffff, 1, clamp(k, 0, 1)); }
    for (const id of sel(p)) { const s = v.squads.find(o => o.id === id), g = this.recs.get(id); if (!s || !g) continue; M.d(DK.select, g.x, g.z, (g.rad || 1.5) + .15, this.hex(s.owner), .42); if ((p.drag || p.range) && RANGE[s.unit]) M.d(DK.dash, g.x, g.z, RANGE[s.unit] + .5, this.hex(s.owner), .38); if (s.order && s.order.x !== undefined && !(p.lines && p.lines.length)) M.b(BK.dash, [g.x, .05, g.z], [s.order.x / C, .05, s.order.y / C], .05, this.hex(s.owner), .7, { ...O, min: 1 }); }
  }

  // ---------------------------------------------------------------- events
  event(e) {
    const st = this.st, x = (e.x || 0) / C, z = (e.y || 0) / C, on = this.cam.sees(x, z, 6), g = this.recs.get(e.squad), c = e.owner !== undefined ? this.col(e.owner) : lin(UI.light), time = this.time, mark = (s, k, a, life, X = x, Z = z) => st.part({ x: X, y: 0, z: Z, mark: DK.shock, s, c: k, a, life }), glow = (s, k, a, life) => st.part({ x, y: .25, z, k: SK.glow, s, c: k, a, life });
    switch (e.type) {
      case 'shot': { const t = this.recs.get(e.target), tx = (e.x1 ?? e.x) / C, tz = (e.y1 ?? e.y) / C; if (!on && !this.cam.sees(tx, tz)) break; const u = e.unit || (g && g.unit), L = LOOK[u] || LOOK.frigate, col = g ? this.col(g.owner) : c, A = g && g.ships.length ? g.ships : [{ x, z }], B = t && t.ships.length ? t.ships : [{ x: tx, z: tz }], wide = ['lancer', 'needle', 'bulk', 'flagship'].includes(u) ? .14 : u === 'spine' ? .11 : .07; if (g) { g.fire = time; g.aim = Math.atan2(tz - g.z, tx - g.x); }
        A.forEach((p, i) => { const q = B[(i * 7 + this.tick) % B.length], b = [q.x + (st.rnd() - .5) * .3, .2, q.z + (st.rnd() - .5) * .3], t0 = time + (L.f === 'slow' ? 0 : st.rnd() * .16); this.beams.push({ a: [p.x, .25, p.z], b, c: L.f === 'man' ? [1, .78, .46] : col, w: wide, t0, life: L.f === 'slow' ? .24 : .17, slow: L.f === 'slow' }); st.part({ t0, x: p.x + Math.cos(p.yaw ?? 0) * .5, y: .3, z: p.z + Math.sin(p.yaw ?? 0) * .5, k: SK.glow, s: .5 + wide * 4, c: L.f === 'man' ? [1, .85, .6] : L.f === 'fall' ? [.8, .9, 1.3] : col, a: 2.2, life: .08, near: .5 }); if (this.cam.sees(b[0], b[2], 1)) this.blasts.hit(t0 + (L.f === 'slow' ? 0 : .09), [p.x, .25, p.z], b, L.f, wide, !!(t && t.fx & 3)); q.hit = time + .04; }); break; }
      case 'strike': { const col = g ? this.col(g.owner) : this.col(this.me), b = [(e.x1 || 0) / C, .2, (e.y1 || 0) / C]; for (const p of g ? g.ships : [{ x, z }]) this.beams.push({ a: [p.x, .25, p.z], b, c: col, w: .2, t0: time, life: .55, slow: true }); if (g) g.fire = time; st.part({ x: b[0], y: .2, z: b[2], k: SK.glow, s: 5, c: col, a: 1.6, life: .6 }); mark(3, col, 1.3, .8, b[0], b[2]); break; }
      case 'death': if (this.gone.has(e.squad)) break; /* the end of the squad speaks for all of them */ if (g && g.ships.length) { const p = g.ships.pop(); g.debt = (g.debt || 0) + 1; g.owed = time; if (this.cam.sees(p.x, p.z, 6)) this.dies(p, g.unit, g.owner, g, false); } break;
      case 'squadLost': { const L = LOOK[e.unit]; if (!L || !on) break; const P = g ? g.ships : [], q = P[0] || (g && g.lastDead) || { x, z }, f = L.f, c1 = this.col(e.owner); if (f === 'slow') this.blasts.dim(time, P.length ? P : [q], L.s * 1.1, c1, 2); else { this.dies(q, e.unit, e.owner, g, true); P.slice(1).forEach((p, i) => this.blasts.ship(time + .10 + i * .075, f, p.x, p.y ?? .2, p.z, L.s, c1, p.yaw ?? 0)); } if (g) { g.ships = []; g.debt = 99; g.owed = time; } break; }
      case 'pledge': { const w = (this.v.stars || []).find(q => q.id === e.star); if (this.cam.sees(x, z, 14)) this.blasts.oath(time, w ? w.x / C : x, w ? w.y / C : z, x, z, c); break; }
      case 'reward': { // pay for a squad that somebody else destroyed: scraps drift home. Only that: he may not know who fought there, so his own colour and nothing at the place
        const h = e.why === 'drop' && (this.v.cores || []).find(q => q.owner === this.me && !q.out); if (!h) break; const tx = h.x / C, tz = h.y / C, len = Math.hypot(tx - x, tz - z); if (len < 1) break; this.hauls = (this.hauls || []).filter(q => q > time - 2 && q <= time); const m = this.hauls.length; if (m >= 8) break; this.hauls.push(time); const c1 = this.col(this.me).map(q => mix(q, .6, .35));
        for (let i = 0, N = m > 2 ? 1 : 3; i < N; i++) st.part({ haul: true, t0: time + i * .16, x: x + (st.rnd() - .5) * .8, z: z + (st.rnd() - .5) * .8, tx, tz, nx: (tx - x) / len, nz: (tz - z) / len, len, bow: (st.rnd() - .5) * Math.min(3, len * .2), c: c1, a: .75, life: clamp(len / 7, 1.6, 6) }); break; }
      case 'shell': if (this.cam.sees(x, z, 6)) this.blasts.hollow(time, x, z, (LOOK[e.unit] || LOOK.stone).s, c); break;
      case 'land': if (this.cam.sees(x, z, 16)) this.blasts.land(time, x, z, e.together || 1); break; case 'starHit': if (this.cam.sees(x, z, 10)) this.blasts.star(time, x, z); break;
      case 'starTorn': { const h = (this.v.cores || []).find(q => q.owner === e.owner); if (this.cam.sees(x, z, 14)) this.blasts.torn(time, x, z, h ? h.x / C : x, h ? h.y / C : z, c); break; } case 'stand': if (this.cam.sees(x, z, 18)) this.blasts.stand(time, x, z, c); break; case 'launch': if (on) { glow(2.4, c, 1.6, .4); mark(2.2, c, .9, .5); } break;
      case 'orderHere': case 'flagSet': if (g || on) mark(1.9, lin(UI.light), 1, .5, g ? g.x : x, g ? g.z : z); break; case 'standing': if (g) mark(1.7, this.col(this.me), 1, .45, g.x, g.z); break; case 'willDone': mark(3.4, this.col(this.me), 1, .7); break; case 'cutOff': if (g) this.blasts.net(time, g.ships, this.col(g.owner)); break;
      case 'winchStart': mark(3, c, .9, .8); break; case 'starIn': mark(5, c, 1.1, 1.2); glow(4, c, .9, .9); break; case 'starOut': case 'flingStart': mark(4, [.8, .85, 1], .9, .9); break; case 'hookOn': mark(3.4, c, 1.1, .6); break; case 'lampOn': if (e.x !== undefined) { glow(9, [1, .5, .25], 2, 1.4); mark(12, [1, .5, .25], 1, 1.6); } break;
      case 'coreOut': this.sweeps.push({ t: time + .08, x, z, c, r: Math.max(0, Math.min(...[this.v.eye || e, this.cam.camera].map(q => Math.hypot(q.x / C - x, q.y / C - z))) - 8) }); this.blasts.out(time, x, z, c, e.how); break;
    }
  }
  shots() { const M = this.st.marks, B = this.beams, time = this.time; let n = 0; for (const b of B) { const t = (time - b.t0) / b.life; if (t > 1 || time < b.t0 - 1) continue; B[n++] = b; if (t < 0) continue; if (b.slow) M.b(BK.line, b.a, b.b, b.w, b.c, 1.8 * (1 - t), { min: 1.4 }); else { const h = Math.min(1, t * 1.7), l = Math.max(0, h - .45), m = (k, i) => mix(b.a[i], b.b[i], k); M.b(BK.trail, [m(h, 0), .25, m(h, 2)], [m(l, 0), .25, m(l, 2)], b.w, b.c, 2.2 * (1 - t * .5), { p: 1, q: .05, min: 1.3 }); } } B.length = n; }

  /** Where the ships of a squad really are on the screen, CSS px. */
  box(id) { const g = this.recs.get(id); if (!g || !g.ships.length || !this.cam.sees(g.x, g.z, 1)) return null; const h = (LOOK[g.unit] || LOOK.frigate).s * .5; let left = 1e9, right = -1e9, top = 1e9, bottom = -1e9; for (const p of g.ships) { const q = this.cam.toScreen(p.x, .1, p.z), e = this.cam.toScreen(p.x + h, .1, p.z).x - q.x; left = Math.min(left, q.x - e); right = Math.max(right, q.x + e); top = Math.min(top, q.y - e * .8); bottom = Math.max(bottom, q.y + e * .8); } return { x: (left + right) / 2, top, bottom, left, right }; }

  // ---------------------------------------------------------------- badges
  emblems(v, p) {
    const S = sel(p), list = []; for (const s of v.squads) { const g = this.recs.get(s.id), L = LOOK[s.unit]; if (!g || !L || !this.cam.sees(g.x, g.z, 1)) continue; const hp = clamp(s.hpMax ? s.hp / s.hpMax : 1, 0, 1); g.ghost = Math.max(hp, g.ghost - .006); const q = this.cam.toScreen(g.x, .3, g.z - (g.rad || 1.4) * .85), y = q.y - 20; list.push({ s, g, ax: q.x, ay: y, x: q.x, y, hp }); }
    for (let it = 0; it < 5; it++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, ox = 31 - Math.abs(dx), oy = 38 - Math.abs(dy); if (ox > 0 && oy > 0) { if (ox < oy) { const k = ox * .5 * (dx >= 0 ? 1 : -1); a.x -= k; b.x += k; } else { const k = oy * .5 * (dy >= 0 ? 1 : -1); a.y -= k; b.y += k; } } }
    list.sort((a, b) => a.y - b.y); const sc = clamp(.86 + this.zoom * .12, .8, 1.08); for (const l of list) { const { s, g } = l, k = g.set ? .25 : 1; g.set = 1; g.ox += (l.x - l.ax - g.ox) * k; g.oy += (l.y - l.ay - g.oy) * k; const x = l.ax + g.ox, y = l.ay + g.oy, gh = s.visible === false; this.badges.put(x, y, sc, this.hex(s.owner), s.unit, (s.owner === this.me ? BF.own : 0) | (gh ? BF.ghost : 0) | (S.includes(s.id) ? BF.sel : 0) | (s.flag ? BF.flag : 0) | (s.pending ? BF.pend : 0), l.hp, g.ghost, s.max || 0, gh ? .8 : 1); this.badgePos.set(s.id, { x, y }); }
  }
}
