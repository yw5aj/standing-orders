import { t, has } from './i18n.js';
import { h, icon } from './dom.js';
import { settings, setSetting, progress, saveProgress } from './settings.js';
import { FCOL, COL, FONT } from './theme.js';
import { mmss } from './geom.js';
import { backdrop } from './backdrop.js';
import { facts } from './turning.js';
import { mine, playable, load, forget } from './mymatches.js';
const FACTIONS = ['ebb', 'wane', 'chord'];

/** Squad Six. The emblem and the order it was given; nothing else, anywhere. */
export function six(state) { return h('div.six.' + state, null, h('span.em', null, icon('hold', 18), h('i', { text: '6' })), h('span.od', { text: t(state === 'rest' ? 'hud.orderRest' : 'hud.orderHold') })); }
/** The three peoples are named after moon phases: new, full, half. */
export function moon(f) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 34 34'); s.setAttribute('class', 'moon'); s.setAttribute('aria-hidden', 'true');
  const add = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); s.append(e); }, c = FCOL[f];
  if (f === 'wane') add('circle', { cx: 17, cy: 17, r: 14, fill: c }); else { add('circle', { cx: 17, cy: 17, r: 13, fill: '#08070a', stroke: c, 'stroke-width': 2.5 }); if (f === 'chord') add('path', { d: 'M17 4a13 13 0 0 1 0 26z', fill: c }); }
  return s;
}

export class Screens {
  constructor(app, root) { this.app = app; this.root = root; this.cur = null; }
  show(name, arg) { this.stop && this.stop(); this.stop = null; this.cur = name; this.arg = arg; this.root.replaceChildren(name ? this[name](arg) : ''); if (!name) this.root.replaceChildren(); const f = this.root.querySelector('[autofocus]'); if (f && this.app.keyboard) f.focus(); }
  redraw() { if (this.cur) { const l = this.root.querySelector('.list'), y = l ? l.scrollTop : 0; this.show(this.cur, this.arg); const n = this.root.querySelector('.list'); if (n) n.scrollTop = y; } }
  b(c, text, go, extra) { return h('button.' + c, { type: 'button', on: { click: () => { this.app.sound('tap'); go(); } }, ...extra }, text); }
  head(title, back) { return h('div.head', null, h('button.lnk', { type: 'button', on: { click: () => { this.app.sound('tap'); back(); } } }, icon('back', 20), t('setup.back')), h('h1', { text: title }), h('span', { style: 'width:80px' })); }

  title() {
    const a = this.app, ms = a.missions(), cur = a.currentMission(), cv = h('canvas.bg'), any = Object.keys(progress.done).length > 0, rest = ms.length && ms.every(m => progress.done[m.id]);
    const lang = this.b('lnk.lang', settings.lang === 'zh' ? 'English' : '中文', () => a.setLang(settings.lang === 'zh' ? 'en' : 'zh'));
    const menu = h('div.menu', null,
      cur ? this.b('hot', [h('span', { text: t(any ? 'title.continue' : 'title.first') }), h('i', { text: a.mText(cur, 'title', true) })], () => a.startMission(cur)) : null,
      ms.length ? this.b('m', t('title.campaign'), () => this.show('campaign')) : null,
      this.b(cur ? 'm' : 'hot', t('title.skirmish'), () => this.show('setup')),
      this.b('m', t('title.watch'), () => this.show('watch')),
      this.b('m', t('title.options'), () => this.show('options', 'title')));
    const foot = h('div.foot', null, a.updateReady ? [h('span', { text: t('app.update') }), this.b('u', t('app.updateGo'), () => a.applyUpdate())] : a.offlineReady ? h('span', { text: t('app.offline') }) : '');
    this.scene(cv, 'title');
    return h('div.scr.ttl' + (settings.lang === 'en' ? '.en' : ''), null, cv, h('div.col', null, h('h1', { text: t('app.name') }), h('p', { text: t('app.sub') }), menu), lang, rest ? h('div.sixr', null, six('rest')) : null, foot);
  }
  /** Our own picture at once; on the title the renderer's shot takes over as soon as it has one. */
  scene(cv, mood, dry) {
    const bg = backdrop(cv, mood, dry); let shot = null; let af = null; this.mood = m => { bg.set(m); if (dry) af = this.app.afterglow(af, m, on => cv.classList.toggle('gone', on)); }; this.stop = () => { bg.stop(); shot && shot(); af && af.stop(); };
    if (mood === 'title') shot = this.app.titleShot(() => { cv.classList.add('gone'); setTimeout(() => bg.stop(), 900); });
  }

  /** Story cards: one thought per screen, tap anywhere to go on. arg: {cards, m, then} */
  cards({ cards, m, then, dry }) {
    const a = this.app, cv = h('canvas.bg'); let i = -1, at = 0, over = false; const who = h('b.who'), tx = h('p.say'), dots = h('div.dots', null, cards.map(() => h('i'))), cap = h('div.cap');
    const end = () => { if (over) return; over = true; then(); };
    const go = () => { if (over || performance.now() - at < 250) return; at = performance.now(); i++; if (i >= cards.length) return end(); const c = cards[i], txt = typeof c === 'string' ? { text: c } : c; who.textContent = txt.who ? a.who(txt.who) : ''; who.hidden = !txt.who; tx.textContent = t(txt.text); a.cue(txt.text); tx.style.animation = 'none'; void tx.offsetWidth; tx.style.animation = ''; dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k <= i)); if (txt.scene || i === 0) this.mood && this.mood(txt.scene || 'river'); if (i) a.sound('tap'); };
    const first = cards[0]; this.scene(cv, (first && first.scene) || 'river', dry); const w = m && a.mText(m, 'when', true); cap.textContent = w || '';
    const root = h('div.scr.cards', { on: { click: e => { if (!e.target.closest('.skip')) go(); } } }, cv, cap, this.b('lnk.skip', t('campaign.skip'), end), h('div.box', null, who, tx), h('div.nx', null, dots, h('button.next', { type: 'button', 'aria-label': t('campaign.next') }, icon('fast', 22))));
    go(); return root;
  }

  setup() {
    const a = this.app, S = progress.setup, maps = a.maps(); if (S.foe === S.me) S.foe = FACTIONS.find(f => f !== S.me); if (!maps.includes(S.map)) S.map = maps[0];
    const save = () => { saveProgress(); this.redraw(); };
    a.audio && a.audio.prepare && a.audio.prepare(S.me);
    const mine = h('div.fac', { role: 'radiogroup', 'aria-label': t('setup.me') }, FACTIONS.map(f => this.b(S.me === f ? 'on' : 'f', [moon(f), h('div', null, h('b', { text: t('faction.' + f + '.name') }), h('small', { text: t('faction.' + f + '.plays') }), h('p', { text: t('faction.' + f + '.line') }))], () => { S.me = f; if (S.foe === f) S.foe = FACTIONS.find(x => x !== f); save(); }, { role: 'radio', 'aria-checked': String(S.me === f), style: `--fc:${FCOL[f]}` })));
    const foe = h('div.seg', null, FACTIONS.map(f => this.b(S.foe === f ? 'on' : 'f', [moon(f), t('faction.' + f + '.name')], () => { S.foe = f; save(); }, { disabled: S.me === f, style: `--fc:${FCOL[f]}` })));
    const lev = h('div.seg', null, [1, 2, 3].map(l => this.b(S.level === l ? 'on' : 'l', t('setup.l' + l), () => { S.level = l; save(); })));
    const mp = maps.length > 1 ? h('div.seg.maps', null, maps.map(m => this.b(S.map === m ? 'on' : 'm', [this.thumb(m), h('span', { text: t('map.' + m) })], () => { S.map = m; save(); }))) : null;
    return h('div.scr', null, this.head(t('setup.title'), () => this.show('title')), h('div.set', null, h('div', null, h('div.lab', { text: t('setup.me') }), mine),
      h('div.rgt', null, h('div.lab', { text: t('setup.foe') }), foe, h('div.lab.gap', null, t('setup.level'), h('i', { text: t('setup.l' + S.level + 'd') })), lev, mp && h('div.lab.gap', null, t('map.title'), h('i', { text: a.has('map.' + S.map + 'd') ? t('map.' + S.map + 'd') : '' })), mp, this.b('go', t('setup.start'), () => a.startSkirmish(), { style: 'margin-top:auto' }))));
  }

  /** The ground itself, tiny: what a map is about can be seen before it is read. */
  thumb(id) {
    const c = h('canvas.th'); let m = null; try { m = this.app.m.maps.getMap && this.app.m.maps.getMap(id); } catch { /* no picture then */ } if (!m || !m.terrain) return c; c.width = m.w; c.height = m.h; const g = c.getContext('2d'), im = g.createImageData(m.w, m.h), P = [[34, 29, 37], [84, 70, 72], [8, 7, 10], [214, 92, 40]];
    for (let i = 0; i < m.w * m.h; i++) im.data.set([...(P[m.terrain[i]] || P[0]), 255], i * 4); g.putImageData(im, 0, 0); g.fillStyle = '#ffd9b0'; for (const w of m.wells || []) g.fillRect((w.x >> 8) - 1, (w.y >> 8) - 1, 3, 3); g.fillStyle = '#c9deff'; for (const w of m.starts || []) g.fillRect((w.x >> 8) - 2, (w.y >> 8) - 2, 5, 5); return c;
  }

  campaign() {
    const a = this.app, ms = a.missions(), cur = a.currentMission(), any = progress.done[ms[0] && ms[0].id], all = ms.length && ms.every(m => progress.done[m.id]);
    const rows = ms.map((m, i) => { const done = !!progress.done[m.id], open = a.unlocked(i), me = m === cur; return this.b('mis' + (me ? '.cur' : done ? '.done' : ''), [h('span.num', { text: i + 1 }), h('b', { text: open ? a.mText(m, 'title') : '' }), h('p', { text: open ? a.mText(m, 'line') : '' })], () => a.startMission(m), { disabled: !open, 'aria-label': open ? null : t('campaign.locked') }); });
    const head = this.head(t('campaign.title'), () => this.show('title')); if (any) head.lastChild.replaceChildren(six(all ? 'rest' : 'grey')); head.lastChild.removeAttribute('style'); head.lastChild.className = 'hs';
    return h('div.scr', null, head, h('div.list', null, rows.length ? h('div.nine', null, rows) : h('p', { text: t('campaign.empty') })));
  }

  /** Matches to watch. tab: 'demos' (two bots, nine picked matches) or 'own'. Who wins is not said for the demos. */
  watch(tab = 'demos') {
    const a = this.app, L = settings.lang, own = tab === 'own', box = h('div.nine.films'), note = s => box.replaceChildren(h('p.none', { text: s })), length = d => mmss(d.ticks / 20), go = d => { a.unlock(); a.fullscreen(); this.show('theatre', { demo: d, list: tab }); };
    const card = (d, title, line, meta, on, off) => this.b('mis.film', [this.thumb(d.map), h('b', { text: title }), h('p', { text: line }), h('small', null, moon(d.players[0].faction), moon(d.players[1].faction), h('span', { text: meta }))], on, { disabled: off, style: `--a:${FCOL[d.players[0].faction]};--b:${FCOL[d.players[1].faction]}` });
    if (own) {
      const l = mine(); if (!l.length) note(t('watch.none')); else box.replaceChildren(...l.map(d => {
        const i = Math.max(0, d.players.findIndex(p => p.controller === 'human')), ok = playable(d), day = new Date(d.at).toLocaleDateString(L === 'zh' ? 'zh-CN' : 'en-US', { month: 'numeric', day: 'numeric' }), r = d.winner < 0 ? 'drew' : d.winner === i ? 'won' : 'lost', del = this.b('del', icon('trash', 20), () => { if (del._sure) { forget(d.id); this.redraw(); return; } del._sure = true; del.replaceChildren(t('watch.sure')); setTimeout(() => { del._sure = false; del.replaceChildren(icon('trash', 20)); }, 3000); }, { 'aria-label': t('watch.del') });
        return h('div.filmbox', null, card(d, t('watch.' + r), ok ? `${t('faction.' + d.players[0].faction + '.name')} · ${t('faction.' + d.players[1].faction + '.name')}` : t('watch.old'), `${t('map.' + d.map)}  ${length(d)}  ${day}`, () => { const f = load(d.id); f && f.cmds ? go(f) : note(t('watch.fail')); }, !ok), del); }));
    } else import('../demos.js').then(m => box.replaceChildren(...m.DEMOS.map(d => card(d, d.title[L] || d.title.zh, d.why[L] || d.why.zh, `${t('map.' + d.map)}  ${length(d)}`, () => go(d))))).catch(e => { console.warn('[so] demos', e); note(t('watch.fail')); });
    const tabs = h('div.seg.ftabs', null, ['demos', 'own'].map(k => this.b(k === tab ? 'on' : 'v', t('watch.' + k), () => this.show('watch', k)))), head = this.head(t('watch.title'), () => this.show('title')); head.lastChild.replaceWith(tabs); return h('div.scr', null, head, h('div.list', null, box));
  }
  theatre({ demo, list }) {
    const box = h('div.theatre'); let on = true, w = null; this.stop = () => { on = false; w && w.dispose(); };
    import('./watch.js').then(m => { if (!on) return; w = this.app.watcher = new m.Watch(this.app, demo, list); box.replaceChildren(w.root); }).catch(e => { console.error('[so] replay', e); if (on) this.show('watch', list); }); return box;
  }

  options(from) {
    const a = this.app, seg = (k, vals, lab) => h('div.seg', null, vals.map(v => this.b(settings[k] === v ? 'on' : 'v', lab(v), () => { a.setOption(k, v); this.redraw(); })));
    const onoff = k => seg(k, [true, false], v => t(v ? 'opt.on' : 'opt.off')), row = (key, ctl, note, wide) => h('div.opt' + (wide ? '.wide' : ''), null, h('div', null, h('b', { text: t('opt.' + key) }), note ? h('p', { text: note }) : null), ctl);
    const rng = k => { const r = h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': t('opt.' + k) }); r.value = settings[k]; r.addEventListener('input', () => a.setOption(k, Number(r.value))); return r; };
    const u = settings.units;
    return h('div.scr', null, this.head(t('opt.title'), () => (from === 'pause' ? this.show('pause') : this.show('title'))), h('div.list', null, h('div.opts', null,
      row('lang', h('div.seg', null, ['zh', 'en'].map(l => this.b(settings.lang === l ? 'on' : 'v', l === 'zh' ? '中文' : 'English', () => a.setLang(l))))), row('lefty', onoff('lefty'), t('opt.leftyd')),
      row('music', rng('music')), row('sfx', rng('sfx')), row('quality', seg('quality', ['auto', 'high', 'med', 'low'], v => t('opt.q' + v))), row('hints', onoff('hints')),
      row('units', seg('units', ['plain', 'stance', 'auto'], v => t('opt.' + v)), t('opt.units' + u[0].toUpperCase() + u.slice(1)), true), row('light', onoff('light'), t('opt.lightd')), row('link', onoff('link'), t('opt.linkd')), row('fear', onoff('fear'), t('opt.feard'))), h('p.sub', { style: 'margin-top:12px', text: t('opt.next') }), this.diag()));
  }

  /** How it runs on this phone, and a report to send when it does not. */
  diag() {
    const P = this.app.perf, line = h('p'), box = h('textarea.rep', { readonly: true, hidden: true, rows: 5 }), show = () => { const q = t('opt.q' + P.tier); line.textContent = (P.fps ? t('opt.perfNow', { f: P.fps, q }) : t('opt.perfNone', { q })) + (settings.quality === 'auto' && P.auto === 'low' ? t('opt.perfDown') : ''); }; show();
    const tm = setInterval(() => { if (!line.isConnected) return clearInterval(tm); show(); }, 500); setTimeout(show, 0);
    const btn = this.b('v.copy', t('opt.copy'), async () => { const r = await P.copy(); btn.textContent = t(r.ok ? 'opt.copied' : 'opt.copyBy'); if (!r.ok) { box.value = r.text; box.hidden = false; } });
    return h('div.opts.diag', null, h('div.opt.wide', null, h('div', null, h('b', { text: t('opt.perf') }), line), h('div.seg', null, btn)), box);
  }

  pause() {
    const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.title') }), h('p', { text: t('pause.note') }), h('div.menu', null, this.b('go', t('pause.resume'), () => a.togglePause(false), { autofocus: true }), this.b('m', t('pause.options'), () => this.show('options', 'pause')), this.b('m', t('pause.restart'), () => a.restart()), this.b('m', t('pause.quit'), () => this.show('quit')))));
  }
  quit() { const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.quit') }), h('p', { text: t('pause.quitAsk') }), h('div.menu', null, this.b('go', t('pause.no'), () => this.show('pause')), this.b('m', t('pause.yes'), () => a.toTitle())))); }

  result(R) {
    const a = this.app, m = R.mission; this.stop = null; if (m) return this.epilogue(R);
    const tp = R.turn, cv = h('canvas'), F = facts({ log: R.log, samples: R.samples, who: R.who, won: !!R.won, hit: R.coreHit }), v = o => { const x = { ...o, u: o.unit ? t('unit.' + o.unit) : '' }; for (const k of ['t', 't2']) if (x[k] !== undefined) x[k] = mmss(x[k] / 20); return x; };
    const text = F.list.length ? null : tp ? t('turn.' + tp.key, { t: mmss(tp.tick / 20), u: tp.unit ? t('unit.' + tp.unit) : '', n: tp.n ?? '' }) : t(R.ticks < 900 ? 'result.quick' : 'result.none');
    const dd = R.deaths || [], by = {}; for (const d of dd) by[d.why] = (by[d.why] || 0) + 1; const why = dd.length ? t(dd.length > 1 ? 'fact.mine' : 'fact.mine1', { n: dd.length, x: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => t('cause.' + k, { n })).join(settings.lang === 'zh' ? '，' : ', ') }) : ''; if (why) F.list = F.list.filter(f => !/Mine$/.test(f.key) || !/fight/.test(f.key)).slice(0, 2);
    const btns = h('div.btns', null, this.b('go', t('result.again'), () => a.restart()), this.b('sec', t('result.change'), () => { a.toTitle(); this.show('setup'); }), this.b('sec', t('result.title'), () => a.toTitle()));
    const out = R.won === null ? 'draw' : R.won ? 'winSkirmish' : 'lose', last = R.won !== null && F.last ? t(F.last.key, { u: F.last.unit ? t('unit.' + F.last.unit) : '' }) : ''; R.facts = F.list; requestAnimationFrame(() => chart(cv, R));
    return h('div.scr', null, h('div.res2', null, h('div.l', null, h('h1', { text: t('result.' + out) }), h('p.sub', { text: `${t('result.time', { t: mmss(R.ticks / 20) })}${last ? '  ' + last : ''}`, style: 'margin-bottom:0' }), h('div.facts', null, text ? h('p', { text }) : F.list.map((f, i) => h('p', null, h('i', { text: i + 1 }), h('span', { text: t(f.key, v(f.vars)) }))), why ? h('p.why', null, h('i', { text: '!' }), h('span', { text: why })) : null), btns), h('div.r', null, h('div.lab', null, h('span', { text: t('result.chart') }), R.replay ? this.b('sec.rp', [icon('film', 18), t('result.replay')], () => { const d = load(R.replay); if (d && d.cmds) this.show('theatre', { demo: d, list: 'own' }); }) : null), cv)));
  }
  /** After a mission: its one line, and on. */
  epilogue(R) {
    const a = this.app, m = R.mission, next = R.won ? a.nextMission(m) : null, line = (!R.won && R.reason && a.mText(m, 'lost_' + R.reason, true)) || a.mText(m, R.won ? 'won' : 'lost', true) || a.mText(m, 'title');
    return h('div.scr.epi', null, h('h1.own', { text: line }), h('div.btns', null, next ? this.b('go', t('result.goOn'), () => a.startMission(next)) : this.b('go', t('result.retry'), () => a.restart()), this.b('sec', t('result.title'), () => a.toTitle())));
  }
}

function chart(c, R) {
  const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return; c.width = W * d; c.height = H * d; const g = c.getContext('2d'); g.scale(d, d); const S = R.samples; if (S.length < 2) return;
  const end = S[S.length - 1].tick, top = Math.max(300, ...S.map(s => Math.max(s.a, s.b))) * 1.12, X = k => 4 + k / end * (W - 52), Y = v => H - 24 - v / top * (H - 44);
  g.fillStyle = '#111722'; g.fillRect(0, 0, W, H - 22); g.font = `12px ${FONT}`; g.textAlign = 'center'; for (let m = 60; m * 20 < end; m += end > 8000 ? 120 : 60) { g.fillStyle = 'rgba(168,159,155,.25)'; g.fillRect(X(m * 20), 0, 1, H - 22); g.fillStyle = COL.dim; if (X(m * 20) < W - 16) g.fillText(mmss(m), X(m * 20), H - 7); }
  const line = k => { g.beginPath(); S.forEach((s, i) => (i ? g.lineTo(X(s.tick), Y(s[k])) : g.moveTo(X(s.tick), Y(s[k])))); }; g.lineJoin = 'round';
  // yours: filled, thick, named at its end. Theirs: thin and broken.
  line('a'); g.lineTo(X(end), H - 22); g.lineTo(X(S[0].tick), H - 22); g.closePath(); g.globalAlpha = 0.16; g.fillStyle = FCOL[R.me]; g.fill(); g.globalAlpha = 1; line('b'); g.setLineDash([5, 5]); g.strokeStyle = FCOL[R.foe]; g.lineWidth = 1.8; g.stroke(); g.setLineDash([]); line('a'); g.strokeStyle = FCOL[R.me]; g.lineWidth = 4; g.stroke();
  const L = S[S.length - 1]; let ya = Y(L.a), yb = Y(L.b); if (Math.abs(ya - yb) < 17) { const up = ya <= yb; ya = Math.max(10, Math.min(H - 46, (ya + yb) / 2 + (up ? -9 : 9))); yb = ya + (up ? 18 : -18); } g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 14px ${FONT}`; g.fillStyle = FCOL[R.me]; g.fillText(t('result.you'), X(end) + 7, ya); g.font = `12px ${FONT}`; g.fillStyle = FCOL[R.foe]; g.fillText(t('hud.foe'), X(end) + 7, yb);
  (R.facts || []).forEach((f, i) => { const x = Math.max(9, X(f.tick)); g.fillStyle = 'rgba(201,222,255,.55)'; g.fillRect(x - 0.5, 18, 1, H - 40); g.fillStyle = COL.call; g.fillRect(x - 9, 0, 18, 18); g.fillStyle = COL.ink; g.textAlign = 'center'; g.font = `700 12px ${FONT}`; g.fillText(i + 1, x, 9.5); });
}
