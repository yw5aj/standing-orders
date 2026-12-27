// What the first players stumbled over (27 Dec): every line here was a complaint once. Run: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, view, canDo } from '../js/sim/index.js';
import { ECON, C, S } from '../js/sim/data.js';
import { missions } from '../js/story/index.js';
const pt = (x, y) => ({ x: Math.round(x * C), y: Math.round(y * C) });
const at = (p, unit, x, y, o = {}) => ({ p, unit, ...pt(x, y), ...o });
const mk = (squads, a = 'wane', b = 'ebb', o = {}, start = {}) => createGame({ seed: 3, mission: { id: 't', map: 'narrows', players: [{ faction: a }, { faction: b }], options: { endgame: false, ...o }, start: { squads: [...squads, at(1, 'warden', 90, 45)], tide: { live: false }, ...start } } });
const run = (g, n, cmds = []) => { const ev = []; for (let i = 0; i < n; i++) { step(g, i ? [] : cmds); ev.push(...g.events); } return ev; };
const has = (ev, type, m = {}) => ev.some((e) => e.type === type && Object.keys(m).every((k) => e[k] === m[k]));
const move = (s, x, y, o = {}) => ({ p: 0, type: 'move', squad: s.id, path: [pt(x, y)], mode: 'attack', ...o });

test('mission 2: two squads sent to the broken towers with the bare finger take them, in link or not, also when dropped a little beside', () => {
  const m = missions.find((q) => q.id === 'm2'), g = createGame({ seed: 1, mission: m, players: m.players }), sq = (t) => g._sq.get(g.mission.tags[t]), w = (i) => g.structs.find((s) => s.kind === 'well' && s.no === i);
  run(g, 200); const go = (t, i, dx, dy) => ({ p: 0, type: 'move', squad: sq(t).id, path: [{ x: w(i).x + dx * C, y: w(i).y + dy * C }], mode: 'attack' });
  const ev = run(g, 420, [go('pillar', 1, 2, 1), go('lash', 2, -1, 1)]); assert.ok(has(ev, 'linkLost')); assert.equal(w(1).p, 0); assert.equal(w(2).p, 0); assert.ok(w(1).done && w(2).done);
});
test('a claim does not give up because an enemy stood near when the squad came; a later order ends it', () => {
  const g = mk([at(0, 'hulk', 20, 43.5, { stance: 'hold' }), at(1, 'slinger', 20, 40.5, { tag: 'x' })], 'wane', 'ebb', { link: false }), s = g.squads[0], w = g.structs.find((q) => q.kind === 'well' && q.no === 1); g.players[0].ceasefire = g.players[1].ceasefire = true;
  run(g, 700, [move(s, 16, 43.5)]); assert.equal(w.p, -1); assert.equal(s.dig, w.id); for (const u of g._sq.get(g.mission.tags.x).units) u.dmg = 1e6; run(g, 60); assert.equal(w.p, 0);
});
test('a well you hold is heard from: a squad on it is in link, however far from home', () => {
  const g = mk([at(0, 'hulk', 48, 24, { linked: false })], 'wane', 'ebb', {}, { wells: [{ i: 8, p: 0 }] }); run(g, 20); assert.equal(g.squads[0].linked, true); assert.ok(view(g, 0).links.some((l) => l.x === 48 * C));
  const h = mk([at(0, 'piler', 48, 24, { linked: false })], 'chord', 'ebb', {}, { wells: [{ i: 8, p: 0 }] }); run(h, 20); assert.equal(h.squads[0].linked, true); assert.equal(h.players[0].wellsConn, 1, 'but it is not on the cables');
});
test('beacons: any squad plants one where it stands, by boat if need be, paid at the tap; money comes back when it cannot be', () => {
  const g = mk([at(0, 'thrower', 34, 27, { linked: false }), at(0, 'hulk', 10, 27)]), s = g.squads[0]; for (const l in g.players[0].lanes) g.players[0].lanes[l] = 0; assert.equal(canDo(g, 0, { type: 'buildRelay', squad: s.id }).reason, 'money'); g.players[0].lanes.expand = 6000; run(g, 2, []); g.players[0].lanes.expand = 6000;
  const r = canDo(g, 0, { type: 'buildRelay', squad: s.id }); assert.ok(r.ok && r.boat && r.eta >= 40 && r.eta <= 120); assert.equal(typeof r.joins, 'boolean'); run(g, 1, [{ p: 0, type: 'buildRelay', squad: s.id }]); assert.equal(g.players[0].lanes.expand, 1000); assert.equal(g.structs.filter((q) => q.kind === 'relay' && q.p === 0).length, 0);
  run(g, r.eta + ECON.relayTime + 2); const b = g.structs.find((q) => q.kind === 'relay' && q.p === 0); assert.ok(b && b.done); assert.ok(Math.hypot(b.x - s.x, b.y - s.y) < 6 * C);
  g.players[0].lanes.expand = 5000; const k = g.squads[1]; run(g, 1, [move(k, 60, 27)]); run(g, 500); k.linked = false; g.players[0].lanes.expand = 5000; run(g, 1, [{ p: 0, type: 'buildRelay', squad: k.id }]); for (const u of k.units) u.dmg = 1e6; run(g, 130); assert.ok(g.players[0].lanes.expand >= 5000, 'refunded');
});
test('an army that is gone opens every purse for troops; a purse with nothing left to buy pours into the army', () => {
  const g = mk([]), l = g.players[0].lanes; l.army = 1000; l.expand = 9000; l.tech = 5000; assert.equal(view(g, 0).me.troops, 150); const r = canDo(g, 0, { type: 'buy', unit: 'hulk' }); assert.ok(r.ok && !r.queued); run(g, 1, [{ p: 0, type: 'buy', unit: 'hulk' }]); assert.equal(g.players[0].training.length, 1); assert.equal(l.army + l.expand + l.tech, 3000); assert.ok(canDo(g, 0, { type: 'buy', unit: 'thrower' }).queued, 'one squad, then the usual rules');
  const h = mk([at(0, 'hulk', 10, 27)], 'wane', 'ebb', { tech: false }), k = h.players[0].lanes; k.tech = 7000; const a = k.army; run(h, 100); assert.equal(k.tech, 0); assert.ok(k.army >= a + 7000);
});
test('late game: at the cap money still buys levels and hulls, each dearer than the last', () => {
  const g = mk([1, 2, 3, 4, 5].map((i) => at(0, 'hulk', 8 + i, 24 + i))), s = g.squads[0]; g.players[0].lanes.army = 90000; assert.ok(view(g, 0).me.late.on); const cap = view(g, 0).me.cap; const buy = (c) => { const a = g.players[0].lanes.army; assert.ok(canDo(g, 0, c).ok, canDo(g, 0, c).reason); run(g, 1, [{ p: 0, ...c }]); return a - g.players[0].lanes.army; };
  const a = buy({ type: 'upgrade', squad: s.id }), b = buy({ type: 'upgrade', squad: g.squads[1].id }); assert.ok(a >= 8000 && b > a); assert.ok(view(g, 0).me.cap > cap); const h = g.squads[2]; for (const u of h.units.splice(0, 3)) g._un.delete(u.id); const c = buy({ type: 'repair', squad: h.id }); assert.ok(c > 0); assert.equal(h.units.length, h.max); assert.equal(canDo(g, 0, { type: 'repair', squad: h.id }).reason, 'maxLevel');
});
test('hold means hold: a squad told to stay is not drawn away, in link or out, and the long-pressed one shrugs off shots from afar', () => {
  for (const linked of [true, false]) { const g = mk([at(0, 'hulk', 30, 40, { stance: 'hold', linked }), at(1, 'slinger', 35, 40, { ai: { mode: 'path', path: [pt(35, 40), pt(45, 40)], move: 'move' } }), at(1, 'ferry', 34, 38, { ai: { mode: 'guard' } })], 'wane', 'ebb', { fear: false }), s = g.squads[0]; let far = 0; for (let i = 0; i < 400 && s.units.length; i++) { step(g, []); far = Math.max(far, Math.hypot(s.x - 30 * C, s.y - 40 * C)); } assert.ok(far < 3.2 * C, (far / C).toFixed(1)); }
  const hurt = (o) => { const g = mk([at(0, 'hulk', 30, 40, { stance: 'hold', ...o }), at(1, 'slinger', 35.5, 40, { stance: 'hold' })], 'wane', 'ebb', { fear: false, link: false }), s = g.squads[0]; run(g, 200); return s.units.reduce((a, u) => a + u.hp, 0); }; assert.ok(hurt({ keep: true }) > hurt({}));
});
test('openings: three peoples, three beginnings; missions never see them', () => {
  const g = (f, h) => createGame({ seed: 1, map: 'crest', players: [{ faction: f }, { faction: h }] }), u = (q) => q.squads.filter((s) => s.p === 0).map((s) => s.unit + s.level).join();
  const e = g('ebb', 'wane'), w = g('wane', 'ebb'), c = g('chord', 'ebb'); assert.equal(new Set([u(e), u(w), u(c)]).size, 3); assert.equal(view(w, 0).me.flag.squad, w.squads[0].id); assert.equal(c.structs.filter((s) => s.kind === 'relay' && s.p === 0 && !s.done).length, 1); assert.equal(e.structs.filter((s) => s.kind === 'relay' && s.p === 0).length, 2); assert.equal(mk([]).squads.length, 1);
});

test('the flagship is where you are: whoever stands near it is in contact, home net or not, across a burning river too', () => {
  const g = createGame({ seed: 3, mission: { id: 't', map: 'ford', players: [{ faction: 'ebb' }, { faction: 'wane' }], options: { endgame: false }, start: { tide: { phase: 'flood', ticksLeft: 9000 }, flag: 'f', squads: [at(0, 'warden', 38, 20, { tag: 'f', stance: 'hold' }), at(0, 'slinger', 33, 16, { stance: 'hold' }), at(0, 'ferry', 37, 14, { stance: 'hold' }), at(0, 'caller', 60, 20, { stance: 'hold' }), at(0, 'leviathan', 72, 27, { stance: 'hold' })] } } });
  run(g, 100); const [f, a, b, c, d] = g.squads; assert.deepEqual([f, a, b, d].map((s) => s.linked), [true, true, true, false]); const F = g.map.w; assert.ok(F); c.units.forEach((u, i) => { u.x = u.nx = f.x + (i % 2) * 200 + 6 * C; u.y = u.ny = f.y; }); run(g, 15); assert.equal(Math.hypot(c.x - f.x, c.y - f.y) < 8 * C, c.linked);
  assert.equal(view(g, 0).me.flag.r, view(g, 0).links.find((l) => l.flag).r); assert.ok(view(g, 0).me.flag.r >= 7 * C);
});
test('a named target is the target: squads sent onto the core shoot it, answer fire from where they stand and follow nobody', () => {
  const g = mk([at(1, 'ferry', 78, 24, { ai: { mode: 'path', path: [pt(78, 24), pt(60, 14)], move: 'move' } })], 'wane', 'ebb', { link: false, fear: false, light: false }); const s = g.squads[0].p === 0 ? g.squads[0] : null; assert.equal(s, null);
  const h = mk([at(0, 'hulk', 78, 27, { level: 3 }), at(0, 'thrower', 77, 25, { level: 3 }), at(1, 'slinger', 82, 34, { ai: { mode: 'path', path: [pt(82, 34), pt(70, 44)], move: 'move' } })], 'wane', 'ebb', { link: false, fear: false, light: false }), [k, l] = h.squads, core = h.structs.find((q) => q.kind === 'core' && q.p === 1), full = core.hp;
  run(h, 1, [move(k, 87, 27), move(l, 88, 28)]); assert.equal(k.order.mark, core.id); assert.equal(view(h, 0).squads[0].order.target, core.id); for (let i = 0; i < 400; i++) { step(h, []); for (const q of [k, l]) if (q.units.length && i > 160) assert.ok(Math.hypot(q.x - core.x, q.y - core.y) < 9 * C, q.unit + ' left at ' + i); } assert.ok(core.hp < full * 0.9);
});
test('called back means back: after a retreat nobody goes hunting again', () => {
  const g = mk([at(0, 'tinder', 24, 27), at(1, 'leviathan', 20, 27, { ai: { mode: 'path', path: [pt(20, 27), pt(40, 27)], move: 'move' } })], 'wane', 'ebb', { link: false, fear: false, light: false }), s = g.squads[0]; run(g, 1, [{ p: 0, type: 'retreat', squad: s.id }]); let i = 0; while (s.order && i++ < 400) step(g, []); assert.equal(s.stay, true); const x = s.ax, y = s.ay; let far = 0; for (i = 0; i < 400 && s.units.length; i++) { step(g, []); far = Math.max(far, Math.hypot(s.x - x, s.y - y)); } assert.ok(far < 6 * C, (far / C).toFixed(1));
});
test('one order for the whole army: one group, one pace, one arrival', () => {
  const go = (cmd) => { const g = mk([at(0, 'tinder', 12, 22), at(0, 'hulk', 12, 26), at(0, 'furnace', 12, 30), at(0, 'thrower', 12, 34)], 'wane', 'ebb', { link: false, fear: false, light: false }), S4 = g.squads.filter((s) => s.p === 0); run(g, 1, cmd(S4)); const o = new Set(S4.map((s) => s.order.group)), end = S4.map(() => 0); for (let i = 1; i < 1500; i++) { step(g, []); S4.forEach((s, k) => { if (!end[k] && !s.order) end[k] = i; }); } assert.ok(end.every((e) => e > 0)); return [o, Math.max(...end) - Math.min(...end), Math.max(...end)]; };
  const all = go(() => [{ p: 0, type: 'move', squad: 'all', path: [pt(46, 27)] }]), each = go((q) => q.map((s) => move(s, 46, 27))), solo = go((q) => q.map((s, i) => move(s, 46, 27, { group: 100 + i })));
  assert.equal(all[0].size, 1); assert.ok(![...all[0]].includes(0)); assert.equal(each[0].size, 1); assert.ok(all[1] < solo[1] / 2, `${all[1]} against ${solo[1]}`); assert.ok(all[1] < 80, 'spread ' + all[1]); assert.ok(all[2] < solo[2] * 1.25, 'and nobody waits for ever');
});
test('overload: works on any tower that is heard from, also when the finger lands beside it; says why when it cannot', () => {
  const g = mk([at(0, 'piler', 12, 27)], 'chord', 'wane', { light: true }, { wells: [{ i: 8, p: 0 }], relays: [{ p: 0, ...pt(20, 27) }] }), w = g.structs.find((s) => s.no === 8 && s.kind === 'well'); run(g, 3); const c = { type: 'faction', slot: 1, x: w.x + 2 * C, y: w.y + C }; assert.ok(canDo(g, 0, c).ok); const ev = run(g, 1, [{ p: 0, ...c }]); assert.ok(has(ev, 'overload', { id: w.id })); assert.equal(view(g, 0).structures.find((s) => s.id === w.id).state, 'overload'); assert.equal(canDo(g, 0, { ...c }).reason, 'cooldown'); assert.equal(canDo(mk([], 'chord'), 0, { type: 'faction', slot: 1, ...pt(48, 5) }).reason, 'noTarget');
});
test('five squads that arrive together break a bare core in two waves at most; its guns weaken with its hull and the view says how hard they hit', () => {
  for (const [f, kit] of [['ebb', ['warden', 'slinger', 'ferry', 'caller', 'leviathan']], ['wane', ['hulk', 'thrower', 'tinder', 'stripper', 'furnace']], ['chord', ['piler', 'arbalest', 'glider', 'mender', 'bell']]]) {
    const wave = () => kit.map((u, i) => at(0, u, 74, 22 + 2.5 * i, {})), g = createGame({ seed: 3, mission: { id: 't', map: 'crest', players: [{ faction: f }, { faction: f === 'wane' ? 'ebb' : 'wane' }], options: { endgame: false, link: false, light: false }, start: { tide: { live: false }, squads: wave() }, triggers: [{ id: 'two', if: { wiped: 0 }, do: { spawn: wave() } }] } }), core = g.structs.find((s) => s.kind === 'core' && s.p === 1), fire = view(g, 0).structures.find((s) => s.id === core.id).fire; assert.ok(fire.dps > 0 && fire.r > 0);
    const go = () => ({ p: 0, type: 'move', squad: 'all', path: [{ x: core.x, y: core.y }] }); for (let i = 0; i < 4000 && !g.result; i++) step(g, i === 0 || g.mission.fired.two === g.tick ? [go()] : []); assert.equal(g.result && g.result.winner, 0, f);
  }
});
test('the Reef: every lost squad on its way back has a clock in the view, and the clock is honest', () => {
  const g = mk([at(0, 'arbalest', 10, 27)], 'chord', 'wane'); run(g, 5); for (const u of g.squads[0].units) u.dmg = 1e6; run(g, 22); const r = view(g, 0).me.rebuild.list; assert.equal(r.length, 1); const eta = r[0].ticksLeft; let n = 0, ev = []; while (!has(ev, 'trained') && n < 4000) { ev = run(g, 1); n++; } assert.ok(Math.abs(n - eta) <= 60, `said ${eta}, took ${n}`);
});
test('an order that reaches sleepers is kept: given before they fall asleep or while they lie there, it runs when they wake', () => {
  const play = (at0, light) => { const g = createGame({ seed: 3, mission: { id: 't', map: 'narrows', players: [{ faction: 'ebb' }, { faction: 'wane' }], options: { endgame: false, light, link: false }, start: { tide: { live: false }, squads: [at(0, 'warden', 40, 27), at(0, 'slinger', 40, 30), at(0, 'caller', 40, 24)] }, triggers: [{ id: 's', if: { at: 100 }, do: { sleep: { p: 0, ticks: 300 } } }] } }), x = g.squads.map((s) => s.x), ev = [];
    for (let i = 0; i < 900; i++) { if (g.tick === at0) { const r = canDo(g, 0, { type: 'move', squad: g.squads[0].id, path: [pt(52, 27)] }); assert.ok(r.ok); assert.equal(!!r.waits, at0 > 100); } step(g, g.tick === at0 ? [{ p: 0, type: 'move', squad: 'all', path: [pt(52, 27)] }, { p: 0, type: 'ability', squad: g.squads[2].id, ...pt(44, 26) }].slice(0, at0 > 100 ? 1 : 2) : []); ev.push(...g.events); if (g.tick === 395) g.squads.forEach((s, k) => assert.ok(Math.abs(s.x - x[k]) < C, 'asleep means still')); }
    assert.ok(!ev.some((e) => e.type === 'rejected')); if (at0 < 100) assert.ok(ev.some((e) => e.type === 'abilityCast')); return g.squads.map((s, k) => s.x - x[k]); };
  for (const [t, light] of [[90, true], [150, true], [150, false]]) for (const [k, d] of play(t, light).entries()) if (k < 2 || t > 100) assert.ok(d > 8 * C, `ordered at ${t}, light ${light}: squad ${k} went ${(d / C).toFixed(1)}`);
});
