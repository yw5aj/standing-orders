// The thin layer over the 3D picture: emblems, and everything a finger is doing. Drawn after the renderer, on its own canvas.
import { t, has } from './i18n.js';
import { path2d } from './icons.js';
import { C, dist, clamp, mmss, laterBy } from './geom.js';
import { FCOL, COL, FONT, rgba } from './theme.js';
import { WHEEL } from './input.js';
import { rainMarks } from './campaign_hud.js';
/** Where an emblem may stand, nearest first: beside or above its ships, never below them. */
const SPOTS = Array.from({ length: 55 }, (_, i) => [(i % 11 - 5) * 30, -Math.floor(i / 11) * 30]).sort((a, b) => Math.hypot(a[0], a[1] * 1.25) - Math.hypot(b[0], b[1] * 1.25) || b[0] - a[0]);
const FAR = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i || j) FAR.push([i * 34, j * 34]); FAR.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const TAU = Math.PI * 2, PET = [[0, -1], [1, 0], [0, 1], [-1, 0]], STATE = { winch: 'winch', hook: 'hook', back: 'back' };

export class Overlay {
  constructor(app, cv) { this.stoodUp = new Set(); this.app = app; this.cv = cv; this.g = cv.getContext('2d'); this.badges = []; this.words = []; this.taken = []; this.nums = []; this.resize(); }
  resize() { const s = this.app.size(), d = Math.min(2, devicePixelRatio || 1); this.W = s.w; this.H = s.h; this.d = d; this.cv.width = Math.round(s.w * d); this.cv.height = Math.round(s.h * d); }
  clear() { this.tie = null; this.stoodUp = new Set(); this.grips = null; this.turns = null; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.cv.width, this.cv.height); this.badges = []; this.words = []; }
  p(x, y) { return this.app.r.worldToScreen(x, y); }
  /** A circle lying on the field, as the camera sees it. */
  ring(x, y, r, from = 0, to = 1) { const g = this.g, n = 48, a0 = -Math.PI / 2; g.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + (from + (to - from) * i / n) * TAU, q = this.p(x + Math.cos(a) * r, y + Math.sin(a) * r); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } }
  glyph(n, x, y, s, col, w = 1.6) { const g = this.g; g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.lineWidth = w * 24 / s; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.strokeStyle = col; g.stroke(path2d(n)); g.restore(); }
  /** Words near the hand: dark from the left, gone to the right, one line of colour at their edge. lines: [{s, size, col}]; side 1 = to the right of x, -1 = to the left, 0 = above. */
  say(x, y, lines, side = 0) {
    const g = this.g, L = lines.filter(Boolean), F = l => `${(l.size || 15) < 14 ? 400 : 500} ${l.size || 15}px ${FONT}`; let w = 0, h = 12; for (const l of L) { g.font = F(l); w = Math.max(w, g.measureText(l.s).width); h += Math.round((l.size || 15) * 1.36); } w += 34;
    const x0 = clamp(side > 0 ? x : side < 0 ? x - w : x - w / 2, 34, this.W - w - 34), y0 = clamp(side ? y - h / 2 : y - h, this.dk ? (this.app.hud.L.at.foe1 && x0 + w > this.app.hud.L.at.foe1.x - 14 ? 112 : 76) : 64, Math.min(this.floor(x0), this.floor(x0 + w)) - h - 8), G = g.createLinearGradient(x0, 0, x0 + w, 0); G.addColorStop(0, 'rgba(4,7,13,.86)'); G.addColorStop(0.7, 'rgba(4,7,13,.8)'); G.addColorStop(1, 'rgba(4,7,13,0)'); g.fillStyle = G; g.fillRect(x0, y0, w, h); g.fillStyle = L.some(l => l.col === COL.bad) ? COL.bad : this.mine; g.fillRect(x0, y0, 2, h);
    let yy = y0 + 6; g.textAlign = 'left'; g.textBaseline = 'middle'; for (const l of L) { const s = Math.round((l.size || 15) * 1.36); g.font = F(l); g.fillStyle = l.col || COL.paper; g.fillText(l.s, x0 + 13, yy + s / 2); yy += s; }
  }
  /** Beside a place, on the side away from where it all comes from (own squad, own core), so that neither is covered. */
  beside(p, from, lines, off = 46) { const side = from && from.x > p.x ? -1 : 1, room = side > 0 ? this.W - 34 - p.x - off : p.x - off - 34, z = room < 190 ? -side : side; this.say(p.x + z * off, p.y, lines, z); }
  /** Where to write about the finger: above it, or below when it is near the top. */
  spot(pt, up = 58) { return pt.y > 150 ? { x: pt.x, y: pt.y - up } : { x: pt.x, y: pt.y + 128 }; }
  /** One word over a place: a standing order went off by itself, landings came together. */
  word(x, y, s, col) { const p = this.p(x, y), n = performance.now(); if (this.words.some(w => w.s === s && n - w.t < 1200 && dist(this.p(w.x, w.y), p) < 120)) return; /* the same thing in the same place is said once */ this.words.push({ x, y, s, col, t: performance.now() }); if (this.words.length > 12) this.words.shift(); }

  frame({ alpha, now }) {
    const g = this.g, s = this.app.session, v = s.view, I = this.app.input; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.W, this.H); this.mine = FCOL[s.faction]; this.now = now; const old = new Map(s.prev.squads.map(q => [q.id, q])); this.plates(now);
    this.dk = this.app.hud && this.app.hud.L ? this.app.hud.dk : null; if (this.dk && this.dk.cable) this.rope(v, s, now); this.rings(v, s); rainMarks(this, v, s); this.stars(v, s); this.cores(v, s); if (this.app.plain) this.orders(v, alpha); if (I.ring || v.me.will || v.me.will2) this.circle(v, I, alpha); if (v.me.relays && v.me.relays.length) this.relays(v, I, now); else if (this.stops) this.stops = null; this.squads(v, s, I, old, alpha); this.times(v); this.speak(now); if (I.aim && I.aim.pt) this.hand(I.aim, s, v, I); if (this.app.teach) this.app.teach.draw(this, now);
  }
  /** The rope of this deck: tight to the star it is hauling, loose to one whose crew is on its way, else no rope at all. Let go of, it whips off in half a second. */
  rope(v, s, now) {
    const g = this.g, mine = v.stars.filter(o => o.by === s.me && o.state === 'winched'), held = mine.filter(o => s.mine().some(q => q.star === o.id && q.state === 'winch')).sort((a, b) => b.prog / b.progMax - a.prog / a.progMax || a.id - b.id)[0], soon = held ? null : v.stars.find(o => o.sent && o.state !== 'gone' && o.state !== 'falling'), o = held || soon, T = this.tie ||= {}, id = held ? held.id : 0;
    if (T.id && T.id !== id && !v.me.pulled.some(q => q.id === T.id)) { T.cut = now; T.at = { x: T.x, y: T.y }; } if (held) { T.x = held.x; T.y = held.y; } T.id = id; const still = matchMedia('(prefers-reduced-motion:reduce)').matches || s.paused, c = T.cut ? (now - T.cut) / 500 : 1;
    if (c < 1 && !still) { const p = this.p(T.at.x, T.at.y); return this.dk.cable(g, p.x, p.y, { slack: 0, cut: c }); } T.cut = 0; if (o) { const p = this.p(o.x, o.y); this.dk.cable(g, p.x, p.y, { slack: held ? 0 : 0.6, cut: 0 }); }
  }
  /** Where the plates lie. Nothing of the field is written under them. Measured four times a second. */
  plates(now) {
    if (this.maskAt !== undefined && now - this.maskAt < 250 && now >= this.maskAt) return; this.maskAt = now; const A = this.app, root = A.hud && A.hud.root, busy = !!(A.input.aim && A.input.aim.pt), L = '.res,.sum,.cm-num,.radio,.teach,.note,.mini,.goals div,.cm-big,.tm,.toast,.ruler,.acts button,.cm-q' + (busy ? '' : ',.rv,.pausebtn,.right button,.left button'); this.masks = [];
    if (root) for (const e of root.querySelectorAll(L)) if (e.offsetWidth && !e.closest('.off,.away')) { const r = A.rectOf(e), m = A.hud.L && e.matches('.mini,.rv') ? 14 : 0; this.masks.push(m ? { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m } : r); } /* on the deck they have a frame around them */ if (root) this.thin(A.session.view, A.session);
  }
  /** Fading of plates that lie on a fight or on a rival's core. */
  thin(v, s) { const P = [...v.squads.filter(q => q.state === 'fight' && s.own(q)), ...v.cores.filter(c => !c.out && c.owner !== s.me)].map(o => this.p(o.x, o.y)); for (const e of this.app.hud.root.querySelectorAll('.sum,.riv,.goals,.buy,.strip')) { const r = e.offsetWidth ? this.app.rectOf(e) : null; e.classList.toggle('thin', !!r && P.some(p => p.x > r.x - 12 && p.x < r.x + r.w + 12 && p.y > r.y - 12 && p.y < r.y + r.h + 24)); } }
  /** Where a squad is drawn: in a crowd beside its place by the rules. */
  at(q) { const r = this.app.r, o = (r.squadAt && r.squadAt(q.id)) || q; return this.p(o.x, o.y); }
  /** The lowest line free of the deck at x. */
  floor(x) { const L = this.app.hud && this.app.hud.L; return L ? L.lip(clamp(x, 0, this.W)) : this.H; }
  under(x, y, m = 8) { const f = this.floor(x); if (f < this.H && y > f - m) return { x: x - 40, y: f, w: 80, h: this.H - f }; return (this.masks || []).find(r => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m); }
  /** The nearest place outside every plate, or null. */
  outside(x, y, m = 17) {
    const x0 = x, y0 = y; for (let i = 0; i < 5; i++) { const r = this.under(x, y, m); if (!r) return Math.hypot(x - x0, y - y0) < 150 ? { x, y } : null; const E = [[r.x - m, y], [r.x + r.w + m, y], [x, r.y - m], [x, r.y + r.h + m]].filter(([a, b]) => a > 14 && a < this.W - 14 && b > 14 && b < this.H - 14 && !this.under(a, b, m - 1)).sort((a, b) => Math.hypot(a[0] - x0, a[1] - y0) - Math.hypot(b[0] - x0, b[1] - y0)); if (!E.length) { y = r.y + r.h + m; if (y > this.H - 14) return null; continue; } [x, y] = E[0]; }
    return null;
  }
  col(o) { const c = this.app.session.colours[o]; return c ? c : o === 3 ? FCOL.stray : FCOL.none; }

  /** Throws by a stop: both arcs, how long until they rest and until they are all down, and a flash where one has come to rest. */
  /** A stop or the end of a throw under the finger, if its last part can still be turned: {ids, from}. */
  turn(p) { const v = this.app.session.view; if (v.me.relays && v.me.relays.length) for (const o of this.turns || []) if (dist(this.p(o.from.x, o.from.y), p) < 30) return { ids: o.ids, from: o.from }; return null; }
  relays(v, I, now) {
    const g = this.g, M = this.mine, S = this.stops ||= new Map(), sec = n => String(Math.max(0, Math.ceil((n - v.tick) / 20))), ends = new Map(), T = this.turns = [], beat = 0.5 + 0.5 * Math.sin(now / 240), line = (P, a) => { if (!P || P.length < 2) return; g.globalAlpha = a; g.beginPath(); P.forEach((o, i) => { const p = this.p(o.x, o.y); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }); g.stroke(); g.globalAlpha = 1; };
    g.lineWidth = 2; g.strokeStyle = M; for (const q of v.me.relays) {
      const w = I.arcs && I.arcs.get(q.squad), k = `${Math.round(q.x)},${Math.round(q.y)}`, last = q.land2 || q.land1, E = ends.get(k); if (!E || E.t < last) ends.set(k, { x: q.x, y: q.y, t: last, n: (E ? E.n : 0) + 1 }); else E.n++; { const e = ends.get(k); (e.ids ||= []).push(q.squad); if (q.leg === 1) e.open = true; }
      const near = w && q.stop && w.stop && Math.hypot(w.stop.x - q.stop.x, w.stop.y - q.stop.y) < 600, P1 = near || (w && !q.stop) ? w.path1 : null, P2 = q.stop && (near ? w.path2 : [q.stop, q]); g.setLineDash([7, 5]); if (q.leg === 1) line(P1, 0.8); if (P2) line(P2, q.leg === 2 ? 0.8 : 0.45); g.setLineDash([]);
      if (!q.stop) continue; const p = this.p(q.stop.x, q.stop.y), down = q.leg === 2 || (!q.on && v.tick >= q.land1); if (down && !S.has(q.squad)) S.set(q.squad, now); const f = S.has(q.squad) ? (now - S.get(q.squad)) / 700 : 2; if (q.leg === 1 && !down) { S.delete(q.squad); g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 9, 0, TAU); g.stroke(); g.fillStyle = rgba(M, 0.35); g.fill(); g.lineWidth = 2; this.label(p.x, p.y + 20, sec(q.land1), 13, '#fff'); } else if (q.leg === 1) { g.beginPath(); g.arc(p.x, p.y, 9 + 3 * beat, 0, TAU); g.fillStyle = M; g.fill(); }
      if (q.leg === 1) { T.push({ ids: [q.squad], from: { x: q.stop.x, y: q.stop.y } }); if (P2 && (down || q.land1 - v.tick < 100)) { g.lineWidth = 3.5; g.strokeStyle = '#fff'; line(P2, 0.3 + 0.5 * beat); g.lineWidth = 2; g.strokeStyle = M; } } /* it can still be sent elsewhere: the second arc breathes */
      if (f < 1) { g.globalAlpha = 1 - f; g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, 10 + 34 * f, 0, TAU); g.stroke(); g.globalAlpha = 1; g.lineWidth = 2; g.strokeStyle = M; }
    }
    for (const o of ends.values()) { if (o.open) T.push({ ids: o.ids, from: { x: o.x, y: o.y } }); const p = this.p(o.x, o.y); g.beginPath(); g.arc(p.x, p.y, 58, 0, TAU); g.globalAlpha = 0.7; g.stroke(); g.globalAlpha = 1; const q = { x: clamp(p.x, 40, this.W - 60), y: clamp(p.y - 74, 30, this.floor(p.x) - 30) }, z = this.outside(q.x, q.y, 22) || { x: this.W / 2, y: 90 }; /* never under a plate: at its edge then, or at the edge of the picture */ this.label(z.x, z.y, sec(o.t), 22, '#fff'); if (o.n > 1) this.label(z.x + 30, z.y, '×' + o.n, 13, M); }
  }
  label(x, y, s, size, col) { const g = this.g; g.font = `500 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.85)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); g.lineWidth = 2; g.strokeStyle = this.mine; }
  /** A circle of light that belongs to nobody's squad: an old order on its way over the whole field. */
  rings(v, s) {
    const g = this.g, L = (v.mission && v.mission.rings) || [], M = s.cfg.mission; for (const o of L) { g.lineWidth = 1; g.strokeStyle = 'rgba(255,236,203,.9)'; this.ring(o.x, o.y, o.r); g.stroke(); g.lineWidth = 5; g.strokeStyle = 'rgba(255,236,203,.13)'; g.stroke();
      const T = (v.mission.timers || []).find(q => q.id === o.id), k = T && T.key; if (!k || !has(k)) continue; /* only a ring that somebody waits for has a name */ let b = null; for (let i = 0; i < 48; i++) { const p = this.p(o.x + Math.cos(i * TAU / 48) * o.r, o.y + Math.sin(i * TAU / 48) * o.r), d = Math.hypot(p.x - this.W * 0.62, p.y - this.H * 0.4); if (p.x > 200 && p.x < this.W - 210 && p.y > 90 && p.y < this.H - 60 && (!b || d < b.d)) b = { ...p, d }; }
      if (b) { g.font = `500 14px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.85)'; g.strokeText(t(k), b.x + 12, b.y); g.fillStyle = '#ffeccb'; g.fillText(t(k), b.x + 12, b.y); } }
  }
  /** Is there an emblem, or are there ships, where a small number wants to stand? (Emblems as they stood in the last picture.) */
  covered(x, y) { return this.under(x, y) || this.taken.some(o => Math.abs(o.x - x) < (o.w || 16) + 8 && Math.abs(o.y - y) < (o.h || 16) + 8) || this.badges.some(k => k.box && x > k.box.left - 6 && x < k.box.right + 6 && y > k.box.top - 6 && y < k.box.bottom + 6); }
  stars(v, s) {
    const g = this.g; this.nums = []; for (const o of v.stars) {
      if (o.state === 'falling') { this.falling(o, v); continue; }
      if (o.state !== 'free' && o.state !== 'winched') continue; const p = this.p(o.x, o.y); if (p.x < -40 || p.y < -40 || p.x > this.W + 40 || p.y > this.H + 40) continue; const k = 13 + o.mass * 1.6;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 13px ${FONT}`; g.lineWidth = 3; g.strokeStyle = 'rgba(4,7,13,.8)'; const at = [[p.x, p.y + k + 9], [p.x, p.y - k - 9], [p.x + k + 11, p.y], [p.x - k - 11, p.y], [p.x + k + 11, p.y + k + 9], [p.x - k - 11, p.y - k - 9]].find(([x, y]) => !this.covered(x, y) && !this.nums.some(q => Math.abs(q.x - x) < 21 && Math.abs(q.y - y) < 15)); if (at) { const [nx, ny] = at; this.nums.push({ x: nx, y: ny }); g.strokeText(this.app.mass(o.mass), nx, ny); g.fillStyle = o.stale ? COL.dim : '#ffd6b0'; g.fillText(this.app.mass(o.mass), nx, ny); }
      if (o.prog > 0 && this.app.plain) this.dial(p, o.prog / (o.progMax || 1), k, o.by >= 0 ? this.col(o.by) : COL.dim);
    }
    if (this.app.tide()) this.loose(v, s); const c = s.core(); if (c) for (const m of v.me.pulled) if (m.fling) { const p = this.p(c.x, c.y); g.lineWidth = 2.5; g.strokeStyle = COL.rope; g.beginPath(); g.arc(p.x, p.y, 44, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - m.fling / 240, 0, 1)); g.stroke(); }
  }
  /** A star on its way in: where it will lie, and in how many seconds. */
  falling(o, v) {
    const g = this.g, p = this.p(o.tx, o.ty), q = this.p(o.x, o.y), k = 15 + o.mass * 1.6; if (p.x < -60 || p.y < -60 || p.x > this.W + 60 || p.y > this.H + 60) return; g.strokeStyle = 'rgba(255,214,176,.8)'; g.lineWidth = 1; g.setLineDash([5, 5]); g.beginPath(); g.arc(p.x, p.y, k, 0, TAU); g.stroke(); g.setLineDash([]);
    const d = dist(p, q); if (d > k + 20) { g.globalAlpha = 0.4; g.lineWidth = 1; g.beginPath(); const u = (d - Math.min(d - k, 170)) / d; g.moveTo(p.x + (q.x - p.x) * k / d, p.y + (q.y - p.y) * k / d); g.lineTo(q.x + (p.x - q.x) * u, q.y + (p.y - q.y) * u); g.stroke(); g.globalAlpha = 1; }
    if (this.under(p.x, p.y)) return; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(4,7,13,.85)'; const s = String(Math.max(0, Math.ceil((o.land - v.tick) / 20))); g.lineWidth = 3; g.font = `500 13px ${FONT}`; g.strokeText(s, p.x, p.y); g.fillStyle = COL.paper; g.fillText(s, p.x, p.y); g.strokeText(this.app.mass(o.mass), p.x, p.y + k + 9); g.fillStyle = '#ffd6b0'; g.fillText(this.app.mass(o.mass), p.x, p.y + k + 9);
  }
  /** How long each home still holds. Written last, on its own ground: no emblem hides it. */
  times(v) {
    const T = this.app.tide(), g = this.g; if (T && T.on) for (const c of v.cores) {
      if (c.out || !c.tearAt) continue; const p = this.p(c.x, c.y), n = Math.max(0, c.tearAt - v.tick), y = p.y - 38, x = p.x + (p.x + 76 > this.W ? -52 : 52); if (p.x < -20 || p.x > this.W + 20 || y < 12 || y > this.H) continue; g.fillStyle = 'rgba(4,7,13,.86)'; g.fillRect(x - 19, y - 9, 38, 18); this.label(x, y, mmss(Math.ceil(n / 20)), 14, n < 600 ? '#ffb27a' : '#e4ebf5');
    }
  }
  /** Stars that are not bound yet, on every home: a ring that closes, and the seconds. The newest of his own says what it is. */
  /** Somebody pays to bind a star: from where its ring is, it closes in a few seconds. A rival's is seen when its light comes, though it may long be tight there by then. */
  wind(e, now) { const R = this.wound ||= new Map(), w = R.get(e.star) || {}; w.k0 = w.k ?? 0; w.t0 = now; w.end = now + Math.max(20, e.bound - e.tick); R.set(e.star, w); }
  loose(v, s) {
    const g = this.g, all = v.tide.settle || 1, B = v.me.bind || {}, R = this.wound ||= new Map(), wind = s.data.TIDE.wind || 100, L = v.stars.filter(o => o.state === 'core' && (o.boundAt > v.tick || (R.get(o.id) || {}).end > v.tick)), last = L.filter(o => o.by === s.me).sort((a, b) => b.boundAt - a.boundAt)[0];
    for (const o of L) {
      const c = s.core(o.by), at = (this.app.r.starAt && this.app.r.starAt(o.id)) || o; if (!c) continue; const p = this.p(at.x, at.y), q = this.p(c.x, c.y); if (p.x < -20 || p.y < -20 || p.x > this.W + 20 || p.y > this.H + 20) continue; const d = dist(p, q) || 1, r = clamp(d * 0.42, 6, 15), w = R.get(o.id) || {}, fast = w.end > v.tick, left = (fast ? w.end : o.boundAt) - v.tick, col = this.col(o.by), sent = o.by === s.me && B.star === o.id && B.until - v.tick > wind; const k = w.k = fast ? w.k0 + (1 - w.k0) * clamp((v.tick - w.t0) / Math.max(1, w.end - w.t0), 0, 1) : clamp(1 - left / all, 0, 1); R.set(o.id, w); const x = p.x + (p.x - q.x) / d * (r + 13), y = p.y + (p.y - q.y) / d * (r + 11);
      g.lineWidth = 1.2; g.setLineDash([2, 4]); g.strokeStyle = rgba(col, 0.7); g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke(); g.setLineDash([]); g.lineWidth = 2.4; g.strokeStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke();
      if (sent) { const u = (this.now / 700) % 1; g.lineWidth = 2; g.strokeStyle = rgba('#ffeccb', 1 - u); g.beginPath(); g.arc(p.x, p.y, r + 12 * (1 - u), 0, TAU); g.stroke(); } if (fast) { g.lineWidth = 2; g.strokeStyle = col; const a = this.now / 160; for (let i = 0; i < 6; i++) { const z = a + i * TAU / 6; g.beginPath(); g.moveTo(p.x + Math.cos(z) * (r + 3), p.y + Math.sin(z) * (r + 3)); g.lineTo(p.x + Math.cos(z + 0.25) * (r + 8), p.y + Math.sin(z + 0.25) * (r + 8)); g.stroke(); } } /* a ratchet that turns */
      const n = Math.ceil(left / 20); if (fast) { this.label(clamp(x, 50, this.W - 50), y, t('tide.binding', { s: n }), 13, col); continue; } if (d < 24) continue; if (o === last && all - left < 200) this.label(clamp(x, 40, this.W - 40), y, t('tide.loose', { s: n }), 13, col); else this.label(x, y, String(n), 12, col);
    }
  }
  cores(v, s) {
    { const c = s.core(); if (c && !c.out) this.sent(c, v); }
    const g = this.g; for (const c of v.cores) {
      if (c.out) continue; const p = this.p(c.x, c.y); if (p.x < -60 || p.y < -60 || p.x > this.W + 60 || p.y > this.H + 60) continue; const y = p.y - 40, w = 60; if (c.grip >= c.gripMax && !(c.hooks || []).length && c.owner === s.me && !v.me.stand && !(this.app.tide() || {}).on) continue;
      g.fillStyle = 'rgba(4,7,13,.7)'; g.fillRect(p.x - w / 2 - 1, y - 1, w + 2, 6); g.fillStyle = this.col(c.owner); g.fillRect(p.x - w / 2, y, w * clamp(c.grip / Math.max(1000, c.gripMax), 0, 1), 4); if (c.slip) { g.font = `400 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(4,7,13,.8)'; g.strokeText(t('hud.slip'), p.x, y + 15); g.fillStyle = this.col(c.owner); g.fillText(t('hud.slip'), p.x, y + 15); }
      this.standMark(c, p, v, s);
      (c.hooks || []).forEach((h, i) => { const x = p.x - 20 + i * 20, yy = y - 14; this.glyph('hook', x, yy, 14, h.on ? this.col(h.owner) : 'rgba(238,243,251,.5)', 2); if (!h.on) { g.lineWidth = 2; g.strokeStyle = this.col(h.owner); g.beginPath(); g.arc(x, yy, 9.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(h.prog / (h.progMax || 1), 0, 1)); g.stroke(); } });
    }
  }
  /** Orders to his own core that the light has not brought there yet, and letting go: a key he has touched never seems dead. */
  sent(c, v) {
    const me = v.me, p = this.p(c.x, c.y), M = this.mine, sec = n => Math.max(0, Math.ceil((n - v.tick) / 20)), L = (me.sent || []).filter(o => o.type !== 'buy' && o.type !== 'cancel' && o.type !== 'leave' && o.at > v.tick); if (p.x < -40 || p.y < -40 || p.x > this.W + 40 || p.y > this.H + 40) return;
    if (L.length) { const at = Math.min(...L.map(o => o.at)), g = this.g, u = (this.now / 900) % 1; g.lineWidth = 2; g.strokeStyle = rgba('#ffeccb', 1 - u); g.beginPath(); g.arc(p.x, p.y, 74 - 26 * u, 0, TAU); g.stroke(); this.label(p.x + 66, p.y - 6, `${sec(at)}`, 14, '#ffeccb'); }
    const W = me.leave, lx = clamp(p.x, 120, this.W - 120), ly = Math.min(p.y + 100, this.floor(lx - 110) - 16, this.floor(lx + 110) - 16) /* never under the deck */; if (W && W.on) this.label(lx, ly, W.at > v.tick ? t(this.app.tide() ? 'tide.quitSent' : 'hud.leaveSent', { s: sec(W.at) }) : t(this.app.tide() ? 'tide.quitOut' : 'hud.leaveOut', { s: sec(W.out) }), 15, '#ffb27a'); else if (W && W.at > v.tick) this.label(lx, ly, t(this.app.tide() ? 'tide.staySent' : 'hud.staySent', { s: sec(W.at) }), 15, '#ffeccb');
  }
  /** From the first hook on, for both sides: how many squads will stand up at this core, and in how long its grip will be low enough. Reckoned from what is seen. */
  standMark(c, p, v, s) {
    const D = s.data.STAND, H = (this.grips ||= new Map()), k = c.owner, G = H.get(k) || [], W = k === s.me && v.me.stand; if (!D || s.cfg.mission || k > 2 || this.stoodUp.has(k) || (!W && ((k === s.me && v.me.stood) || !(c.hooks || []).length))) { H.delete(k); return; }
    if (!G.length || v.tick - G[G.length - 1][0] >= 10) { G.push([v.tick, c.grip + (this.app.tide() ? c.tided || 0 : 0)]); if (G.length > 9) G.shift(); H.set(k, G); }
    const g = this.g, kept = v.stars.reduce((a, o) => a + (o.pledged && o.by === k ? o.mass : 0), 0), n = W ? W.n : k === s.me ? v.me.standN || 1 : Math.max(1, Math.min(D.most, Math.floor((((v.players[k] || {}).mass || 0) - kept) / D.mass))), held = c.grip + (this.app.tide() ? c.tided || 0 : 0) /* only what hooks have taken opens it */, low = c.gripMax * D.grip / 100, a = G[0], z = G[G.length - 1], rate = (a[1] - z[1]) / Math.max(1, z[0] - a[0]), left = W ? Math.max(0, Math.ceil((W.at - v.tick) / 20)) /* ordered: on its way */ : held <= low ? 0 : rate > 0.01 ? Math.ceil((held - low) / rate / 20) : null, hot = left !== null && left < 6, col = this.col(k), Y = p.y + 58, w = 92, x0 = p.x - w / 2;
    g.fillStyle = 'rgba(4,7,13,.86)'; g.fillRect(x0, Y, w, 28); g.fillStyle = col; g.globalAlpha = hot ? 0.55 + 0.45 * Math.sin(this.now / 130) : 1; g.fillRect(x0, Y, 3, 28); g.globalAlpha = 1; this.glyph('hold', x0 + 18, Y + 14, 19, col, 2); this.label(x0 + 45, Y + 14, '×' + n, 17, '#fff'); this.label(x0 + 75, Y + 14, left === null ? '–' : left ? String(left) : '!', 16, hot ? '#ffb27a' : '#c6d1e3'); this.app.standSeen(k, n);
  }
  /** Orders in flight: light walking out from where you stand. (The 3D view draws its own; this is for the plain map.) */
  orders(v, alpha) { const g = this.g; for (const o of v.orders) { const k = clamp((v.tick + alpha - o.t0) / Math.max(1, o.t1 - o.t0), 0, 1), r = Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * k, a = Math.atan2(o.y1 - o.y0, o.x1 - o.x0) / TAU + 0.25; g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,240,214,.75)'; this.ring(o.x0, o.y0, r, a - 0.07, a + 0.07); g.stroke(); } }

  /** Own squads the story calls by a name nobody else here has: id -> name. */
  names(s) {
    const M = s.cfg.mission, T = (s.view.mission || {}).tags || {}, k = M ? Object.keys(T).join() : ''; if (this.nameK === k && this.nameS === s) return this.nameM; this.nameK = k; this.nameS = s; this.nameM = new Map(); if (!M || !M.names) return this.nameM;
    const L = Object.entries(M.names).filter(([t]) => (s.squad(T[t]) || {}).owner === s.me); for (const [tag, n] of L) if (n !== 'flagship' && L.filter(([, m]) => m === n).length === 1 && has('story.label.' + n)) this.nameM.set(T[tag], t('story.label.' + n)); return this.nameM;
  }
  /** All squads behind the emblem of this one. */
  together(id) { const k = this.badges.find(b => b.q.id === id), a = k && (k.lead || k); return a ? this.badges.filter(b => b === a || b.lead === a).map(b => b.q.id) : [id]; }
  squads(v, s, I, old, alpha) {
    const g = this.g; this.badges = []; for (const q of v.squads) {
      const b = old.get(q.id) || q, at0 = this.app.r.squadAt && this.app.r.squadAt(q.id), r = this.p(b.x + (q.x - b.x) * alpha, b.y + (q.y - b.y) * alpha) /* where it is by the rules */, p = at0 ? this.p(at0.x, at0.y) /* where it is drawn: in a crowd beside its place */ : r; if (p.x < -40 || p.y < -50 || p.x > this.W + 40 || p.y > this.H + 50) continue; const B = this.app.r.squadBox && this.app.r.squadBox(q.id), at = B ? { x: (B.left + B.right) / 2, y: B.top - 22 } : { x: p.x, y: p.y - 32 }, o = this.outside(at.x, at.y); this.badges.push({ q, x: p.x, y: p.y, bx: o ? o.x : at.x, by: o ? o.y : at.y, hx: at.x, hy: at.y, off: !o, box: B, rx: r.x, ry: r.y });
    }
    // Emblems never sit on each other: each takes the nearest free place, always in the same order, and a thin line leads back to its ships.
    // Each takes the nearest free place, always in the same order: above its ships, else beside them; never on ships, on another emblem or under a plate.
    const L = this.badges.sort((a, b) => a.q.id - b.q.id), taken = [], rocks = [...v.cores.filter(o => !o.out).map(o => ({ ...this.p(o.x, o.y), r: 52 })), ...v.stars.filter(o => o.state === 'free' || o.state === 'winched').map(o => ({ ...this.p(o.x, o.y), r: 25 }))], free = (x, y, k) => !this.under(x, y, 16) && !taken.some(o => Math.abs(o.x - x) < 33 && Math.abs(o.y - y) < 33) && !rocks.some(o => Math.hypot(o.x - x, o.y - y) < o.r) && !L.some(o => o.box && (o !== k || y > o.box.top) && x > o.box.left - 9 && x < o.box.right + 9 && y > o.box.top - 9 && y < o.box.bottom + 9);
    // Squads of one kind standing together share one emblem and a number; a chosen one stands by itself, and so does one the story calls by name.
    const alone = q => s.own(q) && (I.sel.includes(q.id) || q.unit === 'flagship' || q.star || this.names(s).has(q.id));
    for (const k of L) { if (k.off || alone(k.q)) continue; const o = L.find(o => o !== k && !o.off && !o.lead && !alone(o.q) && o.q.id < k.q.id && o.q.owner === k.q.owner && o.q.unit === k.q.unit && Math.hypot(o.rx - k.rx, o.ry - k.ry) < 64); if (o) { k.lead = o; (o.pack ||= [o]).push(k); o.n = o.pack.length; } }
    for (const k of L) if (k.pack) { const m = f => k.pack.reduce((a, q) => a + q[f], 0) / k.pack.length, o = this.outside(m('hx'), m('hy')); if (o) { k.bx = o.x; k.by = o.y; k.hx = m('hx'); k.hy = m('hy'); } } /* one emblem for all of them, in their middle */
    for (const k of L) { if (k.off || k.lead) continue; const was = (this.stood ||= new Map()).get(k.q.id), b = k.box, m = b && (b.top + b.bottom) / 2, C = [...SPOTS.slice(0, 1).map(([dx, dy]) => [k.bx + dx, k.by + dy]), ...(was ? [[k.bx + was[0], k.by + was[1]]] : []) /* where it stood a moment ago: no hopping from side to side */, ...(b ? [[b.right + 20, m], [b.left - 20, m], [b.right + 20, b.top], [b.left - 20, b.top], [b.right + 54, m], [b.left - 54, m]] : []), ...SPOTS.slice(1).map(([dx, dy]) => [k.bx + dx, k.by + dy]), ...FAR.map(([dx, dy]) => [k.bx + dx, k.by + dy])], p = C.find(([x, y]) => x > 16 && x < this.W - 16 && y > 16 && y < this.H - 16 && free(x, y, k)); if (p) { this.stood.set(k.q.id, [p[0] - k.bx, p[1] - k.by]); [k.bx, k.by] = p; } taken.push({ x: k.bx, y: k.by }); }
    this.taken = taken; for (const k of L) if (k.n > 1 && !k.off) { k.nx = [28, -28].find(d => { const x = k.bx + d, y = k.by - 9; return !this.under(x, y, 10) && !taken.some(o => (o.x !== k.bx || o.y !== k.by) && Math.abs(o.x - x) < (o.w || 16) + 12 && Math.abs(o.y - y) < (o.h || 16) + 8) && !this.nums.some(o => Math.abs(o.x - x) < 20 && Math.abs(o.y - y) < 16); }); if (k.nx) taken.push({ x: k.bx + k.nx, y: k.by - 9, w: 12, h: 8 }); }
    for (const k of L) if (k.lead) { k.bx = k.lead.bx; k.by = k.lead.by; }
    for (const k of L) if (!k.off && !k.lead && Math.hypot(k.bx - k.hx, k.by - k.hy) > 8 && !(k.box && k.bx > k.box.left - 26 && k.bx < k.box.right + 26 && k.by > k.box.top - 26) && !this.under(k.x, k.y, 0)) { g.lineWidth = 1; g.strokeStyle = rgba(this.col(k.q.owner), 0.35); g.beginPath(); g.moveTo(k.bx, k.by + 12); g.lineTo(k.x, k.y); g.stroke(); }
    for (const k of L) {
      if (k.off || k.lead) continue; const q = k.q, own = s.own(q), col = this.col(q.owner), sel = I.sel.includes(q.id), ghost = q.visible === false, x = k.bx, y = k.by, S = 12; g.globalAlpha = ghost ? 0.45 : 1;
      const shape = e => { g.beginPath(); if (own) { g.moveTo(x - S - e, y - S - e); g.lineTo(x + S + e, y - S - e); g.lineTo(x + S + e, y + S - 6 + e * 0.6); g.lineTo(x + S - 6 + e * 0.6, y + S + e); g.lineTo(x - S - e, y + S + e); } else { g.moveTo(x, y - S - 3 - e); g.lineTo(x + S + 3 + e, y); g.lineTo(x, y + S + 3 + e); g.lineTo(x - S - 3 - e, y); } g.closePath(); };
      if (ghost && this.dk && this.dk.badge) g.globalAlpha = 1; /* the plate fades itself */
      if (!(this.dk && this.dk.badge && this.dk.badge(g, x, y, { unit: q.unit, faction: (s.unit(q.unit) || {}).faction || (s.players[q.owner] || {}).faction || 'slow', sel, ghost }, 34))) { shape(0); g.fillStyle = sel ? col : 'rgba(5,8,14,.72)'; g.fill(); if (ghost) g.setLineDash([3, 3]); if (!own) { g.lineWidth = 1.25; g.strokeStyle = col; g.stroke(); } else if (!sel) { g.lineWidth = 1; g.strokeStyle = rgba(col, 0.35); g.stroke(); g.strokeStyle = col; g.beginPath(); g.moveTo(x + S, y + S - 6); g.lineTo(x + S - 6, y + S); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - S, y - S); g.lineTo(x + S, y - S); g.stroke(); } if (sel) { g.lineWidth = 1; g.strokeStyle = col; shape(3); g.stroke(); } g.setLineDash([]); this.glyph(q.unit, x, y, 17, sel ? '#05070c' : col, 1.7); }
      if (k.nx) { const nx = x + (k.nx > 0 ? 18 : -18); g.font = `500 13px ${FONT}`; g.textAlign = k.nx > 0 ? 'left' : 'right'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(4,7,13,.8)'; g.strokeText('×' + k.n, nx, y - 9); g.fillStyle = col; g.fillText('×' + k.n, nx, y - 9); }
      if (own && q.owner !== s.me) { g.strokeStyle = this.mine; g.lineWidth = 1.5; for (const r of [5, 9]) { g.beginPath(); g.arc(x - S, y - S, r, Math.PI * 0.95, Math.PI * 1.55); g.stroke(); } g.fillStyle = this.mine; g.fillRect(x - S - 1.5, y - S - 1.5, 3, 3); } // another people's squad that hears you today: its own colour, your light at its corner
      const all = k.n > 1 ? L.filter(o => o === k || o.lead === k) : [k], hw = 24 / all.length; if (all.some(o => o.q.hp < (o.q.hpMax || 1) * 0.99)) { g.fillStyle = 'rgba(4,7,13,.8)'; g.fillRect(x - 12, y + S + 3, 24, 4); all.forEach((o, i) => { const hp = clamp(o.q.hp / (o.q.hpMax || 1), 0, 1); g.fillStyle = hp < 0.34 ? COL.bad : own ? COL.paper : col; g.fillRect(x - 12 + i * hw, y + S + 4, (hw - (all.length > 1 ? 1 : 0)) * hp, 2); }); } // one small piece for each squad
      if (q.owner === s.me && this.names(s).has(q.id)) { const n = this.names(s).get(q.id), ny = y + S + 14; if (!this.covered(x, ny + 6)) { g.font = `400 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(4,7,13,.8)'; g.strokeText(n, x, ny); g.fillStyle = COL.dim; g.fillText(n, x, ny); } }
      const st = STATE[q.state]; if (own && st) this.glyph(st, x + S + 9, y - 4, 13, COL.rope, 2); else if (q.owner === s.me && s.faction === 'man' && q.then && q.then !== 'fight' && q.unit !== 'flagship') this.glyph(q.then, x + S + 9, y - 4, 13, rgba(this.mine, 0.95), 2);
      if (q.fx & 1) { g.strokeStyle = '#eaf4ff'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 19, -2.4, -0.7); g.stroke(); }
      if (own && q.cutIn > 0) { g.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(this.now / (q.cutIn < 120 ? 170 : 420))); g.lineWidth = 3.5; g.strokeStyle = '#ffb27a'; g.beginPath(); g.arc(x, y, 25, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(q.cutIn / ((s.data.MIND || {}).cut || 240), 0, 1)); g.stroke(); g.globalAlpha = 1; const n = s.mine().filter(o => o !== q && o.unit !== 'flagship').sort((a, b) => dist(a, q) - dist(b, q))[0], h = n && this.at(n); if (h) { g.setLineDash([3, 7]); g.lineWidth = 2; g.strokeStyle = '#ffb27a'; g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]); } this.label(x, Math.max(12, y - 38), `${t('hud.cutWarn')} ${Math.ceil(q.cutIn / 20)}`, 15, '#ffb27a'); this.app.cutSeen(); } /* the way to the nearest of its own, and the seconds left */
      if (q.owner === 3 && this.app.apart && this.app.apart.has(q.id)) { const R = (s.data.MIND || {}).backR || 6 * C; g.setLineDash([4, 6]); g.lineWidth = 1.5; g.strokeStyle = rgba(this.mine, 0.9); this.ring(q.x, q.y, R); g.stroke(); g.setLineDash([]); const n = s.mine().filter(o => dist(o, q) < R).length; this.label(k.x, k.y + 30, `${Math.min(2, n)}/2`, 15, n > 1 ? '#fff' : this.mine); } /* taken back by two of his within this ring */
      if (own && q.pending > 0) { g.fillStyle = '#ffeccb'; g.beginPath(); g.arc(x - S, y - S, 3, 0, TAU); g.fill(); }
      if (q.age >= 30 && (q.age <= 300 || !own) && (sel || !own) && !this.under(x, y - S - 9, 6) && !taken.some(o => (o.x !== x || o.y !== y) && Math.abs(o.x - x) < (o.w || 16) + 12 && Math.abs(o.y - y + S + 9) < (o.h || 16) + 6)) { g.font = `500 11px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = COL.dim; g.fillText(`−${Math.round(q.age / 20)}s`, x, y - S - 9); } g.globalAlpha = 1; // how old this picture is
      if (sel && this.app.plain && q.order && q.order.x !== undefined) { const e = this.p(q.order.x, q.order.y); g.setLineDash([2, 6]); g.lineWidth = 1; g.strokeStyle = rgba(this.mine, 0.6); g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(e.x, e.y); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(e.x, e.y, 5, 0, TAU); g.stroke(); }
    }
  }
  speak(now) {
    const g = this.g; this.words = this.words.filter(w => now - w.t < 1200); const boxes = []; g.font = `500 15px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(4,7,13,.8)';
    for (const w of this.words) {
      const u = (now - w.t) / 1200, p = this.p(w.x, w.y), hw = w.hw ||= g.measureText(w.s).width / 2 + 3, hits = (x, y) => this.taken.some(o => Math.abs(o.x - x) < (o.w || 16) + hw && Math.abs(o.y - y) < (o.h || 16) + 14) || this.nums.some(o => Math.abs(o.x - x) < hw + 8 && Math.abs(o.y - y) < 19) || boxes.some(o => Math.abs(o.x - x) < o.hw + hw && Math.abs(o.y - y) < 20) || this.under(x - hw, y, 4) || this.under(x + hw, y, 4) || x < hw || x > this.W - hw || y < 12;
      if (w.at === undefined) w.at = [[0, -58], [0, -82], [0, -34], [60, -58], [-60, -58]].find(([dx, dy]) => !hits(p.x + dx, p.y + dy)) || null; if (!w.at) continue; // its place is chosen once
      const x = p.x + w.at[0], y = p.y + w.at[1] - u * 10; boxes.push({ x, y, hw }); g.globalAlpha = Math.min(1, (1 - u) * 2.2); g.strokeText(w.s, x, y); g.fillStyle = w.col; g.fillText(w.s, x, y);
    }
    g.globalAlpha = 1;
  }

  /** The slow: the circle waiting for a place, and the thought that is crossing it. */
  circle(v, I, alpha) {
    const g = this.g, R = I.ring; if (R) { const c = I.ringAt(); g.lineWidth = 2; g.strokeStyle = this.mine; g.fillStyle = rgba(this.mine, 0.07); this.ring(c.x, c.y, R.r); g.fill(); g.stroke(); for (const q of I.inside(c, R.r)) { const k = this.at(q); g.strokeStyle = '#eafff8'; g.lineWidth = 1.6; g.beginPath(); g.arc(k.x, k.y, 17, 0, TAU); g.stroke(); } /* who is in it stays marked until the place is chosen */ }
    for (const W of [v.me.will, v.me.will2]) if (W) { const k = clamp((v.tick + alpha - W.t0) / Math.max(1, W.t1 - W.t0), 0, 1); g.lineWidth = 1; g.strokeStyle = rgba(this.mine, 0.45); this.ring(W.x, W.y, W.r); g.stroke(); g.lineWidth = 1.2; this.ring(W.x, W.y, W.r * k); g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#eafff8'; this.ring(W.x, W.y, W.r, 0, k); g.stroke();
      const p = this.p(W.x, W.y), s = Math.max(0, (W.t1 - v.tick) / 20).toFixed(1); if (W.act !== 'hold') this.arrow(p, this.p(W.tx, W.ty), rgba(this.mine, 0.55), 1.4); g.font = `500 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,7,13,.85)'; g.strokeText(s, p.x, p.y); g.fillStyle = '#eafff8'; g.fillText(s, p.x, p.y); }
  }
  arrow(a, b, col, w = 2, dash) { const g = this.g, d = dist(a, b); if (d < 8) return; const an = Math.atan2(b.y - a.y, b.x - a.x); g.strokeStyle = col; g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(b.x - Math.cos(an - 0.52) * 9, b.y - Math.sin(an - 0.52) * 9); g.lineTo(b.x, b.y); g.lineTo(b.x - Math.cos(an + 0.52) * 9, b.y - Math.sin(an + 0.52) * 9); g.stroke(); }
  /** What pulling a star brings and what it takes: two lines, same size, same colour. */
  two(i) { return i ? [{ s: `${i.crew ? t('lever.crew', { n: i.crew }) : t('lever.now', { n: i.now })}　${t('lever.per', { n: +(+i.perSec).toFixed(1) })}`, size: 18 }, ...this.both(i).map(x => ({ s: x, size: this.app.tide() ? 16 : 18 }))] : []; }
  /** What else a pull does: to the day of the door, or, with the tide, to both homes, each with its own sign. */
  both(i) {
    if (!this.app.tide() || i.mine === undefined) return [this.sooner(i)].filter(Boolean); return this.homes(i.mine, i.sooner, i.binds, i.mineBound > 0);
  }
  /** The same for a pull and for a throw. mine > 0: his own home lasts longer; sooner > 0: the rival's breaks sooner. Under half a second nothing is said. */
  homes(mine, sooner, binds = true, paid = false) {
    const n = x => Math.max(1, Math.round(Math.abs(x) / 20)), L = [!binds ? t(paid ? 'tide.mustPay' : 'tide.noBind') : Math.abs(mine) < 10 ? '' : t(mine > 0 ? 'tide.longer' : 'tide.sooner', { s: n(mine) })]; if (Math.abs(sooner) >= 10) L.push(t(sooner > 0 ? 'tide.fSooner' : 'tide.fLonger', { s: n(sooner) })); return L.filter(Boolean);
  }
  /** Once it could be any moment, that is all there is to say; no number may run out here. */
  sooner(i) { const S = this.app.session.view.sum; return !S || this.app.noDoor() ? '' : S.etaLo <= 0 ? t('lever.any') : t('lever.sooner', { t: mmss(i.sooner / 20) }); }

  hand(a, s, v, I) {
    const g = this.g, M = this.mine, S = this.spot(a.pt), no = () => this.say(S.x, S.y, [{ s: t('hud.cancel'), col: COL.dim }]), secs = n => ({ s: t('hud.secs', { s: n.toFixed(1) }), size: 13, col: '#ffeccb' });
    if (a.kind === 'order') {
      if (!a.world) return; const to = this.p(a.world.x, a.world.y); for (const id of I.sel) { const k = this.badges.find(b => b.q.id === id), q = s.squad(id); if (!q) continue; this.arrow(k || this.p(q.x, q.y), to, a.cancel || a.bad ? 'rgba(154,166,184,.5)' : rgba(M, id === a.lead ? 1 : 0.5), id === a.lead ? 2 : 1, a.star ? [5, 5] : null); }
      if (a.cancel) return no(); if (a.wheel) return this.wheel(a, s); g.lineWidth = 1; g.strokeStyle = M; g.beginPath(); g.arc(to.x, to.y, 11, 0, TAU); g.stroke(); if (a.bad) return this.say(S.x, S.y, [{ s: t('reason.' + a.bad), col: COL.bad }]);
      const q0 = s.squad(a.lead), src = q0 && this.p(q0.x, q0.y); if (a.fall) return this.beside(to, src, [{ s: t('hud.landsIn', { m: a.fall.mass, s: Math.max(0, Math.ceil((a.fall.land - v.tick) / 20)) }), size: 15 }, s.hides('winch') ? null : { s: t('hud.thenPull'), size: 13, col: COL.rope }, a.eta > 12 ? { s: t('hud.light', { s: (a.eta / 20).toFixed(a.eta < 60 ? 1 : 0) }), size: 13, col: '#ffeccb' } : null]);
      if (a.star) return this.beside(to, src, [{ s: t(a.star.by >= 0 && a.star.by !== s.me ? 'lever.take' : 'lever.pull', { m: this.app.mass(a.star.mass) }), size: 13, col: COL.rope }, ...this.two(a.info)]);
      const q = s.squad(a.lead), then = q && q.then && q.unit !== 'flagship' ? ` · ${t('then.' + (I.backs(a) ? 'fight' : q.then))}` : ''; return this.say(S.x, S.y, [{ s: (I.sel.length > 1 ? `×${I.sel.length} ` : '') + t(a.core ? 'hud.hook' : a.foe ? 'hud.attack' : 'hud.go') + then, size: 15 }, I.sel.some(id => (s.squad(id) || {}).star) ? { s: t('hud.ropeDrops'), size: 13, col: COL.rope } : null, a.eta > 12 ? { s: t('hud.light', { s: (a.eta / 20).toFixed(a.eta < 60 ? 1 : 0) }), size: 13, col: '#ffeccb' } : null]);
    }
    if (a.kind === 'retreat') { const q = s.squad(a.squad); if (!q) return; const p = this.p(q.x, q.y); this.dial(p, a.k, 34); if (a.k > 0.15) this.say(p.x, p.y - 58, [{ s: t(a.recall ? 'hud.recall' : 'hud.retreat') }]); return; }
    if (a.kind === 'circle') {
      if (!a.c) return; const p = this.p(a.c.x, a.c.y); g.lineWidth = 2; g.strokeStyle = M; g.fillStyle = rgba(M, 0.08); this.ring(a.c.x, a.c.y, a.r); g.fill(); g.stroke(); g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(a.pt.x, a.pt.y); g.stroke(); g.setLineDash([]);
      for (const q of I.inside(a.c, a.r)) { const k = this.at(q); g.strokeStyle = '#eafff8'; g.lineWidth = 1.6; g.beginPath(); g.arc(k.x, k.y, 17, 0, TAU); g.stroke(); } return this.say(S.x, S.y, [a.bad ? { s: t('reason.' + a.bad), col: COL.bad } : { s: t('hud.inRing', { n: a.n }), size: 15 }, { ...secs(a.secs), size: a.secs > 3 ? 24 : 18 }]);
    }
    if (a.kind === 'will') {
      const R = I.ring; if (!R || !a.world) return; if (a.cancel) return no(); const c = I.ringAt(), to = this.p(a.world.x, a.world.y); if (R.act === 'strike') for (const q of I.inside(c, R.r)) this.arrow(this.p(q.x, q.y), to, rgba(M, 0.7), 1.4);
      else { this.arrow(this.p(c.x, c.y), to, M, 2.4); g.setLineDash([5, 5]); g.strokeStyle = M; g.lineWidth = 1.6; this.ring(a.world.x, a.world.y, R.act === 'close' ? R.r * 0.45 : R.r); g.stroke(); g.setLineDash([]); } return this.say(S.x, S.y, [{ s: t('act.' + R.act) }, { s: t('tip.act_' + R.act).split(/　|: /).pop(), size: 13 }, secs(a.secs)]);
    }
    if (a.kind === 'turn') { if (a.cancel) return no(); const f = this.p(a.from.x, a.from.y); this.arrow(f, a.pt, a.bad ? COL.bad : M, 2.4, [7, 5]); return this.say(S.x, S.y, [a.bad ? { s: t('reason.' + a.bad), col: COL.bad } : { s: (a.ids.length > 1 ? `×${a.ids.length} ` : '') + t('hud.go') }]); }
    if (a.kind === 'throw') return this.sling(a, s);
    if (a.kind === 'pull') {
      const o = s.star(a.star); if (!o) return; const p = this.p(o.x, o.y), c = s.core(), k = 30 + o.mass, w = !a.dir && !a.bad && s.squad(a.by); if (w) { const e = this.badges.find(b => b.q.id === w.id) || { ...this.p(w.x, w.y) }; this.arrow({ x: e.bx ?? e.x, y: e.by ?? e.y }, p, this.mine, 2); } /* who will go */ if (c) this.arrow(p, this.p(c.x, c.y), rgba(COL.rope, 0.35 + 0.5 * a.k), 1.6, [6, 7]); this.dial(p, a.bad ? 0 : a.k, k + 8);
      if (a.dir) { g.strokeStyle = COL.rope; for (let i = 0; i < 8; i++) { g.globalAlpha = 1 - i / 9; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x + a.dir.x * (k + 14 + i * 34), p.y + a.dir.y * (k + 14 + i * 34)); g.lineTo(p.x + a.dir.x * (k + 34 + i * 34), p.y + a.dir.y * (k + 34 + i * 34)); g.stroke(); } g.globalAlpha = 1; const L = laterBy(v.sum, o.mass); return this.say(p.x, p.y > 190 ? p.y - k - 22 : p.y + k + 110, [{ s: t('lever.fling', { m: this.app.mass(o.mass) }), size: 16, col: COL.rope }, v.sum && !this.app.noDoor() ? { s: L === null ? t('lever.any') : t('lever.later', { t: mmss(L) }), size: 18 } : null]); }
      const cost = a.info ? { s: t('lever.cost', { n: a.info.cost, s: Math.round(a.info.ticks / 20) }), size: 13, col: COL.dim } : null; return this.beside(p, c && this.p(c.x, c.y), [a.bad ? { s: t('reason.' + a.bad), col: COL.bad } : { s: a.cancel && a.full ? t('hud.cancel') : t(a.full ? 'lever.release' : 'lever.pull', { m: this.app.mass(o.mass) }), size: 13, col: COL.rope }, ...this.two(a.info), cost], k + 22);
    }
    if (a.kind === 'fling') return this.fling(a, s, v);
    if (a.kind === 'ignite' && a.world) { g.setLineDash([5, 5]); g.strokeStyle = COL.lamp; g.lineWidth = 2; this.ring(a.world.x, a.world.y, 14 * C); g.stroke(); g.setLineDash([]); }
  }
  dial(p, k, r, col = this.mine) { const g = this.g, a = -Math.PI / 2; g.lineWidth = 1; g.strokeStyle = rgba(col, 0.25); g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke(); g.strokeStyle = col; g.beginPath(); g.moveTo(p.x, p.y - r - 5); g.lineTo(p.x, p.y - r); g.stroke(); if (k > 0) { g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r, a, a + TAU * clamp(k, 0, 1)); g.stroke(); } }
  /** Four standing orders around the thumb. */
  wheel(a, s) {
    const g = this.g, x = a.wheel.mini ? a.wheel.x : clamp(a.wheel.x, 112, this.W - 112), y = a.wheel.mini ? a.wheel.y : clamp(a.wheel.y, 112, Math.max(112, this.floor(x) - (this.floor(x) < this.H ? 100 : 108))), q = s.squad(a.lead), cur = a.pick || (q && WHEEL.includes(q.then) ? q.then : null),  D = g.createRadialGradient(x, y, 0, x, y, 136); D.addColorStop(0, 'rgba(4,7,13,.93)'); D.addColorStop(0.8, 'rgba(4,7,13,.93)'); D.addColorStop(1, 'rgba(4,7,13,0)'); g.fillStyle = D; g.beginPath(); g.arc(x, y, 136, 0, TAU); g.fill();
    g.lineWidth = 1; g.strokeStyle = rgba(this.mine, 0.3); g.beginPath(); if (!this.dk) for (let i = 0; i < 4; i++) { const an = Math.PI / 4 + i * Math.PI / 2; g.moveTo(x + Math.cos(an) * 34, y + Math.sin(an) * 34); g.lineTo(x + Math.cos(an) * 96, y + Math.sin(an) * 96); } g.stroke();
    PET.forEach(([ux, uy], i) => {
      const k = WHEEL[i], on = cur === k, a0 = Math.atan2(uy, ux), px = x + ux * 66, py = y + uy * 66; if (on) { const I = g.createRadialGradient(x, y, 34, x, y, 96); I.addColorStop(0, rgba(this.mine, 0)); I.addColorStop(1, rgba(this.mine, a.pick ? 0.5 : 0.18)); g.fillStyle = I; g.beginPath(); g.arc(x, y, 96, a0 - 0.74, a0 + 0.74); g.arc(x, y, 34, a0 + 0.74, a0 - 0.74, true); g.closePath(); g.fill(); g.lineWidth = 2; g.strokeStyle = rgba(this.mine, a.pick ? 1 : 0.5); g.beginPath(); g.arc(x, y, 96, a0 - 0.72, a0 + 0.72); g.stroke(); }
      const c = on ? '#ffffff' : 'rgba(233,240,250,.85)'; if (!(this.dk && this.dk.order && this.dk.order(g, k, px, py - 9, 40, on))) this.glyph(k, px, py - 9, 20, c); g.font = this.dk ? `400 13px "Loushu Key", ${FONT}` : `500 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t('then.' + k), px, py + 12);
    });
    const lines = [{ s: t('then.if'), size: 13, col: COL.dim }, a.first && a.pick && a.first !== a.pick ? { s: `${t('then.' + a.first)} → ${t('then.' + a.pick)}`, size: 17 } : cur ? { s: t('thend.' + cur), size: 15 } : null]; if (y > 200) this.say(x, y - 116, lines); else this.say(x, y + 172, lines);
  }
  sling(a, s) {
    const g = this.g, M = this.mine, q = s.squad(a.squad); if (!q) return; const far = (s.data.THROW || {}).reach; if (far) { g.lineWidth = a.limit ? 2 : 1; g.strokeStyle = rgba(M, a.limit ? 0.8 : 0.4); g.setLineDash([5, 5]); this.ring(q.x, q.y, far); g.stroke(); g.setLineDash([]); } const p = this.p(q.x, q.y); g.lineWidth = 2; g.strokeStyle = rgba(M, a.shot ? 0.9 : 0.4); if (this.app.plain) { if (!a.direct) { g.beginPath(); g.arc(a.p0.x, a.p0.y, 24, 0, TAU); g.stroke(); } } g.lineWidth = 1.5; g.beginPath(); g.moveTo(a.p0.x, a.p0.y); g.lineTo(a.pt.x, a.pt.y); g.stroke();
    if (!a.shot || !a.tr) { const S = this.spot(a.pt); return this.say(S.x, S.y, [{ s: t(a.bad ? 'reason.' + a.bad : a.direct ? 'hud.cancel' : 'hud.slingBack'), col: COL.dim }]); } const P = a.tr.path, n = P.length, cut = Math.ceil(n * 0.7); let last = p;
    for (let i = 1; i < n; i++) { const o = this.p(P[i].x, P[i].y), u = i / n; g.globalAlpha = i < cut ? 0.95 : 0.95 * (1 - (u - 0.7) / 0.3 * 0.75); g.strokeStyle = a.met ? '#fff' : M; g.lineWidth = i < cut ? 2.6 : 1.6; if (i >= cut) g.setLineDash([3, 6]); g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(o.x, o.y); g.stroke(); last = o; } g.setLineDash([]); g.globalAlpha = 1;
    g.lineWidth = 2; g.strokeStyle = a.bad ? COL.bad : a.met ? '#fff' : M; g.fillStyle = rgba(M, a.met ? 0.22 : 0.1); this.ring(a.end.x, a.end.y, 3 * C); g.fill(); g.stroke(); const e = this.p(a.end.x, a.end.y), sec = Math.max(0, (a.at - s.view.tick) / 20).toFixed(1); this.say(e.x, e.y - 34, [a.bad ? { s: t('reason.' + a.bad), col: COL.bad } : { s: a.met ? t('hud.together', { n: a.n }) : t('hud.lands', { s: sec }), size: a.met ? 18 : 15 }, q.star ? { s: t('hud.ropeDrops'), size: 13, col: COL.rope } : null]);
  }
  /** Throwing a star out again: the way it goes, what it costs, what it buys. */
  fling(a, s, v) {
    const g = this.g, c = s.core(); if (!c) return; const p = this.p(c.x, c.y), m = a.star; this.dial(p, a.dir ? 0 : a.leave || 0, 44);
    if (a.dir) { for (let i = 0; i < 9; i++) { g.globalAlpha = 1 - i / 10; g.strokeStyle = COL.rope; g.lineWidth = 3 - i * 0.2; g.beginPath(); g.moveTo(p.x + a.dir.x * (54 + i * 34), p.y + a.dir.y * (54 + i * 34)); g.lineTo(p.x + a.dir.x * (74 + i * 34), p.y + a.dir.y * (74 + i * 34)); g.stroke(); } g.globalAlpha = 1; }
    const giving = !a.dir && a.leave > 0.3 && this.app.tide() && !v.me.leaveAt /* held on: now it is only about giving up */, lines = giving ? [] : !m ? [{ s: t('lever.none'), col: COL.dim }] : [{ s: t(a.dir ? 'lever.fling' : 'lever.flingHow', { m: this.app.mass(m.mass) }), size: 13, col: COL.rope }, s.hides('res') ? null : { s: t('lever.less', { n: +(m.mass / 4).toFixed(1) }), size: 18 }, v.sum && !this.app.noDoor() ? { s: laterBy(v.sum, m.mass) === null ? t('lever.any') : t('lever.later', { t: mmss(laterBy(v.sum, m.mass)) }), size: 18 } : null];
    if (m && !giving && this.app.lastStar() && v.lastStar && v.lastStar.owner === s.me) lines.push({ s: m.mass >= (v.lastStar.left ?? 0) ? t('lever.handBack') : t('lever.handPart', { n: this.app.mass(v.lastStar.left - m.mass) }), size: 14 }); /* it counts until as much mass has been thrown out since */ /* the lever's second use; the same words at every hour */
    { const F = m && !giving && this.app.tide() && s.sim('flingInfo', v, m.id); if (F) for (const x of this.homes(F.mine, F.sooner)) lines.push({ s: x, size: 16 }); }
    if (v.canLeave && !a.dir) lines.push({ s: t(this.app.tide() ? (v.me.leaveAt ? 'tide.stay' : 'tide.quit') : v.me.leaveAt ? 'lever.stay' : 'lever.leave'), size: 14 }); if (v.canLeave && !a.dir && a.leave > 0 && !v.me.leaveAt && this.app.tide()) lines.push({ s: t('tide.quitWarn'), size: 15, col: '#ffb27a' }); this.say(p.x, p.y > 200 ? p.y - 56 : p.y + 176, lines);
  }
}
