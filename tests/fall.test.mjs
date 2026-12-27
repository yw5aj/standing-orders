// The fall and the door. Run: node --test tests/fall.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as F from '../js/sim/fall.js';

const f = F.makeFall(), day = (d) => Math.round(d * 1000);
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''} ${a} vs ${b}`);

test('only arithmetic that every engine rounds alike', () => {
  const s = readFileSync(new URL('../js/sim/fall.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(!/Math\.(?!sqrt|floor|ceil|min|max)|Date|performance|\*\*/.test(s));
});
test('the campaign: 100 billion suns from one light year', () => {
  assert.equal(F.doorRadius(f), 11402); assert.equal(F.doorDay(f), 3221605);
  assert.equal(F.rimDay(f), 3239626); assert.equal(F.endDay(f), 3247299);
  assert.deepEqual([0, 361, 1804, 2886, 3221].map((d) => F.at(f, day(d)).radius), [365250, 362458, 290547, 136890, 25707]);
});
test('agrees with a plain step-by-step integration of the fall', () => {
  // r'' = -rs/(2 r^2): the rim, on its own clock
  const rs = f.rs, acc = (r) => -rs / (2 * r * r); let r = f.r0, v = 0, t = 0; const h = 0.01;
  while (t < 3221.6 - 1e-9) { v += acc(r) * h / 2; r += v * h; v += acc(r) * h / 2; t += h; }
  near(F.at(f, day(3221.6)).radius, r * 1000, 5);
  // light outward from the centre through the shrinking ball: dx/dt = c * sin(w) / rim(t); started at the door day it just reaches the door radius
  let e = f.eDoor, x = 0; const R = (a) => f.r0 / 2 * (1 + Math.cos(a)), n = 20000, de = f.w / n;
  for (let i = 0; i < n; i++) { const m = e + de / 2; x += (f.k * (1 + Math.cos(m)) * de) * Math.sin(f.w) / R(m); e += de; }
  near(R(e) * Math.sin(x) / Math.sin(f.w), rs, 1e-3); near(R(e), rs, 1e-3);
});
test('three crossings are left at the door, whatever the mass and size', () => {
  for (const [m, r] of [[1000, 365250], [600, 90000], [2000, 90000], [37, 5000]]) {
    const b = F.makeFall(m, r); near(F.at(b, F.doorDay(b)).crossings, 3000, 3); assert.equal(F.at(b, F.doorDay(b) + 2).asks, 1);
  }
});
test('the HUD number falls 8 to 0; the door grows from the centre and stops', () => {
  let p = 99, q = 0;
  for (let d = 0; d < 3247; d++) { const a = F.at(f, day(d)); assert.ok(a.asks <= p && a.door >= q); p = a.asks; q = a.door; if (d <= 3221) assert.equal(a.shut, false); else assert.equal(a.shut, true); }
  assert.equal(F.at(f, 0).asks, 8); assert.equal(p, 0); assert.equal(q, F.doorRadius(f));
});
test('messages out: later, longer, lower, then never', () => {
  let last = null;
  for (let d = 0; d <= 3221; d++) { const o = F.outward(f, day(d)); if (last) { assert.ok(o.arrive > last.arrive && o.stretch >= last.stretch && o.cents <= last.cents, 'day ' + d); } last = o; }
  assert.deepEqual(F.outward(f, day(3221)), { arrive: 3798277, travel: 577277, stretch: 38124, cents: -6303 });
  assert.equal(F.outward(f, F.doorDay(f) + 1), null); assert.equal(F.outward(f, day(3222)), null);
});
test('stretch is the slope of the arrival day, both ways', () => {
  for (const d of [500, 2000, 3000, 3200, 3218]) { const a = F.outward(f, day(d - 0.5)), b = F.outward(f, day(d + 0.5)); near((b.arrive - a.arrive) / F.outward(f, day(d)).stretch, 1, 0.02, d); }
  for (const d of [500, 2000, 2800, 2900]) { const a = F.inward(f, day(d - 5)), b = F.inward(f, day(d + 5)); near((b.arrive - a.arrive) / 10 / F.inward(f, day(d)).stretch, 1, 0.02, d); }
});
test('letters inward go on arriving after the door', () => {
  assert.ok(F.inward(f, day(2908)).arrive < F.doorDay(f)); assert.ok(F.inward(f, day(2909)).arrive > F.doorDay(f));
  assert.ok(F.inward(f, day(2944))); assert.equal(F.inward(f, day(2945)), null);
});
function play(sumAt) { let s = F.matchStart(), t = 0; while (!s.shut) { t++; assert.ok(t < 40000); s = F.matchStep(s, sumAt(t), t); } return s; }
test('match: stepping agrees with the forecast', () => {
  for (const m of [400, 600, 1000, 1500, 2000]) { const n = F.doorIn(F.matchStart(), m), s = play(() => m); near(s.shutAt, n, 1); assert.equal(s.shutSum, m); }
  assert.deepEqual([600, 1000, 2000].map((m) => play(() => m).shutAt), [16578, 12379, 7627]);
});
test('match: pulling brings the door nearer, flinging puts it off, at every moment', () => {
  let s = F.matchStart(), t = 0;
  while (!s.shut) { const a = F.doorIn(s, 900), b = F.doorIn(s, 1000), c = F.doorIn(s, 1100); assert.ok(a >= b && b >= c); if (b > 5) assert.ok(a > c); s = F.matchStep(s, 1000, ++t); }
  const steady = play(() => 1000).shutAt;
  assert.ok(play((k) => (k < 6000 ? 1000 : 800)).shutAt > steady); assert.ok(play((k) => (k < 6000 ? 1000 : 1400)).shutAt < steady);
});
test('match: once shut it stays shut, and the match goes on for a while', () => {
  let s = play(() => 1000); const at = s.shutAt, n = F.matchNow(s, 1000);
  near(n.endIn, 860, 3); assert.equal(n.asks, 1);
  for (let i = 1; i <= n.endIn + 5; i++) { s = F.matchStep(s, 200, at + i); assert.equal(s.shut, 1); assert.equal(s.shutAt, at); assert.equal(F.doorIn(s, 200), 0); }
});
test('every answer is a safe integer, and asking twice changes nothing', () => {
  const walk = (o) => { for (const k in o) if (typeof o[k] === 'number') assert.ok(Number.isSafeInteger(o[k]), k + ' ' + o[k]); };
  for (let d = 0; d <= 3250; d += 7) { walk(F.at(f, day(d))); walk(F.outward(f, day(d))); walk(F.inward(f, day(d))); }
  for (const m of [0, 1, 600, 5900, 9000]) { const s = F.matchStep(F.matchStart(), m, 1); walk(s); walk(F.matchNow(s, m)); assert.deepEqual(F.matchStep(F.matchStart(), m, 1), s); }
});
