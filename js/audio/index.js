// All Nominal, audio. A Worker synthesises everything into buffers (kit.js, score.js, effects.js); here they are only played.
//
//   const audio = createAudio();            // starts nothing; safe before a user gesture
//   audio.unlock();                         // call inside the first tap; plays the title piece unless a match is on
//   audio.prepare('man'|'slow'|'fall');     // optional: render a faction's sounds early (setup screen, loading screen)
//   audio.onEvents(events, view, camera);   // once per sim tick, also when events is empty; it finds the mission by itself from view.mission.id ('m1'..'m9')
//                                           // and opens it with the daily report and that mission's own piece
//   audio.setMood({intensity, faction, slow, fronts}); // intensity 0..1; fronts is optional, the engine counts burning fronts from the shots
//   audio.scene('title'|'match'|'win'|'lose'|'outside'|'silence', {faction, mission});  // optional: setMood starts a match and gameOver ends it by themselves
//   audio.report({day, outside});           // 一切正常. Inside it is always the same recording. outside: as the outpost hears it, sent on that day (3100.5 is allowed):
//                                           // lower and slower by js/sim/fall.js; a new one fades the one before. -> {day, stretch, seconds} or null (it never arrives)
//   audio.report({day, lifted: true});      // the last one, brought back up by an instrument: thin, but one can tell who it is
//   audio.outside([[seconds, day]...]);     // the whole ending in one call, default times in OUTSIDE below; gives back the plan, so that the cards can follow it
//   audio.letter({day});                    // Luo Ying's greeting, written on her day `day`: it arrives inside a little sharp and a little fast
//   audio.cue(name);                        // any piece or effect by name: 'crossings' (the chart after the last mission), 'lamp' (the outpost lights one), 'dark' (it does not)
//   audio.ui('tap'|'select'|'order'|'back'|'retreat'|'cast'|'cancel'|'confirm'|'buy'|'deny'|'open'|'close'|'focusOn'|'focusOff');
//                                           // an unknown name sounds as 'tap'; call it before suspend(), which lets a button ring out
//   audio.ack(unit, 'go'|'back'|'here');    // optional: a squad's wordless answer; onEvents gives it when an order has really arrived
//   audio.setHaptics(true|false);           // the phone shakes for one's own losses and for the biggest blows (Android; elsewhere nothing happens)
//   audio.setVolume({music, sfx}); audio.suspend(); audio.resume();
//
// THE DOOR. Nothing in here reads view.sum, view.asks, view.day or record. The closing cannot be heard, because the engine does not know of it.
// tests/audio_door.test.mjs plays two matches that differ only in that, and compares every call that reaches the audio hardware.
// camera needs {x, y, zoom} in world units; camera.halfW (world units) is used when given.
import { SETS, PIECES, SINK, LAMP, LAST } from './score.js';
import { makeFall, outward, inward } from '../sim/fall.js';
import { EFFECTS, VARIANTS, BEATS } from './effects.js';
import { renderPiece, renderEffect } from './kit.js';
import { recipe } from './recipes.js';
import { TRIM } from './levels.js';

const C = 256, TPS = 20, db = x => 10 ** (x / 20);
const UNIT = { flagship: 'heavy', picket: 'fast', frigate: 'heavy', lancer: 'far', tug: 'special', mote: 'fast', bulk: 'heavy', spine: 'far', root: 'special', shard: 'fast', stone: 'heavy', needle: 'far', anchor: 'special' };
const FACTION = { flagship: 'man', picket: 'man', frigate: 'man', lancer: 'man', tug: 'man', mote: 'slow', bulk: 'slow', spine: 'slow', root: 'slow', shard: 'fall', stone: 'fall', needle: 'fall', anchor: 'fall' };
const STEP = 67 * TPS, FRONT = 10 * C; // a skirmish sinks one step in 67 s, so that it too is an octave from end to end; two fights ten cells apart are two fronts
/** the ending as the outpost lives it: [second, day the report was sent]. The last one is below hearing. */
export const OUTSIDE = [[0, 2886], [7, 3160], [15, 3200], [27, 3215], [43, 3219], [62, 3221]], BRIEF = [[0.5, 3160], [7.5, 3200], [17, 3219]];

// Per effect: priority (higher steals voices), least gap in seconds, most at once, music dip in dB.
const RULE = {
  // Destruction, by size. The bigger one always gets through: it pushes down everything smaller, and what is smaller and comes just after it stays small. boom = size.
  hit: { pr: 1, gap: 0.09, max: 2, boom: 1 }, hull: { pr: 3, gap: 0.4, max: 2, boom: 2 }, death: { pr: 6, gap: 0.09, max: 3, boom: 3, dip: -2, hold: 0.2 }, 'star.fell': { pr: 6, gap: 1, boom: 3, dip: -3, hold: 0.6 }, 'death.heavy': { pr: 7, gap: 0.16, max: 2, boom: 5, dip: -6, hold: 0.6 },
  squadLost: { pr: 8, gap: 0.25, max: 2, boom: 6, dip: -7, hold: 0.8 }, 'sling.land': { pr: 7, gap: 0.1, max: 3, boom: 5, dip: -6, hold: 0.4 }, 'star.hit': { pr: 7, gap: 0.3, boom: 5, dip: -6, hold: 0.6 }, 'sling.two': { pr: 8, gap: 0.2, boom: 6, dip: -7, hold: 0.8 }, 'slow.cut': { pr: 9, gap: 0.4, boom: 7, dip: -7, hold: 1 },
  'sling.many': { pr: 10, gap: 0.3, boom: 8, dip: -9, hold: 1.2 }, 'star.torn': { pr: 10, gap: 0.5, boom: 8, dip: -8, hold: 1.4 }, 'core.stand': { pr: 11, gap: 0.5, boom: 9, dip: -9, hold: 1.4 }, 'core.out': { pr: 12, gap: 1, boom: 10, dip: -9, hold: 3.2, rel: 1.4 },
  shot: { pr: 1, gap: 0.075, max: 4 },  ui: { pr: 5, gap: 0.03, max: 3 }, ack: { pr: 5, gap: 0.3, max: 2 }, 'ack.man.here': { pr: 4, gap: 2.5, max: 2 }, 'ack.slow.here': { pr: 4, gap: 2.5, max: 2 }, 'ack.fall.here': { pr: 4, gap: 2.5, max: 2 },
  'tide.start': { pr: 9, gap: 5 }, 'tide.beat': { pr: 6, gap: 0.3 }, 'tide.strain': { pr: 6, gap: 0.8 }, 'tide.bound': { pr: 6, gap: 0.3 }, 'tide.click': { pr: 5, gap: 0.04 }, 'tide.low': { pr: 9, gap: 5, dip: -3, hold: 1 }, 'tide.torn': { pr: 12, gap: 0.5, boom: 10, dip: -9, hold: 3.2, rel: 1.4, whole: 1 }, 'tide.run': { pr: 12, gap: 0, boom: 10, whole: 1 },
  light: { pr: 6, gap: 0.14, max: 3 }, 'light.run': { pr: 2, gap: 0.4, max: 2 }, standing: { pr: 6, gap: 0.8 }, seen: { pr: 4, gap: 2 },
  'winch.start': { pr: 5, gap: 0.5, dip: -2, hold: 1.5 }, 'star.in': { pr: 6, gap: 0.4, dip: -3, hold: 1.2 }, 'star.fling': { pr: 7, gap: 0.5, dip: -4, hold: 1.6 }, 'star.out': { pr: 5, gap: 0.5 },
  'lamp.on': { pr: 8, gap: 1, dip: -6, hold: 2.2 }, 'sling.release': { pr: 5, gap: 0.12, max: 3 }, 'slow.think': { pr: 6, gap: 0.3 }, 'slow.act': { pr: 7, gap: 0.3, dip: -4, hold: 1 }, 'slow.weak': { pr: 6, gap: 1.5 }, 'slow.back': { pr: 6, gap: 1 },
   'hook.on': { pr: 8, gap: 1, dip: -4, hold: 1 }, 'hook.off': { pr: 7, gap: 0.6, dip: -2, hold: 0.5 }, 'grip.low': { pr: 9, gap: 2, dip: -6, hold: 1.8 }, 'leave.start': { pr: 7, gap: 1, dip: -3, hold: 1 },
  flag: { pr: 6, gap: 0.3, dip: -2, hold: 0.5 }, 'flag.lost': { pr: 10, gap: 1, dip: -9, hold: 2.4, rel: 1.5 }, goal: { pr: 5, gap: 0.5 }, radio: { pr: 5, gap: 0.5 }, air: { pr: 9, gap: 1 },
};
// Heavy bodies answer lower, light ones higher; the ratios keep every answer on D E G A.
const SIZE = { heavy: 3 / 4, far: 1, special: 1, fast: 4 / 3 };
const UI = { retreat: 'back', cancel: 'close', cast: 'tap', strike: 'tap', tide: 'confirm', buy: 'confirm' };
// What the hand feels: [wait, on, off, on ...] in ms, on the beats of the sound. Own losses, and the blows nobody could miss.
const BUZZ = { death: [0, 28], 'death.heavy': [60, 55, 95, 45], squadLost: [60, 90, 40, 80], 'sling.land': [0, 45], 'star.hit': [0, 70], 'sling.two': [60, 50, 40, 90], 'sling.many': [80, 45, 25, 50, 30, 260], 'slow.cut': [0, 25, 45, 25, 35, 25, 85, 120], 'star.torn': [70, 110, 80, 220], 'core.stand': [80, 300], 'core.out': [80, 260, 80, 340, 140, 500], 'grip.low': [0, 60, 80, 60], 'tide.torn': [450, 40, 70, 220] };
const RARE = ['core.out', 'core.stand', 'star.torn', 'star.fell', 'slow.cut', 'sling.many', 'star.fling', 'star.in', 'lamp.on', 'flag.lost', 'grip.low', 'winch.start']; // two to five of each exist, one at a time is in memory: the next is made when one has been used
const HEAVY = new Set(['frigate', 'bulk', 'stone', 'flagship']);
/** the effect behind a name the interface uses; null if there is none */
export const uiEffect = name => { const n = 'ui.' + (UI[name] ?? name); return VARIANTS[n] ? n : null; };
const rule = n => RULE[n] || RULE[n.split('.')[0]] || { pr: 5, gap: 0.25 };
const MAX_VOICES = 22;
// What a scene needs. Interface first; a faction's own sounds only when that faction is on the field; story sounds only in their mission.
const OWN = { man: ['shot.man', 'ack.man', 'flag', 'standing', 'screen', 'lamp'], slow: ['shot.slow', 'ack.slow', 'slow.'], fall: ['shot.fall', 'ack.fall', 'sling'] };
const TONE = 'm/tone/tone', ENDS = ['win', 'lose'], LATE = ['core.out', 'grip', 'leave', 'star.fling', 'star.out', 'lamp'], STORY_FX = ['air', 'tide.'], owned = Object.values(OWN).flat();
const starts = (n, list) => list.some(p => n.startsWith(p));
const effectsOf = f => Object.keys(EFFECTS).filter(n => (starts(n, RARE) && !n.endsWith('~0') ? false : f === 'ui' ? n.startsWith('ui.') : f === 'tide' ? n.startsWith('tide.') : f === 'base' ? !n.startsWith('ui.') && !starts(n, owned) && !starts(n, STORY_FX) : starts(n, OWN[f] || [])));

const MISSIONS = 9, openingOf = id => (PIECES[id] ? id : null), stepOf = id => { const n = +/^m(\d)/.exec(id ?? '')?.[1]; return n >= 1 && n <= MISSIONS ? n - 1 : null; };
const LONE = { title: 1 }; // sets that are one piece going round
// Which passes of the song are sung. The rest is what keeps it worth hearing; in some passes there is nothing at all but the tone.
const FORM = { man: ['theme', '', 'theme2', 'none', 'theme', ''], slow: ['theme', '', 'theme', 'none'], fall: ['theme', 'none', 'theme', ''] };

/** Layer levels in dB (absent = silent) for one moment of a match. Exported for the test tool. */
export function mix({ faction, state, pass = 0, fight = 0, last = false }) {
  const S = { calm: 0, tension: 1, battle: 2, fury: 3 }[state], song = FORM[faction][pass % FORM[faction].length], m = {};
  if (S || song !== 'none') m.bed = [-3, -2, -7, -9][S];
  if (S < 2 && song && song !== 'none') m[song] = [-3, -1][S];
  if (faction === 'man' && S === 0 && !song) m.kettle = 0;
  if (S === 1) m.tension = 0;
  if (S >= 2) { m.battle = 0; if (S === 3) m.fury = 0; if (faction === 'man') { if (fight % 3 !== 2) m.lead = S === 3 ? 1 : 0; } else if (song === 'theme') m.theme = -2; }
  if (last) for (const n of LAST) m[n] = [-2, -2, -5, -5][S]; // the last mission: all three are here
  return m;
}

export function createAudio(opts = {}) {
  let ctx = opts.context || null, G = null, dead = false, suspended = false;
  const bank = new Map(), pending = new Map(), queue = []; let working = false;
  const vol = { music: 0.75, sfx: 0.9 }, random = opts.random ?? Math.random, body = makeFall();

  // ------------------------------------------------------------ synthesis: two Workers, or this thread in 5 ms slices where there are none
  const crew = [], CREW = Math.max(1, Math.min(2, (globalThis.navigator?.hardwareConcurrency || 2) - 1)); let jobId = 0, busy = 0, noWorker = opts.worker === false;
  const buffer = ({ rate, data }) => { const b = new AudioBuffer({ length: data[0].length, numberOfChannels: data.length, sampleRate: rate }); data.forEach((d, i) => b.copyToChannel(d, i)); return b; };
  function hire() {
    const free = crew.find(w => !w.job); if (free || crew.length >= CREW) return free; let w;
    try { w = { job: null, port: new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) }; } catch (e) { noWorker = true; return null; }
    w.port.onmessage = e => { const j = w.job; w.job = null; if (!j) return; if (e.data.error) { console.warn('[so] audio', j.key, e.data.error); j.fail(); } else { stats.ms += e.data.ms; j.done(e.data); } };
    w.port.onerror = e => { e.preventDefault?.(); noWorker = true; const j = w.job; w.job = null; crew.splice(crew.indexOf(w), 1); w.port.terminate(); j?.fail(); }; crew.push(w); return w;
  }
  const inWorker = key => new Promise((done, fail) => { const w = hire(); if (!w) return fail(); w.job = { key, done, fail }; w.port.postMessage({ id: ++jobId, key }); });
  async function here(key) { const d = recipe(key), g = key[0] === 's' ? renderEffect(d) : renderPiece(d); let r, t = performance.now(); for (;;) { r = g.next(); if (r.done) return r.value; const q = performance.now(); if (q - t > 5) { stats.worst = Math.max(stats.worst, q - t); await new Promise(z => setTimeout(z, 1)); t = performance.now(); } } }
  const stats = { ms: 0, worst: 0 };
  /** a recording: fetched (from the offline copy, once installed) and decoded at 32 kHz: clear up to 16, and two thirds of the memory */
  let reader = null; async function recorded(file) { const r = await fetch(new URL(`../../assets/sfx/${file}.ogg`, import.meta.url)); if (!r.ok) throw new Error(`${file} ${r.status}`); reader ??= new OfflineAudioContext(1, 1, 32000); return reader.decodeAudioData(await r.arrayBuffer()); }
  async function make(key) { const file = key[0] === 's' && EFFECTS[key.slice(2)]?.file; if (file) return recorded(file); let r = null; if (!noWorker) try { r = await inWorker(key); } catch (e) { /* try here */ } return buffer(r || await here(key)); }
  function want(key, pr) {
    if (bank.has(key)) return Promise.resolve(bank.get(key));
    let p = pending.get(key); if (p) { if (pr < p.pr) p.pr = pr; return p.promise; }
    p = { key, pr }; p.promise = new Promise(r => { p.done = r; }); pending.set(key, p); queue.push(p); pump(); return p.promise;
  }
  function pump() {
    while (queue.length && !dead && busy < (noWorker ? 1 : CREW)) {
      queue.sort((a, b) => a.pr - b.pr); const p = queue.shift(); busy++;
      make(p.key).catch(e => { console.warn('[so] audio render', p.key, e); return null; }).then(b => { busy--; if (pending.get(p.key) === p) { pending.delete(p.key); if (b && !dead) bank.set(p.key, b); } p.done(b); pump(); });
    }
  }
  const load = (names, pr) => Promise.all(names.map(n => want('s/' + n, pr + (starts(n, LATE) ? 8 : 0) + (/~[2-9]$/.test(n) ? 9 : 0))));
  const drop = keep => { for (const k of bank.keys()) if (k[0] !== 's' && !keep(k)) bank.delete(k); for (let i = queue.length - 1; i >= 0; i--) { const q = queue[i]; if (q.key[0] !== 's' && !keep(q.key)) { queue.splice(i, 1); pending.delete(q.key); q.done(null); } } };
  const STEM_ORDER = ['piece', 'bed', 'theme', 'tension', 'battle', 'lead', 'fury', 'kettle', 'theme2'], keyOf = (set, n) => (n.includes('/') ? 'm/' + n : `m/${set}/${n}`);
  const stemsOf = set => { const n = Object.keys(SETS[set].stems).sort((a, b) => STEM_ORDER.indexOf(a) - STEM_ORDER.indexOf(b)); return mission === 'm9' && set !== 'title' ? [...n.filter(x => x !== 'kettle' && x !== 'theme2'), ...LAST] : n; };
  /** a set of music, and for a faction its own sounds */
  function prepare(set) {
    if (!SETS[set] || set === 'tone') return Promise.resolve();
    const names = stemsOf(set).map(n => keyOf(set, n)), held = cur ? stemsOf(cur.set).map(n => keyOf(cur.set, n)) : []; // one set in memory; the player may have changed their mind on the setup screen
    drop(k => names.includes(k) || held.includes(k) || k === TONE || (k[0] === 'p' && (k === 'p/report' || k === 'p/' + mission || (!mission && ENDS.includes(k.slice(2))) || [...pieces].some(p => k === 'p/' + p.n))));
    const fx = OWN[set] ? [load(effectsOf(set), 6), load(effectsOf('base'), 7)] : [];
    return Promise.all([...names.map((n, i) => want(n, i < 2 ? 3 + i : 10 + i)), ...fx]);
  }
  const prepareEffects = () => load(effectsOf('ui'), 0);

  // ------------------------------------------------------------ live graph: two buses, one limiter
  function boot() {
    if (G || dead) return !!G;
    if (!ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return false; ctx = new A({ latencyHint: 'interactive' }); }
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9500; lp.Q.value = 0.5;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.6;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -4; comp.knee.value = 4; comp.ratio.value = 12; comp.attack.value = 0.004; comp.release.value = 0.14;
    const clip = ctx.createWaveShaper(), n = 2049, cv = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1), a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); } // cannot pass 0.96
    clip.curve = cv;
    G = { music: g(vol.music ** 2), dip: g(1), set: g(1), piece: g(1), lp, sfx: g(vol.sfx ** 2), small: g(1), master: g(db(6)), hold: g(1), tone: g(0) };
    // the browser's compressor adds make-up gain of its own; take it back out
    const full = -4 + 4 / 12, makeup = g(db(full * 0.6));
    G.set.connect(G.lp); G.piece.connect(G.music); G.tone.connect(G.music); // pieces and the tone are never dipped or muffled
    G.lp.connect(G.dip).connect(G.music).connect(G.hold).connect(G.master); G.small.connect(G.sfx); G.sfx.connect(G.master); // small = every effect that has to make room for a big one
    G.master.connect(hp).connect(comp).connect(makeup).connect(clip).connect(ctx.destination);
    return true;
  }
  const now = () => ctx.currentTime;
  function glide(p, v, t, tau) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); }
  let dipUntil = 0, dipDepth = 0;
  /** The music steps back by d dB. With `dark` seconds it first goes away altogether, and so does every small sound: the breath before the blow. */
  function dip(d, hold, rel = 0.45, attack = 0.02, dark = 0) {
    const t = now(); if (t < dipUntil && d > dipDepth) return;
    dipDepth = d; dipUntil = t + hold; const p = G.dip.gain; if (dark) { glide(p, db(-40), t, 0.011); p.setTargetAtTime(db(d), t + dark, 0.012); const q = G.small.gain; glide(q, db(-40), t, 0.011); q.setTargetAtTime(db(-8), t + dark, 0.012); q.setTargetAtTime(1, t + dark + hold * 0.4, 0.25); } else { glide(p, db(d), t, attack); if (d < -1.5) { const q = G.small.gain; glide(q, db(-5), t, 0.01); q.setTargetAtTime(1, t + 0.12, 0.15); } }
    p.setTargetAtTime(1, t + dark + hold, rel);
  }
  let shake = opts.haptics !== false, shaken = 0, shakenBy = 0;
  function buzz(name) { const b = BUZZ[name], size = rule(name).boom ?? 5; if (!b || !shake || suspended || want_ !== 'match') return; const t = now(); if (t < shaken && size <= shakenBy) return; shakenBy = size; shaken = t + b.reduce((x, y) => x + y, 0) / 1000 + (size < 4 ? 0.6 : 0.12); try { (opts.vibrate ?? (p => globalThis.navigator?.vibrate?.(p)))(b[0] ? [0, ...b] : b.slice(1)); } catch (e) { /* not allowed */ } }
  function muffle(f, hold, rel) { const t = now(), p = G.lp.frequency; p.cancelScheduledValues(t); p.setTargetAtTime(f, t, 0.03); p.setTargetAtTime(slow ? 1100 : 9500, t + hold, rel); }

  // ------------------------------------------------------------ effects
  const voices = [], lastAt = new Map(), heat = new Map(); let turn = 0;
  const quiet = tau => { const t = now(); for (const v of voices) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau); try { v.s.stop(t + tau * 7); } catch (e) { /* ended */ } } voices.length = 0; }; // no bang rings on into the silence that follows the campaign
  let breath = 0; const hold = () => { quiet(0.03); breath = now() + 0.44; };
  function stopVoice(v) { const t = now(); v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.008); try { v.s.stop(t + 0.05); } catch (e) { /* ended */ } v.end = 0; }
  // Three blasts at once: the older ones give up their tails (after their last beat, never before), the biggest keeps its own. Otherwise the ends run together into fog.
  function thin(t) { const B = voices.filter(v => v.boom > 2 && v.end > t); if (B.length < 3) return; const top = B.reduce((a, b) => b.boom >= a.boom ? b : a); for (const v of B) { if (v === top || v === B[B.length - 1] || v.cut || v.whole) continue; const at = Math.max(t + 0.03, v.t0 + v.tail); if (at > v.end - 0.15) continue; v.cut = at; v.g.gain.setTargetAtTime(0, at, 0.11); try { v.s.stop(at + 0.8); } catch (e) { /* ended */ } v.end = Math.min(v.end, at + 0.8); } }
  function play(name, { x, y, gain = 1, rate = 1, floor = 0, pan = 0, theirs = false } = {}) {
    if (!G || suspended || (!opts.context && ctx.state !== 'running')) return false;
    const list = VARIANTS[name]; if (!list) return false;
    const t = now(), r = rule(name), fam = name.split('.')[0];
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= t) voices.splice(i, 1);
    if (t - (lastAt.get(name) ?? -9) < r.gap) return false;
    if (t < breath && !r.whole) return false; let g = t < breath + 3.6 && !r.whole && breath ? gain * 0.3 : gain, cut = 0; // a home has torn: nothing for half a second, and little beside it while it runs out
    if (x !== undefined && cam) {
      const w = cam.halfW || 20 * C / (cam.zoom || 1), dx = (x - cam.x) / w, dy = (y - cam.y) / w, d = Math.hypot(dx, dy), over = Math.max(0, d - 0.75);
      pan = Math.max(-0.85, Math.min(0.85, dx * 0.7)); // never fully one-sided: phones are often held with a thumb over one speaker
      const far = 1 / (1 + (over * 2.2) ** 2); g *= Math.max(floor, far * (1 - 0.25 * Math.min(1, d)));
      if (g < 0.05) return false;
      if (over > 0.05 && !floor) cut = 7000 / (1 + over * 6);
    }
    if (theirs) { g *= db(-5); cut = Math.min(cut || 9e9, 3800); } // it happened to somebody else's hull
    if (r.max && r.pr < 4) { const h = heat.get(fam) || { t, n: 0 }; h.n = h.n * Math.exp(-(t - h.t) / 0.6) + 1; h.t = t; heat.set(fam, h); g *= 1 / (1 + 0.15 * h.n); } // a big fight gets denser, not louder
    const same = voices.filter(v => v.fam === fam); if (r.max && same.length >= r.max) { if (r.pr < 4 && same[0].gain > g * 1.6) return false; stopVoice(same[0]); }
    if (r.boom) { // the biggest wins
      const loud = voices.filter(v => v.boom && t - v.t0 < 0.12 + 0.09 * v.boom); if (loud.some(v => v.boom > r.boom + 1)) g *= 0.4;
      for (const v of voices) if (v.boom && v.boom < r.boom && v.end > t && !(v.cut <= t)) v.g.gain.setTargetAtTime(v.level * (r.boom - v.boom > 2 ? 0.2 : 0.45), t, 0.012);
    }
    const lift = r.boom || fam === 'shot' ? 1 : mood.state === 'battle' ? db(3) : mood.state === 'fury' ? db(5) : 1; // one raises one's voice when it is loud
    const live = voices.filter(v => v.end > t);
    if (live.length >= MAX_VOICES) { const v = live.reduce((a, b) => b.pr < a.pr || (b.pr === a.pr && b.end < a.end) ? b : a); if (v.pr > r.pr) return false; stopVoice(v); }
    let id = list[turn++ % list.length], b = bank.get('s/' + id); if (!b) { const k = list.find(n => bank.has('s/' + n)); if (k) { if (!RARE.includes(name)) want('s/' + id, 9); b = bank.get('s/' + (id = k)); } }
    if (!b) { want('s/' + id, 1); return false; }
    if (RARE.includes(name)) want('s/' + list[(list.indexOf(id) + 1) % list.length], 3).then(n => { if (n && list.length > 1) bank.delete('s/' + id); });
    const s = ctx.createBufferSource(), gn = ctx.createGain(); s.buffer = b; if (r.boom || fam === 'shot') rate *= 1 + (random() - 0.5) * 0.09; s.playbackRate.value = rate; /* no two bangs alike */ const level = g * lift * db(TRIM['s/' + id] ?? 0); gn.gain.value = level;
    let n = s; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n = n.connect(f); }
    n = n.connect(gn); if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); }
    n.connect(r.boom || fam === 'ui' ? G.sfx : G.small); s.onended = () => { n.disconnect(); }; s.start(t);
    lastAt.set(name, t); voices.push({ s, g: gn, fam, pr: r.pr, gain: g, boom: r.boom || 0, whole: r.whole, level, t0: t, end: t + b.duration / rate, tail: (BEATS[name]?.at(-1) ?? 0) / 1000 / rate + 0.25 }); if (r.boom > 2) thin(t);
    if (r.dip) dip(r.dip * Math.min(1, g + 0.2), r.hold, r.rel, 0.02, g > 0.5 && r.boom > 4 ? (BEATS[name]?.[0] ?? 0) / 1000 : 0);
    log?.push([+t.toFixed(3), name, +g.toFixed(3), +pan.toFixed(2)]);
    return true;
  }
  const log = opts.log || null;
  /** A button. No two presses are quite alike: 1.5 % in pitch, 1 dB in level. */
  const press = name => play(uiEffect(name) ?? 'ui.tap', { rate: 1 + (random() - 0.5) * 0.03, gain: db(random() * 2 - 1) });
  let sleep = 0;

  // ------------------------------------------------------------ music transport
  let cur = null, timer = 0, slow = false, want_ = 'title', ended = false, mission = null, hushed = 0; const pieces = new Set();
  const mood = { given: 0, heat: 0, faction: null, state: 'calm', since: -99, tick: 0, fronts: [], told: 0 };
  // The held note, twice: the floor, which sinks a step a mission; and high and faint above it the lamp, which climbs, because light that falls in turns blue.
  let tone = null;
  function toneTo({ step = null, rate = null, level = 0, tau = 4, at = 0 }) {
    if (!G) return; const b = bank.get(TONE); toneWant = { step, rate, level, tau, at }; if (!b) { want(TONE, 2).then(q => { if (q && toneWant && !dead) toneTo(toneWant); }); return; }
    const t = Math.max(now(), at), lo = rate ?? 2 ** (SINK[step] / 12), hi = rate ?? 2 ** (LAMP[step] / 12), fresh = !tone;
    if (!tone) { tone = [0.8, 0.2].map((v, i) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = v * db(TRIM[TONE] ?? 0); s.playbackRate.value = (i ? 2 * hi : lo); s.connect(g).connect(G.tone); s.start(now(), i * 5); return s; }); }
    [lo, 2 * hi].forEach((v, i) => { const p = tone[i].playbackRate; if (fresh) return; glide(p, v, t, tau); }); glide(G.tone.gain, level === null ? 0 : db(level), t, level === null ? tau : 2);
  }
  let toneWant = null, toneStep = -1;
  /** by the mission, or by the minute; by nothing else */
  function toneNow() { const s = stepOf(mission) ?? Math.min(MISSIONS - 1, Math.floor(mood.tick / STEP)); if (s === toneStep) return; const first = toneStep < 0; toneStep = s; if (first && s > 0 && mission) { toneTo({ step: s - 1 }); toneTo({ step: s, at: now() + 7 }); } else toneTo({ step: s }); }
  /** the match music goes away and leaves the room to the scene */
  function hush(secs, tau = 0.6) { if (!G) return; const t = now(); hushed = secs === true ? Infinity : t + secs; glide(G.set.gain, 0, t, tau); if (secs !== true) G.set.gain.setTargetAtTime(1, t + secs, 1.2); }
  function wake(tau = 1.5) { if (!G) return; hushed = 0; glide(G.set.gain, 1, now(), tau); }
  function stopPieces(tau = 0.05) { const t = now(); for (const p of pieces) { glide(p.g.gain, 0, t, tau); try { p.s.stop(t + tau * 7); } catch (e) { /* ended */ } } pieces.clear(); }
  function playOnce(n, { gain = 1, at = 0, loop = false, rate = 1, narrow = false } = {}) {
    if (!PIECES[n] || !G) return null; const b = bank.get('p/' + n), asked = now(); if (!b) { want('p/' + n, 1).then(q => { if (q && !dead && now() - asked < 1.2) playOnce(n, { gain, loop, rate }); }); return null; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = { s, g, n }; s.buffer = b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = db(TRIM['p/' + n] ?? 0) * gain; if (narrow) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 760; f.Q.value = 2.2; s.connect(f).connect(g).connect(G.piece); } else s.connect(g).connect(G.piece); s.start(Math.max(now(), at)); s.onended = () => { pieces.delete(p); g.disconnect(); }; pieces.add(p); log?.push([+now().toFixed(3), 'piece:' + n, gain, 0]); return p;
  }
  const later = (n, o, patience = 6) => { const asked = now(), v = view_; return want('p/' + n, 1).then(b => { if (b && !dead && G && v === view_ && now() - asked < patience) return playOnce(n, o); return null; }); };
  /** 一切正常, inside. Always the same recording. */
  function report({ day = 0, outside: out = false, lifted = false } = {}) {
    if (lifted) { hush(6); later('report', { gain: 0.6, narrow: true }); return { day, stretch: 1, seconds: 5 }; }
    if (!out) { if (G && now() - reported > 8) { reported = now(); later('report', {}); } return { day, stretch: 1, seconds: 5 }; }
    const o = outward(body, Math.round(day * 1000)); if (!o) return null; const k = o.stretch / 1000; far(now(), k); return { day, stretch: k, seconds: 5 * k };
  }
  let reported = -99, distant = [], view_ = 0;
  /** one report as the outpost hears it, at time t. It gets fainter as well as lower: fewer turns a second, and each of them weaker. */
  function far(t, k) {
    const v = view_; want('p/report', 1).then(b => { if (!b || dead || !G || v !== view_) return; t = Math.max(t, now()); const s = ctx.createBufferSource(), g = ctx.createGain(), p = { s, g, n: 'report' }; s.buffer = b; s.playbackRate.value = 1 / k; g.gain.value = db(TRIM['p/report'] ?? 0) * k ** -0.3; let q = s; if (k > 1.5) for (let i = 0; i < 2; i++) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(20, 4200 / k); q = q.connect(f); } /* played this slowly a buffer sprouts mirror images; they are not part of what was sent */ q.connect(g).connect(G.piece); for (const q of distant) if (q.t < t) q.g.gain.setTargetAtTime(0, t - 0.6, 0.5); s.start(t); s.stop(t + Math.min(5.5 * k, 60)); s.onended = () => { pieces.delete(p); g.disconnect(); }; pieces.add(p); distant = [...distant.filter(q => q.t > t - 60), { g, t }]; });
  }
  /** The view from one light year out: reports and the held note go down together, and there is no moment at which they stop. */
  function outside(list = OUTSIDE) {
    if (!G) return []; quiet(0.15); stopMusic(1.5); stopPieces(0.8); wake(0.05); want_ = 'outside'; ended = true; distant = []; view_++; const t0 = now() + 0.8, plan = [], v = view_;
    for (const [at, day] of list) { const o = outward(body, Math.round(day * 1000)); if (!o) continue; const k = o.stretch / 1000; plan.push({ at: at + 0.8, day, stretch: k, seconds: 5 * k }); far(t0 + at, k); toneTo({ rate: 1 / k, level: -20 * Math.log10(k) * 0.4, tau: 3, at: t0 + at }); }
    const [at, day] = list[list.length - 1]; if (day > 3220) load(['air'], 1).then(() => { if (view_ !== v || want_ !== 'outside') return; const i = strange(t0 + at); i?.(); }); toneTo({ rate: 0.02, level: null, tau: 5, at: t0 + at + 4 }); return plan;
  }
  /** the last one, as it is: too low to hear, one feels it push */
  const strange = t => { const b = bank.get('s/air'); if (!b) return null; return () => { const s = ctx.createBufferSource(), g = ctx.createGain(), p = { s, g, n: 'air' }; s.buffer = b; g.gain.value = db(TRIM['s/air'] ?? 0); s.connect(g).connect(G.piece); s.start(Math.max(t, now())); s.onended = () => { pieces.delete(p); g.disconnect(); }; pieces.add(p); }; };
  function letter({ day = 0 } = {}) { const o = inward(body, Math.round(day * 1000)); if (!o) return null; later('letter', { rate: 1000 / o.stretch }); return { day, arrive: o.arrive / 1000, stretch: o.stretch / 1000 }; }
  /** A mission begins: the report, then its own piece, then the match music comes up from under it. */
  function open(id) { if (!G) return; const n = openingOf(id); hush(n ? 5.4 + PIECES[n].beats * 60 / PIECES[n].bpm * 0.9 : 14, 0.05); report(); if (n) { later(n, { at: now() + 5.6 }).then(p => { if (p) p.s.addEventListener?.('ended', () => bank.delete('p/' + n)); }); } }
  let startBy = 0;
  /** the first tick tells which mission this is, so the music waits for it (or 0.4 s) */
  function ensure() { const set = mood.faction; if (want_ !== 'match' || !set || ended || !G || (cur && cur.set === set)) return; startSet(set); }
  function startSet(set) {
    if (!G || !SETS[set] || (cur && cur.set === set)) return; stopMusic(1.2); stopPieces(0.6); wake(0.05);
    const d = SETS[set]; cur = { set, d, bar: d.bar * 60 / d.bpm, t0: 0, stems: {} };
    prepare(set); if (LONE[set]) { toneStep = -1; toneTo({ step: 0, level: -3 }); } else toneNow(); if (mission && !LONE[set]) open(mission); update();
  }
  function stopMusic(tau) {
    if (!cur) return; const t = now();
    for (const s of Object.values(cur.stems)) { glide(s.g.gain, 0, t, tau / 3); try { s.src.stop(t + tau * 2); } catch (e) { /* ended */ } }
    cur = null;
  }
  function setStem(name, level, t, tau) {
    const st = cur.stems[name], key = keyOf(cur.set, name);
    if (level === null) { if (st && st.level !== null) { st.level = null; glide(st.g.gain, 0, t, tau); st.off = t + tau * 7; } return; }
    const b = bank.get(key); if (!b) return;
    const v = db(level + (TRIM[key] ?? 0));
    if (st) { if (st.level !== level) { st.level = level; st.off = 0; glide(st.g.gain, v, t, tau); } return; }
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0;
    src.connect(g).connect(G.set); src.start(t, (((t - cur.t0) % b.duration) + b.duration) % b.duration);
    g.gain.setTargetAtTime(v, t, tau); cur.stems[name] = { src, g, level, off: 0 };
  }
  /** Decide what should sound; changes land on bar lines, exits on four-bar lines. */
  function update() {
    if (!G || suspended) return; const t = now();
    if (startBy && t > startBy) { startBy = 0; ensure(); }
    if (!cur || cur.piece) return;
    for (const [n, s] of Object.entries(cur.stems)) if (s.level === null && s.off && t > s.off) { s.src.stop(); s.g.disconnect(); delete cur.stems[n]; }
    if (LONE[cur.set]) { if (!cur.t0 && bank.has(`m/${cur.set}/piece`)) cur.t0 = t + 0.1; if (cur.t0) setStem('piece', 0, Math.max(t, cur.t0), 0.3); return; }
    if (!bank.get(`m/${cur.set}/bed`)) return; if (!cur.t0) cur.t0 = t + (mission ? 0.15 : 3); // three seconds of nothing but the tone
    const I = Math.max(mood.given, Math.min(1, mood.heat)), hold = t - mood.since, fronts = Math.max(mood.told, mood.fronts.filter(f => f.h > 0.22).length), up = { calm: 0, tension: 1, battle: 2, fury: 3 };
    let s = mood.state;
    if (I > 0.58) s = fronts > 1 ? 'fury' : s === 'fury' && hold < 10 ? 'fury' : 'battle'; else if (I > 0.22 && s === 'calm') s = 'tension';
    else if (hold > 12) { if (up[s] > 1 && I < 0.42) s = I < 0.12 ? 'calm' : 'tension'; else if (s === 'tension' && I < 0.12) s = 'calm'; }
    const rising = up[s] > up[mood.state]; if (s !== mood.state) { mood.state = s; mood.since = t; cur.fast = rising; }
    const bar = cur.bar, next = k => cur.t0 + Math.max(0, Math.ceil((t + 0.05 - cur.t0) / (bar * k)) * bar * k);
    const themeLen = (cur.d.stems.theme?.beats ?? 32) * 60 / cur.d.bpm, pass = Math.floor((next(1) - cur.t0 + 0.6) / themeLen);
    const m = mix({ faction: cur.set, state: mood.state, pass: Math.max(0, pass), fight: Math.floor(Math.max(0, t - mood.since) / themeLen), /* a fight opens with the tune, and after two rounds it holds its breath for one */ last: mission === 'm9' }); for (const n of Object.keys(cur.stems)) m[n] ??= null;
    for (const [n, lv] of Object.entries(m)) {
      const st = cur.stems[n], want = lv === null ? null : lv; if (st ? st.level === want : want === null) continue;
      const leaving = want === null, sung = n === 'theme' || n === 'theme2' || n === 'lead', k = leaving && !cur.fast && !sung ? 2 : 1;
      if (cur.due?.[n]?.lv === want) { if (t + 0.35 < cur.due[n].at) continue; } else { (cur.due ??= {})[n] = { lv: want, at: next(k) }; if (t + 0.35 < cur.due[n].at) continue; }
      setStem(n, want, Math.max(t, cur.due[n].at - (0.02)), leaving ? bar * (n === 'tension' || n === 'battle' || n === 'fury' ? 0.3 : 0.6) : n === 'battle' || n === 'fury' ? 0.03 : 0.12); delete cur.due[n];
    }
  }
  function playPiece(n) { stopMusic(0.8); stopPieces(0.5); wake(0.05); want_ = n; want('p/' + n, 0).then(b => { if (b && G && want_ === n) playOnce(n, { at: Math.max(now() + 0.4, (lastAt.get('core.out') ?? -9) + 3, (lastAt.get('tide.torn') ?? -9) + 4), loop: PIECES[n].loop !== false }); }); }
  function scene(n, o = {}) {
    view_++; if (n === 'match') { newMatch(); if (o.faction) mood.faction = o.faction; mission = o.mission ?? null; want_ = 'match'; ended = false; if (mood.faction) { if (cur) stopMusic(0.6); startSet(mood.faction); } }
    else if (n === 'title') { want_ = 'title'; ended = false; mission = null; mood.faction = null; startSet('title'); }
    else if (n === 'outside' || n === 'noRecord') outside(n === 'outside' ? OUTSIDE : BRIEF);
    else if (n === 'win' || n === 'lose') { if (ended && (want_ === n || want_ === 'after' || want_ === 'outside')) return; ended = true; if (mission === 'm9') outside(); else playPiece(n === 'win' && mission ? 'after' : n); }
    else { want_ = 'silence'; if (G) { quiet(0.15); stopMusic(1.5); stopPieces(0.8); toneStep = -1; toneTo({ rate: 1, level: null, tau: 1.5 }); } }
  }
  function newMatch() { Object.assign(mood, { given: 0, heat: 0, tick: 0, state: 'calm', since: -99, fronts: [], told: 0 }); lastTick = -1; toneStep = -1; orders.clear(); runs.length = 0; foes = ''; breath = 0; fallen.clear(); winds.clear(); Object.assign(pull, { n: 0, last: 0, low: false, asked: false }); }

  // ------------------------------------------------------------ game events
  // The tide. Only his own home is heard, by its grip as light has brought it: it beats faster and groans louder. Nothing of the sum or the closing comes in here.
  const fallen = new Set(), pull = { n: 0, last: 0, low: false, asked: false };
  /** camera.beat (optional): the running count of beats of the home as it is drawn; without it the same formula is counted here. */
  function strain(view, me, dt) {
    const T = view.tide; if (!T) return; if (!pull.asked) { pull.asked = true; load(effectsOf('tide'), 8); }
    const c = view.cores?.find(q => q.owner === me && !q.out); if (!T.on || !c || ended || fallen.has(me)) return;
    const s = Math.max(0, Math.min(1, 1 - (c.gripMax ? c.grip / c.gripMax : 1))), p = { x: c.x, y: c.y }; pull.n = cam?.beat ?? pull.n + dt / TPS / (2.4 - 1.85 * s); mood.heat = Math.max(mood.heat, 0.25 + 0.3 * s);
    const n = Math.floor(pull.n); if (n !== pull.last) { pull.last = n; play('tide.beat', { ...p, floor: 0.8, gain: db(-10 + 10 * s) }); if (s > 0.12 && n % (s > 0.65 ? 2 : 3) === 0) play('tide.strain', { ...p, floor: 0.7, gain: db(-13 + 13 * s), rate: 0.85 + 0.3 * s }); }
    if (T.mine > 600) pull.low = false; else if (T.mine > 0 && T.mine < 400 && !pull.low && now0() - (lastAt.get('grip.low') ?? -9) > 2) { pull.low = true; play('tide.low', { ...p, floor: 0.9 }); }
  }
  /** A loose star is being wound tight: a ratchet, tooth by tooth, faster and higher, from the moment its light tells of it until the star is bound or gone. */
  const winds = new Map();
  function ratchet(tick) {
    for (const [star, w] of winds) {
      const u = (tick - w.t0) / w.len; if (u >= 1 || ended || fallen.has(w.owner)) { winds.delete(star); continue; } if (tick < w.next) continue;
      w.next = tick + Math.round(9 - 6 * u); play('tide.click', { ...w.o, gain: w.o.gain * db(-5 + 6 * u), rate: 0.85 + 0.45 * u });
    }
  }
  const now0 = () => (ctx ? now() : 0);
  let cam = null, lastTick = -1; const orders = new Map(), runs = []; let foes = '';
  function ack(unit, kind = 'go', o = {}) { const f = FACTION[unit]; return f ? play(`ack.${f}.${kind}`, { floor: 0.7, ...o, rate: SIZE[UNIT[unit]] }) : false; }
  const isMine = (view, me) => new Set((view.squads || []).filter(s => s.owner === me).map(s => s.id));
  /** A squad answers when its order is new in the view: that is the moment it was really heard. */
  function answers(view, me) {
    let quiet = false; // one voice answers for a group
    for (const s of view.squads || []) {
      if (s.owner !== me) continue; const o = s.order, was = orders.get(s.id), is = o ? { k: `${o.type ?? o}|${o.star ?? ''}`, x: o.x, y: o.y } : null; orders.set(s.id, is);
      if (was === undefined || !is || (was && was.k === is.k && !(Math.hypot(was.x - is.x, was.y - is.y) > 2 * C)) || quiet) continue; // the goal drifts inward with the field all the time; that is not a new order
      quiet = true; ack(s.unit, ['retreat', 'back'].includes(o.type ?? o) ? 'back' : 'go', { x: s.x, y: s.y });
    }
  }
  function onEvents(events, view, camera) {
    if (camera) cam = camera; if (!view) return; const tick = view.tick ?? 0, id = view.mission?.id ?? null;
    if (tick < lastTick) { newMatch(); ended = false; if (mood.faction) want_ = 'match'; }
    if (id !== mission) { mission = id; ended = false; toneStep = -1; for (const n of id ? [openingOf(id), 'report'] : []) if (n) want('p/' + n, 1); if (cur && want_ === 'match' && id) open(id); }
    ensure();
    const there = (view.players || []).map(p => p.faction).join(); if (there !== foes) { foes = there; for (const f of new Set(there.split(','))) if (OWN[f]) load(effectsOf(f), 6); load(effectsOf('base'), 7); if (!id) { want('p/win', 42); want('p/lose', 43); want('p/report', 44); } } if (tick === lastTick) { update(); return; }
    const dt = Math.max(0, Math.min(40, tick - Math.max(0, lastTick))), cool = Math.exp(-dt / (TPS * 5)); lastTick = tick; mood.tick = tick; mood.heat *= cool; for (const f of mood.fronts) f.h *= cool; mood.fronts = mood.fronts.filter(f => f.h > 0.02); if (want_ === 'match' && !ended && cur) toneNow();
    if (G) for (let i = runs.length - 1; i >= 0; i--) { const r = runs[i]; if (tick < r.next) continue; if (tick >= r.end - 6) { runs.splice(i, 1); continue; } play('light.run', { gain: r.g, pan: 0 }); r.g *= 0.8; r.next += TPS; }
    const me = view.me?.id ?? 0, own = isMine(view, me), squad = e => (e.squad !== undefined ? view.squads?.find(q => q.id === e.squad) : undefined);
    const at = e => { if (e.x !== undefined) return { x: e.x, y: e.y }; const s = squad(e); return s ? { x: s.x, y: s.y } : {}; }, unitOf = e => (UNIT[e.unit] ? e.unit : squad(e)?.unit);
    const burn = (p, h) => { mood.heat += h; if (p.x === undefined) return; const f = mood.fronts.find(q => Math.hypot(q.x - p.x, q.y - p.y) < FRONT); if (f) { f.x += (p.x - f.x) * 0.05; f.y += (p.y - f.y) * 0.05; f.h = Math.min(1, f.h + h); } else if (mood.fronts.length < 6) mood.fronts.push({ x: p.x, y: p.y, h }); };
    const near = new Map(); // of many shots in one tick only the closest of each kind is played
    const offer = (name, p) => { const d = cam && p.x !== undefined ? Math.hypot(p.x - cam.x, p.y - cam.y) : 0, o = near.get(name); if (!o || d < o.d) near.set(name, { d, p }); };
    const gone = new Set((events || []).filter(e => e.type === 'squadLost').map(e => e.squad)), home = e => view.cores?.find(c => c.id === e.core)?.owner === me;
    const boom = (name, e, p, o = {}) => { const ok = play(name, { ...p, ...o }); if (ok && (o.own || (rule(name).boom ?? 0) > 7)) buzz(name); return ok; };
    for (const e of events || []) if (e.type === 'coreOut' && e.how === 'torn') fallen.add(e.owner);
    for (const e of events || []) {
      const who = e.owner ?? e.p ?? squad(e)?.owner, mine = who === me || (who === undefined && e.squad === undefined), p = at(e), my = { ...p, floor: 0.6 }, dim = { ...p, gain: 0.7 };
      if ((e.type === 'death' || e.type === 'squadLost') && fallen.has(who)) continue; // the ships of a home that tore go dark and drift; they do not burst
      switch (e.type) {
        case 'shot': { const u = unitOf(e); if (FACTION[u]) offer(`shot.${FACTION[u]}.${UNIT[u]}`, p); if (e.x1 !== undefined) offer(own.has(e.target) ? 'hull' : 'hit', { x: e.x1, y: e.y1 }); burn(p, 0.012); break; }
        case 'death': { burn(p, 0.06); if (gone.has(e.squad)) break; const n = HEAVY.has(e.unit) ? 'death.heavy' : 'death'; if (mine) boom(n, e, p, { floor: 0.7, own: true }); else offer(n, { ...p, theirs: true }); break; }
        case 'squadLost': { const big = HEAVY.has(e.unit); boom('squadLost', e, p, mine ? { floor: 0.85, own: true, rate: big ? 0.88 : 1 } : { theirs: true, rate: big ? 0.88 : 1 }); burn(p, 0.1); break; }
        case 'strike': offer('slow.act', { ...p, floor: 0.5 }); burn(p, 0.15); break;
        case 'launch': play('sling.release', mine ? my : dim); break;
        case 'land': { const k = e.together ?? 1, n = k > 2 ? 'sling.many' : k > 1 ? 'sling.two' : 'sling.land'; boom(n, e, p, { floor: k > 2 ? 0.8 : k > 1 ? 0.55 : 0.4 }); burn(p, 0.15); break; }
        case 'willStart': if (mine) play('slow.think', { ...p, floor: 0.75, rate: Math.max(0.7, Math.min(1.5, 45 / Math.max(20, (e.t1 ?? tick + 45) - (e.tick ?? tick)))) }); break; // the smaller the circle, the quicker the thought
        case 'willDone': play('slow.act', mine ? { ...p, floor: 0.75 } : dim); break;
        case 'linkWeak': if (mine) play('slow.weak', my); break;
        case 'cutOff': if (e.left) { if (mine) play('slow.weak', my); } else boom('slow.cut', e, p, mine ? { floor: 0.85, own: true } : { floor: 0.4, theirs: true }); break; // let go on purpose is not torn
        case 'tookBack': play('slow.back', mine ? my : dim); break;
        case 'winchStart': play('winch.start', mine ? my : { ...p, gain: 0.5 }); break;
        case 'flingStop': if (mine) play('winch.stop', my); break;
        case 'starFell': play('star.fell', { ...p, floor: 0.45 }); break;
        case 'starTorn': winds.delete(e.star); boom('star.torn', e, p, mine ? { floor: 0.9, own: true } : { floor: 0.65, theirs: true }); mood.heat = Math.max(mood.heat, 0.8); break;
        case 'stand': boom('core.stand', e, p, { floor: mine ? 0.95 : 0.75 }); mood.heat = 1; break;
        case 'winchStop': if (mine && e.why !== 'in' && e.why !== 'done') play('winch.stop', my); break;
        case 'starIn': play('star.in', mine ? my : { ...p, gain: 0.6 }); break;
        case 'flingStart': play('winch.start', { ...my, gain: mine ? 1 : 0.6, rate: 0.75 }); break;
        case 'starOut': winds.delete(e.star); if (e.torn) { boom('star.torn', e, p, mine ? { floor: 0.9, own: true } : { floor: 0.65, theirs: true }); break; } play(mine ? 'star.fling' : 'star.out', { ...p, floor: 0.7 }); break;
        case 'starHit': boom('star.hit', e, p, home(e) ? { floor: 0.8, own: true } : { floor: 0.4 }); burn(p, 0.2); break;
        case 'hookOn': if (home(e)) { play('hook.on', { ...p, floor: 0.9 }); mood.heat = Math.max(mood.heat, 0.65); } else play('hook.on', dim); break;
        case 'hookOff': play('hook.off', { ...p, floor: 0.5 }); break;
        case 'gripLow': if (mine) { play('grip.low', { ...p, floor: 0.95 }); buzz('grip.low'); mood.heat = 1; } else play('grip.low', { ...p, floor: 0.4, theirs: true }); break;
        case 'coreOut': if (e.how === 'torn') { if (G) hold(); if (boom('tide.torn', e, p, { floor: mine ? 1 : 0.85, own: mine })) for (const side of [-0.7, 0.7]) play('tide.run', { pan: side, gain: mine ? 1 : 0.8 }); mood.heat = Math.min(mood.heat, 0.2); break; } /* half a second of nothing, it parts, and two streams run out to both sides */ boom('core.out', e, p, { floor: mine ? 1 : 0.9 }); mood.heat = 1; break;
        case 'tide': play('tide.start', { ...p, floor: 0.9 }); break;
        case 'starWind': winds.set(e.star, { owner: who, t0: tick, next: tick, len: Math.max(20, Math.min(200, e.bound - e.tick || 100)), o: mine ? { ...my, gain: 1 } : { ...p, gain: 0.6 } }); break;
        case 'starBound': winds.delete(e.star); play('tide.bound', mine ? my : { ...p, gain: 0.6 }); break;
        case 'leaveStart': play('leave.start', mine ? {} : { gain: 0.6 }); break;
        case 'lampOn': play('lamp.on', { ...p, floor: 0.6 }); break;
        case 'lampOff': play('lamp.off', { ...p, floor: 0.4 }); break;
        case 'screen': play('screen', mine ? my : dim); break;
        case 'trained': { const u = unitOf(e); if (u && mine) { play('trained', { ...my, gain: 0.7 }); ack(u, 'here', p); } break; }
        case 'orderSent': if (mine) { play('light.sent', { gain: 0.9 }); if (e.eta > 30 && runs.length < 3) runs.push({ next: tick + TPS, end: tick + e.eta, g: 0.7 }); } break;
        case 'orderHere': if (mine) play('light.here', { ...p, floor: 0.6 }); break; // the squad's own answer comes with it
        case 'standing': if (mine) play('standing', { ...p, floor: 0.8 }); break;
        case 'seen': if (!mine) play('seen', { ...p, floor: 0.5 }); break;
        case 'flagMoving': if (mine) play('flag.lift'); break;
        case 'flagSet': if (mine && tick > 40) play('flag.set'); break;
        case 'flagLost': if (mine && !fallen.has(me)) { play('flag.lost'); muffle(650, 6, 0.8); } break;
        case 'goalDone': play('goal'); break;
        case 'missionEvent': if (PIECES[e.key]) api.cue(e.key); else if (e.who && e.who !== 'you') play('radio'); break; // a key goes down
        case 'rejected': if (e.p === undefined || e.p === me) play('ui.deny', { gain: 0.8 }); break;
        case 'gameOver': { if (ended) break; const w = e.winner ?? view.result?.winner, team = view.players?.[me]?.team; if (['noRecord', 'draw'].includes(e.reason ?? view.result?.reason) && !(e.reason === 'draw' && e.tipper === me)) scene(mission === 'm9' ? 'outside' : 'noRecord'); else scene(w === me || (team !== undefined && w === team && view.result?.winnerIsTeam) ? 'win' : 'lose'); break; }
      }
    }
    mood.heat = Math.min(1, mood.heat); // a long fight must not take a long time to be over
    for (const [name, o] of near) play(name, o.p);
    ratchet(tick); strain(view, me, dt);
    answers(view, me);
    update();
  }
  const api = {
    unlock() {
      if (dead) return; try { if (!boot()) return; } catch (e) { console.warn('[so] audio off', e); dead = true; return; }
      if (!opts.context && ctx.state !== 'running') ctx.resume?.().catch(() => {});
      if (suspended) api.resume(); prepareEffects();
      if (want_ === 'title') want('m/title/piece', 0.5); want(TONE, 2);
      if (!timer && !opts.context) timer = setInterval(update, 200);
      if (!cur && !pieces.size) { if (mood.faction && want_ === 'match') startSet(mood.faction); else if (want_ === 'title') { startSet('title'); } }
    },
    prepare, prepareEffects, scene, onEvents, update,
    report, letter, outside,
    cue(name) {
      if (!G) return false; if (name === 'report') { report(); return true; } if (name === 'dark') { scene('silence'); return true; }
      if (PIECES[name]) { hush(PIECES[name].beats * 60 / PIECES[name].bpm); if (name === 'lamp') { stopPieces(1.5); toneTo({ step: 0, level: -4, tau: 0.1, at: now() + 4 }); } later(name); return true; } return VARIANTS[name] ? play(name) : false;
    },
    ui(name) { press(name); }, ack,
    play,
    setMood({ intensity, faction, slow: sl, fronts } = {}) {
      if (intensity !== undefined) mood.given = Math.max(0, Math.min(1, intensity)); if (fronts !== undefined) mood.told = fronts;
      if (sl !== undefined && !!sl !== slow) { slow = !!sl; if (G) { glide(G.lp.frequency, slow ? 1100 : 9500, now(), slow ? 0.08 : 0.2); } }
      if (faction && faction !== mood.faction) mood.faction = faction;
      const set = faction; if (faction && want_ !== 'match' && (!ended || !lastTick || !cur)) { want_ = 'match'; startBy = G ? now() + 0.4 : 0; if (!G) prepare(faction); } else if (set && !ended && G && now() > startBy) ensure();
      update();
    },
    setHaptics(on) { shake = !!on; if (!on) try { globalThis.navigator?.vibrate?.(0); } catch (e) { /* not allowed */ } },
    setVolume({ music: m, sfx: s } = {}) { if (m !== undefined) vol.music = m; if (s !== undefined) vol.sfx = s; if (G) { glide(G.music.gain, vol.music ** 2, now(), 0.03); glide(G.sfx.gain, vol.sfx ** 2, now(), 0.03); } },
    suspend() { // the music goes at once, the button that did it may finish; a hidden page is cut off
      suspended = true; if (!ctx || opts.context) return; clearTimeout(sleep); const off = () => { sleep = 0; if (suspended && !dead) ctx.suspend?.().catch(() => {}); };
      if (!G || ctx.state !== 'running' || globalThis.document?.hidden) return off(); glide(G.hold.gain, 0, now(), 0.03); sleep = setTimeout(off, 450);
    },
    resume() { suspended = false; clearTimeout(sleep); sleep = 0; if (G) glide(G.hold.gain, 1, now(), 0.03); if (ctx && G && !opts.context) ctx.resume?.().catch(() => {}); },
    dispose() { dead = true; clearInterval(timer); clearTimeout(sleep); for (const w of crew) w.port.terminate(); if (ctx && !opts.context) ctx.close?.(); bank.clear(); },
    get ready() { return { bank: bank.size, waiting: queue.length + pending.size, set: cur?.set, state: mood.state, voices: voices.length, cpu: Math.round(stats.ms), worst: stats.worst, workers: crew.length, mission, tone: toneWant && { ...toneWant }, fronts: mood.fronts.length, pieces: [...pieces].map(p => p.n), hushed: hushed > (ctx ? ctx.currentTime : 0), stems: cur ? Object.fromEntries(Object.entries(cur.stems).map(([k, v]) => [k, v.level])) : {} }; },
    bank,
  };
  return api;
}
