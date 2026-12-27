// The plates around the battle. Everything is built once and only touched when a value changes.
import { t, getLang } from './i18n.js';
import { mark } from './screens.js';
import { h, icon, txt, cls, sty } from './dom.js';
import { clamp, mmss, band, laterBy } from './geom.js';
import { FCOL, COL, FONT, rgba } from './theme.js';
import { numbers, question, stub } from './campaign_hud.js';
import { letterStrip } from './campaign.js';
const ACTS = ['go', 'strike', 'close', 'hold'];
const fit = c => { const d = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W) return null; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); return { g, W, H }; };

export class Hud {
  constructor(app, root) { this.app = app; this.root = root; this.order = []; this.card = null; this.build(); }
  get s() { return this.app.session; }
  touch() { this.dirty = true; }
  build() {
    const s = this.s, F = s.faction, app = this.app, I = () => app.input, b = (c, on, ...k) => h('button.' + c, { type: 'button', on: { click: on } }, ...k), E = this.e = {}; this.closeCard(); this.sk = this.gk = this.qk = this.tt = undefined;
    E.money = h('b'); E.inc = h('i'); E.pow = h('b'); E.cap = h('i'); const res = h('div.res', null, h('span.rw', null, icon('money', 15), E.money, E.inc), h('span.rw', null, icon('power', 15), E.pow, E.cap));
    E.band = h('canvas.band'); E.sum = h('b'); E.eta = h('b'); E.now = h('i.nw'); E.bd = b('sum', () => this.sumCard(), h('span.sl', null, h('i', { text: t('sum.name') }), E.sum), h('span.sr', null, h('i', { text: t('sum.left') }), E.eta), E.band, E.now);
    this.num = numbers(); this.num.el.hidden = true; this.ask = question(id => s.answer(id));
    E.note = b('note', () => this.noteAt && app.jump(this.noteAt)); E.note.hidden = true; E.riv = h('div.riv'); this.riv = [];
    s.players.forEach((p, i) => { if (i === s.me) return; const k = { i, g: h('u'), n: h('b') }; k.el = b('rv', () => { const c = s.view.cores.find(c => c.owner === i); if (c) app.jump(c); }, getLang() === 'zh' ? h('span.fa', { text: t('faction.' + p.faction + '.short') }) : mark(p.faction, 20), h('i.gr', null, k.g), k.n); k.el.style.setProperty('--fc', s.colours[i]); this.riv.push(k); E.riv.append(k.el); });
    E.mini = h('canvas.mini', { width: 200, height: 200, 'data-g': 'mini' }); E.pause = b('pausebtn', () => app.togglePause(true), icon('pause', 20)); E.pause.setAttribute('aria-label', t('pause.title')); const box = h('div.mapbox', null, h('div.mc', null, E.pause, E.riv), E.mini);
    E.strip = h('div.strip'); this.cards = new Map(); E.all = h('button.all', { type: 'button', 'data-g': 'all' }, icon(F === 'slow' ? 'circle' : 'all', 18), h('span', { text: t(F === 'slow' ? 'hud.whole' : 'hud.all') })); if (F === 'fall') E.all.hidden = true;
    E.q = h('div.queue'); E.buy = h('div.buy'); this.cells = s.roster().map((u, i) => { const c = { u, wipe: h('u.wipe'), n: h('i.qn') }; c.el = b('cell', () => this.buy(i), c.wipe, icon(u, 24), h('span.lb', { text: t('unit.' + u) }), h('i.ct', { text: s.unit(u).cost ?? '' }), c.n); c.el.dataset.u = u; E.buy.append(c.el); return c; });
    E.big = h('div.big'); if (F === 'man') for (const [k, ic, f] of [['board', 'board', 'board'], ['ignite', 'ignite', 'ignite'], ['screen', 'screen', 'screen']]) { E[k] = b('ab', () => I()[f](), icon(ic, 20), h('span.lb', { text: t('hud.' + k) })); E[k].dataset.k = k; E[k].hidden = true; E.big.append(E[k]); }
    E.acts = h('div.acts', { hidden: true }, ACTS.map(a => { const x = b('act', () => I().setAct(a), icon(a, 20), h('span', { text: t('act.' + a) })); x.dataset.a = a; return x; }), b('act.x', () => { I().ring = null; app.sound('cancel'); this.touch(); }, icon('closex', 18))); E.acts.lastChild.setAttribute('aria-label', t('hud.cancel'));
    E.ruler = h('canvas.ruler', { hidden: F !== 'fall' }); E.toast = h('div.toast', { hidden: true }); E.radio = h('div.radio', { hidden: true }); E.goals = h('div.goals'); E.teach = h('div.teach', { hidden: true }); E.fast = h('span', { text: t('hud.fast') }); E.out = h('div.outbar', { hidden: true }, b('sec', () => app.restart(), t('result.again')), b('sec', () => { s.speed = s.speed === 1 ? 4 : 1; txt(E.fast, t(s.speed === 1 ? 'hud.fast' : 'hud.normal')); }, E.fast));
    this.root.replaceChildren(res, h('div.top', null, E.bd, this.num.el, E.note), E.goals, box, h('div.left', null, E.strip, E.all), h('div.right', null, E.big, E.q, E.buy), E.teach, h('div.foot', null, this.ask.el, E.toast, E.acts, E.ruler), E.radio, E.out, s.cfg.mission && this.app.missionNo(s.cfg.mission) === 9 ? stub() : ''); this.root.dataset.f = F; this.root.hidden = false; this.touch(); this.miniT = this.bandT = 0; this.span = 0; this.any = null;
  }
  // ---------------------------------------------------------------- places
  /** The plate under a point, if any: letting go there means "never mind". */
  zoneAt(p) { for (const c of this.root.querySelectorAll('.right button,.left button,.mapbox,.acts,.cm-q')) { if (!c.offsetWidth) continue; const r = this.app.rectOf(c); if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return c; } return null; }
  overMini(p) { const r = this.app.rectOf(this.e.mini); return Math.hypot(p.x - r.x - r.w / 2, p.y - r.y - r.h / 2) < r.w / 2 + 4; }
  overLeft(p) { const r = this.app.rectOf(this.e.strip.parentNode); return this.zoneAt(p) !== null && p.x >= r.x && p.x <= r.x + r.w; }
  stripRect() { return this.order.length ? this.app.rectOf(this.e.strip) : null; }
  cardsBetween(y0, y1) { const lo = Math.min(y0, y1), hi = Math.max(y0, y1); return this.order.filter(id => { const c = this.cards.get(id), r = c && this.app.rectOf(c.el); return r && r.y + r.h > lo && r.y < hi; }); }
  miniWorld(p) { const r = this.app.rectOf(this.e.mini), R = this.s.view.field.r * 1.04; return { x: clamp((p.x - r.x) / r.w * 2 - 1, -1, 1) * R, y: clamp((p.y - r.y) / r.h * 2 - 1, -1, 1) * R }; }
  buy(i) { const c = this.cells[i]; if (c && this.app.input.send({ type: 'buy', unit: c.u }, 'buy')) this.app.know('buy'); }

  // ---------------------------------------------------------------- per frame
  update(now) {
    const s = this.s, v = s.view, E = this.e, me = v.me, I = this.app.input;
    txt(E.money, Math.floor(me.money)); txt(E.inc, '+' + (+me.income).toFixed(1).replace(/\.0$/, '')); txt(E.pow, Math.round(me.power + (me.queue || []).reduce((a, x) => a + (s.unit(x.unit).cost || 0), 0))); txt(E.cap, '/' + me.cap);
    if (now - this.bandT > 60) { this.bandT = now; this.band(v, now); } if (now - this.miniT > 160) { this.miniT = now; this.mini(v); if (s.faction === 'fall') this.ruler(v, I); }
    cls(this.root, 'aiming', !!(I.aim && I.aim.pt && I.main)); cls(this.root, 'wheel', !!(I.aim && I.aim.wheel));
    if (this.dirty || (v.tick !== this.tick && v.tick % 4 === 0)) { this.dirty = false; this.tick = v.tick; this.slow(v, s, me, I, E); }
    if (this.toastTo && now > this.toastTo) { this.toastTo = 0; E.toast.hidden = true; } if (this.card && this.card.until && now > this.card.until) this.closeCard();
  }
  slow(v, s, me, I, E) {
    const M = s.cfg.mission, two = !!M && v.oneWay !== undefined && this.app.missionNo(M) >= 2; this.num.el.hidden = !two; if (two) this.num.update(v, this.app.oneWayDays(v)); this.ask.update(v);
    for (const k of this.riv) { const p = v.players[k.i], c = v.cores.find(c => c.owner === k.i); cls(k.el, 'gone', p.out); sty(k.g, 'width', (c && !p.out ? clamp(c.grip / Math.max(1000, c.gripMax), 0, 1) * 100 : 0).toFixed(0) + '%'); txt(k.n, p.out ? t(p.left ? 'hud.left' : 'hud.gone') : p.mass || 0); }
    const o = v.stars.filter(o => o.state === 'winched' && o.by >= 0 && o.by !== s.me && s.players[o.by]).sort((a, b) => b.mass - a.mass)[0]; this.noteAt = o || null; if (E.note.hidden !== !o) E.note.hidden = !o; if (o) { const f = s.players[o.by].faction; txt(E.note, t('hud.pulling', { f: t('faction.' + f + '.short'), m: o.mass })); sty(E.note, '--fc', s.colours[o.by]); }
    cls(E.cap, 'full', this.cells.length > 0 && Math.min(...this.cells.map(c => s.unit(c.u).cost || 0)) + (me.used ?? me.power) > me.cap); for (const c of this.cells) { const n = me.queue.filter(q => q.unit === c.u).length, f = me.queue[0] && me.queue[0].unit === c.u ? me.queue[0].ticksLeft : null, U = s.unit(c.u); cls(c.el, 'no', !s.can({ type: 'buy', unit: c.u }).ok); cls(c.el, 'on', n > 0); txt(c.n, n > 1 ? n : ''); sty(c.wipe, 'transform', `scaleX(${f === null || f === undefined ? 0 : clamp(1 - f / (U.ticks || U.time || U.build || 200), 0, 1).toFixed(2)})`); }
    const qk = me.queue.map(q => q.unit).join(); if (qk !== this.qk) { this.qk = qk; E.q.replaceChildren(...me.queue.map((q, i) => h('button.qi', { type: 'button', 'aria-label': t('hud.cancel') + ' ' + t('unit.' + q.unit), on: { click: () => this.app.input.send({ type: 'cancel', i }, 'cancel') } }, icon(q.unit, 16), h('i', null, icon('closex', 9))))); }
    if (E.screen) { const F = s.mine().filter(q => q.unit === 'frigate'); E.screen.hidden = !F.some(q => q.state === 'fight' || I.sel.includes(q.id)); cls(E.screen, 'no', !F.some(q => !(q.cd > 0))); E.ignite.hidden = me.pulled.filter(o => o.mass <= 2 && !o.fling).length < 2; if (!E.ignite.hidden) cls(E.ignite, 'no', !s.can({ type: 'ignite', x: 0, y: 0 }).ok); cls(E.ignite, 'aim', !!(I.aim && I.aim.kind === 'ignite')); const one = I.sel.length === 1 && s.squad(I.sel[0]); E.board.hidden = !one || one.unit === 'flagship' || !!one.flag; }
    if (E.acts.hidden === !!I.ring) E.acts.hidden = !I.ring; if (I.ring) for (const b of E.acts.children) cls(b, 'on', b.dataset.a === I.ring.act); const out = !!(me.out && !v.result); if (E.out.hidden === out) E.out.hidden = !out;
    this.strip(s, I); this.goals(s);
  }
  strip(s, I) {
    const L = s.mine().sort((a, b) => (b.unit === 'flagship') - (a.unit === 'flagship') || a.id - b.id), max = Math.max(3, Math.floor((this.app.size().h - 50 - (this.e.all.hidden ? 8 : 54)) / 47)), two = L.length > max, ids = L.map(q => q.id), k = ids.join() + two;
    if (k !== this.sk) { this.sk = k; this.order = ids; for (const id of [...this.cards.keys()]) if (!ids.includes(id)) this.cards.delete(id); cls(this.e.strip, 'two', two); sty(this.e.strip, '--rows', two ? Math.ceil(ids.length / 2) : ids.length || 1); for (const q of L) if (!this.cards.has(q.id)) { const c = { hp: h('u'), st: h('i.st'), ag: h('i.ag') }; c.el = h('button.sq', { type: 'button', 'data-g': 'card', 'data-id': q.id, 'aria-label': t('unit.' + q.unit) }, icon(q.unit, 22), h('span.hp', null, c.hp), c.st, c.ag); this.cards.set(q.id, c); } this.e.strip.replaceChildren(...L.map(q => this.cards.get(q.id).el)); }
    for (const q of L) { const c = this.cards.get(q.id), st = ['winch', 'hook', 'back'].includes(q.state) ? q.state : s.faction === 'man' && q.unit !== 'flagship' ? q.then || '' : ''; sty(c.hp, 'width', Math.round(clamp(q.hp / (q.hpMax || 1), 0, 1) * 100) + '%'); cls(c.el, 'sel', I.sel.includes(q.id)); cls(c.el, 'fight', q.state === 'fight'); if (c.k !== st) { c.k = st; c.st.replaceChildren(...(st ? [icon(st, 13)] : [])); } txt(c.ag, q.eta >= 20 ? Math.round(q.eta / 20) + 's' : ''); }
  }
  goals(s) { const G = s.cfg.mission ? this.app.goalList() : [], k = G.map(g => g.text + g.done).join('|'); if (k === this.gk) return; this.gk = k; this.e.goals.replaceChildren(...G.map(g => h('div' + (g.done ? '.done' : ''), null, icon(g.done ? 'check' : 'go', 13), h('span', { text: g.text })))); }

  /** 总数 and the days left, with their true width. It breathes: the less you know, the wider and slower. Nothing here ever says that the door has closed:
   *  from the first "any time" on, the patch keeps the width and the rhythm it had, since a band that runs out would tell. */
  band(v, now) {
    const E = this.e, S = v.sum, b = band(S), off = !b || this.app.noDoor(); if (E.bd.hidden !== off) E.bd.hidden = off; if (off) return; const r = Math.round; if (b.any) { this.any ||= { ...b, lo: 0, hi: Math.max(20, this.lastHi || b.hi) }; } else { this.any = null; this.lastHi = b.hi; } const B = this.any || b; txt(E.sum, r(S.lo) === r(S.hi) ? r(S.lo) : `${r(S.lo)}–${r(S.hi)}`); txt(E.eta, b.any ? t('sum.any') : `${mmss(b.lo)}–${mmss(b.hi)}`); txt(E.now, t('sum.day', { d: Math.floor(v.day / 10) }));
    const c = fit(E.band); if (!c) return; const { g, W, H } = c, span = this.span ||= Math.max(780, b.hi * 1.05), X = x => 5 + Math.pow(clamp(x / span, 0, 1), 0.8) * (W - 10), y = H / 2, wide = clamp((B.hi - B.lo) / 120, 0.1, 1), br = 0.5 + 0.5 * Math.sin(now / (900 + 1300 * wide));
    g.fillStyle = 'rgba(176,204,255,.28)'; g.fillRect(5, y - 0.5, W - 10, 1); for (let m = 60; m < span; m += 60) { const big = m % 300 === 0; g.fillStyle = `rgba(176,204,255,${big ? 0.5 : 0.25})`; g.fillRect(X(m), y - (big ? 3.5 : 2), 1, big ? 7 : 4); }
    const patch = (lo, hi, a, col) => { const x0 = X(lo) - 3, x1 = Math.max(X(hi) + 3, x0 + 8), f = Math.min(0.42, 7 / (x1 - x0)), G = g.createLinearGradient(x0, 0, x1, 0); G.addColorStop(0, rgba(col, 0)); G.addColorStop(f, rgba(col, a)); G.addColorStop(1 - f, rgba(col, a)); G.addColorStop(1, rgba(col, 0)); g.fillStyle = G; g.beginPath(); g.ellipse((x0 + x1) / 2, y, (x1 - x0) / 2 + br * 3 * wide, 5 + br * 3 * wide, 0, 0, 7); g.fill(); };
    const a = this.app.input.aim, info = a && (a.kind === 'pull' || (a.kind === 'order' && a.star)) && a.info; if (info && !b.any) { const k = info.sooner / 20; patch(Math.max(0, b.lo - k), Math.max(0, b.hi - k), 0.4, COL.rope); } patch(B.lo, B.hi, 0.62 + 0.2 * br, '#ffd9b0'); if (a && a.kind === 'fling' && a.star && !b.any) { const k = laterBy(S, a.star.mass) || 0; patch(b.lo + k, b.hi + k, 0.4, COL.call); } g.fillStyle = COL.paper; g.fillRect(4, y - 7, 2, 14);
  }
  mini(v) {
    const c = this.e.mini, g = c.getContext('2d'), n = c.width, R = v.field.r * 1.04, X = x => (x / R + 1) * n / 2, s = this.s; g.clearRect(0, 0, n, n); g.fillStyle = 'rgba(5,8,15,.72)'; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 2, 0, 7); g.fill(); g.save(); g.clip();
    g.fillStyle = 'rgba(150,180,235,.1)'; for (const o of v.sight || []) { g.beginPath(); g.arc(X(o.x), X(o.y), o.r / R * n / 2, 0, 7); g.fill(); } const L = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, 26); L.addColorStop(0, 'rgba(255,170,110,1)'); L.addColorStop(0.2, 'rgba(255,110,60,.7)'); L.addColorStop(1, 'rgba(255,80,40,0)'); g.fillStyle = L; g.fillRect(0, 0, n, n);
    for (const o of v.stars) if (o.state === 'free' || o.state === 'winched') { g.fillStyle = o.by >= 0 && s.players[o.by] ? s.colours[o.by] : '#93a0b6'; g.beginPath(); g.arc(X(o.x), X(o.y), 1.6 + o.mass * 0.38, 0, 7); g.fill(); }
    for (const o of v.cores) if (!o.out) { g.strokeStyle = s.colours[o.owner] || FCOL.none; g.lineWidth = 3; g.beginPath(); g.arc(X(o.x), X(o.y), 7, 0, 7); g.stroke(); } for (const o of v.orders || []) { const k = clamp((v.tick - o.t0) / Math.max(1, o.t1 - o.t0), 0, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(o.x0 + (o.x1 - o.x0) * k), X(o.y0 + (o.y1 - o.y0) * k), 1.8, 0, 7); g.fill(); }
    for (const q of v.squads) { const own = s.own(q), x = X(q.x), y = X(q.y), r = own ? 3.6 : 4.4; g.globalAlpha = q.visible === false ? 0.4 : 1; g.fillStyle = s.colours[q.owner] || FCOL.stray; g.beginPath(); if (own) g.rect(x - r, y - r, r * 2, r * 2); else { g.moveTo(x, y - r - 1); g.lineTo(x + r + 1, y); g.lineTo(x, y + r + 1); g.lineTo(x - r - 1, y); } g.fill(); } g.globalAlpha = 1; g.fillStyle = '#fff'; for (const o of v.flying || []) g.fillRect(X(o.x) - 2, X(o.y) - 2, 4, 4);
    const am = this.app.input.aim; if (am && am.mini && am.world) { const x = X(am.world.x), y = X(am.world.y); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, 7); g.moveTo(x - 15, y); g.lineTo(x + 15, y); g.moveTo(x, y - 15); g.lineTo(x, y + 15); g.stroke(); }
    const st = this.app.size(), P = [[0, 0], [st.w, 0], [st.w, st.h], [0, st.h]].map(([x, y]) => this.app.r.screenToWorld(x, y)); g.strokeStyle = 'rgba(238,243,251,.75)'; g.lineWidth = 1.6; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(X(p.x), X(p.y)) : g.moveTo(X(p.x), X(p.y)))); g.closePath(); g.stroke(); g.restore(); g.strokeStyle = rgba(FCOL[s.faction], 0.7); g.lineWidth = 2; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 2, 0, 7); g.stroke();
  }
  /** 12 seconds of landings. The hand holds a new mark over it; what can still be made to land together lights up. */
  ruler(v, I) {
    const c = fit(this.e.ruler); if (!c) return; const { g, W, H } = c, X = k => 12 + clamp(k / 240, 0, 1) * (W - 24), M = FCOL.fall, y = H - 15, a = I.aim && I.aim.kind === 'throw' && I.aim.shot ? I.aim : null, all = I.marks();
    g.font = `500 11px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i <= 12; i++) { const big = i % 2 === 0; g.fillStyle = 'rgba(200,196,255,.5)'; g.fillRect(X(i * 20), y - (big ? 6 : 3), 1, big ? 6 : 3); if (big) { g.fillStyle = 'rgba(214,212,250,.8)'; g.fillText(i, X(i * 20), y + 8); } } g.fillStyle = 'rgba(200,196,255,.5)'; g.fillRect(12, y, W - 24, 1);
    if (a) { g.fillStyle = rgba(M, 0.24); g.fillRect(X(a.window[0]), y - 20, Math.max(2, X(a.window[1]) - X(a.window[0])), 20); }
    const mark = (k, col, big) => { const x = X(k), w = big ? 7 : 5; g.fillStyle = col; g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x - w, y - w * 2); g.lineTo(x + w, y - w * 2); g.fill(); g.fillRect(x - 0.75, y - 24, 1.5, 24); }; for (const m of all) mark(m.at - v.tick, M); if (a) mark(a.at - v.tick, a.met ? '#fff' : '#ffe2b8', true);
    if (!a && !all.length) { g.fillStyle = 'rgba(214,212,250,.75)'; g.font = `500 12px ${FONT}`; g.fillText(t('hud.ruler'), W / 2, 10); }
  }

  // ---------------------------------------------------------------- words
  toast(s) { const E = this.e.toast; E.textContent = s; E.hidden = false; E.style.animation = 'none'; void E.offsetWidth; E.style.animation = ''; this.toastTo = performance.now() + 2200; }
  radio(who, text, letter) { const E = this.e.radio; E.hidden = !text; if (letter && text) { E.replaceChildren(letterStrip(text)); this.app.screens.call('letter', { day: Math.floor(this.s.view.day / 10) }); } else if (text) E.replaceChildren(who ? h('b', { text: who }) : '', h('span', { text })); }
  teach(text) { const E = this.e.teach; if (this.tt === text) return; this.tt = text; E.hidden = !text; if (text) { E.textContent = text; E.style.animation = 'none'; void E.offsetWidth; E.style.animation = ''; } }
  tip(text, ms) { if (!text) { if (this.card && this.card.tip) this.card.until = performance.now() + ms; return; } this.openCard([h('p', { text })]); this.card.tip = true; }
  /** A small plate beside what was tapped; closes by itself. */
  openCard(kids, pt, ms) { this.closeCard(); const e = h('div.card', null, kids.filter(Boolean)); this.root.append(e); const st = this.app.size(), w = e.offsetWidth, hh = e.offsetHeight, x = pt ? clamp(pt.x + (pt.x > st.w / 2 ? -w - 34 : 34), 100, st.w - w - 170) : (st.w - w) / 2, y = pt ? clamp(pt.y - hh / 2, 58, Math.max(58, st.h - hh - 10)) : 64; e.style.left = x + 'px'; e.style.top = y + 'px'; this.card = { e, until: ms ? performance.now() + ms : 0 }; }
  closeCard() { if (this.card) { this.card.e.remove(); this.card = null; } }
  starCard(id, pt) {
    const s = this.s, o = s.star(id); if (!o) return; const i = s.pullInfo(id), c = s.can({ type: 'winch', star: id }), rope = o.state === 'winched', mine = rope && o.by === s.me, foe = rope && !mine && s.players[o.by], K = [h('h3', { text: `${t('star.' + o.kind)}  ${o.mass}` }), o.stale && h('p.d', { text: t('hud.stale') })];
    if (mine || foe) K.push(h('p', { text: mine ? t('hud.mineRope') : t('hud.pulling', { f: t('faction.' + foe.faction + '.short'), m: o.mass }) }));
    else if (i) { K.push(h('p.big', { text: `${t('lever.now', { n: i.now })}　${t('lever.per', { n: +(+i.perSec).toFixed(1) })}` }), this.app.overlay.sooner(i) && h('p.big', { text: this.app.overlay.sooner(i) }), h('p.d', { text: t('lever.cost', { n: i.cost, s: Math.round(i.ticks / 20) }) })); if (s.live) K.push(h('button.go' + (c.ok ? '' : '.no'), { type: 'button', on: { click: () => { if (this.app.input.send({ type: 'winch', star: id }, 'buy')) { this.app.know('winch'); this.closeCard(); } } } }, c.ok ? t('lever.do') : t('reason.' + c.reason))); } this.openCard(K, pt, 9000);
  }
  foeCard(q, pt) { const s = this.s, p = s.players[q.owner], U = s.unit(q.unit); this.openCard([h('h3', { text: `${t('faction.' + (p ? p.faction : 'stray') + '.short')} · ${t('unit.' + q.unit)}` }), h('p', { text: t('cls.' + (U.cls || 'special')) }), q.age >= 20 && h('p.d', { text: t('hud.old', { s: Math.round(q.age / 20) }) })], pt, 4000); }
  coreCard(c, pt) { const s = this.s, p = s.players[c.owner], P = s.view.players[c.owner], mine = c.owner === s.me; this.openCard([h('h3', { text: t(mine ? 'hud.coreMine' : 'hud.coreOf', { f: p ? t('faction.' + p.faction + '.short') : '' }) }), h('p', { text: t('hud.grip', { a: Math.round(c.grip), b: Math.round(c.gripMax) }) }), h('p', { text: t('hud.massOf', { m: P ? P.mass : 0 }) }), h('p.d', { text: t(mine ? (s.view.canLeave ? 'hud.coreHoldLeave' : 'hud.coreHold') : 'hud.coreHook') })], pt, 6000); }
  sumCard() { const s = this.s, v = s.view; this.openCard([h('h3', { text: t('sum.rule') }), h('p', { text: t('sum.why') }), h('div.mls', null, s.players.map((p, i) => h('span', { style: `--fc:${s.colours[i]}` }, h('b', { text: t('faction.' + p.faction + '.short') }), h('i', { text: v.players[i].out ? '–' : v.players[i].mass || 0 })))), h('p.d', { text: t('sum.sooner', { t: mmss(Math.max(0, v.me.sooner || 0) / 20) }) })], null, 9000); this.app.sound('open'); }
}
