import { t, has } from './i18n.js';
import { h, icon } from './dom.js';
import { settings, progress, saveProgress } from './settings.js';
import { FCOL, COL, FONT, rgba } from './theme.js';
import { mmss } from './geom.js';
import { backdrop } from './backdrop.js';
import { LESSONS } from './teach.js';
const FACTIONS = ['man', 'slow', 'fall'];
/** The mark of a people: a window, a closed ring, a curve that falls. */
export function mark(f, size = 30) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), D = { man: 'M8 26V8h18v18zM17 8v18M8 17h18', slow: 'M17 5a12 12 0 1 0 0 24 12 12 0 0 0 0-24M17 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4', fall: 'M5 7c13 0 19 6 21 18M26 25l-6-3M26 25l3-6' };
  for (const [k, v] of [['viewBox', '0 0 34 34'], ['width', size], ['height', size], ['class', 'mark'], ['aria-hidden', 'true']]) s.setAttribute(k, v); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', D[f]); p.setAttribute('stroke', FCOL[f]); s.append(p); return s;
}

export class Screens {
  constructor(app, root) { this.app = app; this.root = root; this.cur = null; }
  show(name, arg) { this.stop && this.stop(); this.stop = null; this.cur = name; this.arg = arg; this.root.replaceChildren(); if (name) this.root.append(this[name](arg)); const f = this.root.querySelector('[autofocus]'); if (f && this.app.keyboard) f.focus(); }
  redraw() { if (this.cur) { const l = this.root.querySelector('.list'), y = l ? l.scrollTop : 0; this.show(this.cur, this.arg); const n = this.root.querySelector('.list'); if (n) n.scrollTop = y; } }
  b(c, kids, go, extra) { return h('button.' + c, { type: 'button', on: { click: () => { this.app.sound('tap'); go(); } }, ...extra }, kids); }
  head(title, back) { return h('div.head', null, h('button.lnk', { type: 'button', on: { click: () => { this.app.sound('back'); back(); } } }, icon('prev', 20), t('setup.back')), h('h1', { text: title }), h('span.hs')); }
  /** Our own picture at once; on the title the 3D view takes over as soon as it has one. */
  scene(cv, live) { const bg = backdrop(cv); let shot = null; this.stop = () => { bg.stop(); shot && shot(); }; if (live) shot = this.app.titleShot(() => { cv.classList.add('gone'); setTimeout(() => bg.stop(), 900); }); }
  black() { return h('div.scr.black'); }

  title() {
    const a = this.app, ms = a.missions(), cur = a.currentMission(), cv = h('canvas.bg'), any = Object.keys(progress.done).length > 0, L = progress.lesson, first = L < LESSONS.length, it = (c, k, note, go) => this.b(c, [h('span', { text: t(k) }), note ? h('i', { text: note }) : ''], go);
    const menu = h('div.menu', null, first ? it('hot', L ? 'title.lesson' : 'title.first', t('teach.l' + L), () => a.startLesson(L)) : null, ms.length ? it(first ? 'm' : 'hot', any ? 'title.continue' : 'title.campaign', cur ? a.mText(cur, 'title', true) : '', () => this.show('campaign')) : null,
      it(first || ms.length ? 'm' : 'hot', L ? 'title.skirmish' : 'title.veteran', L ? '' : t('title.veterand'), () => this.show('setup')), it('m', 'title.options', '', () => this.show('options', 'title')));
    const foot = h('div.foot', null, a.updateReady ? [h('span', { text: t('app.update') }), this.b('u', t('app.updateGo'), () => a.applyUpdate())] : a.offlineReady ? h('span', { text: t('app.offline') }) : null, this.b('lnk.apb', t('title.appendix'), () => this.show('appendix')));
    this.scene(cv, true); return h('div.scr.ttl', null, cv, h('div.col', null, h('h1', { text: t('app.name') }), h('p', { text: t('app.sub') }), menu), this.b('lnk.lang', settings.lang === 'zh' ? 'English' : '中文', () => a.setLang(settings.lang === 'zh' ? 'en' : 'zh')), foot);
  }
  appendix() { return h('div.scr', null, this.head(t('title.appendix'), () => this.show('title')), h('div.list.apx', null, [1, 2, 3, 4, 5, 6].map(i => h('p', { text: t('apx.' + i) })))); }

  setup() {
    const a = this.app, S = progress.setup, save = () => { saveProgress(); this.redraw(); }, n = S.foes.length; if (a.audio && a.audio.prepare) a.audio.prepare(S.me);
    const mine = h('div.fac', { role: 'radiogroup', 'aria-label': t('setup.me') }, FACTIONS.map(f => this.b(S.me === f ? 'on' : 'f', [mark(f, 40), h('div', null, h('b', { text: t('faction.' + f + '.short') }), h('p', { text: t('faction.' + f + '.line') }), h('small', { text: t('faction.' + f + '.hand') }))], () => { S.me = f; save(); }, { role: 'radio', 'aria-checked': String(S.me === f), style: `--fc:${FCOL[f]}` })));
    const foe = i => h('div.seg.fo', null, FACTIONS.map(f => this.b(S.foes[i] === f ? 'on' : 'f', [mark(f, 20), h('span', { text: t('faction.' + f + '.short') })], () => { S.foes[i] = f; save(); }, { style: `--fc:${FCOL[f]}`, 'aria-pressed': String(S.foes[i] === f) })));
    const size = h('div.seg', null, [1, 2].map(k => this.b(n === k ? 'on' : 'v', t('setup.n' + k), () => { S.foes = k === 1 ? [S.foes[0]] : [S.foes[0], S.foes[1] || FACTIONS.find(f => f !== S.me && f !== S.foes[0]) || 'fall']; save(); })));
    const lev = h('div.seg', null, [1, 2, 3].map(l => this.b(S.level === l ? 'on' : 'v', t('setup.l' + l), () => { S.level = l; save(); })));
    return h('div.scr', null, this.head(t('setup.title'), () => this.show('title')), h('div.set', null, h('div', null, h('div.lab', { text: t('setup.me') }), mine), h('div.rgt', null, h('div.lab', { text: t('setup.size') }), size, h('div.lab', { text: t('setup.foe') }), foe(0), n > 1 ? foe(1) : null, h('div.lab', null, t('setup.level'), h('i', { text: t('setup.l' + S.level + 'd') })), lev, this.b('go', t('setup.start'), () => a.startSkirmish()))));
  }

  campaign() {
    const a = this.app, ms = a.missions(), cur = a.currentMission(), rows = ms.map((m, i) => { const done = !!progress.done[m.id], open = a.unlocked(i); return this.b('mis' + (m === cur ? '.cur' : done ? '.done' : ''), [h('span.num', { text: i + 1 }), h('b', { text: open ? a.mText(m, 'title') : '' }), h('p', { text: i === 8 && done ? t('result.noRecord') : open ? a.mText(m, 'line', true) : '' })], () => a.startMission(m), { disabled: !open, 'aria-label': open ? null : t('campaign.locked') }); });
    return h('div.scr', null, this.head(t('title.campaign'), () => this.show('title')), h('div.list', null, rows.length ? h('div.nine', null, rows) : h('p.sub', { text: t('campaign.empty') })));
  }

  options(from) {
    const a = this.app, seg = (k, vals, lab) => h('div.seg', null, vals.map(v => this.b(settings[k] === v ? 'on' : 'v', lab(v), () => { a.setOption(k, v); this.redraw(); }))), onoff = k => seg(k, [true, false], v => t(v ? 'opt.on' : 'opt.off')), row = (key, ctl, note) => h('div.opt', null, h('div', null, h('b', { text: t('opt.' + key) }), note ? h('p', { text: note }) : null), ctl);
    const rng = k => { const r = h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': t('opt.' + k) }); r.value = settings[k]; r.addEventListener('input', () => a.setOption(k, Number(r.value))); return r; };
    return h('div.scr', null, this.head(t('title.options'), () => this.show(from === 'pause' ? 'pause' : 'title')), h('div.list', null, h('div.opts', null,
      row('lang', h('div.seg', null, ['zh', 'en'].map(l => this.b(settings.lang === l ? 'on' : 'v', l === 'zh' ? '中文' : 'English', () => a.setLang(l))))), row('lefty', onoff('lefty'), t('opt.leftyd')), row('music', rng('music')), row('sfx', rng('sfx')), row('quality', seg('quality', ['auto', 'high', 'med', 'low'], v => t('opt.q' + v))), row('hints', onoff('hints'), t('opt.hintsd'))), this.diag()));
  }
  /** How it runs on this phone, and a report to send when it does not. */
  diag() {
    const P = this.app.perf, line = h('p'), box = h('textarea.rep', { readonly: true, hidden: true, rows: 5 }), show = () => { const q = t('opt.q' + P.tier); line.textContent = (P.fps ? t('opt.perfNow', { f: P.fps, q }) : t('opt.perfNone', { q })) + (settings.quality === 'auto' && P.auto === 'low' ? t('opt.perfDown') : ''); }; show();
    const tm = setInterval(() => { if (!line.isConnected) return clearInterval(tm); show(); }, 500), btn = this.b('v.copy', t('opt.copy'), async () => { const r = await P.copy(); btn.textContent = t(r.ok ? 'opt.copied' : 'opt.copyBy'); if (!r.ok) { box.value = r.text; box.hidden = false; } });
    return h('div.opts.diag', null, h('div.opt.wide', null, h('div', null, h('b', { text: t('opt.perf') }), line), h('div.seg', null, btn)), box);
  }

  pause() { const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.title') }), h('div.menu', null, this.b('go', t('pause.resume'), () => a.togglePause(false), { autofocus: true }), this.b('m', t('title.options'), () => this.show('options', 'pause')), this.b('m', t('pause.restart'), () => a.restart()), this.b('m', t('pause.quit'), () => this.show('quit'))))); }
  quit() { const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.quit') }), h('p', { text: t('pause.quitAsk') }), h('div.menu', null, this.b('go', t('pause.no'), () => this.show('pause')), this.b('m', t('pause.yes'), () => a.toTitle())))); }

  // ---------------------------------------------------------------- after a match
  /** R: {result, me (index), players, ticks, lesson, won, left} */
  result(R) {
    const a = this.app, r = R.result, rec = r.record || {}, won = r.reason !== 'noRecord' && R.won, key = r.reason === 'noRecord' ? 'noRecord' : R.left ? 'left' : won ? 'win' : 'lose', cv = h('canvas.chart'), next = R.lesson !== undefined && (won || key === 'noRecord' || R.lesson > 0) && R.lesson + 1 < LESSONS.length ? R.lesson + 1 : null, nm = p => t('faction.' + R.players[p].faction + '.short'), say = [];
    if (key === 'noRecord') { const w = r.apparent ?? -1, o = (rec.outs || [])[(rec.outs || []).length - 1]; say.push(w >= 0 && o ? t(w === R.me ? 'result.afterYou' : 'result.after', { s: Math.max(0, Math.round((o.tick - rec.doorTick) / 20)), f: nm(w) }) : t('result.nobody')); } else say.push(t('result.' + key + 'Why'));
    const P = (rec.pulls || []).filter(p => p.kind === 'in' && p.sooner > 0).sort((x, y) => y.sooner - x.sooner).slice(0, 3).sort((x, y) => x.tick - y.tick), top = P.map(p => h('p', null, h('i', { text: mmss(p.tick / 20) }), h('u', { style: `--fc:${FCOL[R.players[p.p].faction]}` }), h('span', { text: t(p.p === R.me ? 'result.pullYou' : 'result.pull', { f: nm(p.p), m: p.mass, t: mmss(p.sooner / 20) }) })));
    const btns = h('div.btns', null, next !== null ? this.b('go', t('result.next'), () => a.startLesson(next)) : null, this.b(next !== null ? 'sec' : 'go', t('result.again'), () => a.restart()), next === null ? this.b('sec', t('result.change'), () => { a.toTitle(); this.show('setup'); }) : null, key === 'noRecord' && a.finishedCampaign() ? this.b('sec', t('result.outside'), () => this.show('outside', { then: () => this.show('result', R) })) : null, this.b('sec', t('result.title'), () => a.toTitle()));
    requestAnimationFrame(() => chart(cv, R)); return h('div.scr', null, h('div.res2.' + key, null, h('div.l', null, h('h1', { text: t('result.' + key) }), say.map(s => h('p.sub', { text: s })), top.length ? h('div.top3', null, h('div.lab', { text: t('result.heavy') }), top) : null, btns), h('div.r', null, h('div.lab', { text: t('result.chart') }), cv, h('div.leg', null, R.players.map((p, i) => h('span', { style: `--fc:${FCOL[p.faction]}` }, h('u'), i === R.me ? t('result.you', { f: nm(i) }) : nm(i)))))));
  }

  // ---------------------------------------------------------------- story cards
  /** One thought per screen, tap anywhere to go on. arg: {cards, m, then} */
  cards({ cards, then }) {
    const a = this.app, cv = h('canvas.bg'), box = h('div.box'), dots = h('div.dots', null, cards.map(() => h('i'))); let i = -1, at = -1e9, over = false, lock = false; const end = () => { if (!over) { over = true; then(); } }, C = { lock: v => { lock = v; }, go: () => { lock = false; at = -1e9; go(); } };
    const go = () => { if (over || lock || performance.now() - at < 300) return; at = performance.now(); if (++i >= cards.length) return end(); const c = typeof cards[i] === 'string' ? { text: cards[i] } : cards[i]; box.replaceChildren(...this.card(c, C).filter(Boolean)); box.className = 'box ' + (c.kind || 'say'); box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; [...dots.children].forEach((d, k) => d.classList.toggle('on', k <= i)); if (i) a.sound('tap'); };
    this.scene(cv, false); const root = h('div.scr.cards', { on: { click: e => { if (!e.target.closest('button')) go(); } } }, cv, box, h('div.nx', null, dots, h('button.next', { type: 'button', 'aria-label': t('campaign.next'), on: { click: go } }, icon('next', 22))), this.b('lnk.skip', t('campaign.skip'), end)); go(); return root;
  }
  call(n, x) { const A = this.app.audio; try { return A && A[n] ? A[n](x) : null; } catch (e) { console.warn('[so] audio', e); return null; } }
  card(c, C) {
    const a = this.app;
    if (c.kind === 'report') { this.call('report', { day: c.day, outside: false }); return [h('i.dy', { text: t('card.day', { d: c.day }) + (c.oneWay ? '　' + t('card.oneWay', { d: c.oneWay }) : '') }), h('b.ok', { text: t('app.name') }), h('i.by', { text: t('card.by') })]; }
    if (c.kind === 'letter') { this.call('letter', { day: c.day }); return [h('i.dy', { text: t('card.letter') }), h('p', { text: t(c.text) })]; }
    if (c.kind === 'ledger') {
      const S = (a.m.story || {}).ledger || [], K = ['sum', 'gate', 'edge', 'due'], rows = (S.rows || S).slice(0, c.page || undefined), last = rows[rows.length - 1], pg = h('div.page', { on: { click: e => { if (e.target.closest('button')) return; e.stopPropagation(); pg.classList.toggle('zoom'); } } }, h('table', null, h('tr', null, K.map(k => h('th', { text: t('ledger.' + k) }))), rows.map((r, i) => h('tr' + (i === rows.length - 1 ? '.now' : ''), null, K.map(k => h('td', { text: typeof r[k] === 'string' && has(r[k]) ? t(r[k]) : r[k] ?? '' }))))), last && last.note ? h('p.pen', { text: has(last.note) ? t(last.note) : last.note }) : null, progress.flags.signed && !c.sign ? h('p.sig', { text: t('ledger.signed') }) : null);
      return [pg, c.sign ? this.sign(C) : null];
    }
    if (c.ask) { C.lock(true); return [c.text ? h('p', { text: t(c.text) }) : null, h('div.opts2', null, c.ask.options.map(o => { const id = o.id || o; return this.b('sec', t(o.text || o), () => { progress.flags[c.ask.id] = id; progress.flags[id] = 1; saveProgress(); if (o.cue) this.call('cue', o.cue); C.go(); }); }))]; }
    if (c.sign) return [c.text ? h('p', { text: t(c.text) }) : null, this.sign(C)]; this.call('cue', c.text); return [c.who ? h('b.who', { text: a.who(c.who) }) : null, h('p' + (c.kind === 'table' ? '.tab' : ''), { text: t(c.text) })];
  }
  /** Signed by holding: the pencil line is drawn while the thumb stays. */
  sign(C) {
    C.lock(true); const bar = h('u'), b = h('button.signb', { type: 'button' }, h('span', { text: t('ledger.sign') }), bar); let t0 = 0, on = false; const off = () => { on = false; if (!b.disabled) bar.style.transform = 'scaleX(0)'; };
    const loop = () => { if (!on || !b.isConnected) return; const k = Math.min(1, (performance.now() - t0) / 1100); bar.style.transform = `scaleX(${k})`; if (k < 1) return requestAnimationFrame(loop); on = false; progress.flags.signed = 1; saveProgress(); this.app.sound('confirm'); b.disabled = true; b.replaceChildren(h('span', { text: t('ledger.signed') })); setTimeout(C.go, 900); };
    b.addEventListener('pointerdown', e => { e.stopPropagation(); if (b.disabled) return; t0 = performance.now(); on = true; loop(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, off); return b;
  }
  /** One light year away. The reports come slower, lower, redder; then none. arg: {lines?, then} */
  outside({ lines, then }) {
    const a = this.app, P = this.call('outside'), AT = [0, 7, 15, 27, 43, 62], DAYS = [2886, 3160, 3200, 3215, 3219, 3221], ST = [1.04, 1.4, 2.6, 7, 17, 60], plan = (Array.isArray(P) && P.length ? P : AT.map((x, i) => [x, DAYS[i]])).map((x, i) => (Array.isArray(x) ? { at: x[0], day: x[1], stretch: ST[i] } : { at: x.at ?? x.t ?? x.second ?? AT[i], day: x.day, stretch: x.stretch ?? ST[i] })), end = plan[plan.length - 1].at + 14;
    const box = h('div.olog'), root = h('div.scr.outside', null, h('div.oh', { text: t('outside.head') }), box, this.b('lnk.skip', t('campaign.skip'), () => fin())); let on = true, i = 0; const t0 = performance.now(), fin = () => { if (!on) return; on = false; a.scene('silence'); then(); }; this.stop = () => { on = false; };
    const show = k => { const p = plan[k], s = p.stretch || 1, last = k === plan.length - 1; box.replaceChildren(h('p', { style: `--red:${(k / (plan.length - 1)).toFixed(2)};--dur:${Math.min(9, 1.2 * s).toFixed(1)}s`, text: `${t('card.day', { d: Math.floor(p.day) })}　${t('app.name')}` }), h('i', { text: lines && lines[k] ? t(lines[k]) : last ? t('outside.none') : t('outside.took', { s: s < 10 ? s.toFixed(1) : Math.round(s) }) })); };
    const loop = () => { if (!on) return; const s = (performance.now() - t0) / 1000; while (i < plan.length && plan[i].at <= s) show(i++); if (s > end) return fin(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); return root;
  }
  epilogue(R) {
    const a = this.app, m = R.mission, next = R.won ? a.nextMission(m) : null, line = (!R.won && R.reason && a.mText(m, 'lost_' + R.reason, true)) || a.mText(m, R.won ? 'won' : 'lost', true) || a.mText(m, 'title');
    return h('div.scr.epi', null, h('h1.own', { text: line }), h('div.btns', null, next ? this.b('go', t('result.goOn'), () => a.startMission(next)) : !R.won ? this.b('go', t('result.again'), () => a.restart()) : null, this.b('sec', t('result.title'), () => a.toTitle())));
  }
  /** Nine rows. The ninth has nothing in it. */
  record({ then }) { const a = this.app, ms = a.missions(); this.call('cue', 'crossings'); return h('div.scr', { on: { click: () => then() } }, h('div.head', null, h('span.hs'), h('h1', { text: t('outside.record') }), h('span.hs')), h('div.rec', null, ms.map((m, i) => h('div' + (i === 8 ? '.none' : ''), null, h('i', { text: i + 1 }), h('b', { text: a.mText(m, 'title') }), h('span', { text: t(i === 8 ? 'result.noRecord' : 'result.win') }))))); }
}

/** Who had pulled how much, when, and when the door closed. */
export function chart(c, R) {
  const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return; c.width = W * d; c.height = H * d; const g = c.getContext('2d'), rec = R.result.record || {}, M = rec.mass || []; g.scale(d, d); if (M.length < 2) return;
  const end = Math.max(rec.endTick || 0, M[M.length - 1][0]), n = R.players.length, top = Math.max(12, ...M.map(m => Math.max(...m.slice(1, 1 + n)))) * 1.15, x0 = 30, X = k => x0 + k / end * (W - x0 - 12), Y = v => H - 24 - v / top * (H - 46);
  g.font = `12px ${FONT}`; g.textBaseline = 'middle'; const st = top > 60 ? 20 : top > 28 ? 10 : 5; for (let v = 0; v <= top; v += st) { g.fillStyle = 'rgba(176,204,255,.13)'; g.fillRect(x0, Y(v), W - x0 - 12, 1); g.fillStyle = COL.dim; g.textAlign = 'right'; g.fillText(v, x0 - 7, Y(v)); } g.textAlign = 'center'; const step = end > 9600 ? 2400 : 1200; for (let k = step; k < end - step * 0.25; k += step) { g.fillStyle = COL.dim; g.fillText(mmss(k / 20), X(k), H - 9); }
  if (rec.doorTick) { const x = X(rec.doorTick), r = x > W * 0.6; g.fillStyle = 'rgba(238,243,251,.06)'; g.fillRect(x, 16, W - 12 - x, H - 40); g.fillStyle = 'rgba(238,243,251,.9)'; g.fillRect(x - 0.5, 16, 1, H - 40); g.textAlign = r ? 'right' : 'left'; g.fillStyle = COL.paper; g.fillText(t('result.door', { t: mmss(rec.doorTick / 20) }), x, 8); }
  for (let k = n - 1; k >= 0; k--) { const q = (k + R.me) % n, col = FCOL[R.players[q].faction], mine = q === R.me; g.beginPath(); let last = 0; M.forEach((m, i) => { const v = m[1 + q]; if (i) { g.lineTo(X(m[0]), Y(last)); g.lineTo(X(m[0]), Y(v)); } else g.moveTo(X(m[0]), Y(v)); last = v; }); g.strokeStyle = col; g.lineWidth = mine ? 3 : 1.8; g.lineJoin = 'round'; if (!mine) g.setLineDash(k === 1 ? [7, 4] : [2, 4]); g.stroke(); g.setLineDash([]); if (mine) { g.lineTo(X(end), Y(0)); g.lineTo(X(0), Y(0)); g.closePath(); g.fillStyle = rgba(col, 0.1); g.fill(); } }
}
