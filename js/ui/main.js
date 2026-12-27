import { t, setLang, has } from './i18n.js';
import { settings, setSetting, progress, saveProgress } from './settings.js';
import { loadModules, makeRenderer, preloadRenderer, status } from './modules.js';
import { Session } from './session.js';
import { Overlay } from './overlay.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Screens } from './screens.js';
import { Teach, LESSONS } from './teach.js';
import { icon, h } from './dom.js';
import * as Camp from './campaign.js';
import { isEnding } from './ending.js';
import { FCOL } from './theme.js';
import { setupWorker } from './offline.js';
import { reliableTaps } from './taps.js';
import { Tips } from './tips.js';
import { Perf } from './perf.js';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), DAY = 0.03; // days per tick

export class App {
  constructor() {
    this.perf = new Perf(this); this.stage = $('stage'); this.session = null; this.input = null; this.r = null; this.rot = false; this.keyboard = matchMedia('(hover:hover)').matches; this.W = 1; this.H = 1; this.settings = settings;
    this.screens = new Screens(this, $('screen')); this.tips = new Tips(this); this.radioQ = [];
  }
  get lefty() { return settings.lefty; }
  size() { return { w: this.W, h: this.H }; }

  // ---------------------------------------------------------------- geometry: the stage turns itself when the phone is upright
  resize() {
    const vw = innerWidth, vh = innerHeight, touch = matchMedia('(pointer:coarse)').matches; this.rot = vh > vw * 1.05 && (touch || vw < 700); this.W = this.rot ? vh : vw; this.H = this.rot ? vw : vh; this.vw = vw;
    const s = this.stage.style; s.width = this.W + 'px'; s.height = this.H + 'px'; s.setProperty('--vh', this.H + 'px'); s.transform = this.rot ? `translateX(${vw}px) rotate(90deg)` : 'none'; const C = this.stage.classList; C.toggle('short', this.H < 385 || this.W < 800); C.toggle('lefty', settings.lefty); C.toggle('zh', settings.lang === 'zh');
    const rot = $('rot'); rot.hidden = !this.rot || this.rotSeen; if (!rot.hidden) { rot.replaceChildren(h('span', { text: t('app.rotate') }), h('button', { type: 'button', 'aria-label': t('hud.close'), on: { click: () => { this.rotSeen = true; rot.hidden = true; } } }, icon('closex', 18))); this.rotT ||= setTimeout(() => { this.rotSeen = true; rot.hidden = true; }, 9000); }
    if (this.r) this.r.resize(this.W, this.H); if (this.overlay) this.overlay.resize(); if (this.hud && this.session) this.hud.touch();
  }
  toStage(e) { return this.rot ? { x: e.clientY, y: this.vw - e.clientX } : { x: e.clientX, y: e.clientY }; }
  rectOf(el) { const r = el.getBoundingClientRect(); return this.rot ? { x: r.top, y: this.vw - r.right, w: r.height, h: r.width } : { x: r.left, y: r.top, w: r.width, h: r.height }; }

  // ---------------------------------------------------------------- camera
  camTo(p) { this.follow = null; this.r.camera.jumpTo(p.x, p.y, true); }
  jump(p) { const c = this.r.camera; this.follow = { x: p.x, y: p.y, fx: c.x, fy: c.y, t: performance.now() }; }
  moved() { this.follow = null; this.movedAt = performance.now(); }
  pan(dx, dy) { this.follow = null; this.r.camera.panBy(dx, dy); }
  zoomTo(z, at) { this.follow = null; const c = this.r.camera, a = this.r.screenToWorld(at.x, at.y); c.zoom = Math.max(c.minZoom ?? 0.4, Math.min(c.maxZoom ?? 2.2, z)); if (c.update) c.update(); const b = this.r.screenToWorld(at.x, at.y); c.jumpTo(c.x + a.x - b.x, c.y + a.y - b.y, true); }

  // ---------------------------------------------------------------- small services
  sound(n) { this.sndAt = performance.now(); try { this.audio && this.audio.ui(n); } catch (e) { console.warn('[so] audio', e); } }
  scene(n, o) { try { this.audio && this.audio.scene && this.audio.scene(n, o); } catch (e) { console.warn('[so] audio', e); } }
  toast(s) { if (this.hud) this.hud.toast(s); }
  /** A thing the hand has now done once. */
  know(k) { if (!progress.known[k]) { progress.known[k] = 1; saveProgress(); } if (this.teach) this.teach.know(k); }
  setLang(l) { setSetting('lang', l); setLang(l); document.title = t('app.name'); this.resize(); this.screens.redraw(); if (this.session && this.hud) this.hud.build(); }
  setOption(k, v) { setSetting(k, v); if (k === 'lefty') this.resize(); if (k === 'music' || k === 'sfx') this.audio && this.audio.setVolume({ music: settings.music, sfx: settings.sfx }); if (k === 'quality') this.perf.apply(); }
  unlock() { try { if (!this.audio && this.m && this.m.audio) { this.audio = this.m.audio.createAudio(); this.audio.setVolume({ music: settings.music, sfx: settings.sfx }); } this.audio && this.audio.unlock(); } catch (e) { console.warn('[so] audio', e); } }
  fullscreen() { if (!matchMedia('(pointer:coarse)').matches || document.fullscreenElement || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches) return; const d = document.documentElement; try { const p = d.requestFullscreen && d.requestFullscreen({ navigationUI: 'hide' }); p && p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch { /* not allowed here */ } }

  // ---------------------------------------------------------------- campaign bookkeeping
  missions() { return (this.m && this.m.missions) || []; }
  missionNo(m) { return this.missions().indexOf(m) + 1 || Number(String(m.id).replace(/\D/g, '')) || 0; }
  unlocked(i) { return i === 0 || !!progress.done[this.missions()[i - 1].id] || Q.has('unlock'); }
  currentMission() { const ms = this.missions(); return ms.find((m, i) => !progress.done[m.id] && this.unlocked(i)) || null; }
  nextMission(m) { const ms = this.missions(); return ms[ms.indexOf(m) + 1] || null; }
  finishedCampaign() { const ms = this.missions(); return ms.length > 0 && ms.every(m => progress.done[m.id]); }
  mText(m, f, quiet) { const v = m[f], k = [v, `story.${m.id}.${f}`].find(x => typeof x === 'string' && has(x)); return k ? t(k) : quiet ? '' : typeof v === 'string' ? v : ''; }
  who(k) { return has('story.who.' + k) ? t('story.who.' + k) : has(k) ? t(k) : ''; }
  cardsOf(m, kind) { const F = progress.flags, L = Array.isArray(m[kind]) ? m[kind].slice() : []; if (!L.length) for (let i = 1; has(`story.${m.id}.${kind}${i}`); i++) L.push(`story.${m.id}.${kind}${i}`); return L.filter(c => typeof c === 'string' || ((!c.if || F[c.if]) && (!c.ifNot || !F[c.ifNot]))); }
  oneWayDays(v) { return v.oneWayDays ?? Math.round(v.oneWay * DAY); }
  goalList() { const s = this.session, M = s.cfg.mission, F = s.flags; return ((s.view.mission || {}).goals || []).filter(g => { const d = (M.goals || []).find(x => x.id === g.id); return g.done || !d || !d.from || F[d.from]; }).map(g => { const k = [g.key, g.text, `story.${M.id}.goal_${g.id}`, `story.${M.id}.goals.${g.id}`].find(k => k && has(k)); return { id: g.id, done: g.done, text: k ? t(k) : g.text || g.id }; }); }
  /** No door in this match, so nothing to show about one. */
  noDoor() { const s = this.session, M = s.cfg.mission; return (s.cfg.options || {}).door === false || !!(M && ((M.hide || []).includes('sum') || (M.options || {}).door === false)); }

  /** One renderer for the title and every match. */
  ensureRenderer() { return (this.rp ||= makeRenderer($('gl'), { quality: settings.quality }).then(R => { this.r = R.r; this.plain = status.render === 'plain'; if (settings.quality === 'auto' && this.perf.tier !== 'med') this.perf.apply(); this.perf.grace(4000); if (R.lite) this.liteNote = true; this.r.resize(this.W, this.H); return this.r; })); }
  /** The renderer's title shot runs under the menu once it is ready. onUp fires after its first picture. Returns a stop function. */
  titleShot(onUp) {
    let on = true, last = 0, up = false; const loop = n => { if (!on || this.session) return; requestAnimationFrame(loop); if (document.hidden) { last = 0; return; } try { this.perf.frame(n); this.r.title(last ? Math.min(0.1, (n - last) / 1000) : 0.016, { skip: !!this.titleSeen }); last = n; if (!up && this.lit()) { up = true; onUp(); } } catch (e) { on = false; console.warn('[so] title', e); } };
    this.ensureRenderer().then(r => { if (on && r.title && r.titleReady !== false) requestAnimationFrame(loop); }).catch(e => console.warn('[so] title', e)); return () => { on = false; this.titleSeen = true; };
  }
  /** Is there a picture yet? A black title must never replace ours. */
  lit(min = 0) { const c = this.litC ||= Object.assign(document.createElement('canvas'), { width: 24, height: 12 }), g = c.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 24, 12); g.drawImage($('gl'), 0, 0, 24, 12); const d = g.getImageData(0, 0, 24, 12).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) n++; return n > min; }

  // ---------------------------------------------------------------- starting and ending
  mapFor(n) { const M = this.m.maps, L = (M.SKIRMISH_MAPS || []).map(m => (typeof m === 'string' ? { id: m, ...(M.getMap ? M.getMap(m) : {}) } : m)); return (L.find(m => m.seats === n) || {}).id || (n > 2 ? 'three' : 'pair'); }
  startSkirmish() { const S = progress.setup; return this.start({ me: S.me, foes: S.foes.slice(), level: S.level }); }
  startLesson(i) { const L = LESSONS[i]; return this.start({ me: L.me, foes: L.foes, level: L.level, options: L.options, dull: L.dull, lesson: i }); }
  startMission(m) { if (m === this.missions()[0] && Camp.lampOut()) Camp.newCampaign(); const go = () => this.start({ mission: m, level: m.level || 1, carry: { ...(progress.carry || {}), flags: progress.flags } }), c = Q.has('nocards') ? [] : this.cardsOf(m, 'open'); this.unlock(); this.fullscreen(); if (!c.length) return go(); this.end(); this.ensureRenderer().catch(() => {}); this.screens.show('cards', { cards: c, m, then: go }); }
  restart() { return this.start({ ...this.cfg, seed: undefined }); }
  async start(cfg) {
    if (this.starting) return; this.starting = true; this.fullscreen(); this.unlock(); this.end();
    try {
      this.cfg = { ...cfg, seed: cfg.seed ?? (Q.has('seed') ? Number(Q.get('seed')) : (Date.now() ^ (Math.random() * 1e9)) >>> 0) }; if (!cfg.mission) this.cfg.map = cfg.map || this.mapFor(1 + cfg.foes.length); await this.ensureRenderer();
      const s = this.session = new Session({ mods: this.m, cfg: this.cfg }); this.colors = s.colours; this.stage.style.setProperty('--mine', FCOL[s.faction]);
      if (this.r.setGame) this.r.setGame((this.m.maps.getMap && typeof this.cfg.map === 'string' && this.m.maps.getMap(this.cfg.map)) || s.game.map || null, { me: s.me, players: s.players, factions: s.players.map(p => p.faction), seed: this.cfg.seed, mission: this.cfg.mission || null }); this.perf.grace(4000);
      this.screens.show(null); this.radioQ = []; this.radioUp = 0; this.doneAt = 0; this.input = new Input(this); this.hud = new Hud(this, $('hud')); this.overlay = new Overlay(this, $('ov')); this.teach = new Teach(this, progress.known); this.resize(); s.onTick = v => this.onTick(v);
      this.homeView(s); progress.matches++; saveProgress(); if (this.liteNote) { this.liteNote = false; this.toast(t('app.lite')); } this.mood(0); this.wake();
    } catch (e) { console.error('[so] start', e); this.end(); this.screens.show('title'); $('fatal').hidden = false; $('fatal').textContent = t('app.fail'); $('fatal').onclick = () => location.reload(); }
    this.starting = false;
  }
  /** The opening view: home and the first stars lie in the window between the plates, nothing useful under a button. */
  homeView(s) {
    const c = s.core() || s.mine()[0] || { x: 0, y: 0 }, z = this.r.camera, d = o => Math.hypot(o.x - c.x, o.y - c.y), L = [c, ...s.mine().slice(0, 6), ...s.view.stars.filter(o => o.state === 'free').sort((a, b) => d(a) - d(b)).slice(0, 3)]; z.zoom = 1; z.jumpTo(c.x * 0.78, c.y * 0.78, true); const win = { x0: 150, x1: this.W - 215, y0: 96, y1: this.H - 44 };
    for (let i = 0; i < 4; i++) { const P = L.map(o => this.r.worldToScreen(o.x, o.y)), X = P.map(p => p.x), Y = P.map(p => p.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = Math.min(1, (win.x1 - win.x0) / Math.max(1, x1 - x0), (win.y1 - win.y0) / Math.max(1, y1 - y0)); if (k < 0.98) { z.zoom = Math.max(0.6, z.zoom * k); z.update && z.update(); continue; } this.r.camera.panBy((win.x0 + win.x1) / 2 - (x0 + x1) / 2, (win.y0 + win.y1) / 2 - (y0 + y1) / 2); }
  }
  end() { if (this.input) this.input.dispose(); this.input = null; this.session = null; this.teach = null; this.radioQ = []; const H = $('hud'); H.hidden = true; H.replaceChildren(); if (this.overlay) this.overlay.clear(); }
  toTitle() { this.end(); this.scene('title'); this.screens.show('title'); }
  togglePause(on) { const s = this.session; if (!s || s.over()) return; on = on ?? !s.paused; if (on === s.paused) return; this.sound(on ? 'close' : 'open'); s.paused = on; this.input.abort(); if (on) this.pausedAt = performance.now(); else { const d = performance.now() - (this.pausedAt || performance.now()); if (this.radioUp) this.radioUp += d; if (this.teach) { this.teach.at += d; if (this.teach.cap) { this.teach.cap.at += d; this.teach.cap.until += d; } } } // what was being said goes on where it stopped
    if (on) { this.audio && this.audio.suspend(); this.screens.show('pause'); } else { this.audio && this.audio.resume(); this.screens.show(null); this.last = 0; this.perf.grace(4000); this.fullscreen(); } }
  mood(x) { const s = this.session; try { this.audio && this.audio.setMood && this.audio.setMood({ intensity: x, faction: s.faction }); } catch (e) { console.warn('[so] audio', e); } }

  onTick(v) {
    const s = this.session, me = s.me, O = this.overlay, col = FCOL[s.faction], fs = p => t('faction.' + s.players[p].faction + '.short'); try { this.audio && this.audio.onEvents(v.events || [], v, this.r.camera); } catch (e) { if (!this.audioErr) console.warn('[so] audio', e); this.audioErr = true; }
    if (v.tick % 20 === 0) this.mood(Math.min(1, s.mine().filter(q => q.state === 'fight').length * 0.45));
    for (const e of v.events || []) switch (e.type) {
      case 'standing': if (s.mine().some(q => q.id === e.squad)) O.word(e.x, e.y, t('then.' + e.then), col); break;
      case 'land': if (e.owner === me && e.together > 1) O.word(e.x, e.y, t('hud.together', { n: e.together }), '#fff'); break;
      case 'willDone': if (e.n) O.word(e.x, e.y, '×' + e.n, FCOL.slow); break;
      case 'starIn': if (e.owner === me) this.know('in'); if (e.owner !== me && s.cfg.mission) this.toast(t('hud.hauled')); if (e.owner === me) O.word(e.x, e.y, '+' + Math.round(e.mass * 20), '#ffd9b0'); break;
      case 'hookOn': if (e.owner === me) this.toast(t('hud.hookOn')); break;
      case 'gripLow': case 'cutOff': case 'tookBack': this.toast(t('hud.' + e.type)); break;
      case 'recalled': if (s.mine().some(q => q.id === e.squad)) { O.word(e.x, e.y, t(e.late ? 'hud.tooLate' : 'hud.recalled'), e.late ? '#ffb27a' : col); if (e.late) this.toast(t('hud.tooLateLong')); } break;
      case 'stand': this.toast(e.owner === me ? t('hud.stood') : t('hud.stoodFoe', { f: fs(e.owner) })); break;
      case 'starTorn': if (e.owner === me) this.toast(t('hud.torn', { m: e.mass })); break;
      case 'reward': if (e.amount) O.word(e.x, e.y, '+' + Math.round(e.amount), '#ffd9b0'); break;
      case 'coreOut': this.toast(e.owner === me ? t('hud.outYou') : t(e.how === 'left' ? 'hud.outLeft' : 'hud.outFoe', { f: fs(e.owner) })); break;
      case 'rejected': if ((e.p === undefined || e.p === me) && e.reason) this.toast(t('reason.' + e.reason)); break;
      case 'missionEvent': this.line(e); break; case 'goalDone': this.sound('confirm'); break;
    }
  }
  line(e) { const k = e.key || e.line || e.text; if (k && e.kind === 'caption') return void this.radioQ.push({ cap: { ...(e.vars || {}), ...(e.vars && e.vars.then && !e.vars.to && e.x !== undefined ? { to: `at:${e.x},${e.y}` } : {}) }, text: t(k, e.vars), ms: e.ms }); if (k) this.radioQ.push({ who: e.who ? this.who(e.who) : '', text: t(k, e.vars), ms: e.ms, letter: e.kind === 'letter', look: e.look && e.x !== undefined ? { x: e.x, y: e.y } : null }); }
  radio(now) { if (this.radioUp && now < this.radioUp) return; const q = this.radioQ.shift(); if (q && q.cap) { this.hud.radio(null, null); this.teach.caption(q.text, q.cap, q.ms); this.radioUp = now + Math.min(q.ms || 5500, 5500); return; } if (q) { this.hud.radio(q.who, q.text, q.letter); this.radioUp = now + (q.ms ? Math.max(2400, q.ms) : Math.max(3200, q.text.length * (settings.lang === 'zh' ? 230 : 75))); if (q.look && !this.input.ptrs.size && now - (this.movedAt || 0) > 4000) this.jump(q.look); } else if (this.radioUp) { this.radioUp = 0; this.hud.radio(null, null); } }

  finish() {
    const s = this.session, r = s.view.result, M = s.cfg.mission, last = isEnding(M, M && this.missionNo(M), r), team = s.players[s.me].team, won = r.winner === s.me || (r.winner >= 0 && team !== undefined && (s.players[r.winner] || {}).team === team); for (const k of (M && M.keepFlags) || []) if (s.flags[k] !== undefined) progress.flags[k] = s.flags[k];
    if (M && won) { progress.done[M.id] = 1; if (r.carry) (progress.carry ||= {})[M.id] = r.carry; } if (s.cfg.lesson !== undefined && (won || r.reason === 'noRecord' || s.cfg.lesson > 0)) progress.lesson = Math.max(progress.lesson, s.cfg.lesson + 1); saveProgress();
    const R = { result: r, me: s.me, players: s.players, colours: s.colours, ticks: s.view.tick, lesson: s.cfg.lesson, left: s.view.players[s.me] && s.view.players[s.me].left, mission: M, won, reason: r.why || r.reason }; this.lastResult = R; if (!last) this.scene(won ? 'win' : 'lose'); this.end();
    if (!M) return this.screens.show('result', R); const c = won && !Q.has('nocards') ? this.cardsOf(M, 'close') : [], after = () => this.screens.show('epilogue', R); if (last) { progress.done[M.id] = 1; saveProgress(); return Camp.cut(this.screens, () => this.toTitle()); } if (c.length) this.screens.show('cards', { cards: c, m: M, then: after }); else after();
  }

  // ---------------------------------------------------------------- frame loop
  wake() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(n => this.frame(n)); } }
  frame(now) {
    this.raf = 0; const s = this.session; if (!s) return; this.raf = requestAnimationFrame(n => this.frame(n)); const dt = this.last ? Math.min(250, now - this.last) : 16; this.last = now; this.perf.frame(now);
    try {
      const alpha = s.advance(dt); if (this.follow) { const f = this.follow, u = Math.min(1, (performance.now() - f.t) / 240), k = 1 - (1 - u) ** 3; this.r.camera.jumpTo(f.fx + (f.x - f.fx) * k, f.fy + (f.y - f.fy) * k, true); if (u >= 1) this.follow = null; }
      this.input.frame(dt); this.r.frame({ view: s.view, prevView: s.prev, alpha, dt: s.paused ? 0 : dt * s.speed / 1000, real: dt / 1000, preview: { select: this.input.sel }, camera: this.r.camera, colors: this.colors, selected: this.input.sel, me: s.me, badges: false }); this.overlay.frame({ alpha, now }); this.hud.update(now); if (!s.paused) { this.radio(now); this.teach.frame(now); }
      if (s.over()) { this.doneAt ||= now; if (now - this.doneAt > (isEnding(s.cfg.mission, s.cfg.mission && this.missionNo(s.cfg.mission), s.view.result) ? 0 : 1600)) this.finish(); } this.errs = 0;
    } catch (e) { if (!this.errs) console.error('[so] frame', e); this.errs = (this.errs || 0) + 1; if (this.errs > 40) { this.errs = 0; this.end(); this.screens.show('title'); $('fatal').hidden = false; $('fatal').textContent = t('app.broke'); $('fatal').onclick = () => { $('fatal').hidden = true; }; } }
  }
}

async function boot() {
  const app = new App(); window.__so = { app, status, settings, progress }; setLang(settings.lang); document.title = t('app.name'); app.resize();
  for (const ev of ['resize', 'orientationchange']) addEventListener(ev, () => app.resize()); document.addEventListener('fullscreenchange', () => setTimeout(() => app.resize(), 60));
  addEventListener('pagehide', () => app.input && app.input.abort()); document.addEventListener('visibilitychange', () => { if (app.input) app.input.abort(); if (document.hidden) { if (app.session) app.togglePause(true); else app.audio && app.audio.suspend(); } else { app.perf.grace(5000); if (!app.session) app.audio && app.audio.resume(); } }); // coming back from a dark screen, slow frames mean nothing
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault()); addEventListener('pointerdown', () => app.unlock(), { capture: true }); reliableTaps($('stage'), id => app.tips.used.has(id));
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b) { const at = performance.now(); setTimeout(() => { if (!(app.sndAt >= at - 90)) app.sound('tap'); }, 0); } }, true); // no button is ever mute
  app.m = await loadModules(); window.__soUp = true; preloadRenderer(); setupWorker(app);
  if (Q.has('mission')) { const m = app.missions().find(x => x.id === Q.get('mission')) || app.missions()[Number(Q.get('mission')) - 1]; if (m) return app.startMission(m); }
  if (Q.has('lesson')) return app.startLesson(Number(Q.get('lesson')) || 0);
  if (Q.has('skirmish')) { const p = Q.get('skirmish').split(','), f = p.filter(x => ['man', 'slow', 'fall'].includes(x)); return app.start({ me: f[0] || 'man', foes: f.length > 1 ? f.slice(1) : ['slow'], level: Number(p[p.length - 1]) || 1, watch: Q.has('watch'), options: Q.has('nodoor') ? { door: false } : {} }); }
  app.screens.show('title');
}
boot();
