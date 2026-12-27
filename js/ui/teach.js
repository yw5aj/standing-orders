// First matches: he learns by doing, one thing at a time. One short line, gone as soon as it is done; a ghost finger shows how when nothing happens.
import { t } from './i18n.js';
import { dist, clamp } from './geom.js';
export const LESSONS = [
  { me: 'man', foes: ['man'], level: 1, options: { door: false }, steps: ['order', 'winch', 'buy', 'far', 'then', 'hook'] },
  { me: 'man', foes: ['slow'], level: 1, steps: ['sum'] },
  { me: 'man', foes: ['fall'], level: 1, steps: ['band', 'winch', 'fling'] },
  { me: 'slow', foes: ['man'], level: 1, steps: ['circle', 'will', 'small'] },
  { me: 'fall', foes: ['man'], level: 1, steps: ['throw', 'together', 'winch'] },
];
/** Outside the lessons the first match with a people still shows its own hand once. */
const OWN = { man: ['order', 'winch', 'then'], slow: ['circle', 'will', 'winch'], fall: ['throw', 'together', 'winch'] };
const READ = { sum: 6500, band: 6000, small: 4500 };

export class Teach {
  constructor(app, known) { const s = app.session, L = app.cfg.lesson; this.app = app; this.done = new Set(); this.steps = L !== undefined ? LESSONS[L].steps.slice() : app.settings.hints && !s.cfg.mission && !s.cfg.watch ? OWN[s.faction].filter(k => !known[k]) : []; this.at = performance.now(); this.wait = 1600; this.cur = null; }
  know(k) { this.done.add(k); if (this.cap && k === 'order') { this.cap = null; this.app.hud.teach(null); } if (this.cur && (this.cur === k || (this.cur === 'far' && k === 'order'))) { this.app.sound('confirm'); this.next(900); } }
  /** A mission shows something itself: one line and the ghost finger from one place to another. */
  caption(text, v, ms) { this.cap = { text, from: v.point, to: v.to, at: performance.now(), until: performance.now() + (ms || 9000) }; this.app.hud.teach(text); }
  place(k) { const s = this.app.session, M = s.view.mission || {}, [a, b] = String(k || '').split(':'), id = a === 'squad' ? (M.tags || {})[b] : a === 'star' ? ((M.stars || {})[b] ?? Number(b)) : null, o = a === 'squad' ? s.squad(id) : a === 'star' ? ((M.stars || {})[b] !== undefined ? s.star(id) : s.view.stars[Number(b)]) : null; if (!o) return null; const p = this.app.r.worldToScreen(o.x, o.y); return a === 'squad' ? { x: p.x, y: p.y - 32 } : p; }
  next(ms) { this.steps.shift(); this.cur = null; this.at = performance.now(); this.wait = ms; this.app.hud.teach(null); }
  /** Is there anything on the field yet to do this step with? */
  can(k) { const s = this.app.session, v = s.view; return k === 'fling' ? v.me.pulled.some(p => !p.fling) : k === 'far' ? s.mine().some(q => (q.eta || 0) > 24 && q.unit !== 'flagship') : k === 'hook' ? s.mine().length >= 5 || v.tick > 2400 : k === 'together' ? s.mine().length > 1 : k === 'then' ? v.tick > 500 : k === 'buy' ? this.app.hud.cells.some(c => s.can({ type: 'buy', unit: c.u }).ok) : true; }
  frame(now) {
    if (this.cap) { const n = now - this.cap.at; if (now > this.cap.until) { this.cap = null; this.app.hud.teach(null); } else if (n > 5500) this.app.hud.teach(null); return; }
    const s = this.app.session, k = this.steps[0]; if (!k || !s.live || this.app.radioUp) { if (this.cur) { this.app.hud.teach(null); this.cur = null; } return; }
    if (!this.cur) { if (now - this.at < this.wait) return; if (this.done.has(k) && k !== 'far') return this.next(300); if (!this.can(k)) { if (now - this.at > this.wait + 9000 && this.steps.length > 1) { this.steps.push(this.steps.shift()); this.at = now; this.wait = 0; } return; } // not possible yet: something else first
      const c = s.core(); if ((k === 'together' || k === 'throw' || k === 'circle' || k === 'winch' || k === 'fling') && c && !this.app.input.main && !this.path(k)) this.app.jump({ x: c.x * 0.86, y: c.y * 0.86 }); this.cur = k; this.at = now; this.app.hud.teach(t('teach.' + k)); }
    if (!READ[k] && k !== 'hook' && !this.app.input.main && now - (this.app.movedAt || 0) > 2500 && now - (this.back || 0) > 5000 && !this.path(k)) { this.back = now; const q = k === 'winch' || k === 'fling' ? null : s.mine().find(q => q.unit !== 'flagship' && !q.pending && (k !== 'far' || (q.eta || 0) > 24)), c = q || s.core(); if (c) this.app.jump(q || { x: c.x * 0.86, y: c.y * 0.86 }); } // nothing here to show it with: go where there is
    if (!READ[k]) this.app.hud.teach((now - this.at) % 15000 < 5500 ? t('teach.' + k) : null); // said, then out of the way; the ghost finger stays
    if (k === 'together' && now - this.at > 45000) return this.next(500);
    if (READ[k] && now - this.at > READ[k]) return this.next(1500); if (k === 'hook' && s.view.cores.some(c => c.owner !== s.me && (c.hooks || []).some(h => h.owner === s.me && h.on))) this.next(0);
  }
  /** Where the ghost finger goes, on screen: {a, b?, hold?, ring?, wheel?, sling?} */
  path(k) {
    const s = this.app.session, w = o => this.app.r.worldToScreen(o.x, o.y), st = this.app.size(), on = p => p.x > 120 && p.x < st.w - 190 && p.y > 70 && p.y < st.h - 40, mid = p => ({ x: clamp(p.x, 130, st.w - 200), y: clamp(p.y, 90, st.h - 60) }), c = s.core();
    if (k === 'winch') { const o = s.view.stars.filter(o => o.state === 'free').map(o => ({ p: w(o), d: c ? dist(o, c) : 0 })).filter(x => on(x.p)).sort((a, b) => a.d - b.d)[0]; return o && { a: o.p, hold: true }; }
    if (k === 'fling') { const p = c && w(c); return p && on(p) ? { a: p, b: mid({ x: p.x + 130, y: p.y }), hold: true } : null; }
    if (k === 'buy') { const e = this.app.hud.cells[0], r = e && this.app.rectOf(e.el); return r && { a: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, tap: true }; }
    const B = this.app.overlay.badges.filter(b => s.own(b.q) && b.q.unit !== 'flagship' && on(b) && (k !== 'far' || (b.q.eta || 0) > 24)); if (k === 'will' && this.app.input.ring) { const p = w(this.app.input.ringAt()); return { a: p, b: mid({ x: p.x + 170, y: p.y }) }; } if (!B.length) return null;
    const b = B.find(x => !x.q.pending) || B[0], m = k === 'together' && this.app.input.marks()[0], L = w(m || { x: 0, y: 0 }), d = dist(b, L) || 1, ux = (L.x - b.x) / d, uy = (L.y - b.y) / d, to = mid({ x: b.x + ux * 190, y: b.y + uy * 130 });
    return k === 'order' || k === 'far' ? { a: b, b: to } : k === 'then' ? { a: b, b: to, wheel: true } : k === 'circle' ? { a: b, b: { x: b.x + 90, y: b.y + 20 }, ring: true } : k === 'throw' || k === 'together' ? { a: b, b: { x: b.x - ux * (m ? d / 4.2 + 20 : 80), y: b.y - uy * (m ? d / 4.2 + 20 : 80) }, sling: { x: ux, y: uy } } : null;
  }
  draw(ov, now) {
    const C = this.cap; if (this.app.input.aim || this.app.hud.card || (C ? !C.from : !this.cur || now - this.at < 2500)) return; const at = C ? C.at : this.at, a0 = C && this.place(C.from), b0 = C && C.to && this.place(C.to), P = C ? a0 && { a: a0, b: b0 || undefined, tap: !b0 } : this.path(this.cur); if (!P) return; const g = ov.g, u = ((now - at) % 2600) / 2600, k = clamp(P.hold ? (u - 0.45) / 0.3 : (u - 0.15) / 0.45, 0, 1), e = k * k * (3 - 2 * k), a = P.b ? { x: P.a.x + (P.b.x - P.a.x) * e, y: P.a.y + (P.b.y - P.a.y) * e } : P.a;
    g.globalAlpha = Math.min(1, u * 8, (1 - u) * 6); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6; const r = dist(P.a, a);
    if (P.ring) { g.beginPath(); g.ellipse(P.a.x, P.a.y, Math.max(4, r), Math.max(3, r * 0.8), 0, 0, 7); g.stroke(); } else if (P.b) { g.setLineDash([4, 6]); g.beginPath(); g.moveTo(P.a.x, P.a.y); g.lineTo(a.x, a.y); g.stroke(); if (P.sling) { g.setLineDash([2, 7]); g.beginPath(); g.moveTo(P.a.x, P.a.y); g.lineTo(P.a.x + P.sling.x * r * 3.2, P.a.y + P.sling.y * r * 3.2); g.stroke(); } g.setLineDash([]); }
    if (P.hold) { g.lineWidth = 3; g.beginPath(); g.arc(P.a.x, P.a.y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(u / 0.42, 0, 1)); g.stroke(); } if (P.wheel && u > 0.62) for (let i = 0; i < 4; i++) { const x = Math.PI / 2 * i; g.beginPath(); g.arc(P.b.x, P.b.y, 46, x - 0.6, x + 0.6); g.stroke(); }
    const s = P.tap ? 18 - 4 * Math.sin(Math.min(1, u * 2) * Math.PI) : 18; g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(a.x, a.y, s, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1;
  }
}
