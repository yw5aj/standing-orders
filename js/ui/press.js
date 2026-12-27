// The long press of the first mission and the last. The same plate, the same order: once it is given while the finger holds, once by letting go.
import { t } from './i18n.js';
import { h, icon } from './dom.js';
const LEN = 2 * Math.PI * 66;
export class Press {
  constructor(app) {
    this.app = app; this.def = null; this.live = false; this.t0 = 0; this.k = 0; this.id = null;
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 144 144'); svg.setAttribute('class', 'ring'); const c = cl => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', 72); e.setAttribute('cy', 72); e.setAttribute('r', 66); e.setAttribute('class', cl); svg.append(e); return e; };
    c('t'); this.ring = c('r'); this.ring.style.strokeDasharray = LEN; this.ring.style.strokeDashoffset = LEN;
    this.tx = h('b'); this.el = h('button.press', { type: 'button', hidden: true }, svg, h('span.in', null, icon('hold', 34), this.tx)); this.veil = h('div.veil', { hidden: true });
    const E = this.el; E.addEventListener('pointerdown', e => this.down(e)); E.addEventListener('pointerup', e => this.up(e)); for (const n of ['pointercancel', 'lostpointercapture']) E.addEventListener(n, e => { if (e.pointerId === this.id) this.up(e, n === 'pointercancel'); });
    app.hud.root.append(this.veil, E);
  }
  buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch { /* not allowed */ } }
  open(d) { this.def = d; this.free = d.open ?? d.id === 'tie'; /* open: the choice may also be answered by playing on */ this.live = true; this.given = false; this.k = 0; this.id = null; this.tx.textContent = t(d.text || 'hud.orderHold'); this.el.setAttribute('aria-label', this.tx.textContent); this.el.hidden = this.veil.hidden = false; this.el.className = 'press in'; this.veil.className = 'veil'; this.app.hud.root.classList.add(this.free ? 'pressfree' : 'pressing'); if (this.free) this.veil.hidden = true; this.app.askLine = null; this.app.input.abort(); this.app.hud.toggleDrawer && this.app.hud.drawerOpen && this.app.hud.toggleDrawer(false); this.app.hud.closeCard(); }
  close() { if (!this.live) return; this.live = false; this.app.sceneAt = performance.now(); this.app.hud.root.classList.remove('pressing', 'pressfree'); this.el.classList.add('out'); this.veil.classList.add('out'); clearTimeout(this.tm); this.tm = setTimeout(() => { this.el.hidden = this.veil.hidden = true; }, 700); }
  down(e) {
    if (!this.live || this.id !== null || this.given || !this.app.session || this.app.session.paused) return; e.preventDefault(); e.stopPropagation(); this.id = e.pointerId; try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    this.t0 = performance.now(); this.full = false; this.el.classList.add('held'); this.veil.classList.add('deep'); this.app.sound('select'); this.buzz(18); this.app.radioFlush(); this.app.askLine = null; this.app.session.answer(this.def.id + '_down'); // every time: she asks again
    this.app.scene(true);
  }
  give() { this.given = true; if (this.app.askShown) this.app.radioFlush(); if (this.def.mode === 'release') this.final = true; this.app.session.answer(this.def.id); this.el.classList.add('given'); this.app.sound('order'); this.buzz([30, 40, 60]); }
  up(e, lost) {
    if (this.id === null || e.pointerId !== this.id) return; this.id = null; this.el.classList.remove('held'); this.veil.classList.remove('deep'); const s = this.app.session; if (!s) return;
    if (!this.given && !(this.def.mode === 'release' && this.full && !lost)) this.app.scene(false);
    if (this.def.mode === 'release') { if (this.full && !lost) { this.give(); s.answer(this.def.id + '_up'); this.close(); } }
    else if (this.given) { s.answer(this.def.id + '_up'); this.close(); }
  }
  /** Pause, a call, the screen going dark: the finger is gone but nothing was decided. */
  cancel() { if (this.id === null) return; const e = { pointerId: this.id }; this.up(e, true); }
  frame(now) {
    const s = this.app.session; if (!s) return; const F = s.flags;
    if (!this.live) { const L = s.cfg.mission && s.cfg.mission.press; if (L) for (const d of Array.isArray(L) ? L : [L]) if (F[d.on] && !F[d.id] && !(this.did ||= new Set()).has(d.id)) { this.did.add(d.id); this.open(d); break; } return; }
    if (this.free && this.id === null && (F[this.def.until || '_all'] || F[this.def.id])) return this.close();
    const ms = this.def.ms || 1600, held = this.id !== null, dt = Math.min(80, now - (this.last || now)); this.last = now;
    if (this.given) this.k = 1; else if (held) this.k = Math.min(1, (now - this.t0) / ms); else this.k = Math.max(0, this.k - dt / 420);
    if (held && !this.full && now - this.t0 > (this.pulse || 0) * 400 + 400) { this.pulse = (this.pulse || 0) + 1; this.buzz(8 + this.pulse * 3); } if (!held) this.pulse = 0;
    if (held && this.k >= 1 && !this.full) { this.full = true; this.el.classList.add('full'); if (this.def.mode === 'release') this.buzz(26); else this.give(); } if (!held) this.el.classList.remove('full');
    this.ring.style.strokeDashoffset = LEN * (1 - this.k);
  }
}
