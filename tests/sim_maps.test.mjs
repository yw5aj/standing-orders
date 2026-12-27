// The three battlefields and what is special on each. Run: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, view, getMap, SKIRMISH_MAPS } from '../js/sim/index.js';
import { UNITS, C, S } from '../js/sim/data.js';
import { makeNav, field, NAV } from '../js/sim/nav.js';
const pt = (x, y) => ({ x: Math.round(x * C), y: Math.round(y * C) });
const at = (p, unit, x, y, o = {}) => ({ p, unit, ...pt(x, y), ...o });
const mk = (map, squads, a = 'wane', b = 'chord', o = {}, start = {}) => createGame({ seed: 3, mission: { id: 't', map, players: [{ faction: a }, { faction: b }], options: { endgame: false, strike: false, light: false, link: false, fear: false, ...o }, start: { squads, ...start } } });
const run = (g, n, cmds = []) => { const ev = []; for (let i = 0; i < n; i++) { step(g, i ? [] : cmds); ev.push(...g.events); } return ev; };
const go = (s, x, y) => ({ p: s.p, type: 'move', squad: s.id, path: [pt(x, y)], mode: 'move' });

test('skirmish maps: river in the heart, equal under a half turn in ground, ford, current and banks', () => {
  assert.deepEqual(SKIRMISH_MAPS, ['crest', 'ford', 'disc']);
  for (const id of SKIRMISH_MAPS) {
    const m = getMap(id), n = m.terrain.length; let deep = 0;
    for (let i = 0; i < n; i++) { const j = n - 1 - i; if (m.terrain[i] === 3) deep++; assert.equal(m.terrain[i], m.terrain[j]); if (m.ford) assert.equal(m.ford[i], m.ford[j]); if (m.bank) assert.equal(m.bank[j], [0, 2, 1, 3][m.bank[i]]); if (m.flow) { assert.equal(m.flow.x[i] + m.flow.x[j], 0); assert.equal(m.flow.y[i] + m.flow.y[j], 0); } }
    assert.ok(deep > 140, id); assert.equal(m.wells.length, 9); assert.equal(m.wells.filter((w) => w.high && w.main === undefined).length, 3, id + ': three high wells');
    for (const [p, q] of [[m.starts[0], m.starts[1]], [m.gates[0], m.gates[1]], ...m.relays.slice(0, m.relays.length >> 1).map((r, i) => [r, m.relays[(m.relays.length >> 1) + i]])]) assert.deepEqual([p.x + q.x, p.y + q.y], [m.w * C, m.h * C]);
    const nav = makeNav(m), c = (p) => (p.y >> 8) * m.w + (p.x >> 8);
    for (const kind of Object.values(NAV)) { const f = field(nav, kind, c(m.starts[0])).slice(); for (const p of [...m.wells, ...m.gates, m.centre, ...m.starts, ...m.relays, ...m.techSites.flat()]) assert.ok(f[c(p)] < 65535, id + ' kind ' + kind + JSON.stringify(p)); }
  }
});
test('The Crest: whoever stops on the slope slides to his own side, hold keeps station, light craft cross the river and others go round', () => {
  const g = mk('crest', [at(0, 'hulk', 45, 20, { tag: 'a' }), at(0, 'hulk', 45, 6, { stance: 'hold' }), at(1, 'piler', 51, 34)]); g.players[0].ceasefire = g.players[1].ceasefire = true; const [a, b, c] = g.squads; run(g, 160); assert.ok(a.x < 40 * C); assert.ok(Math.abs(b.x - 45 * C) < C); assert.ok(c.x > 56 * C);
  const time = (unit) => { const h = mk('crest', [at(0, unit, 38, 22)]), s = h.squads[0]; run(h, 1, [go(s, 23, 32)]); let deep = 0, n = 0; while (s.order && n++ < 900) { step(h, []); if (h.map.terrain[(s.y >> 8) * 96 + (s.x >> 8)] === 3) deep++; } return [deep, n]; }; assert.ok(time('tinder')[0] > 5); assert.equal(time('hulk')[0], 0); assert.ok(time('hulk')[1] < 900);
});
test('The Ford: dry at ebb, slow and burning at flood; the flood parts the net, a cable does not mind; idle squads step out', () => {
  const cross = (phase, unit) => { const g = mk('ford', [at(0, unit, 42, 43)], 'wane', 'chord', {}, { tide: { phase, ticksLeft: 5000 } }), s = g.squads[0], hp = UNITS[unit].hp; run(g, 1, [go(s, 34, 43)]); let n = 0; while (s.order && n++ < 1500) step(g, []); return [n, Math.min(...s.units.map((u) => u.hp)) / hp]; };
  const dry = cross('ebb', 'hulk'), wet = cross('flood', 'hulk'), fly = cross('flood', 'tinder'); assert.equal(dry[1], 1); assert.ok(wet[1] < 0.95 && wet[1] > 0.3, 'health ' + wet[1]); assert.ok(wet[0] > dry[0] * 1.5); assert.equal(fly[1], 1);
  const g = mk('ford', [at(0, 'thrower', 41, 43), at(0, 'thrower', 30, 43)], 'wane', 'chord', { link: true }, { tide: { phase: 'ebb', ticksLeft: 200 }, relays: [{ p: 0, ...pt(20, 26) }, { p: 0, ...pt(24, 43) }, { p: 0, ...pt(33, 40) }] }), [a] = g.squads; run(g, 190); assert.ok(a.linked); run(g, 300); assert.equal(g.map.ford[(a.y >> 8) * 96 + (a.x >> 8)], 0, 'left the ford by itself'); assert.equal(a.units.length, a.max); assert.equal(view(g, 0).tide.live, true);
  const n = (fac) => { const h = mk('ford', [], fac, 'ebb', { link: true }, { tide: { phase: 'ebb', ticksLeft: 100 }, wells: [{ i: 3, p: 0 }], relays: [{ p: 0, ...pt(20, 26) }, { p: 0, ...pt(38, 27) }, { p: 0, ...pt(57, 27) }] }); run(h, 50); const w = h.structs.find((s) => s.kind === 'relay' && s.p === 0 && s.x > 40 * C), before = w.net; run(h, 100); return [before, w.net]; }; assert.deepEqual(n('wane'), [true, false]); assert.deepEqual(n('chord'), [true, true]);
});
test('The Disc: everybody is carried round, faster inside; marches use the current and slow squads still get anywhere', () => {
  const drift = (y) => { const g = mk('disc', [at(0, 'hulk', 41, y)]), s = g.squads[0], x = s.x; run(g, 100); return s.x - x; }; const outer = drift(7), mid = drift(15); assert.ok(outer > C, 'outer ' + outer); assert.ok(mid > outer * 1.5, 'mid ' + mid);
  const t = (x0, x1) => { const g = mk('disc', [at(0, 'hulk', x0, 15)]), s = g.squads[0]; run(g, 1, [go(s, x1, 15)]); let n = 0; while (s.order && n++ < 3000) step(g, []); return n; }; assert.ok(t(38, 58) * 1.4 < t(58, 38), 'with the current / against it');
  const g = mk('disc', [at(0, 'leviathan', 60, 40)], 'ebb', 'wane', {}, { tide: { phase: 'ebb', ticksLeft: 9000 } }), s = g.squads[0]; run(g, 1, [go(s, 66, 36)]); let n = 0; while (s.order && n++ < 4000) step(g, []); assert.ok(Math.hypot(s.x - 66 * C, s.y - 36 * C) < 5 * C, `${s.x / C} ${s.y / C}`); assert.equal(g.players[0].stats.stuck, 0);
});
