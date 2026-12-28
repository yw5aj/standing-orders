// What every bot shares: a memory of what light has brought, a sense of the lever, and hands of a given speed.
// It reads view() and nothing else. No clock, no Math.random; only + - * / and Math.sqrt, so every engine plays the same.
import * as DATA from '../sim/data.js';
import { bindInfo } from '../sim/index.js';
export { DATA };
export const C = 256, TPS = 20, INF = 1e15, sec = (s) => s * TPS;
export const U = (u) => (DATA.UNITS && DATA.UNITS[u]) || {};
export const q2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
export const dist = (a, b) => Math.sqrt(q2(a, b)) / C;           // cells
export const near = (a, b, r) => q2(a, b) < r * r * C * C;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const int = (p) => ({ x: Math.round(p.x), y: Math.round(p.y) });
export const mid = (l) => { let x = 0, y = 0; for (const s of l) { x += s.x; y += s.y; } return { x: x / (l.length || 1), y: y / (l.length || 1) }; };
export const toward = (a, b, d) => { const l = Math.sqrt(q2(a, b)) || 1; return { x: a.x + (b.x - a.x) * d * C / l, y: a.y + (b.y - a.y) * d * C / l }; }; // d cells from a towards b
export const priceOf = (u) => U(u).power || U(u).cost || U(u).price || 100;
export const worth = (s) => (s.hp <= 0 ? 0 : priceOf(s.unit) * (0.2 + 0.8 * s.hp / (s.hpMax || 1)));
export const beats = (a, b) => { const x = U(a).cls, y = U(b).cls; if (DATA.BEATS) return DATA.BEATS[x] === y ? 1 : DATA.BEATS[y] === x ? -1 : 0; return ({ fast: 'far', far: 'heavy', heavy: 'fast' })[x] === y ? 1 : ({ fast: 'far', far: 'heavy', heavy: 'fast' })[y] === x ? -1 : 0; };

// every: ticks between thoughts. delay: thought to touch. idle: chance to be looking elsewhere. slip: chance to miss a good moment.
export const LEVELS = {
  1: { every: 90, delay: 40, apm: 5, burst: 2, idle: 0.5, slip: 0.8, from: 230, bold: 1.8, lead: 0, slots: 3, lines: 1 },
  2: { every: 30, delay: 16, apm: 20, burst: 4, idle: 0.1, slip: 0.35, from: 80, bold: 1.2, lead: 0.6, slots: 7, lines: 2 },
  person: { every: 24, delay: 18, apm: 16, burst: 3, idle: 0.1, slip: 0.25, from: 60, bold: 1.1, lead: 0.8, slots: 9, lines: 3 }, // not for sale: stands for somebody who knows the genre and has one thumb (tables only)
  3: { every: 18, delay: 12, apm: 24, burst: 4, idle: 0.05, slip: 0.15, from: 30, bold: 1.05, lead: 0.9, slots: 14, lines: 3 }, // the hardest a player can choose
  4: { every: 10, delay: 6, apm: 40, burst: 6, idle: 0, slip: 0, from: 0, bold: 1, lead: 1, slots: 99, lines: 9 }, // plays all it knows, for the tables only: balance is measured with it
};
// How a character holds the lever.
// floor: seconds to the door below which it stops pulling. save: seconds below which it flings one out if that buys a win.
// quota: mass it allows itself beyond what the others have. trust: how it reads the band (0 = the early end, 1 = the late end).
// steal: how much it prefers what others are pulling to what lies about. shy: how much stronger it must be to stay in a fight. stand: at what share of its grip it makes the last stand.
export const PERSONAS = {
  greedy: { pledge: 24, go: 25, nerve: 0.3, floor: 80, save: 25, quota: 99, trust: 0.8, bold: 1.2, from: 130, spite: 0.2, steal: 0, stand: 0.45 },   // builds first, and is dangerous late
  careful: { pledge: 34, go: 60, nerve: 0.6, floor: 150, save: 90, quota: 8, trust: 0.15, bold: 1, from: 75, spite: 0, steal: 0.2, stand: 0.6 },     // believes the early end of the band, throws stars out, finishes in good time
  thief: { pledge: 12, go: 35, nerve: 0.4, floor: 100, save: 45, quota: 10, trust: 0.5, bold: 0.95, from: 45, spite: 0.6, steal: 1, stand: 0.5 },    // lets others do the pulling and comes when the star is nearly in
};
// One idea each, for testing the rules. None may win more than 55 % against the four above.
export const NASTY = {
  allPull: { floor: 0, save: 0, quota: 99, trust: 1, bold: 1.1, from: 120, spite: 0 },
  noPull: { floor: 9999, save: 0, quota: 0, trust: 0, bold: 1, from: 0, spite: 0 },
  turtle: { floor: 45, save: 0, quota: 99, trust: 1, bold: 99, from: 99999, spite: 0, home: 1 },
  rush: { floor: 9999, save: 0, quota: 0, trust: 0, bold: 0, from: 60, spite: 0, rush: 1 },
  spite: { floor: 110, save: 0, quota: 99, trust: 0.5, bold: 1, from: 60, spite: 3 },
  // the standing suite (veteran.md): everything at once from the first second, stars and nothing else, never let them pull, one kind of squad
  all0: { floor: 9999, save: 0, quota: 0, trust: 0, bold: 0, from: 0, spite: 0, rush: 1, begin: 0 },
  stars: { floor: 0, save: 0, quota: 99, trust: 1, bold: 99, from: 99999, spite: 0, calm: 1 },
  harass: { floor: 60, save: 0, quota: 4, trust: 0.5, bold: 1.3, from: 240, spite: 0, steal: 2, begin: 6 },
  fast: { floor: 80, save: 25, quota: 12, trust: 0.5, bold: 1, from: 70, spite: 0, steal: 0.5, only: 'fast' },
  heavy: { floor: 80, save: 25, quota: 12, trust: 0.5, bold: 1, from: 70, spite: 0, steal: 0.5, only: 'heavy' },
  far: { floor: 80, save: 25, quota: 12, trust: 0.5, bold: 1, from: 70, spite: 0, steal: 0.5, only: 'far' },
  centre: { floor: 45, save: 0, quota: 99, trust: 0.5, bold: 1.1, from: 110, spite: 0, centre: 1 },
  peace: { floor: 100, save: 60, quota: 8, trust: 0.5, bold: 99, from: 99999, spite: 0, home: 1 },
};
// Two really different first minutes for everybody, chosen by the seed. Level 1 has none: it does the plain thing.
export const OPENINGS = {
  man: ['heavies', 'raid'],     // the heavy stars beside the lamp | small stars at home, and two fast squads that let nobody else pull
  slow: ['centre', 'blow'],     // the whole body to the lamp, a heavy star in each hand | the same body past the lamp, no rope at all until whoever pulls there is gone
  fall: ['heavies', 'ambush'],  // the first two throws are for the heavy stars | wait until somebody is tied to one, then all of us on his head
};
const t0 = (m) => m.t > sec(75);
const massOf = (q) => (q.pulled || []).length ? (typeof q.pulled[0] === 'object' ? q.pulled.reduce((a, s) => a + s.mass, 0) : q.mass || 0) : q.mass || 0;

const v0 = (m) => m.v.eye || m.home; // the order for the stand travels from the eye: whoever is far away gives it earlier
const L_ = (m) => m.level > 1;
// The tide: is it worth paying to wind a loose star tight now? -> the order {type: 'bind', star} or null. For any bot: const c = bindIfWorth(v); if (c) send it.
// worth: so many seconds must every 100 energy let the home hold longer. keep: energy that stays in the purse for squads and refits as long as the army is not full
export function bindIfWorth(v, { worth: k = 0.7, keep = 200 } = {}) {
  const me = v.me; if (!v.tide || !me.bind || me.bind.star || v.tick < v.tide.from - sec(40)) return null; const spare = me.money - (me.used > me.cap - 90 ? 60 : keep); let b = null, bv = 0;
  for (const q of me.pulled) { if (!q.bindCost || q.bindCost > spare || q.fling) continue; const I = bindInfo(v, q.id); if (I && I.mine / TPS >= k * I.cost / 100 && I.mine > bv) { bv = I.mine; b = q; } } return b && { type: 'bind', star: b.id };
}
// Room in the army for energy: the order {type: 'room'} or null. For any bot, like bindIfWorth. times: so many times the price must lie in the purse; gap: full = less than this left under the cap; till: not in the last seconds before a home tears
export function roomIfFull(v, { times = 2, gap = 90, till = 60 } = {}) {
  const me = v.me, r = me.room; if (!r || !r.cost || me.money < r.cost * times || me.used + gap <= me.cap || (me.sent || []).some((q) => q.type === 'room') || (v.tide && Math.min(v.tide.mine, v.tide.his) < sec(till))) return null; return { type: 'room' };
}
export class Mind {
  constructor({ faction, level = 2, persona, style, opening, seed = 1, apm, off = [] }) {
    let r = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) | 0 || 1;
    this.rnd = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return (r >>> 0) / 4294967296; };
    for (let i = 0; i < 4; i++) this.rnd();
    const names = Object.keys(PERSONAS); this.persona = persona || style || names[Math.floor(this.rnd() * names.length)];
    this.P = PERSONAS[this.persona] || NASTY[this.persona] || PERSONAS.careful;
    this.L = LEVELS[level] || LEVELS[2]; this.level = level === 'person' ? 2 : level; this.faction = faction; this.no = new Set(off); this.rate = (apm || this.L.apm) / 1200;
    const O = OPENINGS[faction] || ['']; this.free = !opening && level > 2 && !!PERSONAS[this.persona]; this.opening = opening || (level > 1 && PERSONAS[this.persona] ? O[Math.floor(this.rnd() * O.length)] : level > 1 ? O[0] : '');
    this.first = DATA.ARRIVE && DATA.ARRIVE.open ? DATA.ARRIVE.open.land : -1; this.runs = !!(DATA.ARRIVE && DATA.ARRIVE.open) && this.L.lead > 0 && !this.P.rush && this.P.quota !== 0 && !(faction === 'fall' && this.opening === 'heavies') && (this.persona === 'thief' || ['raid', 'centre', 'blow', 'ambush'].includes(this.opening) || this.rnd() < 0.4); // who goes for the opening star, and who takes what lies at home meanwhile
    this.tokens = this.L.burst; this.last = -99; this.pipe = []; this.foes = new Map(); this.jobs = new Map(); this.bad = new Map(); this.hooked = new Map(); this.graves = []; this.wish = [];
    this.kills = 0; this.lastPull = -999; this.lastFling = -9999; this.bought = 0; this.asked = new Map();
  }
  // ------------------------------------------------------------ knowing
  read(v) {
    this.v = v; this.t = v.tick; this.me = v.me; this.p = v.me.id;
    this.mine = v.squads.filter((s) => s.owner === this.p && !s.shell); this.live = this.mine.filter((s) => s.hp > 0);
    for (const s of v.squads) {
      if (s.owner === this.p || s.visible === false) continue;
      const at = this.t - (s.age || 0), o = this.foes.get(s.id), dt = o ? at - o.at : 0; if (o && dt <= 0) continue;
      const m = { id: s.id, owner: s.owner, unit: s.unit, n: s.n, hp: s.hp, hpMax: s.hpMax, x: s.x, y: s.y, state: s.state, at, vx: o ? o.vx : 0, vy: o ? o.vy : 0, still: o ? o.still : at };
      if (o && dt <= 60) { m.vx = o.vx * 0.5 + 0.5 * (s.x - o.x) / dt; m.vy = o.vy * 0.5 + 0.5 * (s.y - o.y) / dt; if (Math.abs(m.vx) + Math.abs(m.vy) > 6) m.still = at; } else m.vx = m.vy = 0;
      this.foes.set(s.id, m);
    }
    for (const [id, f] of this.foes) if (this.t - f.at > 1500) this.foes.delete(id);
    for (const e of v.events) {
      if (e.type === 'squadLost') { this.foes.delete(e.squad); if (e.by === this.p) this.kills++; if (e.owner === this.p) { this.graves.push({ x: e.x, y: e.y, t: this.t }); if (this.graves.length > 10) this.graves.shift(); } }
      if (e.type === 'starIn' && e.owner >= 0 && e.owner < 3) this.lastBy = e.owner;
      if (e.type === 'rejected') this.bad.set(e.cmd, { t: this.t, why: e.reason });
      if (e.type === 'hookOn' && e.owner !== this.p) this.hooked.set(e.owner, (this.hooked.get(e.owner) || 0) + 1);
    }
    if (!this.chose) { this.chose = true; if (this.free && this.rnd() < 0.7) { const f = v.players.filter((q, i) => i !== this.p).map((q) => q.faction), w = this.faction === 'slow' && f.includes('fall') ? 'centre' : this.faction === 'man' && f.includes('slow') ? 'heavies' : ''; if (w) this.opening = w; } } // against some it is better to know with whom one has to do
    this.home = v.cores.find((c) => c.owner === this.p) || { x: 0, y: 0, grip: 1, gripMax: 1, r: 256, hooks: [] };
    this.others = v.cores.filter((c) => c.owner !== this.p && c.owner >= 0 && c.owner < 3 && !c.out);
    this.stars = v.stars.filter((s) => s.state === 'free' || s.state === 'winched');
    this.drops = v.stars.filter((s) => s.state === 'falling' && s.land > this.t).map((s) => ({ id: s.id, mass: s.mass, x: s.tx, y: s.ty, land: s.land, drop: true })); // on their way down
    this.power = this.live.reduce((a, s) => a + worth(s), 0);
    this.left = v.sum && v.sum.etaHi !== undefined ? (v.sum.etaLo + (v.sum.etaHi - v.sum.etaLo) * this.P.trust) / TPS : 600; // seconds this character believes it still has
    // the tide: whose home tears first has lost. behind = that is ours, as things stand; low = it has begun, or will in a moment. What hooks have done to a home is judged without what the tide takes from everybody
    this.tide = null; if (v.tide && this.others.length) { const { mine, his, from } = v.tide, whole = (c) => (c.tided ? { ...c, grip: Math.min(c.gripMax, c.grip + c.tided) } : c); this.tide = { low: this.t > from - sec(20), behind: mine < his }; this.left = Math.min(mine, his) / TPS; this.home = whole(this.home); this.others = this.others.map(whole); }
    this.mass = massOf(this.me); this.theirs = Math.max(0, ...v.players.map((q, i) => (i === this.p || q.out ? 0 : massOf(q))));
    for (const id of this.jobs.keys()) if (!this.mine.some((s) => s.id === id)) this.jobs.delete(id);
    this.top = -1; if (this.others.length > 1 && this.L.lead) { // with three: who is running away with it, by what light has shown of him. He is everybody's business, and the other one is not
      const k = (o) => massOf(v.players[o] || {}) + this.foePower(o) / 25, a = this.others.map((c) => ({ o: c.owner, k: k(c.owner) })).sort((x, y) => y.k - x.k); if (t0(this) && a[0].k > a[1].k * 1.15 && a[0].k > (this.mass + this.power / 25) * 0.9) this.top = a[0].o; }
    this.rival = this.pickRival();
  }
  // which of the two roads: what suits the character, what suits the rival, and now and then the other one
  pickRoad(roads) {
    const like = { greedy: ['double', 'twin', 'again'], careful: ['double', 'long', 'shell'], thief: ['dark', 'twin', 'again'] }[this.persona] || [], foe = this.rival ? this.v.players[this.rival.owner].faction : '', suits = { man: ['long', 'shell'], slow: ['dark', 'shell'], fall: ['double', 'twin'] }[foe] || [];
    let b = roads[0], bv = -INF; for (const q of roads) { const k = (like.includes(q) ? 1 : 0) + (suits.includes(q) ? 0.8 : 0) + this.rnd() * 1.6; if (k > bv) { bv = k; b = q; } } return b;
  }
  road() { return (this.me.pledge && this.me.pledge.road) || ''; }
  side(owner) { return this.top < 0 || owner < 0 || owner > 2 ? 0 : owner === this.top ? 1 : -1; }
  job(s) { let j = this.jobs.get(s.id); if (!j) this.jobs.set(s.id, j = { sig: '', at: -999, till: 0 }); return j; }
  rope(s) { return !!s.star || s.state === 'winch' || (this.job(s).rope && this.t - this.job(s).ropeAt < 200); } // tied to a star
  where(f, ahead = 0) { const a = Math.min(200, this.t - f.at + ahead) * this.L.lead; return { x: f.x + f.vx * a, y: f.y + f.vy * a }; } // old light, corrected
  foeAt(at, r, age = 300, owner) { let k = 0; for (const f of this.foes.values()) { const a = this.t - f.at; if (a > age || (owner !== undefined && f.owner !== owner)) continue; if (near(this.where(f), at, r)) k += worth(f) * (a > 160 ? 0.7 : 1); } return k; }
  ourAt(at, r) { let k = 0; for (const s of this.live) if (near(s, at, r)) k += worth(s); return k; }
  foePower(owner) { let k = 0; for (const f of this.foes.values()) if (owner === undefined ? f.owner < 3 : f.owner === owner) k += worth(f) * (this.t - f.at < 700 ? 1 : 0.6); return k; }
  grave(at, r) { let k = 0; for (const g of this.graves) if (this.t - g.t < 900 && near(g, at, r)) k += 80 * (1 - (this.t - g.t) / 900); return k; }
  pickRival() { // whose core: the weakest grip, the nearest, and for some the one who started it
    let b = null, bv = -INF;
    for (const c of this.others) {
      const k = -dist(c, this.home) * 0.5 + 60 * (1 - c.grip / (c.gripMax || 1)) - this.foePower(c.owner) * (this.others.length > 1 ? 0.02 : 0.08) + massOf(this.v.players[c.owner] || {}) * (this.others.length > 1 ? 1.1 : 0.5) + (this.P.spite * 8 + 3) * Math.min(4, this.hooked.get(c.owner) || 0) + (this.rival && this.rival.owner === c.owner ? 12 : 0) + (this.top === c.owner ? 15 : 0);
      if (k > bv) { bv = k; b = c; }
    }
    return b;
  }
  // ------------------------------------------------------------ the lever
  behind() { return !!this.rival && this.home.grip < this.home.gripMax * 0.5 && this.foePower() > this.power * 1.4; }
  mayPull(mass = 2, landed = false) { // a star that fell in by itself is free, and half of it counts already
    const { P, me } = this, lines = me.lines || { used: 0, max: 2 }; if (this.no.has('winch') || lines.used >= Math.min(lines.max, this.L.lines) || me.money < (mass >= 8 || landed ? 0 : mass * 10)) return false; // old ropes hang on the heavy ones: they cost nothing
    if (this.tide && this.tide.low) return this.L.lead < 0.6 || this.left > 8 + mass * 3 + (me.bind && me.money > DATA.TIDE.bind * mass * (1 + DATA.TIDE.rise * me.bind.used / 100) + 60 ? DATA.TIDE.wind + sec(4) : this.v.tide.settle || 0) / TPS; // no star that is not bound in time; a pull brings the end nearer for both, but only the one who pulls gets the grip of the star
    if (this.runs && !landed && this.t < sec(38) && this.v.stars.some((q) => q.land === this.first && (q.state === 'falling' || q.state === 'free') || this.t < sec(6)) && lines.used >= lines.max - 1) return false; // a hand stays free for the first star that comes down
    if (this.others.length < 2 && this.L.lead >= 0.6 && P.spite < 1 && !this.tide && this.v.sum && this.v.sum.etaLo < sec(50)) return false; // too late to be the last one who pulled
    if (P.spite >= 1 && this.behind()) return true; const quota = P.quota === 99 ? 999 : P.quota === 0 ? 0 : (P.copies ? this.theirs : Math.max(6, this.theirs)) + P.quota;
    if (landed && this.level === 1 && this.mass >= (this.rival && this.v.players[this.rival.owner].faction === 'man' ? 22 : 12)) return false; // a beginner's rival leaves most of what comes down to him
    if (landed) return P.quota > 0 && this.left > Math.min(P.floor, 70) * 0.6 + mass * 2 && this.mass + mass * 0.5 <= quota + 14;
    return this.left > P.floor + mass * 4 && this.mass + mass <= quota;
  }
  starValue(s, from) { // mass now, the way there, who else is there
    const P = this.P, c = Math.sqrt(s.x * s.x + s.y * s.y) / C; if (P.centre && s.mass < 8) return -INF;
    if (this.faction === 'fall' && this.opening === 'heavies' && this.t < sec(14) && s.mass < 8 && this.L.lead >= 0.6 && this.stars.some((q) => q.mass >= 8 && !q.land && q.state === 'free' && !q.sent)) return -INF; // the small ones at home do not run away
    if ((this.opening === 'raid' && U(from.unit).cls !== 'fast' && this.t < sec(40) || this.opening === 'blow' && this.t < sec(24)) && s.mass >= 8 && !s.land) return -INF; // that is the other opening
    return s.mass * 3.2 + (s.land ? 8 + s.mass : 0) - dist(s, from) * 0.75 - dist(s, this.home) * 0.25 - this.foeAt(s, 8) * 0.12 - this.grave(s, 8) * 0.12 + (s.prog && s.by !== this.p ? 6 : 0) + (P.centre ? 20 - c * 0.2 : 0) + (s.mass >= 8 && this.t < sec(45) && this.L.lead && (this.faction !== 'man' || !this.stars.some((q) => q.mass >= 8 && q !== s && (q.sent || q.by === this.p))) ? 16 : 0); // the race for the roped ones in the middle
  }
  // the best star for one of these squads. reach: how far a squad may go for it
  pickStar(list, reach = 99, ok = null) {
    let b = null, bv = -INF; for (const q of this.stars) {
      if (q.by === this.p && q.state === 'winched' || q.sent || this.t - (this.asked.get(q.id) || -999) < 300 || !this.mayPull(q.mass, !!q.land)) continue;
      for (const s of list) { if (this.rope(s) || dist(s, q) > reach || (ok && !ok(q, s)) || this.foeAt(q, 7) > worth(s) * 0.7) continue; const k = this.starValue(q, s) + (U(s.unit).pull > 100 ? 5 : 0) - (s.unit === 'flagship' ? 6 : 0); if (k > bv) { bv = k; b = { q, s }; } }
    }
    return b;
  }
  pull(w, b) { this.want(w, { type: 'winch', star: b.q.id, squad: b.s.id }, () => { this.asked.set(b.q.id, this.t); const j = this.job(b.s); j.rope = b.q.id; j.ropeAt = this.t; j.sig = 'rope'; }); }
  // the landing place worth being at when it comes down. slow: cells per second of whoever would go
  race(from, speed, ahead = 5) {
    if (this.no.has('race') || this.P.quota === 0 || this.P.home) return null; let b = null, bv = 4;
    for (const q of this.drops) { const d = dist(q, from), wait = (q.land - this.t) / TPS; if (wait > d / speed + ahead || !this.mayPull(q.mass, true)) continue; const k = 10 + q.mass * 2.4 - Math.max(0, d / speed - wait) * 0.8 - d * 0.35 - (this.rival ? Math.max(0, dist(q, this.home) - dist(q, this.rival) - 4) * 0.8 : 0) - Math.max(0, this.foeAt(q, 9) - this.power * 0.7) * 0.05; if (k > bv) { bv = k; b = q; } }
    return b;
  }
  // a landed star nobody should have: whoever stands at it throws it out of the field, and the door moves away
  heave(list, reach) {
    if (this.tide || this.no.has('heave') || this.level < 2 || this.P.quota === 99 && this.left > 60) return null;
    const short = this.left < Math.max(this.P.floor, 60) * 0.8; if (!short) return null; let b = null, bv = 0;
    for (const q of this.stars) { if (!q.land || q.state === 'winched' && q.by === this.p || q.sent || this.t - (this.asked.get(q.id) || -999) < 300) continue; for (const s of list) { if (this.rope(s) || s.unit === 'flagship' || dist(s, q) > reach || this.foeAt(q, 6) > worth(s) * 0.7) continue; const k = 20 + q.mass * 2 - dist(s, q); if (k > bv) { bv = k; b = { q, s }; } } }
    if (b) { const q = b.q, l = Math.sqrt(q.x * q.x + q.y * q.y) || 1, k = 60 * C / l; this.want(81, { type: 'fling', star: q.id, squad: b.s.id, x: Math.round(q.x * k), y: Math.round(q.y * k) }, () => { this.asked.set(q.id, this.t); const j = this.job(b.s); j.rope = q.id; j.ropeAt = this.t; j.sig = 'heave'; }); }
    return b;
  }
  // of the ropes of others: which one to hit. The thief waits until most of the work is done
  prey(c, my) {
    let b = null, bv = 0; const st = this.P.steal || 0; if (this.P.calm) return { b, bv };
    for (const q of this.stars) if (q.state === 'winched' && q.by !== this.p && q.by >= 0) { const done = q.prog / (q.progMax || 1), k = 26 + q.mass * 2 + st * (6 + 14 * done) - dist(q, c) * (0.6 - st * 0.2) - Math.max(0, this.foeAt(q, 8) - my * 0.8) * 0.4 + this.side(q.by) * 3; if (k > bv) { bv = k; b = q; } }
    // somebody of theirs all alone: a body that has lost a limb, a flagship left behind, a root without its guard
    if (!this.no.has('hunt') && this.L.lead) for (const f of this.foes.values()) {
      if (f.owner === this.p || f.owner > 2 || this.t - f.at > 160) continue; const at = this.where(f, 20), g = this.foeAt(at, 6.5, 240); if (g > my * 0.6 || (this.rival && near(at, this.rival, 7) && !this.ready())) continue;
      const k = 21 + st * 4 + (f.unit === 'flagship' ? 10 : f.unit === 'root' ? 8 : 0) + 8 * (1 - f.hp / (f.hpMax || 1)) - dist(at, c) * 0.6 + this.side(f.owner) * 3; if (k > bv) { bv = k; b = { id: 'f' + f.id, x: at.x, y: at.y, mass: 0 }; }
    }
    return { b, bv };
  }
  // how far from home somebody has to be met: the further off the army stands, the earlier it turns back. Not when they fall first
  watch(c) {
    const { home, rival } = this, d = dist(c, home); if (d < 16 || this.no.has('watch')) return 12; if (rival && dist(c, rival) < 9 && rival.grip < rival.gripMax * 0.45) return 12;
    const r = clamp(d * 0.9, 12, 27); return this.foeAt(home, r, 160) > Math.max(140, this.ourAt(home, 13) * 1.1) ? r : 12;
  }
  // when it first goes for somebody
  begun(late) { const { P, L, t } = this; return !P.calm && t > sec(P.begin !== undefined ? P.begin : L.lead ? late : L.from * 0.6); }
  // what the house does by itself once it is told
  chores(front) {
    const { me, t } = this; if (this.no.has('chores') || this.level < 2 || !front) return;
    if (me.faction === 'man' && !me.escort && t > 20 && !this.P.home) this.want(50, { type: 'escort', on: true });
    if ((!me.rally || dist(me.rally, front) > 7) && t - (this.rallied === undefined ? -999 : this.rallied) > 300) this.want(48, { type: 'rally', ...int(front) }, () => { this.rallied = t; });
  }
  lever() {
    const { P, me, t } = this, spite = P.spite >= 1 && this.behind(), r = this.rival; if (this.tide && this.level > 1 && !this.no.has('bind')) { const c = bindIfWorth(this.v); if (c) this.want(78, c); }
    if (this.level > 1 && !this.no.has('room')) { const c = roomIfFull(this.v); if (c) this.want(76, c); }
    if (!spite && !this.tide && P.save && this.left < P.save && (me.pulled || []).length && t - this.lastFling > sec(20) && r && !this.no.has('fling')) { // winning, and the day is too short: throw one out, at the rival
      const big = me.pulled.filter((q) => !q.fling).sort((a, b) => b.mass - a.mass)[0], winning = this.power > this.foePower(r.owner) * 0.8 || r.grip < r.gripMax * 0.6;
      if (winning && big && !me.pulled.some((q) => q.fling) && me.money >= big.mass * 10) this.want(74, { type: 'fling', star: big.id, ...int(r) }, () => { this.lastFling = t; });
    }
    // whoever brought in the last star loses if both homes stand at the end, until as much mass is thrown out again. Only for somebody who cannot win at the other's home, and only with one throw: it costs, and measured it is no better than fighting
    const L0 = this.v.lastStar; if (this.L.lead >= 0.6 && L0 && L0.owner === this.p && r && this.others.length < 2 && this.left < 60 && !P.calm && !P.home && t - this.lastFling > sec(8) && this.power < this.foePower(r.owner) && !this.no.has('hand')) {
      const need = L0.left === undefined ? L0.mass : L0.left, q = (me.pulled || []).filter((x) => !x.fling && !x.pledged && x.mass >= need).sort((x, y) => x.mass - y.mass)[0]; if (q && me.money >= q.mass * 10) this.want(90, { type: 'fling', star: q.id, ...int(r) }, () => { this.lastFling = t; }); }
    // a star for a road: never to be thrown out again, so whoever fears the door pledges late or not at all
    const J = me.pledge; if (J && J.roads.length && !J.used && !J.next && t - (this.sworn || -999) > 240 && L_(this) && !this.no.has('pledge') && this.mass >= Math.max(J.from, P.pledge === undefined ? 20 : P.pledge)) { const q = (me.pulled || []).filter((x) => x.mass >= J.mass && !x.fling && !x.pledged).sort((a, b) => a.mass - b.mass)[0]; if (q) this.want(71, { type: 'pledge', star: q.id, road: this.pickRoad(J.roads) }, () => { this.sworn = t; }); }
    // the last stand: while there are still stars to burn and somebody close enough to be hit by it
    if (me.canStand && !this.no.has('stand')) { const share = this.home.grip / this.home.gripMax, f = this.foeAt(this.home, 8, 120), o = this.ourAt(this.home, 9), line = this.level === 1 ? 0.25 : (P.stand || 0.5) + Math.min(0.12, dist(v0(this), this.home) * 0.003); if (f > 150 && f > o * 1.2 && (share < line || this.home.slip) && this.mass >= 8) this.want(97, { type: 'stand' }); }
    if (this.v.canLeave && !me.leaveAt && this.level > 1 && !P.spite && !P.home && this.home.grip < this.home.gripMax * 0.35 && this.power < this.foePower() * 0.35 && !this.no.has('leave')) this.want(91, { type: 'leave', on: true });
    // the band is closing and this will not be won in time: go while one still can, twenty seconds before nobody can. The other one has won then, but there is a record
    if (this.v.canLeave && !me.leaveAt && this.level > 1 && !P.home && !this.tide && !this.no.has('leave') && r) {
      const w = this.power / Math.max(1, this.foePower(r.owner)), g = (this.home.grip / this.home.gripMax) / Math.max(0.05, r.grip / r.gripMax), worse = w * Math.sqrt(g) < (P.nerve || 0.5);
      const pressed = this.home.grip < this.home.gripMax * 0.8 || this.foeAt(this.home, 12, 300) > 100 || (this.hooked.get(r.owner) || 0) > 1; // nobody makes a present of it to somebody who never came
      const way = dist(v0(this), this.home) / 9.6; // the word has to reach the core first
      if (worse && pressed && this.left < (P.go || 50) + way && this.left > 8 + way && !(r.grip < r.gripMax * 0.25)) this.want(92, { type: 'leave', on: true });
    }
  }
  // how much we want to end it now: 0 not yet, 1 everything goes
  urge() { const { t, P, L } = this; if (P.home) return 0; if (t < sec(Math.max(P.from, L.from))) return 0; if (P.rush || (this.left < 200 && this.level > 1) || this.open()) return 1; return 0.5; }
  // somebody is beaten and does not know it yet: finish him before he has bought himself new squads
  open() { const r = this.rival, L = this.L; return !!r && !this.P.calm && L.lead > 0 && this.t > sec(90) && this.power > 250 && this.foePower(r.owner) < this.power * 0.4 && (this.fresh(r.owner) || r.grip < r.gripMax * 0.8); }
  fresh(owner) { let k = 0; for (const f of this.foes.values()) if (f.owner === owner && this.t - f.at < 400) k++; return k > 0 || this.graves.length + this.kills > 2; } // have we looked lately
  // Finishing. Clearly stronger and past the middle of the match: everything goes for his home and does not turn round for every squad that lands at ours.
  // And if both still stand at the end, whoever finished the last pull has lost: so he has to come, and the other one only has to stand. All from what light has told, never from the true day
  settle() { const DARE = 1.3;
    if (this.v.lastStar !== undefined) this.lastBy = this.v.lastStar ? this.v.lastStar.owner : -1; const r = this.rival; this.push = this.push || false; this.hold = false; if (!r || this.others.length > 1 || this.P.home || this.P.calm || this.P.rush || this.L.lead < 0.6 || this.no.has('push')) { this.push = false; return; }
    const w = this.power / Math.max(150, this.foePower(r.owner)), T = this.tide, must = T ? T.low && T.behind : this.lastBy === this.p && this.left < 75, soft = r.grip < r.gripMax * 0.35;
    this.push = this.push ? w > 0.75 || must || soft : this.t > sec(370) && this.power > 200 && (w > (this.faction === 'slow' ? DARE : 1.3) || must || (soft && w > 0.8));
    this.hold = !this.push && (T ? T.low && !T.behind : this.lastBy === r.owner && this.left < 60); // whoever would last longer only has to stand
  }
  danger() { const h = this.home; return h.slip || h.grip < h.gripMax * 0.45 || this.foeAt(h, 9, 160) > Math.max(260, this.ourAt(h, 11) * 1.6); } // home cannot wait
  ready() { if (this.push) return true; if (this.hold) return false; const r = this.rival, u = this.urge(); if (!r || !u) return false; if (u === 1) return true; return this.power > Math.max(this.foePower(r.owner), this.power * 0.5) * this.P.bold * this.L.bold; }
  // ------------------------------------------------------------ hands
  want(w, cmd, tag, at) { this.wish.push({ w, cmd, tag, at }); }
  miss() { return this.L.slip > 0 && this.rnd() < this.L.slip; }
  due(t) { return t - this.last >= this.L.every; } // for test runs: it thinks no earlier; what it has decided goes out through flush
  flush(t) { const out = []; for (let i = 0; i < this.pipe.length;) if (this.pipe[i].at <= t) out.push(this.pipe.splice(i, 1)[0].cmd); else i++; return out; }
  think(v, plan) {
    this.read(v); const { t, L } = this, out = [];
    this.tokens = Math.min(L.burst, this.tokens + this.rate * Math.max(1, t - (this.seen || 0))); this.seen = t;
    out.push(...this.flush(t));
    if (v.result || this.me.out || t - this.last < L.every) return out;
    this.last = t; this.wish = []; if (L.idle && this.rnd() < L.idle) return out;
    this.settle(); this.lever(); plan(this);
    this.wish.sort((a, b) => b.w - a.w); const used = new Set();
    for (const q of this.wish) {
      if (this.tokens < 1) break;
      const c = q.cmd, key = c.shell ? 'shell' : c.squad || (c.squads && c.squads[0]) || c.type; if (used.has(key)) continue; used.add(key);
      this.tokens--; if (q.tag) q.tag(); this.pipe.push({ at: Math.max(t + L.delay, q.at || 0), cmd: c });
    }
    return out;
  }
  // buy so that the army keeps the shares asked for, leaning against what has been seen
  buy(mix, open = []) {
    if (this.P.only) mix = Object.fromEntries(Object.keys(mix).filter((u) => U(u).cls === this.P.only).map((u) => [u, 1]));
    const { me } = this, slots = this.mine.length + (me.queue || []).length; if (!me.queue || me.queue.length >= (this.L.lead >= 1 ? 4 : 1) || slots >= this.L.slots || this.no.has('buy')) return;
    if (this.bad.has('buy') && this.t - this.bad.get('buy').t < 60) return;
    const have = {}; for (const s of this.mine.concat(me.queue)) have[s.unit] = (have[s.unit] || 0) + 1;
    let best = open[this.bought], bv = -INF, tot = 0; for (const u in mix) tot += mix[u];
    if (!best) for (const u in mix) { if (!mix[u] || !U(u).hp) continue; let a = 0, b = 0; for (const f of this.foes.values()) { a += worth(f) * beats(u, f.unit); b += worth(f); } const k = mix[u] / tot - (have[u] || 0) / Math.max(4, slots + 1) + (b ? 0.4 * this.L.lead * a / b : 0) + this.rnd() * 0.05; if (k > bv) { bv = k; best = u; } }
    const keep = this.mayPull(4) && this.left > 200 && this.mine.length >= 3 && !(me.lines && me.lines.used) ? 20 : 0; // a little for the next rope
    if (best && me.money >= priceOf(best) + keep && ((me.used === undefined ? me.power : me.used) + priceOf(best) <= me.cap || (this.level > 1 && me.reserveMax && (me.reserve || []).length < me.reserveMax && me.money > priceOf(best) + 160))) this.want(77, { type: 'buy', unit: best }, () => { this.bought++; });
  }
}
