import { t, has, getLang } from './i18n.js';
import { h, icon, txt, cls, sty } from './dom.js';
import { COL, FCOL, FONT } from './theme.js';
import { mmss } from './geom.js';
import { strikesOf } from './overlay.js';
import { path2d } from './icons.js';
import { six } from './screens.js';
import { beaconOffer } from './offer.js';
const C = 256, STANCES = ['hold', 'skirmish', 'preserve'];
const FIC = { earlyTide: 'tide', fallBack: 'fallback', burnDown: 'burn', sacrifice: 'sacrifice', sling: 'sling', overload: 'overload' };

export class Hud {
  constructor(app, root) {
    this.app = app; this.root = root; root.className = ''; for (const k of Object.keys(root)) if (k.startsWith('_c')) delete root[k]; this.order = [null, null, null, null, null]; this.card = null; this.drawerOpen = false; this.dirty = true; this.last = 0; this.build();
  }
  get s() { return this.app.session; } get inp() { return this.app.input; }
  touch() { this.dirty = true; }
  /** Badge number 1..5 of a squad; numbers stay with a squad for its whole life. */
  name(id) { if (!this.no(id)) this.assign(); const q = this.s.squad(id), n = this.s.nameOf(q) || this.s.names.get(id); if (n) this.s.names.set(id, n); return n || t('hud.squadN', { n: this.no(id) || '' }).trim(); }
  no(id) { return this.order.indexOf(id) + 1 || this.lastNo?.get(id) || 0; }

  build() {
    const s = this.s, r = this.root, D = s.data; r.textContent = ''; const btn = (c, ic, key, on, data) => { const b = h('button.' + c, { type: 'button', data, on: on && { click: on } }, icon(ic), h('span.lb', { text: t(key) })); b.setAttribute('aria-label', t(key)); return b; };
    const e = this.e = {};
    // resources
    e.res = h('div.res', null, h('div.rw', null, icon('lumen', 18), e.money = h('b'), e.inc = h('i')), h('div.rw', { title: t('hud.force') }, icon('army', 18), e.pow = h('b'), e.cap = h('i')));
    // timetable
    e.time = h('div.time', null, e.tt = h('canvas.tt'), e.clock = h('b.clock'), e.phase = h('span.phase'));
    e.alert = h('button.alert', { type: 'button', on: { click: () => this.alertTap() } }, e.alertT = h('span')); e.steady = h('button.steady', { type: 'button', on: { click: () => this.steady(this.steadyId) } }, icon('steady', 20), h('span', { text: t('hud.steady') }));
    e.cores = h('div.cores', { hidden: true }, e.coreA = h('span'), e.gateN = h('span.gn'), e.coreB = h('span')); e.top = h('div.top', null, e.time, e.cores, e.timer0 = h('div.tm'), e.tip = h('div.tip', { hidden: true }), h('div.alerts', null, e.alert, e.steady, e.beaconA = this.beaconBtn()));
    // map
    e.pause = h('button.pausebtn', { type: 'button', 'aria-label': t('hud.pause'), on: { click: () => this.app.togglePause() } }, icon('pause'));
    e.mini = h('canvas.mini', { data: { g: 'mini' }, 'aria-label': t('hud.map') });
    e.right = h('div.mapbox', null, e.pause, e.mini); e.goals = h('div.goals', { hidden: true });
    // squads
    e.squads = h('div.squads', { data: { home: 1 } }); this.rows = [];
    for (let i = 0; i < 5; i++) {
      const R = {}; R.sq = h('button.sq', { type: 'button', data: { g: 'squad' } }, R.ic = h('span.ic'), R.n = h('span.no', { text: i + 1 }), R.nm = h('span.nm'), R.hp = h('span.hp', null, R.hpi = h('i')), R.lv = h('span.lv'), R.tag = h('span.tag'), R.fl = h('span.fl'), h('span.pen', null, icon('flag', 13)));
      R.st = h('button.st', { type: 'button', on: { click: () => this.cycleStance(this.order[i]) } }, R.stI = h('span'), R.stT = h('span.lb'));
      R.plus = h('button.plus', { type: 'button', 'aria-label': t('drawer.newSquad'), on: { click: () => { const r = (this.resv || []).find(x => x.slot === i), d = (this.dead || [])[i]; if (r) return this.toast(r.reborn ? t('hud.reborn', { s: r.s }) : `${t('unit.' + r.unit)} ${t('hud.lostShort', { s: r.s })}`); if (d && !this.gate.buy) return this.toast(`${d.name || t('unit.' + d.unit)} ${t('hud.gone')}`); this.toggleDrawer(true, 'squads'); } } }, icon('plus'));
      R.row = h('div.row', null, R.sq, R.st, R.plus); this.rows.push(R); e.squads.append(R.row);
    }
    e.all = h('button.sq.all', { type: 'button', data: { g: 'all' } }, icon('army', 20), h('span.nm2', { text: t('hud.all') })); e.all.setAttribute('aria-label', t('hud.all')); e.squads.append(h('div.row.rall', null, e.all)); e.beaconW = this.beaconBtn(); e.beaconW.classList.add('world');
    // actions
    const ab = (slot, ic, key) => { const b = h('button.ab', { type: 'button', data: { g: 'abil', slot, on: 1 } }, h('span.wipe'), icon(ic), h('span.lb', { text: t(key) }), h('span.cd')); b.setAttribute('aria-label', t(key)); return b; };
    const F = (D.FACTION_ABILITIES && D.FACTION_ABILITIES[s.faction]) || [];
    e.scout = ab('scout', 'scout', 'hud.scout'); e.strike = ab('strike', 'strike', 'hud.strike');
    e.f0 = ab('f0', FIC[F[0]?.id] || 'ability', F[0] ? 'ability.' + F[0].id : 'hud.close'); e.f1 = ab('f1', FIC[F[1]?.id] || 'ability', F[1] ? 'ability.' + F[1].id : 'hud.close');
    e.retreat = btn('retreat', 'retreat', 'hud.retreat', () => this.inp.retreat()); e.unit = ab('unit', 'ability', 'hud.close');
    e.acts = h('div.acts', { data: { abil: 1 } }, e.scout, e.strike, e.f0, e.f1, e.retreat, e.unit);
    // bottom
    e.lanes = h('div.lanes', { role: 'radiogroup' }); this.laneB = {}; for (const l of ['army', 'expand', 'tech']) { const b = h('button.lane', { type: 'button', role: 'radio', on: { click: () => this.lane(l) } }, icon(l, 20), h('span.lb', { text: t('hud.' + l) }), h('span.pc')); this.laneB[l] = b; e.lanes.append(b); }
    e.slow = h('button.slow', { type: 'button', on: { click: () => this.toggleSlow() } }, h('span.bar', null, e.fbar = h('i')), icon('slow', 20), h('span.lb', { text: t('hud.slow') }));
    e.tide = s.faction === 'ebb' ? btn('tideb', 'tide', 'hud.tideOrder', () => this.toggleTide()) : null;
    const O = s.game.options || {}; this.gate = { tech: O.tech !== false, buy: O.units5 !== false, strike: O.strike !== false }; if (!this.gate.strike) e.strike.style.visibility = 'hidden'; if (!this.gate.tech) this.laneB.tech.hidden = true; if (!this.gate.tech && !this.gate.buy) e.lanes.hidden = true;
    e.build = btn('buildb', 'build', 'hud.build', () => this.toggleDrawer(undefined, 'squads')); if (!this.gate.tech && !this.gate.buy) e.build.hidden = true;
    e.flag = O.light === false ? null : h('button.flagb', { type: 'button', data: { g: 'abil', slot: 'flag', on: 1 } }, icon('flag', 20), h('span.lb', { text: t('hud.flag') })); if (e.flag) e.flag.setAttribute('aria-label', t('hud.flag'));
    e.bottom = h('div.bottom', null, e.build, e.lanes, e.slow, e.tide, e.flag); e.six = h('div.sixbox', { hidden: true });
    // a first mission shows only what it teaches; a mission can name its own set in `hud`, and bring more in with flags
    this.ctl = { scout: e.scout, strike: e.strike, f0: e.f0, f1: e.f1, unit: e.unit, slow: e.slow, tide: e.tide, build: e.build, lanes: e.lanes, flag: e.flag, retreat: e.retreat }; this.off = new Set(); this.noStance = false;
    const M = s.cfg.mission, only = M && (M.hud || (this.app.simple ? ['f0', 'unit', 'slow'] : null)); if (only) for (const k of [...Object.keys(this.ctl), 'stance']) if (k !== 'retreat' && !only.includes(k) && !s.flags['hud_' + k]) { this.off.add(k); this.show(k, false); }
    if (M && (M.hide || M.peace)) for (const k of [...(M.hide || []), ...(M.peace ? ['res', 'time'] : [])]) { const el = { res: e.res, time: e.time, mini: e.mini, retreat: e.retreat }[k]; if (el) el.style.visibility = 'hidden'; }
    this.noBuy = !!M && !this.gate.buy && !this.gate.tech && !(M.hud || []).includes('build'); if (this.noBuy || (M && this.off.has('build') && this.gate.buy)) e.res.hidden = true; this.plainHud = !!M;
    e.undo = h('button.undo', { type: 'button', hidden: true, on: { pointerdown: ev => { ev.stopPropagation(); this.inp.undo(); }, click: () => this.inp.undo() } }, icon('undo', 20), h('span', { text: t('hud.undo') }));
    e.drawer = h('div.drawer', { hidden: true }); e.cardBox = h('div.card', { hidden: true }); e.hint = h('div.hint', { hidden: true }, e.hintN = h('i'), e.hintT = h('span')); e.toast = h('div.toast', { hidden: true }); e.radio = h('div.radio', { hidden: true }); e.timer = h('div.timer', { hidden: true }); e.ask = h('div.ask', { hidden: true }); this._tl = false; this._ask = null; this._gk = null; this._co = null; this._gn = false; e.drawer.addEventListener('pointerdown', () => { this.hold = performance.now() + 4000; }, true); for (const n of ['pointerup', 'pointercancel']) e.drawer.addEventListener(n, () => { this.hold = performance.now() + 60; }, true); this.newbies();
    for (const [el, k] of [[e.unit, 'Q'], [e.f0, 'E'], [e.f1, 'R'], [e.strike, 'F'], [e.scout, 'C'], [e.retreat, 'X'], [e.build, 'B'], [e.slow, 'Space'], [e.tide, 'T'], [e.flag, 'V'], [this.laneB.army, '6'], [this.laneB.expand, '7'], [this.laneB.tech, '8']]) if (el) el.dataset.key = k;
    r.append(e.res, e.top, e.right, e.goals, e.squads, e.acts, e.bottom, e.beaconW, e.six, e.drawer, e.cardBox, e.ask, e.hint, e.radio, e.toast, e.undo); this._six = null; if (this.app.press) r.append(this.app.press.veil, this.app.press.el); e.timer0.replaceWith(e.timer); this.lastNo ||= new Map(); this.miniBase = null; this.dirty = true; this.rects = null; this.drawerOpen = false; this.card = null;
  }

  // ---------------------------------------------------------------- state
  /** Rows never move. A squad keeps its row; a dead one stays there, grey, until its successor takes that very row. */
  assign() {
    const s = this.s, mine = s.mine(), D = this.dead ||= [null, null, null, null, null], V = this.resv ||= [];
    for (let i = 0; i < 5; i++) { const id = this.order[i]; if (id === null) continue; const q = mine.find(x => x.id === id); if (q) { D[i] = null; (this.kin ||= {})[id] = { unit: q.unit, name: s.nameOf(q), side: q.side }; } else { D[i] = { id, ...(this.kin || {})[id], at: s.view.tick }; this.order[i] = null; } }
    const free = unit => { const taken = i => this.order[i] !== null || V.some(r => r.slot === i); let k = D.findIndex((d, i) => d && d.unit === unit && !taken(i)); if (k < 0) k = D.findIndex((d, i) => !d && !taken(i)); if (k < 0) { let t = 1e12; D.forEach((d, i) => { if (d && !taken(i) && d.at < t) { t = d.at; k = i; } }); } return k; };
    for (const q of mine) if (!this.order.includes(q.id)) { const r = V.findIndex(x => x.unit === q.unit); let i; if (r >= 0) { i = V[r].slot; V.splice(r, 1); } else i = free(q.unit); if (i < 0) i = this.order.indexOf(null); if (i >= 0) { this.order[i] = q.id; D[i] = null; } }
    // what is on its way: training, and for the Reef everything that died
    const want = []; let sum = 0; const R = s.view.me.rebuild; for (const r of (R && R.list) || []) { const U = s.unit(r.unit), L = s.data.LEVEL, c = (U.power || 100) * ((L && L.power[(r.level || 1) - 1]) || 100) / 100 / ((U.n || [])[(r.level || 1) - 1] || r.need || 1); sum += (r.need - r.n) * c / Math.max(0.1, R.rate); want.push({ unit: r.unit, reborn: true, s: Math.max(1, Math.ceil(r.ticksLeft !== undefined ? r.ticksLeft / 20 : sum)) }); }
    for (const x of s.view.me.training || []) want.push({ unit: x.unit, s: Math.ceil(x.ticksLeft / 20) });
    const left = V.slice(); V.length = 0; for (const w of want) { const k = left.findIndex(r => r.unit === w.unit && r.reborn === w.reborn); if (k >= 0) V.push({ ...left.splice(k, 1)[0], ...w }); else V.push({ ...w, slot: -1 }); } for (const r of V) if (r.slot < 0) { r.slot = -2; const k = free(r.unit); r.slot = k; }
    this.order.forEach((id, i) => { if (id !== null) this.lastNo.set(id, i + 1); });
  }
  cdOf(slot) {
    const s = this.s, m = s.view.me; const T = (o, tot) => (!o ? { cd: 0, tot: 1, none: true } : { cd: o.cd || 0, tot: o.cdMax || o.total || tot || 1, charges: o.charges, off: o.ready === false && !(o.cd > 0) });
    if (slot === 'strike') { const o = m.strike || {}, D = s.data.STRIKE || {}; let cd = o.cd ?? 0; if (!cd && D.open && s.view.tick < D.open && o.ready === false) cd = D.open - s.view.tick; return { cd, tot: o.cdMax || D.cd || 2400, off: o.ready === false && !cd }; }
    if (slot === 'scout') { const o = m.scout; return o ? { cd: o.cd || o.respawn || 0, tot: (s.data.SCOUT || {}).respawn || 800 } : { cd: 0, tot: 1 }; }
    if (slot === 'unit') { const q = this.inp.sel !== null && s.squad(this.inp.sel); if (!q) return { cd: 0, tot: 1, none: true }; const A = (s.data.ABILITIES || {})[s.unit(q.unit).ability] || {}; return { cd: q.cd || 0, tot: A.cd || 300, off: false }; }
    const i = slot === 'f1' ? 1 : 0, A = ((s.data.FACTION_ABILITIES || {})[s.faction] || [])[i] || {}; return T((m.abilities || [])[i], A.cd);
  }
  ready(slot) { const c = this.cdOf(slot); return !c.none && !(c.cd > 0) && !c.off && c.charges !== 0; }
  pickupFor(q) { const s = this.s; if (!q || s.unit(q.unit).transport || s.aboard(q)) return null; let b = null, bd = 9 * C; for (const o of s.mine()) if (s.unit(o.unit).transport && !o.cargo) { const d = Math.hypot(o.x - q.x, o.y - q.y); if (d < bd) { bd = d; b = o; } } if (!b) return null; const core = s.view.structures.find(k => k.kind === 'core' && k.owner === s.me); return core && Math.hypot(core.x - q.x, core.y - q.y) < 16 * C ? null : b; }

  update(now) {
    if (!this.dirty && now - this.last < 100) return; this.last = now; this.dirty = false;
    const s = this.s, v = s.view, m = v.me, e = this.e; this.assign();
    const money = Math.floor(m.money); txt(e.money, money); const inc = m.income ?? 0; txt(e.inc, t('hud.perSec', { n: Math.round(inc * 10) / 10 })); txt(e.pow, Math.round(m.power)); txt(e.cap, '/' + Math.round(m.cap)); cls(e.pow, 'full', m.power >= m.cap - 5);
    txt(e.clock, mmss(v.tick / 20)); txt(e.phase, t('hud.' + v.tide.phase)); cls(e.time, 'flood', v.tide.phase === 'flood'); cls(e.time, 'calm', v.tide.ticksLeft > 6000 || !!s.cfg.mission && v.tide.live === false); if (this.plainHud && e.time._h !== e.time._ccalm) { e.time._h = e.time._ccalm; e.time.hidden = !!e.time._ccalm; }
    this.order.forEach((id, i) => this.row(this.rows[i], id === null ? null : s.squad(id), i));
    { const n = this.order.filter(x => x !== null).length; cls(e.all.parentNode, 'gone', n < 2); cls(e.all, 'sel', this.inp.whole); cls(e.all, 'armed', this.inp.whole && this.inp.armed); cls(this.root, 'five', true); }
    this.ab(e.strike, 'strike'); this.ab(e.scout, 'scout'); this.ab(e.f0, 'f0'); this.ab(e.f1, 'f1');
    const q = this.inp.sel !== null ? s.squad(this.inp.sel) : null; cls(e.acts, 'nosel', !q); this.ab(e.unit, 'unit');
    const an = q ? s.unit(q.unit).ability : null; txt(e.unit.querySelector('.lb'), an ? t('ability.' + an) : t('hud.empty')); cls(e.unit, 'ghost', !an);
    const pk = this.pickupFor(q); if (pk !== this._pk) { this._pk = pk; e.retreat.replaceChildren(icon(pk ? 'pickup' : 'retreat'), h('span.lb', { text: t(pk ? 'hud.pickup' : 'hud.retreat') })); cls(e.retreat, 'pick', !!pk); }
    const lane = m.priority || (m.lanes && (typeof m.lanes === 'string' ? m.lanes : m.lanes.priority || m.lanes.chosen)) || m.lane || (m.lanes && ['army', 'expand', 'tech'].reduce((a, b) => (laneShare(m, b) > laneShare(m, a) ? b : a)));
    this.curLane = lane; for (const l in this.laneB) { const b = this.laneB[l]; cls(b, 'on', l === lane); if (b._a !== (l === lane)) { b._a = l === lane; b.setAttribute('aria-checked', b._a); b.setAttribute('aria-label', t('hud.' + l)); } const pot = m.purse && m.purse[l]; txt(b.querySelector('.pc'), pot !== undefined ? Math.floor(pot) : l === lane ? '70%' : '15%'); }
    sty(e.fbar, 'width', Math.round(s.focusNow * 100) + '%'); cls(e.slow, 'on', s.slow); cls(e.slow, 'low', s.focusNow < 0.12);
    this.cores(v); this.goals(v); this.flag(v); this.sixth(); this.reveal();
    if (e.tide) cls(e.tide, 'on', this.inp.tide);
    if (this.undoUntil && now > this.undoUntil) this.showUndo(null);
    if (this.toastUntil && now > this.toastUntil) { e.toast.hidden = true; this.toastUntil = 0; }
    if (this.card && (now > this.cardUntil || this.cardOf && this.sig(this.cardOf) !== this.cardSig)) this.closeCard(); if (this.drawerOpen) this.drawDrawer(); this.mini(); this.timetable();
  }
  row(R, q, i) {
    const s = this.s, rs = q ? null : (this.resv || []).find(r => r.slot === i), dd = !q && !rs ? (this.dead || [])[i] : null, open = !q && !rs && this.gate.buy && !this.app.simple && this.off.has('build') === false; cls(R.row, 'none', !q); cls(R.row, 'off', !q && !rs && !dd && !open);
    const tk = rs ? rs.unit + rs.s + !!rs.reborn : dd ? 'dead' + dd.id + open : ''; if (R.tk !== tk) { R.tk = tk; cls(R.plus, 'busy', !!rs); cls(R.plus, 'dead', !!dd); R.plus.replaceChildren(icon(rs ? s.roleIcon(rs.unit) : dd ? (open ? 'plus' : s.roleIcon(dd.unit)) : 'plus'), rs ? h('span.eta', { text: rs.reborn ? t('hud.reborn', { s: rs.s }) : t('hud.lostShort', { s: rs.s }) }) : dd ? h('span.eta', { text: (dd.name ? dd.name + ' ' : '') + t('hud.gone') }) : ''); }
    if (!q) { R.sq.dataset.id = ''; R.id = null; return; }
    if (R.id !== q.id || R.unit !== q.unit) { R.id = q.id; R.unit = q.unit; R.sq.dataset.id = q.id; R.ic.replaceChildren(icon(s.roleIcon(q.unit), 28)); R.sq.setAttribute('aria-label', `${i + 1} ${t('unit.' + q.unit)}`); }
    const v0 = s.view.me.flag || {}; const inG = this.inp.sel === q.id || !!this.inp.group && this.inp.group.includes(q.id); cls(R.sq, 'sel', inG); cls(R.sq, 'armed', inG && this.inp.armed); const nm = s.nameOf(q); txt(R.nm, nm); cls(R.sq, 'named', !!nm); cls(R.nm, 'long', nm.length > 8); if (nm) s.names.set(q.id, nm); cls(R.sq, 'lost', !q.linked); cls(R.sq, 'shaken', !!q.shaking); cls(R.sq, 'rout', q.morale === 'rout'); cls(R.sq, 'asleep', !!q.asleep); sty(R.sq, '--mine', q.side && q.side !== s.faction && FCOL[q.side] ? FCOL[q.side] : 'inherit');
    const p = Math.max(0, Math.min(1, q.hpMax ? q.hp / q.hpMax : q.n / q.max)); sty(R.hpi, 'width', Math.round(p * 100) + '%'); cls(R.hp, 'low', p < 0.35); txt(R.lv, q.level > 1 ? '▪'.repeat(q.level - 1) : '');
    cls(R.sq, 'flagged', q.flag || (v0.squad === q.id && !v0.movingUntil)); cls(R.sq, 'boarding', v0.movingUntil && v0.to === q.id); const fl = q.linked && s.flight(q.id), ls = fl ? Math.ceil((fl.t1 - s.view.tick) / 20) : 0; cls(R.tag, 'lt', ls > 0);
    const wt = q.asleep && (q.pending > 0 || (s.view.orders || []).some(o => o.squad === q.id)); cls(R.tag, 'lt', !!wt || ls > 0);
    txt(R.tag, wt ? t('hud.waking') : ls > 0 ? t('hud.light', { s: ls }) : q.asleep ? t('hud.asleep') : q.claiming && !s.renamed ? t('hud.claiming') : q.courier ? t('hud.boat', { s: Math.max(1, Math.ceil((q.courier.t1 - s.view.tick) / 20)) }) : !q.linked ? t('hud.lostShort', { s: Math.round(q.lostTicks / 20) }) : q.morale === 'rout' ? t('hud.rout') : q.morale === 'shaken' ? t('hud.shaken') : ''); const flag = q.landCast ? 'ability' : q.cargo || q.miners ? 'pickup' : q.tideOrder ? 'tide' : ''; if (R.flag !== flag) { R.flag = flag; R.fl.replaceChildren(...(flag ? [icon(flag, 14)] : [])); }
    const plain = s.game.options && s.game.options.units === 'plain'; cls(R.st, 'hide', plain || this.noStance); if (R.stance !== q.stance || R.stLang !== t('stance.hold')) { R.stance = q.stance; R.stLang = t('stance.hold'); const st = STANCES.includes(q.stance) ? q.stance : 'skirmish'; R.stI.replaceChildren(icon(st, 20)); txt(R.stT, t('stance.' + st)); R.st.setAttribute('aria-label', t('stance.' + st)); }
  }
  ab(b, slot) {
    const c = this.cdOf(slot), k = Math.ceil((c.cd || 0) / 20), on = this.ready(slot); cls(b, 'wait', !on); const lbl = c.cd > 0 ? (k > 99 ? mmss(k) : k) : c.charges !== undefined && c.charges !== null ? '×' + c.charges : ''; const cd = b.querySelector('.cd'); txt(cd, lbl); cls(cd, 'ch', !(c.cd > 0)); sty(b.querySelector('.wipe'), 'transform', `scaleY(${c.cd > 0 ? Math.min(1, c.cd / c.tot).toFixed(2) : 0})`);
    const a = this.inp.aim; cls(b, 'aiming', !!(a && a.armed && a.src === slot));
  }

  /** Core health appears once either core has been hurt. */
  cores(v) {
    const c = v.me.core, f = v.structures.find(k => k.kind === 'core' && k.owner !== this.s.me), a = c ? Math.ceil(c.hp / c.hpMax * 100) : 100, b = f ? Math.ceil(f.hp / f.hpMax * 100) : 100, on = a < 100 || b < 100 || !!this._gn; if (this._co !== on) { this._co = on; this.e.cores.hidden = !on; }
    { const E = v.end, S = this.s, n = [0, 0]; let g = ''; if (E && E.on) { for (const k of v.structures) if (k.kind === 'gate' && k.owner >= 0) n[k.owner]++; g = t('hud.gates', { a: n[S.me], b: n[1 - S.me] }); } txt(this.e.gateN, g); if (g && !this._gn) { this._gn = true; this.e.cores.hidden = false; this._co = true; } }
    if (on || this._gn) { const by = o => { const x = this.app.coreBy(o); return x ? ' · ' + x : ''; }; txt(this.e.coreA, `${t('hud.core')} ${a}%${by(this.s.me)}`); cls(this.e.coreA, 'low', a < 50); txt(this.e.coreB, `${t('hud.foeCore')} ${b}%${by(1 - this.s.me)}`); }
  }
  /** Where you are. The button says it in words, the pennant on a squad shows it. */
  flag(v) {
    const b = this.e.flag, f = v.me.flag; if (!b) return; if (!f || f.on === false) { b.hidden = true; return; } const T = v.tick, down = f.silentUntil > T, mv = f.movingUntil > T, a = this.inp.aim;
    txt(b.querySelector('.lb'), down ? t('hud.flagDown', { s: Math.ceil((f.silentUntil - T) / 20) }) : mv ? t('hud.flagMove', { s: Math.ceil((f.movingUntil - T) / 20) }) : f.squad ? t('hud.flagSquad', { n: getLang() === 'zh' ? this.name(f.squad) : this.no(f.squad) }) : t('hud.flagCore')); cls(b, 'down2', down); cls(b, 'moving', mv); cls(b, 'aiming', !!(a && a.kind === 'flag')); cls(this.root, 'flagaim', !!(a && a.kind === 'flag'));
  }
  /** The corner. Grey through every mission until someone answers. */
  sixth() {
    const M = this.s.cfg.mission; let st = ''; if (M) { const F = this.s.flags, i = this.app.missions().indexOf(M); st = F.six || M.six || (M.six === undefined && i > 0 ? 'grey' : ''); if (st === 1 || !['grey', 'lit', 'rest'].includes(st)) st = st === 1 ? 'grey' : ''; }
    if (this._six === st) return; const was = this._six; this._six = st; this.e.six.hidden = !st; if (st) { if (this.e.six.firstChild && was) { this.e.six.firstChild.className = 'six ' + st; this.e.six.querySelector('.od').textContent = t(st === 'rest' ? 'hud.orderRest' : 'hud.orderHold'); } else this.e.six.replaceChildren(six(st)); }
  }
  /** A teaching mission brings controls in one at a time: flag hud_<name>. */
  reveal() { const F = this.s.flags; for (const k of this.off) if (F['hud_' + k]) { this.off.delete(k); this.present(k); this.introAt = performance.now() + 9000; return; } }
  show(k, on) { if (k === 'stance') { this.noStance = !on; return; } const el = this.ctl[k]; if (!el) return; if (el.classList.contains('ab') || k === 'retreat') el.style.visibility = on ? '' : 'hidden'; else el.hidden = !on; }
  /** A choice the story puts to the player: two or three answers, no clock. */
  ask(v) {
    const A = v.mission && v.mission.ask, k = A ? A.id + getLang() : ''; if (this._ask === k) return; this._ask = k; this.e.ask.hidden = !A; if (!A) return;
    const T = x => { const q = [x, `story.${v.mission.id}.${x}`].find(has); return t(q || x); }; this.e.ask.replaceChildren(h('p', { text: T(A.key) }), h('div.cb', null, A.options.map(o => h('button.sec', { type: 'button', on: { click: () => { this.app.sound('tap'); this.s.answer(o.id); this.e.ask.hidden = true; } } }, h('span', { text: T(o.key) })))));
  }
  goals(v) {
    const TM = (v.mission && v.mission.timers) || [], tl = TM.map(x => { const k = [x.key, `story.${v.mission.id}.${x.key}`].find(has); return (k ? t(k) + ' ' : '') + mmss(Math.ceil((x.ticksLeft ?? x.at - v.tick) / 20)); }).join('  '); txt(this.e.timer, tl); if (this._tl !== !!tl) { this._tl = !!tl; this.e.timer.hidden = !tl; }
    this.ask(v);
    const G = this.s.goals(); const act = this.app.goalNow(); const k = G.map(g => g.key + (g.done ? 1 : 0) + (this.s.goalPos(g) ? 'p' : '') + (act && act.id === g.id ? 'a' : '') + this.s.goalCount(g)).join() + getLang(); if (this._gk === k) return; this._gk = k; const id = this.s.cfg.mission && this.s.cfg.mission.id;
    this.e.goals.hidden = !G.length; this.e.goals.replaceChildren(...G.map(g => h('button.goal' + (g.done ? '.done' : '') + (act && act.id === g.id ? '.act' : ''), { type: 'button', on: { click: () => this.app.goTo(g) } }, g.done ? icon('check', 16) : this.s.goalPos(g) ? icon('target', 16) : h('i.dot'), h('span', { text: t([g.key, `story.${id}.${g.key}`, `mission.${id}.${g.key}`].find(has) || g.key) + this.s.goalCount(g) }))));
  }

  // ---------------------------------------------------------------- commands from buttons
  lane(l) { if (this.curLane === l) return; const old = this.curLane; if (this.inp.send({ type: 'priority', lane: l }, old ? [{ type: 'priority', lane: old }] : null, 'tap')) { this.app.learn('lane'); this.touch(); } }
  cycleStance(id) { const s = this.s, q = id !== null && id !== undefined && s.squad(id); if (!q) return; const n = STANCES[(STANCES.indexOf(q.stance) + 1) % 3]; if (this.inp.send({ type: 'stance', squad: id, stance: n }, [{ type: 'stance', squad: id, stance: q.stance }], 'tap')) { this.toast(`${t('stance.' + n)}：${t('stance.' + n + 'd')}`.replace('：', document.documentElement.lang === 'en' ? ': ' : '：')); this.app.learn('stance'); } }
  toggleSlow() { const s = this.s; if (!s.slow && s.focusNow < (s.rates.min || 100) / s.rates.max) { this.toast(t('reason.focus')); this.app.sound('deny'); return; } const r = s.setSlow(!s.slow); if (!r.ok) { this.toast(t('reason.' + r.reason)); return; } this.app.sound(s.slow ? 'focusOn' : 'focusOff'); this.app.learn('slow'); this.touch(); }
  toggleTide() { if (!this.e.tide) return; this.inp.tide = !this.inp.tide; if (this.inp.tide) this.toast(t('hud.tideDrag')); this.app.sound('tap'); this.touch(); }
  steady(id) { if (id === undefined || id === null) return; const s = this.s, cost = ((s.data.MORALE || {}).steadyFocus || 300) / s.rates.max; if (s.focusNow < cost) return this.toast(t('reason.focus')); if (this.inp.send({ type: 'steady', squad: id })) { if (s.simFocus === null) s.focus -= cost; this.app.alerts.clear(); } }
  alertTap() { const a = this.app.alerts.cur; if (!a) return; if (a.x !== undefined && a.x !== null) this.app.jump(a); this.app.alerts.clear(); }
  setAlert(a) { const e = this.e; e.alert.classList.toggle('show', !!a); e.alert.classList.toggle('bad', !!(a && a.bad)); if (a) e.alertT.textContent = a.text + (a.why ? ` (${t('why.' + a.why)})` : ''); this.steadyId = a && a.steady; e.steady.classList.toggle('show', !!(a && a.steady !== undefined)); if (a) { e.alert.style.animation = 'none'; void e.alert.offsetWidth; e.alert.style.animation = ''; } }
  /** The one place where the game explains itself in a line: a held button, or a people met for the first time. */
  tip(text, ms) { const e = this.e.tip; clearTimeout(this.tipT); if (text) { e.textContent = text; e.hidden = false; if (ms < 1e8) this.tipT = setTimeout(() => { e.hidden = true; }, ms); } else this.tipT = setTimeout(() => { e.hidden = true; }, ms); }
  beaconBtn() { return h('button.beacon', { type: 'button', hidden: true, on: { click: () => this.putBeacon() } }, icon('relay', 18), h('span')); }
  putBeacon() { const o = this.offer; if (!o) return; this.offer = null; this.offerAt = performance.now() + 900; this.e.beaconA.hidden = this.e.beaconW.hidden = true; if (this.inp.send(o.plant ? { type: 'buildRelay', squad: o.plant } : { type: 'buildRelay', x: o.x, y: o.y }, null, 'buy')) { this.app.alerts.clear(); this.app.learn('beacon'); } }
  /** Lost squads and a place where one beacon reaches them: the button stands beside the squad, and on the alert. */
  beacon(now) {
    const e = this.e, s = this.s; if (now > (this.offerAt || 0)) { this.offerAt = now + 500; this.offer = this.app.quietScene || (s.cfg.mission && s.cfg.mission.peace) ? null : beaconOffer(s); const n = (s.data.ECON || {}).relay || 50, tx = this.noBuy ? t('hud.beaconFree') : t('hud.beacon', { n }); for (const b of [e.beaconA, e.beaconW]) txt(b.lastChild, tx); }
    const o = this.offer, al = this.app.alerts.cur, onAlert = !!(o && al && al.key === 'linkLost'); if (e.beaconA.hidden === onAlert) e.beaconA.hidden = !onAlert; const b = o && this.app.overlay.badges.find(x => x.q.id === o.squad); let show = !!b && !onAlert && !(this.app.storyUp() && this.plainHud) && !this.inp.aim && !this.drawerOpen && !this.card;
    if (show) { const { w, h: H } = this.app.size(), W = 112, L = this.app.lefty ? 178 : 158, Rr = this.app.lefty ? 158 : 190, BB = this.app.overlay.badges.filter(o => o.x > 0 && o.x < w), hit = (X, Y) => BB.filter(o => o.x > X - 24 && o.x < X + W + 24 && o.y > Y - 22 && o.y < Y + 82).length, [x, y] = [[b.x - W / 2, b.y + 60], [b.x + 34, b.y - 14], [b.x - W - 34, b.y - 14], [b.x - W / 2, b.y - 96], [b.x - W / 2, b.y + 104]].map(([X, Y]) => [Math.max(L, Math.min(w - Rr - W, X)), Math.max(104, Math.min(H - 118, Y))]).sort((p, q) => hit(...p) - hit(...q))[0]; if (b.x < 0 || b.x > w || b.y < 0 || b.y > H) show = false; else { const X = Math.max(L, Math.min(w - Rr - W, x)), Y = Math.max(104, Math.min(H - 118, y)); e.beaconW.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px)`; } }
    if (!!o && !b && !onAlert) show = false; if (e.beaconW.hidden === show) e.beaconW.hidden = !show;
  }
  toast(s) { const e = this.e.toast; e.textContent = s; e.hidden = false; this.toastUntil = performance.now() + 1900; }
  showUndo(pt) {
    const u = this.e.undo; if (pt === null) { u.hidden = true; this.undoUntil = 0; return; } const { w, h: H } = this.app.size();
    // Next to the finger that just let go, but never on top of the column or the action pad.
    const side = this.app.lefty ? -1 : 1; let x = pt ? pt.x - 48 : w / 2 - 48, y = pt ? pt.y + (pt.y > H * 0.55 ? -84 : 40) : H - 124; const L = side > 0 ? 150 : 170, Rr = side > 0 ? 170 : 150;
    x = Math.max(L, Math.min(w - Rr - 96, x)); y = Math.max(96, Math.min(H - 124, y)); u.style.left = x + 'px'; u.style.top = y + 'px'; u.hidden = false; this.undoUntil = performance.now() + 1000;
  }

  // ---------------------------------------------------------------- where is the finger
  layout() { const f = el => { const r = this.app.rectOf(el); return r; }; const e = this.e; this.rects = { mini: f(e.mini), squads: f(e.squads), all: f(e.all), acts: f(e.acts), flag: e.flag && !e.flag.hidden ? f(e.flag) : { w: 0 }, rows: this.rows.map(R => f(R.sq)) }; }
  zoneAt(p) {
    if (!this.rects) this.layout(); const r = this.rects, inn = (q, m = 0) => q.w > 0 && p.x >= q.x - m && p.x <= q.x + q.w + m && p.y >= q.y - m && p.y <= q.y + q.h + m;
    for (let i = 0; i < 5; i++) if (this.order[i] !== null && inn(r.rows[i], 2)) return { squad: this.order[i], home: true };
    if (inn(r.squads)) return { home: true }; if (inn(r.acts)) return { abil: true }; if (inn(r.flag)) return { flag: true }; if (inn(r.mini)) return { mini: true }; return null;
  }
  miniWorld(p, clamp) { if (!this.rects) this.layout(); const r = this.rects.mini, m = this.app.map; let u = (p.x - r.x) / r.w, v = (p.y - r.y) / r.h; if (clamp) { u = Math.max(0, Math.min(1, u)); v = Math.max(0, Math.min(1, v)); } if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null; return { x: Math.round(u * m.w * C), y: Math.round(v * m.h * C) }; }

  // ---------------------------------------------------------------- minimap
  sized(c) { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(H * d)) { c.width = Math.round(w * d); c.height = Math.round(H * d); this.miniBase = null; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [g, w, H]; }
  mini() {
    const [g, W, H] = this.sized(this.e.mini), m = this.app.map, s = this.s, v = s.view, X = x => x / (m.w * C) * W, Y = y => y / (m.h * C) * H; if (!W) return;
    if (!this.miniBase && m.terrain) { const b = this.miniBase = document.createElement('canvas'); b.width = m.w; b.height = m.h; const q = b.getContext('2d'), im = q.createImageData(m.w, m.h), pal = [[30, 26, 33], [62, 52, 56], [10, 9, 12], [138, 58, 26]]; for (let i = 0; i < m.w * m.h; i++) { const k = pal[m.terrain[i]] || pal[0]; im.data.set([...k, 255], i * 4); } q.putImageData(im, 0, 0); }
    if (this.miniBase) { g.imageSmoothingEnabled = false; g.drawImage(this.miniBase, 0, 0, W, H); } else { g.fillStyle = '#1e1a21'; g.fillRect(0, 0, W, H); }
    const fog = v.fog; if (fog && fog.length === m.w * m.h) { const f = this.fogC ||= document.createElement('canvas'); f.width = m.w; f.height = m.h; const q = f.getContext('2d'), im = q.createImageData(m.w, m.h); for (let i = 0; i < fog.length; i++) im.data[i * 4 + 3] = fog[i] === 2 ? 0 : fog[i] ? 90 : 150; q.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(f, 0, 0, W, H); }
    const col = o => (s.players[o] ? FCOL[s.players[o].faction] : FCOL.none);
    for (const k of v.structures) { const x = X(k.x), y = Y(k.y); g.fillStyle = col(k.owner); if (k.kind === 'core') g.fillRect(x - 4, y - 4, 8, 8); else if (k.kind === 'gate') { g.fillRect(x - 3, y - 4, 2, 8); g.fillRect(x + 1, y - 4, 2, 8); } else { g.beginPath(); g.arc(x, y, k.kind === 'well' ? 2.6 : 1.8, 0, 7); if (k.owner === s.me || k.owner > -1 && k.owner !== null) g.fill(); else { g.strokeStyle = col(-1); g.lineWidth = 1.2; g.stroke(); } } }
    const peace = s.cfg.mission && s.cfg.mission.peace; for (const q of v.squads) { if (peace && q.owner !== s.me) continue; const mine = q.owner === s.me, p = mine && !q.linked && q.lastSeen ? q.lastSeen : q, x = X(p.x), y = Y(p.y); g.lineWidth = 1.5; g.beginPath(); if (mine) g.rect(x - 3, y - 3, 6, 6); else { g.moveTo(x, y - 4.5); g.lineTo(x + 4.5, y); g.lineTo(x, y + 4.5); g.lineTo(x - 4.5, y); g.closePath(); } if (mine && q.linked) { g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#0b0a0d'; g.stroke(); } else if (mine) { g.strokeStyle = '#fff'; g.stroke(); } else { g.fillStyle = col(q.owner); g.fill(); g.strokeStyle = '#0b0a0d'; g.stroke(); } }
    for (const k of strikesOf(v, s.me)) { g.strokeStyle = k.mine ? COL.call : COL.bad; g.lineWidth = 2; g.beginPath(); g.arc(X(k.x), Y(k.y), 6, 0, 7); g.stroke(); }
    { const gg = this.app.goalNow && s.cfg.mission && this.app.goalNow(); if (gg) for (const q of s.goalPlaces(gg)) { const x = X(q.x), y = Y(q.y); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 7); g.lineTo(x + 4, y - 7); g.closePath(); g.fillStyle = COL.call; g.fill(); g.strokeStyle = '#0b0a0d'; g.lineWidth = 1; g.stroke(); } }
    const st = this.app.size(), r = this.app.r, a = r.screenToWorld(0, 0), b = r.screenToWorld(st.w, 0), c = r.screenToWorld(st.w, st.h), d = r.screenToWorld(0, st.h); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1; g.beginPath(); [a, b, c, d].forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.closePath(); g.stroke();
    const al = this.app.alerts.cur; if (al && al.x !== undefined && al.x !== null && Math.floor(performance.now() / 300) % 2) { g.strokeStyle = al.bad ? COL.bad : '#fff'; g.lineWidth = 2; g.strokeRect(X(al.x) - 6, Y(al.y) - 6, 12, 12); }
  }

  /** The timetable: the next 90 s of tide as a curve, with everything that is due drawn on the same axis. */
  timetable() {
    const [g, W, H] = this.sized(this.e.tt), v = this.s.view, T = v.tide; if (!W) return; const span = 90, now = 0.12 * W, px = (W - now) / span, half = ((this.s.data.TIDE && this.s.data.TIDE.half) || 900) / 20, left = T.ticksLeft / 20;
    g.clearRect(0, 0, W, H); const mid = H * 0.56, A = H * 0.26;
    const level = sec => { let u = left - sec, ph = T.phase === 'flood' ? 1 : -1; while (u < 0) { u += half; ph = -ph; } const f = u / half; const e = Math.min(1, Math.min(f, 1 - f) * half / 4); return ph * e; }; // plateaus with 4 s slopes: the turn itself is the event
    const curve = () => { g.beginPath(); for (let x = 0; x <= W; x += 2) { const y = mid - level((x - now) / px) * A; x ? g.lineTo(x, y) : g.moveTo(x, y); } };
    curve(); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = 'rgba(255,122,60,.34)'; g.fill(); curve(); g.strokeStyle = '#ffb27a'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = 'rgba(242,237,231,.35)'; for (let s = 15; s <= span; s += 15) g.fillRect(now + s * px, H - (s % 45 ? 3 : 5), 1, 5);
    const mark = (sec, col, ic) => { if (sec < 0 || sec > span) return; const x = now + sec * px; g.fillStyle = col; g.fillRect(x - 1, 2, 2, H - 2); if (ic) { g.save(); g.translate(x + 3, 1); g.scale(0.55, 0.55); g.lineWidth = 2.6; g.strokeStyle = col; g.stroke(path2d(ic)); g.restore(); } };
    let u = left; while (u < span) { const x = now + u * px; g.font = `600 11px ${FONT}`; g.fillStyle = '#eef3fb'; g.textAlign = x > W - 24 ? 'right' : 'center'; g.fillText(Math.ceil(u), x, 11); u += half; }
    for (const k of strikesOf(v, this.s.me)) mark((k.at - v.tick) / 20, k.mine ? COL.call : COL.bad, 'strike');
    const E = this.s.data.END; if (E && !this.s.cfg.mission) mark((E.start - v.tick) / 20, COL.paper, 'gate');
    g.fillStyle = '#fff'; g.fillRect(now - 1, 0, 2, H); g.beginPath(); g.moveTo(now - 5, 0); g.lineTo(now + 5, 0); g.lineTo(now, 6); g.fill();
  }

  // ---------------------------------------------------------------- cards on the map
  openCard(pt, title, note, btns) {
    const c = this.e.cardBox; c.textContent = ''; this.cardOf = null; this.cardUntil = performance.now() + 7000; c.append(h('b', { text: title }), note ? h('p', { text: note }) : '', btns.length ? h('div.cb', null, btns.map(b => { const x = h('button.' + (b.main ? 'main' : 'sec'), { type: 'button' }, b.icon ? icon(b.icon, 20) : null, h('span', { text: b.text })); if (b.hold) this.holdable(x, b.go); else x.addEventListener('click', () => { this.closeCard(); b.go(); }); return x; })) : '');
    c.hidden = false; this.card = true;
  }
  holdable(x, go) { x.classList.add('holdb'); let tm = 0; const stop = () => { clearTimeout(tm); x.classList.remove('holding'); }; x.addEventListener('pointerdown', () => { x.classList.add('holding'); tm = setTimeout(() => { this.closeCard(); go(); }, 700); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) x.addEventListener(ev, stop); }
  closeCard() { this.e.cardBox.hidden = true; this.card = null; }
  /** In a mission the panel grows: first only new squads; after the first one is bought, one more thing every quarter of a minute. */
  panel() { const M = this.s.cfg.mission, K = this.app.known(); if (!M || K.panel) return 9; const n = this.boughtAt ? 1 + Math.floor((performance.now() - this.boughtAt) / 15000) : 0; if (n >= 4) this.app.know('panel'); return n; }
  /** The next order puts every panel away. */
  onCommand(type) { if (type === 'buy') this.boughtAt ||= performance.now(); if (['buy', 'upgrade', 'repair', 'disband', 'tech', 'priority', 'cancel', 'slowmo'].includes(type)) return; if (this.card) this.closeCard(); if (this.drawerOpen) this.toggleDrawer(false); }
  /** A card tells what is so now: when the thing changes hands or state, the card goes. */
  sig(id) { const k = this.s.st(id); return k ? [k.owner, k.state, !!k.prog && k.owner >= 0, this.inp.sel].join() : ''; }
  structCard(k, pt) { this.openStruct(k, pt); this.cardOf = k.id; this.cardSig = this.sig(k.id); }
  openStruct(k, pt) {
    const s = this.s, mine = k.owner === s.me, foe = !mine && k.owner !== null && k.owner !== undefined && k.owner >= 0, btns = [], sel = this.inp.sel !== null ? s.squad(this.inp.sel) : null;
    const nm = k.kind === 'core' ? t('hud.core') : k.kind === 'gate' ? t('hud.gate') : k.kind === 'well' ? s.word('well') : k.kind === 'relay' ? t('struct.relay') : k.kind === 'tech' ? t('hud.tech') : t('struct.' + k.kind);
    if (k.kind === 'well' && !mine && !foe) { const c = { type: 'claim', well: k.id }; if (s.can(c).ok) btns.push({ text: `${t('hud.claim')} ${t('drawer.cost', { n: (s.data.ECON || {}).claim || 60 })}`, icon: 'well', main: true, go: () => this.inp.send(c, null, 'tap') }); }
    if (sel && !mine) btns.push({ text: t('hud.moveHere'), icon: s.roleIcon(sel.unit), main: !btns.length, go: () => this.inp.send({ type: 'move', squad: sel.id, path: [{ x: k.x, y: k.y }], mode: 'attack', ...(k.kind === 'well' && !foe ? { claim: k.id } : {}) }, s.restore(sel), 'order') });
    if (mine && k.kind === 'well' && k.miners > 0) { let T = null, bd = 1e12; for (const o of s.mine()) if (s.unit(o.unit).transport && !o.cargo && !o.miners) { const d = Math.hypot(o.x - k.x, o.y - k.y), c = { type: 'pickup', transport: o.id, well: k.id }; if (d < bd && s.can(c).ok) { bd = d; T = c; } } if (T) btns.push({ text: t('hud.evac'), icon: 'pickup', go: () => this.inp.send(T, null, 'order') }); }
    if (mine && s.faction === 'wane' && k.kind !== 'core' && k.kind !== 'gate') return this.burnCard(k, 0, pt);
    let note = foe ? t('struct.foe') : mine ? t('struct.mine') : t('struct.free'); if (k.kind === 'well') note = k.state === 'stopped' || k.stopped ? t('struct.stopped') : (k.low ? t('struct.low') : t('struct.high')) + (sel || btns.length ? '' : ` ${t('struct.need')}`);
    this.openCard(pt, foe ? `${t('hud.foe')} ${nm}` : nm, note, btns);
  }
  burnCard(k, slot, pt) {
    const s = this.s, last = s.view.structures.filter(x => x.kind === 'well' && x.owner === s.me).length <= 1 && k.kind === 'well', F = ((s.data.FACTION_ABILITIES || {}).wane || [{}])[0], cash = (k.kind === 'relay' ? F.relayCash : F.cash) || 0, go = c => () => this.inp.send({ type: 'faction', slot, target: k.id, x: k.x, y: k.y, choice: c }, null, 'cast');
    if (!this.ready('f0')) return this.openCard(pt, t('ability.burnDown'), t('reason.cooldown'), []);
    this.openCard(pt, t('ability.burnDown'), last ? t('struct.lastWell') : t('struct.burnNote'), [{ text: `+${cash} ${t('hud.water')}`, icon: 'lumen', main: true, hold: last, go: go('cash') }, { text: t('unit.tinder'), icon: 'fast', hold: last, go: go('troops') }]);
  }
  enemyCard(q, pt) {
    const s = this.s, sel = this.inp.sel !== null ? s.squad(this.inp.sel) : null, od = sel ? s.odds(this.inp.ids(), q, this.app.map) : null, m = od && od.m, btns = sel ? [{ text: t('hud.focusFire'), icon: 'target', main: true, go: () => { const c = { type: 'focusFire', squad: sel.id, target: q.id }; if (Math.hypot(sel.x - q.x, sel.y - q.y) > 10 * C || !s.can(c).ok) this.inp.send({ type: 'move', squad: sel.id, path: [{ x: q.x, y: q.y }], mode: 'attack' }, s.restore(sel)); if (s.can(c).ok) s.issue(c); } }] : [];
    this.openCard(pt, `${t('hud.foe')} ${t('unit.' + q.unit)}`, m !== null ? t(m === 1 ? 'hud.good' : m === -1 ? 'hud.bad' : 'hud.even') + (od.fog ? (getLang() === 'zh' ? '，' : ', ') + t('hud.fog') : '') : `${t('role.' + s.role(q.unit))}${q.linked ? '' : ' ' + t('struct.cutoff')}`, btns);
  }
  lineCard(l, pt) { this.openCard(pt, t('hud.cut'), t('hud.cutNote'), [{ text: t('hud.cut'), icon: 'cut', main: true, go: () => this.inp.send({ type: 'cutLine', line: l.id }, null, 'cast') }]); }

  // ---------------------------------------------------------------- drawer
  toggleDrawer(on = !this.drawerOpen, tab) { this.drawerOpen = on; if (tab) this.tab = tab; this.e.drawer.hidden = !on; cls(this.root, 'drawered', on); cls(this.e.build, 'on', on); this.dk = null; this.closeCard(); if (on) { this.showUndo(null); this.drawDrawer(); } this.app.sound(on ? 'open' : 'close'); }
  roster() { const s = this.s, D = s.data; return (D.ROSTER && D.ROSTER[s.faction]) || Object.keys(D.UNITS || {}); }
  drawDrawer() {
    const s = this.s, v = s.view, m = v.me, D = s.data, tab = this.tab || 'squads', L = document.documentElement.lang, mine = this.order.map(id => (id === null ? null : s.squad(id)));
    const buy = this.roster().map(id => { const U = s.unit(id), r = s.can({ type: 'buy', unit: id }); return { id, U, r, cost: this.cost(id) }; });
    const ups = mine.filter(Boolean).map(q => ({ q, r: s.can({ type: 'upgrade', squad: q.id }) }));
    if (this.hold && performance.now() < this.hold) return; if (this.sure && performance.now() > this.sure.until) this.sure = null; const P0 = d => d.querySelector('.purse span'); if (P0(this.e.drawer) && m.purse) P0(this.e.drawer).textContent = t('drawer.purse', { x: t(tab === 'tech' ? 'hud.tech' : 'hud.army'), n: m.purse[tab === 'tech' ? 'tech' : 'army'] });
    const stage = this.panel(), key = JSON.stringify([tab, L, Math.min(stage, 5), this.sure && this.sure.id, this.order, (this.resv || []).map(r => r.slot), buy.map(b => [b.id, b.r.ok, b.r.reason, b.r.queued]), ups.map(u => [u.q.id, u.q.level, u.r.ok, u.r.reason, m.late && m.late.on ? [Math.round(u.q.hp / u.q.hpMax * 20), s.can({ type: 'repair', squad: u.q.id }).ok] : 0]), m.tech, JSON.stringify(m.queue || 0), buy.map(b => this.lack(b.r, b.cost, 'army') + this.capIn(b)), tab === 'tech' ? Math.floor(v.tick / 20) : 0]); if (key === this.dk) return; this.dk = key;
    const d = this.e.drawer, tabs = h('div.tabs', null, ['squads', 'ups', 'tech'].filter(k => (k !== 'tech' || this.gate.tech) && (k !== 'ups' || stage >= 1)).map(k => h('button.tab' + (k === tab ? '.on' : ''), { type: 'button', on: { click: () => { this.tab = k; this.dk = null; this.drawDrawer(); } } }, t('drawer.' + k))), m.purse ? h('span.purse', null, icon('lumen', 16), h('span', { text: t('drawer.purse', { x: t(tab === 'tech' ? 'hud.tech' : 'hud.army'), n: m.purse[tab === 'tech' ? 'tech' : 'army'] }) })) : '', stage < 3 ? h('span.gap') : h('button.rly', { type: 'button', on: { click: () => { this.toggleDrawer(false); this.inp.startRelay(); } } }, icon('relay', 20), h('span', { text: `${t('struct.relay')} ${(D.ECON || {}).relay || 50}` })), h('button.x', { type: 'button', 'aria-label': t('hud.close'), on: { click: () => this.toggleDrawer(false) } }, icon('close', 20)));
    let body;
    if (tab === 'squads') {
      const full = mine.every(Boolean), back = !full && (this.resv || []).some(r => r.reborn) && buy.every(b => b.r.reason === 'slots');
      const cards = buy.map(b => { const role = s.role(b.id), beat = { fast: 'ranged', ranged: 'heavy', heavy: 'fast' }[role]; const x = h('button.unit' + (b.r.ok ? '' : '.no'), { type: 'button', on: { click: () => { if (this.inp.send({ type: 'buy', unit: b.id }, null, 'buy')) { this.app.learn('build'); this.dk = null; } } } }, h('span.pic', null, this.portrait(b.id)), h('b', { text: t('unit.' + b.id) }), h('span.what' + (beat ? '.two' : ''), null, h('i', { text: t('role.' + role) }), beat ? h('span', { text: t('drawer.beats', { x: t('role.' + beat).toLowerCase() }) }) : ''), h('span.desc', { text: t('unitd.' + b.id) }), h('span.cost', { text: b.r.ok ? t('drawer.cost', { n: b.cost }) + this.lack(b.r, b.cost, 'army') : b.r.reason === 'money' ? t('drawer.cost', { n: b.cost }) : this.capIn(b) || t('reason.' + (b.r.reason || 'invalid')) })); return x; });
      body = h('div.dbody', null, h('div.units', null, full || back ? h('p.full', { text: t(full ? 'drawer.full' : 'drawer.reborn') }) : cards));
    } else if (tab === 'ups') {
      body = h('div.dbody', null, h('div.ups', null, this.order.map((id, i) => { const u = ups.find(x => x.q.id === id); if (!u) return h('div.up.nil', null, h('b', { text: i + 1 }), h('span', { text: t('drawer.slotEmpty') })); const { q, r } = u; return h('div.up', null, h('div.uh', null, h('b', { text: i + 1 }), icon(s.roleIcon(q.unit), 18), h('span', { text: t('unit.' + q.unit) }), h('i', { text: Math.round(q.hp / Math.max(1, q.hpMax) * 20) * 5 + '%' })), q.level >= 3 ? h('span.maxd', { text: t('drawer.max') }) : h('button' + (r.ok ? '' : '.no'), { type: 'button', on: { click: () => { this.inp.send({ type: 'upgrade', squad: q.id }, null, 'buy'); this.dk = null; } } }, h('span', { text: t('drawer.upgrade', { n: q.level + 1 }) }), h('i', { text: this.upCost(q) + this.lack(r, ((D.ECON || {}).upgrade || [])[q.level - 1] || 0, 'army') })), h('div.ub', null, stage >= 2 ? this.repairBtn(q) : null, stage >= 4 ? this.disbandBtn(q) : null)); })));
    } else {
      const TT = D.TECH || {}, forks = (TT.forks && TT.forks[s.faction]) || [];
      body = h('div.dbody.tech', null, forks.map((f, i) => {
        const st = this.techState(i), open = (TT.open || [])[i] || 0, wait = v.tick < open;
        return h('div.fork' + (wait ? '.wait' : ''), null, h('div.fh', null, h('b', { text: t('drawer.fork' + (i + 1)) }), h('span', { text: wait ? t('drawer.forkAt', { t: mmss(open / 20) }) : st.choice ? st.label : t('drawer.pickOne') })), h('div.two', null, f.map((id, c) => { const r = s.can({ type: 'tech', fork: i, choice: s.data.fake ? c : id }), on = st.choice === id; return h('button.tc' + (on ? '.on' : r.ok ? '' : '.no'), { type: 'button', on: { click: () => { if (this.inp.send({ type: 'tech', fork: i, choice: s.data.fake ? c : id }, null, 'buy')) this.dk = null; } } }, h('b', { text: t('tech.' + id) }), h('span.desc', { text: t('techd.' + id) }), h('span.cost', { text: on ? st.label : t('drawer.cost', { n: (TT.cost || [])[i] ?? '' }) + this.lack(r, (TT.cost || [])[i], 'tech') })); })));
      }));
    }
    d.replaceChildren(tabs, body, this.queueStrip() || '');
  }
  /** Room for more troops grows with time: say when, not just no. */
  capIn(b) { const m = this.s.view.me, E = this.s.data.ECON || {}; if (b.r.reason !== 'cap' || !E.capPerMin || m.power + b.cost > E.capMax) return ''; return t('drawer.capIn', { s: Math.max(1, Math.ceil((m.power + b.cost - m.cap) * 60 / E.capPerMin)) }); }
  lack(r, cost, lane) { if (!r.queued) return ''; const m = this.s.view.me, p = m.purse, n = p ? Math.ceil(cost - (lane === 'army' && m.troops !== undefined ? Math.max(p.army, m.troops) : p[lane])) : 0; return ' ' + (n > 0 ? t('drawer.short', { n }) : t('hud.wait')); }
  /** What waits for water, per lane, with one way to drop it. */
  queueStrip() {
    const Q = this.s.view.me.queue; if (!Q) return null; const out = [];
    for (const l of ['army', 'expand', 'tech']) { const list = Array.isArray(Q) ? Q.filter(x => x.lane === l) : Q[l] || []; if (list.length) out.push(h('button.qb', { type: 'button', 'aria-label': t('hud.cancelQueue'), on: { click: () => { this.inp.send({ type: 'cancel', lane: l }, null, 'cancel'); this.dk = null; } } }, icon(l, 18), h('span', { text: list.map(x => t('wait.' + (x.type || x.command || x.what || x))).join(getLang() === 'zh' ? '、' : ', ') }), icon('close', 14))); }
    return out.length ? h('div.queue', null, h('span.ql', { text: t('hud.waiting') }), out) : null;
  }
  /** Late in the match Lumen may go into hulls. */
  repairBtn(q) { const L = this.s.view.me.late; if (!L || !L.on || q.hp >= q.hpMax && q.n >= q.max) return null; const ok = this.s.can({ type: 'repair', squad: q.id }).ok; return h('button' + (ok ? '' : '.no'), { type: 'button', on: { click: () => { this.inp.send({ type: 'repair', squad: q.id }, null, 'buy'); this.dk = null; } } }, h('span', { text: t('drawer.repair') }), h('i', { text: Math.round(q.hp / q.hpMax * 100) + '%' })); }
disbandBtn(q) { const ask = this.sure && this.sure.id === q.id; return h('button.dis' + (ask ? '.ask' : ''), { type: 'button', 'aria-label': t('drawer.disband'), on: { click: () => { if (ask) { this.sure = null; this.inp.send({ type: 'disband', squad: q.id }, null, 'tap'); } else { this.sure = { id: q.id, until: performance.now() + 3000 }; this.app.sound('tap'); } this.hold = 0; this.dk = null; this.drawDrawer(); } } }, h('span', { text: t(ask ? 'drawer.sure' : 'drawer.disband') })); }
  /** Controls a player has never seen come in one at a time, each with its one line. */
  newbies() {
    const M = this.s.cfg.mission; this.intro = []; if (!M || !this.app.settings.hints) return; const K = this.app.known();
    for (const k of ['retreat', 'stance', 'slow', 'flag', 'unit', 'f0', 'f1', 'tide', 'strike', 'build', 'lanes', 'scout']) { if (K[k] || this.off.has(k) || (k === 'retreat' && (M.hide || []).includes(k)) || (k !== 'stance' && !this.ctl[k])) continue; if ((k === 'build' || k === 'lanes') && !this.gate.buy && !this.gate.tech) continue; if (k === 'strike' && !this.gate.strike) continue; if (k === 'tide' && !this.ctl.tide) continue; this.intro.push(k); this.show(k, false); }
    this.introAt = performance.now() + 5000;
  }
  introduce(now) {
    if (!this.intro || !this.intro.length) return; const P = this.app.point, F = this.s.flags, need = this.intro.find(k => F['hud_' + k] || (P && P.kind === k)), quiet = !this.app.storyUp() && !this.inp.aim && !this.inp.main && this.e.tip.hidden; if (!need && (now < this.introAt || !quiet)) return;
    const k = need || this.intro[0]; if (k === 'unit' && !need && this.inp.sel === null) { if (this.intro.length > 1) { this.intro.push(this.intro.shift()); } return; } this.intro.splice(this.intro.indexOf(k), 1); this.introAt = now + 9000; this.present(k);
  }
  present(k) {
    const first = !this.app.known()[k]; this.show(k, true); if (k === 'build' && !this.noBuy) this.e.res.hidden = false; this.app.know(k); this.rects = null; const el = this.ctl[k] || (k === 'stance' && this.rows.map(R => R.st).find(x => x.offsetWidth)); if (el && el.classList) { el.classList.add('pulse'); setTimeout(() => el.classList.remove('pulse'), 2600); }
    const F2 = ((this.s.data.FACTION_ABILITIES || {})[this.s.faction] || []), q = this.inp.sel !== null && this.s.squad(this.inp.sel), id = k === 'f0' ? F2[0] && F2[0].id : k === 'f1' ? F2[1] && F2[1].id : k === 'unit' && q ? this.s.unit(q.unit).ability : null, tx = id ? `${t('ability.' + id)}  ${t('abilityd.' + id)}` : { retreat: 'tip.retreat', stance: 'tip.stance', slow: 'tip.slowmo', flag: 'tip.flag', tide: 'tip.tideOrder', strike: 'tip.strike', build: 'tip.build', lanes: 'tip.army', scout: 'tip.scout' }[k]; if (tx && first && this.app.settings.hints) this.tip(id ? tx : t(tx), 6500);
  }
  cost(id) { const s = this.s, U = s.unit(id); return s.m.sim.costOf ? s.m.sim.costOf(s.game, s.me, id) : U.cost ?? U.power ?? 100; }
  upCost(q) { const E = this.s.data.ECON || {}; const L = this.s.view.me.late; return t('drawer.cost', { n: ((L && L.on && L.level) || E.upgrade || [150, 150])[q.level - 1] ?? '' }); }
  techState(i) {
    const s = this.s, x = Array.isArray(s.view.me.tech) ? s.view.me.tech[i] : null, f = s.data.TECH.forks[s.faction][i]; if (!x) return { choice: null };
    let c = typeof x === 'string' ? x : x.id ?? x.choice ?? null; if (typeof c === 'number') c = c >= 0 ? f[c] : null; if (!c) return { choice: null };
    const st = x.state || (x.done ? 'done' : 'building'); const left = x.ticksLeft ?? x.left; return { choice: c, label: st === 'done' || st === 'ready' || st === 'built' ? t('drawer.ready') : st === 'lost' || st === 'destroyed' ? t('drawer.lost') : `${t('drawer.building')}${left ? ' ' + Math.ceil(left / 20) : ''}` };
  }
  portrait(id) { const k = this.pics ||= {}; if (!k[id] || k[id].r !== this.app.r) { let c = null; try { c = this.app.r.portrait && this.app.r.portrait(id, this.s.faction); } catch { /* fall through to the icon */ } k[id] = { c, r: this.app.r }; } const { c } = k[id]; if (!c) return icon(this.s.roleIcon(id), 34); const q = h('canvas'); q.width = c.width; q.height = c.height; q.getContext('2d').drawImage(c, 0, 0); return q; }

  hint(text, step) { const e = this.e.hint; if (!text) { e.hidden = true; this._h = null; return; } if (this._h !== text) { this._h = text; this.e.hintT.textContent = text; this.e.hintN.textContent = step ? step + '/3' : ''; this.e.hintN.hidden = !step; e.hidden = false; } }
  radio(who, text, kind) { const e = this.e.radio; e.className = 'radio' + (who ? '' : kind === 'player' ? ' you' : ' cap'); if (!text) { e.hidden = true; return; } e.replaceChildren(who ? h('b', { text: who }) : '', h('span', { text })); e.hidden = false; }
}
const laneShare = (m, l) => { const x = m.lanes[l]; return typeof x === 'number' ? x : (x && (x.share ?? x.pct)) || 0; };
