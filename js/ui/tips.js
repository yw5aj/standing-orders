// Hold any button to read what it does. One line, always in the same place, and letting go then does nothing.
import { t, has } from './i18n.js';
const HOLD = 430;
export class Tips {
  constructor(app) {
    this.app = app; this.used = new Set(); this.live = null; this.shown = null; this.eat = 0; const st = app.stage;
    st.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('#hud button'); this.drop(); if (!b || !app.session || app.session.paused || e.button > 0) return; const text = this.of(b); if (!text) return; const id = e.pointerId; this.live = { id, x: e.clientX, y: e.clientY, tm: setTimeout(() => { this.used.add(id); this.shown = id; app.hud && app.hud.tip(text, 1e9); app.sound('select'); }, HOLD) }; }, true);
    st.addEventListener('pointermove', e => { const L = this.live; if (L && L.id === e.pointerId && Math.hypot(e.clientX - L.x, e.clientY - L.y) > 9) { this.drop(); this.used.delete(e.pointerId); if (this.shown === e.pointerId) { this.shown = null; app.hud && app.hud.tip(null, 0); } } }, true);
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (this.live && this.live.id === e.pointerId) this.drop(); if (this.shown === e.pointerId) { this.shown = null; this.eat = performance.now() + 500; app.hud && app.hud.tip(null, 1600); } setTimeout(() => this.used.delete(e.pointerId), 0); }, true);
    addEventListener('click', e => { if (e.isTrusted && this.eat > performance.now()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
  drop() { if (this.live) clearTimeout(this.live.tm); this.live = null; }
  of(b) {
    const s = this.app.session, D = s.data, hud = this.app.hud, F = (D.FACTION_ABILITIES && D.FACTION_ABILITIES[s.faction]) || [], j = (a, k) => (has(k) ? `${a}  ${t(k)}` : ''), slot = b.dataset.slot; if (!hud) return '';
    if (slot === 'f0' || slot === 'f1') { const A = F[slot === 'f1' ? 1 : 0]; return A ? j(t('ability.' + A.id), 'abilityd.' + A.id) : ''; }
    if (slot === 'unit') { const q = s.squad(this.app.input.sel), id = q && s.unit(q.unit).ability; return id ? j(t('ability.' + id), 'abilityd.' + id) : ''; }
    if (b.dataset.g === 'all') return j(t('hud.all'), 'tip.all');
    if (b.classList.contains('sq')) { const q = s.squad(Number(b.dataset.id)); return q ? j(t('unit.' + q.unit), 'unitd.' + q.unit) : ''; }
    if (b.classList.contains('st')) { const i = hud.rows.findIndex(R => R.st === b), q = i >= 0 && s.squad(hud.order[i]); return q ? j(t('stance.' + q.stance), 'stance.' + q.stance + 'd') : ''; }
    const lane = ['army', 'expand', 'tech'].find(l => hud.laneB[l] === b); if (lane) return j(t('hud.' + lane), 'tip.' + lane);
    const k = slot || ['retreat', 'slow', 'tideb', 'buildb', 'steady', 'beacon'].find(x => b.classList.contains(x)); if (!k) return '';
    const N = { slow: ['hud.slow', 'tip.slowmo'], tideb: ['hud.tideOrder', 'tip.tideOrder'], buildb: ['hud.build', 'tip.build'], beacon: ['hud.beaconFree', 'tip.beacon'] }[k] || ['hud.' + k, 'tip.' + k]; return j(t(N[0]), N[1]);
  }
}
