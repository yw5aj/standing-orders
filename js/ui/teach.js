// First matches: he learns by doing, one thing at a time. One short line, gone as soon as it is done; a ghost finger shows how when nothing happens.
import { t, has } from './i18n.js';
import { dist, clamp } from './geom.js';
/** `tide`: what the lesson asks of the tide where the tide is on: early enough to be seen, or not at all. */
export const LESSONS = [
  { me: 'man', foes: ['man'], level: 1, dull: true, options: { door: false }, tide: false, steps: ['order', 'winch', 'buy', 'away', 'far', 'then', 'army', 'hook', 'hooked'] },
  { me: 'man', foes: ['slow'], level: 1, steps: ['sum', 'winch', 'in', 'wait'] },
  { me: 'man', foes: ['fall'], level: 1, tide: { from: 2400 }, steps: ['winch', 'fling'] },
  { me: 'slow', foes: ['man'], level: 1, steps: ['circle', 'will', 'small'] },
  { me: 'fall', foes: ['man'], level: 1, steps: ['throw', 'together', 'winch', 'trio', 'home', 'arcs'] },
];
/** Outside the lessons the first match with a people still shows its own hand once. */
const OWN = { man: ['order', 'winch', 'then'], slow: ['circle', 'will', 'winch'], fall: ['throw', 'together', 'winch', 'trio', 'home', 'arcs'] };
/** Said once; after AGAIN another way of saying it; after SHOW the ghost hand, and it goes on showing until the player has done it himself. Nothing here ever ends by a clock. */
const AGAIN = 7000, SHOW = 12000, ROUND = 17000, WATCH = new Set(['in', 'loose', 'hooked', 'arcs']), HOME = new Set(['winch', 'fling', 'throw', 'circle', 'together']);

let HAND = null;
export class Teach {
  constructor(app, known) { const s = app.session, L = LESSONS[app.cfg.lesson] ? app.cfg.lesson : undefined; this.app = app; this.known = known; this.done = new Set(); this.steps = L !== undefined ? LESSONS[L].steps.slice() : app.settings.hints && !s.cfg.mission && !s.cfg.watch ? OWN[s.faction].filter(k => !known[k]) : []; if (app.tide()) this.steps = this.steps.map(k => (k === 'in' ? 'loose' : k)); /* the bright band is not there with the tide; a star that is loose is */ this.at = performance.now(); this.wait = 1600; this.cur = null; }
  know(k) { this.done.add(k); if (this.cap && k === 'order') { this.cap = null; this.app.hud.teach(null); } if (this.cur && (this.cur === k || (this.cur === 'far' && k === 'order'))) { this.app.sound('confirm'); this.next(900); } }
  /** The Falling's landing on a rival's home: three chosen, one tap, two arcs, all in one second. Missed, he is told by how much and it begins again. */
  sent(ids) { const i = this.steps.indexOf('arcs'); if (i < 0 || ids.length < 3) return; this.steps = this.steps.slice(i); this.cur = null; this.at = performance.now(); this.wait = 0; this.salvo = { ids, until: this.app.session.view.tick + 1200 }; this.app.sound('confirm'); this.app.sayOnce('turn', t('teach.turn'), true); }
  relayIn(e) {
    if (!this.salvo) return; const s = this.app.session; if (!e.squads.some(id => this.salvo.ids.includes(id)) || !s.view.cores.some(c => c.owner !== s.me && dist(c, e) < 3000)) return; this.salvo = null; const late = e.n >= 3 && e.spread > 20;
    if (e.n >= 3 && !late) { this.steps = []; this.cur = null; this.app.hud.teach(null); for (const k of ['trio', 'home', 'arcs']) this.app.know(k); this.app.input.buzz([30, 40, 90]); this.app.sound('strike'); this.app.radioQ.push({ who: this.app.who('plumb'), text: t('story.fallHome') }); return; } this.again(late ? t('teach.late', { s: (e.spread / 20).toFixed(1) }) : null);
  }
  /** Two throws that did not meet: what was wrong, in one line. */
  landed(e) {
    if (this.steps[0] !== 'together') { this.lastLand = null; return; } const L = this.lastLand, now = this.app.session.view.tick; this.lastLand = e.together > 1 ? null : { x: e.x, y: e.y, tick: now }; if (!L || e.together > 1) return; const d = dist(L, e) / 256, s = (now - L.tick) / 20; if (s > 14) return;
    this.lastLand = null; this.cur = null; this.at = performance.now(); this.wait = 0; this.home = performance.now() + 5000; this.app.hud.teach(d > 2.5 ? t('teach.apart', { n: Math.round(d) }) : t('teach.late', { s: s.toFixed(1) }));
  }
  again(text) { if (this.app.cfg.lesson === undefined && (this.rounds = (this.rounds || 0) + 1) > 1) { this.salvo = null; this.steps = []; this.cur = null; this.app.hud.teach(null); for (const k of ['trio', 'home', 'arcs']) this.app.know(k); return; } /* in an ordinary match it is offered twice */ this.salvo = null; this.steps = ['trio', 'home', 'arcs']; this.cur = null; this.at = performance.now(); this.wait = 1500; if (text) { this.home = performance.now() + 5000; this.app.hud.teach(text); } else this.app.hud.teach(null); }
  /** Squads of his that lie ready to be thrown. */
  ready() { const s = this.app.session; return s.mine().filter(q => !q.pending && s.can({ type: 'launch', squad: q.id, vx: 1000, vy: 0, ticks: 60 }).ok); }
  /** A mission shows something itself: one line and the ghost finger from one place to another. */
  caption(text, v, ms) { this.cap = { text, from: v.point || v.to, to: v.point ? v.to : undefined, pulled: v.point === 'pulled', wheel: !!v.then, hold: v.point === 'pulled' || (String(v.point || '').startsWith('star:') && !v.to), at: performance.now(), until: performance.now() + (ms || 9000) }; const A = this.app, o = this.cap.from && this.spot(this.cap.from); A.hud.teach(text); if (o && !this.inPicture(A.r.worldToScreen(o.x, o.y)) && !A.follow && performance.now() - (A.movedAt || 0) > 2500) A.jump(o); /* first the thing itself, then what to do with it */ }
  /** The world place a hint means: 'squad:TAG' | 'star:TAG or index' | 'at:X,Y' | 'pulled' (own core, where the pulled stars hang). */
  spot(k) {
    const s = this.app.session, M = s.view.mission || {}, [a, b] = String(k || '').split(':'); if (a === 'pulled') return s.core() || null; if (a === 'at') { const [x, y] = b.split(',').map(Number); return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null; }
    if (a === 'squad') return s.squad((M.tags || {})[b]) || null; if (a === 'star') return ((M.stars || {})[b] !== undefined ? s.star(M.stars[b]) : s.view.stars[Number(b)]) || null; return null;
  }
  mini(o) { const r = this.app.rectOf(this.app.hud.e.mini), R = this.app.session.view.field.r * 1.04; return { x: r.x + r.w / 2 * (1 + o.x / R), y: r.y + r.h / 2 * (1 + o.y / R) }; }
  inPicture(q) { const st = this.app.size(); return q.x > 20 && q.x < st.w - 20 && q.y > 20 && q.y < st.h - 20; }
  /** The same on the screen. A place out of the picture is shown on the small map; a squad out of the picture is not shown (a finger cannot take it there). */
  place(k) { const o = this.spot(k); if (!o) return null; const q = this.app.r.worldToScreen(o.x, o.y), sq = String(k).startsWith('squad:'); if (this.inPicture(q)) return sq ? this.badge(o) || { x: q.x, y: q.y - 32 } : q; return sq || k === 'pulled' ? null : this.mini(o); }
  /** The emblem may have stepped aside for another: the ghost finger goes to where it really is. */
  badge(q) { const b = this.app.overlay.badges.find(b => b.q.id === q.id); return b && { x: b.bx, y: b.by }; }
  next(ms) { this.steps.shift(); this.cur = null; this.at = performance.now(); this.wait = ms; this.app.hud.teach(null); }
  far(q) { return q.unit !== 'flagship' && (q.eta || 0) >= 30; }
  /** Is there anything on the field yet to do this step with? */
  can(k) {
    const s = this.app.session, v = s.view, L = s.mine().filter(q => q.unit !== 'flagship'); if (k === 'loose') return v.me.pulled.some(p => p.boundAt > v.tick); if (k === 'fling') return v.me.pulled.some(p => !p.fling); if (k === 'trio') return v.cores.some(c => c.owner !== s.me && !c.out) && this.ready().length > 2; if (k === 'home' || k === 'arcs') return true; if (k === 'far') return L.some(q => this.far(q)); if (k === 'hook') return L.length > 3; if (k === 'together') return L.length > 1; if (k === 'army') return true; if (k === 'wait') return v.stars.some(o => o.state === 'falling' && o.land - v.tick > 160);
    if (k === 'buy') return this.app.hud.cells.some(c => s.can({ type: 'buy', unit: c.u }).ok); if (k === 'winch' && s.faction === 'fall') return L.length > 0 && v.stars.some(o => o.state === 'free'); if (k === 'winch') return v.stars.some(o => o.state === 'free' && s.can({ type: 'winch', star: o.id }).ok); return L.length > 0;
  }
  /** Steps that are seen, not touched. */
  seen(k) { const s = this.app.session, v = s.view; return k === 'trio' ? this.app.input.sel.length > 2 : k === 'army' ? s.mine().filter(q => q.unit !== 'flagship').length > 3 : k === 'away' ? s.mine().some(q => this.far(q)) : k === 'in' ? v.me.pulled.length > 0 : k === 'loose' ? performance.now() - this.at > 6000 : k === 'hooked' ? v.cores.some(c => c.owner !== s.me && (c.out || (c.hooks || []).some(h => h.owner === s.me && h.on))) : false; }
  frame(now) {
    if (this.cap) { const n = now - this.cap.at; if (now > this.cap.until) { this.cap = null; this.app.hud.teach(null); } else if (n > 5500) this.app.hud.teach(null); return; }
    const s = this.app.session; if (this.home) { if (now > this.home) { this.home = 0; this.app.hud.teach(null); } return; }
    if (this.app.settings.hints && !(s.cfg.mission && s.cfg.mission.noTips) && s.live && !this.steps.length && !this.told && s.faction === 'man' && !this.known.retreat && !this.app.input.ptrs.size && s.mine().some(q => q.unit !== 'flagship' && q.state === 'fight' && q.hp < q.hpMax * 0.55)) { this.told = true; this.home = now + 6000; this.app.hud.teach(t('teach.retreat')); return; } // the way out of a fight, said when it is needed
    if (this.salvo && (s.view.tick > this.salvo.until || !this.salvo.ids.some(id => s.squad(id)))) this.again(null); if (this.steps[0] === 'home' && this.app.input.sel.length < 3) { this.steps.unshift('trio'); this.cur = null; this.at = now; this.wait = 600; }
    { const T = this.app.tide(); if (T && T.on && s.cfg.lesson === 2 && !this.bars && s.live && !(this.app.radioUp && now < this.app.radioUp) && !this.app.radioQ.length && !this.app.input.ptrs.size) { this.bars = true; this.home = now + 7000; this.cur = null; this.at = now; const e = this.app.hud.e.bd; e.classList.add('look'); setTimeout(() => e.classList.remove('look'), 7000); this.app.hud.teach(t('teach.bars')); return; } } /* the two homes, the moment they appear, whatever step he is at */
    const k = this.steps[0]; if (!k || !s.live || this.app.radioUp) { if (this.cur) { this.app.hud.teach(null); this.cur = null; } return; }
    if (!this.cur) { if (now - this.at < this.wait) return; if (this.done.has(k) && k !== 'far') return this.next(300); if (!this.can(k)) return; this.cur = k; this.at = now; }
    if (this.app.cfg.lesson === undefined && now - this.at > AGAIN + 2 * ROUND && k !== 'arcs') { if (k === 'trio' || k === 'home') this.steps = [k]; return this.next(900); } /* in an ordinary match a hint is offered three times; in a lesson until it is done */
    if (this.seen(k)) { this.app.sound('confirm'); return this.next(900); }
    if (k === 'hooked' && now - this.at > 4000) { const f = s.view.cores.find(o => o.owner !== s.me && !o.out), near = f && s.mine().some(q => q.unit !== 'flagship' && (q.pending || (q.order && dist(q.order, f) < 3600) || dist(q, f) < 3600)); if (!near) { this.steps.unshift(...(s.mine().length > 4 ? ['hook'] : ['army', 'hook'])); this.done.delete('hook'); this.done.delete('army'); this.cur = null; this.at = now; this.wait = 0; return; } } // beaten back: once more
    if (this.app.input.ptrs.size) return; // nobody talks while the finger is busy
    const n = now - this.at, r = n < AGAIN ? 0 : (n - AGAIN) % ROUND, fk = s.faction === 'fall' && has('teach.' + k + '_fall') ? k + '_fall' : k, two = has('teach2.' + fk) ? 'teach2.' + fk : 'teach.' + fk; this.app.hud.teach(n < 5500 ? t('teach.' + fk) : n >= AGAIN && r < 5500 && k !== 'arcs' ? t(two) : null);
    // nothing in the picture to show it with: go where there is
    if (n > 4000 && !this.app.fired && /* never once shots have been fired: then the eye belongs to the fight */ !WATCH.has(k) && !this.app.input.main && !this.app.follow && now - (this.app.movedAt || 0) > 2500 && now - (this.back || 0) > 4000 && !this.path(k)) {
      this.back = now; const c = s.core(), v = s.view, f = k === 'wait' && v.stars.find(o => o.state === 'falling'), near = k === 'winch' && v.stars.filter(o => o.state === 'free' && s.can({ type: 'winch', star: o.id }).ok)[0], q = near ? near : k === 'far' ? s.mine().find(q => this.far(q)) : f ? { x: f.tx * 0.8 + (c ? c.x * 0.2 : 0), y: f.ty * 0.8 + (c ? c.y * 0.2 : 0) } : !HOME.has(k) && s.mine().find(q => q.unit !== 'flagship' && !q.pending), to = q || (c && { x: c.x * 0.86, y: c.y * 0.86 }); if (to) this.app.jump(to);
    }
  }
  /** The Falling pull only where they have landed: first a throw that comes down beside a star. */
  toStar(w, on) {
    const s = this.app.session, B = this.app.overlay.badges.filter(b => b.q.owner === s.me && on(b) && !b.q.pending && s.can({ type: 'launch', squad: b.q.id, vx: 1000, vy: 0, ticks: 60 }).ok), R = (s.data.THROW || {}).reach || 1e9; let best = null;
    for (const b of B) for (const o of s.view.stars) if (o.state === 'free') { const d = dist(o, b.q); if (d < R * 0.9 && d > 1300 && (!best || d < best.d)) best = { b, o, d }; } if (!best) return null;
    const { b, o } = best, k = this.app.input.scale(b.q), X = (o.x - b.q.x) * k.x / 4.2, Y = (o.y - b.q.y) * k.y / 4.2, L = Math.hypot(X, Y) || 1, u = (L + 20) / L; return { a: { x: b.bx, y: b.by }, b: { x: b.bx - X * u, y: b.by - Y * u }, sling: { x: X / L, y: Y / L } };
  }
  /** Where the ghost finger goes, on screen: {a, b?, hold?, ring?, wheel?, sling?} */
  path(k) {
    const s = this.app.session, w = o => this.app.r.worldToScreen(o.x, o.y), st = this.app.size(), on = p => p.x > 120 && p.x < st.w - 190 && p.y > 70 && p.y < st.h - 40, mid = p => ({ x: clamp(p.x, 130, st.w - 200), y: clamp(p.y, 90, st.h - 60) }), c = s.core();
    if (k === 'trio') { const sel = this.app.input.sel, R = new Set(this.ready().map(q => q.id)), b = this.app.overlay.badges.find(b => R.has(b.q.id) && !sel.includes(b.q.id) && !b.lead && !b.off); return b ? { a: { x: b.bx, y: b.by }, tap: true } : null; }
    if (k === 'home') { const f = s.view.cores.find(o => o.owner !== s.me && !o.out); return f ? { a: this.mini(f), tap: true } : null; }
    if (k === 'winch') { const ok = s.view.stars.filter(o => o.state === 'free' && s.can({ type: 'winch', star: o.id }).ok); if (s.faction === 'fall' && !ok.length) return this.toStar(w, on); const o = ok.map(o => ({ p: w(o), d: c ? dist(o, c) : 0 })).filter(x => on(x.p)).sort((a, b) => a.d - b.d)[0]; return o && { a: o.p, hold: true }; }
    if (k === 'fling') { const p = c && w(c); return p && on(p) ? { a: p, b: mid({ x: p.x + 130, y: p.y }), hold: true } : null; }
    if (k === 'buy' || k === 'army') { const e = this.app.hud.cells.find(c => s.can({ type: 'buy', unit: c.u }).ok), r = e && this.app.rectOf(e.el); return r && { a: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, tap: true }; }
    if (k === 'sum') { const r = this.app.rectOf(this.app.hud.e.bd); return { a: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, tap: true }; } if (WATCH.has(k)) return null;
    const mini = o => this.mini(o);
    if (k === 'hook') { const f = s.view.cores.find(o => o.owner !== s.me && !o.out), r = this.app.rectOf(this.app.hud.e.all); return f ? { a: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, b: mini(f) } : null; }
    if (k === 'will' && this.app.input.ring) { const p = w(this.app.input.ringAt()); return { a: p, b: mid({ x: p.x + 170, y: p.y }) }; }
    const free = q => (k !== 'throw' && k !== 'together') || (!q.pending && s.can({ type: 'launch', squad: q.id, vx: 1000, vy: 0, ticks: 60 }).ok), B = this.app.overlay.badges.filter(b => s.own(b.q) && b.q.unit !== 'flagship' && on(b) && (k !== 'far' || this.far(b.q)) && free(b.q)).map(b => ({ x: b.bx, y: b.by, q: b.q })); if (!B.length) return null; const mk = k === 'together' && this.app.input.marks().filter(m => m.at - s.view.tick > 60).sort((x, y) => y.at - x.at)[0], T = s.data.THROW || {}, meets = x => { const D = dist(x.q, mk), left = mk.at - s.view.tick - (x.q.eta || 0) - 25; return D < (T.reach || 1e9) * 0.95 && left > Math.max(T.minTicks || 0, D / T.max) && left < Math.min(T.maxTicks || 999, D / T.min); }; if (mk && !B.some(meets)) return null; /* nobody can still join that landing: wait for the next */ const b = (mk ? B.find(meets) : B.slice().sort((x, y) => Math.hypot(y.q.x, y.q.y) - Math.hypot(x.q.x, x.q.y)).find(x => !x.q.pending)) || B[0], foot = { x: b.x, y: b.y + 32 };
    if (k === 'away') return { a: b, b: mini({ x: c ? c.x * 0.1 : 0, y: s.view.field.r * 0.3 }) }; if (k === 'wait') { const o = s.view.stars.find(o => o.state === 'falling'), p = o && w({ x: o.tx, y: o.ty }); return o ? { a: b, b: on(p) ? p : mini({ x: o.tx, y: o.ty }) } : null; }
    if (k === 'circle' || k === 'small') return { a: b, b: { x: b.x + (k === 'small' ? clamp((this.app.input.lastR || 1500) * 0.55 * this.app.input.scale(b.q).x, 40, 80) : 100), y: foot.y }, ring: true };
    if (k === 'throw' || k === 'together') { const m = mk, L = w(m || { x: 0, y: 0 }), d = dist(foot, L) || 1, ux = (L.x - foot.x) / d, uy = (L.y - foot.y) / d, len = m ? d / 4.2 + 20 : k === 'together' ? 128 : 80; return { a: b, b: { x: b.x - ux * len, y: b.y - uy * len }, sling: { x: ux, y: uy } }; }
    const L = w({ x: 0, y: 0 }), d = dist(b, L) || 1, to = mid({ x: b.x + (L.x - b.x) / d * 190, y: b.y + (L.y - b.y) / d * 130 }); return { a: b, b: to, wheel: k === 'then' };
  }
  draw(ov, now) {
    const C = this.cap; if (this.app.input.aim || this.app.hud.card || (C ? !C.from : !this.cur || (now - this.at < SHOW && !(this.cur === 'together' && this.app.input.marks().length)))) return; const at = C ? C.at : this.at, a0 = C && this.place(C.from), b0 = C && (C.pulled ? a0 && { x: a0.x + (a0.x > this.app.size().w / 2 ? -130 : 130), y: a0.y } : C.to && this.place(C.to)), P = C ? a0 && { a: a0, b: b0 || undefined, tap: !b0 && !C.hold, hold: C.hold, wheel: C.wheel && !!b0 } : this.path(this.cur); if (!P) return; const g = ov.g, round = (now - at) % 5200; if (round > 2600) return; /* shows, then leaves the field alone for as long */ const u = round / 2600, k = clamp(P.hold ? (u - 0.45) / 0.3 : (u - 0.15) / 0.45, 0, 1), e = k * k * (3 - 2 * k), a = P.b ? { x: P.a.x + (P.b.x - P.a.x) * e, y: P.a.y + (P.b.y - P.a.y) * e } : P.a;
    g.globalAlpha = Math.min(1, u * 8, (1 - u) * 6); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6; const r = dist(P.a, a);
    if (P.ring) { g.beginPath(); g.ellipse(P.a.x, P.a.y, Math.max(4, r), Math.max(3, r * 0.8), 0, 0, 7); g.stroke(); } else if (P.b) { g.setLineDash([4, 6]); g.beginPath(); g.moveTo(P.a.x, P.a.y); g.lineTo(a.x, a.y); g.stroke(); if (P.sling) { g.setLineDash([2, 7]); g.beginPath(); g.moveTo(P.a.x, P.a.y); g.lineTo(P.a.x + P.sling.x * r * 3.2, P.a.y + P.sling.y * r * 3.2); g.stroke(); } g.setLineDash([]); }
    if (P.hold) { g.lineWidth = 3; g.beginPath(); g.arc(P.a.x, P.a.y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(u / 0.42, 0, 1)); g.stroke(); } if (P.wheel && u > 0.62) for (let i = 0; i < 4; i++) { const x = Math.PI / 2 * i; g.beginPath(); g.arc(P.b.x, P.b.y, 46, x - 0.6, x + 0.6); g.stroke(); }
    const s = P.tap ? 18 - 4 * Math.sin(Math.min(1, u * 2) * Math.PI) : 18; g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(a.x, a.y, s, 0, 7); g.stroke(); g.save(); g.translate(a.x, a.y); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.fillStyle = 'rgba(5,8,14,.6)'; const H = HAND ||= new Path2D('M-4 3V-3A4 4 0 0 1 4 -3V14L15 17Q19 18 18 23L16 36H1L-9 22Q-11 17 -6 18L-4 20Z'); g.fill(H); g.stroke(H); g.restore(); /* a hand, so that nobody takes it for an order of his own */ g.globalAlpha = 1;
  }
}
