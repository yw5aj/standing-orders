import { t, has } from './i18n.js';
import { h, icon } from './dom.js';
import { settings, progress, saveProgress } from './settings.js';
import { FCOL, COL, FONT, rgba } from './theme.js';
import { mmss } from './geom.js';
import { backdrop } from './backdrop.js';
import { LESSONS } from './teach.js';
import * as Camp from './campaign.js';
import { kept } from './keep.js';
import { deckOn } from './skin.js';
import { mapSteel } from './deck_menu.js';
const FACTIONS = ['man', 'slow', 'fall'];
/** The mark of a people: a window, a closed ring, a curve that falls. */
export function mark(f, size = 30) {
  if (deckOn()) { const m = document.createElement('img'); m.src = `css/skin/menu/fac-${f}.webp`; m.className = 'mark thing'; m.alt = ''; m.height = size; m.draggable = false; return m; } // what they build, not a sign for it
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), D = { man: 'M8 26V8h18v18zM17 8v18M8 17h18', slow: 'M17 5a12 12 0 1 0 0 24 12 12 0 0 0 0-24M17 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4', fall: 'M5 7c13 0 19 6 21 18M26 25l-6-3M26 25l3-6' };
  for (const [k, v] of [['viewBox', '0 0 34 34'], ['width', size], ['height', size], ['class', 'mark'], ['aria-hidden', 'true']]) s.setAttribute(k, v); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', D[f]); p.setAttribute('stroke', FCOL[f]); s.append(p); return s;
}

export class Screens {
  constructor(app, root) { this.app = app; this.root = root; this.cur = null; }
  show(name, arg) { this.stop && this.stop(); this.stop = null; this.cur = name; this.arg = arg; this.root.classList.toggle('deck', deckOn()); { const d = devicePixelRatio || 1; for (const n of [11, 12, 13, 14, 15, 24, 26]) this.root.style.setProperty('--e' + n, Math.round(n * d) / d + 'px'); this.root.style.setProperty('--dp', 1 / d + 'px'); } /* nine slices meet on whole pixels */ this.root.replaceChildren(); if (name) this.root.append(this[name](arg)); const f = this.root.querySelector('[autofocus]'); if (f && this.app.keyboard) f.focus(); this.app.light(); }
  redraw() { if (this.cur) { const l = this.root.querySelector('.list'), y = l ? l.scrollTop : 0; this.show(this.cur, this.arg); const n = this.root.querySelector('.list'); if (n) n.scrollTop = y; } }
  b(c, kids, go, extra) { return h('button.' + c, { type: 'button', on: { click: () => { this.app.sound('tap'); go(); } }, ...extra }, kids); }
  head(title, back) { return h('div.head', null, h('button.lnk', { type: 'button', on: { click: () => { this.app.sound('back'); back(); } } }, icon('prev', 20), t('setup.back')), h('h1', { text: title }), h('span.hs')); }
  /** Our own picture at once; on the title the 3D view takes over as soon as it has one. */
  scene(cv, live) { const bg = backdrop(cv); let shot = null; this.stop = () => { bg.stop(); shot && shot(); }; if (live) shot = this.app.titleShot(() => { cv.classList.add('gone'); setTimeout(() => bg.stop(), 900); }); }
  /** Coming back to a match: how much of it has been played again. */
  joining() { return h('div.scr.join', null, h('p', { text: t('app.join') }), h('u', null, h('i'))); }
  joined(k) { const e = this.root.querySelector('.join i'); if (e) e.style.width = Math.round(k * 100) + '%'; }

  title() {
    const a = this.app, ms = a.missions(), cur = a.currentMission(), cv = h('canvas.bg'), any = Object.keys(progress.done).length > 0, L = progress.lesson, K = kept(), owed = a.endingOwed(), first = L < LESSONS.length && !K && !owed, km = K && K.cfg.mission && ms.find(m => m.id === K.cfg.mission), it = (c, k, note, go) => this.b(c, [h('span', { text: t(k) }), note ? h('i', { text: note }) : ''], go);
    const menu = h('div.menu', null, K ? it('hot', 'title.rejoin', `${km ? a.mText(km, 'title', true) : [K.cfg.me, ...(settings.lang === 'en' ? [] : K.cfg.foes || [])].map(f => t('faction.' + f + '.short')).join('·')} ${mmss(K.tick / 20)}` /* it has to stand inside the key */, () => a.rejoin(K)) : null, owed ? it(K ? 'm' : 'hot', 'title.continue', a.mText(ms[8], 'title', true), () => a.openEnding()) : null, first ? it('hot', L ? 'title.lesson' : 'title.first', t('teach.l' + L), () => a.startLesson(L)) : null, ms.length && !(K && owed) ? it(first || K || owed ? 'm' : 'hot', any && !owed ? 'title.continue' : 'title.campaign', cur && !owed ? a.mText(cur, 'title', true) : '', () => this.show('campaign')) : null,
      it(first || ms.length || K ? 'm' : 'hot', L ? 'title.skirmish' : 'title.veteran', L ? '' : t('title.veterand'), () => this.show('setup')), it('m', 'title.options', '', () => this.show('options', 'title')));
    const foot = h('div.foot', null, a.updateReady ? (K ? this.updateHeld() : [h('span', { text: t('app.update') }), this.b('u', t('app.updateGo'), () => a.applyUpdate())]) : a.offlineReady ? h('span', { text: t('app.offline') }) : null, this.b('lnk.apb', t('title.appendix'), () => this.show('appendix')));
    if (Camp.lampOut()) { const d = Camp.darkTitle(cv); this.stop = () => d.stop(); } else this.scene(cv, true); return h('div.scr.ttl', null, cv, h('div.col', null, h('h1', { text: t('app.name') }), h('p', { text: t('app.sub') }), menu), this.b('lnk.lang', settings.lang === 'zh' ? 'English' : '中文', () => a.setLang(settings.lang === 'zh' ? 'en' : 'zh')), foot);
  }
  appendix() { return h('div.scr', null, this.head(t('title.appendix'), () => this.show('title')), h('div.list.apx', null, [1, 2, 3, 7, 4, 5, 6] /* in the order they are read; the numbers shown are counted by the style sheet */.map(i => h('p', { text: t('apx.' + i) })))); }

  setup() {
    const a = this.app, S = progress.setup, save = () => { saveProgress(); this.redraw(); }, n = S.foes.length; if (a.audio && a.audio.prepare) a.audio.prepare(S.me);
    const mine = h('div.fac', { role: 'radiogroup', 'aria-label': t('setup.me') }, FACTIONS.map(f => this.b(S.me === f ? 'on' : 'f', [mark(f, 40), h('div', null, h('b', { text: t('faction.' + f + '.short') }), h('p', { text: t('faction.' + f + '.line') }), S.me === f && has('faction.' + f + '.want') && h('p.want', { text: t('faction.' + f + '.want') }), h('small', { text: t('faction.' + f + '.hand') }))], () => { S.me = f; save(); }, { role: 'radio', 'aria-checked': String(S.me === f), style: `--fc:${FCOL[f]}` })));
    const foe = i => h('div.seg.fo', null, FACTIONS.map(f => this.b(S.foes[i] === f ? 'on' : 'f', [mark(f, 20), h('span', { text: t('faction.' + f + '.short') })], () => { S.foes[i] = f; save(); }, { style: `--fc:${FCOL[f]}`, 'aria-pressed': String(S.foes[i] === f) })));
    const size = h('div.seg', null, [1, 2].map(k => this.b(n === k ? 'on' : 'v', t('setup.n' + k), () => { S.foes = k === 1 ? [S.foes[0]] : [S.foes[0], S.foes[1] || FACTIONS.find(f => f !== S.me && f !== S.foes[0]) || 'fall']; save(); })));
    const lev = h('div.seg', null, [1, 2, 3].map(l => this.b(S.level === l ? 'on' : 'v', t('setup.l' + l), () => { S.level = l; save(); })));
    return h('div.scr', null, this.head(t('setup.title'), () => this.show('title')), h('div.set', null, h('div', null, h('div.lab', { text: t('setup.me') }), mine), h('div.rgt', null, h('div.lab', { text: t('setup.size') }), size, h('div.lab', { text: t('setup.foe') }), foe(0), n > 1 ? foe(1) : null, h('div.lab', null, t('setup.level'), h('i', { text: t('setup.l' + S.level + 'd') })), lev, this.b('go', t('setup.start'), () => a.startSkirmish()))));
  }

  campaign() {
    const a = this.app, ms = a.missions(), cur = a.currentMission(), deck = deckOn(), go = i => (i === 8 && a.endingOwed() ? a.openEnding() : i === 8 && progress.done[ms[8].id] ? this.show('recordScreen', { then: () => this.show('campaign') }) : a.startMission(ms[i])), says = i => (i === 8 && progress.done[ms[8].id] && !a.endingOwed() ? t('result.noRecord') : a.mText(ms[i], 'line', true));
    const brief = h('div.brief'), pick = i => { if (at === i) return go(i); at = i; rows.forEach((r, k) => r.classList.toggle('sel', k === i)); fill(); }; let at = Math.max(0, ms.indexOf(cur));
    const rows = ms.map((m, i) => { const done = !!progress.done[m.id], open = a.unlocked(i); return this.b('mis' + (m === cur ? '.cur' : '') + (done ? '.done' : '') + (deck && i === at ? '.sel' : ''), [h('span.num', { text: i + 1 }), h('b', { text: open ? a.mText(m, 'title') : '' }), deck ? '' : h('p', { text: open ? says(i) : '' })], () => (deck ? pick(i) : go(i)), { disabled: !open, 'aria-label': open ? null : t('campaign.locked') }); });
    /** On steel the first tap chooses and tells, the second (or the key) lets go. The one that is next is chosen already. */
    const fill = () => { const m = ms[at], r = (m.open || []).find(c => c.oneWay), G = (m.goals || []).filter(g => !g.from && has(g.key)).slice(0, 3); brief.replaceChildren(h('div.bt', null, h('p.bw', null, h('span', { text: a.mText(m, 'when', true) }), r ? h('span', { text: `${t('hud.oneWay')} ${t('hud.days', { n: r.oneWay })}` }) : ''), h('h2', { text: a.mText(m, 'title') }), h('p.bl', { text: says(at) })), h('div.bg2', null, G.map(g => h('p', null, icon('go', 13), h('span', { text: t(g.key) })))), this.b('go', t('setup.start'), () => go(at))); };
    const scr = h('div.scr', null, this.head(t('title.campaign'), () => this.show('title')), h('div.list', null, rows.length ? h('div.nine', null, rows) : h('p.sub', { text: t('campaign.empty') })), rows.length && deck ? brief : ''); if (rows.length && deck) { fill(); requestAnimationFrame(() => mapSteel(scr, { now: at, done: ms.filter(m => progress.done[m.id]).length })); } return scr;
  }

  options(from) {
    const a = this.app, seg = (k, vals, lab) => h('div.seg', null, vals.map(v => this.b(settings[k] === v ? 'on' : 'v', lab(v), () => { a.setOption(k, v); this.redraw(); }))), onoff = k => seg(k, [true, false], v => t(v ? 'opt.on' : 'opt.off')), row = (key, ctl, note) => h('div.opt', null, h('div', null, h('b', { text: t('opt.' + key) }), note ? h('p', { text: note }) : null), ctl);
    const rng = k => { const r = h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': t('opt.' + k) }); r.value = settings[k]; r.addEventListener('input', () => a.setOption(k, Number(r.value))); return r; };
    return h('div.scr', null, this.head(t('title.options'), () => this.show(from === 'pause' ? 'pause' : 'title')), h('div.list', null, h('div.opts', null,
      row('lang', h('div.seg', null, ['zh', 'en'].map(l => this.b(settings.lang === l ? 'on' : 'v', l === 'zh' ? '中文' : 'English', () => a.setLang(l))))), row('lefty', onoff('lefty'), t('opt.leftyd')), row('music', rng('music')), row('sfx', rng('sfx')), ...(typeof navigator !== 'undefined' && navigator.vibrate ? [row('buzz', onoff('buzz'), t('opt.buzzd'))] : []), row('quality', seg('quality', ['auto', 'high', 'med', 'low'], v => t('opt.q' + v))), row('hints', onoff('hints'), t('opt.hintsd')), row('calm', onoff('calm'), t('opt.calmd'))), this.diag()));
  }
  /** A new version while a match is kept: it waits. He can have it now, but is told what that costs, and has to say so twice. */
  updateHeld() { const s = h('span', { text: t('app.updateHeld') }), b = this.b('u', t('app.updateGo'), () => { if (b.dataset.sure) return this.app.applyUpdate(); b.dataset.sure = 1; s.textContent = t('app.updateLose'); b.textContent = t('app.updateSure'); }); return [s, b]; }
  /** How it runs on this phone, and a report to send when it does not. */
  diag() {
    const P = this.app.perf, line = h('p'), box = h('textarea.rep', { readonly: true, hidden: true, rows: 5 }), show = () => { const q = t('opt.q' + P.tier); line.textContent = (P.fps ? t('opt.perfNow', { f: P.fps, q }) : t('opt.perfNone', { q })) + (P.down ? t('opt.perfDown') : ''); }; show();
    const tm = setInterval(() => { if (!line.isConnected) return clearInterval(tm); show(); }, 500), btn = this.b('v.copy', t('opt.copy'), async () => { const r = await P.copy(); btn.textContent = t(r.ok ? 'opt.copied' : 'opt.copyBy'); if (!r.ok) { box.value = r.text; box.hidden = false; } });
    return h('div.opts.diag', null, h('div.opt.wide', null, h('div', null, h('b', { text: t('opt.perf') }), line), h('div.seg', null, btn)), box);
  }

  pause() { const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.title') }), this.goals(), h('div.menu', null, this.b('go', t('pause.resume'), () => a.togglePause(false), { autofocus: true }), this.b('m', t('title.options'), () => this.show('options', 'pause')), this.b('m', t('pause.restart'), () => a.restart()), this.b('m', t('pause.quit'), () => this.show('quit'))))); }
  /** What is to be done here: in the pause of a mission, beside the menu. */
  goals() { const a = this.app, s = a.session, G = s && s.cfg.mission ? a.goalList() : []; return G.length ? h('div.pgoals', null, G.map(g => h('p' + (g.done ? '.done' : ''), null, icon(g.done ? 'check' : 'go', 15), h('span', { text: g.text })))) : ''; }
  quit() { const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.quit') }), h('p', { text: t('pause.quitAsk') }), h('div.menu', null, this.b('go', t('pause.no'), () => this.show('pause')), this.b('m', t('pause.yes'), () => a.toTitle())))); }

  // ---------------------------------------------------------------- after a match
  /** R: {result, me (index), players, ticks, lesson, won, left} */
  /** Why, with the tide: who broke first and by how much, flung out, or given up. */
  tideWhy(R, key) {
    if (key === 'draw') return t('tide.draw'); const O = R.result.record.outs || [], won = key === 'win', o = won ? O[O.length - 1] : O.find(q => q.p === R.me), how = (o && o.how) || R.result.reason, next = !won && o && O.find(q => q.tick > o.tick), n = (next ? next.tick - o.tick : R.result.record.apart || 0) / 20, s = n < 10 ? String(+Math.max(0.1, n).toFixed(1)) : Math.round(n);
    return t(`tide.${won ? 'win' : 'lose'}${how === 'left' ? 'Left' : how === 'flung' ? 'Flung' : 'Torn'}`, { s });
  }
  result(R) {
    const tide = 'apart' in (R.result.record || {}), even = R.result.reason === 'draw' && R.result.tipper !== R.me /* of three, one may have lost while the others are even */, late = tide ? 0 : Math.round((R.result.closedFor || 0) / 20); /* with the tide the closing has no part in the result */
    const a = this.app, r = R.result, rec = r.record || {}, won = r.reason !== 'noRecord' && R.won, key = r.reason === 'noRecord' ? 'noRecord' : even ? 'draw' : R.left ? 'left' : won ? 'win' : 'lose', cv = h('canvas.chart'), next = R.lesson !== undefined && (won || key === 'noRecord' || even || R.lesson > 0) && R.lesson + 1 < LESSONS.length ? R.lesson + 1 : null, nm = p => t('faction.' + R.players[p].faction + '.short'), say = [];
    if (tide) say.push(this.tideWhy(R, key)); else if (key === 'noRecord') { const w = r.apparent ?? -1, o = (rec.outs || [])[(rec.outs || []).length - 1]; say.push(w >= 0 && o ? t(w === R.me ? 'result.afterYou' : 'result.after', { s: Math.max(0, Math.round((o.tick - rec.doorTick) / 20)), f: nm(w) }) : t('result.nobody')); } else say.push((r.reason === 'tipped' || r.reason === 'draw') && !even && key !== 'left' ? t(r.tipper === R.me ? 'result.tippedYou' : won ? 'result.tippedWin' : 'result.tippedLose', { f: r.tipper >= 0 ? nm(r.tipper) : '' }) : r.reason === 'left' && won ? t('result.leftWin') : t('result.' + key + 'Why')); if (late > 0 && key !== 'noRecord') say.push(t('result.closed', { s: late })); /* told here for the first time, and only here */
    const P = (rec.pulls || []).filter(p => p.kind === 'in' && (tide || p.sooner > 0)).sort((x, y) => (tide ? y.mass - x.mass : y.sooner - x.sooner)).slice(0, 3).sort((x, y) => x.tick - y.tick), top = P.map(p => h('p', null, h('i', { text: mmss(p.tick / 20) }), h('u', { style: `--fc:${R.colours[p.p]}` }), h('span', { text: t((tide ? 'tide.' : 'result.') + (p.p === R.me ? 'pullYou' : 'pull'), { f: nm(p.p), m: p.mass, t: mmss(p.sooner / 20) }) })));
    const btns = h('div.btns', null, next !== null ? this.b('go', t('result.next'), () => a.startLesson(next)) : null, this.b(next !== null ? 'sec' : 'go', t('result.again'), () => a.restart()), next === null ? this.b('sec', t('result.change'), () => { a.toTitle(); this.show('setup'); }) : null, (key === 'noRecord' || late > 0) && a.finishedCampaign() ? this.b('sec', t('result.outside'), () => this.show('outside', { then: () => this.show('result', R) })) : null, this.b('sec', t('result.title'), () => a.toTitle()));
    requestAnimationFrame(() => chart(cv, R)); return h('div.scr', null, h('div.res2.' + key, null, h('div.l', null, h('h1', { text: t('result.' + key) }), say.map(s => h('p.sub', { text: s })), top.length ? h('div.top3', null, h('div.lab', { text: t('result.heavy') }), top) : null, btns), h('div.r', null, h('div.lab', { text: t('result.chart') }), cv)));
  }

  // ---------------------------------------------------------------- the campaign's screens live in campaign.js
  cards(x) { return Camp.cards(this, x); }
  epilogue(R) { return Camp.epilogue(this, R); }
  ending(x) { if (!this.app.endingOwed()) { console.warn('[so] the ending was asked for by something that is not mission 9'); return this.title(); } return Camp.ending(this, x); }
  recordScreen(x) { return Camp.recordScreen(this, x); }
  call(n, x) { const A = this.app.audio; try { return A && A[n] ? A[n](x) : null; } catch (e) { console.warn('[so] audio', e); return null; } }

  /** One light year away. The reports come slower, lower, redder; then none. arg: {lines?, then} */
  outside({ lines, then }) {
    const a = this.app, P = this.call('outside'), AT = [0, 7, 15, 27, 43, 62], DAYS = [2886, 3160, 3200, 3215, 3219, 3221], ST = [1.04, 1.4, 2.6, 7, 17, 60], plan = (Array.isArray(P) && P.length ? P : AT.map((x, i) => [x, DAYS[i]])).map((x, i) => (Array.isArray(x) ? { at: x[0], day: x[1], stretch: ST[i] } : { at: x.at ?? x.t ?? x.second ?? AT[i], day: x.day, stretch: x.stretch ?? ST[i] })), end = plan[plan.length - 1].at + 14;
    const box = h('div.olog'), root = h('div.scr.outside', null, h('div.oh', { text: t('outside.head') }), box, this.b('lnk.skip', t('campaign.skip'), () => fin())); let on = true, i = 0; const t0 = performance.now(), fin = () => { if (!on) return; on = false; a.scene('silence'); then(); }; this.stop = () => { on = false; };
    const show = k => { const p = plan[k], s = p.stretch || 1, last = k === plan.length - 1; box.replaceChildren(h('p', { style: `--red:${(k / (plan.length - 1)).toFixed(2)};--dur:${Math.min(9, 1.2 * s).toFixed(1)}s`, text: `${t('card.day', { d: Math.floor(p.day) })}　${t('app.name')}` }), h('i', { text: lines && lines[k] ? t(lines[k]) : last ? t('outside.none') : t('outside.took', { s: s < 10 ? s.toFixed(1) : Math.round(s) }) })); };
    const loop = () => { if (!on) return; const s = (performance.now() - t0) / 1000; while (i < plan.length && plan[i].at <= s) show(i++); if (s > end) return fin(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); return root;
  }
}

/** Who had pulled how much, when, and when the door closed. Every line carries its own name at its end; the axis ends at the lamp. */
export function chart(c, R) {
  const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return; c.width = W * d; c.height = H * d; const g = c.getContext('2d'), rec = R.result.record || {}, M = rec.mass || []; g.scale(d, d); if (M.length < 2) return;
  const n = R.players.length, fin = M[M.length - 1], end = Math.max(rec.endTick || 0, fin[0]), most = Math.max(12, ...M.map(m => Math.max(...m.slice(1, 1 + n)))), top = most * 1.08, name = i => { const f = t('faction.' + R.players[i].faction + '.short'); return i === R.me ? t('result.you', { f }) : f; };
  g.textBaseline = 'middle'; g.font = `500 15px ${FONT}`; const vw = Math.max(...R.players.map((p, i) => g.measureText(fin[1 + i]).width)); g.font = `400 13px ${FONT}`; const room = Math.max(...R.players.map((p, i) => g.measureText(name(i)).width)) + vw + 24, x0 = 4, x1 = W - room, y0 = H - 26, X = k => x0 + k / end * (x1 - x0), Y = v => y0 - v / top * (y0 - 26);
  g.fillStyle = 'rgba(176,204,255,.28)'; g.fillRect(x0, y0, x1 - x0, 1); g.fillStyle = 'rgba(176,204,255,.13)'; g.fillRect(x0, Y(most), x1 - x0, 1); g.font = `400 12px ${FONT}`; g.textAlign = 'center'; const step = [1200, 2400, 4800].find(n => X(n) - X(0) >= 44) || 6000; for (let k = step; k < end - step * 0.25; k += step) { g.fillStyle = 'rgba(176,204,255,.4)'; g.fillRect(X(k), y0, 1, 5); g.fillStyle = COL.dim; g.fillText(mmss(k / 20), X(k), H - 9); }
  if (rec.doorTick && !('apart' in rec)) { const x = X(rec.doorTick), r = x > W * 0.5; g.fillStyle = 'rgba(238,243,251,.05)'; g.fillRect(x, 20, x1 - x, y0 - 20); g.fillStyle = 'rgba(238,243,251,.9)'; g.fillRect(x - 0.5, 20, 1, y0 - 20); g.textAlign = r ? 'right' : 'left'; g.fillStyle = COL.paper; g.fillText(t('result.door', { t: mmss(rec.doorTick / 20) }), x, 10); }
  for (let k = n - 1; k >= 0; k--) { const q = (k + R.me) % n, col = R.colours[q], mine = q === R.me; g.beginPath(); let last = 0; M.forEach((m, i) => { const v = m[1 + q]; if (i) { g.lineTo(X(m[0]), Y(last)); g.lineTo(X(m[0]), Y(v)); } else g.moveTo(X(m[0]), Y(v)); last = v; }); g.lineTo(x1, Y(last)); g.strokeStyle = col; g.lineWidth = mine ? 2 : 1.25; g.lineJoin = 'miter'; if (!mine) g.setLineDash(k === 1 ? [7, 4] : [2, 4]); g.stroke(); g.setLineDash([]); if (mine) { g.lineTo(x1, y0); g.lineTo(x0, y0); g.closePath(); const F = g.createLinearGradient(0, Y(most), 0, y0); F.addColorStop(0, rgba(col, 0.16)); F.addColorStop(1, rgba(col, 0.03)); g.fillStyle = F; g.fill(); } }
  const L = R.players.map((p, i) => ({ i, y: Y(fin[1 + i]) })).sort((a, b) => a.y - b.y); L.forEach((l, k) => { if (k) l.y = Math.max(l.y, L[k - 1].y + 19); }); for (let k = L.length - 1, m = y0 - 8; k >= 0; k--, m -= 19) L[k].y = Math.min(L[k].y, m); g.textAlign = 'left'; for (const l of L) { g.fillStyle = R.colours[l.i]; g.font = `500 15px ${FONT}`; g.fillText(fin[1 + l.i], x1 + 10, l.y); g.font = `400 13px ${FONT}`; g.fillText(name(l.i), x1 + 10 + vw + 8, l.y); }
  const G = g.createRadialGradient(x1, y0, 0, x1, y0, 16); G.addColorStop(0, 'rgba(255,120,50,.6)'); G.addColorStop(1, 'rgba(255,90,40,0)'); g.fillStyle = G; g.fillRect(x1 - 16, y0 - 16, 32, 32); g.fillStyle = '#ff9a5c'; g.beginPath(); g.arc(x1, y0, 3, 0, 7); g.fill();
}
