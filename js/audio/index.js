// Standing Orders audio. A Worker synthesises everything into buffers (kit.js, score.js, effects.js); here they are only played.
//
//   const audio = createAudio();            // starts nothing; safe before a user gesture
//   audio.unlock();                         // call inside the first tap; plays the title piece unless a match is on
//   audio.prepare('ebb');                   // optional: render a faction's sounds early (setup screen, loading screen)
//   audio.onEvents(events, view, camera);   // once per sim tick, also when events is empty: it drives the strike count and the match
//                                           // clock, and it finds the campaign's moments by itself from view.mission.id and the radio lines
//   audio.setMood({intensity, tide, faction, slow, last}); // intensity 0..1; tide 'flood'|'ebb'; the last two are optional
//   audio.scene('title'|'match'|'win'|'lose'|'silence');   // optional: setMood starts a match and gameOver ends it by themselves
//   audio.cue(key);                         // the UI calls it with a story card's text key when the card appears ('story.m9.close5')
//   audio.ui('tap'|'select'|'order'|'retreat'|'cast'|'strike'|'tide'|'cancel'|'confirm'|'buy'|'deny'|'open'|'close'|'focusOn'|'focusOff');
//                                           // an unknown name sounds as 'tap'; call it before suspend(), which lets a button ring out
//   audio.ack(unit, 'go'|'back'|'here');    // optional: a squad's wordless answer; onEvents gives it when an order has really arrived
//   audio.setVolume({music, sfx}); audio.suspend(); audio.resume();
//
// camera needs {x, y, zoom} in world units; camera.halfW (world units) is used when given.
import { SETS, PIECES } from './score.js';
import { EFFECTS, VARIANTS } from './effects.js';
import { renderPiece, renderEffect } from './kit.js';
import { recipe } from './recipes.js';
import { TRIM } from './levels.js';

const C = 256, TPS = 20, db = x => 10 ** (x / 20);
const UNIT = { warden: 'heavy', slinger: 'ranged', ferry: 'fast', caller: 'caster', leviathan: 'siege', hulk: 'heavy', thrower: 'ranged', tinder: 'fast', stripper: 'caster', furnace: 'siege', piler: 'heavy', arbalest: 'ranged', glider: 'fast', mender: 'caster', bell: 'siege' };
const FACTION = { warden: 'ebb', slinger: 'ebb', ferry: 'ebb', caller: 'ebb', leviathan: 'ebb', hulk: 'wane', thrower: 'wane', tinder: 'wane', stripper: 'wane', furnace: 'wane', piler: 'chord', arbalest: 'chord', glider: 'chord', mender: 'chord', bell: 'chord' };
const LAST_AT = 420 * TPS, STRIKE_TICKS = 400, LOSS_AT = [150, 285, 420].map(s => s * TPS);

// Per effect: priority (higher steals voices), least gap in seconds, most at once, music dip in dB.
const RULE = {
  shot: { pr: 1, gap: 0.075, max: 4 }, hit: { pr: 1, gap: 0.09, max: 2 }, death: { pr: 2, gap: 0.12, max: 3 }, ui: { pr: 5, gap: 0.03, max: 3 }, ack: { pr: 5, gap: 0.3, max: 2 }, 'ack.ebb.here': { pr: 4, gap: 2.5, max: 2 }, 'ack.wane.here': { pr: 4, gap: 2.5, max: 2 }, 'ack.chord.here': { pr: 4, gap: 2.5, max: 2 }, endgame: { pr: 9, gap: 5, dip: -5, hold: 3 }, cast: { pr: 4, gap: 0.1, max: 3 },
  linkLost: { pr: 7, gap: 0.7, dip: -5, hold: 0.9 }, linkBack: { pr: 6, gap: 0.7, dip: -2, hold: 0.5 }, shaken: { pr: 5, gap: 1.2 }, rout: { pr: 7, gap: 1, dip: -3, hold: 0.8 },
  minersAttacked: { pr: 8, gap: 1.5, dip: -4, hold: 0.8 }, minersKilled: { pr: 7, gap: 0.8, dip: -3, hold: 0.8 }, squadLost: { pr: 7, gap: 0.6, dip: -4, hold: 1.2 }, coreHit: { pr: 8, gap: 1.5, dip: -4, hold: 0.8 },
  vortexOmen: { pr: 7, gap: 0.2, max: 2, dip: -3, hold: 1.4 }, vortex: { pr: 8, gap: 0.2, max: 2, dip: -5, hold: 1 }, tideWarning: { pr: 7, gap: 3, dip: -5, hold: 2.4 }, tideFlood: { pr: 5, gap: 3, dip: -3, hold: 2 }, tideEbb: { pr: 5, gap: 3, dip: -3, hold: 2 },
  light: { pr: 3, gap: 0.14, max: 3 }, flag: { pr: 6, gap: 0.3, dip: -2, hold: 0.5 }, 'flag.lost': { pr: 9, gap: 1, dip: -9, hold: 2.4, rel: 1.5 }, firewave: { pr: 7, gap: 1, dip: -4, hold: 1.5 }, starflash: { pr: 9, gap: 1, dip: -12, hold: 2.5, rel: 1.5 },
  strikeCalled: { pr: 8, gap: 1, dip: -4, hold: 1 }, strikeWarning: { pr: 10, gap: 1, dip: -8, hold: 2.8 }, strikeLand: { pr: 11, gap: 0.3, dip: -16, hold: 1.6, rel: 1.4 }, pulse: { pr: 6, gap: 0.2 }, mission: { pr: 5, gap: 0.5 },
};
// Heavy bodies answer lower, light ones higher; the ratios keep every answer on D E G A.
const SIZE = { siege: 2 / 3, heavy: 3 / 4, ranged: 1, caster: 1, fast: 4 / 3 };
const UI = { retreat: 'back', cancel: 'close', cast: 'tap', strike: 'tap', tide: 'confirm', buy: 'confirm' };
/** the effect behind a name the interface uses; null if there is none */
export const uiEffect = name => { const n = 'ui.' + (UI[name] ?? name); return VARIANTS[n] ? n : null; };
const rule = n => RULE[n] || RULE[n.split('.')[0]] || { pr: 5, gap: 0.25 };
const MAX_VOICES = 18;
// What a scene needs. Interface first; a faction's own sounds only when that faction is on the field; story sounds only in their mission.
const OWN = { ebb: ['shot.ebb', 'ack.ebb', 'cast.ebb', 'vortex', 'retreat'], wane: ['shot.wane', 'ack.wane', 'cast.wane', 'burned', 'sacrifice'], chord: ['shot.chord', 'ack.chord', 'cast.chord', 'sling', 'overload', 'lineCut'] };
const LATE = ['strike', 'pulse', 'endgame', 'seenTech', 'techDone', 'gate', 'squadLost', 'coreHit', 'flag.lost', 'tide'], STORY_FX = ['firewave', 'starflash'], owned = Object.values(OWN).flat();
const starts = (n, list) => list.some(p => n.startsWith(p));
const effectsOf = f => Object.keys(EFFECTS).filter(n => (f === 'ui' ? n.startsWith('ui.') : f === 'base' ? !n.startsWith('ui.') && !starts(n, owned) && !starts(n, STORY_FX) : starts(n, OWN[f] || [])));

// The campaign's moments, by radio line. piece: played once. hush: the match music leaves (seconds, or true = until a line with wake). join: a layer enters.
const LINES = {
  'story.m1.open': { piece: 'dawn', hush: 14, tau: 0.7 }, 'story.m1.until': { piece: 'until', hush: true, tau: 0.12 },
  'story.m3.asleep1': { piece: 'asleep' }, 'story.m3.asleep2': { piece: 'asleep' }, 'story.m3.asleep3': { piece: 'asleep' }, 'story.m3.last': { piece: 'asleep' }, 'story.m3.allDown': { piece: 'asleep' },
  'story.m5.old': { piece: 'threat' }, 'story.m5.old2': { piece: 'threat' }, 'story.m5.old3': { piece: 'threat', hush: true, tau: 0.8 }, 'story.m5.please': { piece: 'please', hush: true, tau: 0.3 }, 'story.m5.please2': { piece: 'please', gain: 0.5 },
  'story.m5.flash': { fx: 'starflash', hush: true }, 'story.m5.quiet': { wake: 3 }, 'story.m5.burst': { fx: 'starflash', hush: true, tau: 0.5 },
  'story.m6.line2': { hush: true, tau: 1.2 },
  'story.m8.shut': { piece: 'refused', hush: true, tau: 0.6 }, 'story.m8.when2': { piece: 'question', hush: true }, 'story.m8.tCarry': { wake: 2 },
  'story.m9.part': { join: 'reef' }, 'story.m9.sails': { join: 'swell' }, 'story.m9.way': { join: 'all' }, 'story.m9.stop': { hush: true, tau: 0.9 }, 'story.m9.until': { hush: true, tau: 0.1, still: true }, 'story.m9.today': { piece: 'today', hush: true },
};
const MISSION = { m1: ['dawn', 'until'], m3: ['asleep'], m5: ['threat', 'please'], m8: ['refused', 'question'], m9: ['today', 'homeA', 'homeB'] }, MISSION_SET = { m6: 'city', m9: 'approach' };
const LONE = { title: 1, city: 1 }; // sets that are one piece going round

/** Layer levels in dB (null = silent) for one moment of a match. Exported for the test tool. */
export function mix({ faction, state, tide, last, lost = 0, themeOn = true, joined = null }) {
  const S = { calm: 0, tension: 1, battle: 2 }[state], pick = (...a) => a[S], m = {};
  if (faction === 'approach') { m.march = pick(0, 0, -1); m.reef = joined?.has('reef') || joined?.has('all') ? 0 : null; m.swell = joined?.has('swell') || joined?.has('all') ? 0 : null; m.drive = pick(null, -3, 0); return m; }
  if (faction === 'ebb' && tide === 'ebb') return { bed: null, theme: null, flood: null, held: pick(0, 0, 0), tension: null, battle: pick(null, null, -6), last: last ? pick(-4, -4, -4) : null }; // asleep
  m.bed = pick(0, -1, -4);
  m.theme = themeOn && !(state === 'battle' && !last) ? pick(0, faction === 'ebb' ? 0 : 1.5, -4) : null;
  m.tension = pick(null, 0, -3);
  m.battle = pick(null, null, 0);
  m.last = last ? pick(0, 0, -3) : null; // in a fight the horns have the tune
  if (faction === 'ebb') { m.flood = pick(0, 0, -3); m.held = null; }
  if (faction === 'wane') SETS.wane.losses.forEach((n, i) => { m[n] = i < lost ? null : pick(0, -1, -4); });
  if (faction === 'chord') m.hands = pick(-1.5, -1.5, -5);
  return m;
}

export function createAudio(opts = {}) {
  let ctx = opts.context || null, G = null, dead = false, suspended = false;
  const bank = new Map(), pending = new Map(), queue = []; let working = false;
  const vol = { music: 0.75, sfx: 0.9 };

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
  async function make(key) { let r = null; if (!noWorker) try { r = await inWorker(key); } catch (e) { /* try here */ } return buffer(r || await here(key)); }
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
  const load = (names, pr) => Promise.all(names.map(n => want('s/' + n, pr + (starts(n, LATE) ? 8 : 0))));
  const drop = keep => { for (const k of bank.keys()) if (k[0] !== 's' && !keep(k)) bank.delete(k); for (let i = queue.length - 1; i >= 0; i--) { const q = queue[i]; if (q.key[0] !== 's' && !keep(q.key)) { queue.splice(i, 1); pending.delete(q.key); q.done(null); } } };
  const STEM_ORDER = ['piece', 'march', 'bed', 'theme', 'horns', 'hands', 'flood', 'held', 'drive', 'reef', 'swell', 'tension', 'battle', 'radio', 'strings', 'last'];
  /** a set of music, and for a faction its own sounds */
  function prepare(set) {
    if (!SETS[set]) return Promise.resolve();
    drop(k => k.startsWith(`m/${set}/`) || (cur && (k.startsWith(`m/${cur.set}/`) || k === 'p/' + cur.set)) || (k[0] === 'p' && ((home && k.startsWith('p/home')) || MISSION[mission]?.includes(k.slice(2)) || k === 'p/after' || k === 'p/win' || k === 'p/lose'))); // one set in memory; the player may have changed their mind on the setup screen
    const names = Object.keys(SETS[set].stems).sort((a, b) => STEM_ORDER.indexOf(a) - STEM_ORDER.indexOf(b)), fx = OWN[set] ? [load(effectsOf(set), 6), load(effectsOf('base'), 7)] : [];
    return Promise.all([...names.map((n, i) => want(`m/${set}/${n}`, i < 2 ? 3 + i : 10 + i)), ...fx]);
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
    G = { music: g(vol.music ** 2), dip: g(1), set: g(1), piece: g(1), lp, sfx: g(vol.sfx ** 2), master: g(db(6)), hold: g(1) };
    // the browser's compressor adds make-up gain of its own; take it back out
    const full = -4 + 4 / 12, makeup = g(db(full * 0.6));
    G.set.connect(G.lp); G.piece.connect(G.music); // pieces are never dipped or muffled
    G.lp.connect(G.dip).connect(G.music).connect(G.hold).connect(G.master); G.sfx.connect(G.master);
    G.master.connect(hp).connect(comp).connect(makeup).connect(clip).connect(ctx.destination);
    return true;
  }
  const now = () => ctx.currentTime;
  function glide(p, v, t, tau) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); }
  let dipUntil = 0, dipDepth = 0;
  function dip(d, hold, rel = 0.45, attack = 0.02) {
    const t = now(); if (t < dipUntil && d > dipDepth) return;
    dipDepth = d; dipUntil = t + hold; glide(G.dip.gain, db(d), t, attack); G.dip.gain.setTargetAtTime(1, t + hold, rel);
  }
  function muffle(f, hold, rel) { const t = now(), p = G.lp.frequency; p.cancelScheduledValues(t); p.setTargetAtTime(f, t, 0.03); p.setTargetAtTime(slow ? 1100 : 9500, t + hold, rel); }

  // ------------------------------------------------------------ effects
  const voices = [], lastAt = new Map(), heat = new Map(); let turn = 0;
  function stopVoice(v) { const t = now(); v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.008); try { v.s.stop(t + 0.05); } catch (e) { /* ended */ } v.end = 0; }
  function play(name, { x, y, gain = 1, rate = 1, floor = 0, pan = 0 } = {}) {
    if (!G || suspended || (!opts.context && ctx.state !== 'running')) return false;
    const list = VARIANTS[name]; if (!list) return false;
    const t = now(), r = rule(name), fam = name.split('.')[0];
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= t) voices.splice(i, 1);
    if (t - (lastAt.get(name) ?? -9) < r.gap) return false;
    let g = gain, cut = 0;
    if (x !== undefined && cam) {
      const w = cam.halfW || 20 * C / (cam.zoom || 1), dx = (x - cam.x) / w, dy = (y - cam.y) / w, d = Math.hypot(dx, dy), over = Math.max(0, d - 0.75);
      pan = Math.max(-0.85, Math.min(0.85, dx * 0.7)); // never fully one-sided: phones are often held with a thumb over one speaker
      const far = 1 / (1 + (over * 2.2) ** 2); g *= Math.max(floor, far * (1 - 0.25 * Math.min(1, d)));
      if (g < 0.05) return false;
      if (over > 0.05 && !floor) cut = 7000 / (1 + over * 6);
    }
    if (r.max && r.pr < 4) { const h = heat.get(fam) || { t, n: 0 }; h.n = h.n * Math.exp(-(t - h.t) / 0.6) + 1; h.t = t; heat.set(fam, h); g *= 1 / (1 + 0.09 * h.n); } // a big fight gets denser, not louder
    const same = voices.filter(v => v.fam === fam); if (r.max && same.length >= r.max) { if (r.pr < 4 && same[0].gain > g * 1.6) return false; stopVoice(same[0]); }
    const live = voices.filter(v => v.end > t);
    if (live.length >= MAX_VOICES) { const v = live.reduce((a, b) => b.pr < a.pr || (b.pr === a.pr && b.end < a.end) ? b : a); if (v.pr > r.pr) return false; stopVoice(v); }
    const id = list[turn++ % list.length], b = bank.get('s/' + id);
    if (!b) { want('s/' + id, 1); return false; }
    const s = ctx.createBufferSource(), gn = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; gn.gain.value = g * db(TRIM['s/' + id] ?? 0);
    let n = s; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n = n.connect(f); }
    n = n.connect(gn); if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); }
    n.connect(G.sfx); s.onended = () => { n.disconnect(); }; s.start(t);
    lastAt.set(name, t); voices.push({ s, g: gn, fam, pr: r.pr, gain: g, end: t + b.duration / rate });
    if (r.dip) dip(r.dip * Math.min(1, g + 0.2), r.hold, r.rel);
    log?.push([+t.toFixed(3), name, +g.toFixed(3), +pan.toFixed(2)]);
    return true;
  }
  const log = opts.log || null;
  /** A button. No two presses are quite alike: 1.5 % in pitch, 1 dB in level. */
  const press = name => play(uiEffect(name) ?? 'ui.tap', { rate: 1 + (Math.random() - 0.5) * 0.03, gain: db(Math.random() * 2 - 1) });
  let sleep = 0;

  // ------------------------------------------------------------ music transport
  let cur = null, timer = 0, slow = false, want_ = 'title', ended = false, mission = null, home = null, hushed = 0, titleLater = false; const joined = new Set(), pieces = new Set();
  const mood = { given: 0, heat: 0, tide: 'flood', faction: null, last: false, state: 'calm', since: -99, tick: 0, burns: 0 };
  /** the match music goes away and leaves the room to the scene */
  function hush(secs, tau = 0.6) { if (!G) return; const t = now(); hushed = secs === true ? Infinity : t + secs; glide(G.set.gain, 0, t, tau); if (secs !== true) G.set.gain.setTargetAtTime(1, t + secs, 1.2); }
  function wake(tau = 1.5) { if (!G) return; hushed = 0; glide(G.set.gain, 1, now(), tau); }
  function stopPieces(tau = 0.05) { const t = now(); for (const p of pieces) { glide(p.g.gain, 0, t, tau); try { p.s.stop(t + tau * 7); } catch (e) { /* ended */ } } pieces.clear(); }
  function playOnce(n, { gain = 1, at = 0, loop = false } = {}) {
    if (!PIECES[n] || !G) return null; const b = bank.get('p/' + n), asked = now(); if (!b) { want('p/' + n, 1).then(q => { if (q && !dead && now() - asked < 1.2) playOnce(n, { gain, loop }); }); return null; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = { s, g, n }; s.buffer = b; s.loop = loop; g.gain.value = db(TRIM['p/' + n] ?? 0) * gain; s.connect(g).connect(G.piece); s.start(Math.max(now(), at)); s.onended = () => { pieces.delete(p); g.disconnect(); }; pieces.add(p); log?.push([+now().toFixed(3), 'piece:' + n, gain, 0]); return p;
  }
  /** A radio line or a card has appeared. */
  function line(key) {
    const L = LINES[key]; if (home && key.startsWith('story.m9.close')) { home.told = true; if (key === 'story.m9.close5') land(); return true; }
    if (!L) return false;
    if (L.join) { joined.add(L.join); update(); } if (L.still && G) { stopPieces(0.08); for (const v of [...voices]) stopVoice(v); }
    if (L.hush) hush(L.hush, L.tau); if (L.wake) wake(L.wake); if (L.fx) play(L.fx); if (L.piece) playOnce(L.piece, { gain: L.gain }); return !L.join;
  }
  /** The way home. It goes round until the last card; then, at the next even beat, the tune is finished. */
  function goHome() { stopMusic(1); stopPieces(1); wake(0.05); home = { t0: 0, told: false, landed: 0 }; want('p/homeB', 1); want('p/homeA', 0).then(() => { if (home && G && !home.landed) { home.t0 = now() + 0.6; home.a = playOnce('homeA', { at: home.t0, loop: true }); } }); }
  function land() {
    if (!home || home.landed || !G) return; const b = bank.get('p/homeB'); if (!b) { want('p/homeB', 0).then(q => { if (q) land(); }); return; }
    const t = now(), at = home.t0 ? home.t0 + Math.ceil((t + 0.3 - home.t0) / 2) * 2 : t + 0.3; home.landed = at; if (home.a) { home.a.g.gain.setTargetAtTime(0, at - 0.2, 0.5); home.a.s.stop(at + 5); } playOnce('homeB', { at });
  }
  let startBy = 0;
  /** the first tick tells which mission this is, so the music waits for it (or 0.4 s) */
  function ensure() { const set = MISSION_SET[mission] ?? mood.faction; if (want_ !== 'match' || !set || ended || !G || (cur && cur.set === set)) return; home = null; titleLater = false; startSet(set); }
  function startSet(set) {
    if (!G || (cur && cur.set === set)) return; stopMusic(1.2); if (!home) stopPieces(0.6); wake(0.05);
    const d = SETS[set]; cur = { set, d, bar: d.bar * 60 / d.bpm, t0: 0, stems: {} };
    prepare(set); update();
  }
  function stopMusic(tau) {
    if (!cur) return; const t = now();
    for (const s of Object.values(cur.stems)) { glide(s.g.gain, 0, t, tau / 3); try { s.src.stop(t + tau * 2); } catch (e) { /* ended */ } }
    cur = null;
  }
  function setStem(name, level, t, tau) {
    const st = cur.stems[name], key = `m/${cur.set}/${name}`;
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
    if (!G || suspended) return; const t = now(); if (home) { if (!home.landed && !home.told && home.t0 && t > home.t0 + 46) land(); if (home.landed && t > home.landed + 26) { home = null; if (titleLater) { titleLater = false; startSet('title'); } } }
    if (startBy && t > startBy) { startBy = 0; ensure(); }
    if (!cur || cur.piece) return;
    for (const [n, s] of Object.entries(cur.stems)) if (s.level === null && s.off && t > s.off) { s.src.stop(); s.g.disconnect(); delete cur.stems[n]; }
    if (LONE[cur.set]) { if (!cur.t0 && bank.has(`m/${cur.set}/piece`)) cur.t0 = t + 0.1; if (cur.t0) setStem('piece', 0, Math.max(t, cur.t0), 0.3); return; }
    const bed = bank.get(`m/${cur.set}/${cur.set === 'approach' ? 'march' : 'bed'}`); if (!bed) return; if (!cur.t0) { cur.t0 = t + 0.15; }
    const I = Math.max(mood.given, Math.min(1, mood.heat)), hold = t - mood.since;
    let s = mood.state;
    if (I > 0.58) s = 'battle'; else if (I > 0.22 && s === 'calm') s = 'tension';
    else if (hold > 12) { if (s === 'battle' && I < 0.42) s = I < 0.12 ? 'calm' : 'tension'; else if (s === 'tension' && I < 0.12) s = 'calm'; }
    const up = { calm: 0, tension: 1, battle: 2 }; const rising = up[s] > up[mood.state]; if (s !== mood.state) { mood.state = s; mood.since = t; cur.fast = rising; }
    const bar = cur.bar, next = k => cur.t0 + Math.max(0, Math.ceil((t + 0.05 - cur.t0) / (bar * k)) * bar * k);
    const themeLen = (cur.d.stems.theme?.beats ?? 32) * 60 / cur.d.bpm, pass = Math.floor((next(1) - cur.t0 + 0.6) / themeLen);
    const last = mood.last || mood.tick >= LAST_AT, lost = Math.min(3, Math.max(LOSS_AT.filter(x => mood.tick >= x).length, mood.burns));
    const m = mix({ faction: cur.set, state: mood.state, tide: mood.tide, last, lost, joined, themeOn: last || [1, 0, 1, 1, 0][pass % 5] === 1 }); // the theme rests, so it stays worth hearing
    for (const [n, lv] of Object.entries(m)) {
      const st = cur.stems[n], want = lv === null ? null : lv; if (st ? st.level === want : want === null) continue;
      const leaving = want === null, k = n === 'theme' ? 1 : leaving && !cur.fast ? 2 : 1;
      if (cur.due?.[n]?.lv === want) { if (t + 0.35 < cur.due[n].at) continue; } else { (cur.due ??= {})[n] = { lv: want, at: next(k) }; if (t + 0.35 < cur.due[n].at) continue; }
      setStem(n, want, Math.max(t, cur.due[n].at - (n === 'theme' && !leaving ? bar * 0.2 : 0.02)), leaving ? bar * (n === 'tension' || n === 'battle' ? 0.3 : 0.6) : n === 'battle' ? 0.03 : 0.12); delete cur.due[n];
    }
  }
  function playPiece(n) { stopMusic(0.8); stopPieces(0.5); wake(0.05); want_ = n; want('p/' + n, 0).then(b => { if (b && G && want_ === n) playOnce(n, { at: now() + (n === 'after' && mission === 'm1' ? 2.5 : 0.4), loop: PIECES[n].loop !== false }); }); }
  function scene(n, o = {}) {
    if (n === 'match') { newMatch(); if (o.faction) mood.faction = o.faction; home = null; titleLater = false; mission = o.mission ?? null; want_ = 'match'; ended = false; if (mood.faction) startSet(MISSION_SET[mission] ?? mood.faction); }
    else if (n === 'title') { want_ = 'title'; ended = false; mission = null; mood.faction = null; if (home) { titleLater = true; land(); } else startSet('title'); }
    else if (n === 'win' || n === 'lose') { if (ended && (want_ === n || want_ === 'after' || home)) return; ended = true; const m = mission; if (n === 'win' && m === 'm9') { want_ = 'home'; goHome(); } else playPiece(n === 'win' && m ? 'after' : n); }
    else { want_ = 'silence'; if (G) { stopMusic(1.5); stopPieces(0.8); } home = null; }
  }
  function newMatch() { Object.assign(mood, { given: 0, heat: 0, tick: 0, burns: 0, state: 'calm', since: -99, last: false }); lastTick = -1; strikes.length = 0; later.length = 0; orders.clear(); joined.clear(); foes = ''; }

  // ------------------------------------------------------------ game events
  let cam = null, lastTick = -1; const strikes = [], later = [], orders = new Map(); let foes = '';
  function ack(unit, kind = 'go', o = {}) { const f = FACTION[unit]; return f ? play(`ack.${f}.${kind}`, { floor: 0.7, ...o, rate: SIZE[UNIT[unit]] }) : false; }
  /** A squad answers when its order is new in the view: that is the moment it was really heard. */
  function answers(view, me) {
    let quiet = !!ctx && now() - (lastAt.get('linkLost') ?? -9) < 1.1; // nobody talks over a lost link; and one voice answers for a group
    for (const s of view.squads || []) {
      if (s.owner !== me) continue; const o = s.order, end = o && (o.path?.[o.path.length - 1] ?? o), sig = !o ? '' : typeof o === 'string' ? o : `${o.type}|${o.mode ?? ''}|${end.x ?? ''},${end.y ?? ''}`, was = orders.get(s.id);
      orders.set(s.id, sig); if (was === undefined || !sig || sig === was || s.linked === false || o.auto || quiet) continue;
      quiet = true; ack(s.unit, (o.type ?? o) === 'retreat' ? 'back' : 'go', { x: s.x, y: s.y });
    }
  }
  function onEvents(events, view, camera) {
    if (camera) cam = camera; if (!view) return; const tick = view.tick ?? 0, id = view.mission?.id ?? null;
    if (tick < lastTick) { newMatch(); ended = false; if (mood.faction) want_ = 'match'; }
    if (id !== mission) { mission = id; ended = false; if (id) { for (const n of MISSION[id] || []) want('p/' + n, n.startsWith('home') ? 40 : 5); want('p/after', 41); if (id === 'm5') load(['starflash'], 5); if (id === 'm1' || id === 'm9') load(['firewave'], 5); } }
    ensure();
    const there = (view.players || []).map(p => p.faction).join(); if (there !== foes) { foes = there; for (const f of new Set(there.split(','))) if (OWN[f]) load(effectsOf(f), 6); load(effectsOf('base'), 7); if (!id) { want('p/win', 42); want('p/lose', 43); } } if (tick === lastTick) { update(); return; }
    const dt = Math.max(0, Math.min(40, tick - Math.max(0, lastTick))); lastTick = tick; mood.tick = tick;
    mood.heat *= Math.exp(-dt / (TPS * 5)); if (view.tide?.phase) mood.tide = view.tide.phase;
    if (G) { count(tick); for (let i = later.length - 1; i >= 0; i--) if (tick >= later[i].at) { const l = later.splice(i, 1)[0]; play(l.name, l.o); } }
    const story = !!mission, peace = mission === 'm6' || hushed > (G ? now() : 0); const me = view.me?.index ?? view.me?.id ?? view.me?.p ?? 0;
    const at = e => { if (e.x !== undefined) return { x: e.x, y: e.y }; const s = e.squad !== undefined && view.squads?.find(q => q.id === e.squad); return s ? { x: s.x, y: s.y } : {}; };
    const unitOf = e => UNIT[e.kind] ? e.kind : UNIT[e.unit] ? e.unit : (e.squad !== undefined ? view.squads?.find(q => q.id === e.squad)?.unit : undefined); // real shots carry the unit's number in 'unit' and its type in 'kind'
    const side = p => (p === me ? mood.faction : null) ?? view.players?.[p]?.faction ?? 'ebb';
    const near = new Map(); // of many shots in one tick only the closest of each kind is played
    const offer = (name, e) => { const p = at(e), d = cam && p.x !== undefined ? Math.hypot(p.x - cam.x, p.y - cam.y) : 0, o = near.get(name); if (!o || d < o.d) near.set(name, { d, p }); };
    for (const e of events || []) {
      const who = e.owner ?? e.p, mine = who === undefined || who === me, p = at(e), my = { ...p, floor: 0.6 };
      switch (e.type) {
        case 'shot': { const u = unitOf(e), f = FACTION[u] ?? side(who); offer(`shot.${f}.${UNIT[u] ?? (e.kind === 'core' ? 'heavy' : 'ranged')}`, e); mood.heat += 0.012; break; }
        case 'hit': offer('hit', e); break;
        case 'death': offer('death', e); mood.heat += 0.06; break;
        case 'squadLost': play('squadLost', mine ? my : { ...p, gain: 0.7 }); mood.heat += 0.1; break;
        case 'linkLost': if (mine && play('linkLost', { ...p, floor: 0.95 })) muffle(700, 0.55, 0.35); break; // the room closes for a moment
        case 'linkBack': if (mine) play('linkBack', my); break;
        case 'shaken': case 'wavering': if (mine) play('shaken', my); break;
        case 'rout': play('rout', mine ? { ...p, floor: 0.8 } : { ...p, gain: 0.6 }); break;
        case 'minersAttacked': if (mine) { play('minersAttacked', { ...p, floor: 0.9 }); mood.heat = Math.max(mood.heat, 0.35); } break;
        case 'minersKilled': play('minersKilled', { ...p, floor: mine ? 0.9 : 0.6 }); break;
        case 'rallied': case 'trained': case 'upgraded': case 'courierHere': { const s = view.squads?.find(q => q.id === e.squad), u = unitOf(e); if (u && (s ? s.owner === me : mine && e.type !== 'rallied')) ack(u, 'here', p); break; }
        case 'wellLost': case 'relayLost': case 'structLost': if (/burn|cut|sold/.test(e.how ?? '')) break; if (mine) play('minersKilled', my); else offer('death', e); break;
        case 'relayDone': case 'minersSafe': if (mine) play('claimed', { ...my, gain: 0.6 }); break;
        case 'dropped': offer(`shot.${side(who)}.heavy`, e); break;
        case 'sling': case 'overload': case 'sacrifice': play(e.type, mine ? my : { ...p, floor: 0.3 }); break;
        case 'slingLand': play('slingLand', mine ? my : p); break;
        case 'slingCut': play('lineCut', mine ? my : p); break;
        case 'fallBack': if (mine) play('retreat'); break;
        case 'endgameSoon': case 'endgame': play('endgame'); break;
        case 'zoneLand': { const o = { ...p, floor: 0.6 }; if (e.kind === 'vortex') { const i = later.findIndex(l => l.name === 'vortex'); if (i >= 0) later.splice(i, 1); play('vortex', o); } else if (e.kind === 'volley') play('shot.ebb.siege', o); else if (e.kind === 'scorch') play('shot.wane.siege', o); else if (e.kind === 'pin') play('shot.chord.siege', o); break; }
        case 'claimed': play('claimed', mine ? my : { ...p, gain: 0.5 }); break;
        case 'techDone': if (mine) play('techDone', my); break;
        case 'seenTech': play('seenTech', p); break;
        case 'gate': play('gate', { ...p, floor: 0.7 }); break;
        case 'burned': play('burned', mine ? my : p); if (mine) mood.burns++; break;
        case 'lineCut': case 'cut': play('lineCut', mine ? my : p); break;
        case 'coreHit': play('coreHit', { ...p, floor: mine ? 0.8 : 0.4 }); mood.heat = Math.max(mood.heat, 0.7); break;
        case 'abilityCast': cast(e, p, mine, tick, unitOf(e)); break;
        case 'orderSent': if (mine) play('light.sent', { gain: 0.9 }); break;
        case 'orderHere': if (mine) play('light.here', { ...p, floor: 0.45 }); break; // the squad's own answer comes with it
        case 'flagMoving': if (mine) play('flag.lift'); break;
        case 'flagSet': if (mine && tick > 40) play('flag.set'); break;
        case 'flagLost': if (mine) { play('flag.lost'); muffle(650, 7.4, 0.5); } break; // until orders can go out again
        case 'wave': play('firewave', { gain: 0.8 }); break;
        case 'terrain': if (tick > 40) play('gate', { gain: 0.9 }); break;
        case 'tideWarning': if (!(mission === 'm3' && mood.tide === 'ebb')) play('tideWarning'); break; // nobody is awake to hear it
        case 'tideTurn': { const ph = e.phase ?? view.tide?.phase; if (ph) mood.tide = ph; if (!(mission === 'm3' && ph === 'ebb')) play(ph === 'ebb' ? 'tideEbb' : 'tideFlood'); break; } // m3 has its own breath out
        case 'strikeCalled': if (mine) { play('strikeCalled'); strikes.push({ t0: e.tick ?? tick, end: e.at ?? (e.tick ?? tick) + STRIKE_TICKS, n: 0 }); } break;
        case 'strikeWarning': if (who === undefined || !mine) { play('strikeWarning', { ...p, floor: 0.85 }); strikes.push({ t0: tick, end: e.at ?? tick + 60, n: 0, foe: true }); } break;
        case 'strikeLand': play('strikeLand', { ...p, floor: 0.75 }); mood.heat = Math.max(mood.heat, 0.8); break;
        case 'missionEvent': if (!line(String(e.key ?? '')) && e.who && e.who !== 'you' && !peace) play('mission'); break; // a set opens
        case 'rejected': if (e.p === undefined || e.p === me) play('ui.deny', { gain: 0.8 }); break;
        case 'gameOver': { const w = e.winner ?? view.result?.winner, team = view.players?.[me]?.team; if (!ended) scene(w === me || (team !== undefined && w === team && view.result?.winnerIsTeam) ? 'win' : 'lose'); break; }
      }
    }
    mood.heat = Math.min(1, mood.heat); // a long fight must not take a long time to be over
    for (const [name, o] of near) play(name, o.p);
    answers(view, me);
    update();
  }
  function cast(e, p, mine, tick, unit) {
    const id = e.ability ?? e.kind ?? e.id ?? '', o = { ...p, floor: mine ? 0.5 : 0.3 }, f = FACTION[unit] ?? e.faction ?? (mine ? mood.faction : null) ?? 'ebb';
    if (id === 'vortex' || id === '') { play('vortexOmen', { ...o, floor: 0.6 }); later.push({ at: tick + 34, /* zoneLand at +30 normally comes first */ name: 'vortex', o: { ...o, floor: 0.6 } }); }
    else if (id === 'sling' || id === 'overload' || id === 'sacrifice') play(id, o);
    else if (id === 'burnDown' || id === 'kindle') { /* 'burned' follows */ }
    else if (id === 'fallBack') play('retreat', o);
    else if (id !== 'earlyTide') play('cast.' + f, o); // early tide speaks through the warning horn
  }
  /** The 20 s wait: one quiet beat a second. It falls away for 10 s, is heard, and comes back. The last second is held empty. */
  function count(tick) {
    for (let i = strikes.length - 1; i >= 0; i--) {
      const s = strikes[i], n = Math.floor((tick - s.t0) / TPS), left = s.end - tick, half = (s.end - s.t0) / TPS / 2;
      if (left <= 0 || tick < s.t0) { strikes.splice(i, 1); continue; }
      if (left <= 12 && !s.held) { s.held = true; dip(-14, 0.7, 0.4, 0.12); }
      if (s.foe) continue;
      if (n <= s.n) { if (left <= 60 && left > 12 && (tick - s.t0) % TPS === 10 && s.h !== tick) { s.h = tick; play('pulse.in', { gain: 0.8 }); } continue; }
      s.n = n; if (left <= 12) continue; const q = n / half;
      if (n === Math.round(half)) play('pulse.heard'); else if (q < 1) play('pulse.out', { gain: 1 - 0.4 * q, rate: 1 - 0.12 * q }); else play('pulse.in', { gain: 0.6 + 0.4 * (q - 1), rate: 0.9 + 0.1 * (q - 1) });
    }
  }

  const api = {
    unlock() {
      if (dead) return; try { if (!boot()) return; } catch (e) { console.warn('[so] audio off', e); dead = true; return; }
      if (!opts.context && ctx.state !== 'running') ctx.resume?.().catch(() => {});
      if (suspended) api.resume(); prepareEffects();
      if (want_ === 'title') want('m/title/piece', 0.5);
      if (!timer && !opts.context) timer = setInterval(update, 200);
      if (!cur && !pieces.size && !home) { if (mood.faction && want_ === 'match') startSet(MISSION_SET[mission] ?? mood.faction); else if (want_ === 'title') { startSet('title'); } }
    },
    prepare, prepareEffects, scene, onEvents, update,
    cue(name) { if (line(name)) return true; if (PIECES[name]) { hush(5); return !!playOnce(name); } return VARIANTS[name] ? play(name) : false; },
    ui(name) { press(name); }, ack,
    play,
    setMood({ intensity, tide, faction, slow: sl, last } = {}) {
      if (intensity !== undefined) mood.given = Math.max(0, Math.min(1, intensity)); if (tide) mood.tide = tide.phase ?? tide; if (last !== undefined) mood.last = !!last;
      if (sl !== undefined && !!sl !== slow) { slow = !!sl; if (G) { glide(G.lp.frequency, slow ? 1100 : 9500, now(), slow ? 0.08 : 0.2); } }
      if (faction && faction !== mood.faction) mood.faction = faction;
      const set = faction && (MISSION_SET[mission] ?? faction); if (faction && want_ !== 'match' && (!ended || !lastTick || !cur)) { want_ = 'match'; startBy = G ? now() + 0.4 : 0; if (!G) prepare(faction); } else if (set && !ended && G && now() > startBy) ensure();
      update();
    },
    setVolume({ music: m, sfx: s } = {}) { if (m !== undefined) vol.music = m; if (s !== undefined) vol.sfx = s; if (G) { glide(G.music.gain, vol.music ** 2, now(), 0.03); glide(G.sfx.gain, vol.sfx ** 2, now(), 0.03); } },
    suspend() { // the music goes at once, the button that did it may finish; a hidden page is cut off
      suspended = true; if (!ctx || opts.context) return; clearTimeout(sleep); const off = () => { sleep = 0; if (suspended && !dead) ctx.suspend?.().catch(() => {}); };
      if (!G || ctx.state !== 'running' || globalThis.document?.hidden) return off(); glide(G.hold.gain, 0, now(), 0.03); sleep = setTimeout(off, 450);
    },
    resume() { suspended = false; clearTimeout(sleep); sleep = 0; if (G) glide(G.hold.gain, 1, now(), 0.03); if (ctx && G && !opts.context) ctx.resume?.().catch(() => {}); },
    dispose() { dead = true; clearInterval(timer); clearTimeout(sleep); for (const w of crew) w.port.terminate(); if (ctx && !opts.context) ctx.close?.(); bank.clear(); },
    get ready() { return { bank: bank.size, waiting: queue.length + pending.size, set: cur?.set, state: mood.state, voices: voices.length, cpu: Math.round(stats.ms), worst: stats.worst, workers: crew.length, mission, home: home && { ...home, a: undefined }, pieces: [...pieces].map(p => p.n), hushed: hushed > (ctx ? ctx.currentTime : 0), stems: cur ? Object.fromEntries(Object.entries(cur.stems).map(([k, v]) => [k, v.level])) : {} }; },
    bank,
  };
  return api;
}
