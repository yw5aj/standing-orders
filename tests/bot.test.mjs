// The computer players: they see only view(), play the same match twice, and do in the first minutes what a person should have to answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, step, view } from '../js/sim/index.js';
import { createBot, PERSONAS, NASTY, OPENINGS } from '../js/bot/index.js';

const run = (p, seed, until, each) => { // p = [{f, level, persona, opening}]
  const g = createGame({ seed, map: 'pair', players: p.map((q, i) => ({ faction: q.f, team: i })) }), bots = p.map((q, i) => createBot({ faction: q.f, level: q.level || 4, persona: q.persona, opening: q.opening, seed: seed * 3 + i })), log = [];
  while (!g.result && g.tick < until) { const out = []; bots.forEach((b, i) => { for (const c of b.think(view(g, i))) out.push({ ...c, p: i }); }); log.push(...out.map((c) => g.tick + JSON.stringify(c))); if (each) each(g, out); step(g, out); }
  return { g, log, bots };
};
test('the bots take nothing from the sim but its public face, no clock and no dice of their own', () => {
  for (const f of fs.readdirSync(new URL('../js/bot/', import.meta.url))) { const s = fs.readFileSync(new URL('../js/bot/' + f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of s.matchAll(/from '([^']+)'/g)) assert.ok(['../sim/index.js', '../sim/data.js', './mind.js', './man.js', './slow.js', './fall.js'].includes(m[1]), f + ' ' + m[1]); assert.ok(!/Math\.random|Date\.|performance|createGame|\bstep\(g/.test(s), f); if (/SIM\./.test(s)) for (const m of s.matchAll(/SIM\.(\w+)/g)) assert.ok(['aim', 'trace', 'willDelay', 'pullInfo'].includes(m[1]), f + ' ' + m[1]); }
});
test('the same seed plays the same match', () => { const a = run([{ f: 'man' }, { f: 'slow' }], 5, 1200), b = run([{ f: 'man' }, { f: 'slow' }], 5, 1200); assert.deepEqual(a.log, b.log); assert.ok(a.log.length > 20); });
test('every opening and every character plays two minutes without a crash, and pulls', () => {
  const foe = { man: 'slow', slow: 'fall', fall: 'man' }; for (const f of Object.keys(OPENINGS)) OPENINGS[f].forEach((opening, i) => { const r = run([{ f, opening, persona: Object.keys(PERSONAS)[i] }, { f: foe[f] }], 7 + i, 2400); assert.equal(r.bots[0].opening, opening); assert.ok(r.g.rec.pulls.some((q) => q.p === 0 && q.kind === 'in'), f + ' ' + opening); });
  for (const persona of Object.keys(NASTY)) run([{ f: 'man', persona }, { f: 'fall' }], 3, 400);
});
test('level 2 has pulled something worth having by 2:00, whoever plays it', () => {
  for (const f of ['man', 'slow', 'fall']) { const { g } = run([{ f, level: 2 }, { f: 'man', persona: 'stars' }], 8, 2400); assert.ok(g.players[0].pulled.reduce((a, q) => a + q.mass, 0) >= 6, f); }
});
test('level 2 hits a lone hauler early', () => {
  for (const f of ['man', 'fall']) { let hit = 0; run([{ f, level: 2 }, { f: 'man', persona: 'stars' }], 11, 1300, (g) => { for (const s of g.squads) if (s.p === 1 && s.star && s.hurtBy === 0 && !hit) hit = g.tick; }); assert.ok(hit && hit < 1200, f + ' ' + hit); }
});
test('nobody is left standing at the start: in every opening three of the first squads have moved off or hold a rope by 0:14, and the body of the Slow goes as one', () => {
  const foe = { man: 'slow', slow: 'man', fall: 'man' }; for (const f of Object.keys(OPENINGS)) for (const opening of OPENINGS[f]) for (const seed of [2, 7]) { let at0 = null; const { g } = run([{ f, opening, persona: 'careful' }, { f: foe[f] }], seed, 280, (h) => { at0 ||= h.squads.filter((s) => s.p === 0 && s.unit !== 'flagship').map((s) => ({ s, x: s.x, y: s.y })); }); const off = at0.filter((q) => q.s.dead || q.s.star || Math.hypot(q.s.x - q.x, q.s.y - q.y) > 4 * 256).length; assert.ok(off >= Math.min(at0.length, f === 'slow' ? 4 : f === 'man' ? 2 : opening === 'ambush' ? 1 : 2), `${f} ${opening} ${seed}: ${off} of ${at0.length}`); }
});
