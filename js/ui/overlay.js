// The thin layer over the 3D picture: emblems, and everything a finger is doing. Drawn after the renderer, on its own canvas.
import { t, has } from './i18n.js';
import { path2d } from './icons.js';
import { C, dist, clamp, mmss, laterBy } from './geom.js';
import { FCOL, COL, FONT, rgba } from './theme.js';
import { WHEEL } from './input.js';
const TAU = Math.PI * 2, PET = [[0, -1], [1, 0], [0, 1], [-1, 0]], STATE = { winch: 'winch', hook: 'hook', back: 'back' };

export class Overlay {
  constructor(app, cv) { this.app = app; this.cv = cv; this.g = cv.getContext('2d'); this.badges = []; this.words = []; this.resize(); }
  resize() { const s = this.app.size(), d = Math.min(2, devicePixelRatio || 1); this.W = s.w; this.H = s.h; this.d = d; this.cv.width = Math.round(s.w * d); this.cv.height = Math.round(s.h * d); }
  clear() { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.cv.width, this.cv.height); this.badges = []; this.words = []; }
  p(x, y) { return this.app.r.worldToScreen(x, y); }
  /** A circle lying on the field, as the camera sees it. */
  ring(x, y, r, from = 0, to = 1) { const g = this.g, n = 48, a0 = -Math.PI / 2; g.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + (from + (to - from) * i / n) * TAU, q = this.p(x + Math.cos(a) * r, y + Math.sin(a) * r); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } }
  glyph(n, x, y, s, col, w = 2) { const g = this.g; g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.lineWidth = w * 24 / s; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.stroke(path2d(n)); g.restore(); }
  /** Words near the hand, on a dark plate. lines: [{s, size, col, w}] */
  say(x, y, lines) {
    const g = this.g, L = lines.filter(Boolean), F = l => `${l.w || 500} ${l.size || 15}px ${FONT}`; let w = 0, h = 12; for (const l of L) { g.font = F(l); w = Math.max(w, g.measureText(l.s).width); h += (l.size || 15) * 1.36; } w += 22;
    const x0 = clamp(x - w / 2, 34, this.W - w - 34), y0 = clamp(y - h, 54, this.H - h - 8); g.fillStyle = 'rgba(4,7,13,.74)'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + w, y0); g.lineTo(x0 + w, y0 + h - 8); g.lineTo(x0 + w - 8, y0 + h); g.lineTo(x0, y0 + h); g.closePath(); g.fill(); g.strokeStyle = rgba(this.mine, 0.45); g.lineWidth = 1; g.stroke();
    let yy = y0 + 6; g.textAlign = 'left'; g.textBaseline = 'middle'; for (const l of L) { const s = (l.size || 15) * 1.36; g.font = F(l); g.fillStyle = l.col || COL.paper; g.fillText(l.s, x0 + 11, yy + s / 2); yy += s; }
  }
  /** Where to write about the finger: above it, or below when it is near the top. */
  spot(pt, up = 58) { return pt.y > 150 ? { x: pt.x, y: pt.y - up } : { x: pt.x, y: pt.y + 128 }; }
  /** One word over a place: a standing order went off by itself, landings came together. */
  word(x, y, s, col) { this.words.push({ x, y, s, col, t: performance.now() }); if (this.words.length > 12) this.words.shift(); }

  frame({ alpha, now }) {
    const g = this.g, s = this.app.session, v = s.view, I = this.app.input; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.W, this.H); this.mine = FCOL[s.faction]; this.now = now; const old = new Map(s.prev.squads.map(q => [q.id, q]));
    this.rings(v, s); this.stars(v, s); this.cores(v, s); if (this.app.plain) this.orders(v, alpha); if (I.ring || v.me.will) this.circle(v, I, alpha); this.squads(v, s, I, old, alpha); this.speak(now); if (I.aim && I.aim.pt) this.hand(I.aim, s, v, I); if (this.app.teach) this.app.teach.draw(this, now);
  }
  col(o) { const c = this.app.session.colours[o]; return c ? c : o === 3 ? FCOL.stray : FCOL.none; }

  /** A circle of light that belongs to nobody's squad: an old order on its way over the whole field. */
  rings(v, s) {
    const g = this.g, L = (v.mission && v.mission.rings) || [], M = s.cfg.mission; for (const o of L) { g.lineWidth = 2.4; g.strokeStyle = 'rgba(255,236,203,.9)'; this.ring(o.x, o.y, o.r); g.stroke(); g.lineWidth = 9; g.strokeStyle = 'rgba(255,236,203,.13)'; g.stroke();
      const k = `story.${M.id}.timer`; if (!has(k)) continue; let b = null; for (let i = 0; i < 48; i++) { const p = this.p(o.x + Math.cos(i * TAU / 48) * o.r, o.y + Math.sin(i * TAU / 48) * o.r), d = Math.hypot(p.x - this.W * 0.62, p.y - this.H * 0.4); if (p.x > 200 && p.x < this.W - 210 && p.y > 90 && p.y < this.H - 60 && (!b || d < b.d)) b = { ...p, d }; }
      if (b) { g.font = `500 14px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.85)'; g.strokeText(t(k), b.x + 12, b.y); g.fillStyle = '#ffeccb'; g.fillText(t(k), b.x + 12, b.y); } }
  }
  stars(v, s) {
    const g = this.g; for (const o of v.stars) {
      if (o.state === 'falling') { this.falling(o, v); continue; }
      if (o.state !== 'free' && o.state !== 'winched') continue; const p = this.p(o.x, o.y); if (p.x < -40 || p.y < -40 || p.x > this.W + 40 || p.y > this.H + 40) continue; const k = 13 + o.mass * 1.6;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 12px ${FONT}`; g.lineWidth = 3; g.strokeStyle = 'rgba(4,7,13,.8)'; g.strokeText(o.mass, p.x, p.y + k + 9); g.fillStyle = o.stale ? 'rgba(170,180,198,.7)' : '#ffd6b0'; g.fillText(o.mass, p.x, p.y + k + 9);
      if (o.prog > 0) { g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.7)'; g.beginPath(); g.arc(p.x, p.y, k, 0, TAU); g.stroke(); g.lineWidth = 2.6; g.strokeStyle = o.by >= 0 ? this.col(o.by) : COL.dim; g.beginPath(); g.arc(p.x, p.y, k, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.prog / (o.progMax || 1), 0, 1)); g.stroke(); }
    }
    const c = s.core(); if (c) for (const m of v.me.pulled) if (m.fling) { const p = this.p(c.x, c.y); g.lineWidth = 2.5; g.strokeStyle = COL.rope; g.beginPath(); g.arc(p.x, p.y, 44, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - m.fling / 240, 0, 1)); g.stroke(); }
  }
  /** A star on its way in: where it will lie, and in how many seconds. */
  falling(o, v) {
    const g = this.g, p = this.p(o.tx, o.ty), q = this.p(o.x, o.y), k = 15 + o.mass * 1.6; if (p.x < -60 || p.y < -60 || p.x > this.W + 60 || p.y > this.H + 60) return; g.strokeStyle = 'rgba(255,214,176,.8)'; g.lineWidth = 1.6; g.setLineDash([4, 5]); g.beginPath(); g.arc(p.x, p.y, k, 0, TAU); g.stroke(); g.setLineDash([]);
    const d = dist(p, q); if (d > k + 20) { g.globalAlpha = 0.4; g.lineWidth = 1; g.beginPath(); const u = (d - Math.min(d - k, 170)) / d; g.moveTo(p.x + (q.x - p.x) * k / d, p.y + (q.y - p.y) * k / d); g.lineTo(q.x + (p.x - q.x) * u, q.y + (p.y - q.y) * u); g.stroke(); g.globalAlpha = 1; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.85)'; const s = String(Math.max(0, Math.ceil((o.land - v.tick) / 20))); g.font = `500 16px ${FONT}`; g.strokeText(s, p.x, p.y); g.fillStyle = COL.paper; g.fillText(s, p.x, p.y); g.font = `600 12px ${FONT}`; g.strokeText(o.mass, p.x, p.y + k + 9); g.fillStyle = '#ffd6b0'; g.fillText(o.mass, p.x, p.y + k + 9);
  }
  cores(v, s) {
    const g = this.g; for (const c of v.cores) {
      if (c.out) continue; const p = this.p(c.x, c.y); if (p.x < -60 || p.y < -60 || p.x > this.W + 60 || p.y > this.H + 60) continue; const y = p.y - 40, w = 60; if (c.grip >= c.gripMax && !(c.hooks || []).length && c.owner === s.me) continue;
      g.fillStyle = 'rgba(4,7,13,.7)'; g.fillRect(p.x - w / 2 - 1, y - 1, w + 2, 6); g.fillStyle = this.col(c.owner); g.fillRect(p.x - w / 2, y, w * clamp(c.grip / Math.max(1000, c.gripMax), 0, 1), 4);
      (c.hooks || []).forEach((h, i) => { const x = p.x - 20 + i * 20, yy = y - 14; this.glyph('hook', x, yy, 14, h.on ? this.col(h.owner) : 'rgba(238,243,251,.5)', 2); if (!h.on) { g.lineWidth = 2; g.strokeStyle = this.col(h.owner); g.beginPath(); g.arc(x, yy, 9.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(h.prog / (h.progMax || 1), 0, 1)); g.stroke(); } });
    }
  }
  /** Orders in flight: light walking out from where you stand. (The 3D view draws its own; this is for the plain map.) */
  orders(v, alpha) { const g = this.g; for (const o of v.orders) { const k = clamp((v.tick + alpha - o.t0) / Math.max(1, o.t1 - o.t0), 0, 1), r = Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * k, a = Math.atan2(o.y1 - o.y0, o.x1 - o.x0) / TAU + 0.25; g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,240,214,.75)'; this.ring(o.x0, o.y0, r, a - 0.07, a + 0.07); g.stroke(); } }

  squads(v, s, I, old, alpha) {
    const g = this.g; this.badges = []; for (const q of v.squads) {
      const b = old.get(q.id) || q, p = this.p(b.x + (q.x - b.x) * alpha, b.y + (q.y - b.y) * alpha); if (p.x < -40 || p.y < -50 || p.x > this.W + 40 || p.y > this.H + 50) continue; this.badges.push({ q, x: p.x, y: p.y, bx: p.x, by: p.y - 32 });
    }
    const L = this.badges.sort((a, b) => a.by - b.by); for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const dx = L[i].bx - L[j].bx, dy = L[i].by - L[j].by; if (Math.abs(dx) < 27 && Math.abs(dy) < 27) L[i].bx = L[j].bx + (dx < 0 ? -28 : 28); } // emblems never sit on each other
    for (const k of L) {
      const q = k.q, own = s.own(q), col = this.col(q.owner), sel = I.sel.includes(q.id), ghost = q.visible === false, x = k.bx, y = k.by, S = 12; g.globalAlpha = ghost ? 0.42 : 1;
      g.beginPath(); if (own) { g.moveTo(x - S, y - S); g.lineTo(x + S, y - S); g.lineTo(x + S, y + S - 5); g.lineTo(x + S - 5, y + S); g.lineTo(x - S, y + S); } else { g.moveTo(x, y - S - 3); g.lineTo(x + S + 3, y); g.lineTo(x, y + S + 3); g.lineTo(x - S - 3, y); } g.closePath();
      g.fillStyle = sel ? col : 'rgba(5,8,14,.74)'; g.fill(); g.lineWidth = sel ? 2 : 1.3; g.strokeStyle = sel ? '#fff' : col; if (ghost) g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); this.glyph(q.unit, x, y, own ? 17 : 15, sel ? '#05070c' : col, 1.9);
      const hp = clamp(q.hp / (q.hpMax || 1), 0, 1); if (hp < 0.99) { g.fillStyle = 'rgba(4,7,13,.8)'; g.fillRect(x - 12, y + S + 3, 24, 4); g.fillStyle = hp < 0.35 ? COL.bad : own ? '#eef3fb' : col; g.fillRect(x - 11.5, y + S + 3.5, 23 * hp, 3); }
      const st = STATE[q.state]; if (own && st) this.glyph(st, x + S + 9, y - 4, 13, COL.rope, 2); else if (own && s.faction === 'man' && q.then && q.then !== 'fight' && q.unit !== 'flagship') this.glyph(q.then, x + S + 9, y - 4, 13, rgba(this.mine, 0.95), 2);
      if (q.fx & 1) { g.strokeStyle = '#eaf4ff'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 19, -2.4, -0.7); g.stroke(); }
      if (own && q.cutIn > 0) { g.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(this.now / (q.cutIn < 120 ? 170 : 420))); g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(q.cutIn / 400, 0, 1)); g.stroke(); g.globalAlpha = 1; }
      if (own && q.pending > 0) { g.fillStyle = '#ffeccb'; g.beginPath(); g.arc(x - S, y - S, 3, 0, TAU); g.fill(); }
      if (q.age >= 30 && (q.age <= 300 || !own) && (sel || !own)) { g.font = `500 11px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(200,214,236,.85)'; g.fillText(`−${Math.round(q.age / 20)}s`, x, y - S - 9); } g.globalAlpha = 1; // how old this picture is
      if (sel && q.order && q.order.x !== undefined) { const e = this.p(q.order.x, q.order.y); g.setLineDash([2, 6]); g.lineWidth = 1.4; g.strokeStyle = rgba(this.mine, 0.6); g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(e.x, e.y); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(e.x, e.y, 5, 0, TAU); g.stroke(); }
    }
  }
  speak(now) { const g = this.g; this.words = this.words.filter(w => now - w.t < 1700); for (const w of this.words) { const u = (now - w.t) / 1700, p = this.p(w.x, w.y); g.globalAlpha = Math.min(1, (1 - u) * 2.2); g.font = `600 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.8)'; g.strokeText(w.s, p.x, p.y - 58 - u * 14); g.fillStyle = w.col; g.fillText(w.s, p.x, p.y - 58 - u * 14); g.globalAlpha = 1; } }

  /** The slow: the circle waiting for a place, and the thought that is crossing it. */
  circle(v, I, alpha) {
    const g = this.g, R = I.ring, W = v.me.will; if (R) { const c = I.ringAt(); g.lineWidth = 2; g.strokeStyle = this.mine; g.fillStyle = rgba(this.mine, 0.07); this.ring(c.x, c.y, R.r); g.fill(); g.stroke(); }
    if (W) { const k = clamp((v.tick + alpha - W.t0) / Math.max(1, W.t1 - W.t0), 0, 1); g.lineWidth = 1; g.strokeStyle = rgba(this.mine, 0.45); this.ring(W.x, W.y, W.r); g.stroke(); g.lineWidth = 1.2; this.ring(W.x, W.y, W.r * k); g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#eafff8'; this.ring(W.x, W.y, W.r, 0, k); g.stroke();
      const p = this.p(W.x, W.y), s = Math.max(0, (W.t1 - v.tick) / 20).toFixed(1); if (W.act !== 'hold') this.arrow(p, this.p(W.tx, W.ty), rgba(this.mine, 0.55), 1.4); g.font = `600 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.85)'; g.strokeText(s, p.x, p.y); g.fillStyle = '#eafff8'; g.fillText(s, p.x, p.y); }
  }
  arrow(a, b, col, w = 2, dash) { const g = this.g, d = dist(a, b); if (d < 8) return; const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; g.strokeStyle = col; g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x - ux * 6, b.y - uy * 6); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(b.x - ux * 13 - uy * 6, b.y - uy * 13 + ux * 6); g.lineTo(b.x - ux * 3, b.y - uy * 3); g.lineTo(b.x - ux * 13 + uy * 6, b.y - uy * 13 - ux * 6); g.stroke(); }
  /** What pulling a star brings and what it takes: two lines, same size, same colour. */
  two(i) { return i ? [{ s: `${i.crew ? t('lever.crew', { n: i.crew }) : t('lever.now', { n: i.now })}　${t('lever.per', { n: +(+i.perSec).toFixed(1) })}`, size: 18 }, this.sooner(i) && { s: this.sooner(i), size: 18 }] : []; }
  /** Once it could be any moment, that is all there is to say; no number may run out here. */
  sooner(i) { const S = this.app.session.view.sum; return !S || this.app.noDoor() ? '' : S.etaLo <= 0 ? t('lever.any') : t('lever.sooner', { t: mmss(i.sooner / 20) }); }

  hand(a, s, v, I) {
    const g = this.g, M = this.mine, S = this.spot(a.pt), no = () => this.say(S.x, S.y, [{ s: t('hud.cancel'), col: COL.dim }]), secs = n => ({ s: t('hud.secs', { s: n.toFixed(1) }), size: 14, col: '#ffeccb' });
    if (a.kind === 'order') {
      if (!a.world) return; const to = this.p(a.world.x, a.world.y); for (const id of I.sel) { const k = this.badges.find(b => b.q.id === id), q = s.squad(id); if (!q) continue; this.arrow(k || this.p(q.x, q.y), to, a.cancel || a.bad ? 'rgba(154,166,184,.5)' : rgba(M, id === a.lead ? 0.95 : 0.5), id === a.lead ? 2.4 : 1.4, a.star ? [8, 6] : null); }
      if (a.cancel) return no(); if (a.wheel) return this.wheel(a, s); g.lineWidth = 2; g.strokeStyle = M; g.beginPath(); g.arc(to.x, to.y, 11, 0, TAU); g.stroke(); if (a.bad) return this.say(S.x, S.y, [{ s: t('reason.' + a.bad), col: COL.bad }]);
      if (a.fall) return this.say(S.x, S.y, [{ s: t('hud.landsIn', { m: a.fall.mass, s: Math.max(0, Math.ceil((a.fall.land - v.tick) / 20)) }), size: 15 }, a.eta > 12 ? { s: t('hud.light', { s: (a.eta / 20).toFixed(a.eta < 60 ? 1 : 0) }), size: 13, col: '#ffeccb' } : null]);
      if (a.star) return this.say(S.x, S.y, [{ s: t('lever.pull', { m: a.star.mass }), size: 14, col: COL.rope }, ...this.two(a.info)]);
      const q = s.squad(a.lead), then = q && q.then && q.unit !== 'flagship' ? ` · ${t('then.' + q.then)}` : ''; return this.say(S.x, S.y, [{ s: (I.sel.length > 1 ? `×${I.sel.length} ` : '') + t(a.core ? 'hud.hook' : a.foe ? 'hud.attack' : 'hud.go') + then, size: 16 }, a.eta > 12 ? { s: t('hud.light', { s: (a.eta / 20).toFixed(a.eta < 60 ? 1 : 0) }), size: 13, col: '#ffeccb' } : null]);
    }
    if (a.kind === 'retreat') { const q = s.squad(a.squad); if (!q) return; const p = this.p(q.x, q.y); this.dial(p, a.k, 34); if (a.k > 0.15) this.say(p.x, p.y - 58, [{ s: t('hud.retreat') }]); return; }
    if (a.kind === 'circle') {
      if (!a.c) return; const p = this.p(a.c.x, a.c.y); g.lineWidth = 2; g.strokeStyle = M; g.fillStyle = rgba(M, 0.08); this.ring(a.c.x, a.c.y, a.r); g.fill(); g.stroke(); g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(a.pt.x, a.pt.y); g.stroke(); g.setLineDash([]);
      for (const q of I.inside(a.c, a.r)) { const k = this.p(q.x, q.y); g.strokeStyle = '#eafff8'; g.lineWidth = 1.6; g.beginPath(); g.arc(k.x, k.y, 17, 0, TAU); g.stroke(); } return this.say(S.x, S.y, [{ s: t('hud.inRing', { n: a.n }), size: 15 }, { ...secs(a.secs), size: a.secs > 3 ? 24 : 18 }]);
    }
    if (a.kind === 'will') {
      const R = I.ring; if (!R || !a.world) return; if (a.cancel) return no(); const c = I.ringAt(), to = this.p(a.world.x, a.world.y); if (R.act === 'strike') for (const q of I.inside(c, R.r)) this.arrow(this.p(q.x, q.y), to, rgba(M, 0.7), 1.4);
      else { this.arrow(this.p(c.x, c.y), to, M, 2.4); g.setLineDash([5, 5]); g.strokeStyle = M; g.lineWidth = 1.6; this.ring(a.world.x, a.world.y, R.act === 'close' ? R.r * 0.45 : R.r); g.stroke(); g.setLineDash([]); } return this.say(S.x, S.y, [{ s: t('act.' + R.act) }, secs(a.secs)]);
    }
    if (a.kind === 'throw') return this.sling(a, s);
    if (a.kind === 'pull') {
      const o = s.star(a.star); if (!o) return; const p = this.p(o.x, o.y), c = s.core(), k = 30 + o.mass; if (c) this.arrow(p, this.p(c.x, c.y), rgba(COL.rope, 0.35 + 0.5 * a.k), 1.6, [6, 7]); this.dial(p, a.bad ? 0 : a.k, k + 8);
      if (a.dir) { g.lineCap = 'round'; g.strokeStyle = COL.rope; for (let i = 0; i < 8; i++) { g.globalAlpha = 1 - i / 9; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x + a.dir.x * (k + 14 + i * 34), p.y + a.dir.y * (k + 14 + i * 34)); g.lineTo(p.x + a.dir.x * (k + 34 + i * 34), p.y + a.dir.y * (k + 34 + i * 34)); g.stroke(); } g.globalAlpha = 1; const L = laterBy(v.sum, o.mass); return this.say(p.x, p.y > 190 ? p.y - k - 22 : p.y + k + 110, [{ s: t('lever.fling', { m: o.mass }), size: 16, col: COL.rope }, v.sum && !this.app.noDoor() ? { s: L === null ? t('lever.any') : t('lever.later', { t: mmss(L) }), size: 18 } : null]); }
      const cost = a.info ? { s: t('lever.cost', { n: a.info.cost, s: Math.round(a.info.ticks / 20) }), size: 13, col: COL.dim } : null; return this.say(p.x, p.y > 190 ? p.y - k - 22 : p.y + k + 150, [a.bad ? { s: t('reason.' + a.bad), col: COL.bad } : { s: a.cancel && a.full ? t('hud.cancel') : t(a.full ? 'lever.release' : 'lever.pull', { m: o.mass }), size: 14, col: COL.rope }, ...this.two(a.info), cost]);
    }
    if (a.kind === 'fling') return this.fling(a, s, v);
    if (a.kind === 'ignite' && a.world) { g.setLineDash([5, 5]); g.strokeStyle = COL.lamp; g.lineWidth = 2; this.ring(a.world.x, a.world.y, 14 * C); g.stroke(); g.setLineDash([]); }
  }
  dial(p, k, r) { const g = this.g; g.lineWidth = 5; g.strokeStyle = 'rgba(4,7,13,.7)'; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke(); g.lineWidth = 3; g.strokeStyle = this.mine; g.beginPath(); g.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); }
  /** Four standing orders around the thumb. */
  wheel(a, s) {
    const g = this.g, x = clamp(a.wheel.x, 112, this.W - 112), y = clamp(a.wheel.y, 112, this.H - 108), q = s.squad(a.lead), cur = a.pick || (q && q.then) || 'fight'; g.fillStyle = 'rgba(4,7,13,.55)'; g.beginPath(); g.arc(x, y, 104, 0, TAU); g.fill();
    PET.forEach(([ux, uy], i) => { const k = WHEEL[i], on = cur === k, a0 = Math.atan2(uy, ux), px = x + ux * 68, py = y + uy * 68; g.beginPath(); g.arc(x, y, 102, a0 - 0.74, a0 + 0.74); g.arc(x, y, 30, a0 + 0.62, a0 - 0.62, true); g.closePath(); g.fillStyle = on ? rgba(this.mine, a.pick ? 0.92 : 0.4) : 'rgba(20,28,44,.8)'; g.fill(); g.lineWidth = 1; g.strokeStyle = rgba(this.mine, on ? 1 : 0.4); g.stroke(); const c = on && a.pick ? '#05070c' : COL.paper; this.glyph(k, px, py - 9, 20, c, 2); g.font = `600 14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t('then.' + k), px, py + 12); });
    this.say(x, y > 190 ? y - 114 : y + 172, [{ s: t('then.if'), size: 13, col: COL.dim }, { s: t('thend.' + cur), size: 15 }]);
  }
  sling(a, s) {
    const g = this.g, M = this.mine, q = s.squad(a.squad); if (!q) return; const p = this.p(q.x, q.y); g.lineWidth = 2; g.strokeStyle = rgba(M, a.shot ? 0.9 : 0.4); g.beginPath(); g.arc(a.p0.x, a.p0.y, 24, 0, TAU); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(a.p0.x, a.p0.y); g.lineTo(a.pt.x, a.pt.y); g.stroke();
    if (!a.shot || !a.tr) { const S = this.spot(a.pt); return this.say(S.x, S.y, [{ s: t(a.bad ? 'reason.' + a.bad : 'hud.slingBack'), col: COL.dim }]); } const P = a.tr.path, n = P.length, cut = Math.ceil(n * 0.7); g.lineCap = 'round'; let last = p;
    for (let i = 1; i < n; i++) { const o = this.p(P[i].x, P[i].y), u = i / n; g.globalAlpha = i < cut ? 0.95 : 0.95 * (1 - (u - 0.7) / 0.3 * 0.75); g.strokeStyle = a.met ? '#fff' : M; g.lineWidth = i < cut ? 2.6 : 1.6; if (i >= cut) g.setLineDash([3, 6]); g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(o.x, o.y); g.stroke(); last = o; } g.setLineDash([]); g.globalAlpha = 1;
    g.lineWidth = 2; g.strokeStyle = a.bad ? COL.bad : a.met ? '#fff' : M; g.fillStyle = rgba(M, a.met ? 0.22 : 0.1); this.ring(a.end.x, a.end.y, 2.5 * C); g.fill(); g.stroke(); const e = this.p(a.end.x, a.end.y), sec = Math.max(0, (a.at - s.view.tick) / 20).toFixed(1); this.say(e.x, e.y - 34, [a.bad ? { s: t('reason.' + a.bad), col: COL.bad } : { s: a.met ? t('hud.together', { n: a.n }) : t('hud.lands', { s: sec }), size: a.met ? 18 : 15 }]);
  }
  /** Throwing a star out again: the way it goes, what it costs, what it buys. */
  fling(a, s, v) {
    const g = this.g, c = s.core(); if (!c) return; const p = this.p(c.x, c.y), m = a.star; this.dial(p, a.dir ? 0 : a.leave || 0, 44);
    if (a.dir) { g.lineCap = 'round'; for (let i = 0; i < 9; i++) { g.globalAlpha = 1 - i / 10; g.strokeStyle = COL.rope; g.lineWidth = 3 - i * 0.2; g.beginPath(); g.moveTo(p.x + a.dir.x * (54 + i * 34), p.y + a.dir.y * (54 + i * 34)); g.lineTo(p.x + a.dir.x * (74 + i * 34), p.y + a.dir.y * (74 + i * 34)); g.stroke(); } g.globalAlpha = 1; }
    const lines = !m ? [{ s: t('lever.none'), col: COL.dim }] : [{ s: t(a.dir ? 'lever.fling' : 'lever.flingHow', { m: m.mass }), size: 14, col: COL.rope }, { s: t('lever.less', { n: +(m.mass / 4).toFixed(1) }), size: 18 }, v.sum && !this.app.noDoor() ? { s: laterBy(v.sum, m.mass) === null ? t('lever.any') : t('lever.later', { t: mmss(laterBy(v.sum, m.mass)) }), size: 18 } : null];
    if (v.canLeave && !a.dir) lines.push({ s: t(v.me.leaveAt ? 'lever.stay' : 'lever.leave'), size: 14 }); this.say(p.x, p.y > 200 ? p.y - 56 : p.y + 176, lines);
  }
}
