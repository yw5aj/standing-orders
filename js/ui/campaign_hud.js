// Campaign plates on the glass: the two numbers, the question with its empty place, half a pencil. Built once, touched only when a value changes.
import { t, has } from './i18n.js';
import { h, txt, cls } from './dom.js';
import { s as svg, rnd } from './campaign_art.js';
import { FONT, rgba } from './theme.js';
import { mmss } from './geom.js';
/** 单程 / 还来得及问答. update(v, days): days = one way, in days. A question that is gone goes dim, once, without a sound. */
export function numbers() {
  const one = h('b'), ask = h('b'), pips = h('span.pp', null, Array.from({ length: 8 }, () => h('u'))), el = h('div.cm-num', { hidden: true }, h('div', null, h('i', { text: t('hud.oneWay') }), one), h('div', null, h('i', { text: t('hud.asks') }), ask, pips)); let was = -1;
  return { el, update(v, days) { txt(one, t('hud.days', { n: days })); if (v.asks === was) return; was = v.asks; txt(ask, t('hud.times', { n: v.asks })); [...pips.children].forEach((u, i) => cls(u, 'on', i < v.asks)); } };
}
/** A question asked while the battle goes on, and in the last mission the order that waits for its hour. answer(id) comes from the session. */
export function question(answer) {
  const el = h('div.cm-q', { hidden: true }), D = { key: null }; let kept = null;
  const lay = (A, id) => { const slot = A.id === 'order', o = A.options.find(q => q.id === id), key = A.key; el.className = 'cm-q' + (slot ? ' slot' : '') + (o ? ' set' : ''); el.replaceChildren(...[h('span', { text: has(key) ? t(key) : '' }), slot ? h('div.hole', null, o ? h('b', { text: t(o.key) }) : null) : null, ...(o ? [] : [h('div.op', null, A.options.map(q => h('button', { type: 'button', on: { click: () => answer(q.id) } }, t(q.key))))])].filter(Boolean)); };
  return { el, update(v) {
    const M = v.mission || {}, A = M.ask, F = M.flags || {}; if (A) kept = A; const id = kept && F[kept.id], slot = kept && kept.id === 'order', show = A ? 'a' : slot && id && !F.sent ? 'set' + id : slot && id && F.sent ? 'sent' + id : '', k = show + (kept ? kept.id : ''); if (k === D.key) return; D.key = k;
    if (!show) { el.hidden = true; if (!slot) kept = null; return; } el.hidden = false; lay(kept, A ? null : id); if (show.startsWith('sent')) { el.classList.add('gone'); setTimeout(() => { el.hidden = true; }, 900); }
  } };
}
/** Half a pencil, for signing. A tap turns it over. That is all it does. */
export function stub() {
  let a = 0; const r = rnd(3), sv = svg('svg', { viewBox: '0 0 64 16', width: 58, height: 15 }, svg('path', { d: 'M20 2H61V14H20Z', fill: '#8a6a2c' }), svg('path', { d: 'M20 5.6H61M20 10H61', stroke: '#5f4719', 'stroke-width': 0.8 }), svg('path', { d: 'M20 2L7 7L7 9L20 14Z', fill: '#cfb184' }), svg('path', { d: 'M8.5 6.4L3 8L8.5 9.7Z', fill: '#3a3a40' }), svg('path', { d: 'M61 2L63 5L60.5 8L62.5 11L61 14', fill: '#cfb184' }));
  const b = h('button.cm-stub', { type: 'button', 'aria-hidden': 'true', on: { click: () => { a += 360 + (r() - 0.5) * 24; sv.style.transform = `rotate(${a}deg)`; } } }, sv); return b;
}
/** Mission 8 (hud 'bigsum'): the sum, large, one step lower with every star thrown out. Read from the mission's flag `sum`; in English it counts billions. */
export function bigSum() {
  const n = h('b'), el = h('div.cm-big', { hidden: true }, h('i', { text: t('sum.name') }), n); let was; return { el, update(v) { const x = ((v.mission || {}).flags || {}).sum; el.hidden = x === undefined; if (x === was || x === undefined) return; txt(n, has('story.m8.n994') && t('story.m8.n994').startsWith('99.4') ? (x / 10).toFixed(1) : x); if (was !== undefined) { n.classList.remove('step'); void n.offsetWidth; n.classList.add('step'); } was = x; } };
}
/** Stones already thrown (view.mission.rain): where they land, how wide, and how soon. Drawn by overlay.js under the squads: o = the overlay. */
export function rainMarks(o, v, s) {
  const g = o.g, near = (q, w) => Math.hypot(q.x - w.x, q.y - w.y) < w.r + 90; for (const w of (v.mission && v.mission.rain) || []) {
    const c = o.col(w.p), sec = w.ticksLeft / 20, hit = v.squads.some(q => (q.owner === s.me || q.lent) && near(q, w)), a = hit ? 1 : 0.62; o.ring(w.x, w.y, w.r); g.fillStyle = rgba(c, hit ? 0.2 : 0.09); g.fill(); g.lineWidth = 1.2; g.strokeStyle = rgba(c, a * 0.55); g.stroke();
    o.ring(w.x, w.y, w.r, 0, Math.min(1, sec / 15)); g.lineWidth = hit ? 4 : 2.6; g.strokeStyle = rgba(c, a); g.stroke(); const p = o.p(w.x, w.y); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${hit ? 22 : 17}px ${FONT}`; g.lineWidth = 4; g.strokeStyle = 'rgba(3,5,9,.8)'; const n = String(Math.max(0, Math.ceil(sec))); g.strokeText(n, p.x, p.y); g.fillStyle = hit ? '#fff' : rgba(c, 0.95); g.fillText(n, p.x, p.y);
  }
}
/** The mission's clocks (view.mission.timers): a name and what is left. */
export function clocks() { const el = h('div.cm-clk'); let was = ''; return { el, update(v) { const L = ((v.mission || {}).timers || []).filter(q => q.key && has(q.key)), k = L.map(q => q.id + Math.ceil(q.ticksLeft / 20)).join(); if (k === was) return; was = k; el.replaceChildren(...L.map(q => h('div', null, h('i', { text: t(q.key) }), h('b', { text: mmss(Math.ceil(q.ticksLeft / 20)) })))); } }; }
