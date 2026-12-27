// The replay theatre: a finished match on the real renderer, with a clock to pull on, a camera that knows where to look, and three pairs of eyes.
import { t, getLang } from './i18n.js';
import { h, icon, txt, cls, sty } from './dom.js';
import { FCOL, COL, FONT } from './theme.js';
import { mmss } from './geom.js';
import { path2d } from './icons.js';
import { Overlay, strikesOf } from './overlay.js';
import { Replay, pickMarks } from './replay.js';
import { Director } from './director.js';
import { progress, saveProgress } from './settings.js';
import { moon } from './screens.js';
const C = 256, SPEEDS = [1, 2, 4, 8], CALM = new Set(['gameOver', 'linkLost', 'linkBack', 'wavering', 'minersAttacked', 'orderSent', 'orderHere', 'flagLost', 'flagSet']);

/** On top of the 3D view: countdowns of flares, who runs, and where the second flag flies. */
class Marks extends Overlay {
  draw({ rep, r, alpha, cols, both }) {
    const g = this.g, v = rep.view, w = (x, y) => r.worldToScreen(x, y); this.clear(); g.setTransform(this.d, 0, 0, this.d, 0, 0); this.w = w; this.r = r; this.nat = r.native || {};
    const at = q => { const p = w(q.x, q.y); if (p.x < 0 || p.x > this.W || p.y < 0 || p.y > this.H) return null; return (r.badgeAt && r.badgeAt(q.id)) || { x: p.x, y: p.y - 34 }; };
    if (both) { // each ring of light in the colour of whoever spoke
      const now = v.tick + alpha; for (const o of v.orders) { if (o.boat) { const u = Math.max(0, Math.min(1, (now - o.t0) / Math.max(1, o.t1 - o.t0))), p = w(o.x0 + (o.x1 - o.x0) * u, o.y0 + (o.y1 - o.y0) * u); g.fillStyle = cols[o.owner]; g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.fill(); continue; } const q = v.squads.find(s => s.id === o.squad), k = (now - o.t0) / Math.max(1, o.t1 - o.t0), R = k < 1 && q ? Math.max(C, Math.hypot(q.x - o.x0, q.y - o.y0)) * k + C / 4 : 0; if (R > C / 4) { g.globalAlpha = 0.85; this.circle(o.x0, o.y0, R, cols[o.owner], null, null, 1.75); g.globalAlpha = 1; } } }
    if (v.flagB) { const f = v.flagB, q = f.squad && v.squads.find(s => s.id === f.squad), p = q ? at(q) : w(f.x, f.y - 2 * C); if (p) { g.save(); g.translate(p.x + (q ? 13 : -9), p.y - (q ? 34 : 30)); g.scale(0.8, 0.8); g.lineJoin = 'round'; for (const [c, l] of [['rgba(4,6,12,.9)', 6], ['#fff', 2.4]]) { g.strokeStyle = c; g.lineWidth = l; g.stroke(path2d('flag')); } g.restore(); } }
    for (const q of v.squads) if (q.morale === 'rout' && q.visible !== false) { const p = at(q); if (p) this.label(t('hud.rout'), p.x, p.y - 32, { size: 12, bar: COL.bad }); }
    for (const k of strikesOf(v, rep.side < 0 ? 0 : rep.side)) { const left = (k.at - v.tick) / 20, p = w(k.x, k.y); if (left > 0 && p.x > 0 && p.x < this.W && p.y > 0 && p.y < this.H) this.label(String(Math.ceil(left)), p.x, p.y, { size: 20, bar: COL.lumen }); }
  }
}

export class Watch {
  constructor(app, demo, list) {
    this.app = app; this.demo = demo; this.list = list; this.own = !!demo.cmds; this.f = demo.players.map(p => p.faction); this.cols = this.f.map(f => FCOL[f]); this.speed = 1; this.paused = false; this.free = false; this.ptrs = new Map(); this.shown = undefined; this.dead = false; this.moments = demo.moments || []; this.dir = new Director(this.moments); this.root = this.build(); this.start();
  }
  name(p) { const n = t(`faction.${this.f[p]}.name`); return this.own && p === this.me ? `${n} (${t('watch.you')})` : n; }
  get me() { const i = this.demo.players.findIndex(p => p.controller === 'human'); return i < 0 ? 0 : i; }
  where() { return `replay ${this.demo.id} tick ${this.rep ? this.rep.tick : 0}`; }

  build() {
    const e = this.e = {}, a = this.app, b = (c, ic, label, go) => h('button.' + c, { type: 'button', 'aria-label': label, on: { click: go } }, ic && icon(ic, 22));
    const side = p => { const x = {}; e['s' + p] = x; return h('div.wsd.p' + p, null, moon(this.f[p]), h('div', null, h('b', { text: this.name(p) }), h('span', null, icon('lumen', 14), x.inc = h('i'), icon('army', 14), x.pow = h('i')))); };
    e.eyes = [-1, 0, 1].map(s => h('button.eye', { type: 'button', 'aria-label': s < 0 ? t('watch.all') : t('watch.only', { f: this.name(s) }), style: s < 0 ? null : `--ec:${this.cols[s]}`, on: { click: () => this.eyes(s) } }, s < 0 ? h('span', { text: t('watch.all') }) : moon(this.f[s])));
    e.pp = b('wb', 'pause', t('watch.pause'), () => this.pause()); e.sp = SPEEDS.map(s => h('button.spd', { type: 'button', 'aria-label': s + '×', text: s + '×', on: { click: () => this.setSpeed(s) } }));
    e.track = h('div.wtrack', { role: 'slider', tabindex: 0, 'aria-label': t('watch.bar') }, h('div.wrail', null, e.fill = h('i.wfill')), e.marks = h('div.wmarks'), e.thumb = h('i.wthumb'), e.bub = h('b.wbub', { hidden: true })); e.time = h('span.wtime');
    const T = e.track; T.addEventListener('pointerdown', ev => { if (this.drag || !this.rep) return; try { T.setPointerCapture(ev.pointerId); } catch { /* a test's finger */ } this.drag = { id: ev.pointerId, x0: a.toStage(ev).x, far: false }; this.pull(ev); }); T.addEventListener('pointermove', ev => { if (this.drag && this.drag.id === ev.pointerId) this.pull(ev); });
    const up = ok => ev => { const d = this.drag; if (!d || d.id !== ev.pointerId) return; this.drag = null; e.bub.hidden = true; if (ok) { a.sound('tap'); d.mark !== undefined ? this.goMoment(d.mark) : this.seek(d.t); } }; T.addEventListener('pointerup', up(true)); T.addEventListener('pointercancel', up(false));
    const pad = h('div.wpad'); this.gestures(pad);
    return h('div.wat' + (getLang() === 'en' ? '.en' : ''), { style: `--a:${this.cols[0]};--b:${this.cols[1]}` }, pad,
      h('div.wtop', null, b('wb', 'back', t('watch.back'), () => this.leave()), h('div.wread', null, side(0), h('div.wmid', null, e.clock = h('b'), e.tide = h('span')), side(1), h('div.wtug', null, e.tug = h('i'))), h('div.weyes', null, e.eyes)),
      e.note = h('div.wnote', { hidden: true }), e.cap = h('div.wcap', { hidden: true }), e.follow = h('button.wfollow', { type: 'button', hidden: true, on: { click: () => this.follow() } }, icon('film', 20), h('span', { text: t('watch.follow') })),
      e.busy = h('div.wbusy', { hidden: true }, e.busyT = h('span'), h('div', null, e.busyI = h('i'))), e.bar = h('div.wbar', null, e.pp, T, e.time, b('wb', 'skip', t('watch.next'), () => this.next()), h('div.wspeed', null, e.sp)), e.end = h('div.wend', { hidden: true }));
  }

  async start() {
    const a = this.app; try {
      const r = await a.ensureRenderer(); if (this.dead) return; this.r = r; const rep = this.rep = new Replay(this.demo); a.resize(); r.setGame(rep.game.map, { me: 0, players: this.demo.players, factions: this.f, seed: this.demo.seed }); a.perf.grace(4000);
      this.marks = new Marks(document.getElementById('ov')); this.setSpeed(1); this.eyes(-1, true); this.drawMarks(); this.lock();
      try { a.audio && a.audio.scene && a.audio.scene('match'); } catch (e) { console.warn('[so] audio', e); }
      this.onKey = e => { const k = { ' ': () => this.pause(), ArrowRight: () => this.seek(rep.tick + 200), ArrowLeft: () => this.seek(rep.tick - 200), n: () => this.next(), Escape: () => this.leave() }[e.key]; if (k) { e.preventDefault(); k(); } }; addEventListener('keydown', this.onKey); this.onVis = () => { if (document.hidden) this.pause(true); else this.lock(); }; document.addEventListener('visibilitychange', this.onVis);
      this.raf = requestAnimationFrame(n => this.frame(n));
    } catch (e) { console.error('[so] replay', e); if (!this.dead) { this.leave(); } }
  }
  /** Nobody touches the screen for ten minutes: keep it lit. */
  async lock() { try { if (!this.awake || this.awake.released) this.awake = await navigator.wakeLock.request('screen'); if (this.dead) this.awake.release(); } catch { /* then it dims as usual */ } }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); clearTimeout(this.noteT); if (this.onKey) removeEventListener('keydown', this.onKey); if (this.onVis) document.removeEventListener('visibilitychange', this.onVis); if (this.rep) this.rep.dispose(); if (this.marks) this.marks.clear(); if (this.awake) this.awake.release().catch(() => {}); if (this.app.watcher === this) this.app.watcher = null; }
  leave() { const a = this.app; a.screens.show('watch', this.list); try { a.audio && a.audio.scene && a.audio.scene('title'); } catch (e) { console.warn('[so] audio', e); } }
  resize() { if (this.marks) this.marks.resize(); }

  // ---------------------------------------------------------------- the controls
  pause(on = !this.paused) { if (!this.rep || on === this.paused) return; if (!on && this.ended) return this.seek(0); this.paused = on; this.e.pp.replaceChildren(icon(on ? 'play' : 'pause', 22)); this.e.pp.setAttribute('aria-label', t(on ? 'watch.play' : 'watch.pause')); }
  setSpeed(s) { this.speed = s; SPEEDS.forEach((x, i) => { cls(this.e.sp[i], 'on', x === s); this.e.sp[i].setAttribute('aria-pressed', String(x === s)); }); }
  eyes(s, quiet) { if (!this.rep) return; this.rep.setSide(s); this.e.eyes.forEach((b, i) => { cls(b, 'on', i - 1 === s); b.setAttribute('aria-pressed', String(i - 1 === s)); }); if (!quiet) this.note(s < 0 ? t('watch.allNote') : t('watch.only', { f: this.name(s) })); }
  note(s) { const n = this.e.note; n.textContent = s; n.hidden = false; clearTimeout(this.noteT); this.noteT = setTimeout(() => { n.hidden = true; }, 2600); }
  follow() { this.free = false; this.e.follow.hidden = true; const c = this.r.camera; this.dir.spot = null; this.dir.cam = { x: c.x, y: c.y, z: c.zoom }; }
  hold() { if (!this.rep || this.free) return; this.free = true; this.e.follow.hidden = false; }
  next() { if (!this.rep) return; const T = (this.rep.job ? this.rep.job.to : this.rep.tick) + 64, i = this.moments.findIndex(m => m.t > T); if (i >= 0) this.goMoment(i); else this.seek(this.rep.ticks - 100); }
  /** Three seconds before it, so that one sees it come. */
  goMoment(i) { this.follow(); this.seek(this.moments[i].t - 60); }
  seek(to) { if (!this.rep) return; if (this.ended) { this.ended = false; this.e.end.hidden = true; cls(this.root, 'done', false); this.pause(false); } this.rep.seek(to, () => { if (this.dead) return; this.r.setGame(this.rep.game.map); this.dir.cut(); this.app.perf.grace(1500); this.last = 0; }); this.app.perf.grace(1500); }
  pull(ev) {
    const d = this.drag, p = this.app.toStage(ev), R = this.app.rectOf(this.e.track), k = Math.max(0, Math.min(1, (p.x - R.x) / R.w)), T = this.rep.ticks; d.far ||= Math.abs(p.x - d.x0) > 10; d.t = Math.round(k * T); d.mark = undefined;
    if (!d.far) { let bd = 22; this.moments.forEach((m, i) => { const q = Math.abs(m.t / T * R.w - k * R.w); if (q < bd) { bd = q; d.mark = i; } }); } const at = d.mark === undefined ? d.t : this.moments[d.mark].t, b = this.e.bub; b.textContent = mmss(at / 20); b.hidden = false; sty(b, 'left', (at / T * 100).toFixed(2) + '%'); this.place(at);
  }
  place(tick) { const p = (Math.min(1, tick / this.rep.ticks) * 100).toFixed(2) + '%'; sty(this.e.thumb, 'left', p); sty(this.e.fill, 'width', p); }
  drawMarks() { this.e.marks.replaceChildren(...this.moments.map(m => h('i', { style: `left:${(m.t / this.rep.ticks * 100).toFixed(2)}%` }))); }
  gestures(el) {
    const P = this.ptrs, a = this.app, mid = () => { const [p, q] = [...P.values()]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)) }; }, zoom = (z, at) => { const c = this.r.camera, u = this.r.screenToWorld(at.x, at.y); c.zoom = Math.max(0.55, Math.min(2.2, z)); if (c.update) c.update(); const v = this.r.screenToWorld(at.x, at.y); c.jumpTo(c.x + u.x - v.x, c.y + u.y - v.y, true); };
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch { /* a test's finger */ } const p = a.toStage(e); P.set(e.pointerId, { ...p, x0: p.x, y0: p.y }); if (P.size === 2) this.pinch = mid(); });
    el.addEventListener('pointermove', e => { const o = P.get(e.pointerId); if (!o || !this.r || this.ended) return; const p = a.toStage(e), dx = p.x - o.x, dy = p.y - o.y; if (P.size === 1 && !this.free && Math.hypot(p.x - o.x0, p.y - o.y0) < 8) return; o.x = p.x; o.y = p.y; this.hold(); if (P.size === 1) this.r.camera.panBy(dx, dy); else if (P.size === 2 && this.pinch) { const m = mid(), w = this.pinch; this.r.camera.panBy(m.x - w.x, m.y - w.y); zoom(this.r.camera.zoom * m.d / w.d, m); this.pinch = m; } });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { P.delete(e.pointerId); this.pinch = P.size === 2 ? mid() : null; });
    el.addEventListener('wheel', e => { if (!this.r || this.ended) return; this.hold(); zoom(this.r.camera.zoom * (e.deltaY > 0 ? 0.9 : 1.11), a.toStage(e)); }, { passive: true });
  }

  // ---------------------------------------------------------------- one picture
  frame(now) {
    if (this.dead) return; this.raf = requestAnimationFrame(n => this.frame(n)); const dt = this.last ? Math.min(250, now - this.last) : 16, rep = this.rep, r = this.r; this.last = now; this.app.perf.frame(now);
    try {
      const was = rep.view, alpha = rep.advance(dt, this.speed, this.paused || !!this.drag || this.ended), v = rep.view, still = this.paused || !!rep.job;
      if (this.own && !this.moments.length && rep.end) { this.moments = this.dir.m = pickMarks(rep.marks); this.drawMarks(); }
      if (!this.free && !rep.job && !this.drag) this.dir.frame(rep, r.camera, this.speed, now, this.paused ? 0 : dt);
      r.frame({ view: v, prevView: rep.prev, alpha, dt: still ? 0 : dt, preview: { select: null, lines: [] }, camera: r.camera, colors: this.cols, selected: null, me: v.me.id });
      if (this.marks) this.marks.draw({ rep, r, alpha, cols: this.cols, both: rep.side < 0 }); if (v !== was && !rep.job) this.hear(v);
      this.hud(now); if (rep.over && !rep.job && !this.ended) this.finish(); this.errs = 0;
    } catch (e) { if (!this.errs) console.error('[so] replay frame', e); this.errs = (this.errs || 0) + 1; }
  }
  hear(v) {
    const a = this.app.audio; if (!a) return; const s = this.rep.side, fast = this.speed > 2, E = v.events.filter(e => (s < 0 ? !CALM.has(e.type) : e.type !== 'gameOver') && !(fast && /^(shot|hit)$/.test(e.type))), f = v.squads.filter(q => q.state === 'fight').length;
    try { a.onEvents(E, v, this.r.camera); if (now20(v.tick, this)) a.setMood({ intensity: Math.min(1, f * 0.22), tide: v.tide.phase, faction: this.f[Math.max(0, s)], slow: false, last: v.tick > 8400 }); } catch (e) { if (!this.audioErr) console.warn('[so] audio', e); this.audioErr = true; }
  }
  hud(now) {
    const e = this.e, rep = this.rep, J = rep.job, busy = !!J && now - J.t0 > 300 || !!rep.wait && !this.paused; if (e.busy.hidden === busy) e.busy.hidden = !busy; if (busy) { txt(e.busyT, t('watch.seek', { t: mmss((J ? J.to : rep.tick) / 20) })); sty(e.busyI, 'width', Math.round((J ? J.p : 0) * 100) + '%'); }
    if (!this.drag) this.place(J ? J.to : rep.tick); if (now - (this.hudAt || 0) < 100) return; this.hudAt = now; const v = rep.view; txt(e.clock, mmss(rep.tick / 20)); txt(e.time, mmss(rep.ticks / 20)); txt(e.tide, v.tide.live ? t('hud.' + v.tide.phase) : ''); cls(e.tide, 'ebb', v.tide.phase === 'ebb');
    if (J) return; const S = [rep.stats(0), rep.stats(1)]; S.forEach((s, p) => { const x = e['s' + p]; txt(x.inc, t('hud.perSec', { n: s.income.toFixed(1) })); txt(x.pow, s.power); }); sty(e.tug, 'width', (S[0].power / Math.max(1, S[0].power + S[1].power) * 100).toFixed(1) + '%');
    const m = this.ended ? null : this.dir.moment(rep.tick, this.speed), s = m && (m[getLang()] || m.zh); if (this.shown !== m) { this.shown = m; e.cap.hidden = !s; if (s) { e.cap.textContent = s; e.cap.style.animation = 'none'; void e.cap.offsetWidth; e.cap.style.animation = ''; } [...e.marks.children].forEach((x, i) => cls(x, 'on', this.moments[i] === m)); }
  }

  finish() {
    this.ended = true; this.paused = true; this.e.pp.replaceChildren(icon('play', 22)); this.shown = null; this.e.cap.hidden = true; const rep = this.rep, D = this.demo, r = rep.game.result || { winner: -1 }, sum = rep.sum(), W = r.winner, a = this.app;
    this.check = { ticks: rep.tick, sum, ok: sum === D.sum && rep.tick === D.ticks && W === D.winner }; if (!this.check.ok) console.warn(`[so] replay ${D.id} differs: tick ${rep.tick}/${D.ticks} winner ${W}/${D.winner} sum ${sum}/${D.sum}`);
    try { a.audio && a.audio.scene && a.audio.scene('win'); } catch (e) { console.warn('[so] audio', e); }
    const why = W >= 0 && ['core', 'drain'].includes(r.reason) ? t('watch.why' + r.reason, { f: this.name(1 - W) }) : '', cv = h('canvas'), S = a.screens, b = (c, k, go) => h('button.' + c, { type: 'button', on: { click: go } }, t(k));
    this.e.end.style.setProperty('--w', W >= 0 ? this.cols[W] : COL.dim); this.e.end.replaceChildren(h('div.wcard', null, h('div.whead', null, W >= 0 ? moon(this.f[W]) : null, h('div', null, h('h1', { text: W >= 0 ? t('watch.win', { f: this.name(W) }) : t('watch.draw') }), h('p', { text: [t('result.time', { t: mmss(rep.tick / 20) }), why].filter(Boolean).join(getLang() === 'zh' ? '，' : '. ') }))), cv,
      h('div.btns', null, b('go', 'watch.again', () => this.leave()), b('sec', 'watch.mine', () => this.play()), b('sec', 'watch.re', () => this.seek(0)))));
    this.e.end.hidden = false; cls(this.root, 'done', true); requestAnimationFrame(() => this.chart(cv));
  }
  /** Same ground, same two peoples; the player takes the first of them. */
  play() { const a = this.app, m = this.me; Object.assign(progress.setup, { me: this.f[m], foe: this.f[1 - m], map: this.demo.map }); saveProgress(); a.screens.show('setup'); try { a.audio && a.audio.scene && a.audio.scene('title'); } catch (e) { console.warn('[so] audio', e); } }
  chart(c) {
    const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1), S = this.rep.samples; if (!W || S.length < 2) return; c.width = W * d; c.height = H * d; const g = c.getContext('2d'); g.scale(d, d); const end = S[S.length - 1].tick, top = Math.max(300, ...S.map(s => Math.max(s.a, s.b))) * 1.1, X = k => k / end * W, Y = v => H - 18 - v / top * (H - 22);
    g.font = `12px ${FONT}`; g.fillStyle = COL.dim; g.textBaseline = 'alphabetic'; const st = end > 8000 ? 120 : 60; for (let m = st; m * 20 < end; m += st) { if (X(m * 20) > W - 20) break; g.globalAlpha = 0.22; g.fillRect(X(m * 20), 0, 1, H - 18); g.globalAlpha = 1; g.textAlign = 'center'; g.fillText(mmss(m), X(m * 20), H - 4); }
    ['a', 'b'].forEach((k, p) => { g.beginPath(); S.forEach((s, i) => (i ? g.lineTo(X(s.tick), Y(s[k])) : g.moveTo(X(s.tick), Y(s[k])))); g.lineJoin = 'round'; g.strokeStyle = this.cols[p]; g.lineWidth = 2.5; g.stroke(); g.lineTo(X(end), H - 18); g.lineTo(0, H - 18); g.closePath(); g.globalAlpha = 0.13; g.fillStyle = this.cols[p]; g.fill(); g.globalAlpha = 1; });
  }
}
const now20 = (k, o) => { const q = Math.floor(k / 20); if (o.mood === q) return false; o.mood = q; return true; };
