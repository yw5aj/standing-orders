// The hand. One rule: what a finger starts on decides what the gesture is. Empty space pans; a star is held; a squad is dragged,
// and dragging means something else for each people: an order (man), a circle (slow), a pull of the sling (fall).
import { t } from './i18n.js';
import { C, dist, clamp, petal, besideMap, sling, meet, settled } from './geom.js';
export const HOLD = { pull: 600, core: 450, leave: 1200, retreat: 500, wheel: 380 }, DRAG = 10, GRAB = 30, WHEEL = ['fight', 'surround', 'back', 'hold'];

export class Input {
  /** app: {session, r, overlay, hud, stage, toStage(e), size(), pan, zoomTo, jump, camTo, sound(name), toast(text), know(k)} */
  constructor(app) {
    this.app = app; this.sel = []; this.aim = null; this.ring = null; this.pend = []; this.ends = new Map(); this.ptrs = new Map(); this.waits = new Map(); this.main = null; this.pinch = null; this.keys = new Set(); this.off = [];
    const st = app.stage, on = (el, ty, f, o) => { el.addEventListener(ty, f, o); this.off.push(() => el.removeEventListener(ty, f, o)); };
    on(st, 'pointerdown', e => this.down(e)); on(st, 'pointermove', e => this.move(e)); on(st, 'pointerup', e => this.up(e)); on(st, 'pointercancel', e => this.cancel(e)); on(st, 'lostpointercapture', e => this.cancel(e));
    on(st, 'contextmenu', e => e.preventDefault()); on(st, 'wheel', e => this.wheel(e), { passive: false }); on(window, 'keydown', e => this.key(e)); on(window, 'keyup', e => this.keys.delete(e.code)); on(window, 'blur', () => { this.keys.clear(); this.abort(); });
  }
  dispose() { this.off.forEach(f => f()); this.off = []; }
  get s() { return this.app.session; }
  buzz(p) { if (this.app.buzz === false) return; try { navigator.vibrate && navigator.vibrate(p); } catch { /* not allowed */ } }

  // ---------------------------------------------------------------- what is under the finger
  /** Nearest thing on the ground within reach; f filters. */
  near(list, p, f, rad) { let b = null, bd = rad; for (const o of list) if (f(o)) { const q = this.app.r.worldToScreen(o.x, o.y), d = dist(p, q); if (d < bd) { bd = d; b = o; } } return b && { o: b, d: bd }; }
  squadAt(p, f, rad = GRAB) { let b = null, bd = rad; for (const k of this.app.overlay.badges) if (f(k.q)) { const d = Math.min(dist(p, k) + 8, dist(p, { x: k.bx, y: k.by })) - (this.sel.includes(k.q.id) ? 9 : 0); if (d < bd) { bd = d; b = k.q; } } return b && { o: b, d: bd }; }
  /** A star on the field; one still falling is found where it will land. */
  starAt(p, rad = GRAB) { return this.near(this.s.view.stars.flatMap(o => (o.state === 'falling' ? [{ ...o, x: o.tx, y: o.ty }, o] : [o])) /* one still in flight, too: it means the place where it will lie */, p, o => o.state === 'free' || o.state === 'winched' || o.state === 'falling', rad); }

  // ---------------------------------------------------------------- pointers
  down(e) {
    const g = e.target.closest && e.target.closest('[data-g]'); if (!g || !this.s || this.s.paused || this.s.over()) return; if (e.button > 0) { if (e.button === 2) this.abort(); return; }
    e.preventDefault(); const p = this.app.toStage(e), kind = g.dataset.g, now = performance.now(), P = { id: e.pointerId, kind, el: g, p, p0: p, trail: [{ ...p, t: now }], t0: now, moved: false }; this.app.moved();
    if (kind !== 'mini' && this.main) { this.abort(); this.app.sound('cancel'); this.app.know('cancel'); return; } // a second finger while the first is aiming: call it off
    if (kind === 'map' && this.app.hud.onDeck(p)) { if (this.sel.length) this.select([]); return; } // steel, not sky: the hand is empty again
    if (kind === 'map') {
      const other = [...this.ptrs.values()].filter(q => q.kind === 'map' || q.kind === 'thing');
      if (other.length === 1) { this.ptrs.set(P.id, P); this.capture(e); other[0].kind = 'map'; other[0].moved = P.moved = true; this.pinch = { a: other[0], b: P, d: dist(other[0].p, p), z: this.app.r.camera.zoom, m: this.mid(other[0], P) }; return; } if (other.length > 1) return;
      const st = this.app.size(), edge = p.x < 28 || p.x > st.w - 28 || p.y > st.h - 20;
      if ((!edge || this.squadAt(p, q => this.s.own(q), 22)) && this.s.live && !(this.aim && this.aim.armed)) this.grab(P);
    }
    if (kind === 'card') { P.squad = Number(g.dataset.id); P.group = this.app.hud.groupOf(P.squad); } if (kind === 'all' && !this.s.live) return;
    this.ptrs.set(P.id, P); this.capture(e); g.classList.add('down'); if (kind === 'mini') this.miniTo(p);
  }
  /** Decide, once, what this finger holds. */
  grab(P) {
    const s = this.s, p = P.p, star = this.starAt(p), core = s.core(), R = this.ring, inRing = R && dist(this.app.r.screenToWorld(p.x, p.y), this.ringAt()) < R.r * 1.05;
    const sq = this.squadAt(p, q => s.own(q)), c = core && !core.out && this.near([core], p, () => true, 38); if (inRing) { P.ring = true; P.kind = 'thing'; return; }
    if (sq) { P.squad = sq.o.id; P.group = this.app.overlay.together(P.squad); } if (star && !(sq && sq.d + 6 < star.d)) P.star = star.o.id; else if (star && star.d < 22) P.over = star.o.id; /* a squad passing over a star: dragged it is the squad, held it is the star */
    if (P.squad === undefined) { const T = this.app.overlay.turn(p); if (T) { P.turn = T; P.star = P.core = P.over = undefined; P.kind = 'thing'; return; } }
    const own = core && !core.out && this.near(this.app.r.starAt ? s.view.stars.map(o => (o.state === 'core' ? { ...o, ...this.app.r.starAt(o.id) } : o)) : s.view.stars, p, o => o.state === 'core' && o.by === s.me, 24), k = own && (!c || own.d < c.d) ? own : c;
    if (k && !(sq && sq.d < k.d) && !(star && star.d < k.d)) { P.core = core.id; P.pick = own ? own.o.id : null; P.squad = P.star = undefined; }
    if (P.squad !== undefined || P.star !== undefined || P.core !== undefined) P.kind = 'thing';
  }
  capture(e) { try { this.app.stage.setPointerCapture(e.pointerId); } catch { /* synthetic events */ } }
  mid(a, b) { return { x: (a.p.x + b.p.x) / 2, y: (a.p.y + b.p.y) / 2 }; }

  move(e) {
    const p = this.app.toStage(e), P = this.ptrs.get(e.pointerId); if (!P || !this.s || this.s.paused) return; const last = P.p; P.p = p; P.trail.push({ ...p, t: performance.now() }); if (P.trail.length > 40) P.trail.shift();
    if (this.pinch && (P === this.pinch.a || P === this.pinch.b)) { const q = this.pinch, d = dist(q.a.p, q.b.p), m = this.mid(q.a, q.b); this.app.zoomTo(q.z * d / Math.max(20, q.d), m); this.app.pan(m.x - q.m.x, m.y - q.m.y); q.m = m; return; }
    if (!P.moved && dist(p, P.p0) > DRAG) { P.moved = true; if (P.kind === 'thing') this.begin(P); if (P.kind === 'all') this.everybody(P); }
    if (!P.moved) return; if (P.kind === 'mini') return this.miniTo(p); if (P.kind === 'map') { if (this.aim && this.aim.armed) this.aim.pt = p; else { this.app.pan(p.x - last.x, p.y - last.y); this.app.know('pan'); } return; }
    if (P.kind === 'card' && !P.out) this.swipe(P); if (this.aim && this.main === P) this.aim.pt = p;
  }
  /** The finger has started to drag a thing. */
  begin(P) {
    const s = this.s, F = s.faction, a = this.aim; if (a && a.lever && this.main === P) return; if (this.main === P) { this.aim = null; this.main = null; } // a hold not yet full is only a drag that began slowly
    if (!s.live) { P.kind = 'map'; return; } const set = x => { this.main = P; this.aim = { pt: P.p, ...x }; this.app.hud.closeCard(); };
    if (P.turn) return set({ kind: 'turn', ...P.turn });
    if (P.ring) return set({ kind: 'will' });
    if (P.squad === undefined) { P.kind = 'map'; return; } // a star or a core: only a hold means something, a drag moves the view
    const q = s.squad(P.squad), lent = !!q && q.owner !== s.me; if (lent && s.hand(q) !== 'fall') { this.select([P.squad]); return set({ kind: 'order', lead: P.squad, p0: P.p0, lent: true }); }
    if (F === 'man' && !lent) { if (!this.sel.includes(P.squad)) this.select(P.group || [P.squad]); return set({ kind: 'order', lead: P.squad, p0: P.p0 }); }
    if (F === 'slow' && !lent) { this.ring = null; return set({ kind: 'circle', squad: P.squad }); }
    { const G = this.app.overlay.together(P.squad), free = id => { const o = s.squad(id); return o && !o.pending && !this.pend.some(q => q.squad === id) && s.can({ type: 'launch', squad: id, vx: 1000, vy: 0, ticks: 60 }).ok; }; if (!free(P.squad)) P.squad = G.find(free) ?? P.squad; } /* of several on one spot the next one that is ready */ this.select([P.squad]); { const c = this.app.r.camera; set({ kind: 'throw', squad: P.squad, p0: P.p0, from: { x: c.x, y: c.y }, direct: lent && F !== 'fall' }); }
  }
  /** The button for all, dragged: an order to everybody, or the whole body and a place. */
  /** Everybody who is free to go: a squad that holds a rope stays with its star (it can still be sent by itself). */
  free() { const L = this.s.mine().filter(q => q.unit !== 'flagship'), F = L.filter(q => !(q.far > 0) /* a year away: called by itself or not at all */ && q.state !== 'winch' && !(q.order && q.order.type === 'winch')); return F.length ? F : L; }
  everybody(P) { const L = this.free(); if (!L.length || !this.s.live) return; this.app.hud.closeCard(); this.main = P; if (this.s.faction === 'slow') { this.ringAll(); this.aim = { kind: 'will', pt: P.p, card: true }; return; } this.select(L.map(q => q.id)); this.whole = true; this.aim = { kind: 'order', lead: L[0].id, pt: P.p, card: true }; }
  /** Down the strip with one finger: everybody it passes comes along; leave the strip sideways and it is an order. */
  swipe(P) {
    const z = this.app.hud.stripRect(); if (!z || this.s.faction !== 'man') { P.out = true; return; } const inside = this.app.hud.L ? this.app.hud.onDeck(P.p) : this.app.lefty ? P.p.x > z.x - 10 : P.p.x < z.x + z.w + 10;
    if (inside) { const ids = this.app.hud.cardsBetween(P.p0.y, P.p.y, P.p0.x, P.p.x); if (ids.length > P.group.length) { P.swept = ids; this.select(ids); } return; }
    P.out = true; if (!P.swept && !P.group.some(id => this.sel.includes(id))) this.select(P.group); if (!this.s.live) return; this.main = P; this.aim = { kind: 'order', lead: this.sel.includes(P.squad) ? P.squad : this.sel[0], pt: P.p, card: true }; this.app.hud.closeCard();
  }

  up(e) {
    const P = this.ptrs.get(e.pointerId); if (!P) return; this.drop(P); if (this.pinch && (P === this.pinch.a || P === this.pinch.b)) { this.pinch = null; return; } if (!this.s || this.s.paused || P.dead) { if (this.main === P || !this.main) { this.main = null; if (this.aim && !this.aim.armed) this.aim = null; } return; }
    const a = this.aim; if (a && this.main === P) { this.main = null; if (a.kind === 'pull' && !a.full && !P.moved) { this.aim = null; return this.tapMap(P, P.t0); } if (a.kind === 'retreat') { this.aim = null; return this.tapMap(P, P.t0); } if (a.kind === 'throw' || a.wheel) { const q = settled(P.trail, performance.now()); a.pt = { x: q.x, y: q.y }; } this.refresh(true); return this.commit(); }
    if (P.kind === 'mini' && !P.moved && this.gathered()) return this.sendTo(P.p, true);
    if (P.moved || (this.app.tips && this.app.tips.used.has(P.id))) return;
    if (P.kind === 'all') return this.tapAll(); if (P.kind === 'card') return this.tapSquad(P.squad, P.t0, true); if (P.kind === 'map' || P.kind === 'thing') this.tapMap(P, P.t0);
  }
  drop(P) { this.ptrs.delete(P.id); P.el.classList.remove('down'); try { this.app.stage.releasePointerCapture(P.id); } catch { /* already gone */ } }
  cancel(e) { const P = this.ptrs.get(e.pointerId); if (!P) return; this.ptrs.delete(P.id); P.el.classList.remove('down'); this.pinch = null; if (this.main === P) { this.main = null; this.aim = null; } }
  /** Forget every gesture in progress without sending anything. */
  abort() { this.aim = null; this.main = null; this.pinch = null; for (const P of this.ptrs.values()) { P.kind = 'none'; P.dead = true; P.moved = true; P.el.classList.remove('down'); } }
  wheel(e) { if (!this.s || !e.target.closest('[data-g=map]')) return; e.preventDefault(); this.app.zoomTo(this.app.r.camera.zoom * Math.exp(-e.deltaY * 0.0012), this.app.toStage(e)); }
  miniTo(p) { const w = this.app.hud.miniWorld(p); if (w) this.app.camTo(w); }

  // ---------------------------------------------------------------- taps
  select(ids) { this.sel = ids; this.whole = false; this.app.hud.touch(); }
  tapSquad(id, now, card) {
    const s = this.s, q = s.squad(id); if (!q) return; const dbl = this.lastTap && this.lastTap.id === id && now - this.lastTap.at < 380; this.lastTap = { id, at: now }; this.app.sound('select');
    if (dbl && !(card && this.app.hud.groupOf(id).length > 1)) { if (card) return this.app.jump(q); return this.select(s.mine().filter(o => o.unit === q.unit).map(o => o.id)); }
    if (s.faction === 'fall' && q.owner === s.me && !dbl) { const G = card ? this.app.hud.groupOf(id) : this.app.overlay.together(id), on = G.every(x => this.sel.includes(x)); if (card && !on && G.length === 1) this.app.jump(q); return this.select(on ? this.sel.filter(x => !G.includes(x)) : [...this.sel, ...G.filter(x => !this.sel.includes(x))]); } /* the Falling gather: each tap adds one or puts it back; a tap on a rival's core throws them all there */
    const G = card ? this.app.hud.groupOf(id) : this.app.overlay.together(id), at = this.sel.length === 1 ? G.indexOf(this.sel[0]) : -1; if (card && s.faction !== 'man') { const n = G[(at + 1) % G.length]; this.select([n]); return this.app.jump(s.squad(n) || q); } if (G.length > 1) { const all = this.sel.length === G.length && G.every(x => this.sel.includes(x)); return this.select(all ? [G[0]] : at >= 0 && at < G.length - 1 ? [G[at + 1]] : at >= 0 ? [] : G); } /* all of a kind, then one after the other, then nobody */ this.select(this.sel.length === 1 && this.sel[0] === id ? [] : [id]);
  }
  /** Falling: are squads chosen that a tap on a rival's core would send? */
  gathered() { return this.s.live && (this.s.faction === 'fall' ? this.sel.length > 0 : this.s.faction === 'man' && this.whole && this.sel.length > 1); }
  /** A group in the hand goes where he taps: a home, a squad, a star, a bare place, on the field or on the small map. */
  sendTo(p, mini) {
    const s = this.s, r = this.app.r; if (s.faction === 'man') { this.aim = { kind: 'order', lead: this.sel[0], pt: p, card: true }; this.refresh(true); if (!this.aim) return; this.aim.cancel = false; return this.commit(); }
    const w = mini ? this.app.hud.miniWorld(p) : r.screenToWorld(p.x, p.y); if (!w) return; const reach = mini ? s.view.field.r * 2.08 / this.app.rectOf(this.app.hud.e.mini).w * 18 : 0, c = mini ? s.view.cores.filter(k => !k.out && dist(k, w) < reach).sort((x, y) => dist(x, w) - dist(y, w))[0] : (this.near(s.view.cores, p, k => !k.out, 40) || {}).o, foe = !c && !mini && this.squadAt(p, q => !s.own(q)), st = !c && !foe && !mini && this.starAt(p); let to = c || (foe && foe.o) || w;
    if (st) { const h = s.squad(this.sel[0]) || s.core() || { x: 0, y: 0 }, d = Math.max(1, dist(h, st.o)), k = Math.min(1, 2.4 * C / d); to = { x: st.o.x + (h.x - st.o.x) * k, y: st.o.y + (h.y - st.o.y) * k }; } /* beside a star, near enough to pull it */
    this.salvo(this.clampW(to), mini);
  }
  /** All that are chosen to one place, together; too far for one arm they go by a stop, and the picture shows both arcs until they are down. */
  salvo(to, mini) {
    const ids = this.sel.slice(), c = { type: 'launch', ...(ids.length > 1 ? { squads: ids } : { squad: ids[0] }), x: Math.round(to.x), y: Math.round(to.y) }, way = this.s.relay(c); if (!this.send(c, 'cast')) return;
    this.arcs ||= new Map(); for (const q of way || []) this.arcs.set(q.squad, q); if (this.app.teach) this.app.teach.sent(ids); if (mini && way && way[0]) { const q = this.s.squad(way[0].squad), b = way[0].stop || to; if (q) this.app.jump({ x: (q.x * 2 + b.x) / 3, y: (q.y * 2 + b.y) / 3 }); } /* ordered on the small map: back to where it begins */ this.select([]);
  }
  tapAll() { if (this.s.faction === 'slow') return this.ringAll(); const ids = this.free().map(q => q.id); this.select(this.sel.length === ids.length ? [] : ids); this.whole = this.sel.length > 1; }
  tapMap(P, now) {
    const s = this.s, p = P.p, a = this.aim, hud = this.app.hud, w = this.app.r.screenToWorld(p.x, p.y); if (a && a.armed) { a.pt = p; this.refresh(); return this.commit(); }
    if (this.gathered() && !(P.squad !== undefined && s.squad(P.squad))) { hud.closeCard(); return this.sendTo(p); }
    if (hud.card) { hud.closeCard(); if (P.squad === undefined && P.star === undefined && P.core === undefined) return; }
    if (this.ring && s.live) { if (P.ring) { this.ring = null; this.app.sound('cancel'); this.app.hud.touch(); return; } this.aim = { kind: 'will', pt: p, tap: true }; this.refresh(); return this.commit(); }
    const W = s.view.me.will; if (W && dist(w, W) < Math.max(1.5 * C, W.r * 0.35)) return this.unwill(); const W2 = s.view.me.will2; if (W2 && dist(w, W2) < Math.max(1.5 * C, W2.r * 0.35)) return this.unwill(1);
    if (P.squad !== undefined && P.star === undefined) return this.tapSquad(P.squad, now); if (P.star !== undefined) { const F = s.mine().filter(q => q.state === 'fight' && dist(this.app.r.worldToScreen(q.x, q.y), p) < 120); if (F.length) { const b = this.squadAt(p, q => s.own(q), 60); return b ? this.tapSquad(b.o.id, now) : undefined; } /* in a fight the tap was meant for a squad that has moved on */ return hud.starCard(P.star, p); } if (P.core !== undefined) { const L = this.app.tide() && P.pick && this.near(s.view.stars.map(o => ({ ...o, ...((this.app.r.starAt && this.app.r.starAt(o.id)) || {}) })), p, o => o.state === 'core' && o.by === s.me && o.boundAt > s.view.tick, 26); return L ? hud.looseCard(L.o.id, p) : hud.coreCard(s.core(), p, P.pick); }
    const foe = this.squadAt(p, q => !s.own(q)); if (foe) return hud.foeCard(foe.o, p); const st = this.starAt(p); if (st) return hud.starCard(st.o.id, p); const c = this.near(s.view.cores, p, k => !k.out, 40); if (c) return hud.coreCard(c.o, p);
    if (this.sel.length) this.select([]);
  }

  // ---------------------------------------------------------------- the circle of the slow
  ringAt() { const R = this.ring, q = R && this.s.squad(R.squad); return q ? { x: q.x + R.dx, y: q.y + R.dy } : R; }
  inside(c, r) { return this.s.mine().filter(q => dist(q, c) <= r); }
  ringAll() { const m = this.s.mine(); if (!m.length || !this.s.live) return; const x = m.reduce((a, q) => a + q.x, 0) / m.length, y = m.reduce((a, q) => a + q.y, 0) / m.length, r = Math.max(2 * C, ...m.map(q => dist(q, { x, y }) + C)); this.setRing({ squad: m[0].id, dx: x - m[0].x, dy: y - m[0].y, r: Math.round(r) }); }
  setRing(o) { this.ring = { act: 'go', ...o }; this.app.sound('open'); this.app.know('circle'); this.app.hud.touch(); }
  setAct(act) { const R = this.ring; if (!R) return; const again = R.act === act; R.act = act; if (act === 'hold' && !again) this.app.toast(t('hud.leaveHow')); /* it cannot be undone for a minute: said first, done at the second tap */ if (act === 'hold' && again) { const L = new Set(this.inside(this.ringAt(), R.r).map(q => q.id)); if (this.s.mine().filter(q => !L.has(q.id)).length < 2) { R.act = 'go'; this.app.toast(t('hud.leaveTwo')); this.app.sound('deny'); return this.app.hud.touch(); } /* it takes two to fetch the others back */ const c = this.ringAt(), x = Math.round(c.x), y = Math.round(c.y); if (this.send({ type: 'will', x, y, r: R.r, act, tx: x, ty: y })) this.ring = null; } this.app.hud.touch(); }
  unwill(i) { if (this.send({ type: 'unwill', ...(i ? { i } : {}) }, 'cancel')) this.app.know('unwill'); }

  // ---------------------------------------------------------------- what the gesture means at this moment
  clampW(p) { const R = this.s.view.field.r * 0.98, d = Math.hypot(p.x, p.y), k = d > R ? R / d : 1; return { x: Math.round(p.x * k), y: Math.round(p.y * k) }; }
  /** A place the mission has marked, under this point: a small ring of light, or where a hint sends him. */
  markAt(p) { const s = this.s, r = this.app.r, T = this.app.teach, L = ((s.view.mission || {}).rings || []).filter(o => o.max < 6 * C).map(o => ({ x: o.x, y: o.y, r: Math.max(30, o.max * this.scale(o).x) })), t = T && T.cap && String(T.cap.to || '').startsWith('at:') && T.spot(T.cap.to); if (t) L.push({ ...t, r: 30 }); return L.find(o => dist(r.worldToScreen(o.x, o.y), p) < o.r) || null; }
  /** Runs every frame, since the camera and the field move under the finger. */
  refresh(last) {
    const a = this.aim, s = this.s; if (!a || !s || !a.pt) return; const { r, hud } = this.app; a.bad = a.kind === 'pull' || a.kind === 'throw' || a.kind === 'turn' ? a.bad : null; /* a throw is reckoned only when something has changed: what was wrong with it stays wrong */ const mini = a.kind === 'order' || a.kind === 'will' || a.kind === 'ignite' ? hud.overMini(a.pt) : false, at = () => (mini ? hud.miniWorld(a.pt) : r.screenToWorld(a.pt.x, a.pt.y)); a.mini = mini; if (a.kind === 'order' || a.kind === 'will' || a.kind === 'ignite') { const d = a.p0 ? dist(a.pt, a.p0) : 99; if (d > 34) a.away = true; a.mark = a.kind === 'order' && !mini && !(a.away && d < 24) ? this.markAt(a.pt) : null; a.cancel = !a.armed && ((hud.L ? hud.onDeck(a.pt) : a.card && hud.overLeft(a.pt)) || (d < 24 && !a.mark)); } /* back on the squad: never mind. But a short way that ends on a marked place is an order like any other */
    if (a.kind === 'order') {
      const q = s.squad(a.lead); if (!q) return this.abort(); if (!this.sel.length) this.sel = [a.lead];
      if (a.wheel) { const k = petal(a.pt.x - a.wheel.x, a.pt.y - a.wheel.y); a.mini = !!a.wheel.mini; if (k === -1 && !a.wheel.mini) { a.wheel = null; a.pick = null; a.still = null; } else { const was = a.pick; a.pick = k === null || k === -1 ? null : WHEEL[k]; if ((s.view.me.pledge || {}).road === 'double') { const n = performance.now(); if (a.pick !== was) a.petAt = n; if (a.pick && a.pick !== a.first && n - a.petAt > 450 && !a.first) { a.first = a.pick; this.buzz(12); this.app.sound('focusOn'); } if (!a.pick) a.first = null; } /* two orders in one: rest on the first, slide on to the second */ a.world = a.wheel.world; a.cancel = false; return; } }
      a.world = a.mark ? this.clampW(a.mark) : this.clampW(at()); const foe = !mini && this.squadAt(a.pt, k => !s.own(k), 26), W = a.world, fm = mini && s.view.stars.find(o => o.state === 'falling' && dist({ x: o.tx, y: o.ty }, W) < 4 * C), mc = mini && s.view.cores.find(k => k.owner !== s.me && !k.out && dist(k, W) < 5 * C), core = mc ? { o: mc } : !mini && !foe && this.near(s.view.cores, a.pt, k => k.owner !== s.me && !k.out, 40), st = !mini && !foe && !core && this.starAt(a.pt, 26); a.foe = foe && foe.o; a.core = core && core.o; const cs = st && st.o.state !== 'falling' && q.unit !== 'flagship' && !s.hides('winch') ? s.can({ type: 'winch', star: st.o.id, squad: q.id }) : null; a.star = cs && !(cs.reason === 'busy' && st.o.by === s.me) ? st.o : null; /* pulled by another: go there, fight, go on pulling; pulled by a squad of his own: go and stand by it */
      const T = a.foe || a.core || a.star || (st && st.o); a.fall = st && st.o.state === 'falling' ? st.o : fm && !mc ? { ...fm, x: fm.tx, y: fm.ty } : null; if (a.fall && mini) a.world = { x: a.fall.x, y: a.fall.y }; if (T) a.world = { x: T.x, y: T.y }; const c = a.star ? cs : s.can({ type: 'move', squads: this.sel, ...a.world }); a.eta = Math.max(c.eta || 0, ...this.sel.map(id => (s.squad(id) || {}).eta || 0)); a.bad = c.ok ? null : c.reason; a.info = a.star ? s.pullInfo(a.star.id) : null;
      if (!a.still || dist(a.still, a.pt) > 5) a.still = { ...a.pt, t: performance.now() }; else if (!last && !a.lent && !a.star && !a.cancel && !(a.p0 && dist(a.p0, a.pt) < 28) && !(q.unit === 'flagship' && this.sel.length === 1) && performance.now() - a.still.t > HOLD.wheel) { a.wheel = mini ? { ...besideMap(this.app.rectOf(hud.e.mini), this.app.size().w), world: a.world, mini: true } : { x: a.pt.x, y: a.pt.y, world: a.world }; a.pick = null; this.app.sound('open'); this.buzz(8); this.app.know('wheel'); }
      return;
    }
    if (a.kind === 'circle') { const q = s.squad(a.squad); if (!q) return this.abort(); const w = r.screenToWorld(a.pt.x, a.pt.y); a.r = Math.round(Math.max(1.2 * C, dist(w, q))); a.c = { x: q.x, y: q.y }; const n = this.inside(q, a.r).length; if (n !== a.n) { if (a.n) this.app.sound('tap'); a.n = n; } a.secs = s.willDelay(a.r, q) / 20; { const c = s.can({ type: 'will', x: Math.round(q.x), y: Math.round(q.y), r: a.r, act: 'go', tx: Math.round(q.x), ty: Math.round(q.y) }); a.bad = c.reason === 'thinking' ? 'thinking' : null; } return; }
    if (a.kind === 'will') { const R = this.ring; if (!R) return this.abort(); a.world = this.clampW(at()); const f = !mini && (this.squadAt(a.pt, k => !s.own(k), 26) || this.near(s.view.cores, a.pt, k => k.owner !== s.me && !k.out, 40)); a.foe = f && f.o; if (f) a.world = { x: f.o.x, y: f.o.y }; if (!a.tap) a.cancel ||= dist(a.world, this.ringAt()) < Math.min(R.r * 0.4, 1.5 * C); else a.cancel = false; a.secs = s.willDelay(R.r, this.ringAt()) / 20; return; }
    if (a.kind === 'turn') { const m = a.mini = hud.overMini(a.pt), f = !m && this.near(s.view.cores, a.pt, k => !k.out, 40); a.cancel = !m && (hud.onDeck(a.pt) || dist(a.pt, r.worldToScreen(a.from.x, a.from.y)) < 24); a.world = f ? { x: f.o.x, y: f.o.y } : this.clampW(m ? hud.miniWorld(a.pt) : r.screenToWorld(a.pt.x, a.pt.y)); const n = performance.now(); if (!a.cancel && (last || !(n - (a.t || 0) < 150))) { a.t = n; const c = s.can({ type: 'launch', ...(a.ids.length > 1 ? { squads: a.ids } : { squad: a.ids[0] }), ...a.world }); a.bad = c.ok ? null : c.near ? 'tooNear' : c.reason; } return; }
    if (a.kind === 'throw') return this.pull(a);
    if (a.kind === 'fling') { const c = s.core(), dx = a.pt.x - a.menu.x, dy = a.pt.y - a.menu.y, d = Math.hypot(dx, dy); a.cancel = d < 44 || !a.star; a.dir = a.cancel ? null : { x: dx / d, y: dy / d }; if (a.dir) { const k = this.scale(c), wx = a.dir.x / k.x, wy = a.dir.y / k.y, n = Math.hypot(wx, wy), R = s.view.field.r * 1.6; a.world = { x: Math.round(c.x + wx / n * R), y: Math.round(c.y + wy / n * R) }; } return; }
    if (a.kind === 'pull') { // in the middle: pull in; a little aside: never mind; pulled right out: throw it that way
      const d = dist(a.pt, a.p0), o = s.star(a.star); a.cancel = !a.full || d > 44; a.dir = null; if (a.full && d > 90 && o) { const k = this.scale(o), wx = (a.pt.x - a.p0.x) / k.x, wy = (a.pt.y - a.p0.y) / k.y, n = Math.hypot(wx, wy), R = s.view.field.r * 1.6, w = { x: Math.round(o.x + wx / n * R), y: Math.round(o.y + wy / n * R) }; if (s.can({ type: 'fling', star: a.star, ...w }).ok) { a.cancel = false; a.dir = { x: (a.pt.x - a.p0.x) / d, y: (a.pt.y - a.p0.y) / d }; a.world = w; } } return; }
    if (a.kind === 'ignite') a.world = this.clampW(at());
  }
  /** Screen pixels per world unit around a place, along x and y. */
  scale(o) { const r = this.app.r, a = r.worldToScreen(o.x, o.y), b = r.worldToScreen(o.x + C, o.y), c = r.worldToScreen(o.x, o.y + C); return { x: Math.max(0.002, Math.hypot(b.x - a.x, b.y - a.y) / C), y: Math.max(0.002, Math.hypot(c.x - a.x, c.y - a.y) / C) }; }
  /** The sling: the pull says where it lands, the ruler says when. Among all speeds that reach the place it takes one that meets a mark already there. */
  pull(a, cut = 1) {
    const s = this.s, q = s.squad(a.squad); if (!q) return this.abort(); const S = a.direct ? (dist(a.pt, a.p0) < 24 ? null : {}) : sling(a.pt.x - a.p0.x, a.pt.y - a.p0.y); /* direct: lent for a day to one who has no sling: it lands where the finger points */ a.cancel = !S; if (!S) { a.bad = null; a.shot = a.tr = a.end = null; a.key = ''; a.met = false; return; } const key = `${Math.round(a.pt.x)},${Math.round(a.pt.y)},${Math.floor(s.view.tick / 3)}`; if (cut === 1 && key === a.key) return; a.key = key;
    const T = s.data.THROW || { min: 51, max: 102 }, k = a.scale ||= this.scale(q), L = (dist(a.pt, a.p0) - 20) * 4.2, far = this.clampW(a.direct ? this.app.r.screenToWorld(a.pt.x, a.pt.y) : { x: q.x + S.ux * L / k.x, y: q.y + S.uy * L / k.y }), R = (T.reach || 1e9) * 0.985, over = dist(q, far) / R, fr = Math.min(1, 1 / over) * cut, land = fr < 1 ? { x: Math.round(q.x + (far.x - q.x) * fr), y: Math.round(q.y + (far.y - q.y) * fr) } : far, D = Math.max(C, dist(q, land)), eta = q.eta || 0, now = s.view.tick, lo = Math.max(T.minTicks || 1, Math.ceil(D / T.max)), hi = Math.max(lo, Math.min(T.maxTicks || 999, Math.floor(D / T.min))), want = clamp(Math.round(D / (T.min + (T.max - T.min) * 0.2)), lo, hi) /* the first of several goes slowly, so that the next can still catch up with it */;
    a.land = land; a.limit = fr < 1; a.window = [eta + lo, eta + hi]; const all = this.marks(), near = all.filter(m => dist(m, land) < 4 * C), m = meet(near.map(m => m.at - now - eta), lo, hi, want), sp = d => clamp(Math.round(d), T.min, T.max); let g = s.aim({ squad: q.id, ...land, speed: sp(D / (m || want)) }); if (m && g && Math.abs(g.ticks - m) > 6) g = s.aim({ squad: q.id, ...land, speed: sp(D / m * g.ticks / m) }) || g;
    const c = g && s.can({ type: 'launch', squad: q.id, vx: g.vx, vy: g.vy, ticks: g.ticks }); a.bad = !g ? 'tooFar' : c.ok ? null : c.near ? 'tooNear' : c.reason; if (a.bad === 'tooFar' && cut > 0.7) return this.pull(a, cut - 0.06); /* a heavy star in the way can make it too far for the arm: stop where it still goes */ a.shot = g; a.tr = g && s.trace({ squad: q.id, vx: g.vx, vy: g.vy, ticks: g.ticks }); a.end = a.tr ? { x: a.tr.x, y: a.tr.y } : land; a.at = g ? now + eta + g.ticks : 0; const met = !!(m && g && Math.abs(g.ticks - m) <= 12); if (met && !a.met) { this.buzz(12); this.app.sound('focusOn'); } a.met = met; a.n = met ? 1 + near.filter(x => Math.abs(x.at - a.at) <= 20).length : 1;
  }
  /** Everything of mine that is still to land: {at (tick), x, y, unit}. */
  marks() { const v = this.s.view, F = (v.flying || []).filter(f => f.owner === this.s.me && f.unit !== 'star'), seen = new Set(F.map(f => f.id)); this.pend = this.pend.filter(p => !seen.has(p.squad) && p.at > v.tick); return [...F.map(f => { const m = this.ends.get(f.id); return { at: v.tick + (f.ticksLeft || 0), x: f.tx ?? (m ? m.x : f.x), y: f.ty ?? (m ? m.y : f.y), unit: f.unit }; }), ...this.pend]; }

  /** Sent to a core with "fall back" still in their pocket they would turn round at the door: then they go to fight, and the plate says so. */
  backs(a) { return !!a.core && !a.pick && this.sel.some(id => (this.s.squad(id) || {}).then === 'back'); }

  // ---------------------------------------------------------------- letting go
  commit() {
    const a = this.aim, s = this.s; this.aim = null; this.app.hud.touch(); if (!a) return; if (a.from) this.app.jump(a.from, true); /* the view went along with the throw; back to where the next one is taken in hand, while the first still flies */ if (a.cancel) { this.app.sound('cancel'); if (a.kind === 'order' || a.kind === 'will' || a.kind === 'throw') this.app.toast(t('hud.noOrder')); return; } const know = k => this.app.know(k);
    if (a.kind === 'order') {
      if (a.star && !a.wheel) { if (this.send({ type: 'winch', star: a.star.id, squad: a.lead }, 'buy')) { this.lastSent = [a.lead]; know('order'); know('winch'); } return; }
      if (this.send({ type: 'move', squads: this.sel.slice(), x: a.world.x, y: a.world.y, ...(a.first && a.pick && a.first !== a.pick ? { then: a.first, then2: a.pick } : a.pick ? { then: a.pick } : this.backs(a) ? { then: 'fight' } : {}) })) { this.lastSent = this.sel.slice(); if (this.whole) this.select([]); /* everybody was for this one order: the next drag means the one it touches */ know('order'); if (a.pick) { know('then'); for (const id of this.lastSent) { const q = s.squad(id); if (q) this.app.overlay.word(q.x, q.y, t('then.set', { x: t('then.' + a.pick) }), '#ffffff'); } } if (a.core) know('hook'); if (a.fall) { this.await(a.fall.id, a.lead); know('wait'); } } return;
    }
    if (a.kind === 'turn') { this.sel = a.ids.slice(); this.salvo(a.world); know('turn'); return; }
    if (a.kind === 'circle') { if (a.n) this.setRing({ squad: a.squad, dx: 0, dy: 0, r: a.r }); return; }
    if (a.kind === 'will') { const R = this.ring, c = this.ringAt(); if (this.send({ type: 'will', x: Math.round(c.x), y: Math.round(c.y), r: R.r, act: R.act, tx: a.world.x, ty: a.world.y })) { if (this.lastR && R.r < this.lastR * 0.8) know('small'); this.lastR = R.r; this.ring = null; know('will'); } return; }
    if (a.kind === 'throw') { if (!a.shot) return; const q = s.squad(a.squad); if (this.send({ type: 'launch', squad: a.squad, vx: a.shot.vx, vy: a.shot.vy, ticks: a.shot.ticks, ...(this.hollow ? { shell: true } : {}) }, 'cast')) { if (this.hollow) { this.hollow = false; return; } this.select([]); /* thrown: not in the hand any more */ this.pend.push({ squad: a.squad, at: a.at, x: a.end.x, y: a.end.y, unit: q && q.unit }); this.ends.set(a.squad, a.end); know('throw'); if (a.n > 1) know('together'); } return; }
    if (a.kind === 'pull' && a.dir) { if (this.send({ type: 'fling', star: a.star, ...a.world }, 'strike')) know('fling'); return; }
    if (a.kind === 'pull') { if (this.send({ type: 'winch', star: a.star, ...(a.by && s.squad(a.by) ? { squad: a.by } : {}) }, 'buy')) know('winch'); return; }
    if (a.kind === 'fling') { if (a.world && this.send({ type: 'fling', star: a.star.id, ...a.world }, 'strike')) know('fling'); return; }
    if (a.kind === 'ignite' && this.send({ type: 'ignite', ...a.world }, 'cast')) know('ignite');
  }
  /** A star still on its way in: the squad sent to its place pulls it as soon as it lies there, unless it has been told something else since. */
  await(star, squad) { if (!this.s.hides('winch')) this.waits.set(star, squad); }
  /** Once a tick. */
  tick() {
    for (const [id, sq] of this.waits) {
      const s = this.s, o = s.star(id), q = s.squad(sq); if (!o || !q || q.star) { this.waits.delete(id); continue; } if (o.state === 'falling' || (q.unit === 'flagship')) continue;
      const c = { type: 'winch', star: id, squad: sq }, r = s.can(c); if (r.ok) { this.waits.delete(id); if (s.issue(c).ok) { this.app.sound('buy'); this.app.know('winch'); } } else if (!['busy', 'light', 'thinking'].includes(r.reason)) { this.waits.delete(id); this.app.toast(t('reason.' + r.reason)); }
    }
  }
  send(cmd, snd = 'order') { const ids = cmd.squads || (cmd.squad !== undefined ? [cmd.squad] : []); for (const [k, q] of this.waits) if (ids.includes(q)) this.waits.delete(k); const r = this.s.issue(cmd); if (!r.ok) { this.app.toast(r.reason === 'cap' && (this.s.view.me.room || {}).cost > 0 ? t('room.full') : t('reason.' + (r.near ? 'tooNear' : r.reason === 'cap' && this.s.hides('winch') ? 'full' : r.reason || 'off'))); this.app.sound('deny'); return false; } this.app.sound(snd); return true; }
  screen() { const s = this.s, F = s.mine().filter(q => q.unit === 'frigate' && !(q.cd > 0)), P = F.filter(q => this.sel.includes(q.id)), L = P.length ? P : F.filter(q => q.state === 'fight'); if (!L.length) { this.app.toast(t(F.length ? 'hud.pickFrigate' : 'reason.cooldown')); return this.app.sound('deny'); } for (const q of L) this.send({ type: 'ability', squad: q.id }, 'cast'); }
  ignite() { if (this.aim && this.aim.kind === 'ignite') { this.aim = null; return; } const r = this.s.can({ type: 'ignite', x: 0, y: 0 }); if (!r.ok) { this.app.toast(t('reason.' + r.reason)); return this.app.sound('deny'); } this.aim = { kind: 'ignite', armed: true, pt: null }; this.app.toast(t('hud.igniteAim')); }
  /** Squads whose last order is still on its way: those chosen, else those just ordered. Only they can be called back, and the word may come too late. */
  pendingSel() { const s = this.s, on = new Set((s.view.orders || []).filter(o => o.kind !== 'recall').map(o => o.squad)), back = new Set((s.view.orders || []).filter(o => o.kind === 'recall').map(o => o.squad)); for (const q of this.sel.length ? this.sel : this.lastSent || []) if (back.has(q)) on.delete(q); return (this.sel.length ? this.sel : this.lastSent || []).filter(id => on.has(id) && s.squad(id)); }
  recall() { const L = this.pendingSel(); if (L.length && this.send({ type: 'recall', ...(L.length > 1 ? { squads: L } : { squad: L[0] }) }, 'back')) this.app.know('recall'); }
  /** The next throw is an empty hull; touched again, it is not. */
  hull() { this.hollow = !this.hollow; this.app.hud.touch(); }
  board() { if (this.sel[0] !== undefined) this.send({ type: 'flag', squad: this.sel[0] }, 'cast'); }

  // ---------------------------------------------------------------- holds, and the view following the hand
  hold(P, now) {
    const s = this.s, ms = now - P.t0, a = this.main === P ? this.aim : null; if ((P.moved && !(a && a.lever)) || !s.live || P.ring || (this.main && !a)) return;
    if (P.star === undefined && P.over !== undefined) { const o = s.star(P.over), b = o && s.can({ type: 'winch', star: o.id }); if (o && !(b.reason === 'busy' && o.by === s.me)) P.star = P.over; P.over = undefined; }
    if (P.star !== undefined && !s.hides('winch')) {
      if (!a) { if (ms < 160) return; const st = s.star(P.star); if (!st || (st.state !== 'free' && st.state !== 'winched')) return; const c = s.can({ type: 'winch', star: P.star }); if (c.reason === 'busy' && st.by === s.me) return; this.main = P; this.aim = { kind: 'pull', star: P.star, pt: P.p, p0: P.p0, info: s.pullInfo(P.star), k: 0, by: c.squad, bad: c.ok ? null : c.reason, cancel: true }; this.app.hud.closeCard(); return; }
      if (a.kind === 'pull') { a.k = clamp((ms - 160) / (HOLD.pull - 160), 0, 1); if (a.k >= 1 && !a.full) { a.full = a.lever = true; if (!a.bad) { this.buzz(20); this.app.sound('select'); } } } return;
    }
    if (P.core !== undefined) {
      if (!a) { if (ms < HOLD.core || (s.hides('fling') && s.hides('leave'))) return; const L = s.view.me.pulled.filter(o => !o.fling).sort((x, y) => y.mass - x.mass); this.main = P; this.aim = { kind: 'fling', lever: true, star: L.find(o => o.id === P.pick) || L[0], menu: { ...P.p0 }, pt: P.p, cancel: true }; this.app.hud.closeCard(); this.app.sound('open'); this.buzz(12); return; }
      a.leave = s.view.canLeave && !a.dir ? clamp((ms - HOLD.core) / (HOLD.leave - HOLD.core), 0, 1) : 0; if (a.dir) P.t0 = now; if (a.leave >= 1) { const on = !s.view.me.leaveAt; this.main = null; this.aim = null; P.dead = true; this.send({ type: 'leave', on }, 'retreat'); this.buzz([20, 40, 20]); } return;
    }
    if (P.squad !== undefined && s.faction === 'man' && (s.squad(P.squad) || {}).owner === s.me) {
      if (!a) { if (ms < 200) return; this.main = P; this.aim = { kind: 'retreat', squad: P.squad, pt: P.p, k: 0, cancel: true }; return; }
      if (a.kind === 'retreat') { a.k = clamp((ms - 200) / (HOLD.retreat - 200), 0, 1); if (a.k >= 1) { this.main = null; this.aim = null; P.dead = true; const ids = this.sel.includes(P.squad) ? this.sel : [P.squad]; for (const id of ids) this.send({ type: 'retreat', squad: id }, 'retreat'); this.buzz(20); this.app.know('retreat'); } }
    }
  }
  frame(dt) {
    // no finger, no aim: whatever took the finger away (a call, the lock, another app), nothing stays in the hand
    if (this.main && !this.ptrs.has(this.main.id)) this.main = null; if (this.aim && !this.aim.armed && !this.main) { this.aim = null; this.app.hud.touch(); }
    const s = this.s; if (!s || s.paused) return; const now = performance.now(), st = this.app.size(); if (this.sel.some(id => !s.squad(id))) this.select(this.sel.filter(id => s.squad(id))); if (this.ring && !s.squad(this.ring.squad)) this.ring = null; if (this.aim && !s.live) this.abort();
    for (const P of [...this.ptrs.values()]) if (P.kind === 'thing' && !P.dead) this.hold(P, now);
    let dx = 0, dy = 0; const sp = 0.62 * dt, a = this.aim, K = this.keys;
    if (a && a.pt && this.main && (a.kind === 'order' && !a.wheel || a.kind === 'will') && !a.mini && !a.star && !a.foe && !a.core && !a.fall) { const m = 30, floor = this.app.hud.L ? this.app.hud.L.lip(a.pt.x) - 16 : st.h - 18, edge = a.pt.y < 18 || a.pt.y > floor || a.pt.x < m || a.pt.x > st.w - m; if (!edge) a.edge = 0; else a.edge ||= now; if (edge && now - a.edge > 400) { /* only after a rest at the edge, and never away from a thing already under the finger */ if (a.pt.y < 18) dy = sp; if (a.pt.y > floor) dy = -sp; if (a.pt.x < m) dx = sp; if (a.pt.x > st.w - m) dx = -sp; } }
    if (a && a.kind === 'throw' && a.end && !a.direct) { const e = this.app.r.worldToScreen(a.end.x, a.end.y), f = v => clamp(v * 0.006, -1.1, 1.1) * dt, l = 200, rr = st.w - 230, tp = 90, b = st.h - 120; if (e.x < l) dx = f(l - e.x); if (e.x > rr) dx = f(rr - e.x); if (e.y < tp) dy = f(tp - e.y); if (e.y > b) dy = f(b - e.y); } // the view goes where the throw goes
    if (K.has('ArrowLeft')) dx = sp; if (K.has('ArrowRight')) dx = -sp; if (K.has('ArrowUp')) dy = sp; if (K.has('ArrowDown')) dy = -sp; if (dx || dy) this.app.pan(dx, dy); this.refresh();
  }
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !this.s) return; const c = e.code; if (c === 'Escape') { e.preventDefault(); if (this.aim || this.ring) { this.abort(); this.ring = null; this.app.hud.touch(); return; } return this.app.togglePause(); } if (c === 'KeyP') return this.app.togglePause(); if (!this.s.live) return;
    if (c.startsWith('Arrow')) { this.keys.add(c); e.preventDefault(); return; } if (e.repeat) return; const n = /^Digit([1-9])$/.exec(c); if (n) { const id = this.app.hud.order[n[1] - 1]; if (id !== undefined) this.tapSquad(id, performance.now(), true); return; }
    if (c === 'Digit0' || c === 'Backquote') return this.tapAll(); const b = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3 }[c]; if (b !== undefined) return this.app.hud.buy(b); if (c === 'KeyX') for (const id of this.sel) this.send({ type: 'retreat', squad: id }, 'retreat');
  }
}
