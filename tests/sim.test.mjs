import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, step, view, hash, canDo, aim, trace, STAR, D, S, LIGHT, SKIRMISH_MAPS, getMap, UNITS, pullInfo, sidesOf } from '../js/sim/index.js';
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
const M_ = (o) => ({ id: 'tm', map: 'pair', players: [{ faction: 'man' }, { faction: 'fall' }], options: { door: false, winch: false, buy: false, thin: false }, triggers: [], ...o, start: { still: true, ...o.start } });
test('what was chosen in earlier missions reaches the later ones, but never the mission that asks for it', () => {
  const m = M_({ keepFlags: ['ship'], start: { flags: { a: 1 } }, triggers: [{ id: 'x', if: { flag: 'rest_free' }, do: { flag: 'felt' } }] }), g = createGame({ seed: 1, mission: m, carry: { flags: { rest_free: 1, ship: 1, a: 7 } } }); step(g, []);
  assert.deepEqual(view(g, 0).mission.flags, { rest_free: 1, a: 1, felt: 1 }); assert.deepEqual(view(createGame({ seed: 1, mission: m }), 0).mission.flags, { a: 1 });
});
const last = (shut) => { const g = createGame({ seed: 1, players: man2 }), f = g.squads.find((s) => s.p === 0 && s.unit === 'flagship'); f.x = D(-40); f.y = 0; f.home = { x: f.x, y: 0 }; run4(g, 200); if (shut) g.prog = 1e13; step(g, []); const c = g.cores[1]; c.grip = 0; c.calm = g.tick; c.last = 0; return g; };
test('the last core is seen falling before anybody is told that it is over; its owner knows at once', () => {
  const g = last(); step(g, []); const at0 = g.tick, wait = Math.floor(Math.hypot(g.cores[1].x - view(g, 0).eye.x, g.cores[1].y) / LIGHT); assert.ok(g.cores[1].out && wait > 90); assert.equal(g.result, null); assert.ok(view(g, 1).result); let seen = 0;
  run4(g, 220, () => { const v = view(g, 0); if (v.events.some((e) => e.type === 'coreOut')) { seen ||= g.tick; assert.ok(v.events.some((e) => e.type === 'gameOver')); } assert.equal(!!v.result, !!seen); assert.equal(v.cores.length, seen ? 1 : 2); });
  assert.ok(seen - at0 >= wait - 1 && seen - at0 < wait + 6, `${seen - at0} for ${wait}`); assert.equal(g.result.winner, 0); assert.equal(g.result.reason, 'flung'); assert.equal(g.result.record.endTick, at0); assert.equal(g.result.record.doorTick, null);
});
test('a fall just before the closing counts even if its light comes later; one after it does not, and until the light comes nothing shows either way', () => {
  const a = last(), b = last(true); let n = 0; const strip = (v) => JSON.stringify({ ...v, sum: 0, asks: 0 });
  assert.ok(b.shutAt && !a.shutAt); for (let i = 0; i < 230 && !b.result; i++) { step(a, []); step(b, []); if (!a.result) { n++; assert.ok(strip(view(a, 0)) === strip(view(b, 0)), 'differs at tick ' + a.tick); } if (i === 2) a.prog = 1e13; }
  assert.ok(n > 90); assert.equal(a.result.reason, 'flung'); assert.deepEqual([b.result.reason, b.result.winner, b.result.apparent], ['noRecord', -1, 0]);
});
test('missions have no last stand, unless they ask for one', () => {
  for (const stand of [undefined, true]) { const g = createGame({ seed: 1, mission: M_({ options: { door: false, ...(stand && { stand }) } }) }); g.cores[0].grip = Math.floor(g.cores[0].max / 2); run4(g, 40, () => { g.cores[0].calm = g.tick; }); assert.equal(view(g, 0).me.canStand, !!stand); assert.equal(canDo(g, 0, { type: 'stand' }).ok, !!stand); }
});
test('where nobody has a rope a star torn off is gone, told like one thrown out, one a tick; with ropes it hangs loose', () => {
  for (const winch of [false, true]) { const g = createGame({ seed: 1, mission: M_({ options: { door: false, thin: false, winch }, start: { squads: [{ p: 0, unit: 'flagship', x: D(-36), y: 0, tag: 'f' }], pulled: [0, 1, 2, 3].map((star) => ({ p: 0, star })), flags: { out: 0 } }, triggers: [{ id: 'o', if: { event: { type: 'starOut', owner: 0 } }, repeat: 1, do: (q) => ({ flag: 'out', value: q.flags.out + 1 }) }] }) });
    run4(g, 5); const m = sumOf(g); g.cores[0].grip = Math.floor(g.cores[0].max / 5); run4(g, 10, () => { g.cores[0].calm = g.tick; }); assert.equal(g.players[0].pulled.length, 1); assert.ok(sumOf(g) < m); assert.equal(g.mission.flags.out, winch ? 0 : 3); run4(g, 40); assert.equal(view(g, 0).me.pulled.length, 1); assert.equal(view(g, 0).stars.filter((w) => w.state === 'free').length, winch ? 13 : 10); assert.equal(g.stars.filter((w) => w.st === 'fling' || w.st === 'gone').length, winch ? 0 : 3); }
});
test('a squad that a mission takes away goes out of sight with its light, and takes no more orders', () => {
  const g = createGame({ seed: 1, mission: M_({ start: { squads: [{ p: 0, unit: 'flagship', x: D(-30), y: 0, tag: 'f' }, { p: 0, unit: 'picket', x: D(-29), y: 0, tag: 'near' }, { p: 0, unit: 'picket', x: D(20), y: 0, tag: 'far' }] }, triggers: [{ id: 'r', if: { at: 200 }, do: { remove: ['near', 'far'] } }] }) }), gone = {}; run4(g, 199); const id = { ...view(g, 0).mission.tags };
  run4(g, 160, () => { const v = view(g, 0); for (const k of ['near', 'far']) { const s = v.squads.some((q) => q.id === id[k]); assert.equal(!!v.mission.tags[k], s); if (!s) { gone[k] ||= g.tick - 200; assert.equal(canDo(g, 0, { type: 'move', squad: id[k], x: 0, y: 0 }).reason, 'noSquad'); } } assert.ok(!v.events.some((e) => e.type === 'squadLost')); });
  assert.ok(gone.near <= 8, `near ${gone.near}`); const w = Math.ceil(D(50) / LIGHT); assert.ok(gone.far >= w - 1 && gone.far < w + 8, `far ${gone.far} of ${w}`);
});
test('a mission shows its true one way from the first tick', () => { const g = createGame({ seed: 1, mission: M_({ start: { campaign: 3608 } }) }), a = view(g, 0); run4(g, 12); const b = view(g, 0); assert.ok(a.asks > 0 && Math.abs(a.oneWay - b.oneWay) < 4 && a.asks === b.asks, `${a.oneWay} ${b.oneWay} ${a.asks} ${b.asks}`); });
test('a foreign thought that ends, a truce and a star lost at home: far away they are known when their light comes', () => {
  const g = createGame({ seed: 1, players: [{ faction: 'man' }, { faction: 'slow' }], options: { arrivals: false } }), f = g.squads.find((s) => s.p === 0 && s.unit === 'flagship'), e = g.squads.filter((s) => s.p === 1); f.x = D(-40); f.y = D(0); f.home = { x: f.x, y: f.y }; const spy = g.squads.find((s) => s.p === 0 && s.unit === 'picket'); spy.x = D(16); spy.y = D(3); spy.home = { x: spy.x, y: spy.y }; spy.keep = true; for (const pl of g.players) pl.ceasefire = true; run4(g, 200);
  const m = view(g, 1).squads.find((s) => s.owner === 1), c = { p: 1, type: 'will', act: 'hold', x: m.x, y: m.y, r: D(8) }; step(g, [c]); const t0 = g.tick, w = g.players[1].will, wait = Math.hypot(w.x - f.x, w.y - f.y) / LIGHT; let on = 0, off = 0, end = 0; run4(g, 300, (i) => { const z = view(g, 0).zones.some((q) => q.kind === 'thought'); if (z) on ||= g.tick; if (on && !z) off ||= g.tick; if (!g.players[1].will) end ||= g.tick; return i === 30 ? [{ p: 1, type: 'unwill' }] : []; });
  assert.ok(e.length && end - t0 < 40); assert.ok(on - t0 >= wait - 3, `on ${on - t0} of ${wait}`); assert.ok(off - end >= wait - 6 && off - end < wait + 8, `off ${off - end} of ${wait}`); assert.ok(g.thoughts.length === 0 || g.tick - g.thoughts[0].end < 230);
  const h = createGame({ seed: 1, players: man2 }), fl = h.squads.find((s) => s.p === 0 && s.unit === 'flagship'); fl.x = D(20); fl.y = D(10); fl.home = { x: fl.x, y: fl.y }; fl.keep = true; run4(h, 200); const p = h.players[0], q = h.stars[0]; q.st = 'core'; q.by = 0; p.pulled.push({ id: q.id, kind: q.kind, mass: q.mass, at: 0, tx: 0, ty: 0 }); p.know.stars[0].push(q.id); p.know.in[q.id] = 1; p.money = 1e5; step(h, [{ p: 0, type: 'fling', star: q.id, x: 0, y: D(20) }]); run4(h, 20); assert.ok(view(h, 0).me.pulled[0].fling); h.cores[0].grip = Math.floor(h.cores[0].max * 0.7); step(h, []); assert.equal(p.pulled.length, 0); const far = Math.floor(Math.hypot(fl.x - h.cores[0].x, fl.y - h.cores[0].y) / LIGHT); run4(h, far - 22, () => { const v = view(h, 0); assert.ok(v.me.pulled[0].fling > 0); assert.equal(canDo(h, 0, { type: 'unfling', star: q.id }).ok, true); }); run4(h, 30); assert.equal(view(h, 0).me.pulled.length, 0);
  const k = createGame({ seed: 1, mission: M_({ start: { squads: [{ p: 0, unit: 'flagship', x: D(-38), y: 0, tag: 'f' }] } }) }); run4(k, 20); step(k, [{ p: 1, type: 'ceasefire', on: true }]); let tr = 0; const s0 = k.tick; run4(k, 200, () => { if (view(k, 0).players[1].ceasefire) tr ||= k.tick; }); assert.ok(tr - s0 >= Math.floor(D(76) / LIGHT) - 1, `truce after ${tr - s0}`);
});
test('the list of who hurt a core stays short', () => { const g = createGame({ seed: 1, players: man2 }), c = g.cores[0]; for (let i = 0; i < 500; i++) c.hurtBy.push({ t: g.tick, p: 1, a: 1 }); run4(g, 520); assert.equal(c.hurtBy.length, 0); });
test('whoever falls glows: seen by everybody, out of any sight, as soon as the light is there and never before; where it will land is not told', () => {
  for (const [speed, tx, ty] of [[102, 12, 9], [51, 0, -16]]) { const g = createGame({ seed: 3, players: [{ faction: 'fall' }, { faction: 'man' }], options: { arrivals: false } }), s = g.squads.find((q) => q.p === 0); run4(g, 20); const x = view(g, 1).squads.find((q) => q.unit === 'flagship'), a = aim(view(g, 0), { squad: s.id, x: D(tx), y: D(ty), speed }); assert.ok(a); step(g, [{ p: 0, type: 'launch', squad: s.id, ...a }]); while (!s.fly) step(g, []); const t0 = g.tick, from = { x: s.x, y: s.y }; let seen = 0, land = 0;
    for (let i = 0; i < 400 && !(land && seen); i++) { step(g, []); if (!s.fly) land ||= g.tick; const v = view(g, 1), f = v.flying.find((q) => q.id === s.id); if (f && !seen) { seen = g.tick; assert.ok(!('ticksLeft' in f) && f.vx > 0); assert.ok((f.x - x.x) ** 2 + (f.y - x.y) ** 2 > UNITS.flagship.sight ** 2, 'out of sight'); } }
    const way = Math.hypot(from.x - x.x, from.y - x.y) / LIGHT; assert.ok(seen - t0 >= way - 4 && seen - t0 <= way + 8, `seen after ${seen - t0} of ${way}`); if (speed < 60) assert.ok(land - seen > S(1), `${land - seen} ticks of warning for a slow throw`); }
});
test('who fetches a fallen star gets squads of his own kind; ordering something and taking it back changes nothing', () => {
  for (const unit of ['picket', 'tug']) { const g = createGame({ seed: 5, players: man2 }); run4(g, 1410); const w = g.stars.find((q) => q.land && q.st === 'free'), s = g.squads.find((q) => q.p === 0 && q.unit === 'picket'); s.unit = unit; s.hp = 420; s.n = UNITS[unit].n; s.x = w.x + D(1); s.y = w.y; s.home = { x: s.x, y: s.y }; run4(g, 200); g.players[0].money = 1e5; step(g, [{ p: 0, type: 'winch', star: w.id, squad: s.id }, { p: 0, type: 'buy', unit: 'frigate' }]); step(g, [{ p: 0, type: 'cancel', i: 0 }]); run4(g, 160); const v = view(g, 0); assert.equal(pullInfo(v, w.id).unit, unit); const old = new Set(g.squads.map((q) => q.id)); let n = 0; for (let i = 0; i < 900 && w.st !== 'core'; i++) step(g, []); for (const q of g.squads) if (q.p === 0 && !old.has(q.id)) { n++; assert.equal(q.unit, unit); } assert.equal(w.st, 'core'); assert.equal(n, w.crew); }
});
test('surround counts only from two sides: 90 degrees or more, both in reach; nobody pays for it, and one alone gets nothing', () => {
  const hit = (deg, far = 2.5, alone) => { const g = createGame({ seed: 1, players: man2, options: { arrivals: false } }), e = g.squads.find((s) => s.p === 1 && s.unit === 'frigate'), a = g.squads.find((s) => s.p === 0 && s.unit === 'picket'), b = g.squads.find((s) => s.p === 0 && s.unit === 'frigate'); for (const s of g.squads) if (![a, b, e].includes(s)) { s.x = D(s.p ? 30 : -30); s.y = D(30); s.home = { x: s.x, y: s.y }; }
    Object.assign(e, { x: 0, y: D(20), then: 'hold', keep: true, hp: 1e6 }); e.home = { x: e.x, y: e.y }; Object.assign(a, { x: D(-2.5), y: e.y, then: 'surround', hp: 1e6 }); a.home = { x: a.x, y: a.y }; const r = deg * Math.PI / 180; Object.assign(b, { x: Math.round(-Math.cos(r) * D(far)), y: Math.round(e.y + Math.sin(r) * D(far)), then: 'hold', keep: true, hp: 1e6 }); b.home = { x: b.x, y: b.y }; if (alone) b.dead = true; let pin = 0; run4(g, 60, () => { if (a.pin > g.tick) pin++; }); return pin; };
  assert.ok(hit(180) > 40, 'opposite'); assert.ok(hit(105) > 40, 'just over a right angle'); assert.equal(hit(60), 0); assert.equal(hit(180, 8), 0, 'too far away to count'); assert.equal(hit(180, 2.5, true), 0, 'alone');
  assert.deepEqual(sidesOf([{ id: 1, x: 0, y: 0 }], 5, 5), {}); assert.deepEqual(sidesOf([{ id: 1, x: 0, y: -9 }, { id: 2, x: 0, y: 9 }], 100, 0), { 1: 1, 2: -1 });
});
test('a group sent to surround parts by itself and closes from both sides, turned any way', () => {
  for (const [x, y] of [[0, 20], [0, -20], [10, 0]]) { const g = createGame({ seed: 1, players: man2, options: { arrivals: false } }), own = g.squads.filter((s) => s.p === 0 && s.unit !== 'flagship'), e = g.squads.find((s) => s.p === 1 && s.unit === 'frigate'); for (const s of g.squads) if (s.p === 1 && s !== e) { s.x = D(34); s.y = D(-20); s.home = { x: s.x, y: s.y }; }
    Object.assign(e, { x: D(x), y: D(y), keep: true, hp: 1e6 }); e.home = { x: e.x, y: e.y }; own.forEach((s, i) => { s.x = D(x - 14); s.y = D(y + i * 2 - 1); s.home = { x: s.x, y: s.y }; s.hp = 1e6; }); run4(g, 60); step(g, [{ p: 0, type: 'move', squads: own.map((s) => s.id), x: e.x, y: e.y, then: 'surround' }]); let both = 0; run4(g, 700, () => { if (own.every((s) => s.pin > g.tick)) both++; }); assert.ok(both > 60, `${x},${y}: both for ${both} ticks`); }
});
test('no throw goes further than its reach, and one landing never takes two squads of a player who has not moved', () => {
  const g = createGame({ seed: 3, players: [{ faction: 'fall' }, { faction: 'man' }] }); run4(g, 40); const v = view(g, 0), s = v.squads.find((q) => q.owner === 0); assert.equal(aim(v, { squad: s.id, x: D(35), y: 0 }), null); assert.ok(aim(v, { squad: s.id, x: D(12), y: D(9) })); assert.equal(canDo(g, 0, { type: 'launch', squad: s.id, vx: 102 * 16, vy: 0, ticks: 180 }).reason, 'tooFar');
  for (const faction of ['man', 'slow', 'fall']) { const h = createGame({ seed: 3, players: [{ faction }, { faction: 'man' }] }), L = h.squads.filter((q) => q.p === 0); for (const a of L) for (const b of L) if (a !== b) assert.ok(at(a, b) > 6, faction); if (faction === 'slow') { run4(h, 600); assert.ok(L.every((q) => q.p === 0), 'still one body'); } }
});
test('an order to go beats every standing order, for every unit: whoever is already in contact does not count as met, a new one does', () => {
  const SL = ['mote', 'bulk', 'spine', 'root'], set = (unit, then) => { const slow = SL.includes(unit), g = createGame({ seed: 1, players: [{ faction: slow ? 'slow' : 'man' }, { faction: 'man' }], options: { arrivals: false, cut: false } }); for (const s of g.squads) if (s.unit !== 'flagship' || s.p) { s.x = D(s.p ? 34 : -34); s.y = D(-25); s.home = { x: s.x, y: s.y }; }
    const s = g.squads.find((q) => q.p === 0 && (q.unit === 'flagship') === (unit === 'flagship')), [e, n] = g.squads.filter((q) => q.p === 1 && q.unit !== 'flagship'); Object.assign(s, { unit, x: D(-4), y: D(18), hp: 1e6, n: 1, then, care: false }); Object.assign(e, { x: D(-1.5), y: D(18), hp: 1e6, keep: true }); for (const q of [s, e]) q.home = { x: q.x, y: q.y }; run4(g, 200); s.x = e.x - D(2.5); s.y = e.y; s.ord = null; s.home = { x: s.x, y: s.y }; run4(g, 40); return { g, s, e, n, slow }; };
  const send = (q, x, y) => { const m = view(q.g, 0).squads.find((z) => z.id === q.s.id); x = Math.round(x); y = Math.round(y); step(q.g, [q.slow ? { p: 0, type: 'will', act: 'go', x: m.x, y: m.y, r: D(1.5), tx: x, ty: y } : { p: 0, type: 'move', squad: q.s.id, x, y }]); };
  for (const unit of ['picket', 'frigate', 'lancer', 'tug', 'flagship', ...SL]) for (const then of SL.includes(unit) ? ['fight'] : ['fight', 'back', 'hold', 'surround', 'ignore']) {
    const q = set(unit, then), { g, s, e, n } = q, x0 = s.x, to = { x: s.x - D(16), y: s.y + D(3) }; send(q, to.x, to.y); run4(g, 400); assert.ok(at(s, e) > 14.5, `${unit}, ${then}: only ${at(s, e).toFixed(1)} cells from the foe, order ${s.ord && s.ord.type}, ${(x0 - s.x) / 256} gone`);
    if (then !== 'hold' && then !== 'back') continue; Object.assign(n, { x: s.x - D(16), y: s.y, keep: true, hp: 1e6 }); n.home = { x: n.x, y: n.y }; run4(g, 40); send(q, s.x - D(30), s.y); let ev = 0; run4(g, 500, () => { if (g.inbox[0].some((z) => z.type === 'standing' && z.squad === s.id)) ev++; }); assert.ok(ev >= 1 && s.x > n.x, `${unit}, ${then}: a new foe must count`);
  }
  for (const then of ['fight', 'surround']) { const q = set('frigate', then); q.s.x = q.e.x - D(8); q.s.home = { x: q.s.x, y: q.s.y }; run4(q.g, 20); send(q, q.e.x + D(12), q.e.y); run4(q.g, 300); assert.ok(at(q.s, q.e) < 4.5, 'led towards a foe it fights him'); }
  const g = createGame({ seed: 1, players: man2 }), s = g.squads.find((q) => q.p === 0 && q.unit === 'frigate'), c = g.cores[1]; for (const q of g.squads) if (q.p === 1) { q.x = D(20); q.y = D(-25); q.home = { x: q.x, y: q.y }; } s.x = c.x - D(4); s.y = c.y; s.hp = 1e6; s.home = { x: s.x, y: s.y }; run4(g, 200); step(g, [{ p: 0, type: 'move', squad: s.id, x: c.x - D(20), y: c.y + D(5) }]); run4(g, 500); assert.ok(at(s, c) > 12, `can leave a foreign core, ${at(s, c).toFixed(1)}`);
});
test('a star one has left can be pulled again, even if nobody has looked at it since', () => {
  const g = quiet('man'), w = g.stars.find((q) => q.kind === 'white' && q.home === 0), s = g.squads.find((q) => q.p === 0 && q.unit === 'picket'); s.x = w.x + D(1); s.y = w.y; s.home = { x: s.x, y: s.y }; run4(g, 20); step(g, [{ p: 0, type: 'winch', star: w.id, squad: s.id }]); run4(g, 100); assert.equal(canDo(g, 0, { type: 'winch', star: w.id }).reason, 'busy');
  const m = g.players[0].know.seen[w.id]; step(g, [{ p: 0, type: 'move', squad: s.id, x: s.x, y: s.y + D(14) }]); run4(g, 200, () => { Object.assign(m, { by: 0, on: true, st: 'winched' }); }); assert.notEqual(canDo(g, 0, { type: 'winch', star: w.id }).reason, 'busy'); assert.equal(view(g, 0).me.lines.used, 0);
});
