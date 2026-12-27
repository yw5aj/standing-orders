// The computer opponent. It plays through view() and commands only, with hands (apm), reaction time and mistakes set by the level.
// Order of thought: remember -> cast -> save -> defend -> money -> raid -> march. Every wish has a weight; the hands do the heaviest first.
import { UNITS, ROSTER, ABILITIES, TECH, ECON, LEVEL, TIDE, END, STRUCT } from '../sim/data.js';
import { getMap, SKIRMISH_MAPS } from '../sim/maps.js';
import { STYLES, NASTY, nasty } from './styles.js';

export { STYLES, NASTY };
const C = 256, INF = 1e15;
const cls = (u) => UNITS[u].cls, BEATS = { fast: 'ranged', ranged: 'heavy', heavy: 'fast' };
const tri = (a, b) => (BEATS[cls(a)] === cls(b) ? 1 : BEATS[cls(b)] === cls(a) ? -1 : 0);
const q2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
const dist = (a, b) => Math.sqrt(q2(a, b)) / C;          // in cells
const near = (a, b, r) => q2(a, b) < r * r * C * C;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const int = (p) => ({ x: Math.round(p.x), y: Math.round(p.y) });
const strOf = (s) => (UNITS[s.unit].power * LEVEL.power[s.level - 1] / 100) * (0.25 + 0.75 * s.hp / s.hpMax) * (s.hp > 0 ? 1 : 0);

// every: ticks between thoughts. delay: ticks from thought to touch. sloppy: chance to miss a good moment.
export const LEVELS = {
  1: { every: 80, delay: 40, apm: 5, burst: 2, slots: 3, slots2: 3, idle: 0.5, sloppy: 0.85, raid: 0, bold: 1.7, strike: 0, upAt: 99999, expand: 0.4, counter: 0, tricks: false, from: 6600, late: -1200 },
  2: { every: 54, delay: 28, apm: 7.5, burst: 2, slots: 3, slots2: 4, idle: 0.27, sloppy: 0.65, raid: 0.1, bold: 1.4, strike: 0.1, upAt: 99999, expand: 0.55, counter: 0.25, tricks: false, from: 5700, late: -350 },
  3: { every: 8, delay: 6, apm: 40, burst: 8, sloppy: 0, raid: 1, bold: 1, strike: 1, upAt: 0, expand: 1, counter: 1, tricks: true, from: 0 },
};

export function createBot({ faction, level = 2, style, seed = 1, apm, off = [] } = {}) {
  let r = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) | 0 || 1;
  const rnd = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return (r >>> 0) / 4294967296; };
  const L = LEVELS[level] || LEVELS[2], names = Object.keys(STYLES[faction]);
  for (let i = 0; i < 4; i++) rnd();
  const styleId = style || names[Math.floor(rnd() * names.length)];
  const st = STYLES[faction][styleId] || nasty(faction, styleId, ROSTER[faction], cls) || STYLES[faction][names[0]];
  const rate = (apm || L.apm) / 1200, no = new Set(off), can = (k) => !no.has(k) && !st.plain;
  let tokens = L.burst, last = -99, map = null, me, p, t, V;
  const pipe = [], foes = new Map(), jobs = new Map(), deaths = [], bad = new Map(), raided = new Map(), graves = [];
  let army = { state: 'gather', target: null, since: 0, until: 0, ids: new Set(), stage: 0 }, raid = null, side = 0, lastFlag = 0, lastRelay = 0, lastBeacon = 0, opened = 0, lastSaw = 0;
  let foeGuess = 0, mineIds = new Set(), mine, live, enemies, own, wells, theirs, home, foeHome, front, wish;

  // ------------------------------------------------------------ what we know
  function remember(v) {
    for (const s of v.squads) {
      if (s.owner === p || !s.visible) continue;
      const o = foes.get(s.id), dt = o ? v.tick - o.seen : 0;
      const m = { id: s.id, unit: s.unit, level: s.level, n: s.n, hp: s.hp, hpMax: s.hpMax, x: s.x, y: s.y, state: s.state, linked: s.linked, morale: s.morale, seen: v.tick, vx: o ? o.vx : 0, vy: o ? o.vy : 0, still: o ? o.still : v.tick };
      if (o && dt > 0 && dt <= 40) { m.vx = o.vx * 0.6 + 0.4 * (s.x - o.x) / dt; m.vy = o.vy * 0.6 + 0.4 * (s.y - o.y) / dt; if (Math.abs(m.vx) + Math.abs(m.vy) > 5) m.still = v.tick; } else if (o && dt > 40) { m.vx = m.vy = 0; m.still = v.tick; }
      foes.set(s.id, m);
    }
    for (const [id, f] of foes) if (v.tick - f.seen > 2400) foes.delete(id);
    for (const e of v.events) {
      if (e.type === 'squadLost' && e.owner !== p && !mineIds.has(e.squad)) foes.delete(e.squad); else if (e.type === 'squadLost') { graves.push({ x: e.x, y: e.y, t: v.tick }); if (graves.length > 12) graves.shift(); }
      if (e.type === 'death') { deaths.push({ x: e.x, y: e.y, t: v.tick, v: UNITS[e.kind] ? UNITS[e.kind].power / UNITS[e.kind].n[0] : 0 }); if (deaths.length > 60) deaths.shift(); }
      if (e.type === 'minersKilled' && e.owner !== p) raided.set(e.well, v.tick);
      if (e.type === 'rejected') { bad.set(e.cmd || e.command, v.tick); if (e.squad > 0) { const j = jobs.get(e.squad); if (j) j.sig = ''; } }
    }
  }
  const foeStr = (at, rad, vs, age = 200) => { // strength of known enemies around a point; old news counts less
    let sum = 0;
    for (const f of foes.values()) {
      const a = t - f.seen; if (a > age) continue;
      if (!near(f, at, rad + (a > 40 ? 3 : 0))) continue;
      let k = a > 100 ? 0.7 : 1; if (f.state === 'rout') k *= 0.5;
      if (vs) k *= 1 - 0.22 * tri(vs, f.unit);
      sum += strOf(f) * k;
    }
    return sum;
  };
  const grave = (at, rad) => { let k = 0; for (const g of graves) if (t - g.t < 1500 && near(g, at, rad)) k += 90 * (1 - (t - g.t) / 1500); return no.has('graves') ? 0 : k; }; // where ours died lately, something still stands
  const ourStr = (at, rad, list = live) => { let sum = 0; for (const s of list) if (!s.aboard && s.state !== 'rout' && near(s, at, rad)) sum += strOf(s) * edge(s, at, rad); return sum; };
  const edge = (s, at, rad) => { let a = 0, b = 0; for (const f of foes.values()) if (t - f.seen < 200 && near(f, at, rad)) { const v = strOf(f); a += v * tri(s.unit, f.unit); b += v; } return b ? 1 + 0.25 * a / b : 1; };
  // the ground: fords that burn at flood, currents that carry off whoever stands still
  const cellOf = (q) => clamp(q.y >> 8, 0, map.h - 1) * map.w + clamp(q.x >> 8, 0, map.w - 1);
  const flows = (q) => !!(map && map.flow) && Math.abs(map.flow.x[cellOf(q)]) + Math.abs(map.flow.y[cellOf(q)]) > 5;
  const shut = (s, at) => { // may this squad still get across before the river burns
    if (!map || !map.ford || UNITS[s.unit].hover || no.has('ford')) return false;
    const a = map.bank[cellOf(s)], b = map.bank[cellOf(at)];
    if (a === b) return false; if (V.tide.phase === 'flood') return V.tide.ticksLeft > 60;
    return a !== 0 && a !== 3 && dist(s, at) * 0.75 / (UNITS[s.unit].speed / C) > V.tide.ticksLeft - 20;
  };
  const nearest = (from, list) => { let b = null, bd = INF; for (const x of list) { const d = q2(from, x); if (d < bd) { bd = d; b = x; } } return b; };

  // ------------------------------------------------------------ hands
  const want = (w, cmd, tag) => wish.push({ w, cmd, tag });
  const job = (s) => { let j = jobs.get(s.id); if (!j) jobs.set(s.id, j = { sig: '', at: -999, role: '', hold: 0 }); return j; };
  function go(w, s, at, { mode = 'attack', claim, via, again = 300, id } = {}) {
    if (s.aboard || s.state === 'sling' || s.state === 'rout' || s.state === 'burn') return false;
    if (!s.linked && t - job(s).at < 130) return false; // a boat is on its way: let it arrive before writing again
    if (s.pending > 1 || shut(s, at)) return false;
    const j = job(s), sig = (id || (Math.round(at.x / 700) + ',' + Math.round(at.y / 700))) + mode + (claim || '');
    if (j.sig === sig && (t - j.at < 60 || (s.order && t - j.at < again) || near(s, at, 2.2))) return false;
    if (!s.order && near(s, at, 1.6) && !claim) return false;
    const path = via ? [int(via), int(at)] : [int(at)], cmd = { type: 'move', squad: s.id, path, mode };
    if (claim) cmd.claim = claim;
    want(w, cmd, () => { j.sig = sig; j.at = t; });
    return true;
  }
  function back(w, s, why) {
    if (s.aboard || s.state === 'retreat' || s.state === 'rout' || s.state === 'sling' || s.asleep) return false;
    const j = job(s); if (j.sig === 'back' && t - j.at < 100) return false;
    want(w, { type: 'retreat', squad: s.id }, () => { j.sig = 'back'; j.at = t; j.hold = t + 160; j.why = why; });
    return true;
  }

  // ------------------------------------------------------------ abilities: the good moment
  const bodies = (owner) => V.units.filter((u) => (u.owner === p) === (owner === p) && u.type !== 'scout');
  function bestSpot(from, range, rad, list, lead = 0, melee = false) { // the circle that catches the most of them
    let best = null, bn = 0;
    for (const a of list) {
      const f = foes.get(a.squad), x = a.x + (f ? f.vx * lead : 0), y = a.y + (f ? f.vy * lead : 0), c = { x, y };
      if (!near(from, c, range)) continue;
      let n = 0;
      for (const b of list) { const g = foes.get(b.squad), k = { x: b.x + (g ? g.vx * lead : 0), y: b.y + (g ? g.vy * lead : 0) }; if (near(k, c, rad - 0.2)) n += UNITS[b.type].hp > 1500 ? 2.5 : UNITS[b.type].hp > 800 ? 1.3 : 1; }
      if (n > bn) { bn = n; best = c; }
    }
    return best && { ...int(best), n: bn };
  }
  function cast(w, s, at) {
    const j = job(s); if (t - (j.cast || -99) < 40) return;
    if (L.sloppy && rnd() < L.sloppy) { j.cast = t; return; }
    const c = { type: 'ability', squad: s.id }; if (at) { c.x = at.x; c.y = at.y; } want(w, c, () => { j.cast = t; });
  }
  function abilities() {
    if (!can('abilities')) return;
    const them = bodies(1 - p), us = bodies(p);
    for (const s of live) {
      if (s.cd > 0 || !s.linked || s.state === 'rout' || s.state === 'regroup' || s.state === 'sling' || s.aboard || no.has(UNITS[s.unit].ability)) continue;
      const id = UNITS[s.unit].ability, A = ABILITIES[id], fight = s.state === 'fight', reach = (A.range || 0) / C, rad = (A.r || 0) / C;
      const close = them.filter((u) => near(u, s, Math.max(3, rad + 0.5)));
      switch (id) {
        case 'brace': if (fight && close.length >= 3 && s.hp < s.hpMax * 0.9) cast(92, s); break;
        case 'rage': if (fight && close.length >= 3 && s.hp > s.hpMax * 0.3) cast(92, s); break;
        case 'volley': case 'scorch': { const b = bestSpot(s, reach, rad, them, 14); if (b && b.n >= 3.4) cast(93, s, b); break; }
        case 'vortex': {
          if (raid && raid.k === s.id) break;
          const b = bestSpot(s, reach + 0.5, rad, them, 16); // better once somebody holds them: half run away otherwise
          if (b && (b.n >= 8 || (b.n >= 5 && ourStr(b, 7) > 100))) cast(96, s, b); break;
        }
        case 'jet': { const b = bestSpot(s, reach, rad, them); if (b && b.n >= 4) cast(90, s, b); break; }
        case 'pin': { const b = bestSpot(s, reach, rad, them, 10); if (b && b.n >= 4 && (fight || s.state === 'retreat')) cast(91, s, b); break; }
        case 'surge': if (!s.cargo && ((fight && close.length === 0 && them.some((u) => cls(u.type) === 'ranged' && near(u, s, 7))) || (s.state === 'retreat' && them.some((u) => near(u, s, 6))))) cast(88, s); break;
        case 'dash': {
          const b = nearest(s, them.filter((u) => cls(u.type) === 'ranged' || cls(u.type) === 'siege' || cls(u.type) === 'special'));
          if (b && near(b, s, 7) && !near(b, s, 3) && s.state !== 'retreat') cast(89, s, int(b));
          else if (s.state === 'retreat' && them.some((u) => near(u, s, 5))) { const d = dist(s, home) || 1; cast(89, s, int({ x: s.x + (home.x - s.x) * 6 / d, y: s.y + (home.y - s.y) * 6 / d })); }
          break;
        }
        case 'flash': {
          const n = them.filter((u) => near(u, s, 2.4)).length, w = theirs.find((q) => q.miners > 0 && near(q, s, 3));
          if (s.n >= 5 && (n >= 5 || (n >= 3 && s.hp < s.hpMax * 0.45))) cast(91, s); else if (w && s.n >= 4 && w.miners >= 3) cast(80, s); break;
        }
        case 'kindle': {
          const n = them.filter((u) => near(u, s, 3.3)).length, w = V.structures.find((q) => q.owner === 1 - p && q.kind !== 'core' && q.hp > 0 && q.kind !== 'gate' && q.kind !== 'centre' && near(q, s, 3.2));
          if (n >= 6 || (n >= 2 && s.hp < s.hpMax * 0.35) || (w && n >= 3) || (fight && s.hp < s.hpMax * 0.18)) cast(93, s); break;
        }
        case 'strip': { let v = 0; for (const d of deaths) if (t - d.t < 1100 && near(d, s, 4.8)) v += d.v; if (v >= 90) { cast(70, s); if (wish.length && wish[wish.length - 1].cmd.squad === s.id) for (let i = deaths.length - 1; i >= 0; i--) if (near(deaths[i], s, 4.8)) deaths.splice(i, 1); } break; }
        case 'mend': {
          let miss = 0; for (const f of live) if (near(f, s, 4.5) && !f.aboard) { const full = f.hpMax / f.max * f.n; miss += Math.min(full - f.hp, full * 0.28); }
          if (miss > 1500) cast(94, s); break;
        }
        case 'toll': { const n = them.filter((u) => near(u, s, 5.6)).length; if (n >= 6) cast(92, s); break; }
        case 'root': { // a node at the front: link, refill and a landing place for the sling
          const covered = V.links.some((q) => q.id !== (s.rooted ? -1 : 0) && near(q, s, q.r / C - 4));
          if (!s.rooted && !fight && !s.order && !covered && dist(s, home) > 18 && !them.some((u) => near(u, s, 10))) cast(60, s); break;
        }
      }
    }
  }
  function factionTricks() {
    if (!L.tricks || !can('faction')) return;
    const A = me.abilities, them = bodies(1 - p), fighting = live.filter((s) => s.state === 'fight');
    if (faction === 'ebb') {
      const T = V.tide;
      if (A[0].ready && !no.has('earlyTide') && T.phase === 'ebb' && T.ticksLeft > 420 && (fighting.length >= 2 || (army.state === 'go' && t > 3000 && live.length >= 4))) want(75, { type: 'faction', slot: 0 });
      if (A[1].ready && !no.has('fallBack') && army.flee === t) want(97, { type: 'faction', slot: 1 });
      // one order kept for the turn: come home before the link shrinks, or march when the river rises
      if (!no.has('tideOrder')) for (const s of live) {
        if (s.tideOrder || s.aboard || T.ticksLeft > 220 || T.ticksLeft < 20 || (raid && (raid.f === s.id || raid.k === s.id))) continue;
        const tg = army.target && V.structures.find((q) => q.id === army.target);
        if (T.phase === 'ebb' && tg && army.state === 'gather' && st.tide && mine.length >= 3 && job(s).role === 'army') { want(58, { type: 'tideOrder', squad: s.id, order: { type: 'move', path: [int(tg)], mode: 'attack' } }); break; }
        if (T.phase === 'flood' && !s.linked === false && army.state === 'go' && !home.near && fighting.length === 0 && s.hp < s.hpMax * 0.5) { want(50, { type: 'tideOrder', squad: s.id, order: { type: 'retreat' } }); break; }
      }
    }
    if (faction === 'wane') {
      if (A[0].ready && !no.has('burnDown')) {
        const slots = mine.length + me.training.length < ECON.maxSquads, room = me.power + UNITS.tinder.power <= me.cap + ECON.overCap;
        // whatever is about to fall is worth more as ash
        const lost = own.filter((s) => s.kind !== 'core' && s.done && (s.hp < s.hpMax * 0.45 || (s.kind === 'well' && s.miners === 0)) && foeStr(s, 8) > ourStr(s, 9) * 1.2 && foeStr(s, 8, null, 60) > 40)[0];
        const old = !lost && st.burnRich && t > 2400 ? own.filter((s) => s.kind === 'well' && s.done && s.main < 0 && s.timers.stop > 0)[0] || (t > 7200 ? own.filter((s) => s.kind === 'well' && s.done && s.main < 0)[0] : null) : !lost && t > 9000 ? own.filter((s) => s.kind === 'well' && s.done)[0] : null;
        const x = lost || old; if (x) want(lost ? 90 : 52, { type: 'faction', slot: 0, target: x.id, choice: slots && room && (lost || t > 7800) ? 'troops' : 'cash' });
      }
      if (A[1].ready && !no.has('sacrifice') && mine.length >= 3) {
        const weak = fighting.filter((s) => s.linked && s.hp < s.hpMax * 0.28 && !s.cargo).sort((a, b) => a.hp - b.hp)[0];
        const strong = weak && fighting.filter((s) => s !== weak && s.linked && s.hp > s.hpMax * 0.5 && near(s, weak, 9)).sort((a, b) => strOf(b) - strOf(a))[0];
        if (strong) want(94, { type: 'faction', slot: 1, squad: weak.id, target: strong.id });
      }
    }
    if (faction === 'chord') {
      const joined = new Set([home.id]); // on the cables, not merely in link
      for (let grow = true; grow;) { grow = false; for (const l of V.lines) if (l.owner === p && !l.cut && joined.has(l.a) !== joined.has(l.b)) { joined.add(l.a); joined.add(l.b); grow = true; } }
      const nodes = own.filter((s) => joined.has(s.id) && s.done && (s.kind === 'well' || s.kind === 'relay' || s.kind === 'core'));
      if (A[1].ready && !no.has('overload')) {
        let b = null, bn = 5; for (const n of nodes) { if (n.kind === 'core' || n.squad) continue; const k = them.filter((u) => near(u, n, 7.5)).length; if (k > bn) { bn = k; b = n; } }
        if (b && t - (bad.get('faction') || -99) > 60) want(91, { type: 'faction', slot: 1, target: b.id });
      }
      if (A[0].ready && !no.has('sling')) { // reinforce the node where it matters
        let b = null, bv = 0;
        for (const n of nodes) { const f = foeStr(n, 9, null, 60), m = ourStr(n, 9); if (f < 60 || near(n, home, 3) && f < 200) continue; const v = (n.kind === 'core' ? 80 : 40) + f; if (m > f * 1.6 || v <= bv) continue; bv = v; b = { n, f, m }; }
        if (b) {
          const s = live.filter((q) => q.linked && !q.aboard && q.state !== 'fight' && q.state !== 'rout' && !near(q, b.n, 14) && q.hp > q.hpMax * 0.6 && nodes.some((n) => near(n, q, 5))).sort((x, y) => strOf(y) * edge(y, b.n, 9) - strOf(x) * edge(x, b.n, 9))[0];
          if (s && (b.m + strOf(s)) > b.f * 0.7) want(89, { type: 'faction', slot: 0, squad: s.id, target: b.n.id }, () => { const j = job(s); j.sig = 'sling'; j.at = t; });
        }
      }
      if (!no.has('cutLine') && level === 3 && fighting.length >= 2) for (const n of nodes) { // cut our own last line at the right moment: six seconds of fury
        if (n.kind === 'core') continue; const ls = V.lines.filter((l) => l.owner === p && !l.cut && (l.a === n.id || l.b === n.id)); if (ls.length !== 1) continue;
        const here = fighting.filter((s) => s.linked && near(s, n, n.r / C) && !nodes.some((m) => m !== n && near(m, s, m.r / C))); if (here.length >= 2) { want(78, { type: 'cutLine', line: ls[0].id }); break; }
      }
    }
  }

  // ------------------------------------------------------------ the star's flare lands twenty seconds from now
  function strike() {
    if (!me.strike || !me.strike.ready || !can('strike') || rnd() > 0.02 + L.strike * 0.3) return;
    let best = null, bv = 55; const put = (x, y, v) => { const q = { x, y }; if (v > bv && ourStr(q, 5) < 60 && !own.some((s) => s.kind !== 'core' && near(s, q, 4))) { bv = v; best = int(q); } };
    for (const f of foes.values()) { // squads that have stood still for a while tend to go on doing it
      const age = t - f.seen; if (age > 100) continue;
      const calm = f.seen - f.still; if (calm > 160 && f.state !== 'fight') put(f.x, f.y, foeStr(f, 3.2) * 0.45 * Math.min(1.4, calm / 300));
      if (Math.abs(f.vx) + Math.abs(f.vy) > 20) { const sp = Math.sqrt(f.vx * f.vx + f.vy * f.vy); // on the march: which of our places do they reach just then
        for (const s of own.concat(V.structures.filter((q) => q.kind === 'gate' || q.kind === 'centre'))) { const d = dist(f, s) * C, eta = d / (sp || 1); if (eta < 200 || eta > 420) continue; const dot = (f.vx * (s.x - f.x) + f.vy * (s.y - f.y)) / (sp * d); if (dot > 0.9) put(s.x - (s.x - f.x) * 3.6 * C / d, s.y - (s.y - f.y) * 3.6 * C / d, foeStr(f, 4) * 0.35); } }
    }
    if (t > END.start - 400) for (const g of V.structures) if ((g.kind === 'gate' || g.kind === 'centre') && (g.fight || foeStr(g, 5) > 100)) put(g.x, g.y, 70 + foeStr(g, 5) * 0.3);
    for (const w of theirs) if (w.miners > 0 && !w.timers.stop) put(w.x, w.y, 58 + (w.main >= 0 ? 12 : 0) + foeStr(w, 3) * 0.3); // tugs never leave
    if (best) want(66, { type: 'strike', x: best.x, y: best.y });
  }

  // ------------------------------------------------------------ money
  const answer = (u) => { let a = 0, b = 0; for (const f of foes.values()) { a += strOf(f) * tri(u, f.unit); b += strOf(f); } return b ? a / b * L.counter : 0; }; // how well this unit suits what they field
  function pickUnit() {
    if (st.only) return st.only;
    const have = {}; let n = 0; for (const s of mine) { have[s.unit] = (have[s.unit] || 0) + 1; n++; } for (const q of me.training) { have[q.unit] = (have[q.unit] || 0) + 1; n++; }
    for (const q of me.rebuild ? me.rebuild.list : []) { have[q.unit] = (have[q.unit] || 0) + 1; n++; }
    if (st.open && opened < st.open.length && t < 3000 && answer(st.open[opened]) > -0.6) return st.open[opened];
    let tot = 0; for (const u in st.mix) tot += st.mix[u];
    let best = null, bv = -INF;
    for (const u of ROSTER[faction]) {
      const w = st.mix[u] || 0; if (!w) continue;
      let v = w / tot - (have[u] || 0) / Math.max(5, n + 1) + rnd() * 0.06, a = 0, b = 0;
      for (const f of foes.values()) { a += strOf(f) * tri(u, f.unit); b += strOf(f); }
      if (b) v += (no.has('ctr') ? 0.35 : 0.8) * L.counter * a / b;
      if (v > bv) { bv = v; best = u; }
    }
    return best;
  }
  function wellsWanted() { const k = t < 1200 ? 0 : t < 3000 ? 1 : t < 5400 ? 2 : 3; return Math.max(1, Math.round(st.wells[k] * L.expand)); }
  const soft = (s) => (cls(s.unit) === 'special' ? 1 : 0); // casters fight with their trick, not with their level: line squads first
  const them60 = (s) => foeStr(s, 10, null, 80) > 0 || t - (bad.get('repair') || -999) < 60;
  function money() {
    const P = me.purse, q = (lane) => me.queue.filter((x) => x.lane === lane).length;
    const held = own.filter((s) => s.kind === 'well').length, free = wells.filter((w) => w.owner < 0 && w.state !== 'burnt' && foeStr(w, 8) < 60);
    const slots = mine.length + me.training.length + (me.rebuild ? me.rebuild.list.length : 0), danger = foeStr(home, 14) > 80;
    // two forks
    const fork = st.tech ? (!me.tech[0] ? 0 : !me.tech[1] ? 1 : -1) : -1;
    const forkOpen = fork >= 0 && t >= Math.max(TECH.open[fork], st.techAt[fork]) && t < 8600;
    const lane = danger ? 'army' : t > 9000 ? 'army' : held < wellsWanted() && free.length && P.expand < ECON.claim * 1.2 ? 'expand' : forkOpen && P.tech < TECH.cost[fork] && slots >= 3 ? 'tech' : slots >= 5 && me.power > me.cap - 60 && P.army > 250 && fork >= 0 && t > TECH.open[fork] - 600 ? 'tech' : 'army';
    if (lane !== me.priority && t - lastSaw > 100) want(lane === 'expand' && t < 1200 ? 99 : 64, { type: 'priority', lane }, () => { lastSaw = t; });
    if (forkOpen && P.tech >= TECH.cost[fork] && !q('tech')) { const c = TECH.forks[faction][fork], id = c.includes(st.tech[fork]) ? st.tech[fork] : c[Math.floor(rnd() * 2)]; want(68, { type: 'tech', fork, choice: id }); }
    if (!q('army')) {
      if (slots < (t > 7200 ? L.slots2 : L.slots || 9) && slots < ECON.maxSquads || (!L.slots && slots < ECON.maxSquads)) { const u = pickUnit(); if (u && (me.troops === undefined ? P.army : me.troops) >= UNITS[u].power && me.power + UNITS[u].power <= me.cap) want(danger ? 90 : 79, { type: 'buy', unit: u }, () => { opened++; }); }
      const full = slots >= ECON.maxSquads || (me.power + 120 > me.cap && P.army > 140);
      const thin = slots < 3 && t < 2400 && !live.some((x) => cls(x.unit) === 'ranged' || cls(x.unit) === 'heavy'); // a transport and a caster are no army: save for a line first
      if (full && !thin && t >= L.upAt && !no.has('upgrade')) {
        const s = live.filter((x) => x.linked && x.level < 3 && !x.aboard && x.n >= x.max * 0.6 && P.army >= ECON.upgrade[x.level - 1] + 25 && me.power + UNITS[x.unit].power / 2 <= me.cap).sort((a, b) => (Math.abs(answer(a.unit) - answer(b.unit)) > 0.5 ? answer(b.unit) - answer(a.unit) : 0) || soft(a) - soft(b) || a.level - b.level || (st.mix[b.unit] || 0) - (st.mix[a.unit] || 0) || a.id - b.id)[0];
        if (s) want(65, { type: 'upgrade', squad: s.id });
      }
      if (me.late && me.late.on && level > 1 && t > 6000) { // nothing left to recruit: hulls back first, then levels beyond the cap
        const k = me.late.pct / 100, h = live.filter((x) => x.linked && !x.aboard && x.state !== 'fight' && x.hp < x.hpMax * 0.7 && !them60(x)).map((x) => ({ x, c: Math.max(20, UNITS[x.unit].power * LEVEL.power[x.level - 1] / 100 * (1 - x.hp / x.hpMax)) * k + 4 })).filter((q) => P.army >= q.c).sort((a, b) => b.c - a.c)[0];
        if (h) want(67, { type: 'repair', squad: h.x.id });
        else if (k < 2.6) { const u = live.filter((x) => x.linked && x.level < 3 && x.n >= x.max * 0.7 && P.army >= me.late.level[x.level - 1] + 30).sort((a, b) => answer(b.unit) - answer(a.unit) || a.id - b.id)[0]; if (u) want(66, { type: 'upgrade', squad: u.id }); }
      }
    }
    if (st.relayBurn && me.abilities[0].ready) { const x = own.filter((s) => s.kind === 'relay' && s.done).sort((a, b) => q2(a, home) - q2(b, home))[0]; if (x) want(75, { type: 'faction', slot: 0, target: x.id, choice: 'cash' }); }
    // stranded out there: light a beacon on the spot, then the whole army hears us again
    if (P.expand >= ECON.relay && level > 1 && !no.has('beacon') && t - lastBeacon > 260 && own.filter((s) => s.kind === 'relay' && !s.squad).length < ECON.relayMax && !st.turtle) {
      const net = V.links.filter((l) => !l.flag), out = live.filter((s) => !s.aboard && s.state !== 'fight' && s.state !== 'rout' && s.state !== 'burn' && !net.some((l) => near(l, s, l.r / C - 1)) && dist(s, home) > 14 && dist(s, foeHome) > 12 && foeStr(s, 9, null, 100) < 40 && (job(s).role === 'army' || job(s).role === 'gate') && !(raid && (raid.f === s.id || raid.k === s.id)) && (faction !== 'chord' || net.some((l) => near(l, s, 18))));
      const at = out.map((s) => ({ s, k: out.filter((q) => near(q, s, 7)).length })).sort((a, b) => b.k - a.k || a.s.id - b.s.id)[0];
      if (at && (at.k > 1 || !at.s.linked)) want(77, { type: 'buildRelay', squad: at.s.id }, () => { lastBeacon = lastRelay = t; });
    }
    // relays: a bridge to the next goal
    const mineR = own.filter((s) => s.kind === 'relay' && !s.squad).length, bare = mineR < 2 && !no.has('bare');
    const cost = ECON.relay + (!bare && held < wellsWanted() && free.length ? ECON.claim : 0);
    if (P.expand >= cost && t - lastRelay > (st.relayBurn ? 60 : bare ? 200 : 500) && mineR < Math.min(ECON.relayMax, 2 + st.relays) && !q('expand') && t > 900) {
      const goal = (army.target && V.structures.find((s) => s.id === army.target)) || foeHome; let best = null, bv = -INF;
      const spots = map ? map.relays.concat(map.gates.map((g) => ({ x: g.x + (home.x < g.x ? -3 : 3) * C, y: g.y }))) : []; const f = V.links.slice().sort((a, b) => q2(a, goal) - q2(b, goal))[0];
      if (f) { const d = dist(f, goal) || 1, k = Math.min(d - 6, f.r / C + 1); if (k > 4) spots.push({ x: f.x + (goal.x - f.x) * k / d, y: f.y + (goal.y - f.y) * k / d }); }
      for (const c of spots) {
        if (V.structures.some((s) => s.owner !== 1 - p && s.kind !== 'gate' && s.kind !== 'centre' && near(s, c, 4.3)) || foeStr(c, 10) > 0 || !V.links.some((l) => near(l, c, faction === 'chord' ? 18 : l.r / C + 1.6)) || me.relayAgain.some((a) => near(a, c, 3.2))) continue;
        const v = -dist(c, goal) - 0.4 * dist(c, home); if (v > bv) { bv = v; best = c; }
      }
      if (best) want(bare ? 78 : 54, { type: 'buildRelay', ...int(best) }, () => { lastRelay = t; });
    }
  }

  // ------------------------------------------------------------ eyes
  function scouting() {
    if (me.scout.state === 'dead' || (me.scout.state === 'out' && (me.scout.x !== me.scout.tx || me.scout.y !== me.scout.ty)) || t < 200 || rnd() > 0.15) return;
    const look = V.structures.filter((s) => s.kind !== 'core' && s.owner !== p && s.kind !== 'relay').map((s) => ({ s, v: Math.min(1200, t - Math.max(0, s.seen === t && (s.kind === 'gate' || s.kind === 'centre') ? t - 500 : s.seen)) - dist(s, me.scout.state === 'out' ? me.scout : home) * 9 + (army.target === s.id ? 700 : 0) - (near(s, foeHome, 11) ? 500 : 0) })).sort((a, b) => b.v - a.v)[0];
    if (look) { const s = look.s, d = dist(s, home) || 1; want(40, { type: 'scout', ...int({ x: s.x + (home.x - s.x) * 5 / d, y: s.y + (home.y - s.y) * 5 / d }) }); }
  }

  // ------------------------------------------------------------ marching
  const free = (s) => !s.aboard && !(raid && (raid.f === s.id || raid.k === s.id || raid.s === s.id)) && s.state !== 'rout' && job(s).hold < t;
  function defend() {
    const late = t > END.start - 500 && !no.has('hold'), posts = late ? V.structures.filter((s) => (s.kind === 'gate' || s.kind === 'centre') && s.owner === p) : [];
    const list = own.concat(posts).map((s) => ({ s, f: foeStr(s, s.kind === 'core' ? 13 : 9, null, 60) })).filter((q) => q.f > 25).map((q) => ({ ...q, v: (q.s.kind === 'core' ? 3 : q.s.kind === 'gate' ? 2.4 : q.s.kind === 'centre' ? 1.6 : q.s.main >= 0 ? 1.8 : q.s.kind === 'well' ? 1.2 : q.s.kind === 'tech' ? 1.4 : 0.8) * (q.s.hp < q.s.hpMax * 0.4 && q.s.kind !== 'core' ? 0.8 : 1) })).sort((a, b) => b.v - a.v || a.s.id - b.s.id);
    const taken = new Set();
    for (const { s: h, f, v } of list.slice(0, 2)) {
      const foe = nearest(h, [...foes.values()].filter((e) => t - e.seen < 60)); if (!foe) continue;
      const can2 = live.filter((s) => free(s) && !taken.has(s.id) && !shut(s, h) && (h.kind === 'core' || dist(s, h) < (army.state === 'go' ? 20 : 34))).map((s) => ({ s, d: dist(s, foe) / (UNITS[s.unit].speed / 26) - 14 * tri(s.unit, foe.unit) })).sort((a, b) => a.d - b.d);
      let sum = 0; const team = []; for (const { s } of can2) { if (sum > f * 1.5) break; sum += strOf(s) * edge(s, foe, 5); team.push(s); }
      if (sum < f * (h.kind === 'core' ? 0 : no.has('mass') ? 0.7 : 0.95)) continue; // too late or too few: do not feed them one by one
      for (const s of team) { taken.add(s.id); const j = job(s); j.role = 'defend'; j.till = t + 60; if (s.state !== 'fight') go(82 + v, s, { x: (foe.x * 2 + h.x) / 3, y: (foe.y * 2 + h.y) / 3 }, { id: 'def' + h.id + ':' + Math.round(foe.x / 1500) + ',' + Math.round(foe.y / 1500), again: 160 }); }
    }
  }
  function survive() { // leave the fights that are being lost
    if (st.flee <= 0 || !can('retreat') || L.sloppy > 0.5) return;
    const hot = live.filter((s) => s.state === 'fight' && s.linked && !(raid && raid.f && (raid.f === s.id || raid.k === s.id)));
    for (const s of hot) {
      const f = foeStr(s, 8, null, 40), m = ourStr(s, 8); if (!f) continue;
      const homeFight = near(s, home, 9), late = t > END.start - 200;
      if (!homeFight && m / f < st.flee * (late ? 0.7 : 1) && ![...foes.values()].some((e) => t - e.seen < 40 && cls(e.unit) === 'fast' && near(e, s, 4) && UNITS[s.unit].speed < UNITS[e.unit].speed && hot.length < 2)) {
        army.flee = t; if (back(95, s, 'losing')) { if (army.state === 'go' && job(s).role === 'army') { army.state = 'gather'; army.until = t + 240; } }
      } else if (s.hp < s.hpMax * 0.28 && !homeFight && m / f < 2.5) back(86, s, 'hurt');
      else if (s.shaking && me.focus > 400 && m > f * 0.9 && level > 1) want(87, { type: 'steady', squad: s.id });
    }
  }
  function focus() { // each squad on the enemy it is made for; the weakest first
    if (!L.counter || !can('focus')) return;
    for (const s of live) {
      if (s.state !== 'fight' || !s.linked || s.rooted) continue;
      const j = job(s); if (t - (j.foc || -99) < 90) continue;
      const reach = Math.max(4.5, UNITS[s.unit].range / C + 1.5); let best = null, bv = -9, cur = -9, n = 0;
      for (const f of foes.values()) {
        if (t - f.seen > 12 || !near(f, s, reach)) continue; n++;
        const v = tri(s.unit, f.unit) + 1.2 * (1 - f.hp / f.hpMax) + (cls(f.unit) === 'special' || cls(f.unit) === 'siege' ? 0.3 : 0) - dist(f, s) * 0.12;
        if (f.id === s.focus) cur = v; if (v > bv) { bv = v; best = f; }
      }
      if (n >= 2 && best.id !== s.focus && bv > cur + 0.5) want(80, { type: 'focusFire', squad: s.id, target: best.id }, () => { j.foc = t; j.sig = ''; });
    }
  }
  function wedge() { // heavies holding a post against a gun line: wedged in, they hardly feel fire from afar
    if (level < 2 || no.has('wedge')) return;
    for (const s of live) {
      if (cls(s.unit) !== 'heavy' || !s.linked || s.order || s.keep || s.rooted || s.state === 'rout' || t - (job(s).keep || -999) < 200 || !own.some((q) => near(q, s, 5)) && !V.structures.some((q) => (q.kind === 'gate' || q.kind === 'centre') && near(q, s, 4))) continue;
      let far = 0, all = 0, close = 0; for (const f of foes.values()) if (t - f.seen < 40 && near(f, s, 9)) { const v = strOf(f); all += v; if (cls(f.unit) === 'ranged' || cls(f.unit) === 'siege') far += v; if (near(f, s, 3.5)) close += v; }
      if (all > 60 && far > all * 0.65 && close < 40) want(88, { type: 'keep', squad: s.id, on: true }, () => { const j = job(s); j.keep = t; j.hold = t + 160; j.sig = 'keep'; });
    }
  }
  function lostOnes() { // a courier home for those who are being ground down out there
    if (level < 2 || no.has('lost') || st.flee <= 0 || t > END.start - 600) return;
    for (const s of live) if (!s.linked && t - job(s).at > 130 && s.state === 'fight' && t - s.lastSeen.tick < 100 && s.hp < s.hpMax * 0.4) want(71, { type: 'retreat', squad: s.id }, () => { const j = job(s); j.sig = 'back'; j.at = t; });
  }
  function claims() {
    for (const s of mine) { const j = job(s); if (j.role === 'claim' && (!wells.some((w) => w.id === j.well && w.owner < 0) || t - j.at > 1200)) { j.role = ''; j.sig = ''; } }
    const held = own.filter((s) => s.kind === 'well').length + me.queue.filter((q) => q.type === 'claim').length; let need = wellsWanted() - held; if (me.purse.expand >= 100 && level > 1 && !st.turtle && t < 8400) need = Math.max(need, 1);
    if (need <= 0 || (st.rush && t > 2400)) return;
    const busy = new Set(); let n = 0; for (const s of live) { const j = job(s); if (j.role === 'claim') { { busy.add(j.well); n++; if (near(s, { x: j.wx, y: j.wy }, 5) && me.purse.expand >= ECON.claim && s.linked && t - (j.ask || 0) > 100 && !me.queue.some((q) => q.well === j.well)) want(84, { type: 'claim', well: j.well }, () => { j.ask = t; }); else if (!s.order && s.state !== 'fight') go(76, s, { x: j.wx, y: j.wy }, { claim: j.well, id: 'cl' + j.well, again: 500 }); } } }
    if (n >= Math.min(need, me.purse.expand >= 100 || t < 900 ? 2 : 1)) return;
    if (me.purse.expand < 25 && t > 600) return;
    let best = null, bv = -INF;
    for (const w of wells) {
      if (w.owner >= 0 || busy.has(w.id) || w.state === 'burnt') continue;
      const risk = Math.max(foeStr(w, 10, null, 500), grave(w, 11)); if (st.leash && dist(w, home) > 26) continue;
      for (const s of live) { if (!free(s) || job(s).role === 'claim' || job(s).till > t || s.state === 'fight' || s.cargo || shut(s, w)) continue; if (risk > strOf(s) * 0.8) continue; const v = -dist(s, w) * 1.0 - dist(w, home) * 0.9 + dist(w, foeHome) * 0.35 + (w.low ? 0 : 2) + (cls(s.unit) === 'fast' ? 5 : 0) - (raid === null && cls(s.unit) === 'special' ? 4 : 0); if (v > bv) { bv = v; best = { s, w }; } }
    }
    if (best) { const { s, w } = best, j = job(s); if (go(83, s, w, { claim: w.id, id: 'cl' + w.id, again: 600 })) { j.role = 'claim'; j.well = w.id; j.wx = w.x; j.wy = w.y; j.at = t; } }
  }
  function raids() {
    const pairOk = faction === 'ebb' && can('drop'), F = raid && raid.f ? mine.find((s) => s.id === raid.f) : null, K = raid && raid.k ? mine.find((s) => s.id === raid.k) : null, S1 = raid && raid.s ? mine.find((s) => s.id === raid.s) : null;
    if (raid) {
      const w = V.structures.find((s) => s.id === raid.w);
      if (t > raid.until || (raid.f ? !F || !K : !S1) || !w) { raid = null; return; }
      if (raid.f) {
        if (raid.step === 0) { if (F.cargo) raid.step = 1; else if (F.linked && K.linked && t - (raid.at || -99) > 200) want(86, { type: 'pickup', transport: F.id, squad: K.id, home: false }, () => { if (raid) raid.at = t; }); }
        else if (raid.step === 1) { // aim first, then go: once landed there may be no link
          if (!F.cargo) { if (raid.a2) { raid.step = 2; raid.t2 = t; } else raid = null; return; }
          const x = w.x + Math.sign(home.x - w.x) * 2.4 * C, y = w.y;
          // go along yourself: only the flag's own circle reaches that far, and leaving takes one tap
          const fl = me.flag; if (fl && fl.on !== false && fl.squad !== F.id && !no.has('flag') && level > 1) { if (!fl.movingUntil && F.linked && t - (raid.a0 || -999) > 100) want(89, { type: 'flag', squad: F.id }, () => { if (raid) raid.a0 = t; lastFlag = t; }); if (t < (raid.t0 || (raid.t0 = t)) + 200) return; }
          if (t - (raid.a1 || -99) > 80 && !K.landCast) want(88, { type: 'ability', squad: K.id, ...int(w) }, () => { if (raid) raid.a1 = t; });
          else if (K.landCast && t - (raid.a2 || -99) > 160 && (!F.order || F.order.type !== 'land') && !F.courier) want(87, { type: 'land', transport: F.id, ...int({ x, y }) }, () => { if (raid) raid.a2 = t; });
          if (F.linked && foeStr(w, 7, null, 60) > 260 && F.order && F.order.type === 'land') { back(85, F, 'guarded'); raid.until = t + 100; }
        } else if (raid.step === 2) { raid.step = 3; raid.t2 = t; }
        else if (raid.step === 3) { if (F.cargo) { raid = null; return; } if (t - raid.t2 > 24 && !F.courier && t - (raid.a3 || -99) > 120) want(98, { type: 'pickup', transport: F.id, squad: K.id }, () => { if (raid) { raid.a3 = t; raid.until = Math.min(raid.until, t + 300); } }); }
        return;
      }
      if (raid.step === 0) { go(73, S1, w, { id: 'raid' + w.id, again: 500, mode: 'attack' }); if (near(S1, w, 5)) { raid.step = 1; raid.t1 = t; } if (S1.linked && foeStr(w, 7, S1.unit, 60) > strOf(S1) * 1.1) { back(85, S1, 'guarded'); raid = null; } }
      else if (w.miners === 0 || t - raid.t1 > 260 || (S1.linked && foeStr(S1, 8, S1.unit, 40) > strOf(S1))) { if (S1.linked) back(84, S1, 'done'); else go(84, S1, front, { mode: 'move' }); raid = null; }
      return;
    }
    if (!can('raids') || !L.raid || !st.raid || t < 1100 || rnd() > 0.06 * st.raid * L.raid || foeStr(home, 14) > 60) return;
    const prey = theirs.filter((w) => w.miners > 0 && !w.timers.stop && t - (raided.get(w.id) || -9999) > 1300 && !(st.leash && dist(w, home) > 26)).map((w) => ({ w, v: 20 + (w.main >= 0 ? 8 : 0) - foeStr(w, 9, null, 400) * 0.25 - dist(w, front) * 0.35 - (near(w, foeHome, 9) ? 12 : 0) })).sort((a, b) => b.v - a.v)[0];
    if (!prey || prey.v < (pairOk ? -22 : 0)) return;
    if (pairOk) {
      const f = live.find((s) => s.unit === 'ferry' && s.linked && !s.cargo && free(s) && s.state !== 'fight' && s.hp > s.hpMax * 0.5), k = live.find((s) => s.unit === 'caller' && s.linked && free(s) && s.state !== 'fight' && s.cd < 300 && s.hp > s.hpMax * 0.4);
      if (f && k && near(f, k, 22)) { raid = { f: f.id, k: k.id, w: prey.w.id, step: 0, until: t + 1500 }; return; }
    }
    if (mine.length < 3 || prey.v < 0) return;
    const s = live.filter((q) => q.linked && free(q) && cls(q.unit) === 'fast' && !q.cargo && q.state !== 'fight' && q.hp > q.hpMax * 0.6)[0];
    if (s) raid = { s: s.id, w: prey.w.id, step: 0, until: t + 1200 };
  }
  function targetValue(x, my) {
    if (live.length && live.filter((s) => shut(s, x)).length * 2 > live.length) return -INF; // the river is burning
    const g = st.goal, late = t > END.start - 900;
    let v = 0;
    if (x.kind === 'well') v = x.owner === 1 - p ? (x.miners > 0 ? 50 : 28) * (g.well || 1) : 0;
    else if (x.kind === 'relay') v = 26 * (g.relay || 1);
    else if (x.kind === 'tech') v = 42 * (g.tech || 1);
    else if (x.kind === 'gate') v = x.owner === p ? 0 : (late ? 120 : t > 6600 ? 45 : 6) * (g.gate || 1);
    else if (x.kind === 'centre') v = x.owner === p ? 0 : late ? 80 : 4;
    else if (x.kind === 'core') { let known = 0; for (const f of foes.values()) known += strOf(f) * (t - f.seen < 700 ? 1 : 0.5); v = (my > Math.max(known, me.power * 0.35) * 1.7 ? 130 : 12) * (g.core || 1) + (t > END.start ? 30 : 0) + (x.hp < x.hpMax * 0.4 ? 60 : 0); }
    if (!v) return -INF;
    const guard = foeStr(x, 11, null, 500) + (x.kind === 'core' || near(x, foeHome, 7) ? 110 : 0);
    const win = my / (guard + 40);
    return v * clamp((win - 0.7) * 1.4, -0.5, 1) - dist(x, live.length ? centreOf(live) : home) * 0.55 - (near(x, foeHome, 10) && x.kind !== 'core' ? 10 : 0) + (army.target === x.id ? 12 : 0);
  }
  const centreOf = (l) => { let x = 0, y = 0; for (const s of l) { x += s.x; y += s.y; } return { x: x / l.length, y: y / l.length }; };
  function march() {
    const lateBy = L.late === undefined ? 900 : L.late;
    const team = live.filter((s) => free(s) && (job(s).role !== 'claim') && !(job(s).till > t) && !(raid && raid.s === s.id)); for (const s of team) job(s).role = 'army';
    if (!team.length) return;
    if (st.rush) { for (const s of team) if (s.state !== 'fight' || t - job(s).at > 600) go(72, s, foeHome, { id: 'rush', again: 900 }); return; }
    const my = team.reduce((a, s) => a + strOf(s), 0), late = t > END.start - lateBy;
    if (st.turtle && !late) { for (const s of team) if (s.state !== 'fight') go(50, s, front, { id: 'front' }); return; }
    // ahead at the gates near the end: sit between them and let the other side come
    if (t > END.start - 200 && !no.has('hold')) {
      const G = V.structures.filter((s) => s.kind === 'gate'), lead = G.filter((g) => g.owner === p).length - G.filter((g) => g.owner === 1 - p).length, mid = V.structures.find((s) => s.kind === 'centre');
      let them = 0; for (const f of foes.values()) if (t - f.seen < 900) them += strOf(f);
      if (lead > 0 && mid && my < them * 1.5 + 60) { for (const s of team) if (s.state !== 'fight') go(60, s, mid, { id: 'mid', again: 500 }); army.state = 'gather'; army.target = mid.id; return; }
    }
    // gates are lightly held: whoever is fast takes the one the army is not going to
    if (late) {
      const gates = V.structures.filter((s) => (s.kind === 'gate' || s.kind === 'centre') && s.owner !== p && s.id !== army.target);
      for (const g of gates.sort((a, b) => (a.kind === 'centre') - (b.kind === 'centre') || dist(a, home) - dist(b, home))) { const s = team.filter((q) => job(q).role !== 'gate' && q.state !== 'fight').sort((a, b) => dist(a, g) / UNITS[a.unit].speed - dist(b, g) / UNITS[b.unit].speed)[0]; if (s && team.length > 2 && foeStr(g, 8, s.unit) < strOf(s) * 0.8) { go(81, s, g, { id: 'g' + g.id, again: 500 }); job(s).role = 'gate'; job(s).till = t + 80; break; } }
    }
    const goals = V.structures.filter((s) => s.owner !== p && (s.owner === 1 - p || s.kind === 'gate' || s.kind === 'centre') && !(st.leash && !V.links.some((l) => near(l, s, l.r / C + 2))));
    let best = null, bv = -INF; for (const x of goals) { const v = targetValue(x, my); if (v > bv) { bv = v; best = x; } }
    let foeAll = 0; for (const f of foes.values()) foeAll += strOf(f) * (t - f.seen < 900 ? 1 : 0.6); foeAll = Math.max(foeAll, Math.min(me.cap, me.power) * 0.62, no.has('guess') || t > 4200 ? 0 : foeGuess * 0.9);
    const bold = st.bold * L.bold, target = best && bv > 0 ? best : null;
    if (army.state === 'gather') {
      army.target = target ? target.id : null;
      const c = centreOf(team), spread = team.filter((s) => near(s, c, 9)).length / team.length, ready = my > foeAll * bold || late || (me.power > me.cap - 130 && team.length >= 4 && bold < 5);
      const fit = team.filter((s) => s.hp > s.hpMax * 0.6).length / team.length;
      const tideOk = !st.tide || !V.tide.live || V.tide.phase === 'flood' || V.tide.ticksLeft < 200 || late;
      if (target && t > Math.max(st.from, L.from) && t > army.until && ready && tideOk && (late || (team.length >= 2 && fit > 0.6 && (spread > 0.7 || t - army.since > 500)))) { army.state = 'go'; army.since = t; army.stage = t; army.ids = new Set(team.map((s) => s.id)); side = Math.floor(rnd() * 3); }
      else { for (const s of team) if (s.state !== 'fight') { const j = job(s); if (s.hp < s.hpMax * 0.5 && !V.links.some((l) => near(l, s, l.r / C - 1)) && s.linked) back(56, s, 'refill'); else go(52, s, front, { id: 'front' + front.id, again: 400 }); j.role = 'army'; } return; }
    }
    if (!target) { army.state = 'gather'; army.since = t; return; }
    if (army.target !== target.id && t - (army.sw || 0) > 100) { army.target = target.id; army.sw = t; }
    // who set out together fights together; the others collect at the front until they are worth sending
    let core = team.filter((s) => army.ids.has(s.id)); const rest = team.filter((s) => !army.ids.has(s.id));
    if (!core.length) { army.state = 'gather'; army.since = t; army.until = t + 60; return; }
    const cc = centreOf(core), restStr = rest.reduce((a, s) => a + strOf(s), 0);
    if (rest.length) { const rc = centreOf(rest); if (late || rest.length >= 2 && rest.every((s) => near(s, rc, 9)) || near(rc, cc, 12) || restStr > my * 0.5) for (const s of rest) army.ids.add(s.id); else for (const s of rest) if (s.state !== 'fight') go(52, s, front, { id: 'front' + front.id, again: 400 }); }
    core = team.filter((s) => army.ids.has(s.id));
    const x = V.structures.find((s) => s.id === army.target) || target, c = centreOf(core);
    if (!late && my - restStr < foeStr(x, 11, null, 300) * (no.has('care') ? 0.75 : 0.95) * bold) { army.state = 'gather'; army.since = t; army.until = t + 200; return; }
    // the column keeps together: the first wait for the last
    const guarded = foeStr(x, 11, null, 600) > 60 || x.kind === 'core', far = core.filter((s) => dist(s, x) > 11 && !near(s, c, 6)).length;
    if (army.goal !== x.id) { army.goal = x.id; army.stage = t; army.hit = false; }
    const dc = dist(c, x) || 1, sp = { x: x.x + (c.x - x.x) * 12 / dc, y: x.y + (c.y - x.y) * 12 / dc };
    if (!army.hit && (no.has('stage') || !guarded || core.length < 2 || dc < 10 || t - army.stage > 700 || (dc < 17 && !far))) army.hit = true;
    core.forEach((s, i) => {
      if (s.state === 'fight' && !(st.rush)) return;
      const d = dist(s, x);
      if (!army.hit && dc > 15) { if (d > 12 || !near(s, sp, 4)) go(61, s, sp, { id: 'st' + x.id, again: 400 }); return; }
      if (!army.hit) { if (d > 14) go(61, s, sp, { id: 'st' + x.id, again: 300 }); return; }
      let mode = 'attack', via;
      const out = !V.links.some((l) => near(l, x, l.r / C - 1));
      if (faction === 'wane' && can('burn') && !no.has('burnMode') && s.linked && out && d > 7 && d < 9 + 6 * st.burn && L.tricks && s.hp > s.hpMax * 0.6) mode = 'burn';
      if (L.tricks && mode === 'attack' && team.length >= 3 && i % 3 === 2 && side && d > 14 && s.linked && !no.has('flank')) { const a = side === 1 ? 1 : -1, dx = (x.x - c.x), dy = (x.y - c.y), l = Math.sqrt(dx * dx + dy * dy) || 1; via = { x: clamp(x.x - dx / l * 5 * C - a * dy / l * 9 * C, 2 * C, 94 * C), y: clamp(x.y - dy / l * 5 * C + a * dx / l * 9 * C, 2 * C, 52 * C) }; }
      if (x.kind === 'gate' || x.kind === 'centre' ? near(s, x, 2.5) : false) return;
      go(62, s, x, { id: 't' + x.id, mode, via, again: 700 });
    });
  }
  function stances() {
    if (level < 2) return;
    for (const s of live) {
      if (!s.linked || t - (job(s).st || -999) < 160) continue;
      const f = st.stance || (raid && raid.s === s.id ? 'preserve' : (cls(s.unit) === 'siege' && army.state === 'gather') || (!s.order && s.state !== 'fight' && flows(s)) ? 'hold' : !s.order && s.state !== 'fight' && s.stance === 'hold' && flows(s) ? 'hold' : 'skirmish');
      if (s.stance !== f) { want(f === 'skirmish' && (s.state === 'fight' || s.order) ? 79 : 30, { type: 'stance', squad: s.id, stance: f }, () => { job(s).st = t; }); return; }
    }
  }
  function flag() { // light delay: fly the flag with the army when orders from the core would come too late
    if (!me.flag || me.flag.on === false || me.flag.movingUntil || me.flag.silentUntil || !can('flag') || t - lastFlag < 500) return;
    if (raid && raid.f && raid.step > 0) return;
    const F = me.flag, on = F.squad || 0, now = on && mine.find((s) => s.id === on);
    if (now && (now.hp < now.hpMax * 0.4 || (now.state === 'fight' && ourStr(now, 8) < foeStr(now, 8) * 0.8 && dist(now, home) > 12) || (raid && raid.s === on) || job(now).role === 'claim' || now.unit === 'ferry')) { want(77, { type: 'flag', squad: 0 }, () => { lastFlag = t; }); return; }
    if (on || level === 1 || t < 1200) return;
    const s = live.filter((q) => army.ids.has(q.id) && cls(q.unit) !== 'fast' && job(q).role === 'army' && q.hp > q.hpMax * 0.7 && dist(q, home) > 22 && q.state !== 'fight' && !q.aboard).sort((a, b) => (cls(b.unit) === 'ranged') - (cls(a.unit) === 'ranged') || b.hp - a.hp)[0];
    if (s && live.length >= 3 && (army.state === 'go' || dist(front, home) > 30)) want(63, { type: 'flag', squad: s.id }, () => { lastFlag = t; });
  }

  // ------------------------------------------------------------ one thought
  function think(v) {
    V = v; me = v.me; t = v.tick; p = me.id === undefined ? me.player : me.id;
    if (v.result) return [];
    if (!map) { map = false; for (const id of SKIRMISH_MAPS) { const m = getMap(id), ws = v.structures.filter((s) => s.kind === 'well'); if (ws.length === m.wells.length && m.wells.every((w) => ws.some((s) => s.x === w.x && s.y === w.y))) map = m; } }
    mineIds = new Set(); for (const s of v.squads) if (s.owner === p) mineIds.add(s.id); for (const id of jobs.keys()) mineIds.add(id);
    remember(v);
    tokens = Math.min(L.burst, tokens + rate);
    const out = []; while (pipe.length && pipe[0].at <= t) out.push(pipe.shift().cmd);
    if (t - last < L.every) return out;
    last = t; wish = []; if (L.idle && rnd() < L.idle) return out; // looking elsewhere
    mine = v.squads.filter((s) => s.owner === p); live = mine.filter((s) => s.hp > 0 && !s.aboard); enemies = v.squads.filter((s) => s.owner !== p && s.visible);
    own = v.structures.filter((s) => s.owner === p && s.kind !== 'gate' && s.kind !== 'centre'); wells = v.structures.filter((s) => s.kind === 'well'); theirs = wells.filter((w) => w.owner === 1 - p);
    home = own.find((s) => s.kind === 'core') || me.core; foeHome = v.structures.find((s) => s.kind === 'core' && s.owner === 1 - p) || { x: home.x < 48 * C ? 88 * C : 8 * C, y: 27 * C };
    // the gathering place: our foremost safe node on the way to the enemy
    const total = live.reduce((a, s) => a + strOf(s), 0); let known = 0; for (const f of foes.values()) if (t - f.seen < 700) known += strOf(f);
    if (!no.has('guess') && t < 4200) { const F = v.players && v.players[1 - p] ? v.players[1 - p].faction : ''; known = Math.max(known, F === 'wane' ? 430 - t / 40 : 0); } // Wane starts rich: expect it
    foeGuess = known;
    const weak = level > 1 && !no.has('mass') && total < known * 0.8;
    const nodes = own.filter((s) => s.linked && s.done && s.kind !== 'tech' && dist(s, foeHome) > 30 && foeStr(s, weak ? 15 : 10, null, 300) < (weak ? 40 : 120)); front = nodes.length ? nodes.map((s) => ({ s, v: dist(s, foeHome) + 0.5 * Math.abs(s.y - 27 * C) / C })).sort((a, b) => a.v - b.v)[0].s : home;
    { const d = dist(front, foeHome) || 1; front = { id: front.id, x: front.x + (foeHome.x - front.x) * 2 / d, y: front.y + (foeHome.y - front.y) * 2 / d }; }
    for (const id of jobs.keys()) if (!mine.some((s) => s.id === id)) jobs.delete(id);
    if (me.ceasefire || (me.flag && me.flag.silentUntil > t)) return out;
    abilities(); factionTricks(); survive(); lostOnes(); wedge(); focus(); defend(); claims(); raids(); march(); money(); strike(); scouting(); stances(); flag();
    wish.sort((a, b) => b.w - a.w);
    const used = new Set();
    for (const q of wish) {
      if (tokens < 1) break;
      const key = q.cmd.squad || q.cmd.transport || q.cmd.type; if (used.has(key)) continue; used.add(key);
      tokens--; if (q.tag) q.tag(); pipe.push({ at: t + L.delay, cmd: q.cmd });
    }
    return out;
  }
  return { think, style: styleId, level, faction, debug: () => ({ army, raid, foes, jobs }) };
}
