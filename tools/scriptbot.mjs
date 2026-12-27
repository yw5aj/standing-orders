// A plain scripted player for tests and benchmarks. It sees only view() and uses every rule once in a while.
// Not the game's bot (that is js/bot) and not balanced.
import { UNITS, ROSTER, ABILITIES, TECH, ECON, C, D } from '../js/sim/data.js';
import { getMap } from '../js/sim/maps.js';
const q2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const near = (a, b, r) => q2(a, b) < (r * C) ** 2;
export function scriptBot({ seed = 1, map = 'narrows', every = 15, style = 'mixed' } = {}) {
  let s = (seed * 2654435761 | 0) || 1; const rnd = (n) => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % n; };
  const m = getMap(map), jobs = new Map(), resting = new Set();
  let raid = null, lastRelay = 0, wave = 0, pushing = false;
  const nearest = (from, list) => { let b = null, bd = Infinity; for (const x of list) { const d = q2(from, x); if (d < bd) { bd = d; b = x; } } return b; };
  return { think(v) {
    if (v.result || v.tick % every !== (seed % every)) return [];
    const out = [], me = v.me, p = me.id, t = v.tick, mine = v.squads.filter((q) => q.owner === p), foes = v.squads.filter((q) => q.owner !== p && q.visible);
    const wells = v.structures.filter((q) => q.kind === 'well'), own = wells.filter((q) => q.owner === p), free = wells.filter((q) => q.owner < 0 && q.state !== 'burnt'), theirs = wells.filter((q) => q.owner === 1 - p);
    const core = v.structures.find((q) => q.kind === 'core' && q.owner === 1 - p), home = v.structures.find((q) => q.kind === 'core' && q.owner === p);
    const say = (c) => out.push(c);
    // money
    const fork = me.tech[0] ? (me.tech[1] ? -1 : 1) : 0, forkOpen = fork >= 0 && t >= TECH.open[fork];
    const want = own.length < 4 && t < 4800 ? 'expand' : forkOpen && me.purse.tech < TECH.cost[fork] ? 'tech' : 'army';
    if (me.priority !== want) say({ type: 'priority', lane: want });
    if (forkOpen && !me.queue.some((q) => q.lane === 'tech')) say({ type: 'tech', fork, choice: TECH.forks[me.faction][fork][rnd(2)] });
    const slots = mine.length + me.training.length + (me.rebuild ? me.rebuild.list.length : 0);
    if (slots < ECON.maxSquads && !me.queue.some((q) => q.lane === 'army')) {
      const have = mine.map((q) => q.unit).concat(me.training.map((q) => q.unit)), miss = ROSTER[me.faction].filter((u) => !have.includes(u)), u = (miss.length ? miss : ROSTER[me.faction])[rnd(miss.length || 5)];
      if (me.power + UNITS[u].power <= me.cap) say({ type: 'buy', unit: u });
    } else if (slots >= ECON.maxSquads && !me.queue.length) { const q = mine.filter((x) => x.level < 3 && x.linked)[0]; if (q && me.purse.army > 160) say({ type: 'upgrade', squad: q.id }); }
    // the raid: a transport, a caster, somebody's miners
    const fer = mine.find((q) => q.unit === 'ferry' && q.linked), cal = mine.find((q) => q.unit === 'caller' && q.linked);
    if (raid) {
      const F = mine.find((q) => q.id === raid.f), K = mine.find((q) => q.id === raid.c);
      if (!F || !K || t > raid.until) raid = null;
      else if (raid.step === 0 && F.cargo) { const w = theirs.filter((x) => x.timers.stop === 0)[0]; if (w) { say({ type: 'ability', squad: K.id, x: w.x, y: w.y }); say({ type: 'land', transport: F.id, x: w.x + (p ? 1 : -1) * 2 * C, y: w.y }); raid.step = 1; } else raid = null; }
      else if (raid.step === 1 && !F.cargo && F.linked) { say({ type: 'pickup', transport: F.id, squad: K.id }); raid.step = 2; }
      else if (raid.step === 2 && !F.cargo && F.state === 'idle') raid = null;
    } else if (fer && cal && !fer.cargo && theirs.length && t > 1800 && cal.cd === 0 && rnd(6) === 0) { raid = { f: fer.id, c: cal.id, step: 0, until: t + 1400 }; say({ type: 'load', squad: cal.id, transport: fer.id }); }
    const busy = (q) => raid && (q.id === raid.f || q.id === raid.c);
    // where the army goes
    const ends = v.structures.filter((q) => (q.kind === 'gate' || q.kind === 'centre') && q.owner !== p);
    const power = mine.reduce((a, q) => a + q.power, 0);
    let goal = t > 9000 && ends.length ? nearest(home, ends) : theirs.length && (t < 7000 || power < 400) ? nearest(home, theirs) : core;
    // gather at the front relay, push together, go home when somebody is there
    const hurt = own.concat(home).find((w) => foes.some((f) => near(f, w, 10))), front = m.relays[p * (m.relays.length >> 1) + 1] || home;
    if (!pushing && (power >= Math.min(850, 420 + t / 24) || t > 9000)) pushing = true; else if (pushing && power < 260 && t < 9000) pushing = false;
    if (!pushing && (style === 'mixed' || style === 'careless')) goal = { id: -1, x: front.x, y: front.y };
    if (style === 'turtle') goal = nearest(home, own) || home; if (style === 'rush') goal = core;
    if (t % 600 < every) wave = rnd(3);
    mine.forEach((q, i) => {
      if (busy(q) || q.aboard || q.pending || q.ally) return;
      const enemy = nearest(q, foes), U = UNITS[q.unit], A = ABILITIES[U.ability];
      const weak = q.hp * 100 < q.hpMax * 35;
      if (weak && !resting.has(q.id) && q.linked) { resting.add(q.id); say({ type: 'retreat', squad: q.id }); return; }
      if (resting.has(q.id)) { if (q.hp * 100 > q.hpMax * 80) resting.delete(q.id); else return; }
      if (enemy && q.cd === 0 && q.linked && q.unit !== 'furnace' && q.unit !== 'piler' && near(q, enemy, A.aim === 'point' ? Math.min(9, A.range / C) : 4)) say({ type: 'ability', squad: q.id, x: enemy.x, y: enemy.y });
      if (enemy && near(q, enemy, 9)) return;
      if (hurt && i < 3 && style !== 'rush' && !near(q, hurt, 5)) { if (jobs.get(q.id) !== hurt.id || q.state === 'idle') { jobs.set(q.id, hurt.id); say({ type: 'move', squad: q.id, path: [{ x: hurt.x, y: hurt.y }], mode: 'attack' }); } return; }
      const well = free.length ? nearest(i % 2 ? home : q, free) : null;
      if (well && style !== 'rush' && own.length < 5 && (own.length < 2 || i % 2 === 1) && (t < 2400 || i < 3)) {
        if (near(q, well, 5)) { if (me.purse.expand >= ECON.claim) say({ type: 'claim', well: well.id }); }
        else if (q.state === 'idle') say({ type: 'move', squad: q.id, path: [{ x: well.x, y: well.y }], mode: 'attack', claim: well.id });
        return;
      }
      if (q.state !== 'idle' && jobs.get(q.id) === goal.id) return;
      if (near(q, goal, 3)) return;
      jobs.set(q.id, goal.id);
      const side = m.relays[(p * (m.relays.length >> 1)) + 2 + (wave === 1 ? 1 : 0)], path = wave && side ? [{ x: side.x, y: side.y }, { x: goal.x, y: goal.y }] : [{ x: goal.x, y: goal.y }];
      if (q.linked) say({ type: 'move', squad: q.id, path, mode: me.faction === 'wane' && rnd(5) === 0 ? 'burn' : 'attack' });
      else if (!q.courier && rnd(4) === 0) say({ type: 'move', squad: q.id, path: [{ x: goal.x, y: goal.y }], mode: 'attack' });
    });
    // beacons: a sane player carries the net along. First the places the map offers on his side, then wherever the army stands.
    if (style !== 'careless' && me.purse.expand >= ECON.relay + (own.length < 3 ? ECON.claim : 0) && t - lastRelay > 300) {
      const have = v.structures.filter((q) => q.kind === 'relay' && q.owner === p), half = m.relays.length >> 1, inNet = (x, y) => v.links.some((l) => !l.flag && (l.x - x) ** 2 + (l.y - y) ** 2 < (l.r * 0.75) ** 2);
      let at = m.relays.slice(p * half, p * half + half).find((x) => !inNet(x.x, x.y) && !have.some((h) => near(h, x, 4)));
      const lead = mine.filter((q) => q.linked && !q.aboard && !inNet(q.x, q.y) && !foes.some((f) => near(f, q, 6))).sort((a, b) => q2(b, home) - q2(a, home))[0]; if (lead && (t % 2 || !at)) at = lead;
      if (at && have.length < ECON.relayMax) { lastRelay = t; say({ type: 'buildRelay', x: at.x, y: at.y }); }
    } else if (style === 'careless' && me.purse.expand > 110 && t - lastRelay > 600) { const far = mine.filter((q) => q.linked)[0]; if (far) { lastRelay = t; say({ type: 'buildRelay', x: far.x, y: far.y }); } }
    // somebody out of earshot and not fighting: a beacon where he stands, if it would join the net
    if (style !== 'careless' && me.purse.expand >= ECON.relay && t - lastRelay > 200) { const q = mine.find((x) => !x.linked && !x.courier && x.lostTicks > 100 && x.state !== 'fight' && v.links.some((l) => !l.flag && near(l, x, l.r / C + 6))); if (q) { lastRelay = t; say({ type: 'buildRelay', squad: q.id }); } }
    // the flag goes with the main body when it sets out and comes home before that squad is spent
    const F = me.flag; if (F && F.on && !F.movingUntil && !F.silentUntil && style !== 'careless') {
      const ship = mine.find((q) => q.id === F.squad), fit = (q) => q.linked && !q.aboard && !busy(q) && q.unit !== 'furnace' && q.hp * 100 > q.hpMax * 60;
      if (ship ? ship.hp * 100 < ship.hpMax * 40 || (!pushing && style === 'mixed') : false) say({ type: 'flag', squad: null });
      else if (!ship && pushing) { const q = mine.filter(fit).sort((a, b) => b.hp - a.hp || a.id - b.id)[0]; if (q) say({ type: 'flag', squad: q.id }); }
    }
    if (me.scout.state === 'home' && rnd(8) === 0) say({ type: 'scout', x: wells[rnd(wells.length)].x, y: wells[rnd(wells.length)].y });
    if (me.strike.ready && foes.length) { const f = foes[rnd(foes.length)]; say({ type: 'strike', x: f.x, y: f.y }); }
    if (foes.length && rnd(6) === 0) {
      const f = foes[0];
      if (me.faction === 'ebb') { if (v.tide.phase === 'ebb' && v.tide.ticksLeft > 400) say({ type: 'faction', slot: 0 }); else if (rnd(8) === 0) say({ type: 'faction', slot: 1 }); const q = mine[rnd(mine.length)]; if (q) say({ type: 'tideOrder', squad: q.id, order: { type: 'move', path: [{ x: goal.x, y: goal.y }], mode: 'attack' } }); }
      if (me.faction === 'wane') { const w = own.find((x) => x.main < 0 && near(x, f, 6)); if (w) say({ type: 'faction', slot: 0, target: w.id, choice: rnd(2) ? 'cash' : 'troops' }); }
      if (me.faction === 'chord') { const n = v.structures.find((x) => x.owner === p && x.linked && near(x, f, 7) && (x.kind === 'well' || x.kind === 'relay')); if (n) { say({ type: 'faction', slot: 1, target: n.id }); const q = mine.find((x) => x.linked && !near(x, n, 8)); if (q) say({ type: 'faction', slot: 0, squad: q.id, target: n.id }); } }
    }
    return out;
  } };
}
export { ABILITIES, D };
