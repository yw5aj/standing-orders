import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, step, view, hash, canDo, aim, trace, STAR, D, S, LIGHT, SKIRMISH_MAPS, getMap, UNITS } from '../js/sim/index.js';
import { sumOf } from '../js/sim/stars.js'; import { kill } from '../js/sim/core.js'; import { player } from '../tools/players.mjs';
const man2 = [{ faction: 'man' }, { faction: 'man' }], bots = (f, st, seed) => f.map((_, i) => player({ style: st[i % st.length], seed: seed * 10 + i }));
function run({ f = ['man', 'man'], st = ['normal'], seed = 1, look = true, each, prep, max = 20000 }) {
  const g = createGame({ seed, map: f.length === 3 ? 'three' : 'pair', players: f.map((faction) => ({ faction })) }), B = bots(f, st, seed); if (prep) prep(g);
  while (!g.result && g.tick < max) { const V = f.map((_, p) => (look ? view(g, p) : null)); if (each) each(g, V); step(g, look ? B.flatMap((b, p) => b.think(V[p]).map((c) => ({ ...c, p }))) : []); }
  return g;
}
for (const f of [['man', 'slow'], ['fall', 'man'], ['man', 'slow', 'fall']]) test(`the closing shows nowhere: ${f}`, () => {
  const seen = []; const a = run({ f, st: ['peace', 'peace'], seed: 5, each: (g, V) => { if (g.tick % 3 === 0 || g.shutAt) seen.push([g.tick, JSON.stringify(V)]); } });
  assert.ok(a.shutAt, 'this match should reach the closing'); assert.equal(a.result.reason, 'noRecord');
  let i = 0; run({ f, st: ['peace', 'peace'], seed: 5, max: a.tick - 1, prep: (g) => { g.prog = -1e13; }, each: (g, V) => { if (seen[i] && seen[i][0] === g.tick) { assert.equal(JSON.stringify(V), seen[i][1], 'tick ' + g.tick); i++; } } });
  assert.ok(i > seen.length - 3);
});
test('looking changes nothing', () => {
  const a = createGame({ seed: 4, players: man2 }), b = createGame({ seed: 4, players: man2 }), B = bots(['man', 'man'], ['normal'], 4);
  for (let t = 0; t < 3000; t++) { const c = B.flatMap((q, p) => q.think(view(a, p)).map((z) => ({ ...z, p }))); step(a, c); step(b, c); } assert.equal(hash(a), hash(b));
});
test('the shown sum always holds the true one, and all state is whole numbers', () => {
  for (const [f, seed] of [[['man', 'man'], 2], [['slow', 'fall'], 3], [['man', 'slow', 'fall'], 7]]) {
    let n = 0, miss = 0; const g = run({ f, st: ['normal', 'greed'], seed, each: (g) => { if (g.tick % 10 !== 1) return; for (const pl of g.players) if (!pl.gone) { n++; const m = sumOf(g); if (m < pl.guess.lo || m > pl.guess.hi) miss++; } } });
    assert.equal(miss, 0, `${miss} of ${n} (${f})`);
    const walk = (o, w) => { for (const k in o) { if (k[0] === '_' || k === 'opt' || k === 'map') continue; const v = o[k]; if (typeof v === 'number') assert.ok(Number.isInteger(v), `${w}.${k} = ${v}`); else if (v && typeof v === 'object') walk(v, w + '.' + k); } }; walk(g, 'g');
  }
});
test('a far death is known when its light comes, not before', () => {
  const make = () => { const g = createGame({ seed: 1, players: man2 }); const q = g.squads.find((s) => s.p === 0 && s.unit === 'picket'); q.x = D(20); q.y = D(20); q.home = { x: q.x, y: q.y }; for (let i = 0; i < 200; i++) step(g, []); return [g, q]; };
  const [a, qa] = make(), [b] = make(); kill(a, qa, 1); const e = view(a, 0).eye, wait = Math.floor(Math.hypot(qa.x - e.x, qa.y - e.y) / LIGHT); assert.ok(wait > 90);
  const order = { p: 0, type: 'move', squad: qa.id, x: 0, y: 0 }; assert.deepEqual(canDo(a, 0, order), canDo(b, 0, order));
  for (let i = 0; i < wait - 6; i++) { const c = i === 5 ? [order] : []; step(a, c); step(b, c); assert.equal(JSON.stringify(view(a, 0)), JSON.stringify(view(b, 0)), 'after ' + i); }
  for (let i = 0; i < 20; i++) step(a, []); assert.ok(!view(a, 0).squads.some((s) => s.id === qa.id));
});
test('nothing beats light: flag and will', () => {
  const g = createGame({ seed: 1, players: man2 }), q = g.squads.find((s) => s.p === 0 && s.unit === 'picket'); q.x = D(20); q.y = 0; q.home = { x: q.x, y: 0 }; for (let i = 0; i < 200; i++) step(g, []);
  assert.ok(canDo(g, 0, { type: 'flag', squad: q.id }).eta > 60 + 100);
  const h = createGame({ seed: 1, players: [{ faction: 'slow' }, { faction: 'man' }] }), s = h.squads[0]; s.x = D(12); s.y = 0; s.home = { x: s.x, y: 0 }; for (let i = 0; i < 200; i++) step(h, []);
  const v = view(h, 0), m = v.squads.find((z) => z.id === s.id), c = { type: 'will', x: m.x, y: m.y, r: D(1), act: 'hold' }; assert.ok(canDo(h, 0, c).eta >= Math.hypot(m.x - v.eye.x, m.y - v.eye.y) / LIGHT);
});
test('no hopping on the spot, one star thrown at a time', () => {
  const g = createGame({ seed: 1, players: [{ faction: 'fall' }, { faction: 'man' }] }), s = g.squads[0]; assert.equal(canDo(g, 0, { type: 'launch', squad: s.id, vx: 0, vy: 0, ticks: 240 }).ok, false);
  const p = g.players[0]; for (const w of g.stars.slice(0, 2)) { w.st = 'core'; w.by = 0; p.pulled.push({ id: w.id, kind: w.kind, mass: w.mass, at: 0, tx: 0, ty: 0 }); p.know.stars[0].push(w.id); p.know.in[w.id] = 1; } p.money = 1e5;
  const c = (i) => ({ p: 0, type: 'fling', star: g.stars[i].id, x: 0, y: 0 }); assert.ok(canDo(g, 0, c(0)).ok); step(g, [c(0)]); assert.equal(canDo(g, 0, c(1)).reason, 'busy');
});
test('a throw lands where it was aimed', () => {
  for (let seed = 1; seed < 9; seed++) { const g = createGame({ seed, players: [{ faction: 'fall' }, { faction: 'man' }] }); for (let i = 0; i < 40; i++) step(g, []); const v = view(g, 0), s = v.squads.find((q) => q.owner === 0), to = { x: D(-5), y: D(12) }, a = aim(v, { squad: s.id, ...to, speed: 90 }); assert.ok(a); const T = trace(v, { squad: s.id, ...a }); step(g, [{ p: 0, type: 'launch', squad: s.id, ...a }]); let l = null; for (let i = 0; i < 300 && !l; i++) { step(g, []); const q = g._sq.get(s.id); if (q.landAt) l = q; } assert.ok(l && Math.hypot(l.x - T.x, l.y - T.y) < 60, `off by ${Math.round(Math.hypot(l.x - T.x, l.y - T.y))}`); }
});
test('maps are fair and complete', () => { for (const id of SKIRMISH_MAPS) { const m = getMap(id); assert.equal(m.cores.length, m.seats); assert.equal(m.stars.length % m.seats, 0); } assert.equal(STAR.iron.time, S(16)); assert.ok(UNITS.picket); });
test('a pull without a named squad finds one, for every people', () => {
  for (const faction of ['man', 'slow', 'fall']) { const g = createGame({ seed: 7, players: [{ faction }, { faction: 'man' }] }); for (let i = 0; i < 8; i++) step(g, []); const L = view(g, 0).stars.map((w) => canDo(g, 0, { type: 'winch', star: w.id })); assert.ok(faction === 'man' ? L.some((r) => r.ok) : L.every((r) => r.ok || r.reason), faction); if (faction !== 'fall') assert.ok(L.some((r) => r.ok && r.squad), faction); }
});
test('stars keep falling in: fair, known in time, and never because of what anybody does', () => {
  const f = [{ faction: 'man' }, { faction: 'fall' }], a = createGame({ seed: 9, players: f }), b = createGame({ seed: 9, players: f }), B = bots(['man', 'fall'], ['greed', 'normal'], 3), log = (g, L) => { for (const w of g.stars) if (w.st === 'falling' && !L.some((q) => q[0] === w.id)) L.push([w.id, g.tick, w.land, w.mass, w.tx, w.ty]); }, A = [], C = []; let firstSeen = 0;
  b.prog = -1e13; for (let t = 0; t < 9000 && !a.result && !b.result; t++) { const V = [view(a, 0), view(a, 1)]; if (!firstSeen && V[0].stars.some((s) => s.state === 'falling')) firstSeen = V[0].tick; step(a, B.flatMap((q, p) => q.think(V[p]).map((z) => ({ ...z, p })))); step(b, []); log(a, A); log(b, C); }
  assert.ok(A.length > 5); const n = Math.min(A.length, C.length); assert.deepEqual(A.slice(0, n), C.slice(0, n)); assert.ok(firstSeen > 0 && A[0][2] - firstSeen > S(20), 'seen in time');
  for (const [, , land, m, x, y] of A) { const twin = A.find((q) => q[2] === land && q[4] === -x && q[5] === -y), alone = A.filter((q) => q[2] === land).length === 1; assert.ok(alone ? Math.abs(x) < D(3) : twin && twin[3] === m, 'fair'); }
});
test('a siege nobody answers is short; the last stand breaks it once', () => {
  const siege = (stand) => { const g = createGame({ seed: 2, players: man2 }); for (const s of g.squads) if (s.p === 0) kill(g, s, 1); const c = g.cores[0]; g.stars.slice(0, 3).forEach((w) => { w.st = 'core'; w.by = 0; g.players[0].pulled.push({ id: w.id, kind: w.kind, mass: w.mass, at: 0, tx: 0, ty: 0 }); });
    for (const s of g.squads) if (s.p === 1) { s.x = c.x + D(3) + s.id % 5 * 100; s.y = c.y + s.id % 7 * 100; s.home = { x: s.x, y: s.y }; } const at = g.tick; let stood = 0; while (!g.result && g.tick < 3000) { const ok = stand && canDo(g, 0, { type: 'stand' }).ok; if (ok) stood = g.tick; step(g, ok ? [{ p: 0, type: 'stand' }] : []); if (stood && stood === g.tick - 1) { assert.equal(g.players[0].pulled.length, 0); assert.equal(c.hooks.length, 0); assert.ok(g.squads.some((s) => s.p === 0 && !s.dead)); assert.equal(canDo(g, 0, { type: 'stand' }).reason, 'cooldown'); } } return [g.tick - at, stood]; };
  const [quick] = siege(false), [long, stood] = siege(true); assert.ok(quick < S(45), `took ${quick / 20} s`); assert.ok(stood && long > quick);
});
test('a squad sent to a star the foe is pulling drives him off and pulls; one that comes too late goes there and holds', () => {
  const set = (foeAt) => { const g = createGame({ seed: 7, players: man2, options: { arrivals: false } }), w = g.stars.find((s) => s.kind === 'white' && Math.abs(s.x) < D(16)), a = g.squads.find((s) => s.p === 0 && s.unit === 'frigate'), b = g.squads.find((s) => s.p === foeAt && s.unit === 'picket'); a.x = w.x - D(14); a.y = w.y; a.home = { x: a.x, y: a.y }; b.x = w.x + D(1); b.y = w.y; b.home = { x: b.x, y: b.y }; for (let i = 0; i < 40; i++) step(g, []); step(g, [{ p: foeAt, type: 'winch', star: w.id, squad: b.id }]); for (let i = 0; i < 160; i++) step(g, []); assert.equal(w.sq, b.id); return [g, w, a, b]; };
  { const [g, w, a, b] = set(1), c = { p: 0, type: 'winch', star: w.id, squad: a.id }; assert.ok(canDo(g, 0, c).ok); step(g, [c]); let took = 0; for (let i = 0; i < 1400 && !took; i++) { step(g, []); if (w.by === 0 && w.sq === a.id) took = g.tick; } assert.ok(took, `foe ${b.dead ? 'dead' : 'alive'}, order ${a.ord && a.ord.type}`); }
  { const [g, w, a, b] = set(0); step(g, []); w.prog = w.max - 100 * 60; a.ord = { type: 'winch', star: w.id, x: w.x, y: w.y, paid: 0 }; let told = 0; for (let i = 0; i < 700; i++) { step(g, []); if (view(g, 0).events.some((e) => e.type === 'rejected' && e.squad === a.id)) told++; } assert.equal(w.st, 'core'); assert.ok(b.id && told === 1, `told ${told}`); assert.ok(Math.hypot(a.x - w.x, a.y - w.y) < D(4), 'it is there'); assert.equal(a.ord && a.ord.type, 'hold'); }
});
const quiet = (faction, o = {}) => createGame({ seed: 5, players: [{ faction }, { faction: 'man' }], options: { arrivals: false, ...o } });
const run4 = (g, n, f) => { for (let i = 0; i < n; i++) { step(g, f ? f(i) || [] : []); } };
const at = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 256;
test('rally: new squads go there by themselves, the thrown ones too, and off is off', () => {
  for (const faction of ['man', 'slow', 'fall']) { const g = quiet(faction, { cut: false }), pl = g.players[0]; pl.money = 1e5; pl.capPlus = 500; step(g, [{ p: 0, type: 'rally', x: D(-22), y: D(4) }]); run4(g, 120); assert.ok(view(g, 0).me.rally, faction);
    const old = new Set(g.squads.map((s) => s.id)); step(g, [{ p: 0, type: 'buy', unit: { man: 'picket', slow: 'mote', fall: 'shard' }[faction] }]); run4(g, 700); const s = g.squads.find((q) => q.p === 0 && !old.has(q.id)); assert.ok(s, faction + ' built'); assert.ok(at(s, pl.rally) < 5, `${faction}: ${at(s, pl.rally).toFixed(1)} cells away`);
    step(g, [{ p: 0, type: 'rally', x: null }]); run4(g, 120); assert.equal(view(g, 0).me.rally, null); old.add(s.id); step(g, [{ p: 0, type: 'buy', unit: { man: 'picket', slow: 'mote', fall: 'shard' }[faction] }]); run4(g, 500); const n = g.squads.find((q) => q.p === 0 && !old.has(q.id)); assert.ok(n && at(n, g.cores[0]) < 14, faction + ' stays home'); }
});
test('escort: the flagship keeps behind the army until it is moved by hand', () => {
  const g = quiet('man'), f = g.squads.find((s) => s.p === 0 && s.unit === 'flagship'), army = g.squads.filter((s) => s.p === 0 && s !== f); run4(g, 10); step(g, [{ p: 0, type: 'escort', on: true }, { p: 0, type: 'move', squads: army.map((s) => s.id), x: D(-8), y: D(20), then: 'hold' }]); run4(g, 700);
  const mid = { x: army.reduce((a, s) => a + s.x, 0) / army.length, y: army.reduce((a, s) => a + s.y, 0) / army.length }, c = g.cores[0]; assert.ok(at(f, mid) > 4 && at(f, mid) < 13, `${at(f, mid).toFixed(1)} behind`); assert.ok(at(f, c) < at(mid, c));
  step(g, [{ p: 0, type: 'move', squad: f.id, x: c.x, y: c.y }]); run4(g, 600); assert.equal(view(g, 0).me.escort, false); assert.ok(at(f, c) < 6, `${at(f, c).toFixed(1)}`);
});
test('care: the hurt go home, mend and come back; without it they stay', () => {
  for (const on of [true, false]) { const g = quiet('man'), s = g.squads.find((q) => q.p === 0 && q.unit === 'frigate'); s.x = D(-14); s.y = D(10); s.home = { x: s.x, y: s.y }; run4(g, 60); step(g, [{ p: 0, type: 'rally', x: D(-20), y: D(8) }, ...(on ? [] : [{ p: 0, type: 'care', squad: s.id, on: false }])]); run4(g, 120); const full = s.hp; s.hp = Math.floor(full / 5); s.n = 1;
    let home = false, back = false; run4(g, 2400, () => { if (at(s, g.cores[0]) < 8) home = true; if (home && s.hp > full * 0.88 && at(s, { x: D(-20), y: D(8) }) < 9) back = true; }); assert.equal(home, on, 'home'); if (on) assert.ok(back, `hp ${s.hp} of ${full}, ${at(s, g.cores[0]).toFixed(1)} from home`); }
});
test('a star that fell in can be thrown out from where it lies, and its mass is gone', () => {
  const g = createGame({ seed: 5, players: man2 }); run4(g, 1410); const w = g.stars.find((q) => q.land && q.st === 'free'); assert.ok(w); const s = g.squads.find((q) => q.p === 0 && q.unit === 'frigate'); s.x = w.x + D(1); s.y = w.y; s.home = { x: s.x, y: s.y }; s.ord = null; run4(g, 200);
  const before = sumOf(g), c = { p: 0, type: 'fling', star: w.id, squad: s.id, x: D(40), y: D(30) }; assert.deepEqual([canDo(g, 0, c).ok, canDo(g, 0, c).cost], [true, 0]); step(g, [c]); let out = 0, told = false; run4(g, 1500, () => { if (!out && w.st === 'fling') out = g.tick; if (g.inbox[0].some((e) => e.type === 'starOut' && e.star === w.id)) told = true; });
  assert.ok(out && told); assert.equal(w.st, 'gone'); assert.equal(g.players[0].pulled.length, 0); assert.ok(g.rec.pulls.some((q) => q.star === w.id && q.kind === 'out')); const fell = g.rec.pulls.filter((q) => q.kind === 'fell' && q.tick > 1610).reduce((a, q) => a + Math.floor(q.mass / 2), 0); assert.equal(sumOf(g), before + fell - w.mass / 2);
});
test('no pull without the money, and money never goes below nothing', () => {
  const g = quiet('man'), w = g.stars.find((q) => q.kind === 'white' && q.home === 0), pl = g.players[0]; run4(g, 5); pl.money = 100; const r = canDo(g, 0, { type: 'winch', star: w.id }); assert.deepEqual([r.ok, r.reason, r.cost], [false, 'money', 40]); step(g, [{ p: 0, type: 'winch', star: w.id }]); assert.ok(pl.money >= 100);
  const h = createGame({ seed: 8, players: [{ faction: 'man' }, { faction: 'slow' }] }); let low = 0; for (let t = 0; t < 4000 && !h.result; t++) { const c = []; for (const p of [0, 1]) { for (const s of view(h, p).stars) c.push({ p, type: 'winch', star: s.id }); c.push({ p, type: 'buy', unit: p ? 'mote' : 'picket' }); } step(h, t % 7 ? [] : c); low = Math.min(low, ...h.players.map((q) => q.money)); } assert.equal(low, 0);
});
