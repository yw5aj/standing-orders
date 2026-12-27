import test from 'node:test';
import assert from 'node:assert/strict';
import { isCurved, flankRoute, linkExit, simplify, mmss } from '../js/ui/geom.js';
import { turningPoint } from '../js/ui/turning.js';
import { dict, t, setLang } from '../js/ui/i18n.js';
import { Session } from '../js/ui/session.js';
import * as fake from '../js/ui/fake/sim.js';

const arc = (h, n = 20) => Array.from({ length: n + 1 }, (_, i) => ({ x: i * 400 / n, y: -Math.sin(Math.PI * i / n) * h }));
test('a natural thumb arc is a straight attack, a clear curve is a flank', () => { assert.equal(isCurved(arc(0)), false); assert.equal(isCurved(arc(70)), false); assert.equal(isCurved(arc(130)), true); });
test('the flank swings to the side the finger drew, whichever way the squad faces', () => {
  for (const B of [{ x: 500, y: 200 }, { x: -300, y: 200 }]) { const r = flankRoute(arc(150), { x: 100, y: 200 }, B); assert.ok(r[1].y < 200 - 50); assert.deepEqual({ x: Math.round(r[3].x), y: Math.round(r[3].y) }, B); }
});
test('link exit lies on the ring and is null inside', () => {
  const L = [{ x: 0, y: 0, r: 1000 }], e = linkExit([{ x: 0, y: 0 }, { x: 3000, y: 0 }], L); assert.ok(Math.abs(e.x - 1000) < 160); assert.equal(linkExit([{ x: 0, y: 0 }, { x: 900, y: 0 }], L), null);
});
test('simplify keeps ends and caps points', () => { const s = simplify(arc(200, 200), 1, 8); assert.ok(s.length <= 8); assert.equal(s[0].x, 0); assert.equal(s.at(-1).x, 400); });
test('both languages have the same keys and the same blanks', () => {
  for (const [a, b] of [['zh', 'en'], ['en', 'zh']]) for (const [k, v] of dict[a]) { assert.ok(dict[b].has(k), `${b} lacks ${k}`); const m = s => (String(s).match(/\{\w+\}/g) || []).sort().join(); assert.equal(m(v), m(dict[b].get(k)), k); }
});
test('interface tone: no exclamation marks, no emoji; hints stay within 12 characters', () => {
  for (const l of ['zh', 'en']) for (const [k, v] of dict[l]) assert.ok(!/[!！]|\p{Extended_Pictographic}/u.test(v), `${l} ${k}: ${v}`);
  for (const [k, v] of dict.zh) if (k.startsWith('hint.')) assert.ok([...String(v).replace(/[，。、\s]/g, '')].length <= 12, `${k}: ${v}`);
});
test('t falls back instead of failing', () => { setLang('en'); assert.equal(t('no.such.key'), 'key'); assert.equal(t('hud.turnIn', { s: 3 }), 'Turns in 3s'); });
const mk = () => new Session({ mods: { sim: fake, data: fake.data, bot: { createBot: () => ({ think: () => [] }) } }, cfg: { me: 'ebb', foe: 'wane', seed: 1 }, settings: { units: 'stance', link: true, fear: true } });
test('the sim gets the same ticks whatever the frame rate', () => { const a = mk(), b = mk(); for (let i = 0; i < 600; i++) a.advance(16.6666667); for (let i = 0; i < 100; i++) b.advance(100); while (a.view.tick < b.view.tick) a.tick(); while (b.view.tick < a.view.tick) b.tick(); assert.equal(fake.hash(a.game), fake.hash(b.game)); });
test('pause takes no orders, undo restores the earlier one', () => {
  const s = mk(), q = s.mine()[0]; s.paused = true; assert.equal(s.issue({ type: 'retreat', squad: q.id }).reason, 'paused'); s.paused = false;
  s.issue({ type: 'move', squad: q.id, path: [{ x: 9000, y: 9000 }], mode: 'attack' }); s.tick(); const undo = s.restore(s.squad(q.id)); s.issue({ type: 'move', squad: q.id, path: [{ x: 100, y: 100 }], mode: 'attack' }, undo); s.tick(); assert.ok(s.takeUndo()); s.tick(); assert.equal(s.squad(q.id).order.path.at(-1).x, 9000);
});
test('turning point names the event before the swing, not the last blow', () => {
  const samples = []; for (let k = 0; k <= 8000; k += 40) samples.push({ tick: k, a: k < 3000 ? 400 : 700, b: k < 3000 ? 420 : Math.max(50, 420 - (k - 3000) / 8) });
  const events = [{ tick: 1000, key: 'wellBy', side: 1, w: 0.6 }, { tick: 2950, key: 'minersKilledBy', side: 1, w: 1.2 }, { tick: 7950, key: 'squadLostBy', side: 1, w: 1.1 }]; assert.equal(turningPoint({ samples, events }, true, 8000).tick, 2950);
});
