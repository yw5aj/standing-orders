// Teaches by watching what the player has not done yet. One hint at a time, gone the moment it is done, never shown twice.
import { t } from './i18n.js';
export class Hints {
  constructor(app, progress, save) { this.app = app; this.p = progress; this.save = save; this.cur = null; this.since = 0; this.next = 0; }
  done(k) { return !!this.p.learned[k]; }
  learn(k) { if (!this.p.learned[k]) { this.p.learned[k] = 1; this.save(); } if (this.cur === k) { this.cur = null; this.next = performance.now() + 1200; this.app.hud.hint(null); } }
  pick() {
    const a = this.app, s = a.session, v = s.view, T = v.tick, mine = s.mine(), foe = v.squads.filter(q => q.owner !== s.me), hud = a.hud, ok = k => !this.done(k);
    const simple = a.simple, sel = a.input.sel !== null && s.squad(a.input.sel);
    if (!mine.length || hud.drawerOpen || hud.card || T < 40) return null; // the first radio line speaks first
    // the first three, in this order: give an order, watch the light carry it, go there yourself
    if (ok('drag')) return 'drag'; const lit = v.me.flag && v.me.flag.on !== false; if (lit && ok('ring') && (v.orders || []).some(o => o.t1 - T > 16)) return 'ring';
    if (lit && ok('flag') && !ok('ring') && hud.e.flag && !hud.off.has('flag') && !v.me.flag.movingUntil && mine.some(q => q.linked && s.eta(q.id) > 30)) return 'flag';
    const losing = mine.find(q => q.state === 'fight' && q.hp < q.hpMax * 0.45); if (ok('retreat') && losing) return 'retreat';
    if (ok('ability') && sel && foe.length && hud.ready('unit') && Math.min(...foe.map(f => Math.hypot(f.x - sel.x, f.y - sel.y))) < 8 * 256) return 'ability';
    if (simple) return ok('look') && T > 500 ? 'look' : null;
    if (ok('look') && T > 200) return 'look';
    if (ok('well') && T > 400 && v.structures.some(k => k.kind === 'well' && !(k.owner >= 0))) return 'well';
    if (ok('lane') && T > 700) return 'lane';
    if (ok('build') && T > 900 && mine.length < 5 && v.me.money > 150 && v.me.cap - v.me.power > 110) return 'build';
    if (ok('stance') && mine.some(q => !q.linked)) return 'stance';
    if (ok('slow') && T > 1500 && mine.filter(q => q.state === 'fight').length > 1) return 'slow';
    if (ok('flank') && T > 1800 && foe.length) return 'flank';
    if (ok('strike') && hud.ready('strike') && T > 3600 && foe.length) return 'strike';
    return null;
  }
  frame(now, on) {
    if (!on) { if (this.cur) { this.cur = null; this.app.hud.hint(null); } return; }
    if (this.app.hud.drawerOpen && this.cur) { this.cur = null; this.app.hud.hint(null); } if (this.app.input.main) return;
    if (this.cur && now - this.since > 14000 && this.cur !== 'drag') { this.p.learned[this.cur] = 1; this.save(); this.cur = null; this.next = now + 6000; this.app.hud.hint(null); }
    if (this.cur === 'ring' && now - this.since > 3200 && !(this.app.session.view.orders || []).length) this.learn('ring');
    const quick = !this.cur && this.done('drag') && !this.done('ring') && (this.app.session.view.orders || []).some(o => o.t1 - this.app.session.view.tick > 16), urgent = quick || this.cur !== 'retreat' && !this.done('retreat'); if (this.cur && !urgent) return;
    if (now < this.next && !urgent) return;
    const k = this.pick(); if (k && k !== this.cur && !(this.cur && k !== 'retreat')) { this.cur = k; this.since = now; { const n = ['drag', 'ring', 'flag'].indexOf(k); this.app.hud.hint(t('hint.' + k), n >= 0 && this.app.session.view.me.flag && !this.app.simple ? n + 1 : 0); } }
  }
  /** Where a story line asks to look: squad:<tag>, unit, retreat, pt. */
  point(p) {
    const a = this.app, s = a.session, hud = a.hud, c = el => { const r = el && a.rectOf(el); return r && r.w ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null; }; let A = null; const k = String(p.kind);
    if (k === 'pt' && p.x !== undefined) { const { w, h } = a.size(), e = a.r.worldToScreen(p.x, p.y); if (a.goalNow() && (e.x < 160 || e.x > w - 200 || e.y < 50 || e.y > h - 60)) return null; A = { x: Math.max(165, Math.min(w - 215, e.x)), y: Math.max(80, Math.min(h - 95, e.y)) }; } else if (k.startsWith('squad:')) { const M = s.view.mission, G = s.game.mission, id = (M && M.tags && M.tags[k.slice(6)]) || (G && G.tags && G.tags[k.slice(6)]), i = hud.order.indexOf(id); if (i >= 0) A = this.grip(hud.rows[i].sq); const q = i >= 0 && s.squad(id); if (A && q) { let T = p.x !== undefined ? p : null; if (!T) { let bd = 1e12; for (const f of s.view.squads) if (f.owner !== s.me) { const d = Math.hypot(f.x - q.x, f.y - q.y); if (d < bd) { bd = d; T = f; } } } if (T) { const { w, h } = a.size(), e = a.r.worldToScreen(T.x, T.y); return { a: A, b: { x: Math.max(150, Math.min(w - 190, e.x)), y: Math.max(96, Math.min(h - 90, e.y)) } }; } } } else { if (k === 'unit' && a.input.sel === null) { const i = hud.order.findIndex(x => x !== null && s.unit((s.squad(x) || {}).unit).ability); const G = i >= 0 && this.grip(hud.rows[i].sq); return G ? { a: G, b: G, tap: true } : null; } if (['unit', 'f0', 'f1', 'strike'].includes(k) && !hud.ready(k)) return null; if (k === 'retreat' && !s.mine().some(q => q.hp < q.hpMax * 0.7)) return null; A = c(hud.ctl[k]); }
    return A && { a: A, b: A, tap: true };
  }
  /** Where a thumb takes hold of an emblem: its outer lower corner, so that name and sign stay in sight. */
  grip(el) { const r = this.app.rectOf(el); return r.w ? { x: this.app.lefty ? r.x + 3 : r.x + r.w - 3, y: r.y + r.h - 9 } : null; }
  /** Screen-space start and end for the teaching hand, or null. */
  hand() {
    const a = this.app, s = a.session, hud = a.hud, k = this.cur; if (!k || a.input.main) return null; const c = el => { const r = a.rectOf(el); return r.w ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null; };
    const near = q => { let b = null, bd = 1e12; for (const f of s.view.squads) if (f.owner !== s.me) { const d = Math.hypot(f.x - q.x, f.y - q.y); if (d < bd) { bd = d; b = f; } } return b; };
    const { w, h } = a.size(), clamp = p => ({ x: Math.max(190, Math.min(w - 210, p.x)), y: Math.max(110, Math.min(h - 90, p.y)) });
    if (k === 'drag' || k === 'well' || k === 'flank') { const i = hud.order.findIndex(x => x !== null); if (i < 0) return null; const q = s.squad(hud.order[i]); if (!q) return null; let T; if (k === 'well') { let bd = 1e12; for (const W of s.view.structures) if (W.kind === 'well' && !(W.owner >= 0)) { const d = Math.hypot(W.x - q.x, W.y - q.y); if (d < bd) { bd = d; T = W; } } } else T = near(q); const p = T ? a.r.worldToScreen(T.x, T.y) : { x: w * 0.6, y: h * 0.5 }; const A = this.grip(hud.rows[i].sq); return A && { a: A, b: clamp(p) }; }
    if (k === 'ability') { const q = a.input.sel !== null && s.squad(a.input.sel), f = q && near(q), A = c(hud.e.unit); return f && A ? { a: A, b: clamp(a.r.worldToScreen(f.x, f.y)) } : null; }
    const el = { retreat: hud.e.retreat, slow: hud.e.slow, lane: hud.laneB.expand, build: hud.e.build, strike: hud.e.strike, flag: hud.e.flag }[k]; if (el) { const A = c(el); return A && { a: A, b: A, tap: true }; }
    if (k === 'stance') { const i = hud.order.findIndex(id => id !== null && s.squad(id) && !s.squad(id).linked); const A = i >= 0 && c(hud.rows[i].st); return A ? { a: A, b: A, tap: true } : null; }
    if (k === 'look') return { a: { x: w * 0.62, y: h * 0.5 }, b: { x: w * 0.42, y: h * 0.5 } };
    return null;
  }
}
