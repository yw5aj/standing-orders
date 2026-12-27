// Touch, mouse and keys become commands here. Nothing waits: a command leaves the moment the finger does.
import { t } from './i18n.js';
import { dist, isCurved, flankRoute, simplify } from './geom.js';
const C = 256, DRAG = 9;

export class Input {
  /** app: {session, r (renderer), overlay, hud, stage, toStage(e), sound(name)} */
  constructor(app) {
    this.app = app; this.sel = null; this.group = null; this.armed = false; this.aim = null; this.tide = false; this.ptrs = new Map(); this.main = null; this.pinch = null; this.hover = null; this.keys = new Set(); this.moved = false; this.off = [];
    const st = app.stage, on = (el, ty, f, o) => { el.addEventListener(ty, f, o); this.off.push(() => el.removeEventListener(ty, f, o)); };
    on(st, 'pointerdown', e => this.down(e)); on(st, 'pointermove', e => this.move(e)); on(st, 'pointerup', e => this.up(e));
    on(st, 'pointercancel', e => this.cancel(e)); on(st, 'lostpointercapture', e => { if (this.ptrs.has(e.pointerId)) this.cancel(e); });
    on(st, 'contextmenu', e => e.preventDefault()); on(st, 'wheel', e => this.wheel(e), { passive: false });
    on(window, 'keydown', e => this.key(e)); on(window, 'keyup', e => this.keys.delete(e.code)); on(window, 'blur', () => { this.keys.clear(); this.abort(); });
  }
  dispose() { this.off.forEach(f => f()); this.off = []; }
  get s() { return this.app.session; }
  get live() { return this.s && !this.s.paused && !this.s.over(); }

  // ---------------------------------------------------------------- pointers
  down(e) {
    if (this.app.cine) return this.app.skipFilm(); const g = e.target.closest('[data-g]'); if (!g || !this.live) return;
    const p = this.app.toStage(e), kind = g.dataset.g; this.app.hud.rects = null; if (kind === 'map' || kind === 'mini') this.app.unglance(); // rows come and go: measure afresh at every touch
    if (e.pointerType === 'mouse' && e.button === 2) { if (this.aim) this.abort(); else if (kind === 'map' && this.sel !== null) this.orderTo(this.sel, p); return; }
    if (e.button > 0) return;
    e.preventDefault();
    const P = { id: e.pointerId, kind, el: g, p, p0: p, trail: [p], touch: e.pointerType !== 'mouse', t: e.timeStamp, moved: false };
    if (kind === 'map') {
      const others = [...this.ptrs.values()].filter(q => q.kind === 'map' || q.dragging);
      if (others.some(q => q.dragging)) { this.abort(); return; }              // a second finger on the ground while aiming: call it off
      if (others.length === 1) { this.ptrs.set(P.id, P); this.capture(e); const o = others[0]; o.moved = P.moved = true; this.pinch = { a: o, b: P, d: dist(o.p, P.p), z: this.app.r.camera.zoom, m: this.mid(o, P) }; return; }
      if (others.length > 1) return;
      const b = this.badgeAt(p, q => this.s.own(q), P.touch ? 26 : 18); if (b && !(this.armed && this.sel !== b.q.id) && !(this.aim && this.aim.armed)) { P.kind = 'squad'; P.squad = b.q.id; P.onMap = true; }
    }
    if (kind === 'squad') P.squad = Number(g.dataset.id); if (kind === 'all') { const m = this.s.mine(); if (!m.length) return; P.kind = 'squad'; P.all = true; P.squad = (m.find(q => q.linked && !q.asleep) || m[0]).id; }
    if (kind === 'abil') { P.slot = g.dataset.slot; if (g.dataset.on === '0') { P.dead = true; } }
    this.ptrs.set(P.id, P); this.capture(e); g.classList.add('down');
    if (P.kind === 'mini' && !(this.aim && this.aim.armed)) this.miniTo(p, P);
  }
  capture(e) { try { this.app.stage.setPointerCapture(e.pointerId); } catch { /* synthetic events */ } }
  mid(a, b) { return { x: (a.p.x + b.p.x) / 2, y: (a.p.y + b.p.y) / 2 }; }

  move(e) {
    const p = this.app.toStage(e); if (e.pointerType === 'mouse') this.hover = p;
    if (!this.live) return;
    const P = this.ptrs.get(e.pointerId);
    if (!P) { if (this.aim && this.aim.armed) this.aim.pt = p; return; }
    const last = P.p; P.p = p; if (!P.moved && dist(p, P.p0) > DRAG) P.moved = true;
    if (this.pinch && (P === this.pinch.a || P === this.pinch.b)) {
      const q = this.pinch, d = dist(q.a.p, q.b.p), m = this.mid(q.a, q.b); this.app.zoomTo(q.z * d / Math.max(20, q.d), m); this.app.pan(m.x - q.m.x, m.y - q.m.y); q.m = m; return;
    }
    if (!P.moved) return;
    if (P.kind === 'map') { if (this.aim && this.aim.armed && P.touch) { this.aim.pt = p; this.aim.touch = true; P.dragging = true; } else { this.app.pan(p.x - last.x, p.y - last.y); this.app.learn('look'); } }
    else if (P.kind === 'mini') { if (!(this.aim && this.aim.armed)) this.miniTo(p, P); }
    else if (P.kind === 'squad') {
      if (!P.dragging) { P.dragging = true; this.main = P; this.app.hud.onCommand('drag'); const G = P.all ? this.s.mine().map(q => q.id) : this.group && this.group.includes(P.squad) && !this.whole ? this.group : null; this.select(P.squad, false, G, P.all); this.armed = false; const q = this.s.squad(P.squad); if (!q) return this.abort(); this.aim = { kind: 'squad', squad: P.squad, touch: P.touch, trail: P.trail }; }
      const l = P.trail[P.trail.length - 1]; if (dist(l, p) > 5) P.trail.push(p); if (this.aim) this.aim.pt = p;
    } else if (P.kind === 'abil' && !P.dead) {
      if (!P.dragging) { if (!this.startAbility(P.slot, P)) { P.dead = true; return; } P.dragging = true; this.main = P; }
      if (this.aim) { this.aim.pt = p; }
    }
  }

  up(e) {
    const P = this.ptrs.get(e.pointerId); if (!P) return; this.drop(P);
    if (this.pinch && (P === this.pinch.a || P === this.pinch.b)) { this.pinch = null; return; }
    if (!this.live) return; const held = this.app.tips.used.has(P.id); if (held && !P.dragging) return; // it was read, not pressed
    P.p = this.app.toStage(e); if (P.kind === 'mini' && this.aim && this.aim.armed) { this.aim.pt = P.p; this.refresh(); return this.commit(); }
    if (P.dragging) { if (this.aim) { this.aim.pt = P.p; this.refresh(); this.commit(); } this.main = null; return; }
    if (P.moved) return;
    if (P.all) this.tapAll(); else if (P.kind === 'squad') this.tapSquad(P.squad, P);
    else if (P.kind === 'abil') this.tapAbility(P.slot, P);
    else if (P.kind === 'map') this.tapMap(P.p, P.touch);
  }
  drop(P) { this.ptrs.delete(P.id); P.el.classList.remove('down'); try { this.app.stage.releasePointerCapture(P.id); } catch { /* already gone */ } }
  cancel(e) { const P = this.ptrs.get(e.pointerId); if (!P) return; this.ptrs.delete(P.id); P.el.classList.remove('down'); if (this.pinch) this.pinch = null; if (P.dragging) { this.aim = null; this.main = null; this.app.hud.touch(); } }
  /** Forget every gesture in progress without sending anything. */
  abort() { this.aim = null; this.main = null; this.pinch = null; this.armed = false; for (const P of this.ptrs.values()) { P.dragging = false; P.moved = true; P.dead = true; P.kind = 'none'; P.el.classList.remove('down'); } this.app.hud && this.app.hud.touch(); }
  wheel(e) { if (!this.live || !e.target.closest('[data-g=map]')) return; e.preventDefault(); this.app.zoomTo(this.app.r.camera.zoom * Math.exp(-e.deltaY * 0.0012), this.app.toStage(e)); }

  // ---------------------------------------------------------------- selection
  select(id, arm = true, group = null, whole = false) { this.sel = id; this.group = group && group.length > 1 ? group : null; this.whole = !!(whole && this.group); this.app.hud.touch(); this.armed = arm; }
  /** Everyone the next order goes to, the selected one first. */
  ids() { const g = this.group && this.group.filter(id => this.s.mine().some(q => q.id === id)); return g && g.length > 1 && g.includes(this.sel) ? [this.sel, ...g.filter(x => x !== this.sel)] : this.sel === null ? [] : [this.sel]; }
  tapAll() { const m = this.s.mine(); if (this.whole && this.armed) { this.sel = null; this.group = null; this.whole = false; this.armed = false; this.app.hud.touch(); return; } this.aim = null; this.select((m.find(q => q.linked && !q.asleep) || m[0]).id, true, m.map(q => q.id), true); this.app.sound('select'); }
  tapSquad(id, P) {
    const now = (P && P.t) || performance.now(), dbl = this.lastTap && this.lastTap.id === id && now - this.lastTap.at < 380; // finger-down times, so a slow frame between them does not matter
    this.lastTap = { id, at: now };
    if (this.aim && this.aim.armed && (this.aim.kind === 'squadPick' || this.aim.kind === 'flag')) { this.aim.pick = id; this.aim.pt ||= (P && P.p) || { x: 0, y: 0 }; this.refresh(); return this.commit(); }
    const q = this.s.squad(id); if (!q) return;
    if (dbl) { const same = this.s.mine().filter(o => o.unit === q.unit).map(o => o.id); if (same.length < 2) this.app.jump(q); this.select(id, true, same); this.app.sound('select'); return; }
    if (this.sel === id && this.armed && !this.group) { this.armed = false; this.sel = null; this.app.hud.touch(); return; }
    this.select(id, true); this.app.sound('select');
  }
  badgeAt(p, f, rad = 28) { let best = null, bd = rad; for (const b of this.app.overlay.badges) if (f(b.q)) { const d = Math.min(dist(p, b), dist(p, { x: b.x, y: b.y + 34 })); if (d < bd) { bd = d; best = b; } } return best; }
  structAt(p, f = () => true, rad = 34) { let best = null, bd = rad; for (const s of this.s.view.structures) if (f(s)) { const q = this.app.r.worldToScreen(s.x, s.y), d = dist(p, q); if (d < bd) { bd = d; best = s; } } return best; }

  tapMap(p, touch) {
    if (this.aim && this.aim.armed) { this.aim.pt = p; this.refresh(); return this.commit(); }
    if (this.app.hud.card) { this.app.hud.closeCard(); if (!this.armed) return; }
    if (this.sel !== null && this.armed) { this.orderTo(this.sel, p); this.armed = false; return; }
    const e = this.badgeAt(p, q => q.owner !== this.s.me, touch ? 28 : 20);
    if (e) return this.app.hud.enemyCard(e.q, p);
    const st = this.structAt(p, undefined, touch ? 36 : 28); if (st) return this.app.hud.structCard(st, p);
    const ln = this.lineAt(p); if (ln) return this.app.hud.lineCard(ln, p);
    if (this.app.hud.drawerOpen) return this.app.hud.toggleDrawer(false);
    if (this.sel !== null) { this.sel = null; this.group = null; this.whole = false; this.app.hud.touch(); }
  }
  lineAt(p) {
    if (this.s.faction !== 'chord') return null;
    for (const l of this.s.view.lines || []) if (l.owner === this.s.me && !l.cut) { const e = this.app.lineEnds(l); if (!e) continue; const a = this.app.r.worldToScreen(e.a.x, e.a.y), b = this.app.r.worldToScreen(e.b.x, e.b.y), L = dist(a, b) || 1, u = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (L * L))); if (dist(p, { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }) < 22) return l; }
    return null;
  }

  // ---------------------------------------------------------------- aiming
  /** Recompute what the current drag means. Runs on every frame, since the camera may be moving under the finger. */
  refresh() {
    const a = this.aim; if (!a || !a.pt || !this.s) return; const { r, hud } = this.app, s = this.s, v = s.view;
    const mini = hud.miniWorld(a.pt); a.world = mini || r.screenToWorld(a.pt.x, a.pt.y); a.mini = !!mini;
    const over = hud.zoneAt(a.pt); a.text = ''; a.bad = false; a.match = undefined; a.target = null;
    if (a.kind === 'squad') {
      const q = s.squad(a.squad); if (!q) return this.abort();
      a.onto = !this.group && over && over.squad !== undefined && over.squad !== a.squad ? over.squad : null; a.cancel = !!(over && over.home) && a.onto === null;
      // sleepers and the like: near is near enough, on the ground and on the small map
      const can2 = b => s.own(b) && b.id !== a.squad && b.asleep && (this.transportFor(q, b) || s.can({ type: 'tow', squad: q.id, target: b.id }).ok), nearBy = !this.group && a.onto === null && (!over || mini) ? s.view.squads.filter(can2).map(b => ({ q: b, d: Math.hypot((b.lastSeen || b).x - a.world.x, (b.lastSeen || b).y - a.world.y) })).filter(o => o.d < (mini ? 5 : 3.5) * C).sort((x, y) => x.d - y.d)[0] : null;
      const over2 = nearBy || !this.group && a.onto === null && !over && !mini && this.badgeAt(a.pt, b => s.own(b) && b.id !== a.squad && (b.asleep || this.transportFor(q, b)), 32), to = a.onto !== null ? s.squad(a.onto) : over2 ? over2.q : null; a.tow = null; a.load = null;
      if (to) { const T = this.transportFor(q, to), tow = !T && to.asleep && s.can({ type: 'tow', squad: q.id, target: to.id }).ok; a.cancel = !T && !tow; a.load = T; a.tow = tow ? { squad: q.id, target: to.id } : null; a.route = null; if (over2) a.world = { x: to.x, y: to.y }; a.text = T ? t('hud.load') : tow ? t('hud.tow') : t('hud.cancel'); return; }
      const prop = !over && !mini && s.view.mission && (s.view.mission.props || []).find(k => !k.by && dist(a.pt, r.worldToScreen(k.x, k.y)) < 40); if (prop && s.can({ type: 'tow', squad: q.id, prop: prop.id }).ok) { a.tow = { squad: q.id, prop: prop.id }; a.route = null; a.world = { x: prop.x, y: prop.y }; a.text = t('hud.tow'); return; }
      const src = { x: q.linked || !q.lastSeen ? q.x : q.lastSeen.x, y: q.linked || !q.lastSeen ? q.y : q.lastSeen.y };
      let dst = a.world; const e = mini ? null : this.badgeAt(a.pt, b => b.owner !== s.me, 40); if (e) { a.target = e.q; dst = { x: e.q.x, y: e.q.y }; const o = s.odds(this.ids().includes(q.id) ? this.ids() : [q.id], e.q, this.app.map); a.odds = o; a.match = o.fog && o.m === 1 ? 0 : o.m; }
      a.well = null; if (!e && !mini) { const w = this.structAt(a.pt, k => k.kind === 'well' && (k.owner === null || k.owner === undefined || k.owner < 0), 36); if (w) { a.well = w; dst = { x: w.x, y: w.y }; } } if (mini) { const w = this.nearW(a.world, k => k.kind === 'well' && !(k.owner >= 0), 5 * C); if (w) { a.well = w; dst = { x: w.x, y: w.y }; } }
      const S = r.worldToScreen(src.x, src.y), curved = !mini && isCurved(a.trail);
      if (curved) { const B = r.worldToScreen(dst.x, dst.y); a.route = [src, ...flankRoute(a.trail, S, B).slice(0, -1).map(p => this.clampW(r.screenToWorld(p.x, p.y))), dst]; } else a.route = [src, dst];
      a.route = a.route.map(p => this.clampW(p)); a.flank = curved;
      const mine = v.links.filter(l => l.owner === s.me); a.out = mine.length > 0 && !mine.some(l => (dst.x - l.x) ** 2 + (dst.y - l.y) ** 2 <= l.r * l.r);
      a.burn = s.faction === 'wane' && a.out && !this.tide; a.land = !!(q.cargo || q.miners);
      const act = a.cancel ? t('hud.cancel') : a.land ? t('hud.land') : a.well ? (s.renamed ? t('hud.claimX', { x: s.word('well') }) : t('hud.claim')) : t(curved ? 'hud.flank' : 'hud.attack');
      a.eta = !a.cancel ? s.eta(q.id) : 0;
      a.text = this.tide && !a.cancel ? `${t('hud.tideOrder')} ${act}` : a.match !== undefined && !a.cancel ? `${act} ${t(a.odds.m === 1 ? 'hud.good' : a.odds.m === -1 ? 'hud.bad' : 'hud.even')}${a.odds.fog ? (t('hud.fog').charCodeAt(0) > 255 ? '，' : ', ') + t('hud.fog') : ''}` : act; if (this.whole && !a.cancel) a.text = `${t('hud.all')} ${a.text}`; else if (this.group && !a.cancel) a.text = `×${this.group.length} ${a.text}`; if (a.eta > 10 && !a.cancel) a.text += ` ${t(q.linked ? 'hud.light' : 'hud.boat', { s: Math.max(1, Math.round(a.eta / 20)) })}`;
      return;
    }
    if (a.kind === 'flag') {
      let id = a.pick ?? (over && over.squad); if (id === undefined && !over) { const b = this.badgeAt(a.pt, b => s.own(b), 44); if (b) id = b.q.id; } const q = id !== undefined ? s.squad(id) : null;
      const core = !q && !over && this.structAt(a.pt, k => k.kind === 'core' && k.owner === s.me, 54); a.cancel = a.pick === undefined && !!(over && over.squad === undefined && !over.mini); a.to = q ? q.id : core ? null : undefined; const f = v.me.flag || {}; const r = a.to === undefined ? { ok: false, reason: 'target' } : s.can({ type: 'flag', squad: a.to });
      a.bad = !r.ok && !(q && r.reason === 'lost'); a.why = r.reason; if (q) a.world = { x: q.x, y: q.y }; else if (core) a.world = { x: core.x, y: core.y }; a.text = a.cancel ? t('hud.cancel') : a.to === undefined ? t('hud.flagAim') : a.bad ? t('reason.' + r.reason) : t(q ? 'hud.flagHere' : 'hud.flagHome'); a.soft = a.to === undefined; return;
    }
    a.cancel = !!(over && (over.abil || over.home && a.kind !== 'squadPick')); if (a.cancel) { a.text = t('hud.cancel'); return; }
    if (a.kind === 'ability') {
      const q = s.squad(a.squad); if (!q) return this.abort(); const tr = s.aboard(q), o = tr && tr.order, e = o && (o.path ? o.path[o.path.length - 1] : o.x !== undefined ? o : null); a.from = e || tr || { x: q.x, y: q.y }; a.drop = !!tr;
      a.world = this.clampW(a.world); const far = a.range && dist(a.from, a.world) > a.range; if (far && (tr || a.ab === 'dash' || s.data.fake)) { const d = dist(a.from, a.world); if (d > a.range) { const k = a.range / d; a.world = { x: Math.round(a.from.x + (a.world.x - a.from.x) * k), y: Math.round(a.from.y + (a.world.y - a.from.y) * k) }; } }
      a.text = tr ? `${a.name} ${t('hud.dropCast')}` : far && a.ab !== 'dash' && !s.data.fake ? `${a.name} ${t('hud.walkCast')}` : a.name;
    } else if (a.kind === 'relay') { a.world = this.clampW(a.world); const r = s.can({ type: 'buildRelay', ...a.world }); a.why = r.reason; a.bad = !r.ok; a.text = r.ok ? t('hud.relay') + (r.queued ? ` ${t('hud.wait')}` : '') : t('reason.' + r.reason); }
    else if (a.kind === 'strike') { a.world = this.clampW(a.world); a.text = t('hud.strikeAim'); }
    else if (a.kind === 'scout') { a.world = this.clampW(a.world); a.text = t('hud.scout'); }
    else if (a.kind === 'node' || a.kind === 'structure') {
      const ok = k => k.owner === s.me && (a.kind === 'structure' ? k.kind !== 'core' && k.kind !== 'gate' : k.kind === 'well' || k.kind === 'relay' || k.kind === 'node' || (a.id === 'sling' && k.kind === 'core'));
      const k = mini ? this.nearW(a.world, ok, 8 * C) : this.structAt(a.pt, ok, 60); a.st = k; a.bad = !k; if (k) a.world = { x: k.x, y: k.y }; a.text = k ? a.name : t('reason.target');
    } else if (a.kind === 'squadPick') {
      let id = a.pick ?? (over && over.squad); if (id === undefined) { const b = this.badgeAt(a.pt, b => s.own(b), 40); if (b) id = b.q.id; }
      const q = id !== undefined && id !== a.squad ? s.squad(id) : null; a.tq = q; a.bad = !q; if (q) a.world = { x: q.x, y: q.y }; a.text = q ? a.name : t('reason.target');
    }
  }
  nearW(p, f, rad) { let b = null, bd = rad; for (const s of this.s.view.structures) if (f(s)) { const d = dist(p, s); if (d < bd) { bd = d; b = s; } } return b; }
  clampW(p) { const m = this.app.map; return { x: Math.max(C, Math.min((m.w - 1) * C, Math.round(p.x))), y: Math.max(C, Math.min((m.h - 1) * C, Math.round(p.y))) }; }
  transportFor(a, b) { if (!a || !b) return null; const T = q => this.s.unit(q.unit).transport; return T(b) && !T(a) && !b.cargo ? { squad: a.id, transport: b.id } : T(a) && !T(b) && !a.cargo ? { squad: b.id, transport: a.id } : null; }

  commit() {
    const a = this.aim, s = this.s; this.aim = null; this.app.hud.touch(); if (!a || a.cancel) { if (a) this.app.sound('cancel'); return; }
    if (a.kind === 'squad') {
      const q = s.squad(a.squad); if (!q) return;
      if (a.load) { const c = s.squad(a.load.squad); return this.send({ type: c && (c.asleep || !c.linked || a.squad === a.load.transport) ? 'pickup' : 'load', ...a.load }); }
      if (a.tow) return this.send({ type: 'tow', ...a.tow });
      if (!a.route) return;
      const path = simplify(a.route, 64, 8).slice(1).map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })), end = path[path.length - 1];
      if (this.tide) { this.tide = false; const o = a.land ? { type: 'land', transport: q.id, x: end.x, y: end.y } : { type: 'move', squad: q.id, path, mode: 'attack' }; this.send({ type: 'tideOrder', squad: q.id, order: o }, null, 'tide'); if (!a.land) for (const id of this.ids().slice(1)) s.issue({ type: 'tideOrder', squad: id, order: { ...o, squad: id } }); return; }
      const undo = s.restore(q);
      if (a.land) { if (this.send({ type: 'land', transport: q.id, x: end.x, y: end.y }, undo, 'order', a.pt)) { const c = s.cargoOf(q), A = c && (s.data.ABILITIES || {})[s.unit(c.unit).ability]; if (A && A.aim === 'point' && !(c.cd > 0)) { this.select(c.id, false); this.app.toast(t('hud.dropNext')); } } }
      else if (this.send({ type: 'move', squad: q.id, path, mode: a.burn ? 'burn' : 'attack', ...(a.well ? { claim: a.well.id } : {}) }, undo, 'order', a.pt)) { this.others(q.id, path, a);
        if (a.target) this.quiet({ type: 'focusFire', squad: q.id, target: a.target.id });
        this.app.learn('drag'); if (a.flank) this.app.learn('flank'); if (a.well) this.app.learn('well');
      }
      return;
    }
    if (a.kind === 'flag') { if (a.to === undefined) { this.app.toast(t('hud.flagAim')); return; } if (a.bad && a.why === 'already') { this.app.toast(t('hud.flagStay')); return; } if (this.send({ type: 'flag', squad: a.to }, null, 'cast')) this.app.learn('flag'); return; }
    if (a.bad) { const pick = a.kind === 'node' || a.kind === 'structure' || a.kind === 'squadPick'; this.app.toast(t(pick ? (a.kind === 'squadPick' ? 'reason.needOwn' : 'reason.needNode') : 'reason.' + (a.why || 'target'))); this.app.sound('deny'); if (pick && a.armed) { a.pt = null; a.pick = undefined; this.aim = a; } return; }
    if (!a.world) return; const { x, y } = a.world;
    if (a.kind === 'ability') { if (this.send({ type: 'ability', squad: a.squad, x, y }, null, 'cast')) this.app.learn('ability'); }
    else if (a.kind === 'strike') { if (this.send({ type: 'strike', x, y }, null, 'strike')) this.app.learn('strike'); }
    else if (a.kind === 'relay') this.send({ type: 'buildRelay', x, y }, null, 'buy');
    else if (a.kind === 'scout') this.send({ type: 'scout', x, y }, null, 'order');
    else if (a.kind === 'node') this.send({ type: 'faction', slot: a.slot, x, y, squad: a.squad, target: a.st.id }, null, 'cast');
    else if (a.kind === 'squadPick') this.send({ type: 'faction', slot: a.slot, squad: a.squad, target: a.tq.id, x, y }, null, 'cast');
    else if (a.kind === 'structure') this.app.hud.burnCard(a.st, a.slot, a.pt);
  }
  /** The rest of the group goes along, each to its own spot beside the first. */
  others(lead, path, a) {
    const s = this.s, ids = this.ids(); if (ids.length < 2 || ids[0] !== lead) return; const end = path[path.length - 1], from = path.length > 1 ? path[path.length - 2] : s.squad(lead), L = Math.hypot(end.x - from.x, end.y - from.y) || 1, nx = -(end.y - from.y) / L, ny = (end.x - from.x) / L;
    ids.slice(1).forEach((id, i) => { const q = s.squad(id); if (!q || q.asleep && !q.linked) return; const k = (i % 2 ? -1 : 1) * Math.ceil((i + 1) / 2) * 1.9 * C, p = this.clampW({ x: end.x + nx * k, y: end.y + ny * k }), u = s.restore(q); if (q.cargo || q.miners) return; const r = s.issue({ type: 'move', squad: id, path: [...path.slice(0, -1), p], mode: a.burn ? 'burn' : 'attack' }); if (r.ok && !r.later && s.undo && q.linked) s.undo.cmds = s.undo.cmds.concat(u); if (a.target && r.ok) this.quiet({ type: 'focusFire', squad: id, target: a.target.id }); });
  }
  quiet(c) { const s = this.s; if (s.can(c).ok) s.issue(c); }
  send(cmd, undo, snd = 'order', pt) {
    this.app.hud.onCommand(cmd.type); const r = this.s.issue(cmd, undo); if (!r.ok) { this.app.toast(t('reason.' + (r.reason || 'invalid'))); this.app.sound('deny'); return false; }
    const q = cmd.squad ?? cmd.transport, u = q !== undefined && this.s.squad(q); if (r.later) { this.app.toast(t('hud.later')); undo = null; this.s.undo = null; } if (r.waits) { this.app.toast(t('hud.waking')); undo = null; } if (u && !u.linked) undo = null; this.app.pointDone(cmd); // a courier is on its way: nothing left to take back
    this.app.sound(snd); if (undo) this.app.hud.showUndo(pt); return true;
  }
  orderTo(id, p) { const q = this.s.squad(id); if (!q) return; this.aim = { kind: 'squad', squad: id, pt: p, trail: [p, p], touch: false }; this.refresh(); if (this.aim) { this.aim.cancel = false; this.commit(); } }

  // ---------------------------------------------------------------- abilities
  startAbility(slot, P) {
    const s = this.s, D = s.data, hud = this.app.hud; if (!this.live) return false;
    const base = { slot: slot === 'f1' ? 1 : 0, touch: P ? P.touch : false, pt: P ? P.p : this.hover, armed: !P };
    if (slot === 'flag') { this.aim = { ...base, kind: 'flag', r: C }; return true; }
    if (slot === 'strike') { if (!hud.ready('strike')) return this.deny('cooldown', 'strike'); this.aim = { ...base, kind: 'strike', r: (D.STRIKE && D.STRIKE.r) || 5 * C }; return true; }
    if (slot === 'scout') { this.aim = { ...base, kind: 'scout', r: C }; return true; }
    if (slot === 'unit') {
      const q = this.sel !== null && s.squad(this.sel); if (!q) return this.deny('pick'); const id = s.unit(q.unit).ability, A = (D.ABILITIES && D.ABILITIES[id]) || { aim: 'point' };
      if (!hud.ready('unit')) return this.deny('cooldown', 'unit'); if (A.aim !== 'point') { for (const o of this.ids().slice(1).map(x => s.squad(x))) if (o && o.unit === q.unit && !(o.cd > 0)) s.issue({ type: 'ability', squad: o.id, x: o.x, y: o.y }); return this.fire({ type: 'ability', squad: q.id, x: q.x, y: q.y }); }
      this.aim = { ...base, kind: 'ability', squad: q.id, r: A.r || C, range: A.range, name: t('ability.' + id), ab: id }; return true;
    }
    const F = D.FACTION_ABILITIES && D.FACTION_ABILITIES[s.faction], A = F && F[base.slot]; if (!A) return false; if (!hud.ready(slot)) return this.deny('cooldown', slot);
    const name = t('ability.' + A.id);
    if (A.aim === 'none' || A.aim === 'self') return this.fire({ type: 'faction', slot: base.slot, x: 0, y: 0 });
    if ((A.id === 'sling' || A.aim === 'squad') && (this.sel === null || !s.squad(this.sel))) return this.deny('pick');
    this.aim = { ...base, kind: A.aim === 'squad' ? 'squadPick' : A.aim === 'structure' ? 'structure' : A.aim === 'node' ? 'node' : 'node', id: A.id, name, r: 2 * C, squad: this.sel ?? undefined }; return true;
  }
  startRelay() { this.abort(); this.aim = { kind: 'relay', armed: true, src: 'relay', touch: false, pt: null, r: 1.2 * C }; this.app.toast(t('hud.orderedRelay')); this.app.hud.touch(); }
  deny(why, slot) { const cd = why === 'cooldown' && slot ? Math.ceil((this.app.hud.cdOf(slot).cd || 0) / 20) : 0; this.app.toast(cd ? t('hud.waitCd', { s: cd }) : t('reason.' + why)); this.app.sound('deny'); return false; }
  fire(cmd) { if (this.send(cmd, null, 'cast')) this.app.learn('ability'); return false; }
  tapAbility(slot, P) {
    if (this.aim && this.aim.armed && this.aim.src === slot) { this.aim = null; this.app.hud.touch(); return; }
    this.armed = false; this.aim = null;
    if (this.startAbility(slot, null)) { this.aim.src = slot; this.aim.touch = P ? P.touch : false; this.aim.pt = P && P.touch ? null : this.hover; this.app.toast(t(slot === 'strike' ? 'hud.strikeAim' : slot === 'flag' ? 'hud.flagAim' : 'hud.aimTap')); }
    this.app.hud.touch();
  }
  retreat() {
    if (!this.live) return; const s = this.s, q = this.sel !== null && s.squad(this.sel);
    if (!q) { const m = s.mine(); if (m.length === 1) this.sel = m[0].id; else return this.deny('pick'); }
    let u = s.squad(this.sel); u = s.aboard(u) || u; const T = this.app.hud.pickupFor(u);
    if (T && this.send({ type: 'pickup', transport: T.id, squad: u.id }, null, 'order')) { this.app.learn('retreat'); return; }
    const rest = this.ids().slice(1); if (this.send({ type: 'retreat', squad: u.id }, s.restore(u), 'retreat')) this.app.learn('retreat'); for (const id of rest) s.issue({ type: 'retreat', squad: id });
  }
  undo() { if (this.s && this.s.takeUndo()) { this.app.sound('cancel'); this.app.hud.showUndo(null); this.app.learn('undo'); } }

  miniTo(p, P) { const w = this.app.hud.miniWorld(p, true); if (w) { P.moved = true; this.app.camTo(w); } }

  // ---------------------------------------------------------------- per frame
  frame(dt) {
    if (!this.live) return; const st = this.app.size(), P = this.main;
    let dx = 0, dy = 0; const sp = 0.75 * dt;
    if (this.aim && P && P.dragging && this.aim.pt && !this.app.hud.zoneAt(this.aim.pt) && !this.aim.mini) { const q = this.aim.pt, m = 34; if (q.y < 22) dy = sp; if (q.y > st.h - 22) dy = -sp; if (q.x < m) dx = sp; if (q.x > st.w - m) dx = -sp; }
    const K = this.keys; if (K.has('ArrowLeft')) dx = sp; if (K.has('ArrowRight')) dx = -sp; if (K.has('ArrowUp')) dy = sp; if (K.has('ArrowDown')) dy = -sp;
    if (dx || dy) this.app.pan(dx * 1.0, dy * 1.0);
    if (this.sel !== null && !this.s.squad(this.sel)) { const g = this.group && this.group.find(x => this.s.squad(x)); this.sel = g ?? null; if (g === undefined || g === null) { this.group = null; this.whole = false; this.armed = false; } this.app.hud.touch(); }
    if (this.aim) this.refresh();
  }

  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !this.s) return; const c = e.code;
    if (c === 'Escape') { e.preventDefault(); if (this.aim) { this.abort(); return; } return this.app.togglePause(); }
    if (c === 'KeyP') return this.app.togglePause();
    if (!this.live) return;
    if (c.startsWith('Arrow')) { this.keys.add(c); e.preventDefault(); return; }
    if (e.repeat) return;
    if (c === 'KeyZ') return this.undo();
    const n = /^Digit([1-5])$/.exec(c); if (c === 'Digit0' || c === 'Backquote') return this.tapAll(); if (n) { const q = this.app.hud.order[n[1] - 1]; if (q !== undefined) this.tapSquad(q, {}); return; }
    const map = { KeyQ: 'unit', KeyE: 'f0', KeyR: 'f1', KeyF: 'strike', KeyC: 'scout', KeyV: 'flag' };
    if (map[c]) return this.tapAbility(map[c], null);
    if (c === 'KeyX') return this.retreat(); if (c === 'KeyS') return this.app.hud.cycleStance(this.sel); if (c === 'Space') { e.preventDefault(); return this.app.hud.toggleSlow(); }
    if (c === 'KeyB' || c === 'Tab') { e.preventDefault(); return this.app.hud.toggleDrawer(); } if (c === 'KeyT') return this.app.hud.toggleTide();
    if (c === 'Digit6') this.app.hud.lane('army'); if (c === 'Digit7') this.app.hud.lane('expand'); if (c === 'Digit8') this.app.hud.lane('tech');
    if (c === 'KeyG') { const a = this.app.alerts && this.app.alerts.cur; if (a) this.app.hud.alertTap(); }
  }
}
