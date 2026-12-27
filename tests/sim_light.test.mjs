// The light rule and the flag. Run: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, view, hash, canDo } from '../js/sim/index.js';
import { LIGHT, C, S } from '../js/sim/data.js';
import { FLAG_R } from '../js/sim/light.js';
import { playMatch } from '../tools/match.mjs';
const pt = (x, y) => ({ x: Math.round(x * C), y: Math.round(y * C) });
const at = (p, unit, x, y, o = {}) => ({ p, unit, ...pt(x, y), ...o });
const mk = (squads, a = 'ebb', b = 'wane', o = {}) => createGame({ seed: 3, mission: { id: 't', map: 'narrows', players: [{ faction: a }, { faction: b }], options: { strike: true, endgame: false, link: false, ...o }, start: { squads: [...squads, at(1, 'hulk', 90, 45)] } } });
const run = (g, n, cmds = []) => { const ev = []; for (let i = 0; i < n; i++) { step(g, i ? [] : cmds); ev.push(...g.events); } return ev; };
const move = (s, x, y) => ({ p: 0, type: 'move', squad: s.id, path: [pt(x, y)] });
const has = (ev, type, m = {}) => ev.some((e) => e.type === type && Object.keys(m).every((k) => e[k] === m[k]));

test('light: an order takes distance / 20 cells per second, at most 5 s, and is on show from the first tick', () => {
  const g = mk([at(0, 'warden', 48, 27)]), s = g.squads[0]; run(g, 2);
  const r = canDo(g, 0, move(s, 60, 27)); assert.ok(r.ok); assert.ok(Math.abs(r.eta - 40) <= 1, 'eta ' + r.eta);
  run(g, 1, [move(s, 60, 27)]); const o = view(g, 0).orders[0]; assert.deepEqual([o.squad, o.x0, o.y0, o.kind, o.t0], [s.id, ...Object.values(pt(8, 27)), 'move', g.tick]); assert.equal(o.t1 - o.t0, r.eta); assert.equal(view(g, 1).orders.length, 0); assert.equal(s.order, null);
  let n = 0; while (!s.order) { step(g, []); n++; } assert.ok(Math.abs(n - r.eta) <= 1); assert.equal(view(g, 0).orders.length, 0);
  const h = mk([at(0, 'ferry', 94, 52)]), f = h.squads[0]; run(h, 2); assert.ok(canDo(h, 0, move(f, 50, 27)).eta <= LIGHT.max);
  const i = mk([at(0, 'warden', 48, 27)], 'ebb', 'wane', { light: false }); run(i, 1, [move(i.squads[0], 60, 27)]); assert.ok(i.squads[0].order); assert.equal(canDo(i, 0, { type: 'flag', squad: i.squads[0].id }).reason, 'notOpen');
});
test('light: a later order never overtakes an earlier one, even from nearer by', () => {
  const g = mk([at(0, 'warden', 60, 27), at(0, 'slinger', 62, 27)]), [a, b] = g.squads; run(g, 1, [{ p: 0, type: 'flag', squad: b.id }]); run(g, LIGHT.board - 2);
  run(g, 1, [{ p: 0, type: 'stance', squad: a.id, stance: 'hold' }]); run(g, 3); assert.equal(g.players[0].flag.sq, b.id); run(g, 1, [{ p: 0, type: 'stance', squad: a.id, stance: 'preserve' }]);
  assert.equal(a.stance, 'skirmish'); const v = view(g, 0).orders; assert.equal(v.length, 2); assert.equal(v[1].t1, v[0].t1, 'the second ring waits for the first'); const ids = run(g, 70).filter((e) => e.type === 'orderHere').map((e) => e.id); assert.deepEqual(ids, v.map((o) => o.id)); assert.equal(a.stance, 'preserve');
});
test('light: abilities, transports, retreat and the fall back order travel too; money and buildings do not', () => {
  const g = mk([at(0, 'caller', 40, 27), at(0, 'ferry', 42, 27), at(0, 'warden', 44, 30)]), [c, f, w] = g.squads; run(g, 2);
  let ev = run(g, 1, [{ p: 0, type: 'ability', squad: c.id, ...pt(41, 25) }, { p: 0, type: 'retreat', squad: w.id }, { p: 0, type: 'priority', lane: 'tech' }]); assert.ok(!has(ev, 'abilityCast')); assert.equal(w.order, null); assert.equal(g.players[0].priority, 'tech'); assert.equal(canDo(g, 0, { type: 'ability', squad: c.id, ...pt(41, 25) }).reason, 'cooldown');
  ev = run(g, 40); assert.ok(has(ev, 'abilityCast')); assert.equal(w.order.type, 'retreat');
  run(g, 1, [{ p: 0, type: 'load', squad: c.id, transport: f.id }]); run(g, 20); assert.equal(c.order, null); run(g, 120); assert.equal(f.cargo, c.id);
  ev = run(g, 1, [{ p: 0, type: 'faction', slot: 1 }]); assert.ok(has(ev, 'fallBack')); assert.equal(w.fall, 0); assert.equal(canDo(g, 0, { type: 'faction', slot: 1 }).reason, 'cooldown'); run(g, 45); assert.ok(w.fall > g.tick);
});
test('flag: 3 s to board, acts at once, small link circle, orders leave from it; lost with the squad, silent for 3 s: orders given meanwhile wait, then go', () => {
  const g = mk([at(0, 'warden', 60, 27), at(0, 'slinger', 63, 27)], 'wane', 'ebb', { link: true }); const [a, b] = g.squads; a.linked = true;
  run(g, 1, [{ p: 0, type: 'flag', squad: a.id }]); let v = view(g, 0).me.flag; assert.deepEqual([v.squad, v.to, v.movingUntil], [null, a.id, g.tick + LIGHT.board]); run(g, LIGHT.board); v = view(g, 0); assert.equal(v.me.flag.squad, a.id); assert.ok(v.links.some((l) => l.flag && l.r === FLAG_R));
  run(g, 20); assert.ok(a.linked && b.linked, 'both inside the small circle'); run(g, 1, [move(a, 64, 27), move(b, 66, 27)]); assert.ok(a.order); assert.equal(b.order, null); run(g, 5); assert.ok(b.order);
  for (const u of a.units) u.dmg = 1e6; const ev = run(g, 1); assert.ok(has(ev, 'flagLost', { squad: a.id })); v = view(g, 0).me.flag; assert.equal(v.squad, null); assert.equal(v.silentUntil, g.tick + S(3)); assert.equal(v.x, 8 * C);
  const wait = canDo(g, 0, move(b, 60, 27)); assert.ok(wait.ok && wait.eta > S(3)); assert.equal(canDo(g, 0, { type: 'strike', ...pt(50, 27) }).reason, 'silent'); assert.ok(canDo(g, 0, { type: 'priority', lane: 'tech' }).ok);
  const e1 = run(g, 1, [move(b, 60, 27)]); assert.ok(has(e1, 'orderSent')); assert.equal(view(g, 0).orders[0].r, 0); run(g, 240); assert.equal(g.flights.length, 0); assert.ok(b.x < 63 * C, 'it went after all'); assert.notEqual(canDo(g, 0, { type: 'strike', ...pt(50, 27) }).reason, 'silent');
});
test('flag: boarding a squad that dies is called off; back to the core on request; any squad can carry it, in link or not', () => {
  const g = mk([at(0, 'warden', 14, 27), at(0, 'slinger', 14, 30)], 'ebb', 'wane', { link: true }), [a, b] = g.squads; run(g, 1, [{ p: 0, type: 'flag', squad: a.id }]); run(g, 5); for (const u of a.units) u.dmg = 1e6; assert.ok(has(run(g, 2), 'flagStay')); assert.equal(view(g, 0).me.flag.silentUntil, 0);
  run(g, 1, [{ p: 0, type: 'flag', squad: b.id }]); run(g, 61); assert.equal(g.players[0].flag.sq, b.id); run(g, 1, [{ p: 0, type: 'flag', squad: null }]); run(g, 61); assert.equal(g.players[0].flag.sq, 0);
  const h = mk([0, 1, 2, 3, 4].map((i) => at(0, i ? 'slinger' : 'warden', 40 + 9 * i, 27, { linked: false })), 'ebb', 'wane', { link: true }); for (const q of h.squads.filter((x) => x.p === 0)) { const r = canDo(h, 0, { type: 'flag', squad: q.id }); assert.ok(r.ok, 'any living squad takes the flag'); }
  const far = h.squads[4]; run(h, 1, [{ p: 0, type: 'flag', squad: far.id }]); const until = view(h, 0).me.flag.movingUntil; assert.ok(until > h.tick + LIGHT.board + 40 && until <= h.tick + LIGHT.board + 120); run(h, until - h.tick); assert.equal(view(h, 0).me.flag.squad, far.id); run(h, 12); assert.ok(far.linked, 'and is in link from then on');
});
test('light: whole matches with flags on the move stay deterministic', () => {
  const play = () => { const log = [], g = playMatch({ a: 'chord', b: 'wane', seed: 8, map: 'crest', max: 5000, onTick: (q) => { if (q.tick % 250 === 0) log.push(hash(q)); } }); return [log, g.players.map((p) => p.stats)]; }; assert.deepEqual(play(), play());
});
