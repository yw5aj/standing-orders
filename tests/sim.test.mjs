// The simulation, rule by rule. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createGame, step, view, hash, canDo, getMap, MAPS } from '../js/sim/index.js';
import { UNITS, ROSTER, ECON, LINK, TIDE, STRIKE, END, TECH, MORALE, ABILITIES, FACTION_ABILITIES, CARGO, C, S, D } from '../js/sim/data.js';
import { field, duel, battle, cell, left } from '../tools/lab.mjs';
import { playMatch } from '../tools/match.mjs';
import { scriptBot } from '../tools/scriptbot.mjs';

const quiet = { light: false, strike: true, tech: true, endgame: false };
const mk = (a = 'ebb', b = 'wane', squads = [], options = {}, start = {}, map = 'narrows', extra = {}) => createGame({ seed: 7, players: [{ faction: a }, { faction: b }], mission: { id: 't', map, options: { ...quiet, ...options }, start: { squads, ...start }, ...extra } });
const run = (g, n, cmds = []) => { const ev = []; for (let i = 0; i < n; i++) { step(g, i === 0 ? cmds : []); ev.push(...g.events); } return ev; };
const at = (p, unit, x, y, o = {}) => ({ p, unit, x: cell(x), y: cell(y), ...o });
const pt = (x, y) => ({ x: cell(x), y: cell(y) });
const mine = (g, p = 0, i = 0) => g.squads.filter((s) => s.p === p)[i];
const has = (ev, type, m = {}) => ev.some((e) => e.type === type && Object.keys(m).every((k) => e[k] === m[k]));
const st = (g, kind, p, i = 0) => g.structs.filter((s) => s.kind === kind && (p === undefined || s.p === p))[i];
const rich = (g, p = 0) => { for (const l in g.players[p].lanes) g.players[p].lanes[l] = 90000; };
const move = (sq, x, y, mode = 'attack', o = {}) => ({ p: sq.p, type: 'move', squad: sq.id, path: [pt(x, y)], mode, ...o });

test('sources: no DOM, no clock, no float trig, no Math.random', () => {
  const dir = new URL('../js/sim/', import.meta.url);
  for (const f of readdirSync(dir)) { const s = readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*$/gm, ''); assert.ok(!/Math\.(random|sin|cos|atan|hypot|pow|tan|exp|log)|Date\b|performance|document|window\.|localStorage/.test(s), f); }
});

test('maps: skirmish maps are fair, every place can be walked to', async () => {
  const { makeNav, field: flow, NAV } = await import('../js/sim/nav.js');
  for (const id of MAPS) {
    const m = getMap(id), nav = makeNav(m);
    if (m.sym === 'turn') { for (let i = 0; i < m.terrain.length; i++) assert.equal(m.terrain[i], m.terrain[m.terrain.length - 1 - i], id + ' cell ' + i); assert.equal(m.wells.length, 9); }
    const c = (p) => (p.y >> 8) * m.w + (p.x >> 8), f = flow(nav, NAV.ground, c(m.starts[0])).slice();
    for (const p of [...m.wells, ...m.gates, m.centre, ...m.starts, ...m.relays, ...m.techSites.flat()]) assert.ok(f[c(p)] < 65535, id + ' ' + JSON.stringify(p));
    let deep = 0; for (const t of m.terrain) if (t === 3) deep++; assert.ok(deep > 0 || id === 'shelf', id);
  }
  // the deep lane is shut for feet, open for transports
  const nav = makeNav(getMap('narrows')); assert.equal(nav.cost[0][2 * 96 + 40], 0); assert.ok(nav.cost[3][2 * 96 + 40] > 0);
});

test('determinism: same seed and commands, same hash; view() and other games do not disturb it', () => {
  const logs = [], H = [];
  const g = playMatch({ a: 'ebb', b: 'chord', seed: 5, max: 6000, onTick: (q, c) => { logs.push(c); if (q.tick % 100 === 0) H.push(hash(q)); } });
  const r = createGame({ seed: 5, map: 'narrows', players: [{ faction: 'ebb' }, { faction: 'chord' }] }), other = createGame({ seed: 9, players: [{ faction: 'wane' }, { faction: 'ebb' }] });
  const bot = scriptBot({ seed: 3 }); let k = 0;
  for (const c of logs) { step(r, JSON.parse(JSON.stringify(c))); if (r.tick % 3 === 0) step(other, bot.think(view(other, 0)).map((q) => ({ ...q, p: 0 }))); if (r.tick % 100 === 0) assert.equal(hash(r), H[k++], 'tick ' + r.tick); }
  assert.equal(r.tick, g.tick); assert.ok(k > 30);
  const d = createGame({ seed: 5, map: 'narrows', players: [{ faction: 'ebb' }, { faction: 'chord' }] }); run(d, 100, [{ p: 0, type: 'priority', lane: 'tech' }]); assert.notEqual(hash(d), H[0]);
});

test('state is integers only', () => {
  const g = playMatch({ a: 'wane', b: 'chord', seed: 3, max: 5000 });
  const walk = (x, path) => { if (typeof x === 'number') assert.ok(Number.isInteger(x), path + ' = ' + x); else if (x && typeof x === 'object' && !ArrayBuffer.isView(x)) for (const k in x) if (k[0] !== '_' && k !== 'map') walk(x[k], path + '.' + k); };
  walk(g, 'g');
});

test('view: nothing hidden gets out (checked every step of real matches)', () => {
  for (const [a, b] of [['ebb', 'wane'], ['chord', 'ebb']]) playMatch({ a, b, seed: 11, max: 9000, onTick: (g) => {
    if (g.tick % 7) return;
    for (let p = 0; p < 2; p++) {
      const v = view(g, p), fog = g.players[p].fog, see = (q) => fog[(q.y >> 8) * g.map.w + (q.x >> 8)] === 2;
      for (const u of v.units) if (u.owner !== p) assert.ok(see(u), 'enemy unit in the dark');
      for (const u of v.units) if (u.owner === p && u.squad) { const s = g._sq.get(u.squad); if (!s.linked) assert.ok(see(u), 'lost unit drawn'); }
      for (const q of v.squads) {
        const s = g._sq.get(q.id);
        if (q.owner !== p) { for (const k of ['stance', 'tideOrder', 'courier', 'focus', 'aboard']) assert.ok(!(k in q), k); assert.equal(q.cargo, 0); assert.equal(q.order, null); assert.equal(q.cd, 0); if (!q.visible) { const m = g.players[p].mem[q.id]; assert.equal(q.x, m.x); assert.equal(q.n, m.n); } }
        else if (!s.linked || s.dead) { assert.equal(q.x, s.known.x); assert.equal(q.hp, s.known.hp); assert.equal(q.order, null); }
      }
      for (const z of v.zones) if (z.owner !== p) assert.ok(z.kind === 'strike' ? z.at - g.tick <= STRIKE.warn : see(z));
      for (const l of v.links) assert.equal(l.owner, p);
      for (const e of v.events) assert.ok(!('_mask' in e));
      for (const s of v.structures) if (s.owner !== p) { assert.ok(!('rate' in s) && !('tech' in s)); assert.equal(s.timers.immune, 0); }
    }
  } });
});

test('view: non-interference, whatever the enemy does unseen changes nothing on my screen', () => {
  const start = () => { const g = createGame({ seed: 4, players: [{ faction: 'chord' }, { faction: 'chord' }] }); rich(g, 1); return g; };
  const a = start(), b = start();
  for (let i = 0; i < 5000; i++) {
    const own = i === 40 ? [{ p: 0, type: 'buildRelay', ...pt(14, 38) }] : i === 100 ? [{ p: 0, type: 'buy', unit: 'mender' }] : [];
    const foe = [];
    if (i === 10) foe.push({ p: 1, type: 'priority', lane: 'tech' }, { p: 1, type: 'buy', unit: 'bell' }, { p: 1, type: 'upgrade', squad: 2001 }, { p: 1, type: 'stance', squad: 'all', stance: 'hold' });
    if (i === 30) foe.push({ p: 1, type: 'buildRelay', ...pt(80, 40) }, { p: 1, type: 'move', squad: 2002, path: [pt(85, 45)] });
    if (i === 200) foe.push({ p: 1, type: 'cutLine', line: b.lines.find((l) => l.p === 1).id }, { p: 1, type: 'ability', squad: 2001 }, { p: 1, type: 'slowmo', on: true });
    if (i === 2500) foe.push({ p: 1, type: 'tech', fork: 0, choice: 'quickQueue' }, { p: 1, type: 'faction', slot: 1, target: b.structs.find((s) => s.kind === 'relay' && s.p === 1).id });
    if (i === 4950) foe.push({ p: 1, type: 'strike', ...pt(8, 27) });
    step(a, own); step(b, own.concat(foe));
    if (i % 5 === 0) { const x = view(a, 0), y = view(b, 0); assert.deepEqual(y, x, 'tick ' + a.tick); }
  }
  assert.notEqual(hash(a), hash(b));
  assert.equal(view(b, 0).heat.length >= 0, true);
});

test('command surface: every command runs, bad ones are refused with a reason and change nothing', () => {
  const g = mk('ebb', 'wane', [at(0, 'caller', 10, 27), at(0, 'ferry', 12, 27), at(0, 'warden', 12, 30), at(1, 'hulk', 86, 27)]); rich(g); run(g, 5);
  const [cal, fer, war] = [0, 1, 2].map((i) => mine(g, 0, i));
  const ok = (c) => { const r = canDo(g, 0, c); assert.ok(r.ok, JSON.stringify(c) + ' ' + r.reason); const ev = run(g, 1, [{ p: 0, ...c }]); assert.ok(!has(ev, 'rejected'), JSON.stringify([c, ev.filter((e) => e.type === 'rejected')])); };
  const bad = (c, reason) => { const r = canDo(g, 0, c); assert.equal(r.ok, false, JSON.stringify(c)); if (reason) assert.equal(r.reason, reason, JSON.stringify(c)); const ev = run(g, 1, [{ p: 0, ...c }]); assert.ok(has(ev, 'rejected')); };
  ok({ type: 'move', squad: war.id, path: [pt(14, 27), pt(18, 27)], mode: 'attack' }); assert.equal(war.order.path.length, 2);
  ok({ type: 'move', squad: 'all', path: [pt(14, 27)], mode: 'move' });
  ok({ type: 'retreat', squad: war.id }); ok({ type: 'stance', squad: 'all', stance: 'hold' }); assert.equal(cal.stance, 'hold');
  ok({ type: 'priority', lane: 'expand' }); ok({ type: 'buildRelay', ...pt(14, 38) }); ok({ type: 'scout', ...pt(40, 10) });
  ok({ type: 'ability', squad: cal.id, ...pt(14, 25) }); bad({ type: 'ability', squad: cal.id, ...pt(14, 25) }, 'cooldown');
  ok({ type: 'tideOrder', squad: war.id, order: { type: 'move', path: [pt(16, 27)], mode: 'attack' } }); ok({ type: 'tideOrder', squad: war.id, order: null });
  ok({ type: 'load', squad: cal.id, transport: fer.id }); run(g, 120); assert.equal(fer.cargo, cal.id);
  ok({ type: 'land', transport: fer.id, ...pt(12, 24) }); run(g, 120); assert.equal(fer.cargo, 0);
  ok({ type: 'pickup', transport: fer.id, squad: cal.id }); run(g, 160); assert.equal(fer.cargo, cal.id);
  ok({ type: 'faction', slot: 1 }); bad({ type: 'faction', slot: 1 }, 'cooldown'); ok({ type: 'faction', slot: 0 });
  ok({ type: 'slowmo', on: true }); run(g, 10); assert.ok(g.players[0].focus < 1000); ok({ type: 'slowmo', on: false }); ok({ type: 'steady', squad: war.id });
  g.players[0].capPlus = 300; ok({ type: 'upgrade', squad: war.id }); assert.equal(war.level, 2); assert.ok(ROSTER.ebb.length === 5); ok({ type: 'cancel', lane: 'army' });
  ok({ type: 'ceasefire', on: true }); ok({ type: 'ceasefire', on: false }); bad({ type: 'strike', ...pt(80, 27) }, 'notOpen'); bad({ type: 'tech', fork: 0, choice: 'longReach' }, 'notOpen');
  bad({ type: 'buy', unit: 'hulk' }, 'bad'); bad({ type: 'move', squad: 2001, path: [pt(3, 3)] }, 'noSquad'); bad({ type: 'move', squad: war.id, path: [{ x: 1.5, y: 9 }] }, 'bad'); bad({ type: 'move', squad: war.id, path: [pt(20, 20)], mode: 'burn' }, 'wrongFaction'); bad({ type: 'cutLine', line: 1 }, 'noTarget'); bad({ type: 'nonsense' }, 'bad');
  bad({ type: 'claim', well: st(g, 'well', -1, 5).id, by: war.id }, 'noLink');
  for (const junk of [null, 5, {}, { p: 0 }, { p: 7, type: 'move' }, { p: 0, type: 'move', squad: war.id }, { p: 0, type: 'faction', slot: 9 }, { p: 0, type: 'tech' }, { p: 0, type: 'claim' }]) step(g, [junk]);
  g.tick = STRIKE.open + 5; g.tide.at = g.tick + 500; ok({ type: 'tech', fork: 0, choice: 1 }); assert.equal(g.players[0].tech[0].id, 'deepVortex'); ok({ type: 'strike', ...pt(80, 27) }); bad({ type: 'strike', ...pt(80, 27) }, 'cooldown');
  ok({ type: 'buy', unit: 'slinger' }); run(g, ECON.train + 2); assert.equal(g.squads.filter((s) => s.p === 0).length, 4); ok({ type: 'disband', squad: war.id }); assert.equal(g._sq.has(war.id), false);
});

test('queue: an unaffordable wish waits and then runs', () => {
  const g = mk('ebb', 'wane', [at(0, 'warden', 10, 27), at(1, 'hulk', 86, 27)]); g.players[0].lanes.army = 0;
  const r = canDo(g, 0, { type: 'buy', unit: 'slinger' }); assert.deepEqual([r.ok, r.queued], [true, true]);
  run(g, 1, [{ p: 0, type: 'buy', unit: 'slinger' }]); assert.equal(view(g, 0).me.queue.length, 1); g.players[0].lanes.army = 12000;
  assert.ok(has(run(g, 25), 'queueRun')); assert.equal(g.players[0].training.length, 1);
});

test('income: the chosen lane gets 70 %, the others 15 % each', () => {
  const g = mk('chord', 'chord', [at(0, 'piler', 10, 27), at(1, 'piler', 86, 27)]); step(g, [{ p: 0, type: 'priority', lane: 'tech' }]);
  const l = g.players[0].lanes, a = { ...l }; run(g, 200); const d = ['army', 'expand', 'tech'].map((k) => l[k] - a[k]), sum = d[0] + d[1] + d[2]; assert.ok(sum > 0); assert.ok(Math.abs(d[2] / sum - 0.7) < 0.01 && Math.abs(d[0] / sum - 0.15) < 0.01, d.join());
});

test('link: lost after 1.5 s outside, orders by courier, reports, back after 0.5 s', () => {
  const g = mk('wane', 'chord', [at(0, 'hulk', 12, 27), at(1, 'piler', 86, 40)]), s = mine(g);
  let ev = run(g, 700, [move(s, 40, 27)]); assert.ok(has(ev, 'linkLost', { squad: s.id })); assert.equal(s.linked, false);
  const v = view(g, 0).squads[0]; assert.equal(v.linked, false); assert.ok(v.lostTicks > 100); assert.equal(v.x, s.known.x); assert.ok(has(ev, 'report'));
  assert.ok(Math.abs(s.x - cell(40)) < 2 * C, 'the last order is still carried out');
  const q = canDo(g, 0, { type: 'retreat', squad: s.id }); assert.ok(q.ok && q.boat); assert.ok(q.eta >= 40 && q.eta <= 120);
  ev = run(g, 1, [{ p: 0, type: 'retreat', squad: s.id }]); assert.ok(has(ev, 'orderSent', { boat: true, eta: q.eta })); assert.equal(s.order, null); assert.ok(canDo(g, 0, { type: 'stance', squad: s.id, stance: 'hold' }).ok, 'never busy'); assert.equal(view(g, 0).squads[0].courier.t1, g.tick + q.eta);
  ev = run(g, q.eta - 1); assert.equal(s.order, null); ev = run(g, 1); assert.ok(has(ev, 'orderHere', { boat: true })); assert.equal(s.order.type, 'retreat');
  ev = run(g, 900); assert.ok(has(ev, 'linkBack', { squad: s.id })); assert.equal(s.linked, true);
});

test('link: the boat always finds the squad, a newer order replaces the one under way; a squad that died out there is only missed at the next report, or when the boat arrives', () => {
  const g = mk('wane', 'chord', [at(0, 'hulk', 40, 27, { linked: false }), at(1, 'piler', 86, 40)]), s = mine(g); run(g, 5); s.known.x = cell(70);
  run(g, 1, [move(s, 60, 27)]); run(g, 30); const ev0 = run(g, 1, [{ p: 0, type: 'stance', squad: s.id, stance: 'preserve' }, move(s, 44, 27)]); assert.equal(ev0.filter((e) => e.type === 'orderSent').length, 2); assert.equal(g.flights.length, 2, 'one move and one stance'); run(g, 121); assert.equal(s.stance, 'preserve'); assert.ok(Math.abs(s.x - cell(44)) < 4 * C && s.x > cell(41), 'the second place, not the first');
  run(g, 1, [{ p: 0, type: 'retreat', squad: s.id }]); for (const u of s.units) u.dmg = 1e6; let ev = run(g, 1); assert.ok(!view(g, 0).events.some((e) => e.type === 'squadLost')); assert.equal(view(g, 0).squads.filter((q) => q.owner === 0).length, 1); assert.ok(canDo(g, 0, move(s, 60, 27)).ok, 'nobody at home knows'); s.notify = g.tick + 200;
  ev = run(g, 122); assert.ok(has(ev, 'courierLost')); ev = run(g, LINK.reportEvery + 2); assert.ok(has(ev, 'squadLost', { squad: s.id })); assert.equal(view(g, 0).squads.filter((q) => q.owner === 0).length, 0);
});

test('link: shooting a relay turns off everybody behind it', () => {
  const g = mk('chord', 'wane', [at(0, 'arbalest', 30, 24), at(1, 'furnace', 80, 27)], {}, { relays: [{ p: 0, ...pt(22, 27) }, { p: 0, ...pt(31, 27) }] }), s = mine(g); run(g, 60); assert.equal(s.linked, true);
  for (const r of g.structs.filter((q) => q.kind === 'relay')) r.dmg = 1e6; const ev = run(g, 60); assert.ok(has(ev, 'structLost')); assert.equal(s.linked, false); assert.ok(s.morale < MORALE.max - MORALE.cutLoss + 500, 'an unwanted cut hurts'); assert.ok(has(ev, 'linkLost'));
});

test('Chord: cutting on purpose costs no morale and gives a burst; an enemy on the line saws it', () => {
  const start = { relays: [{ p: 0, ...pt(26, 27) }] }, g = mk('chord', 'wane', [at(0, 'arbalest', 32, 27), at(1, 'hulk', 86, 27)], {}, start), s = mine(g); run(g, 40); assert.equal(s.linked, true);
  const relay = st(g, 'relay', 0).id; run(g, 1, g.lines.filter((l) => l.a === relay || l.b === relay).map((l) => ({ p: 0, type: 'cutLine', line: l.id }))); assert.ok(s.burst > g.tick); assert.ok(s.morale > MORALE.max - 600); assert.equal(s.regroup, 0);
  const h = mk('chord', 'wane', [at(0, 'mender', 6, 27), at(1, 'hulk', 17, 27, { stance: 'hold' })], {}, start); h.players[1].ceasefire = true; assert.ok(has(run(h, 200), 'lineCut', { how: 'enemy' }));
});

test('tide: 45 s each way, link circles breathe, tide orders fire without link, early tide is announced', () => {
  const g = mk('ebb', 'wane', [at(0, 'warden', 60, 27, { linked: false }), at(1, 'hulk', 86, 40)]), s = mine(g), core = st(g, 'core', 0); run(g, 3);
  assert.equal(core.lr, D(14) * 1.5); s.tideOrder = { type: 'move', path: [pt(48, 27)], mode: 'attack' };
  let ev = run(g, TIDE.half - 4); assert.ok(has(ev, 'tideWarning')); assert.ok(!has(ev, 'tideTurn')); ev = run(g, 2); assert.ok(has(ev, 'tideTurn', { phase: 'ebb' })); assert.equal(core.lr, D(14) / 2); assert.equal(s.order.type, 'attack'); assert.equal(s.linked, false);
  run(g, 1, [{ p: 0, type: 'faction', slot: 0 }]); assert.equal(g.tide.at - g.tick <= TIDE.warn, true); assert.equal(view(g, 0).me.abilities[0].charges, 2); assert.ok(has(run(g, TIDE.warn + 1), 'tideTurn', { phase: 'flood' }));
});

test('tide: flood slows the others on low ground and opens deep lanes only to transports', () => {
  const go = (fac, unit) => { const g = mk(fac, 'ebb', [at(0, unit, 21, 24), at(1, 'warden', 86, 45)], { link: false }), s = mine(g); run(g, 100, [move(s, 33, 24, 'move')]); return Math.hypot(s.x - cell(21), s.y - cell(24)); };
  assert.ok(go('wane', 'thrower') < go('ebb', 'slinger') * 0.8);
  const lane = (unit) => { const g = mk('ebb', 'wane', [at(0, unit, 8, 3), at(1, 'hulk', 90, 45)], { link: false }), s = mine(g); let deep = 0; for (let i = 0; i < 500; i++) { step(g, i ? [] : [move(s, 86, 3, 'move')]); if (g.map.terrain[(s.y >> 8) * 96 + (s.x >> 8)] === 3) deep++; } return deep; };
  assert.ok(lane('ferry') > 150); assert.equal(lane('warden'), 0);
});

test('raid: miners dead = 60 s stop, 60 stolen, no second theft while immune', () => {
  const g = mk('wane', 'ebb', [at(0, 'tinder', 84, 40), at(1, 'warden', 20, 5)], { link: false }), w = g.structs.find((s) => s.main === 1), before = Object.values(g.players[0].lanes).reduce((a, b) => a + b); 
  let ev = []; for (let i = 0; i < 400 && w.miners; i++) ev.push(...run(g, 1, i ? [] : [move(mine(g), 88, 38)]));
  assert.ok(has(ev, 'minersAttacked')); assert.ok(has(ev, 'minersKilled', { stolen: ECON.raidSteal, by: 0 })); assert.ok(w.stop - g.tick >= ECON.raidStop - 2);
  assert.ok(Object.values(g.players[0].lanes).reduce((a, b) => a + b) - before >= 6000);
  run(g, 1, [{ p: 0, type: 'retreat', squad: 'all' }]); mine(g).units.length = 0; const n = g.players[0].stats.stolen; w.miners = 1; w.mhp = 1; w.mdmg = 50; assert.ok(has(run(g, 1), 'minersKilled', { stolen: 0 })); assert.equal(g.players[0].stats.stolen, n);
  assert.ok(has(run(g, ECON.raidStop + 60), 'wellBack')); assert.equal(w.miners, ECON.miners);
});

test('signature play: caster dropped on miners, vortex on landing, picked up again', () => {
  const g = mk('ebb', 'wane', [at(0, 'ferry', 68, 3), at(0, 'caller', 68, 3, {}), at(1, 'hulk', 86, 45)], { link: false }), f = mine(g, 0, 0), k = mine(g, 0, 1); f.cargo = k.id; k.inTr = f.id;
  const w = g.structs.filter((s) => s.kind === 'well').sort((a, b) => Math.abs(a.x - cell(80)) + Math.abs(a.y - cell(10)) - Math.abs(b.x - cell(80)) - Math.abs(b.y - cell(10)))[0]; w.p = 1; w.miners = 4; w.mhp = ECON.minerHp;
  let ev = run(g, 1, [{ p: 0, type: 'ability', squad: k.id, x: w.x, y: w.y }, { p: 0, type: 'land', transport: f.id, x: w.x - 3 * C, y: w.y }]); assert.ok(k.landCast);
  ev = run(g, 400); assert.ok(has(ev, 'dropped')); assert.ok(has(ev, 'abilityCast', { ability: 'vortex' })); assert.ok(has(ev, 'minersKilled', { stolen: 60 })); const t0 = ev.find((e) => e.type === 'dropped').tick, t1 = ev.find((e) => e.type === 'minersKilled').tick; assert.ok(t1 - t0 <= 40, 'kill within 2 s of landing');
  ev = run(g, 200, [{ p: 0, type: 'pickup', transport: f.id, squad: k.id }]); assert.ok(has(ev, 'boarded')); assert.equal(f.cargo, k.id); assert.equal(f.order === null || f.order.type === 'retreat', true);
});

test('a shot-down transport takes its cargo along; miners can be evacuated', () => {
  const g = mk('ebb', 'wane', [at(0, 'ferry', 12, 20), at(0, 'caller', 12, 20), at(1, 'hulk', 86, 45)], { link: false }), f = mine(g, 0, 0), k = mine(g, 0, 1), w = g.structs.find((s) => s.main === 0);
  let ev = run(g, 200, [{ p: 0, type: 'pickup', transport: f.id, well: w.id }]); assert.ok(has(ev, 'minersAway')); assert.equal(w.miners, 0); assert.equal(f.miners, 4); ev = run(g, 300, [{ p: 0, type: 'land', transport: f.id, ...pt(8, 24) }]); assert.ok(has(ev, 'minersSafe')); assert.equal(g.rescued[0], 4);
  run(g, 200, [{ p: 0, type: 'load', squad: k.id, transport: f.id }]); assert.equal(k.inTr, f.id); for (const u of f.units) u.dmg = 1e6; ev = run(g, 1); assert.equal(ev.filter((e) => e.type === 'squadLost').length, 2); assert.equal(g.squads.filter((s) => s.p === 0).length, 0);
});

test('vortex: a tied squad is caught, a free one walks out in time (partly)', () => {
  const g = field('ebb', 'chord', [at(0, 'caller', 20, 20), at(1, 'arbalest', 26, 20, { stance: 'hold' })], { fear: false }), k = mine(g); g.players[0].ceasefire = g.players[1].ceasefire = true;
  run(g, 20); const ev = run(g, 31, [{ p: 0, type: 'ability', squad: k.id, ...pt(26, 20) }]); assert.ok(has(ev, 'zoneLand', { kind: 'vortex' })); const caught = mine(g, 1).units.filter((u) => u.vz).length; assert.ok(caught >= 3, 'caught ' + caught); run(g, 20); const x = mine(g, 1).units.filter((u) => u.vz); for (const u of x) assert.ok(Math.hypot(u.x - cell(26), u.y - cell(20)) < 1.6 * C);
});

test('strike: 20 s after the call, the other side is told 3 s before', () => {
  const g = mk('ebb', 'wane', [at(0, 'warden', 12, 27), at(1, 'thrower', 80, 24, { stance: 'hold' })], { link: false }); g.tick = STRIKE.open; g.tide.at = g.tick + 900;
  run(g, 1, [{ p: 0, type: 'strike', ...pt(80, 24) }]); const t0 = g.tick; let told = 0, land = 0; assert.equal(view(g, 0).me.strike.pending[0].at, t0 + STRIKE.delay);
  for (let i = 0; i < 420; i++) { step(g, []); const v = view(g, 1); if (!told && v.zones.length) told = g.tick; if (v.events.some((e) => e.type === 'strikeLand')) land = g.tick; } assert.equal(land - t0, STRIKE.delay); assert.equal(land - told, STRIKE.warn);
});

test('Wane: burning a well pays once, ruins it, and heats the enemy sensors like a squad; one-way attack', () => {
  const g = mk('wane', 'chord', [at(0, 'hulk', 12, 30), at(1, 'piler', 88, 45)], {}, { wells: [{ i: 1, p: 0 }], relays: [{ p: 1, ...pt(26, 44) }, { p: 1, ...pt(44, 40) }, { p: 1, ...pt(62, 40) }, { p: 1, ...pt(75, 35) }] }), w = g.structs.find((s) => s.no === 1 && s.kind === 'well'); run(g, 3); const m = () => Object.values(g.players[0].lanes).reduce((a, b) => a + b), a = m();
  const ev = run(g, 1, [{ p: 0, type: 'faction', slot: 0, target: w.id, choice: 'cash' }]); assert.ok(has(ev, 'burned', { choice: 'cash' })); assert.equal(w.p, -1); assert.ok(m() - a >= FACTION_ABILITIES.wane[0].cash * 100); assert.equal(canDo(g, 0, { type: 'claim', well: w.id }).ok, false);
  run(g, 60); assert.ok(view(g, 1).heat.some((h) => Math.abs(h.x - w.x) < 2 * C && Math.abs(h.y - w.y) < 2 * C), 'decoy blip');
  const s = mine(g); run(g, 1, [move(s, 40, 27, 'burn')]); assert.equal(canDo(g, 0, { type: 'retreat', squad: s.id }).reason, 'burning'); let far = 0; for (let i = 0; i < 700 && s.order; i++) { step(g, []); far = s.x; } assert.ok(Math.abs(far - cell(40)) < 3.5 * C); assert.equal(s.order, null);
  const h = mk('wane', 'chord', [at(0, 'hulk', 12, 27), at(0, 'thrower', 12, 30), at(1, 'piler', 88, 45)]); run(h, 2, [{ p: 0, type: 'faction', slot: 1, squad: mine(h, 0, 1).id, target: mine(h, 0, 0).id }]); assert.equal(h.squads.filter((q) => q.p === 0).length, 1); assert.ok(mine(h).frenzy > h.tick);
});

test('Chord: sling in 3 s along the lines, overload turns a node into a gun, one queue rebuilds for free', () => {
  const g = mk('chord', 'wane', [at(0, 'piler', 9, 27), at(1, 'thrower', 40, 25, { stance: 'hold' })], {}, { relays: [{ p: 0, ...pt(24, 27) }, { p: 0, ...pt(36, 27) }] }); run(g, 5); const r = st(g, 'relay', 0, 1), s = mine(g);
  let ev = run(g, 1, [{ p: 0, type: 'faction', slot: 0, squad: s.id, target: r.id }]); assert.ok(has(ev, 'sling')); ev = run(g, S(3) + 1); assert.ok(has(ev, 'slingLand')); assert.ok(Math.hypot(s.x - r.x, s.y - r.y) < 3 * C);
  const hp = left(g, 1); ev = run(g, 60, [{ p: 0, type: 'faction', slot: 1, target: r.id }]); assert.ok(has(ev, 'overload')); assert.ok(left(g, 1) < hp);
  const m = { ...g.players[0].lanes }; for (const u of s.units) u.dmg = 1e6; run(g, 2); assert.equal(g.players[0].rebuild.length, 1); ev = run(g, 1600); assert.ok(has(ev, 'trained', { rebuilt: true })); assert.ok(g.players[0].lanes.army >= m.army);
});

test('unit abilities: all fifteen can be cast and do something', () => {
  for (const u in UNITS) {
    const f = UNITS[u].faction, g = field(f, f === 'wane' ? 'ebb' : 'wane', [at(0, u, 24, 20), at(1, f === 'wane' ? 'warden' : 'hulk', 26.5, 20, { stance: 'hold' })], { fear: true }), s = mine(g), e = mine(g, 1); g.players[0].ceasefire = g.players[1].ceasefire = true; for (const q of s.units) q.hp >>= 1; g.wrecks.push({ x: s.x, y: s.y, v: 100, until: 9999 });
    const snap = () => JSON.stringify([left(g, 1), s.brace > g.tick, s.surge > g.tick, s.rage > g.tick, s.rooted, g.zones.length, g.players[0].lanes, s.dash, left(g, 0), e.morale]), b = snap(); const ev = run(g, 2, [{ p: 0, type: 'ability', squad: s.id, x: e.x, y: e.y }]); assert.ok(has(ev, 'abilityCast'), u); assert.notEqual(snap(), b, u); assert.ok(s.cdA > g.tick, u); run(g, 200);
  }
});

test('stances: hold stays, preserve breaks off, skirmish may be drawn away', () => {
  const far = (stance) => { const g = field('ebb', 'wane', [at(0, 'warden', 30, 20, { stance }), at(1, 'tinder', 36, 20, { level: 3 }), at(1, 'tinder', 37, 22, { level: 3 }), at(1, 'thrower', 40, 20, { level: 3 })], { link: false }), s = mine(g); let m = 0, broke = false; for (let i = 0; i < 160 && !s.dead && s.units.length; i++) { step(g, i ? [] : [{ p: 1, type: 'move', squad: 'all', path: [pt(30, 20)] }]); m = Math.max(m, Math.abs(s.x - cell(30))); if (s.tac === 'break') broke = true; } return { m, broke, left: s.units.length }; };
  const h = far('hold'), p = far('preserve'); assert.equal(h.broke, false); assert.ok(h.m < 7 * C); assert.equal(p.broke, true); assert.ok(p.m > h.m);
});

test('fear: heavy losses make a squad waver, then rout; steady stops it; frenzy and the switch prevent it', () => {
  const g = mk('ebb', 'wane', [at(0, 'slinger', 14, 27), at(1, 'hulk', 86, 27)]), s = mine(g); run(g, 3); s.morale = 1500; let ev = run(g, MORALE.warn + 3); assert.ok(has(ev, 'wavering')); assert.ok(has(ev, 'rout')); assert.equal(canDo(g, 0, move(s, 20, 27)).reason, 'routed'); assert.equal(canDo(g, 0, move(s, 20, 27, 'move')).ok, true); ev = run(g, MORALE.routTime + 2); assert.ok(has(ev, 'rallied'));
  s.morale = 1500; s.calm = 0; run(g, 2); run(g, 1, [{ p: 0, type: 'steady', squad: s.id }]); assert.ok(!has(run(g, 40), 'rout'));
  const o = mk('ebb', 'wane', [at(0, 'slinger', 14, 27), at(1, 'hulk', 86, 27)], { fear: false }), q = mine(o); run(o, 3); q.morale = 100; assert.ok(!has(run(o, 200), 'rout'));
});

test('focus fire, ceasefire, scouts', () => {
  const g = field('ebb', 'wane', [at(0, 'slinger', 24, 20, { stance: 'hold' }), at(1, 'hulk', 29, 18, { stance: 'hold' }), at(1, 'stripper', 29, 22, { stance: 'hold' })]); g.players[1].ceasefire = true; run(g, 6); const t = mine(g, 1, 1), o = mine(g, 1, 0), full = o.units.reduce((a, u) => a + u.hp, 0);
  run(g, 60, [{ p: 0, type: 'focusFire', squad: mine(g).id, target: t.id }]); assert.equal(o.units.reduce((a, u) => a + u.hp, 0), full, 'only the marked squad is shot'); assert.ok(t.units.length < 4 || t.units.some((u) => u.hp < 560));
  const c = field('ebb', 'wane', [at(0, 'slinger', 24, 20), at(1, 'thrower', 28, 20)]); assert.ok(!has(run(c, 100, [{ p: 0, type: 'ceasefire', on: true }, { p: 1, type: 'ceasefire', on: true }]), 'shot'));
  const n = mk('ebb', 'wane', [at(0, 'warden', 12, 27), at(1, 'thrower', 80, 27)]); run(n, 1, [{ p: 0, type: 'scout', ...pt(78, 27) }]); const ev = run(n, 280); assert.ok(view(n, 0).squads.some((q) => q.owner === 1)); ev.push(...run(n, 200)); assert.ok(has(ev, 'scoutLost')); assert.equal(canDo(n, 0, { type: 'scout', ...pt(78, 27) }).reason, 'cooldown'); assert.ok(view(n, 0).me.scout.cd > 0);
});

test('tech: a visible building; destroyed = lost, can be built again', () => {
  const g = mk('ebb', 'wane', [at(0, 'warden', 12, 27), at(1, 'hulk', 86, 27)]); rich(g); g.tick = TECH.open[0]; g.tide.at = g.tick + 900; let ev = run(g, TECH.time + 2, [{ p: 0, type: 'tech', fork: 0, choice: 'longReach' }]); assert.ok(has(ev, 'techDone')); assert.equal(view(g, 0).me.tech[0].done, true); st(g, 'tech', 0).dmg = 1e6; ev = run(g, 2); assert.ok(has(ev, 'structLost', { kind: 'tech' })); assert.equal(g.players[0].tech[0], null); rich(g); assert.ok(canDo(g, 0, { type: 'tech', fork: 0, choice: 'deepVortex' }).ok);
});

test('claim on arrival: a standing order, no link needed; raided wells come back', () => {
  const g = mk('wane', 'chord', [at(0, 'hulk', 12, 30), at(1, 'piler', 86, 27)]), w = g.structs.find((s) => s.kind === 'well' && s.no === 1); assert.equal(canDo(g, 0, { type: 'claim', well: w.id }).reason, 'noLink');
  const ev = run(g, 700, [{ ...move(mine(g), 16, 41), claim: w.id }]); assert.ok(has(ev, 'claimed', { well: w.id, owner: 0 })); assert.equal(w.p, 0);
});

test('endgame: notice at 7:00, the side with fewer gates bleeds from 8:00, even gates look at the centre', () => {
  const g = mk('ebb', 'wane', [at(0, 'warden', 48, 11), at(1, 'hulk', 86, 27)], { endgame: true, link: false }); g.tick = END.notice - 110; g.tide.at = g.tick + 900; let ev = run(g, 120); assert.ok(has(ev, 'gate', { owner: 0 })); assert.ok(has(ev, 'endgameSoon'));
  g.tick = END.start - 2; g.tide.at = g.tick + 900; const b = st(g, 'core', 1), a = st(g, 'core', 0); run(g, 203); assert.ok(Math.abs((b.hpMax - b.hp) / b.hpMax - 0.1) < 0.02, 'about 1 % a second'); assert.equal(a.hp, a.hpMax);
  st(g, 'gate', undefined, 1).p = 1; const h = b.hp; run(g, 100); assert.ok(a.hp < a.hpMax && b.hp < h, 'nobody in the centre: both bleed'); st(g, 'centre').p = 0; const c = a.hp; run(g, 100); assert.equal(a.hp >= c, true); g.tick = END.hurry; ev = run(g, 2000); assert.ok(has(ev, 'gameOver', { winner: 0 })); const end = hash(g); step(g, []); assert.equal(hash(g), end);
});

test('option switches: units plain / stance / auto, link, fear all run and differ', () => {
  const H = new Set(); for (const o of [{ units: 'plain' }, {}, { units: 'auto' }, { link: false }, { fear: false }]) { const g = playMatch({ a: 'ebb', b: 'wane', seed: 2, max: 3000, options: o }); H.add(hash(g)); if (o.link === false) assert.ok(g.squads.every((s) => s.linked)); } assert.equal(H.size, 5);
});

test('missions: own start, triggers and victory inside the sim', () => {
  const g = createGame({ seed: 1, mission: { id: 'm1', map: 'basin', players: [{ faction: 'ebb' }, { faction: 'wane' }], options: { endgame: false },
    start: { tide: { phase: 'ebb', ticksLeft: 600 }, players: [{ money: 100, charges: 1 }, { money: 0 }], squads: [at(0, 'warden', 12, 20, { tag: 'hero' }), at(1, 'hulk', 40, 20, { tag: 'foe' })] },
    goals: [{ id: 'reach', if: { area: { tag: 'hero', ...pt(20, 20), r: 3 * C } } }],
    triggers: [{ id: 'hi', if: { at: 10 }, do: { say: 'm1.hello', who: 'yuan' } }, { id: 'more', if: { fired: 'hi' }, delay: 40, do: [{ spawn: at(1, 'tinder', 50, 20, { order: { type: 'move', path: [pt(20, 20)] } }) }, { flag: 'wave' }] }, { id: 'fn', if: (q) => q.tick > 30, do: () => ({ money: [0, 50] }) }],
    win: { all: [{ flag: 'wave' }, { wiped: 1 }] }, lose: { dead: 'hero' } } });
  assert.equal(view(g, 0).tide.phase, 'ebb'); let ev = run(g, 300, [move(mine(g), 20, 20)]); assert.ok(has(ev, 'missionEvent', { key: 'm1.hello' })); assert.ok(has(ev, 'goalDone')); assert.equal(g.squads.filter((s) => s.p === 1).length, 2); for (const s of g.squads.filter((q) => q.p === 1)) for (const u of s.units) u.dmg = 1e6; ev = run(g, 10); assert.ok(has(ev, 'gameOver', { winner: 0, reason: 'mission' }));
});

test('combat: equal squads fight about 12 to 15 s on average, the triangle holds', () => {
  const sec = []; for (const u in UNITS) if (['heavy', 'ranged', 'fast'].includes(UNITS[u].cls)) sec.push(duel(u, u).sec); const avg = sec.reduce((a, b) => a + b) / sec.length; assert.ok(avg > 11 && avg < 16, 'mean ' + avg.toFixed(1) + ' of ' + sec.join());
  const by = (f, c) => ROSTER[f].find((u) => UNITS[u].cls === c); let bad = [];
  for (const a of ['ebb', 'wane', 'chord']) for (const b of ['ebb', 'wane', 'chord']) for (const [x, y] of [['fast', 'ranged'], ['ranged', 'heavy'], ['heavy', 'fast']]) { const r = duel(by(a, x), by(b, y)), q = duel(by(b, y), by(a, x)); if (r.win !== 0 || q.win !== 1) bad.push(by(a, x) + '>' + by(b, y)); } assert.deepEqual(bad, []);
});

test('nobody gets stuck: crowds through chokes, both ways at once, on every map and tide', () => {
  for (const map of MAPS) {
    const m = getMap(map), sq = []; for (let i = 0; i < 5; i++) sq.push({ p: 0, unit: ROSTER.ebb[i], x: m.starts[0].x + C * 4, y: m.starts[0].y + (i - 2) * 2 * C }, { p: 1, unit: ROSTER.wane[i], x: m.starts[1].x - C * 4, y: m.starts[1].y + (i - 2) * 2 * C });
    const g = mk('ebb', 'wane', sq, { link: false, fear: false }, {}, map); run(g, 2); const spots = [...m.wells, ...m.gates, m.centre, ...m.relays]; let s = 77; const rnd = (n) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n; const all = g.squads.slice(); let trips = 0, late = [];
    for (let leg = 0; leg < 6; leg++) {
      const cmds = [{ p: 0, type: 'ceasefire', on: true }, { p: 1, type: 'ceasefire', on: true }], to = new Map(); for (const q of all) { const d = leg < 2 ? m.starts[q.p === leg ? 1 : 0] : spots[rnd(spots.length)]; to.set(q.id, d); cmds.push({ p: q.p, type: 'move', squad: q.id, path: [{ x: d.x, y: d.y }], mode: 'move' }); }
      run(g, 1500, cmds); for (const q of all) { trips++; const d = to.get(q.id); if (q.order || Math.hypot(q.x - d.x, q.y - d.y) > 6 * C) late.push(`${map} leg ${leg} ${q.unit} ${(q.x / C).toFixed(1)},${(q.y / C).toFixed(1)} -> ${(d.x / C) | 0},${(d.y / C) | 0} ${q.order ? 'order' : 'gave up'}`); }
      for (const q of all) for (const u of q.units) assert.notEqual(m.terrain[(u.y >> 8) * m.w + (u.x >> 8)], 2, 'inside a cliff');
    }
    assert.deepEqual(late, [], `${late.length} of ${trips}`); assert.equal(g.players[0].stats.stuck + g.players[1].stats.stuck, 0);
  }
});

test('full matches: every pairing ends in under 11 minutes', () => {
  for (const map of ['narrows', 'shelf']) for (const [a, b] of [['ebb', 'wane'], ['ebb', 'chord'], ['wane', 'chord'], ['wane', 'ebb'], ['chord', 'ebb'], ['chord', 'wane']]) { const g = playMatch({ a, b, seed: 21, map }); assert.ok(g.result, a + b); assert.ok(g.tick < 13200, `${a} ${b} ${g.tick}`); assert.equal(g.players[0].stats.stuck + g.players[1].stats.stuck, 0, 'stuck squads'); }
});

test('speed: an 80-unit battle stays far below 1 ms a step', () => {
  const g = battle(5); assert.ok(g._un.size >= 80); const go = (p) => ({ p, type: 'move', squad: 'all', path: [pt(32, 20)] }); run(g, 60, [go(0), go(1)]); const t = performance.now(); run(g, 240); const ms = (performance.now() - t) / 240; assert.ok(ms < 1, ms.toFixed(3));
});
