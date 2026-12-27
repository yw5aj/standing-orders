// Canvas above the 3D view: squad badges, order previews, aim circles, countdowns, the teaching hand.
import { t } from './i18n.js';
import { path2d } from './icons.js';
import { COL, FCOL, FONT } from './theme.js';
import { linkExit, dist } from './geom.js';
const C = 256;

export class Overlay {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.badges = []; this.resize(); }
  resize() { const d = this.d = Math.min(2, devicePixelRatio || 1); this.W = this.c.clientWidth; this.H = this.c.clientHeight; this.c.width = this.W * d; this.c.height = this.H * d; }
  clear() { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.c.width, this.c.height); }

  frame({ session: s, r, aim, sel, alpha, now, hand, goal, quiet, shown, arm }) {
    const g = this.g; this.clear(); g.setTransform(this.d, 0, 0, this.d, 0, 0); this.r = r; this.s = s;
    const v = s.view, w = (x, y) => r.worldToScreen(x, y);
    const nat = this.nat = r.native || {}; this.w = w; this.badges.length = 0; // nat: what the 3D view already draws
    if (aim && !nat.lines && (aim.kind === 'squad' || aim.kind === 'node' || aim.kind === 'relay')) this.links(v);
    this.strikes(v, now);
    if (sel !== null && !aim && !nat.lines) this.order(s.squad(sel));
    const old = new Map(s.prev.squads.map(q => [q.id, q]));
    const list = v.squads.filter(q => (!shown || shown.has(q.id)) && q.state !== 'cargo' && !q.inTransport && !s.aboard(q)).map(q => { const o = old.get(q.id) || q; const lost = !q.linked && q.owner === s.me && q.lastSeen; const X = lost ? q.lastSeen.x : o.x + (q.x - o.x) * alpha, Y = lost ? q.lastSeen.y : o.y + (q.y - o.y) * alpha; const p = w(X, Y); const at = nat.badges && r.badgeAt && p.x > -20 && p.x < this.W + 20 && p.y > -20 && p.y < this.H + 40 && r.badgeAt(q.id); return at ? { q, x: at.x, y: at.y } : { q, x: p.x, y: p.y - 34 }; });
    // Keep badges from sitting on top of each other: push the lower one aside.
    list.sort((a, b) => a.y - b.y); this.now = list;
    if (!nat.badges) for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) { const a = list[j], b = list[i]; if (Math.abs(a.x - b.x) < 30 && Math.abs(a.y - b.y) < 34) b.x = a.x + (b.x >= a.x ? 31 : -31); }
    if (!nat.badges) for (const b of list) this.badge(b, sel, now); else for (const b of list) if (b.q.morale === 'rout') this.label(t('hud.rout'), b.x, b.y - 32, { size: 12, bar: COL.bad });
    this.badges = list; if (!quiet) { this.names(list); this.flights(list, v, now); this.marks(v); if (goal && !aim) this.goal(goal, now); }
    if (!quiet) this.coreFire(v, aim);
    if (arm && (arm.kind === 'node' || arm.kind === 'structure') && !arm.st) for (const k of v.structures) if (k.owner === s.me && k.kind !== 'gate' && k.kind !== 'centre' && k.kind !== 'tech' && (arm.id === 'sling' || k.kind !== 'core')) this.circle(k.x, k.y, 1.8 * C, 'rgba(201,222,255,.9)', 'rgba(201,222,255,.08)', [5, 5], 2.5); // what may be tapped
    if (aim) this.aim(aim, now);
    const hd = this.handEl ||= document.getElementById('hand'); if (hd && hd.hidden !== !hand) hd.hidden = !hand; if (hand) this.hand(hand, now, hd);
  }

  /** The story's people by name. Plain white on a thin shadow, above the badge, never on top of one another. */
  names(list) {
    const g = this.g, used = []; g.font = `600 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(6,5,8,.85)'; g.lineJoin = 'round';
    for (const b of list) { const n = this.s.nameOf(b.q); if (!n || b.x < 0 || b.x > this.W || b.y < 0 || b.y > this.H) continue; const w = g.measureText(n).width; let y = b.y - 31; while (used.some(u => Math.abs(u.x - b.x) < (u.w + w) / 2 + 4 && Math.abs(u.y - y) < 15)) y -= 15; used.push({ x: b.x, y, w }); g.strokeText(n, b.x, y); g.fillStyle = b.q.linked ? '#fff' : '#cfc5bf'; g.fillText(n, b.x, y); }
  }
  /** The open objective: a mark on the ground, or an arrow on the edge when it lies outside. */
  goal(o, now) {
    for (const m of o.more || []) { const p = this.w(m.x, m.y); if (p.x > 150 && p.x < this.W - 190 && p.y > 50 && p.y < this.H - 60) { const h = this.g; h.beginPath(); h.moveTo(p.x, p.y - 12); h.lineTo(p.x - 8, p.y - 25); h.lineTo(p.x + 8, p.y - 25); h.closePath(); h.lineWidth = 3; h.strokeStyle = 'rgba(6,5,8,.85)'; h.stroke(); h.fillStyle = 'rgba(201,222,255,.75)'; h.fill(); } }
    const g = this.g, p = this.w(o.x, o.y), x0 = 172, x1 = this.W - 206, y0 = 74, y1 = this.H - 84, k = (now / 1400) % 1;
    if (p.x > x0 - 14 && p.x < x1 + 14 && p.y > 52 && p.y < this.H - 62) {
      g.strokeStyle = COL.call; g.lineWidth = o.pulse ? 3 : 2; for (const r of o.pulse ? [k, (k + 0.5) % 1] : [k]) { g.globalAlpha = (1 - r) * (o.pulse ? 1 : 0.6); g.beginPath(); g.ellipse(p.x, p.y, 12 + r * (o.pulse ? 46 : 26), (12 + r * (o.pulse ? 46 : 26)) * 0.72, 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
      const y = p.y - 26 - Math.abs(Math.sin(now / 420)) * (o.pulse ? 9 : 4); g.beginPath(); g.moveTo(p.x, y + 14); g.lineTo(p.x - 9, y); g.lineTo(p.x + 9, y); g.closePath(); g.lineWidth = 3; g.strokeStyle = 'rgba(6,5,8,.85)'; g.stroke(); g.fillStyle = COL.call; g.fill(); return;
    }
    const cx = this.W / 2, cy = this.H / 2, dx = p.x - cx, dy = p.y - cy, u = Math.min(dx > 0 ? (x1 - cx) / dx : dx < 0 ? (x0 - cx) / dx : 1e9, dy > 0 ? (y1 - cy) / dy : dy < 0 ? (y0 - cy) / dy : 1e9), x = cx + dx * u, y = cy + dy * u;
    g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx)); g.translate(Math.sin(now / 300) * 3, 0); g.beginPath(); g.moveTo(15, 0); g.lineTo(-9, -11); g.lineTo(-4, 0); g.lineTo(-9, 11); g.closePath(); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,5,8,.85)'; g.stroke(); g.fillStyle = COL.call; g.fill(); g.restore();
  }
  /** An enemy core shoots back: a thin ring once somebody of yours comes near it, or an order points there. */
  coreFire(v, aim) {
    for (const k of v.structures) { if (k.kind !== 'core' || k.owner === this.s.me || !(k.owner >= 0) || !k.fire || !k.fire.r) continue; const near = q => Math.hypot(q.x - k.x, q.y - k.y) < k.fire.r + 4 * C, go = aim && aim.world && !aim.cancel && near(aim.world); if (!go && !v.squads.some(q => this.s.own(q) && near(q.linked ? q : q.lastSeen || q))) continue;
      const c = this.circle(k.x, k.y, k.fire.r, 'rgba(255,106,86,.9)', null, null, 1.5); const y = c.y + c.ry + 12; if (c.x > 160 && c.x < this.W - 200 && y > 60 && y < this.H - 70) this.label(t('hud.coreFire', { n: k.fire.dps }), c.x, y, { size: 12, bar: COL.bad }); else if (c.x > 100 && c.x < this.W - 100) this.label(t('hud.coreFire', { n: k.fire.dps }), Math.max(230, Math.min(this.W - 280, c.x)), Math.max(110, Math.min(this.H - 80, c.y - c.ry - 12)), { size: 12, bar: COL.bad }); }
  }
  /** Ways out and things to tow. */
  marks(v) {
    const M = v.mission; if (!M) return; for (const e of M.exits || []) { this.circle(e.x, e.y, e.r || 3 * C, 'rgba(201,222,255,.85)', 'rgba(201,222,255,.07)', [10, 7], 2); const p = this.w(e.x, e.y); if (p.x > 0 && p.x < this.W && p.y > 0 && p.y < this.H) this.label(t('hud.exit'), p.x, p.y, { size: 13, col: COL.call }); }
    for (const k of M.props || []) if (!k.by) this.circle(k.x, k.y, k.r || 1.5 * C, 'rgba(255,178,122,.9)', null, [4, 5], 2);
  }
  /** Orders on their way: how long until this squad hears you. The 3D view draws the ring; without it we do. */
  flights(list, v, now) {
    // out of contact the order goes by boat: a slower, broken ring
    for (const q of v.squads) if (this.s.own(q) && q.courier) { const c = q.courier, u = Math.max(0, Math.min(1, (v.tick - c.t0) / Math.max(1, c.t1 - c.t0))); this.circle(c.x0, c.y0, Math.hypot(c.x - c.x0, c.y - c.y0) * u, 'rgba(201,222,255,.75)', null, [9, 9], 2); const b = list.find(x => x.q.id === q.id); if (b) this.label(t('hud.boat', { s: Math.max(1, Math.ceil((c.t1 - v.tick) / 20)) }), b.x, b.y + 40, { size: 12, col: COL.call }); }
    for (const o of v.orders || []) { const left = o.t1 - v.tick; if (left < 4 || o.boat) continue; if (!this.nat.lines && o.x0 !== undefined) this.circle(o.x0, o.y0, (v.tick - o.t0) * C, 'rgba(201,222,255,.8)', null, null, 2); }
    const seen = new Set(); for (const b of list) if (this.s.own(b.q) && b.q.linked && !seen.has(b.q.id)) { seen.add(b.q.id); const o = this.s.flight(b.q.id); if (!o || o.t1 - v.tick < 14 || b.x < 0 || b.x > this.W || b.y < 0 || b.y > this.H) continue; this.label(t('hud.light', { s: Math.ceil((o.t1 - v.tick) / 20) }), b.x, b.y + 40, { size: 12, col: COL.call }); }
  }
  circle(x, y, rad, stroke, fill, dash, lw = 2) {
    const g = this.g, c = this.w(x, y), e = this.w(x + rad, y), n = this.w(x, y + rad), rx = Math.abs(e.x - c.x) || Math.hypot(e.x - c.x, e.y - c.y), ry = Math.abs(n.y - c.y);
    g.beginPath(); g.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
    return { x: c.x, y: c.y, rx, ry };
  }
  links(v) {
    const g = this.g, mine = v.links.filter(l => l.owner === this.s.me);
    g.save(); g.beginPath(); g.rect(0, 0, this.W, this.H);
    for (const l of mine) { const c = this.w(l.x, l.y), e = this.w(l.x + l.r, l.y), n = this.w(l.x, l.y + l.r); g.moveTo(c.x + Math.abs(e.x - c.x), c.y); g.ellipse(c.x, c.y, Math.abs(e.x - c.x), Math.abs(n.y - c.y), 0, 0, Math.PI * 2, true); }
    g.restore();
    for (const l of mine) this.circle(l.x, l.y, l.r, 'rgba(159,196,255,.55)', 'rgba(159,196,255,.05)', [2, 5], 1.5);
  }

  label(text, x, y, o = {}) {
    const g = this.g; g.font = `${o.w || 600} ${o.size || 13}px ${FONT}`; g.textBaseline = 'middle';
    const tw = g.measureText(text).width, pw = tw + 14, ph = (o.size || 13) + 9;
    x = Math.max(4, Math.min(this.W - pw - 4, x - (o.left ? 0 : pw / 2))); y = Math.max(4, Math.min(this.H - ph - 4, y - ph / 2));
    g.fillStyle = o.bg || 'rgba(11,9,13,.86)'; g.fillRect(x, y, pw, ph); if (o.bar) { g.fillStyle = o.bar; g.fillRect(x, y, 3, ph); }
    g.fillStyle = o.col || COL.paper; g.textAlign = 'left'; g.fillText(text, x + 8, y + ph / 2 + 0.5);
    return { x, y, w: pw, h: ph };
  }

  badge({ q, x, y }, sel, now) {
    if (x < -30 || y < -30 || x > this.W + 30 || y > this.H + 60) return;
    const g = this.g, s = this.s, mine = q.owner === s.me, f = s.players[q.owner] ? s.players[q.owner].faction : 'none', col = FCOL[f], live = q.linked;
    const shake = q.morale === 'shaken' && Math.floor(now / 1500) % 2 === 0 ? Math.sin(now / 28) * 1.6 : 0; x += shake;
    const R = mine ? 13 : 12;
    g.save(); g.translate(x, y); g.lineJoin = 'round';
    g.beginPath(); if (mine) g.rect(-R, -R, 2 * R, 2 * R); else { const k = R * 1.32; g.moveTo(0, -k); g.lineTo(k, 0); g.lineTo(0, k); g.lineTo(-k, 0); g.closePath(); }
    if (live) { g.fillStyle = mine ? col : 'rgba(12,10,14,.92)'; g.fill(); g.lineWidth = q.id === sel ? 3 : 1.5; g.strokeStyle = q.id === sel ? '#fff' : mine ? 'rgba(8,7,10,.9)' : col; g.stroke(); }
    else { g.fillStyle = 'rgba(12,10,14,.55)'; g.fill(); g.setLineDash([4, 3]); g.lineWidth = q.id === sel ? 3 : 2; g.strokeStyle = q.id === sel ? '#fff' : col; g.stroke(); g.setLineDash([]); }
    const k = mine ? 0.78 : 0.66; g.save(); g.translate(-12 * k, -12 * k); g.scale(k, k); g.lineWidth = 2.6; g.lineCap = 'round'; g.strokeStyle = live && mine ? '#0b0a0d' : mine ? col : '#fff'; g.stroke(path2d(s.roleIcon(q.unit))); g.restore();
    const h = Math.max(0, Math.min(1, q.hpMax ? q.hp / q.hpMax : q.n / q.max)), by = mine ? R + 3 : R * 1.32 + 2;
    g.fillStyle = 'rgba(8,7,10,.85)'; g.fillRect(-16, by, 32, 5); g.fillStyle = q.morale === 'rout' ? COL.bad : h < 0.35 ? COL.bad : mine ? '#fff' : col; g.fillRect(-15, by + 1, 30 * h, 3);
    if (q.level > 1) for (let i = 0; i < q.level; i++) { g.fillStyle = '#fff'; g.fillRect(-R + i * 5, -R - 5 - (mine ? 0 : 3), 3, 3); }
    g.restore();
    const alone = !this.now.some(o => o.q !== q && o.q.owner === q.owner && !o.q.linked && o.q.id < q.id && Math.abs(o.x - x) < 84 && Math.abs(o.y - y) < 24);
    if (mine && !live && q.lostTicks > 0 && alone) this.label(t('hud.lost', { s: Math.round(q.lostTicks / 20) }), x, y - R - 12, { size: 12, bar: COL.dim });
    else if (q.morale === 'rout') this.label(t('hud.rout'), x, y - R - 12, { size: 12, bar: COL.bad });
    else if (mine && q.cargo) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + R, y - R, 4, 0, 7); g.fill(); }
  }

  order(q) {
    if (!q || !q.order) return; const o = q.order, path = o.path || (o.x !== undefined ? [o] : null); if (!path || !path.length) return;
    this.route([{ x: q.x, y: q.y }, ...path], { col: 'rgba(242,237,231,.55)', w: 2 });
  }
  route(pts, { col, w = 3, exit, dbl }) {
    const g = this.g, P = pts.map(p => this.w(p.x, p.y)); if (P.length < 2) return;
    const draw = (arr, dash, off = 0) => {
      g.beginPath(); g.setLineDash(dash);
      arr.forEach((p, i) => { const a = arr[Math.max(0, i - 1)], b = arr[Math.min(arr.length - 1, i + 1)], L = dist(a, b) || 1, x = p.x - (b.y - a.y) / L * off, y = p.y + (b.x - a.x) / L * off; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke(); g.setLineDash([]);
    };
    g.lineJoin = 'round'; g.lineCap = 'butt';
    let a = P, b = null;
    if (exit) { const e = this.w(exit.x, exit.y); a = [...P.slice(0, exit.seg + 1), e]; b = [e, ...P.slice(exit.seg + 1)]; }
    for (const [c, ww] of [['rgba(6,5,8,.75)', w + 3], [col, w]]) { g.strokeStyle = c; g.lineWidth = ww; const offs = dbl && c === col ? [-2.5, 2.5] : [0]; for (const o of offs) { if (offs.length > 1) g.lineWidth = 2; draw(a, [], o); if (b) draw(b, c === col ? [9, 7] : [], o); } }
    const e = P[P.length - 1], p = P[P.length - 2], an = Math.atan2(e.y - p.y, e.x - p.x);
    g.save(); g.translate(e.x, e.y); g.rotate(an); g.fillStyle = col; g.strokeStyle = 'rgba(6,5,8,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(6, 0); g.lineTo(-12, 9); g.lineTo(-7, 0); g.lineTo(-12, -9); g.closePath(); g.stroke(); g.fill(); g.restore();
  }

  aim(a, now) {
    const s = this.s, g = this.g;
    if (a.kind === 'squad') {
      if (!a.route) return;
      const col = a.cancel ? 'rgba(168,159,155,.6)' : a.match === 1 ? COL.good : a.match === -1 ? COL.bad : a.match === 0 ? COL.even : COL.paper;
      const mine = s.view.links.filter(l => l.owner === s.me), exit = a.cancel || !mine.length || (s.game.options && s.game.options.link === false) ? null : linkExit(a.route, mine);
      if (!this.nat.lines) this.route(a.route, { col: a.burn && exit ? COL.bad : col, w: 4, exit, dbl: a.burn && exit });
      if (exit && !a.cancel) { const e = this.w(exit.x, exit.y); this.label(t(a.burn ? 'hud.burnHere' : 'hud.lostHere'), e.x, e.y + 20, { size: 12, bar: a.burn ? COL.bad : COL.link }); }
      if (a.target && !this.nat.circles) { const q = this.w(a.target.x, a.target.y); g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.ellipse(q.x, q.y, 30, 24, 0, 0, 7); g.stroke(); }
    } else if (a.kind === 'flag') { if (a.world && !a.cancel && a.to !== undefined && a.pt) { const q = this.w(a.world.x, a.world.y); g.strokeStyle = a.bad ? COL.bad : COL.call; g.lineWidth = 3; g.beginPath(); g.ellipse(q.x, q.y, 30, 24, 0, 0, 7); g.stroke(); } if (a.pt && !a.armed) { g.save(); g.translate(a.pt.x - 12, a.pt.y - 26); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,5,8,.8)'; g.stroke(path2d('flag')); g.lineWidth = 2.4; g.strokeStyle = COL.call; g.stroke(path2d('flag')); g.restore(); }
    } else if (a.world) {
      const col = a.cancel ? COL.dim : a.bad ? COL.bad : COL.call;
      if (!this.nat.circles) {
      if (a.range && a.from) this.circle(a.from.x, a.from.y, a.range, 'rgba(242,237,231,.35)', null, [3, 6], 1.5);
      const c = this.circle(a.world.x, a.world.y, a.r || 1.2 * C, col, a.cancel ? null : 'rgba(201,222,255,.16)', null, 3);
      g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(c.x - 7, c.y); g.lineTo(c.x + 7, c.y); g.moveTo(c.x, c.y - 7); g.lineTo(c.x, c.y + 7); g.stroke(); }
      if (a.kind === 'strike' && !a.cancel) this.lead();
    }
    // a label must not slip under the map and the objectives, nor under the squads
    if (a.pt && a.text) this.label(a.text, a.pt.x > this.W - 235 ? this.W - 300 : a.pt.x < 175 ? 250 : a.pt.x, a.pt.y < 170 && (a.pt.x > this.W - 230 || a.pt.x < 230) ? a.pt.y + 58 : a.pt.y < 110 ? a.pt.y + 58 : a.pt.y - (a.touch ? 62 : 34), { size: 14, bar: a.cancel ? COL.dim : a.bad || a.match === -1 ? COL.bad : a.match === 1 ? COL.good : COL.call });
  }
  /** Where each visible enemy ends up in 20 s if nothing changes. A straight guess, clearly marked as one. */
  lead() {
    const s = this.s, g = this.g; if (!this.trail) return;
    for (const q of s.view.squads) if (q.owner !== s.me) {
      const h = this.trail.get(q.id); if (!h || h.length < 2) continue;
      const o = h[0], n = h[h.length - 1], dt = n.t - o.t, dx = (n.x - o.x) / dt, dy = (n.y - o.y) / dt;
      if (Math.hypot(dx, dy) < 4) continue;
      const a = this.w(q.x, q.y), b = this.w(q.x + dx * 400, q.y + dy * 400);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.setLineDash([2, 6]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
      this.label(t('hud.in20'), b.x, b.y, { size: 12 });
    }
  }
  track(view, me) {
    if (view.tick % 10) return; const T = this.trail ||= new Map(), seen = new Set();
    for (const q of view.squads) if (q.owner !== me && q.visible !== false) { seen.add(q.id); let h = T.get(q.id); if (!h || view.tick - h[h.length - 1].t > 30) T.set(q.id, h = []); h.push({ x: q.x, y: q.y, t: view.tick }); if (h.length > 5) h.shift(); }
    for (const id of T.keys()) if (!seen.has(id)) T.delete(id);
  }

  strikes(v, now) {
    for (const k of strikesOf(v, this.s.me)) {
      const left = (k.at - v.tick) / 20; if (left < -0.2) continue; const mine = k.mine, col = mine ? COL.call : COL.bad;
      const c = this.nat.strikes ? this.w(k.x, k.y) : this.circle(k.x, k.y, k.r || 3.5 * C, col, null, [6, 5], 2);
      const g = this.g; if (c.rx) { g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.ellipse(c.x, c.y, c.rx, c.ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, left / 20))); g.stroke(); }
      this.label(String(Math.max(0, Math.ceil(left))), c.x, c.y, { size: 20, bar: col });
    }
  }

  /** The teaching hand: presses at a, travels to b, lets go. */
  hand({ a, b, tap }, now, el) { // the finger itself lies above every button, only its trail is painted on the map
    const g = this.g, T = 2200, u = (now % T) / T, k = tap ? 0 : Math.max(0, Math.min(1, (u - 0.18) / 0.55)), e = k * k * (3 - 2 * k), x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
    const down = tap ? u % 0.5 < 0.2 : u > 0.1 && u < 0.8, al = u > 0.86 ? (1 - u) / 0.14 : Math.min(1, u / 0.08);
    g.globalAlpha = al;
    if (!tap && k > 0.02) { g.strokeStyle = COL.call; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(x, y); g.stroke(); }
    g.globalAlpha = 1; if (el) { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${down ? 0.74 : 1})`; el.style.opacity = al.toFixed(2); }
  }
}

export function strikesOf(v, me = 0) {
  const out = [], seen = new Set();
  const add = (o, mine) => { const at = o.at ?? o.t1 ?? (o.ticksLeft !== undefined ? v.tick + o.ticksLeft : undefined); if (at === undefined || o.x === undefined) return; const k = o.x + ',' + o.y; if (seen.has(k)) return; seen.add(k); out.push({ x: o.x, y: o.y, r: o.r, at, mine }); };
  const p = v.me.strike && v.me.strike.pending; for (const o of Array.isArray(p) ? p : p ? [p] : []) add(o, true);
  for (const z of v.zones || []) if (z.kind === 'strike') add(z, z.mine ?? z.owner === me);
  return out;
}
