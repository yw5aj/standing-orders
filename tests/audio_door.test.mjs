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
test('every blow of the contract is heard; the biggest wins; the hand feels only its own losses and the great ones', async () => {
  const c = device(), felt = [], log = [], a = createAudio({ context: c, worker: false, random: () => 0.5, vibrate: p => felt.push(p), log }); a.bank.delete = () => false; for (const k of allKeys()) { const d = recipe(k), sec = k[0] === 's' ? d.len : d.beats * 60 / d.bpm; a.bank.set(k, { key: k, duration: sec, length: sec * 100 }); }
  a.unlock(); await flush(); a.scene('match', { faction: 'man' }); a.setMood({ intensity: 0.5, faction: 'man' }); let t = 0; const at = { x: 0, y: 0 }, go = (...ev) => { t += 200; c.currentTime = t / 20; log.length = felt.length = 0; a.onEvents(ev, { tick: t, me: { id: 0, faction: 'man' }, players: [{ faction: 'man' }, { faction: 'fall' }], cores: [{ id: 5, owner: 0 }, { id: 6, owner: 1 }], squads: [], mission: null }, { x: 0, y: 0, zoom: 1, halfW: 5000 }); return log.map(q => q[1]); }; go();
  for (const [e, n, buzz] of [[{ type: 'death', unit: 'picket', owner: 0 }, 'death', 1], [{ type: 'death', unit: 'mote', owner: 1 }, 'death', 0], [{ type: 'death', unit: 'frigate', owner: 0 }, 'death.heavy', 1], [{ type: 'squadLost', unit: 'lancer', owner: 0 }, 'squadLost', 1], [{ type: 'land', owner: 1, together: 1 }, 'sling.land', 0], [{ type: 'land', owner: 1, together: 2 }, 'sling.two', 0], [{ type: 'land', owner: 1, together: 3 }, 'sling.many', 1], [{ type: 'cutOff', owner: 1 }, 'slow.cut', 0], [{ type: 'starTorn', owner: 0 }, 'star.torn', 1], [{ type: 'starOut', torn: 1, owner: 0 }, 'star.torn', 1], [{ type: 'starOut', owner: 0 }, 'star.fling', 0], [{ type: 'starHit', core: 5 }, 'star.hit', 1], [{ type: 'starFell' }, 'star.fell', 0], [{ type: 'stand', owner: 1 }, 'core.stand', 1], [{ type: 'coreOut', owner: 1 }, 'core.out', 1], [{ type: 'gripLow', owner: 0 }, 'grip.low', 1], [{ type: 'hookOn', core: 5, owner: 1 }, 'hook.on', 0]]) { const got = go({ ...e, ...at }); assert.ok(got.includes(n), `${e.type} -> ${got}`); assert.equal(felt.length, buzz, `${e.type} ${n} buzz`); }
  const one = go({ type: 'death', squad: 9, unit: 'frigate', owner: 0, ...at }, { type: 'squadLost', squad: 9, unit: 'frigate', owner: 0, ...at }); assert.deepEqual(one.filter(n => /death|squad/.test(n)), ['squadLost']);
  a.setHaptics(false); go({ type: 'coreOut', owner: 0, ...at }); assert.equal(felt.length, 0); a.dispose();
});
test('a squad answers an order once, however far its goal drifts', async () => {
  const c = device(), log = [], a = createAudio({ context: c, worker: false, log }); for (const k of allKeys()) a.bank.set(k, { key: k, duration: 1, length: 100 }); a.unlock(); await flush(); a.scene('match', { faction: 'man' });
  for (let t = 1; t < 400; t++) { c.currentTime = t / 20; a.onEvents([], { tick: t, me: { id: 0, faction: 'man' }, players: [{ faction: 'man' }, { faction: 'slow' }], squads: [{ id: 1, owner: 0, unit: 'frigate', x: 0, y: 0, order: t < 40 ? null : { type: 'move', x: 8000 - t * 3, y: 900 } }] }, { x: 0, y: 0, zoom: 1, halfW: 5000 }); } assert.equal(log.filter(q => q[1].startsWith('ack.')).length, 1); a.dispose();
});
test('the tide: his own home beats faster as it gives way; a home that tears is no explosion, and its ships do not burst', async () => {
  const run = async (seen = {}) => {
    const c = device(), log = [], felt = [], a = createAudio({ context: c, worker: false, random: () => 0.5, log, vibrate: p => felt.push(p) }); a.bank.delete = () => false; for (const k of allKeys()) { const d = recipe(k), sec = k[0] === 's' ? d.len : d.beats * 60 / d.bpm; a.bank.set(k, { key: k, duration: sec, length: sec * 100 }); }
    a.unlock(); await flush(); a.scene('match', { faction: 'man' }); a.setMood({ intensity: 0, faction: 'man' }); const at = { x: 0, y: 0 };
    for (let t = 1; t < 2400; t++) { c.currentTime = t / 20; const g = Math.max(1, 1000 - Math.max(0, t - 200) / 2), torn = t >= 2200, ev = t === 200 ? [{ type: 'tide', from: 200, ...at }] : t === 700 ? [{ type: 'starBound', star: 3, owner: 0, ...at }] : t === 2200 ? [{ type: 'squadLost', unit: 'frigate', owner: 0, squad: 1, ...at }, { type: 'shot', unit: 'mote', owner: 1, ...at }, { type: 'coreOut', how: 'torn', owner: 0, ...at }, { type: 'flagLost', owner: 0 }, { type: 'gameOver', winner: 1 }] : t === 2204 ? [{ type: 'shot', unit: 'mote', owner: 1, ...at }] : t === 2230 ? [{ type: 'squadLost', unit: 'picket', owner: 0, squad: 2, ...at }] : [];
      a.onEvents(ev, { tick: t, me: { id: 0, faction: 'man' }, players: [{ faction: 'man' }, { faction: 'slow' }], squads: [], mission: null, cores: [{ id: 5, owner: 0, ...at, grip: g, gripMax: 1000, out: torn }, { id: 6, owner: 1, x: 4000, y: 0, grip: 9, gripMax: 1000 }], tide: { on: t >= 200, from: 200, mine: 2200 - t, his: 50 }, ...seen }, { x: 0, y: 0, zoom: 1, halfW: 5000 }); if (t % 20 === 0) await flush(); }
    const out = { log: log.slice(), felt, all: c.log }; a.dispose(); return out;
  };
  const { log, felt, all } = await run(), of = n => log.filter(q => q[1] === n).map(q => q[0]); assert.equal(of('tide.start').length, 1); assert.equal(of('tide.bound').length, 1); assert.equal(of('tide.low').length, 1); assert.ok(of('tide.low')[0] > 90);
  const b = of('tide.beat'); assert.ok(b[0] >= 10 && b[1] - b[0] > 2, 'slow at first'); assert.ok(b.at(-1) - b.at(-2) < 0.75, 'quick at the end'); assert.ok(b.at(-1) < 110, 'and still when it is gone'); assert.ok(log.filter(q => q[1] === 'tide.beat').every(q => q[3] === 0));
  assert.deepEqual(of('tide.torn'), [110]); assert.equal(of('tide.run').length, 2); assert.deepEqual(log.filter(q => q[0] >= 110 && q[0] < 110.45 && !/^tide\.(torn|run)/.test(q[1])).map(q => q[1]), ['piece:lose'], 'half a second of nothing (the piece is only booked here: see below)'); for (const n of ['core.out', 'squadLost', 'death', 'flag.lost']) assert.equal(of(n).length, 0, n); assert.equal(felt.at(-1)[1], 450);
  assert.ok(!all.some(x => x[2] === 'start' && /^p\//.test(String(x[3])) && (x[4] ?? x[0]) < 114), 'the closing piece waits for the streams');
  const B = await run({ sum: { mass: 9e5, etaLo: 0, etaHi: 0 }, asks: 0, day: 5, canLeave: false }); assert.deepEqual(all, B.all, 'neither the sum nor the closing is heard');
});
test('a star is wound tight: the ratchet starts with the event, quickens, and stops when the star is bound or gone', async () => {
  for (const [end, owner, late] of [['starBound', 0, 100], ['starOut', 0, 40], ['starTorn', 1, 40], ['none', 1, 100]]) {
    const c = device(), log = [], a = createAudio({ context: c, worker: false, random: () => 0.5, log }); a.bank.delete = () => false; for (const k of allKeys()) a.bank.set(k, { key: k, duration: 0.2, length: 20 }); a.unlock(); await flush(); a.scene('match', { faction: 'man' }); a.setMood({ intensity: 0, faction: 'man' });
    for (let t = 1; t < 400; t++) { c.currentTime = t / 20; const ev = t === 100 ? [{ type: 'starWind', star: 7, owner, tick: 60, bound: 160, x: 0, y: 0 }] : t === 100 + late && end !== 'none' ? [{ type: end, star: 7, owner, x: 0, y: 0 }] : []; a.onEvents(ev, { tick: t, me: { id: 0, faction: 'man' }, players: [{ faction: 'man' }, { faction: 'slow' }], squads: [], cores: [], mission: null }, { x: 0, y: 0, zoom: 1, halfW: 5000 }); }
    const k = log.filter(q => q[1] === 'tide.click'), T = k.map(q => q[0]); assert.equal(T[0], 5); assert.ok(T.at(-1) < 5 + late / 20, end); assert.ok(T.length > (late === 100 ? 14 : 4), `${end} ${T.length}`); if (late === 100) assert.ok(T[1] - T[0] > 2 * (T.at(-1) - T.at(-2)) - 1e-6); assert.ok(Math.abs(k[0][2] - (owner ? 0.6 : 1) * 10 ** (-5 / 20)) < 0.01); a.dispose();
  }
});
