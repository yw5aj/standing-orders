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
import { C } from './geom.js';
import { deckOn, deckReady } from './skin.js';
import { setupWorker } from './offline.js';
import { reliableTaps } from './taps.js';
import { Tips } from './tips.js';
import { Perf } from './perf.js';
import { stayAwake } from './awake.js';
import { kept, fresh, keep, forget, hold, replay, trying, redoFrom } from './keep.js';
import { setupBack } from './back.js';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), DAY = 0.03 /* days per tick */, OWN_ONLY = new Set(['gripLow', 'tookBack', 'cutOff']);

export class App {
  constructor() {
    this.perf = new Perf(this); this.stage = $('stage'); this.session = null; this.input = null; this.r = null; this.rot = false; this.keyboard = matchMedia('(hover:hover)').matches; this.W = 1; this.H = 1; this.settings = settings;
    this.screens = new Screens(this, $('screen')); this.tips = new Tips(this); this.radioQ = [];
  }
  get lefty() { return settings.lefty; }
  get buzz() { return settings.buzz; }
  size() { return { w: this.W, h: this.H }; }

  // ---------------------------------------------------------------- geometry: the stage turns itself when the phone is upright
  resize() {
    const vw = innerWidth, vh = innerHeight, touch = matchMedia('(pointer:coarse)').matches; this.rot = vh > vw * 1.05 && (touch || vw < 700); this.W = this.rot ? vh : vw; this.H = this.rot ? vw : vh; this.vw = vw;
    const s = this.stage.style; s.width = this.W + 'px'; s.height = this.H + 'px'; s.setProperty('--vh', this.H + 'px'); s.transform = this.rot ? `translateX(${vw}px) rotate(90deg)` : 'none'; const C = this.stage.classList; C.toggle('short', this.H < 385 || this.W < 800); C.toggle('lefty', settings.lefty); C.toggle('zh', settings.lang === 'zh');
    const rot = $('rot'); rot.hidden = !this.rot || this.rotSeen; if (!rot.hidden) { rot.replaceChildren(h('span', { text: t('app.rotate') }), h('button', { type: 'button', 'aria-label': t('hud.close'), on: { click: () => { this.rotSeen = true; rot.hidden = true; } } }, icon('closex', 18))); this.rotT ||= setTimeout(() => { this.rotSeen = true; rot.hidden = true; }, 9000); }
    if (this.r) this.r.resize(this.W, this.H); if (this.hud && this.session) this.hud.place(); if (this.overlay) this.overlay.resize(); if (this.hud && this.session) this.hud.touch();
  }
  toStage(e) { return this.rot ? { x: e.clientY, y: this.vw - e.clientX } : { x: e.clientX, y: e.clientY }; }
  rectOf(el) { const r = el.getBoundingClientRect(); return this.rot ? { x: r.top, y: this.vw - r.right, w: r.height, h: r.width } : { x: r.left, y: r.top, w: r.width, h: r.height }; }

  // ---------------------------------------------------------------- camera
  camTo(p) { this.follow = null; this.r.camera.jumpTo(p.x, p.y, true); }
  /** Bring a place into view: into the free window between the plates, not under one. exact: a view remembered. */
  jump(p, exact) { const c = this.r.camera; if (!exact && this.input && !this.hud.L) { const k = this.input.scale(c); p = { x: p.x + (this.W / 2 - (150 + this.W - (this.session.faction === 'man' ? 262 : 215)) / 2) / k.x * (this.lefty ? -1 : 1), y: p.y - 16 / k.y }; } this.follow = { x: p.x, y: p.y, fx: c.x, fy: c.y, t: performance.now() }; }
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
  setOption(k, v) { setSetting(k, v); if (k === 'lefty') this.resize(); if (k === 'music' || k === 'sfx') this.audio && this.audio.setVolume({ music: settings.music, sfx: settings.sfx }); if (k === 'buzz') this.audio && this.audio.setHaptics && this.audio.setHaptics(v); if (k === 'quality') this.perf.apply(); }
  unlock() { if (this.hush || (this.session && this.session.paused)) return; /* a thumb still fighting must not wake the music in a pause, or break the silence */ try { if (!this.audio && this.m && this.m.audio) { this.audio = this.m.audio.createAudio(); this.audio.setVolume({ music: settings.music, sfx: settings.sfx }); this.audio.setHaptics && this.audio.setHaptics(settings.buzz); } this.audio && this.audio.unlock(); } catch (e) { console.warn('[so] audio', e); } }
  fullscreen() { if (!matchMedia('(pointer:coarse)').matches || document.fullscreenElement || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches) return; const d = document.documentElement; try { const p = d.requestFullscreen && d.requestFullscreen({ navigationUI: 'hide' }); p && p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch { /* not allowed here */ } }

  // ---------------------------------------------------------------- campaign bookkeeping
  missions() { return (this.m && this.m.missions) || []; }
  missionNo(m) { return this.missions().indexOf(m) + 1 || Number(String(m.id).replace(/\D/g, '')) || 0; }
  unlocked(i) { return i === 0 || i < (progress.open || 0) || !!progress.done[this.missions()[i - 1].id] || Q.has('unlock'); }
  currentMission() { const ms = this.missions(); return ms.find((m, i) => !progress.done[m.id] && this.unlocked(i)) || null; }
  nextMission(m) { const ms = this.missions(); return ms[ms.indexOf(m) + 1] || null; }
  finishedCampaign() { const ms = this.missions(); return ms.length > 0 && ((progress.open || 0) >= ms.length || ms.every(m => progress.done[m.id])); }
  /** The ninth mission is over and its end has not been seen to the end: it waits, however often he is called away. */
  endingOwed() { const m = this.missions()[8]; return !!(m && progress.done[m.id] && !Camp.lampOut()); }
  /** The one door to the ending. */
  openEnding() { if (!this.endingOwed()) return false; this.end(); this.unlock(); this.fullscreen(); Camp.cut(this.screens, () => this.toTitle()); return true; }
  /** What the cards before a mission write is decided on paper; everything else a mission decides counts only when it is won. */
  cardFlags(m) { return new Set((m.open || []).flatMap(c => (c && c.sign ? ['signed'] : c && c.ask ? [c.ask.id, ...c.ask.options.map(o => o.id || o)] : []))); }
  /** The decisions of earlier missions. Its own of last time are not given back to a mission. */
  carried(m) { const own = this.cardFlags(m), F = { ...progress.flags }; for (const k of m.keepFlags || []) if (!own.has(k)) delete F[k]; return F; }
  mText(m, f, quiet) { const v = m[f], k = [v, `story.${m.id}.${f}`].find(x => typeof x === 'string' && has(x)); return k ? t(k) : quiet ? '' : typeof v === 'string' ? v : ''; }
  /** In words, once a match; `ever`: once and never again. */
  sayOnce(k, text, ever) { if (!this.said || this.said.has(k)) return; this.said.add(k); if (!settings.hints || (ever && progress.known[k])) return; if (ever) this.know(k); this.radioQ.push({ who: '', text }); }
  standSeen(owner, n) { const mine = owner === this.session.me; this.sayOnce(mine ? 'standMine' : 'standFoe', t((this.tide() ? 'tide.' : 'hud.') + (mine ? 'standMine' : 'standFoe'), { n }), true); }
  cutSeen() { this.sayOnce('cutHow', t('hud.cutHow')); }
  who(k) { return has('story.who.' + k) ? t('story.who.' + k) : has(k) ? t(k) : ''; }
  cardsOf(m, kind) { const F = progress.flags, L = Array.isArray(m[kind]) ? m[kind].slice() : []; if (!L.length) for (let i = 1; has(`story.${m.id}.${kind}${i}`); i++) L.push(`story.${m.id}.${kind}${i}`); return L.filter(c => typeof c === 'string' || ((!c.if || F[c.if]) && (!c.ifNot || !F[c.ifNot]))); }
  oneWayDays(v) { return v.oneWayDays ?? Math.round(v.oneWay * DAY); }
  goalList() { const s = this.session, M = s.cfg.mission, F = s.flags; return ((s.view.mission || {}).goals || []).filter(g => { const d = (M.goals || []).find(x => x.id === g.id); return g.done || !d || !d.from || F[d.from]; }).map(g => { const k = [g.key, g.text, `story.${M.id}.goal_${g.id}`, `story.${M.id}.goals.${g.id}`].find(k => k && has(k)); return { id: g.id, done: g.done, text: k ? t(k) : g.text || g.id }; }); }
  /** No door in this match, so nothing to show about one. */
  /** Is there a role of the last star in this match? The one switch for its mark, its rule and its words: if the rules stop giving view.lastStar, all of it is gone. */
  lastStar() { const s = this.session; return !s.cfg.mission && s.view.lastStar !== undefined && !this.noDoor(); }
  /** The tide of a skirmish (view.tide) or null: the one switch for everything of it on the screen. With it the closing decides nothing, and nothing in play speaks of it. */
  tide() { const s = this.session; return (s && !s.cfg.mission && s.view.tide) || null; }
  noDoor() { if (this.tide()) return true; const s = this.session, M = s.cfg.mission; return (s.cfg.options || {}).door === false || !!(M && ((M.hide || []).includes('sum') || (M.options || {}).door === false)); }

  /** One renderer for the title and every match. */
  ensureRenderer() { return (this.rp ||= makeRenderer($('gl'), { quality: this.perf.tier }).then(R => { this.r = R.r; this.plain = status.render === 'plain'; this.perf.apply(); this.perf.grace(4000); if (R.lite) this.liteNote = true; this.r.resize(this.W, this.H); return this.r; })); }
  /** The renderer's title shot runs under the menu once it is ready. onUp fires after its first picture. Returns a stop function. */
  titleShot(onUp) {
    let on = true, last = 0, up = false; const loop = n => { if (!on || this.session) return; requestAnimationFrame(loop); if (document.hidden) { last = 0; return; } try { this.perf.frame(n); this.r.title(last ? Math.min(0.1, (n - last) / 1000) : 0.016, { skip: !!this.titleSeen }); last = n; if (!up && this.lit()) { up = true; this.veil(false); onUp(); } } catch (e) { on = false; console.warn('[so] title', e); } };
    this.ensureRenderer().then(r => { if (on && r.title && r.titleReady !== false) requestAnimationFrame(loop); }).catch(e => console.warn('[so] title', e)); return () => { on = false; this.titleSeen = true; };
  }
  /** Is there a picture yet? A black title must never replace ours. */
  lit(min = 0) { const c = this.litC ||= Object.assign(document.createElement('canvas'), { width: 24, height: 12 }), g = c.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 24, 12); g.drawImage($('gl'), 0, 0, 24, 12); const d = g.getImageData(0, 0, 24, 12).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) n++; return n > min; }

  // ---------------------------------------------------------------- starting and ending
  mapFor(n) { const M = this.m.maps, L = (M.SKIRMISH_MAPS || []).map(m => (typeof m === 'string' ? { id: m, ...(M.getMap ? M.getMap(m) : {}) } : m)); return (L.find(m => m.seats === n) || {}).id || (n > 2 ? 'three' : 'pair'); }
  startSkirmish() { const S = progress.setup; return this.start({ me: S.me, foes: S.foes.slice(), level: S.level }); }
  startLesson(i) { i = Math.max(0, Math.min(LESSONS.length - 1, i | 0)); const L = LESSONS[i], on = Q.has('tide') || (this.m.data.TIDE || {}).on; return this.start({ me: L.me, foes: L.foes, level: L.level, options: on && L.tide !== undefined ? { ...L.options, tide: L.tide } : on && Q.has('tide') ? { ...L.options, tide: 1 } : L.options /* a lesson never switches the tide on by itself */, dull: L.dull, lesson: i }); }
  startMission(m) { const anew = m === this.missions()[0] && Camp.lampOut(); /* the campaign begins again; what he has is only put away once the first mission is won (finish) */ const go = () => this.start({ mission: m, level: m.level || 1, carry: { ...(progress.carry || {}), flags: anew ? {} : this.carried(m) } }), c = Q.has('nocards') ? [] : this.cardsOf(m, 'open'); this.unlock(); this.fullscreen(); if (!c.length) return go(); this.end(); this.ensureRenderer().catch(() => {}); this.screens.show('cards', { cards: c, m, then: go }); }
  restart() { return this.start({ ...this.cfg, seed: undefined }); }
  /** Put him back into the match he was called away from: it is played again to that moment, then it waits, paused. */
  async rejoin(K) { const c = { ...K.cfg }; if (c.mission) { c.mission = this.missions().find(m => m.id === c.mission); if (!c.mission) return this.lostMatch(); } trying(K); await this.start(c, K); }
  lostMatch() { forget(); this.end(); this.screens.show('title'); this.notice(t('app.lost')); }
  /** One line over everything; a tap puts it away (or does what it says). */
  notice(text, go) { const f = $('fatal'); f.hidden = !text; f.textContent = text || ''; f.onclick = () => { f.hidden = true; go && go(); }; }
  async start(cfg, K) {
    if (this.starting) return; this.starting = true; if (!K || (navigator.userActivation && navigator.userActivation.isActive)) { this.fullscreen(); this.unlock(); } this.end(); if (!K) forget();
    try {
      this.cfg = { ...cfg, seed: cfg.seed ?? (Q.has('seed') ? Number(Q.get('seed')) : (Date.now() ^ (Math.random() * 1e9)) >>> 0) }; if (!cfg.mission) this.cfg.map = cfg.map || this.mapFor(1 + cfg.foes.length); await Promise.all([this.ensureRenderer(), deckReady([cfg.mission ? 'man' : cfg.me])]); /* the steel is there before the match, not after it */
      const s = new Session({ mods: this.m, cfg: this.cfg }); if (K) { this.screens.show('joining'); if (!(await replay(s, K, k => this.screens.joined(k)))) { console.warn('[so] the kept match came out different, tick', s.view.tick, 'of', K.tick); this.starting = false; return this.lostMatch(); } }
      this.session = s; if (!this.cfg.watch) hold(); this.colors = s.colours; this.stage.style.setProperty('--mine', FCOL[s.faction]);
      if (this.r.setGame) this.r.setGame((this.m.maps.getMap && typeof this.cfg.map === 'string' && this.m.maps.getMap(this.cfg.map)) || s.game.map || null, { me: s.me, players: s.players, factions: s.players.map(p => p.faction), seed: this.cfg.seed, mission: this.cfg.mission || null }); this.perf.grace(4000);
      this.screens.show(null); this.radioQ = []; this.radioUp = 0; this.doneAt = 0; this.fired = this.dropTold = false; this.scraps = []; this.scrapAt = 0; this.apart = new Set(); this.said = new Set(); this.lookBack = null; this.input = new Input(this); this.hud = new Hud(this, $('hud')); this.overlay = new Overlay(this, $('ov')); this.teach = new Teach(this, progress.known); if (K && K.teach) { this.teach.steps = K.teach[0]; this.teach.done = new Set(K.teach[1]); } if (K && K.waits) this.input.waits = new Map(K.waits); this.resize(); s.onTick = v => this.onTick(v);
      this.homeView(s); if (K && K.cam) { const c = this.r.camera; c.zoom = K.cam[2]; c.jumpTo(K.cam[0], K.cam[1], true); } if (!K) { progress.matches++; saveProgress(); } if (this.liteNote) { this.liteNote = false; this.toast(t('app.lite')); } this.mood(0); this.wake(); this.keptAt = performance.now(); if (K || document.hidden) this.togglePause(true); this.light();
    } catch (e) { console.error('[so] start', e); if (K) { this.starting = false; return this.lostMatch(); } this.end(); this.screens.show('title'); $('fatal').hidden = false; $('fatal').textContent = t('app.fail'); $('fatal').onclick = () => location.reload(); }
    this.starting = false;
  }
  /** The opening view: home and the first stars lie in the window between the plates, nothing useful under a button. */
  homeView(s) {
    const c = s.core() || s.mine()[0] || { x: 0, y: 0 }, z = this.r.camera, d = o => Math.hypot(o.x - c.x, o.y - c.y), L = [c, ...s.mine().slice(0, 6), ...s.view.stars.filter(o => o.state === 'free').sort((a, b) => d(a) - d(b)).slice(0, 3)]; L.push(...s.view.squads.filter(q => s.cfg.mission && q.visible !== false && !s.own(q) && d(q) < 26 * 256).slice(0, 4)); /* others near him are in the first picture, too */ z.zoom = 1; z.jumpTo(c.x * 0.78, c.y * 0.78, true); const win = this.hud && this.hud.L ? { ...this.hud.L.free, y0: this.hud.L.free.y0 + 26 } : { x0: 150, x1: this.W - (s.faction === 'man' ? 262 : 215), y0: 88, y1: this.H - (s.faction === 'fall' ? 78 : 44) }, S = new Set(s.mine());
    for (let i = 0; i < 6; i++) { const P = L.map(o => this.r.worldToScreen(o.x, o.y)), X = P.map(p => p.x), Y = P.flatMap((p, i) => (S.has(L[i]) ? [p.y, p.y - 38] : [p.y])) /* a squad is held by its emblem, above it */, x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = Math.min(1, (win.x1 - win.x0) / Math.max(1, x1 - x0), (win.y1 - win.y0) / Math.max(1, y1 - y0)); if (k < 0.98) { z.zoom = Math.max(0.6, z.zoom * k); z.update && z.update(); continue; } this.r.camera.panBy((win.x0 + win.x1) / 2 - (x0 + x1) / 2, (win.y0 + win.y1) / 2 - (y0 + y1) / 2); }
  }
  end() { stayAwake(false); if (this.hud) this.hud.leave(); this.glLost = 0; if (this.input) this.input.dispose(); this.input = null; this.session = null; this.teach = null; this.radioQ = []; const H = $('hud'); H.hidden = true; H.replaceChildren(); if (this.overlay) this.overlay.clear(); }
  toTitle() { if (this.session) forget(); this.end(); this.scene('title'); this.screens.show('title'); }
  /** From the black at the end until something new has been drawn, nothing of the battle may be seen again: its canvases are out of sight, not only covered. */
  veil(on) { this.veiled = on; this.stage.classList.toggle('veiled', on); }
  /** The phone may sleep over a menu, not over a match, a film or the ending. */
  light() { const s = this.session; stayAwake(s ? !s.paused : !!this.hush || ['cards', 'ending', 'outside'].includes(this.screens.cur)); }
  /** Back: one step out. */
  back() {
    const s = this.session, S = this.screens, c = S.cur; if (this.starting) return; this.sound('back');
    if (s) { if (s.over()) return; if (c === 'quit' || c === 'options') return S.show('pause'); return this.togglePause(); }
    if (c === 'options' && S.arg === 'pause') return S.show('title'); if (c === 'cards' || c === 'recordScreen') { this.scene('title'); return S.show('campaign'); } if (c === 'outside' && S.arg) return S.arg.then(); this.toTitle();
  }
  togglePause(on) { const s = this.session; if (!s || s.over()) return; on = on ?? !s.paused; if (on === s.paused) return; if (!on && this.r.lost) return this.sound('deny'); /* no picture: not played on in the dark */ this.sound(on ? 'close' : 'open'); s.paused = on; this.input.abort(); if (on) this.pausedAt = performance.now(); else { const d = performance.now() - (this.pausedAt || performance.now()); if (this.radioUp) this.radioUp += d; if (this.teach) { this.teach.at += d; if (this.teach.cap) { this.teach.cap.at += d; this.teach.cap.until += d; } } } // what was being said goes on where it stopped
    if (on) { this.audio && this.audio.suspend(); this.screens.show('pause'); keep(this); } else { this.audio && this.audio.resume(); this.screens.show(null); this.last = 0; this.perf.grace(4000); this.fullscreen(); } this.light(); }
  mood(x) { const s = this.session; try { this.audio && this.audio.setMood && this.audio.setMood({ intensity: x, faction: s.faction }); } catch (e) { console.warn('[so] audio', e); } }

  onTick(v) {
    const s = this.session, me = s.me, O = this.overlay; if (this.input && s.live) this.input.tick(); const col = FCOL[s.faction], fs = p => t('faction.' + s.players[p].faction + '.short'), heard = e => mine(e) && !(e.type === 'cutOff' && e.left) /* left behind on purpose: no loss */, mine = e => !OWN_ONLY.has(e.type) || e.owner === undefined || e.owner === me /* a foreign core that slips, a foreign thought that comes home: no alarm for me */; try { this.audio && this.audio.onEvents((v.events || []).filter(heard), v, this.tide() && this.r.beat ? Object.assign(Object.create(this.r.camera), { beat: this.r.beat(me) }) /* the home beats once, for eye and ear */ : this.r.camera); } catch (e) { if (!this.audioErr) console.warn('[so] audio', e); this.audioErr = true; }
    { const L = this.scraps.filter(q => q.at <= v.tick); if (L.length && v.tick >= this.scrapAt) { this.scrapAt = v.tick + 20; this.scraps = this.scraps.filter(q => q.at > v.tick); this.hud.gain(L.reduce((a, q) => a + q.n, 0)); } } /* at most once a second, all in one figure */
    if (v.tide && v.tick >= 20 && s.cfg.lesson === undefined && this.tide()) { if (Object.keys(progress.done).length) this.sayOnce('tideCampaign', t('tide.fromCampaign'), true); else this.sayOnce('tideRule', t(s.players.length > 2 ? 'tide.rule3' : 'tide.rule'), true); }
    if (v.tide && v.tide.on && v.tick % 20 === 0 && s.live && !v.me.out && v.me.bind && !v.me.bind.star && v.me.pulled.some(o => o.boundAt > v.tick && s.can({ type: 'bind', star: o.id }).ok && (s.sim('bindInfo', v, o.id) || {}).mine >= 20 /* said when it is worth something */)) this.sayOnce('bind', t('tide.bindHow'), true);
    if (v.lastStar && s.cfg.lesson === undefined && this.lastStar()) this.sayOnce('lastStar', t('sum.lastRule'), true);
    if (v.tick % 20 === 0) this.mood(Math.min(1, s.mine().filter(q => q.state === 'fight').length * 0.45));
    for (const e of (v.events || []).filter(mine)) switch (e.type) {
      case 'standing': if (s.mine().some(q => q.id === e.squad)) O.word(e.x, e.y, t('then.' + e.then), col); break;
      case 'shot': if (e.owner === me || s.mine().some(q => q.id === e.target)) this.fired = true; break;
      case 'land': if (e.owner === me && this.teach) this.teach.landed(e); if (e.owner === me && e.together > 1) this.know('together'), O.word(e.x, e.y, t('hud.together', { n: e.together }), '#fff'); break;
      case 'willDone': if (e.n) O.word(e.x, e.y, '×' + e.n, FCOL.slow); break;
      case 'tide': if (this.tide()) this.radioQ.unshift({ who: '', text: t('tide.starts') }); break;
      case 'roomUp': if (e.owner === me) { O.word(e.x, e.y, t('room.got', { n: e.step }), col); this.sound('confirm'); } break;
      case 'starWind': O.wind(e, v.tick); break;
      case 'starBound': if (this.tide()) O.word(e.x, e.y, t('tide.bound'), s.colours[e.owner]); break;
      case 'starIn': if (e.owner === me && this.tide() && v.tide.settle && s.cfg.lesson === undefined) this.sayOnce('loose', t('tide.looseHow'), true); if (e.owner === me) this.know('in'); if (e.owner !== me && s.cfg.mission) this.toast(t('hud.hauled')); if (e.owner === me) O.word(e.x, e.y, '+' + Math.round(e.mass * 20), '#ffd9b0'); break;
      case 'hookOn': if (e.owner === me) this.toast(t('hud.hookOn')); break;
      case 'gripLow': case 'cutOff': case 'tookBack': if (e.type === 'cutOff') { this.apart.add(e.squad); if (!e.left) this.sayOnce('strayHow', t('hud.strayHow')); } if (e.type === 'tookBack') this.apart.delete(e.squad); this.toast(t('hud.' + (e.left ? 'leftBehind' : e.type))); break;
      case 'recalled': if (s.mine().some(q => q.id === e.squad)) { O.word(e.x, e.y, t(e.late ? 'hud.tooLate' : 'hud.recalled'), e.late ? '#ffb27a' : col); if (e.late) this.toast(t('hud.tooLateLong')); } break;
      case 'relayIn': if (e.n > 1 && e.spread <= 20) O.word(e.x, e.y, t('hud.together', { n: e.n }), '#fff'); if (this.teach) this.teach.relayIn(e); break;
      case 'pledge': if (e.owner !== me) this.toast(t('pledge.foe', { f: fs(e.owner) })); break; case 'road': this.toast(t('pledge.took')); break;
      case 'unwilled': if (e.late > 0) this.toast(t('hud.unwilled', { n: e.late })); break;
      case 'oneTooMany': if (has('story.tooMany.' + s.faction)) this.radioQ.push({ who: this.who({ man: 'ruta', slow: 'largo', fall: 'plumb' }[s.faction]), text: t('story.tooMany.' + s.faction) }); break;
      case 'stand': O.stoodUp.add(e.owner); if (e.owner === me && e.kept > 0 && has('story.standKept')) this.radioQ.unshift({ who: '', text: t('story.standKept') }); this.toast(e.owner === me ? t('hud.stood') : t('hud.stoodFoe', { f: fs(e.owner) })); break;
      case 'starTorn': if (e.owner === me) this.toast(t('hud.torn', { m: e.mass })); break;
      case 'reward': if (e.why === 'drop') { if (!this.dropTold && has('story.drop.' + s.faction)) { this.dropTold = true; this.radioQ.push({ who: this.who({ man: 'feng', slow: 'largo', fall: 'plumb' }[s.faction]), text: t('story.drop.' + s.faction) }); } const c = s.core(); if (c && e.amount) this.scraps.push({ n: e.amount, at: v.tick + 20 * Math.max(1.6, Math.min(6, Math.hypot(e.x - c.x, e.y - c.y) / C / 7)) }); break; } /* scraps for the third drift home (js/render/battle.js, `haul`): told at the stores when they are there */ if (e.amount) O.word(e.x, e.y, '+' + Math.round(e.amount), '#ffd9b0'); break;
      case 'coreOut': if (s.over() && !this.input.ptrs.size) this.jump({ x: e.x, y: e.y }); /* the last core falls: look at it */ if (e.owner === me) this.hud.outHow = e.how; (this.hud.hows ||= {})[e.owner] = e.how; if (e.owner === me) this.toast(t(!this.tide() ? 'hud.outYou' : e.how === 'left' ? 'tide.loseLeft' : 'tide.tornYou')) /* his own may have gone first on his screen only: no verdict before the result; the hud holds this line until then */; else this.hud.fell(t(!this.tide() ? (e.how === 'left' ? 'hud.outLeft' : 'hud.outFoe') : e.how === 'left' ? 'tide.foeLeft' : e.how === 'torn' ? 'tide.foeTorn' : 'hud.outFoe', { f: fs(e.owner) }), { x: e.x, y: e.y }, s.colours[e.owner]); break;
      case 'rejected': if ((e.p === undefined || e.p === me) && e.reason) this.toast(t('reason.' + e.reason)); break;
      case 'missionEvent': this.line(e); break; case 'goalDone': this.sound('confirm'); break;
    }
  }
  /** Masses in the mission of the big sum are counted as the sum is: in English in tenths. */
  mass(m) { const s = this.session, M = s && s.cfg.mission; return M && (M.hud || []).includes('bigsum') && has('story.m8.n994') && t('story.m8.n994').startsWith('99.4') ? (m / 10).toFixed(1) : m; }
  line(e) { if (e.key === 'story.m9.gone') { this.radioQ = []; this.radioUp = 0; e = { ...e, ms: 30000 }; } /* the last answer waits for nobody, and stays to the end */ const k = e.key || e.line || e.text, V = e.vars && Object.fromEntries(Object.entries(e.vars).map(([n, x]) => [n, typeof x === 'string' && x.includes('.') && has(x) ? t(x) : x])); /* a value may be a word of the dictionary */ if (k && e.kind === 'caption') return void this.radioQ.push({ cap: { ...(e.vars || {}), ...(e.vars && e.vars.then && !e.vars.to && e.x !== undefined ? { to: `at:${e.x},${e.y}` } : {}) }, text: t(k, V), ms: e.ms }); if (k) this.radioQ.push({ who: e.who ? this.who(e.who) : '', text: t(k, V), ms: e.ms, letter: e.kind === 'letter', look: e.look && e.x !== undefined ? { x: e.x, y: e.y } : null }); }
  radio(now) { if (this.radioUp && now < this.radioUp) return; if (this.radioQ[0] && this.radioQ[0].cap && this.input.ptrs.size) return; /* a hint waits until no finger is down */ const q = this.radioQ.shift(); if (q && q.cap) { this.hud.radio(null, null); this.teach.caption(q.text, q.cap, q.ms); this.radioUp = now + Math.min(q.ms || 5500, 5500); return; } if (q) { this.hud.radio(q.who, q.text, q.letter); this.radioUp = now + (q.ms ? Math.max(2400, q.ms) : Math.max(3200, q.text.length * (settings.lang === 'zh' ? 230 : 75))); if (q.look && !this.input.ptrs.size && now - (this.movedAt || 0) > 4000) { const c = this.r.camera; this.lookBack ||= { x: c.x, y: c.y }; this.lookAt = now; this.jump(q.look); } } else if (this.radioUp) { this.radioUp = 0; this.hud.radio(null, null); } }

  /** The page goes out of sight, perhaps for good: what is decided is written down now, what is not is kept. */
  away() { if (this.input) this.input.abort(); const s = this.session; if (s && s.over()) { try { this.finish(); } catch (e) { console.warn('[so] finish', e); } } else if (s) { this.togglePause(true); keep(this); } this.audio && this.audio.suspend(); }
  finish() {
    const s = this.session, r = s.view.result, M = s.cfg.mission, last = isEnding(M, M && this.missionNo(M), r), team = s.players[s.me].team, won = r.winner === s.me || (r.winner >= 0 && team !== undefined && (s.players[r.winner] || {}).team === team); 
    forget(); if (M && won && M === this.missions()[0] && Camp.lampOut()) Camp.newCampaign(this.missions()); if (M && won) { const card = this.cardFlags(M); for (const k of M.keepFlags || []) if (s.flags[k] !== undefined) progress.flags[k] = s.flags[k]; else if (!card.has(k)) delete progress.flags[k]; progress.done[M.id] = 1; if (last) delete progress.flags.lampOut; if (r.carry) (progress.carry ||= {})[M.id] = r.carry; } if (s.cfg.lesson !== undefined && (won || r.reason === 'noRecord' || r.reason === 'draw' || s.cfg.lesson > 0)) progress.lesson = Math.max(progress.lesson, s.cfg.lesson + 1); saveProgress();
    let redo = null; if (M && !won) { const T = redoFrom(M.again, s.view.tick, this.redone && this.redone.id === M.id ? this.redone : null); this.redone = { id: M.id, tick: T, loss: s.view.tick }; if (T) redo = { cfg: this.cfg, tick: T, log: s.log.filter(q => q[0] + (q[2] || 0) < T) }; /* an order still on its way at that moment is not given again: he may want another */ }
    const R = { redo, result: r, me: s.me, players: s.players, colours: s.colours, ticks: s.view.tick, lesson: s.cfg.lesson, flags: { ...progress.flags, ...s.flags }, left: s.view.players[s.me] && s.view.players[s.me].left, mission: M, won, reason: r.why || r.reason }; this.lastResult = R; if (!last && (r.reason !== 'draw' || r.tipper === s.me)) this.scene(won ? 'win' : 'lose'); /* a draw has begun its own at gameOver */ this.end();
    if (!M) return this.screens.show('result', R); const c = won && !Q.has('nocards') ? this.cardsOf(M, 'close') : [], after = () => this.screens.show('epilogue', R); if (last && this.openEnding()) return; if (c.length) this.screens.show('cards', { cards: c, m: M, then: after }); else after();
  }

  /** What the finger is doing, for the 3D picture: which rings to draw and which to dim. */
  asked() { const A = this.input.aim, on = !!(A && A.pt); return { select: this.input.ring ? [] : this.input.sel, drag: on && A.kind === 'order', wheel: !!(A && A.wheel), star: !A || !A.star ? null : A.star.id ?? (A.kind === 'pull' ? A.star : null) }; }

  // ---------------------------------------------------------------- frame loop
  wake() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(n => this.frame(n)); } }
  frame(now) {
    this.raf = 0; const s = this.session; if (!s) return; this.raf = requestAnimationFrame(n => this.frame(n)); const dt = this.last ? Math.min(250, now - this.last) : 16; this.last = now; if (!s.paused) this.perf.frame(now);
    if (this.r.lost) { if (!this.glLost) { this.glLost = now; this.togglePause(true); } else if (this.glLost > 0 && now - this.glLost > 5000) { this.glLost = -1; keep(this); this.notice(t('app.gl'), () => location.reload()); } } else if (this.glLost) { if (this.glLost < 0) this.notice(''); this.glLost = 0; }
    if (now - this.keptAt > 15000 && !s.paused) { this.keptAt = now; keep(this); }
    try {
      if (s.paused && (this.still = (this.still || 0) + 1) % 10) return this.input.frame(dt); // a paused picture does not change
      const alpha = s.advance(dt); if (this.follow) { const f = this.follow, u = Math.min(1, (performance.now() - f.t) / 240), k = 1 - (1 - u) ** 3; this.r.camera.jumpTo(f.fx + (f.x - f.fx) * k, f.fy + (f.y - f.fy) * k, true); if (u >= 1) this.follow = null; }
      this.input.frame(dt); this.r.frame({ view: s.view, prevView: s.prev, alpha, dt: s.paused ? 0 : dt * s.speed / 1000, real: dt / 1000, ...(settings.calm ? { calm: true } : {}), preview: this.asked(), camera: this.r.camera, colors: this.colors, selected: this.input.sel, me: s.me, badges: false }); this.overlay.frame({ alpha, now }); this.hud.update(now); if (this.veiled) this.veil(false); if (!s.paused) { if (this.lookBack && (this.movedAt || 0) > this.lookAt) this.lookBack = null; if (this.lookBack && now > this.lookAt + 6000 && !this.radioUp) { this.jump(this.lookBack, true); this.lookBack = null; } /* shown something far away, and touched nothing: back to his own */ this.radio(now); this.teach.frame(now); }
      if (s.over()) { this.doneAt ||= now; if (now - this.doneAt > (isEnding(s.cfg.mission, s.cfg.mission && this.missionNo(s.cfg.mission), s.view.result) ? 0 : s.cfg.mission ? 1600 : this.tide() ? 3400 /* the home that breaks is seen to break */ : 2600)) this.finish(); } this.errs = 0;
    } catch (e) { if (!this.errs) console.error('[so] frame', e); this.errs = (this.errs || 0) + 1; if (this.errs > 40) { this.errs = 0; this.end(); this.screens.show('title'); $('fatal').hidden = false; $('fatal').textContent = t('app.broke'); $('fatal').onclick = () => { $('fatal').hidden = true; }; } }
  }
}

async function boot() {
  const app = new App(); window.__so = { app, status, settings, progress }; setLang(settings.lang); document.title = t('app.name'); app.resize();
  for (const ev of ['resize', 'orientationchange']) addEventListener(ev, () => app.resize()); document.addEventListener('fullscreenchange', () => setTimeout(() => app.resize(), 60));
  addEventListener('pagehide', () => app.away()); document.addEventListener('visibilitychange', () => { if (document.hidden) app.away(); else { if (app.input) app.input.abort(); app.perf.grace(5000); if (!app.session && !app.hush) app.audio && app.audio.resume(); } }); // coming back from a dark screen, slow frames mean nothing
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault()); addEventListener('pointerdown', () => app.unlock(), { capture: true }); reliableTaps($('stage'), id => app.tips.used.has(id)); setupBack(app);
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b) { const at = performance.now(); setTimeout(() => { if (!(app.sndAt >= at - 90)) app.sound('tap'); }, 0); } }, true); // no button is ever mute
  app.m = await loadModules(); window.__soUp = true; $('fatal').hidden = true; /* a slow start is a start */ preloadRenderer(); setupWorker(app);
  if (Q.has('mission')) { const m = app.missions().find(x => x.id === Q.get('mission')) || app.missions()[Number(Q.get('mission')) - 1]; if (m) return app.startMission(m); }
  if (Q.has('lesson')) return app.startLesson(Number(Q.get('lesson')) || 0);
  if (Q.has('skirmish')) { const p = Q.get('skirmish').split(','), f = p.filter(x => ['man', 'slow', 'fall'].includes(x)); return app.start({ me: f[0] || 'man', foes: f.length > 1 ? f.slice(1) : ['slow'], level: Number(p[p.length - 1]) || 1, watch: Q.has('watch'), options: { ...(Q.has('nodoor') ? { door: false } : {}), ...(Q.has('tide') ? { tide: 1 } : {}) } }); }
  const K = kept(); if (fresh(K) && !Q.has('title')) return app.rejoin(K);
  app.screens.show('title');
}
boot();
