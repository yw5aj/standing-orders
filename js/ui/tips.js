// Hold any button to read what it does. One line, and letting go then does nothing.
import { t, has } from './i18n.js';
const HOLD = 430;
export class Tips {
  constructor(app) {
    this.app = app; this.used = new Set(); this.live = null; this.shown = null; this.eat = 0; const st = app.stage;
    st.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('#hud button'); this.drop(); if (!b || !app.session || app.session.paused || e.button > 0) return; const text = this.of(b); if (!text) return; const id = e.pointerId; this.live = { id, x: e.clientX, y: e.clientY, tm: setTimeout(() => { this.used.add(id); this.shown = id; app.hud && app.hud.tip(text); app.sound('select'); }, HOLD) }; }, true);
    st.addEventListener('pointermove', e => { const L = this.live; if (L && L.id === e.pointerId && Math.hypot(e.clientX - L.x, e.clientY - L.y) > 9) { this.drop(); if (this.shown === e.pointerId) { this.shown = null; this.used.delete(e.pointerId); app.hud && app.session && app.hud.tip(null, 0); } } }, true);
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (this.live && this.live.id === e.pointerId) this.drop(); if (this.shown === e.pointerId) { this.shown = null; this.eat = performance.now() + 500; app.hud && app.session && app.hud.tip(null, 1600); } setTimeout(() => this.used.delete(e.pointerId), 0); }, true);
    addEventListener('click', e => { if (e.isTrusted && this.eat > performance.now()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
  drop() { if (this.live) clearTimeout(this.live.tm); this.live = null; }
  of(b) {
    const s = this.app.session, D = b.dataset, u = D.u || (D.id && (s.squad(Number(D.id)) || {}).unit); if (u) { const U = s.unit(u); return `${t('unit.' + u)}　${t('cls.' + (U.cls || 'special'))}${has('unitd.' + u) ? '　' + t('unitd.' + u) : ''}`; }
    const k = D.k || (D.a && 'act_' + D.a) || (b.classList.contains('all') && (s.faction === 'slow' ? 'whole' : 'all')); return k && has('tip.' + k) ? t('tip.' + k) : '';
  }
}
