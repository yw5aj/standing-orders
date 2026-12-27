import { t, has } from './i18n.js';
import { h, icon } from './dom.js';
import { settings, setSetting, progress, saveProgress } from './settings.js';
import { FCOL, COL, FONT } from './theme.js';
import { mmss } from './geom.js';
const FACTIONS = ['ebb', 'wane', 'chord'];

/** The three peoples are named after moon phases: new, full, half. */
export function moon(f) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 34 34'); s.setAttribute('class', 'moon'); s.setAttribute('aria-hidden', 'true');
  const add = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); s.append(e); }, c = FCOL[f];
  if (f === 'wane') add('circle', { cx: 17, cy: 17, r: 14, fill: c }); else { add('circle', { cx: 17, cy: 17, r: 13, fill: '#0d1a22', stroke: c, 'stroke-width': 2.5 }); if (f === 'chord') add('path', { d: 'M17 4a13 13 0 0 1 0 26z', fill: c }); }
  return s;
}

export class Screens {
  constructor(app, root) { this.app = app; this.root = root; this.cur = null; }
  show(name, arg) { this.stop && this.stop(); this.stop = null; this.cur = name; this.arg = arg; this.root.replaceChildren(name ? this[name](arg) : ''); if (!name) this.root.replaceChildren(); const f = this.root.querySelector('[autofocus]'); if (f && this.app.keyboard) f.focus(); }
  redraw() { if (this.cur) { const l = this.root.querySelector('.list'), y = l ? l.scrollTop : 0; this.show(this.cur, this.arg); const n = this.root.querySelector('.list'); if (n) n.scrollTop = y; } }
  b(c, text, go, extra) { return h('button.' + c, { type: 'button', on: { click: () => { this.app.sound('tap'); go(); } }, ...extra }, text); }
  head(title, back) { return h('div.head', null, h('button.lnk', { type: 'button', on: { click: () => { this.app.sound('tap'); back(); } } }, icon('back', 20), t('setup.back')), h('h1', { text: title }), h('span', { style: 'width:80px' })); }

  title() {
    const a = this.app, ms = a.missions(), cur = a.currentMission(), cv = h('canvas'), any = Object.keys(progress.done).length > 0;
    const lang = this.b('lnk.lang', settings.lang === 'zh' ? 'English' : '中文', () => a.setLang(settings.lang === 'zh' ? 'en' : 'zh'));
    const menu = h('div.menu', null,
      cur ? this.b('hot', any ? t('title.continue') : t('title.first'), () => a.startMission(cur)) : null,
      cur ? null : this.b('hot', t('title.skirmish'), () => this.show('setup')),
      ms.length ? this.b('m', t('title.campaign'), () => this.show('campaign')) : null,
      cur ? this.b('m', t('title.skirmish'), () => this.show('setup')) : null,
      this.b('m', t('title.options'), () => this.show('options', 'title')));
    const foot = h('div.foot', null, a.updateReady ? [h('span', { text: t('app.update') }), this.b('u', t('app.updateGo'), () => a.applyUpdate())] : a.offlineReady ? h('span', { text: t('app.offline') }) : '');
    this.stop = tideHorizon(cv);
    return h('div.scr.ttl', null, cv, h('div.word' + (settings.lang === 'en' ? '.en' : ''), null, h('h1', { text: t('app.name') }), h('p', { text: t('app.sub') })), lang, menu, foot);
  }

  setup() {
    const a = this.app, S = progress.setup, maps = a.maps(); if (S.foe === S.me) S.foe = FACTIONS.find(f => f !== S.me); if (!maps.includes(S.map)) S.map = maps[0];
    const save = () => { saveProgress(); this.redraw(); };
    a.audio && a.audio.prepare && a.audio.prepare(S.me);
    const mine = h('div.fac', { role: 'radiogroup', 'aria-label': t('setup.me') }, FACTIONS.map(f => this.b(S.me === f ? 'on' : 'f', [moon(f), h('div', null, h('b', { text: t('faction.' + f + '.name') }), h('small', { text: t('faction.' + f + '.plays') }), h('p', { text: t('faction.' + f + '.line') }))], () => { S.me = f; if (S.foe === f) S.foe = FACTIONS.find(x => x !== f); save(); }, { role: 'radio', 'aria-checked': String(S.me === f), style: `--fc:${FCOL[f]}` })));
    const foe = h('div.seg', null, FACTIONS.map(f => this.b(S.foe === f ? 'on' : 'f', [moon(f), t('faction.' + f + '.name')], () => { S.foe = f; save(); }, { disabled: S.me === f, style: `--fc:${FCOL[f]}` })));
    const lev = h('div.seg', null, [1, 2, 3].map(l => this.b(S.level === l ? 'on' : 'l', t('setup.l' + l), () => { S.level = l; save(); })));
    const mp = maps.length > 1 ? h('div.seg', null, maps.map(m => this.b(S.map === m ? 'on' : 'm', t('map.' + m), () => { S.map = m; save(); }))) : null;
    return h('div.scr', null, this.head(t('setup.title'), () => this.show('title')), h('div.set', null, h('div', null, h('div.lab', { text: t('setup.me') }), mine),
      h('div.rgt', null, h('div.lab', { text: t('setup.foe') }), foe, h('div.lab', { text: t('setup.level'), style: 'margin-top:10px' }), lev, h('div.sub', { style: 'margin-bottom:6px', text: t('setup.l' + S.level + 'd') }), mp && h('div.lab', { text: t('map.title') }), mp, this.b('go', t('setup.start'), () => a.startSkirmish(), { style: 'margin-top:auto' }))));
  }

  campaign() {
    const a = this.app, ms = a.missions(), cur = a.currentMission();
    const rows = ms.map((m, i) => { const done = !!progress.done[m.id], open = a.unlocked(i), me = m === cur; return this.b('mis' + (me ? '.cur' : ''), [h('span.num', { text: i + 1 }), h('div', null, h('b', { text: a.mText(m, 'title') }), h('p', { text: open ? a.mText(m, 'line') : t('campaign.locked') })), h('span.stt', { text: done ? t('campaign.done') : open ? t('campaign.start') : '' })], () => a.startMission(m), { disabled: !open }); });
    return h('div.scr', null, this.head(t('campaign.title'), () => this.show('title')), h('div.list', null, rows.length ? rows : h('p', { text: t('campaign.empty') })));
  }

  options(from) {
    const a = this.app, seg = (k, vals, lab) => h('div.seg', null, vals.map(v => this.b(settings[k] === v ? 'on' : 'v', lab(v), () => { a.setOption(k, v); this.redraw(); })));
    const onoff = k => seg(k, [true, false], v => t(v ? 'opt.on' : 'opt.off')), row = (key, ctl, note, wide) => h('div.opt' + (wide ? '.wide' : ''), null, h('div', null, h('b', { text: t('opt.' + key) }), note ? h('p', { text: note }) : null), ctl);
    const rng = k => { const r = h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': t('opt.' + k) }); r.value = settings[k]; r.addEventListener('input', () => a.setOption(k, Number(r.value))); return r; };
    const u = settings.units;
    return h('div.scr', null, this.head(t('opt.title'), () => (from === 'pause' ? this.show('pause') : this.show('title'))), h('div.list', null, h('div.opts', null,
      row('lang', h('div.seg', null, ['zh', 'en'].map(l => this.b(settings.lang === l ? 'on' : 'v', l === 'zh' ? '中文' : 'English', () => a.setLang(l))))), row('lefty', onoff('lefty'), t('opt.leftyd')),
      row('music', rng('music')), row('sfx', rng('sfx')), row('quality', seg('quality', ['auto', 'low', 'high'], v => t('opt.q' + v))), row('hints', onoff('hints')),
      row('units', seg('units', ['plain', 'stance', 'auto'], v => t('opt.' + v)), t('opt.units' + u[0].toUpperCase() + u.slice(1)), true), row('link', onoff('link'), t('opt.linkd')), row('fear', onoff('fear'), t('opt.feard'))), h('p.sub', { style: 'margin-top:12px', text: t('opt.next') })));
  }

  pause() {
    const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.title') }), h('p', { text: t('pause.note') }), h('div.menu', null, this.b('go', t('pause.resume'), () => a.togglePause(false), { autofocus: true }), this.b('m', t('pause.options'), () => this.show('options', 'pause')), this.b('m', t('pause.restart'), () => a.restart()), this.b('m', t('pause.quit'), () => this.show('quit')))));
  }
  quit() { const a = this.app; return h('div.scr.over', null, h('div.pan', null, h('h1', { text: t('pause.quit') }), h('p', { text: t('pause.quitAsk') }), h('div.menu', null, this.b('go', t('pause.no'), () => this.show('pause')), this.b('m', t('pause.yes'), () => a.toTitle())))); }

  result(R) {
    const a = this.app, m = R.mission, next = m && R.won ? a.nextMission(m) : null, tp = R.turn, cv = h('canvas');
    const text = tp ? t('turn.' + tp.key, { t: mmss(tp.tick / 20), u: tp.unit ? t('unit.' + tp.unit) : '', n: tp.n ?? '' }) : t('result.none');
    const btns = h('div.btns', null, next ? this.b('go', t('result.next'), () => a.startMission(next)) : m && !R.won ? this.b('go', t('result.retry'), () => a.restart()) : this.b('go', t('result.again'), () => a.restart()), m ? null : this.b('sec', t('result.change'), () => { a.toTitle(); this.show('setup'); }), this.b('sec', t('result.title'), () => a.toTitle()));
    const out = R.won === null ? 'draw' : R.won ? (m ? 'win' : 'winSkirmish') : 'lose', w = m && a.mText(m, R.won ? 'won' : 'lost', true);
    requestAnimationFrame(() => chart(cv, R)); this.stop = null;
    return h('div.scr', null, h('div.res2', null, h('div.l', null, h('h1', { text: t('result.' + out) }), h('p.sub', { text: t('result.time', { t: mmss(R.ticks / 20) }), style: 'margin-bottom:0' }), w ? h('p', { text: w }) : null, h('div.tl', { text: t('result.turning') }), h('p.turn', { text }), btns), h('div.r', null, h('div.lab', null, h('span', { text: t('result.chart') }), h('span.key', { style: '--k:' + FCOL[R.me], text: t('result.you') }), h('span.key', { style: '--k:' + FCOL[R.foe], text: t('result.foe') })), cv)));
  }
}

/** Title picture: the match's own tide clock, 45 s up and 45 s down, as a horizon. */
function tideHorizon(c) {
  let raf = 0, on = true; const g = c.getContext('2d'), stars = Array.from({ length: 150 }, (_, i) => [((i * 7919) % 997) / 997, ((i * 104729) % 991) / 991, ((i * 31) % 17) / 17]); const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const draw = now => {
    if (!on) return; raf = requestAnimationFrame(draw); const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = W * d; c.height = H * d; } g.setTransform(d, 0, 0, d, 0, 0);
    const T = still ? 12 : now / 1000, bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d1a22'); bg.addColorStop(1, '#1d3a48'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const [x, y, r] of stars) { g.fillStyle = `rgba(226,238,244,${0.25 + r * 0.55})`; g.fillRect(x * W, y * H * 0.7, r > 0.8 ? 2 : 1, r > 0.8 ? 2 : 1); }
    // the bright star and its dead companion
    const sx = W * 0.66, sy = H * 0.2, a = T / 40; let gl = g.createRadialGradient(sx, sy, 0, sx, sy, 46); gl.addColorStop(0, 'rgba(240,248,255,.95)'); gl.addColorStop(0.12, 'rgba(210,232,250,.5)'); gl.addColorStop(1, 'rgba(150,190,220,0)'); g.fillStyle = gl; g.fillRect(sx - 46, sy - 46, 92, 92); g.fillStyle = '#f4faff'; g.beginPath(); g.arc(sx + Math.cos(a) * 72, sy + Math.sin(a) * 15, 1.8, 0, 7); g.fill();
    const mid = H * 0.7, A = H * 0.095, px = W / 150, nowX = W * 0.5, y = x => mid - Math.sin(((x - nowX) / px + T) / 45 * Math.PI) * A;
    const wave = o => { g.beginPath(); for (let x = 0; x <= W + 4; x += 4) { const v = y(x) + o; x ? g.lineTo(x, v) : g.moveTo(x, v); } };
    wave(0); g.lineTo(W + 4, H); g.lineTo(0, H); g.closePath(); const wg = g.createLinearGradient(0, mid - A, 0, H); wg.addColorStop(0, '#3b7f93'); wg.addColorStop(1, '#16303c'); g.fillStyle = wg; g.fill(); wave(0); g.strokeStyle = '#cdeaf1'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(234,241,241,.5)'; const s0 = Math.ceil((0 - nowX) / px + T); for (let s = s0; s < s0 + 152; s++) if (s % 5 === 0) { const x = nowX + (s - T) * px, big = s % 45 === 0; g.fillRect(x, y(x) + 6, 1, big ? 16 : 7); }
    g.fillStyle = COL.call; g.fillRect(nowX - 1, y(nowX) - 22, 2, 44);
  };
  raf = requestAnimationFrame(draw); return () => { on = false; cancelAnimationFrame(raf); };
}

function chart(c, R) {
  const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return; c.width = W * d; c.height = H * d; const g = c.getContext('2d'); g.scale(d, d); const S = R.samples; if (S.length < 2) return;
  const end = S[S.length - 1].tick, top = Math.max(300, ...S.map(s => Math.max(s.a, s.b))) * 1.1, X = k => 4 + k / end * (W - 8), Y = v => H - 24 - v / top * (H - 44);
  g.fillStyle = '#132733'; g.fillRect(0, 0, W, H - 22); g.font = `12px ${FONT}`; g.fillStyle = COL.dim; for (let m = 60; m * 20 < end; m += end > 8000 ? 120 : 60) { g.fillRect(X(m * 20), 0, 1, H - 22); g.textAlign = 'center'; if (X(m * 20) < W - 16) g.fillText(mmss(m), X(m * 20), H - 7); }
  g.globalAlpha = 1; for (const [k, col] of [['b', FCOL[R.foe]], ['a', FCOL[R.me]]]) { g.beginPath(); S.forEach((s, i) => (i ? g.lineTo(X(s.tick), Y(s[k])) : g.moveTo(X(s.tick), Y(s[k])))); g.strokeStyle = col; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); }
  if (R.turn) { const x = X(R.turn.tick); g.fillStyle = COL.call; g.fillRect(x - 1, 0, 2, H - 22); g.textAlign = x > W - 60 ? 'right' : x < 60 ? 'left' : 'center'; g.font = `700 13px ${FONT}`; const tx = mmss(R.turn.tick / 20), w = g.measureText(tx).width + 12; const lx = Math.max(0, Math.min(W - w, x - w / 2)); g.fillRect(lx, 0, w, 20); g.fillStyle = COL.ink; g.textAlign = 'left'; g.fillText(tx, lx + 6, 14.5); }
}
