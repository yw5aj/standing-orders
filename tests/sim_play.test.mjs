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
