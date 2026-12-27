import { t, setLang, has, register } from './i18n.js';
import { settings, setSetting, progress, saveProgress } from './settings.js';
import { loadModules, makeRenderer, preloadRenderer, status } from './modules.js';
import { Session } from './session.js';
import { Overlay } from './overlay.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Screens } from './screens.js';
import { Hints } from './hints.js';
import { Alerts } from './alerts.js';
import { Recorder, turningPoint, fromLog } from './turning.js';
import { icon, h } from './dom.js';
import { FCOL } from './theme.js';
import { mapInfo } from './mapinfo.js';
import { setupWorker } from './offline.js';
import { Press } from './press.js';
import { reliableTaps } from './taps.js';
import { Tips } from './tips.js';
import { Perf } from './perf.js';
import { keep } from './mymatches.js';

const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);

class App {
  constructor() {
    this.perf = new Perf(this); this.stage = $('stage'); this.session = null; this.input = null; this.r = null; this.map = null; this.rot = false; this.keyboard = matchMedia('(hover:hover)').matches; this.W = 1; this.H = 1; this.stopped = 0;
    this.screens = new Screens(this, $('screen')); this.hints = new Hints(this, progress, saveProgress); this.tips = new Tips(this);
  }
  get settings() { return settings; }
  /** Controls this player has met. */
  known() { return (progress.known ||= {}); }
  know(k) { this.known()[k] = 1; saveProgress(); }
  get lefty() { return settings.lefty; }
  size() { return { w: this.W, h: this.H }; }

  // ---------------------------------------------------------------- geometry: the stage turns itself when the phone is upright
  resize() {
    const vw = innerWidth, vh = innerHeight, touch = matchMedia('(pointer:coarse)').matches; this.rot = vh > vw * 1.05 && (touch || vw < 700);
    this.W = this.rot ? vh : vw; this.H = this.rot ? vw : vh; this.vw = vw; const s = this.stage.style; s.width = this.W + 'px'; s.height = this.H + 'px'; s.transform = this.rot ? `translateX(${vw}px) rotate(90deg)` : 'none';
    this.stage.classList.toggle('short', this.H < 385 || this.W < 800); this.stage.classList.toggle('tight', this.W < 790); this.stage.classList.toggle('low', this.H < 430); this.stage.classList.toggle('lefty', settings.lefty); this.stage.classList.toggle('keys', this.keyboard && !touch);
    const rot = $('rot'); rot.hidden = !this.rot || this.rotSeen; if (!rot.hidden && !this.rotT) this.rotT = setTimeout(() => { this.rotSeen = true; rot.hidden = true; }, 9000); if (!rot.hidden) rot.replaceChildren(h('span', { text: t('app.rotate') }), h('button', { type: 'button', 'aria-label': t('hud.close'), on: { click: () => { this.rotSeen = true; rot.hidden = true; } } }, icon('close', 18)));
    if (this.r) this.r.resize(this.W, this.H); if (this.overlay) this.overlay.resize(); if (this.hud) { this.hud.rects = null; this.hud.touch(); } if (this.watcher) this.watcher.resize();
  }
  toStage(e) { return this.rot ? { x: e.clientY, y: this.vw - e.clientX } : { x: e.clientX, y: e.clientY }; }
  rectOf(el) { const r = el.getBoundingClientRect(); return this.rot ? { x: r.top, y: this.vw - r.right, w: r.height, h: r.width } : { x: r.left, y: r.top, w: r.width, h: r.height }; }

  // ---------------------------------------------------------------- camera helpers, independent of the renderer's own units
  camTo(p) { this.follow = null; this.r.camera.jumpTo(p.x, p.y, true); }
  jump(p) { const c = this.r.camera; this.follow = { x: p.x, y: p.y, fx: c.x, fy: c.y, t: performance.now() }; }
  // The story may show something, never take the camera away: only when no finger is down and the player has not just moved it, only where there is something to see, back after two seconds.
  glance(p) {
    const c = this.r.camera, s = this.session, now = performance.now(), st = this.size(), q = this.r.worldToScreen(p.x, p.y); if (this.input.ptrs.size || this.input.aim || now - (this.movedAt || -1e9) < 4000) return; if (q.x > 190 && q.x < st.w - 220 && q.y > 90 && q.y < st.h - 90) return;
    const near = k => Math.hypot(k.x - p.x, k.y - p.y) < 8 * 256; if (!s.view.squads.some(k => k.visible !== false && near(k)) && !s.view.structures.some(near)) return;
    const back = this.look ? this.look.back : { x: c.x, y: c.y }; this.jump(p); this.look = { back, until: now + 2200 };
  }
  unglance() { this.look = null; this.movedAt = performance.now(); }
  /** The objective being worked on: the one last tapped, else the first that is open and has a place. */
  goalNow() { const s = this.session, G = s.goals().filter(g => !g.done && s.goalPos(g)); return G.find(g => g.id === this.goalId) || G[0] || null; }
  goTo(g) { const p = this.session.goalPos(g); if (!p) return; this.goalId = g.id; this.goalPulse = performance.now(); this.unglance(); this.jump(p); this.sound('tap'); this.hud.touch(); }
  /** The step was done: the teaching finger goes. */
  pointDone(c) { const P = this.point; if (!P) return; const k = String(P.kind), tg = (this.session.view.mission || {}).tags || {}; if (k === 'pt' || (k.startsWith('squad:') && (c.squad ?? c.transport) === tg[k.slice(6)]) || { unit: 'ability', retreat: 'retreat', f0: 'faction', f1: 'faction', strike: 'strike', build: 'buy', tide: 'tideOrder', flag: 'flag' }[k] === c.type) this.point = null; }
  /** Who is at a core right now, in words, or ''. */
  coreBy(o) { const x = this.coreHit && this.coreHit[o]; return x && this.session.view.tick - x.t < 80 ? x.text : ''; }
  watchCores(v) {
    const s = this.session; this.coreHit ||= {}; for (const k of v.structures) if (k.kind === 'core' && k.owner >= 0) {
      const o = k.owner, last = (this.coreHp ||= {})[o]; this.coreHp[o] = k.hp; if (last === undefined || k.hp >= last) continue; const q = v.squads.filter(q => q.owner !== o && q.visible !== false && (q.linked || q.owner !== s.me) && Math.hypot(q.x - k.x, q.y - k.y) < 11 * 256).sort((a, b) => (b.state === 'fight') - (a.state === 'fight') || Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0];
      const drain = v.end && v.end.on && v.end.drain && v.end.drain[o] > 0, flare = (v.events || []).some(e => e.type === 'strikeLand' && Math.hypot(e.x - k.x, e.y - k.y) < 8 * 256), kind = flare ? 'strike' : q ? 'squad' : drain ? 'drain' : 'hit';
      this.coreHit[o] = { t: v.tick, kind, unit: q && q.unit, text: kind === 'strike' ? t('hud.strike') : kind === 'squad' ? (q.owner === s.me ? t('hud.coreMineBy', { n: this.hud.name(q.id) }) : t('hud.coreFoeBy', { u: t('unit.' + q.unit) })) : t(kind === 'drain' ? 'hud.coreDrain' : 'hud.coreHitBy') };
    }
  }
  /** Each people gets one line the first time you meet it. */
  meet(v) { const M = this.session.cfg.mission; if (!M || this.quietScene || this.hud.e.tip.hidden === false) return; const met = progress.met ||= {}, f = [this.session.faction, ...v.squads.filter(q => q.owner !== this.session.me && q.visible !== false && this.session.players[q.owner]).map(q => this.session.players[q.owner].faction)].find(x => !met[x] && has('people.' + x)); if (f) { met[f] = 1; saveProgress(); this.hud.tip(t('people.' + f), 7000); } }
  pan(dx, dy) { this.movedAt = performance.now(); this.look = null; this.follow = null; this.r.camera.panBy(dx, dy); }
  zoomTo(z, at) { this.follow = null; const c = this.r.camera, a = this.r.screenToWorld(at.x, at.y); c.zoom = Math.max(c.minZoom ?? 0.55, Math.min(c.maxZoom ?? 2.2, z)); if (c.update) c.update(); const b = this.r.screenToWorld(at.x, at.y); c.jumpTo(c.x + a.x - b.x, c.y + a.y - b.y, true); }
  lineEnds(l) { const s = this.session; if (l.x0 !== undefined) return { a: { x: l.x0, y: l.y0 }, b: { x: l.x1, y: l.y1 } }; if (l.ax !== undefined) return { a: { x: l.ax, y: l.ay }, b: { x: l.bx, y: l.by } }; const a = s.st(l.a), b = s.st(l.b); return a && b ? { a, b } : null; }

  // ---------------------------------------------------------------- small services
  sound(n) { this.sndAt = performance.now(); try { this.audio && this.audio.ui(n); } catch (e) { console.warn('[so] audio', e); } }
  cue(k) { try { this.audio && this.audio.cue && this.audio.cue(k); } catch (e) { console.warn('[so] audio', e); } }
  /** sys: the game speaks by itself. While a story line is up, it does not. */
  toast(s, sys) { if (!this.hud || this.quietScene || (sys && this.storyUp())) return; this.hud.toast(s); }
  storyUp() { return !!this.radioUntil || !!(this.press && this.press.live); }
  learn(k) { this.hints.learn(k); }
  setLang(l) { setSetting('lang', l); setLang(l); document.title = t('app.name'); this.screens.redraw(); if (this.session && this.hud) this.hud.build(); this.resize(); }
  setOption(k, v) { setSetting(k, v); if (k === 'lefty') this.resize(); if (k === 'music' || k === 'sfx') this.audio && this.audio.setVolume({ music: settings.music, sfx: settings.sfx }); if (k === 'quality') this.perf.apply(); }
  unlock() { if (!this.audio && this.m && this.m.audio) { try { this.audio = this.m.audio.createAudio(); this.audio.setVolume({ music: settings.music, sfx: settings.sfx }); } catch (e) { console.warn('[so] audio', e); } } try { this.audio && this.audio.unlock(); } catch (e) { console.warn('[so] audio', e); } }
  fullscreen() { if (!matchMedia('(pointer:coarse)').matches || document.fullscreenElement || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches) return; const d = document.documentElement; try { const p = d.requestFullscreen && d.requestFullscreen({ navigationUI: 'hide' }); p && p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch { /* not allowed here */ } }

  // ---------------------------------------------------------------- campaign bookkeeping
  missions() { return (this.m && this.m.missions) || []; }
  maps() { const d = this.m && this.m.maps; return (d && d.SKIRMISH_MAPS) || ['narrows']; }
  unlocked(i) { return i === 0 || !!progress.done[this.missions()[i - 1].id] || Q.has('unlock'); }
  currentMission() { const ms = this.missions(); return ms.find((m, i) => !progress.done[m.id] && this.unlocked(i)) || null; }
  nextMission(m) { const ms = this.missions(); return ms[ms.indexOf(m) + 1] || null; }
  mText(m, f, quiet) { const v = m[f]; const k = [v, `story.${m.id}.${f}`, `mission.${m.id}.${f}`].find(x => typeof x === 'string' && has(x)); return k ? t(k) : quiet ? '' : typeof v === 'string' ? t(v) : ''; }

  who(k) { return has('story.who.' + k) ? t('story.who.' + k) : has(k) ? t(k) : ''; }
  has(k) { return has(k); }
  /** Story cards named by the mission, or found by key: story.<id>.open1, open2... */
  cardsOf(m, kind) { const v = m[kind]; if (Array.isArray(v)) return v; const out = []; for (let i = 1; has(`story.${m.id}.${kind}${i}`); i++) out.push(`story.${m.id}.${kind}${i}`); return out; }

  /** One renderer for the title and every match. */
  ensureRenderer() { return (this.rp ||= makeRenderer($('gl'), { quality: settings.quality }).then(R => { this.r = R.r; if (settings.quality === 'auto' && this.perf.tier !== 'med') this.perf.apply(); this.perf.grace(4000); if (R.lite) this.liteNote = true; this.r.resize(this.W, this.H); return this.r; })); }
  /** The renderer's title shot runs under the menu once it is ready. onUp fires after its first picture. Returns a stop function. */
  titleShot(onUp) {
    let on = true, last = 0, up = false; const loop = n => { if (!on || this.session) return; requestAnimationFrame(loop); if (document.hidden) { last = 0; return; } try { this.perf.frame(n); this.r.title(last ? Math.min(0.1, (n - last) / 1000) : 0.016, { skip: !!this.titleSeen }); last = n; if (!up && this.lit()) { up = true; onUp(); } } catch (e) { on = false; console.warn('[so] title', e); } };
    this.ensureRenderer().then(r => { if (on && r.title && r.titleReady !== false) requestAnimationFrame(loop); }).catch(e => console.warn('[so] title', e)); return () => { on = false; this.titleSeen = true; };
  }

  /** Behind the last cards: the 3D view's own picture of what is left. show(true) once it is really there; anything wrong and our drawing stays. */
  afterglow(run, mood, show) {
    const ok = ['disc', 'wheat', 'dark'].includes(mood); if (run) { run.mood = ok ? mood : ''; if (!ok) { run.up = false; show(false); } return run; }
    const X = { mood: ok ? mood : '', up: false, on: true, stop: () => { X.on = false; } }; let t0 = 0; const loop = n => {
      if (!X.on || this.session) return; requestAnimationFrame(loop); if (!X.mood || document.hidden) return; t0 ||= n;
      try { if (!this.r.cinema || !this.r.cinema('m9_after', (n - t0) / 1000, { mood: X.mood })) throw new Error('no picture'); if (!X.up && this.lit(1)) { X.up = true; show(true); } } catch (e) { X.on = false; show(false); console.warn('[so] after', e && e.message); }
    }; this.ensureRenderer().then(r => { if (r.cinema) requestAnimationFrame(loop); }).catch(() => {}); return X;
  }
  /** Is there a picture yet? A black title must never replace ours. */
  lit(min = 5) { const c = this.litC ||= Object.assign(document.createElement('canvas'), { width: 12, height: 6 }), g = c.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 12, 6); g.drawImage($('gl'), 0, 0, 12, 6); const d = g.getImageData(0, 0, 12, 6).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) n++; return n > min; }

  startSkirmish() { const S = progress.setup; return this.start({ me: S.me, foe: S.foe, level: S.level, map: S.map || this.maps()[0] }); }
  startMission(m) { const go = () => this.start({ mission: m, level: m.level || 1, carry: progress.carry }), c = Q.has('nocards') ? [] : this.cardsOf(m, 'open'); this.unlock(); this.fullscreen(); if (!c.length) return go(); this.end(); this.ensureRenderer().catch(() => {}); this.screens.show('cards', { cards: c, m, then: go }); }
  restart() { return this.start({ ...this.cfg, seed: undefined }); }

  async start(cfg) {
    if (this.starting) return; this.starting = true; this.fullscreen(); this.unlock(); this.end();
    try {
      this.cfg = { ...cfg, seed: cfg.seed ?? (Q.has('seed') ? Number(Q.get('seed')) : (Date.now() ^ (Math.random() * 1e9)) >>> 0) };
      await this.ensureRenderer(); const s = new Session({ mods: this.m, cfg: this.cfg, settings }); this.map = mapInfo(this.m, s);
      this.session = s; const me = s.faction; this.stage.style.setProperty('--mine', FCOL[me]); { const M = s.cfg.mission, O = s.game.options || {}; this.simple = !!M && (M.simple ?? (O.tech === false && O.units5 === false)); }
      this.resize(); this.rev = undefined; this.r.setGame(this.map, this.gameInfo()); this.perf.grace(4000);
      this.overlay = new Overlay($('ov')); this.alerts = new Alerts(s, id => this.hud.no(id)); this.rec = new Recorder(s.me);
      $('hud').hidden = false; this.hud = new Hud(this, $('hud')); this.input = new Input(this); this.press = new Press(this); this.point = null; this.radioUntil = 0; this.radioQ = []; this.look = null; this.movedAt = -1e9; this.goalId = null; this.goalPulse = 0; this.coreHit = {}; this.coreHp = {}; this.askLine = null; this.cine = null; this.seen = new Set(); this.prepared = false; this.scene(false); this.alerts.hold = () => { const F = s.flags; return this.storyUp() || this.quietScene || !!(F._close && !F.cease) || !!F.reached; }; this.alerts.name = id => this.hud.name(id); this.alerts.explain = x => this.hud.tip(x, 10000); this.alerts.onChange = a => this.hud.setAlert(a);
      s.onTick = (v, p) => this.onTick(v, p); const c = s.mine()[0] || s.view.structures.find(k => k.owner === s.me); if (c) this.r.camera.jumpTo(c.x + (c.x < this.map.w * 128 ? 6 : -6) * 256, c.y, true);
      this.screens.show(null); progress.started = true; progress.matches++; saveProgress(); this.colors = s.players.map(p => FCOL[p.faction]); this.doneAt = 0;
      if (this.liteNote) { this.liteNote = false; this.toast(t('app.lite')); }
      this.setMood(0); this.resize(); this.wake();
    } catch (e) { console.error('[so] start', e); this.end(); this.screens.show('title'); $('fatal').hidden = false; $('fatal').textContent = t('app.fail'); $('fatal').onclick = () => location.reload(); }
    this.starting = false;
  }
  end() { if (this.input) this.input.dispose(); this.input = null; if (this.press) this.press.cancel(); this.press = null; this.session = null; this.radioQ = []; { const H = $('hud'); H.hidden = true; H.className = ''; for (const k of Object.keys(H)) if (k.startsWith('_c')) delete H[k]; } this.quietScene = false; this.cine = null; if (this.overlay) this.overlay.clear(); $('hand').hidden = true; }
  toTitle() { this.end(); this.audio && this.audio.scene && this.audio.scene('title'); this.screens.show('title'); }
  togglePause(on) { const s = this.session; if (!s || s.over()) return; on = on ?? !s.paused; if (on === s.paused && on) return; this.sound(on ? 'close' : 'open'); s.paused = on; this.input.abort(); this.press && this.press.cancel(); if (!on && this.quietScene) this.sceneAt = performance.now(); if (on) { this.audio && this.audio.suspend(); this.screens.show('pause'); } else { this.audio && this.audio.resume(); this.screens.show(null); this.last = 0; this.fullscreen(); } }

  setMood(x) { const s = this.session; try { this.audio && this.audio.setMood({ intensity: x, tide: s.view.tide.phase, faction: s.faction, slow: s.slow, last: s.view.tick > ((s.data.END || {}).notice || 8400) }); } catch (e) { console.warn('[so] audio', e); } }
  onTick(v) {
    this.rec.tick(v, this.session.data.fake ? null : () => this.session.m.sim.view(this.session.game, 1 - this.session.me).me, u => this.session.unit(u)); // the other side's force, kept for the result screen only
    if (!(this.session.cfg.mission && this.session.cfg.mission.peace)) this.alerts.feed(v); this.overlay.track(v, this.session.me); if (v.tick % 5 === 0) { this.watchCores(v); if (v.tick > 30) this.meet(v); }
    try { this.audio && this.audio.onEvents(v.events || [], v, this.r.camera); } catch (e) { if (!this.audioErr) console.warn('[so] audio', e); this.audioErr = true; }
    // first matches only: the clock slows by itself when a raid or a strike begins, for two and a half seconds
    if (this.autoSlow && (performance.now() > this.autoSlow || !this.session.slow)) { if (this.session.slow) this.session.setSlow(false); this.autoSlow = 0; }
    if (settings.hints && progress.matches <= 3 && !this.session.slow && this.session.focusNow > 0.4 && (v.events || []).some(e => (e.type === 'strikeWarning' && e.owner !== this.session.me) || (e.type === 'minersAttacked' && e.owner === this.session.me)) && this.session.setSlow(true).ok) this.autoSlow = performance.now() + 2500;
    if (v.mission && v.mission.rev !== this.rev) { if (this.rev !== undefined) { this.ground(); if (v.mission.id === 'm1') this.cinema('m1_dawn'); } this.rev = v.mission.rev; } if (v.mission && v.mission.flags.sixOut) this.cinema('m9_end'); else if (v.mission && v.mission.id === 'm9' && v.mission.flags.askHold && this.r.cinemaPrepare && !this.prepared) { this.prepared = true; try { this.r.cinemaPrepare('m9_end'); } catch (e) { console.warn('[so] cinema', e); } }
    if (v.tick % 20 === 0) { const f = this.session.mine().filter(q => q.state === 'fight').length; this.setMood(Math.min(1, f * 0.45)); }
    for (const e of v.events || []) { if (e.type === 'missionEvent') this.missionEvent(e); if (e.type === 'control') this.changeSides(); if (e.type === 'goalDone') this.sound('confirm'); if (e.type === 'rejected' && (e.p === undefined || e.p === this.session.me) && e.reason && !['claim', 'focusFire'].includes(e.command || e.cmd)) this.toast(t('reason.' + e.reason), true); if ((e.type === 'dropped' || e.type === 'unloaded') && e.owner === this.session.me && e.squad !== undefined && !this.input.aim) this.input.select(e.squad, false); if (e.type === 'flagSet' && e.squad) this.learn('flag'); if (e.type === 'courierSent' || e.type === 'orderSent' && e.boat) this.toast(t('hud.courier'), true); if (e.type === 'queued') this.toast(t('hud.queued'), true); if (e.type === 'goalDone') { this.point = null; this.goalId = null; } }
  }
  /** The mission changed the ground itself (a tower falls, a river parts). */
  ground() { const s = this.session, r = this.r; this.map = mapInfo(this.m, s); this.hud.miniBase = null; if (r.setTerrain) { r.setTerrain(this.map); return; } const c = { x: r.camera.x, y: r.camera.y, z: r.camera.zoom }; r.setGame(this.map, this.gameInfo()); r.camera.zoom = c.z; r.camera.jumpTo(c.x, c.y, true); }
  gameInfo() { const s = this.session; return { me: s.me, players: s.players, factions: s.players.map((p, i) => (i === s.me ? s.faction : p.faction)), seed: this.cfg.seed }; }
  /** Another people takes orders now: new colours, new abilities, same hand. */
  changeSides() { const f = this.session.faction; this.colors[this.session.me] = FCOL[f]; this.stage.style.setProperty('--mine', FCOL[f]); this.input.abort(); this.input.sel = null; this.hud.order = [null, null, null, null, null]; this.hud.build(); }
  missionEvent(e) { const text = e.key || e.line || e.radio; if (text) { this.radioQ ||= []; this.radioQ.push({ id: e.who, kind: e.kind, look: e.look && e.x !== undefined ? { x: e.x, y: e.y } : null, who: e.who ? this.who(e.who) : '', text: t(text, e.vars), ms: e.ms, point: e.vars && e.vars.point ? { kind: e.vars.point, x: e.vars.x ?? e.x, y: e.vars.y ?? e.y } : null }); } }
  radio(now) { if (this.radioUntil && (now < this.radioUntil || (this.askShown && this.press && this.press.id !== null && !this.press.given))) return; this.askShown = false; // her question stays as long as the finger does
    const q = this.radioQ && this.radioQ.shift(); if (q) { this.line = q; this.speaker = q.id; this.hud.radio(q.who, q.text, q.kind); this.point = q.point; this.pointUntil = now + 9000; if (q.look) this.glance(q.look); if (this.press && this.press.id !== null && !this.press.given && (!this.askLine || this.askLine === q)) { this.askLine = q; this.askShown = true; } this.radioUntil = now + (q.ms ? Math.max(2600, q.ms) : Math.max(3800, q.text.length * (settings.lang === 'zh' ? 240 : 80))); } else if (this.radioUntil) { this.radioUntil = 0; this.hud.radio(null, null); } }
  /** During the long press, its question and its answer there is only the ring, the words and the scene. */
  scene(on) { this.quietScene = on; this.sceneAt = performance.now(); if (this.hud) { this.hud.root.classList.toggle('scene', on); if (on) { this.hud.e.toast.hidden = true; this.hud.tip(null, 0); this.hud.hint(null); this.hud.showUndo(null); this.alerts.clear(); } } }
  /** The answer to a press must not wait behind small talk. */
  radioFlush() { this.radioQ = []; this.radioUntil = 0; this.hud.radio(null, null); }

  finish() {
    const s = this.session, r = s.view.result, won = r.winner === undefined || r.winner === null || r.winner < 0 ? null : r.winner === s.me || (r.winner === s.players[s.me].team && s.players[s.me].team !== undefined); const m = s.cfg.mission; this.rec.sample(s.view, s.data.fake ? null : () => s.m.sim.view(s.game, 1 - s.me).me);
    if (m && won) { progress.done[m.id] = 1; if (r.carry) (progress.carry ||= {})[m.id] = r.carry; saveProgress(); }
    const R = { won, ticks: s.view.tick, turn: turningPoint({ samples: this.rec.samples, events: r.log ? this.rec.events.filter(e => /^rout/.test(e.key)).concat(fromLog(r.log, s.me)) : this.rec.events }, won, s.view.tick), samples: this.rec.samples, me: s.faction, foe: s.players[1 - s.me] ? s.players[1 - s.me].faction : 'none', mission: m, reason: r.reason, log: r.log || [], who: s.me, coreHit: this.coreHit || {}, deaths: this.rec.deaths }; this.lastResult = R; if (!m) try { const rec = s.record(); R.replay = rec && keep(rec); } catch (e) { console.warn('[so] replay not kept', e); }
    this.audio && this.audio.scene && this.audio.scene(won ? 'win' : 'lose'); this.end(); const last = m && won && !this.nextMission(m), show = () => (last ? this.toTitle() : this.screens.show('result', R)), c = m && won && !Q.has('nocards') ? this.cardsOf(m, 'close') : []; if (c.length) this.screens.show('cards', { cards: c, dry: last, then: show }); else show();
  }

  // ---------------------------------------------------------------- frame loop
  wake() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(n => this.frame(n)); } }
  frame(now) {
    this.raf = 0; const s = this.session; if (!s) return; this.raf = requestAnimationFrame(n => this.frame(n));
    const dt = this.last ? Math.min(250, now - this.last) : 16; this.last = now; this.perf.frame(now);
    try {
      if (this.cine && !s.paused) { const free = this.cine.hold; if (free) s.advance(dt); if (this.film(now)) { if (s.over() && this.cine.done) this.finish(); return; } }
      const alpha = s.advance(dt); this.input.frame(dt);
      if (this.look && now > this.look.until) { const b = this.look.back; this.look = null; if (!this.input.ptrs.size && !this.input.aim) this.jump(b); }
      if (this.follow) { const f = this.follow, u = Math.min(1, (performance.now() - f.t) / 220), k = 1 - (1 - u) ** 3; this.r.camera.jumpTo(f.fx + (f.x - f.fx) * k, f.fy + (f.y - f.fy) * k, true); if (u >= 1) this.follow = null; }
      const a = this.input.aim && this.input.aim.pt ? this.input.aim : null;
      const calm = this.hush(s.view); this.r.frame({ view: calm, prevView: calm === s.view ? s.prev : { ...s.prev, squads: s.prev.squads.filter(q => calm.squads.some(o => o.id === q.id)) }, alpha, dt: s.paused ? 0 : dt * (s.slow ? 0.3 : 1), preview: this.preview(a), camera: this.r.camera, colors: this.colors, selected: this.input.sel, me: s.me, quiet: this.quietScene });
      this.overlay.frame({ arm: this.input.aim, session: s, shown: calm === s.view ? null : new Set(calm.squads.map(q => q.id)), r: this.r, aim: a, sel: this.input.sel, alpha, now, quiet: this.quietScene, goal: this.quietScene || this.press.live ? null : this.goalMark(now), hand: s.paused || this.press.live || this.quietScene ? null : this.point && now < this.pointUntil && !this.input.main ? this.hints.point(this.point) : settings.hints ? this.hints.hand() : null });
      this.hud.update(now); if (!s.paused && !this.quietScene) this.hud.introduce(now); this.hud.beacon(now); this.press.frame(now); if (this.quietScene && !this.press.live && !this.press.final && !s.over() && (now - this.sceneAt > 6000 || now - this.sceneAt > 1500 && !this.radioUntil)) this.scene(false); this.alerts.frame(now); this.radio(now); this.hints.frame(now, settings.hints && !s.paused && !s.over() && !this.press.live && !this.radioUntil && !(s.cfg.mission && s.cfg.mission.teach));
      if (s.over() && s.view.result.reason === 'home') this.cinema('m9_end'); if (s.over() && !this.cine) { this.doneAt ||= now; if (now - this.doneAt > (this.press.final ? 6000 : 1800)) this.finish(); }
      this.errs = 0;
    } catch (e) { if (!this.errs) console.error('[so] frame', e); this.errs = (this.errs || 0) + 1; }
  }
  /** Two moments the 3D view plays as a film. No HUD, no words; a tap after two seconds ends the first. */
  cinema(name) { if (!this.r.cinema || (this.seen ||= new Set()).has(name)) return; this.seen.add(name); this.cine = { name, t0: 0, done: false, hold: name === 'm9_end' }; this.perf.grace(3000); if (this.radioUntil && this.line && this.radioUntil - performance.now() > 1200) (this.radioQ ||= []).unshift({ ...this.line, look: null }); this.radioUntil = 0; this.hud.radio(null, null); // no words over a film: a line cut short comes again afterwards
    this.input.abort(); this.look = null; this.hud.root.classList.add('cine'); this.scene(true); this.overlay.clear(); $('hand').hidden = true; }
  /** A tap ends the film, but not in its first two seconds. */
  skipFilm() { const c = this.cine; if (c && c.t0 && performance.now() - c.t0 > 2000) c.skip = true; }
  film(now) {
    const c = this.cine; c.t0 ||= now; let on = false; try { on = this.r.cinema(c.name, (now - c.t0) / 1000); } catch (e) { console.warn('[so] cinema', e); } if (on && !c.skip) return true;
    if (c.hold) { c.done = true; return true; } this.cine = null; this.hud.root.classList.remove('cine'); this.scene(false); return false;
  }
  /** At the talks and the long press the picture belongs to the faces: while two or more emblems sit on one spot, only the speaker's stays. */
  hush(v) {
    const M = this.session.cfg.mission; if (!M || !(this.press.live || this.quietScene || (this.radioUntil && this.speaker))) return v; const tags = (v.mission || {}).tags || {}, keep = tags[this.speaker] ?? tags[{ man: 'six', palm: 'palm' }[this.speaker]], all = this.press.live && !this.press.free || this.quietScene, w = q => this.r.worldToScreen(q.x, q.y), P = v.squads.map(q => ({ q, p: w(q) }));
    const out = P.filter(a => (all ? a.q.id === tags.six : a.q.id === keep || !P.some(b => b !== a && Math.abs(a.p.x - b.p.x) < 46 && Math.abs(a.p.y - b.p.y) < 40 && (b.q.id === keep || b.q.id < a.q.id)))); return out.length === v.squads.length ? v : { ...v, squads: out.map(a => a.q) };
  }
  goalMark(now) { const g = this.session.cfg.mission && this.goalNow(); return g ? { ...this.session.goalPos(g), more: this.session.goalPlaces(g).slice(1), pulse: now - this.goalPulse < 4000 } : null; }
  /** What the 3D view should draw for the order being aimed, in its own terms. */
  preview(a) {
    const s = this.session, sel = this.input.sel, q = sel !== null && s.squad(sel), p = { select: sel, lines: [] }, linkOff = s.game.options && s.game.options.link === false || !settings.link;
    if (!a && q && q.order) { const o = q.order, path = o.path || (o.x !== undefined ? [o] : null); if (path && path.length) p.lines.push({ pts: [{ x: q.x, y: q.y }, ...path.slice(o.i || 0)], mode: o.type === 'burn' || o.mode === 'burn' ? 'burn' : 'attack', matchup: null, lostAt: null, dim: true }); }
    if (!a) return p;
    if (!linkOff && (a.kind === 'squad' || a.kind === 'node' || a.kind === 'relay')) p.links = true;
    if (a.kind === 'squad') { if (a.route) p.lines.push({ pts: a.route, mode: a.burn && !a.cancel ? 'burn' : 'attack', matchup: a.match ?? null, lostAt: a.cancel || linkOff ? null : undefined, dim: !!a.cancel }); if (a.target) p.target = { x: a.target.x, y: a.target.y, matchup: a.match }; if (a.eta > 0 && !a.cancel) { const q = s.squad(a.squad); if (q && q.linked) p.light = { tx: q.x, ty: q.y, secs: a.eta / 20 }; } }
    else if (a.world && !a.cancel && a.kind !== 'flag') p.aim = { x: a.world.x, y: a.world.y, r: a.r, from: a.from, range: a.range, ok: !a.bad, kind: a.kind === 'strike' ? 'strike' : a.ab || a.id || a.kind };
    return p;
  }
}

async function boot() {
  const app = new App(); window.__so = { app, status, settings, progress };
  setLang(settings.lang); document.title = t('app.name'); app.resize();
  for (const ev of ['resize', 'orientationchange']) addEventListener(ev, () => app.resize()); document.addEventListener('fullscreenchange', () => setTimeout(() => app.resize(), 60));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (app.session) app.togglePause(true); else app.audio && app.audio.suspend(); } else if (!app.session) app.audio && app.audio.resume(); });
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault());
  addEventListener('pointerdown', () => app.unlock(), { capture: true }); reliableTaps($('stage'), id => app.tips.used.has(id));
  // No button is ever mute: whatever handled the touch and made no sound of its own gets the plain one.
  { const plain = b => { const at = performance.now(); setTimeout(() => { if (!(app.sndAt >= at - 90)) app.sound('tap'); }, 0); }; let dn = null;
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && !b.dataset.g) plain(b); }, true);
    addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button[data-g]'); dn = b ? { b, x: e.clientX, y: e.clientY } : null; }, true);
    addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 9) plain(dn.b); dn = null; }, true); }
  app.m = await loadModules(); window.__soUp = true; preloadRenderer();
  setupWorker(app);
  if (Q.has('mission')) { const m = app.missions().find(x => x.id === Q.get('mission')) || app.missions()[Number(Q.get('mission')) - 1]; if (m) return app.startMission(m); }
  if (Q.has('skirmish')) { const [me, foe, level] = Q.get('skirmish').split(','); Object.assign(progress.setup, { me: me || 'ebb', foe: foe || 'wane', level: Number(level) || 1 }); return app.startSkirmish(); }
  app.screens.show('title');
}
boot();
