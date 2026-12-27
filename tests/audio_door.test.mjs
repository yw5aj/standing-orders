// The closing of the door must change nothing one can hear. Two matches with the same battle, one with the door closing in the middle of it and one without,
// are played through the real engine on a make-believe audio device; every call that reaches the device must be the same, at the same time.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createAudio, mix, OUTSIDE } from '../js/audio/index.js'; import { SETS, PIECES, SINK, LAMP, LAST } from '../js/audio/score.js'; import { recipe, allKeys } from '../js/audio/recipes.js'; import { TRIM } from '../js/audio/levels.js';
globalThis.AudioBuffer ??= class { constructor(o) { Object.assign(this, o); this.duration = o.length / o.sampleRate; } copyToChannel() {} };
function device() {
  const log = [], c = { currentTime: 0, state: 'running', log }; let id = 0;
  const param = n => { const p = { get value() { return p.v; }, set value(v) { p.v = v; log.push([c.currentTime, n, 'value', v]); } }; for (const f of ['setTargetAtTime', 'cancelScheduledValues', 'setValueAtTime']) p[f] = (...a) => log.push([c.currentTime, n, f, ...a]); return p; };
  const node = kind => () => { const n = `${kind}${id++}`, o = { connect: x => x, disconnect() {} }; for (const p of ['gain', 'frequency', 'Q', 'threshold', 'knee', 'ratio', 'attack', 'release', 'pan', 'playbackRate']) o[p] = param(n + '.' + p); o.start = (...a) => log.push([c.currentTime, n, 'start', o.buffer.key, ...a]); o.stop = (...a) => log.push([c.currentTime, n, 'stop', ...a]); return o; };
  return Object.assign(c, { createGain: node('gain'), createBiquadFilter: node('filter'), createDynamicsCompressor: node('comp'), createWaveShaper: node('shape'), createBufferSource: node('source'), createStereoPanner: node('pan'), destination: {} });
}
const flush = () => new Promise(r => setImmediate(r));
/** the bank is filled with silent buffers of the right length: this is about when, not what */
function engine(c) { const a = createAudio({ context: c, worker: false, random: () => 0.5 }); a.bank.delete = () => false; /* loading takes real time, so nothing is ever unloaded here */ for (const k of allKeys()) { const d = recipe(k), sec = k[0] === 's' ? d.len : d.beats * 60 / d.bpm; a.bank.set(k, { key: k, duration: sec, length: sec * 100 }); } return a; }
async function play(faction, mission, secs, doorAt) {
  const c = device(), a = engine(c); a.unlock(); await flush(); a.scene('match', { faction, mission }); let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, U = { man: 'frigate', slow: 'spine', fall: 'stone' }[faction];
  for (let t = 0; t < secs * 20; t++) {
    c.currentTime = t / 20; const shut = t >= doorAt * 20, ev = [], hot = t % 1600 > 700; if (hot && rnd() < 0.3) ev.push({ type: 'shot', unit: U, owner: 0, x: rnd() * 8000 - 4000, y: 0, x1: 0, y1: 0, target: 2 }); if (t % 211 === 9) ev.push({ type: 'orderSent', squad: 1, eta: 60 }, { type: 'starIn', owner: 1, x: 0, y: 0 }); if (t % 211 === 69) ev.push({ type: 'orderHere', squad: 1, x: 9, y: 9 });
    a.setMood({ intensity: hot ? 0.8 : 0.05, faction });
    a.onEvents(ev, { tick: t, day: 32100 + t * 0.3, me: { id: 0, faction }, players: [{ faction }, { faction: 'slow' }], squads: [{ id: 1, owner: 0, unit: U, x: 0, y: 0, order: { type: 'move', x: t / 400 | 0, y: 0 } }], mission: mission ? { id: mission } : null,
      sum: { mass: shut ? 9e5 : 3e5, etaLo: shut ? 0 : 900, etaHi: shut ? 0 : 1800, at: shut ? t : 1e6 }, asks: shut ? 1 : 3, canLeave: !shut, field: { r: 9000 - t } }, { x: 0, y: 0, zoom: 1, halfW: 5000 });
    if (t % 20 === 0) await flush();
  }
  a.dispose(); return c.log;
}
for (const [f, m] of [['man', null], ['slow', null], ['fall', null], ['man', 'm9']]) test(`${f}${m ? ' ' + m : ''}: the closing of the door is not heard`, async () => {
  const A = await play(f, m, 150, 97), B = await play(f, m, 150, 1e9); assert.ok(A.length > 300, `only ${A.length} calls`); assert.deepEqual(A, B); assert.ok(A.some(x => x[2] === 'start' && String(x[3]).startsWith(`m/${f}/battle`)));
});
test('the engine never looks at the numbers that know', () => { for (const f of ['index.js', 'score.js', 'effects.js', 'kit.js']) { const s = readFileSync(new URL('../js/audio/' + f, import.meta.url), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(s, /view\.(sum|asks|day|oneWay|canLeave|field|door)|etaLo|etaHi|doorTick|doorDay|record\b/, f); } });
test('the outpost hears the reports lower and slower, and one day none', () => {
  const c = device(), a = engine(c); a.unlock(); const s = d => a.report({ day: d, outside: true })?.stretch; assert.ok(Math.abs(s(1) - 1.01) < 0.01); let was = 1; for (const d of [2886, 3160, 3200, 3215, 3219, 3221]) { assert.ok(s(d) > was); was = s(d); }
  assert.ok(Math.abs(s(3200) - 2.06) < 0.05); assert.ok(Math.abs(s(3221) - 38) < 2, `${s(3221)}`); assert.equal(a.report({ day: 3222, outside: true }), null); assert.equal(a.report({ day: 3222 }).stretch, 1); assert.ok(a.letter({ day: 2900 }).stretch < 1); assert.equal(a.outside().length, OUTSIDE.length); a.dispose();
});
test('one octave in nine missions, and every part that is asked for exists', () => {
  assert.equal(SINK.length, 9); assert.equal(LAMP.length, 9); assert.equal(SINK[8], -12); SINK.reduce((a, b) => (assert.ok(b < a), b)); for (const k of allKeys()) assert.ok(Number.isFinite(TRIM[k]), `no level for ${k}`); for (let i = 1; i < 9; i++) assert.ok(PIECES['m' + i]);
  for (const faction of ['man', 'slow', 'fall']) for (const state of ['calm', 'tension', 'battle', 'fury']) for (let pass = 0; pass < 12; pass++) { const m = mix({ faction, state, pass, last: true }); for (const n of Object.keys(m)) assert.ok(n.includes('/') ? LAST.includes(n) && recipe('m/' + n) : SETS[faction].stems[n], n); assert.ok(Object.keys(m).length <= 7); }
});
