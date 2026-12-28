// The screens between the missions, and what comes after the last. Everything the player reads here is paper, a pencil, or an instrument.
// Used from screens.js / main.js (docs/world/campaign_hooks.md). S = the Screens object, S.app = the app. Nothing in here ever says what day it is a day of.
import { t, has, register, getLang } from './i18n.js';
import { h, icon } from './dom.js';
import { settings, progress, saveProgress } from './settings.js';
import { s, pencilPath, pencilWidth, linePath, graphite, rnd, live, desk, pen, meter, tally, road, still, dwarfs } from './campaign_art.js';
import { seen, after } from './awake.js';
import { mmss } from './geom.js';
register({
  zh: { cm: { day: '第 {d} 天', way: '到边上单程 {n} 天', sent: '第 {d} 天写', road: '路上 {n} 天', got: '第 {d} 天到', outpost: '外岗', table: '时刻表', lamp: '四十瓦' } },
  en: { cm: { day: 'Day {d}', way: 'One way to the rim: {n} days', sent: 'Written day {d}', road: '{n} days on the road', got: 'In on day {d}', outpost: 'Outpost', table: 'Timetable', lamp: 'Forty Watts' } },
});
let pt = e => ({ x: e.clientX, y: e.clientY }); // a finger in stage coordinates, also when the stage is turned
const zh = () => getLang() === 'zh', reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const PAGES = ['m3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'], X = [0, 78, 246, 366, 474, 640];
const arr = k => { const v = t(k); return v.split(','); }; // the dictionaries turn a list into text; no figure in the ledger has a comma
const call = (S, n, x) => { const A = S.app.audio; try { return A && A[n] ? A[n](x) : null; } catch (e) { console.warn('[an] audio', e); return null; } };

// ---------------------------------------------------------------- the lamp of the title
export const lampOut = () => !!progress.flags.lampOut;
/** The campaign begins again: the lamp burns, and nobody has signed or decided anything. */
export function newCampaign(ms = []) { progress.open = Math.max(progress.open || 0, ms.length); progress.done = {}; /* nothing is locked again, but every mission is there to be won again */ for (const k of [...ms.flatMap(m => m.keepFlags || []), 'lampOut', 'signed', 'rest_free', 'ship', 'cradle', 'telegram', 'tg_lamp', 'tg_sum', 'tg_leave', 'order', 'o_fling', 'o_leave', 'o_letgo', 'lastLamp', 'meet', 'pass']) delete progress.flags[k]; delete progress.sign; saveProgress(); }
/** The title's picture afterwards: the same sky, the same drift, and nothing in the middle. */
export function darkTitle(cv) {
  const r = rnd(9), P = Array.from({ length: 150 }, () => [r() * 6.283, 0.1 + r() * 0.95, 0.4 + r()]); return live(cv, (g, W, H, time) => { g.fillStyle = '#020304'; g.fillRect(0, 0, W, H); for (const [a, d, z] of P) { const x = W * 0.68 + Math.cos(a + time * 0.0016) * d * W * 0.62, y = H * 0.47 + Math.sin(a + time * 0.0016) * d * W * 0.36; g.fillStyle = `rgba(170,160,168,${0.09 + 0.13 * z})`; g.beginPath(); g.arc(x, y, 0.5 + z * 0.6, 0, 7); g.fill(); } });
}

// ---------------------------------------------------------------- the daily report. The same every morning
export function report({ day, oneWay, by, big, place }, { quiet } = {}) {
  const cv = h('canvas.cm-desk'); requestAnimationFrame(() => desk(cv, { quiet, still: reduce() ? 0 : 0.95 }));
  return h('div.cm-rep', null, h('div.cm-l1', null, h('span', { text: t('cm.day', { d: day }) }), oneWay !== undefined ? h('span', { text: t('cm.way', { n: oneWay }) }) : null, place ? h('span', { text: place }) : null), h('b.cm-ok', { text: big || t('app.name') }), h('i.cm-by', { text: by || t(has('story.reportBy') ? 'story.reportBy' : 'card.by') }), cv);
}

// ---------------------------------------------------------------- letters
/** "...text. 1.00. Seventeen, all present." -> what she says, what the meter says, how many there are. */
export function readLetter(x) {
  const m = /^([\s\S]*?)(\d\.\d\d)([^。.]{0,12})[。.]\s*([\s\S]*)$/.exec(x); if (!m) return { body: x }; const w = { 十七: 17, 十二: 12, Seventeen: 17, Twelve: 12 }, n = Object.keys(w).find(k => m[4].includes(k)), q = /^([\s\S]*?[。.？?！!])?\s*([^。.？?！!]*)$/.exec(m[1].trim()) || [0, m[1], ''];
  return { body: (q[1] || '').trim(), light: +m[2], shown: m[2], said: q[2].replace(/[:：,，]\s*$/, '').trim(), heads: m[4].trim(), n: w[n] || 0 };
}
const instruments = L => [L.light === undefined ? null : h('div.cm-in', null, meter(L.light), h('b', { text: L.shown }), L.said ? h('span.sd', { text: L.said }) : null), L.n ? h('div.cm-in.hd', null, tally(L.n, zh()), h('span', { text: L.heads })) : null];
export function letter({ text, day, by, at }) {
  const L = readLetter(t(text)), R = day === undefined ? null : road(day, at), way = R ? h('div.cm-road', null, day < 0 ? null : h('span', { text: t('cm.sent', { d: day }) }), h('u'), h('b', { text: t('cm.road', { n: R.days }) }), h('u.b'), h('span', { text: t('cm.got', { d: R.at }) })) : null;
  return h('div.cm-let', null, way, h('div.cm-lb', null, h('div.cm-lt', null, L.body ? h('p', { text: L.body }) : null, h('i.cm-by', { text: by ? t(by) : '' })), h('div.cm-ins', null, instruments(L))));
}
/** The same letter while a mission runs: one strip on the glass. */
export function letterStrip(x) { const L = readLetter(x); return h('div.cm-strip', null, h('i', { text: t('cm.outpost') }), L.body ? h('span', { text: L.body }) : null, h('div', null, L.light === undefined ? null : h('b', { text: (L.said ? L.said + '　' : '') + L.shown }), L.n ? tally(L.n, zh(), 13) : null)); }

// ---------------------------------------------------------------- the table everybody sent to everybody
export function table({ text }) {
  const [head, ...rows] = t(text).split('\n'), V = rows.map(r => /^(.*?)[\s　]+([\d.]+)\s*(.*)$/.exec(r)).filter(Boolean), R = [34, 68, 102];
  const pic = s('svg', { viewBox: '-112 -112 224 224', class: 'cm-circ', 'aria-hidden': true }, R.map((r, i) => s('circle', { r, class: 'c' + i, pathLength: 100 })), s('circle', { r: 3.2, class: 'lamp' }), R.map((r, i) => Array.from({ length: i + 1 }, (_, k) => { const a = -0.9 + (k * 6.283) / (i + 1) + i * 0.5; return s('circle', { cx: Math.cos(a) * r, cy: Math.sin(a) * r, r: 3, class: 'fam c' + i }); })));
  const cut = /^(.*?)\s*[（(](.*?)[)）][。.]?\s*(.*)$/.exec(head) || [0, head, '', '']; return h('div.cm-tab', null, pic, h('div', null, h('p.cm-th', { text: cut[1] }), h('p.cm-ts', { text: cut[2] }), V.map((m, i) => h('div.cm-tr.c' + i, null, h('span', { text: m[1] }), h('b', { text: m[2] }), h('i', { text: m[3] }))), cut[3] ? h('p.cm-ts.nb', { text: cut[3] }) : null));
}

/** The company's timetable: two printed lines, and what is printed small underneath. */
const timetable = (p, small) => h('div.cm-say.tt', null, h('div.cm-tt', null, h('b', { text: t('cm.table') }), h('div', null, h('i', { text: '0' }), h('span', { text: t('story.m1.title') })), h('div', null, h('i', { text: '3750' }), h('span', { text: t('cm.lamp') })), h('small', { text: small })), p);
// ---------------------------------------------------------------- Ruta's ledger
/** page: 'm3'..'m9'. only: just that day's line, as in the hour it was signed. Returns {el, sign(done)}. */
export function ledger(page, { edge, only, press, bare } = {}) {
  const P = PAGES.indexOf(page), W = 640, HD = 58, RH = [], rows = only ? [page] : PAGES.slice(0, P + 1), N = PAGES.length; let y = HD; for (let i = 0; i < N; i++) { const k = only ? i === 0 : i === P; RH.push([y, k ? 41 : 26]); y += k ? 41 : 26; }
  const end = y, last = page === 'm9', foot = !bare && has('story.ledger.foot.' + page) ? t('story.ledger.foot.' + page) : '', H = end + (last || (!bare && !foot) ? 1 : 46), pr = [], pc = [], head = arr('story.ledger.head');
  const T = (x, yy, c, text, a) => s('text', { x, y: yy, class: c, 'text-anchor': a }, text); // printed: lines and words
  pr.push(T(14, 24, 'who', has('story.who.ruta') ? t('story.who.ruta') : ''), T(420, 24, 'who', t('story.signed').replace(/　/g, ' '), 'end')); pr.push(s('path', { class: 'dot', d: 'M430 27H626' }));
  head.forEach((q, i) => { const m = zh() ? null : /^(.*?) (\(.*\))$/.exec(q), cx = (X[i] + X[i + 1]) / 2; pr.push(m ? s('text', { x: cx, y: 50, class: 'th', 'text-anchor': 'middle' }, m[1], s('tspan', { class: 'un' }, ' ' + m[2])) : T(cx, 50, 'th', q, 'middle')); });
  let g = `M0 ${HD}H${W}`; for (const [a, b] of RH) g += `M0 ${a + b}H${W}`; for (let i = 1; i < 5; i++) g += `M${X[i]} ${HD - 24}V${end}`; pr.push(s('path', { class: 'gr', d: g }), s('path', { class: 'hv', d: `M0 34H${W}M0 ${HD}H${W}` }));
  rows.forEach((k, i) => { const now = i === rows.length - 1, V = arr('story.ledger.' + k), [ry, rh] = RH[i], fh = now ? 23 : 13.5; V.forEach((v, j) => { v = v.trim(); const w = pencilWidth(v, fh), cx = (X[j] + X[j + 1]) / 2, sd = (PAGES.indexOf(k) + 1) * 31 + j; pc.push(s('path', { class: now ? 'pn now' : 'pn', d: pencilPath(v, cx - w / 2 + (rnd(sd)() - 0.5) * 5, ry + (rh - fh) / 2 + (rnd(sd + 5)() - 0.5) * 2, fh, sd) })); }); });
  if (foot) pc.push(s('text', { x: 16, y: end + 30, class: 'nt' }, foot));
  const sig = s('path', { class: 'pn sg' }), mine = progress.sign || (progress.flags.signed ? flat() : null); if (mine && progress.flags.signed) sig.setAttribute('d', linePath(mine, 440, 616, 21)); pc.push(sig);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cm-svg' }, graphite(), s('g', {}, pr), s('g', { filter: 'url(#cm-gr)' }, pc)), sheet = h('div.cm-sheet' + (last ? '.last' : ''), { style: `--r:${W / H}` }, svg), el = h('div.cm-desk2', null, sheet);
  if (edge && has('story.ledger.edge')) { const L = t('story.ledger.edge').split('\n'), w = 176, hh = 40 + (L.length - 1) * 23, z = [s('path', { class: 'hv', d: `M10 32H${w - 10}` })], q = []; const m = /^(.*?)[　,]\s*(.*)$/.exec(L[0]) || [0, L[0], '']; z.push(T(10, 22, 'th', m[1]), T(w - 10, 22, 'un', m[2], 'end')); L.slice(1).forEach((r, i) => { const [a, b] = r.split(/[\s　]+/), yy = 40 + i * 23; q.push(s('path', { class: 'pn', d: pencilPath(a, 22, yy, 14, 200 + i) + pencilPath(b, 110, yy, 14, 220 + i) })); }); sheet.append(h('div.cm-slip', null, s('svg', { viewBox: `0 0 ${w} ${hh}` }, s('g', {}, z), s('g', { filter: 'url(#cm-gr)' }, q)))); }
  zoom(sheet); return { el, sheet, sig, press };
}
const flat = () => { const r = rnd(12); let v = 0; return Array.from({ length: 41 }, () => (v = v * 0.7 + (r() - 0.5) * 0.6)); };
/** A tap brings the page up to the eye, at the place that was tapped; a second one puts it down. */
function zoom(el) {
  let on = false, x = 0, y = 0, d = null, moved = false; const set = () => { el.style.transform = on ? `translate(${x}px,${y}px) scale(1.8)` : ''; };
  el.addEventListener('pointerdown', e => { moved = false; const q = pt(e); d = on ? { x: q.x - x, y: q.y - y, X: q.x, Y: q.y } : null; });
  el.addEventListener('pointermove', e => { if (!d || !on) return; const q = pt(e); if (Math.hypot(q.x - d.X, q.y - d.Y) > 8) moved = true; if (moved) { x = q.x - d.x; y = q.y - d.y; el.style.transition = 'none'; set(); } });
  el.addEventListener('pointerup', () => { d = null; el.style.transition = ''; }); el.addEventListener('pointercancel', () => { d = null; });
  el.addEventListener('click', e => { if (el.dataset.lock || e.target.closest('button')) return; e.stopPropagation(); if (moved) { moved = false; return; } on = !on; el.classList.toggle('zoom', on); if (on) { const r = el.getBoundingClientRect(), c = pt({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }), q = pt(e); x = (c.x - q.x) * 0.8; y = (c.y - q.y) * 0.8; } else x = y = 0; set(); });
}
/** Read and signed: a line in pencil for as long as the thumb stays. Lift it and the line waits where it stopped. */
function signing(S, L, done) {
  const V = [0]; let on = false, last = 0, u = 0, dy = 0, y0 = 0, over = false; const r = rnd(Date.now() % 1e6 + 1), b = h('button.cm-sign', { type: 'button', 'aria-label': t('story.sign') }, h('span', { text: t('story.sign') })); L.sheet.dataset.lock = 1; L.sheet.append(b);
  const step = n => { if (!on || over || !b.isConnected) return; u = Math.min(1, u + Math.min(60, n - last) / 1250); last = n; const N = Math.floor(u * 40); while (V.length <= N) V.push(V[V.length - 1] * 0.66 + (r() - 0.5) * 0.5 + Math.max(-1.2, Math.min(1.2, dy / 26)) * 0.34); L.sig.setAttribute('d', linePath(V, 440, 616, 21)); if (u < 1) return requestAnimationFrame(step); over = true; b.remove(); progress.sign = V.map(v => +v.toFixed(2)); progress.flags.signed = 1; saveProgress(); S.app.sound('confirm'); setTimeout(done, 500); };
  const go = y => { if (on) return; on = true; y0 = y; dy = 0; last = performance.now(); b.classList.add('on', 'had'); requestAnimationFrame(step); }, stop = () => { on = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', e => { e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } go(pt(e).y); }); b.addEventListener('pointermove', e => { if (on) dy = pt(e).y - y0; }); for (const n of ['pointerup', 'pointercancel', 'blur', 'keyup']) b.addEventListener(n, stop); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(0); } }); b.addEventListener('click', e => e.stopPropagation());
}

/** One figure of the ledger by itself, large, and a ring drawn round it by hand: a little more than once round, not quite closing. */
function lone(v, head) { const w = pencilWidth(v, 58), r = rnd(5), P = Array.from({ length: 62 }, (_, i) => { const a = -2.2 + i * 0.112, k = 1 + i * 0.0014 + (r() - 0.5) * 0.012; return `${i ? 'L' : 'M'}${(150 + Math.cos(a) * (w / 2 + 34) * k).toFixed(1)} ${(82 + Math.sin(a) * 54 * k - i * 0.05).toFixed(1)}`; }).join(''); return h('div.cm-row.one', null, s('svg', { viewBox: '0 -28 300 192' }, graphite(), s('path', { class: 'gr', d: 'M0 -27.5H300M0 .5H300M0 163.5H300M.5 -28V164M299.5 -28V164' }), s('text', { x: 150, y: -8, class: 'th', 'text-anchor': 'middle' }, head), /* the head of the last column of the ledger, printed: what the figure is */ s('g', { filter: 'url(#cm-gr)' }, s('path', { class: 'pn now', d: pencilPath(v, 150 - w / 2, 53, 58, 71) }), s('path', { class: 'pn now', d: P })))); }
// ---------------------------------------------------------------- the row of cards
const open = c => (!c.if || progress.flags[c.if]) && (!c.ifNot || !progress.flags[c.ifNot]);
/** One thought per screen; tap or swipe to go on, swipe back to read again. arg: {cards, m, then} */
export function cards(S, { cards: list, m, then }) {
  const a = S.app; if (a.toStage) pt = e => a.toStage(e); const C = list.map(c => (typeof c === 'string' ? { text: c } : c)).filter(open), day = (C.find(c => c.kind === 'report') || {}).day, box = h('div.cm-box'), asked = new Set(), dots = h('div.dots', null, C.map(() => h('i'))), bg = h('div.cm-bg'); let i = -1, floor = 0, at = -1e9, over = false, lock = false, pic = null, stop = null;
  const must = c => (c.sign && !progress.flags.signed) || (c.ask && !asked.has(c)), end = () => { if (!over) { over = true; stop && stop.stop(); then(); } }, next = () => go(1);
  const scene = n => { if (n === pic) return; pic = n; stop && stop.stop(); stop = null; bg.replaceChildren(); if (!n || n === 'black' || n === 'ledger') return; const cv = h('canvas'); bg.append(cv); stop = still(cv, n); };
  const go = d => { if (over || lock || performance.now() - at < 260) return; if (d < 0 && i <= floor) return; at = performance.now(); i += d; if (i >= C.length) return end(); const c = C[i]; lock = false; scene(c.kind ? null : c.scene); box.className = 'cm-box ' + (c.kind || 'say') + (!c.kind && ['lamp', 'fall', 'outpost'].includes(c.scene) ? ' pic' : ''); box.replaceChildren(card(c)); box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; [...dots.children].forEach((e, k) => e.classList.toggle('on', k <= i)); };
  const card = c => {
    if (c.kind === 'report') { call(S, 'report', { day: c.day, outside: false }); return report(c); }
    if (c.kind === 'letter') { call(S, 'letter', { day: c.day }); return letter({ ...c, at: day }); }
    if (c.kind === 'table') return table(c);
    if (c.kind === 'ledger') { const L = ledger(c.page, { edge: c.edge }); if (must(c)) { lock = true; root.classList.add('held'); signing(S, L, () => { lock = false; floor = i; root.classList.remove('held'); setTimeout(() => { if (C[i] === c) next(); }, 1300); }); } return L.el; }
    if (c.kind === 'row') { const v = t(c.text).split(/[\s　]+/).filter(Boolean); if (v.length === 1) return lone(v[0], arr('story.ledger.head').pop()); return h('div.cm-row', null, s('svg', { viewBox: '0 0 560 56' }, graphite(), s('path', { class: 'gr', d: 'M0 .5H560M0 55.5H560M140 0V56M280 0V56M420 0V56' }), s('path', { class: 'pn now', filter: 'url(#cm-gr)', d: v.map((q, k) => pencilPath(q, 70 + 140 * k - pencilWidth(q, 24) / 2, 16, 24, 71 + k)).join('') }))); }
    const who = c.who ? h('b.cm-who', { text: a.who(c.who) }) : null, fine = c.text && /[，,.]\s*(?:底下一行小字：|In small print underneath: )([^。.]*)[。.]/.exec(t(c.text)), p = c.text ? h('p', { text: fine ? t(c.text).replace(fine[0], zh() ? '。' : '.') : t(c.text) }) : null; if (!c.ask && fine) return timetable(p, fine[1]); if (!c.ask) { if (typeof c.text === 'string') call(S, 'cue', c.text); return h('div.cm-say', null, who, p); }
    lock = !asked.has(c); root.classList.toggle('held', lock); const O = c.ask.options.map(o => (typeof o === 'string' ? { id: o, key: o } : o)).filter(open), B = O.map(o => h('button.cm-slipb', { type: 'button', on: { click: () => { if (asked.has(c)) return; asked.add(c); for (const q of O) delete progress.flags[q.id]; progress.flags[c.ask.id] = o.id; progress.flags[o.id] = 1; saveProgress(); a.sound('confirm'); B.forEach((b, k) => b.classList.add(O[k] === o ? 'yes' : 'no')); setTimeout(() => { lock = false; floor = i + 1; root.classList.remove('held'); at = -1e9; next(); }, 750); } } }, h('span', { text: t(o.key || o.text || o.id) }))); return h('div.cm-say.ask', null, who, p, h('div.cm-opts', null, B));
  };
  const skip = () => { const k = C.findIndex((c, n) => n > i && must(c)); if (lock) return; if (k < 0) return end(); i = k - 1; at = -1e9; next(); };
  let sx = 0, sy = 0, swiped = false; const root = h('div.scr.cam', { on: { pointerdown: e => { sx = e.clientX; sy = e.clientY; swiped = false; }, pointerup: e => { if (box.querySelector('.zoom')) return; const A = a.toStage ? a.toStage({ clientX: sx, clientY: sy }) : { x: sx, y: sy }, B = a.toStage ? a.toStage(e) : { x: e.clientX, y: e.clientY }, dx = B.x - A.x; if (Math.abs(dx) > 46 && Math.abs(dx) > 1.6 * Math.abs(B.y - A.y)) { swiped = true; go(dx < 0 ? 1 : -1); } }, click: e => { if (swiped) { swiped = false; return; } if (!e.target.closest('button') && !box.querySelector('.zoom')) next(); } } },
    bg, box, h('button.lnk.cm-skip', { type: 'button', text: t('campaign.skip'), on: { click: skip } }), h('div.cm-nx', null, dots, h('button.next', { type: 'button', 'aria-label': t('campaign.next'), on: { click: next } }, icon('next', 22)))); go(1); S.stop = () => { over = true; stop && stop.stop(); }; return root;
}

// ---------------------------------------------------------------- the record: one table, one hand, a line more after every mission
const num = x => (/-?\d+/.exec(x) || [''])[0];
/** upTo: how many lines are filled in. fresh: the last of them is being written now. onNone: what a tap on the last word of the ninth opens. */
export function record(S, { upTo, fresh, onNone } = {}) {
  const a = S.app, ms = a.missions(), W = 480, RH = 26, x = [40, 260, 372], pr = [], pc = [], H = 9 * RH + 14; let g = ''; for (let i = 0; i <= 9; i++) g += `M10 ${7 + i * RH}H${W - 10}`; for (const q of x) g += `M${q} 7V${H - 7}`; pr.push(s('path', { class: 'gr', d: g })); let under = null;
  ms.forEach((m, i) => { if (i >= upTo) return; const y = 7 + i * RH, nine = i === 8, day = nine ? t('story.outside.row9') : a.mText(ms[i + 1], 'when', true), w = nine ? t('story.noRecord') : t('story.victory'), k = fresh && i === upTo - 1 ? ' new' : ''; pc.push(s('g', { class: 'rw' + k }, s('path', { class: 'pn', d: pencilPath(String(i + 1), 20, y + 6, 14, 300 + i) }), s('text', { x: 52, y: y + 19, class: 'nt' }, a.mText(m, 'title')), s('path', { class: 'pn', d: pencilPath(num(day), 316 - pencilWidth(num(day), 14) / 2, y + 6, 14, 320 + i) }), s('text', { x: 421, y: y + (nine ? 17.5 : 19), class: 'nt', 'text-anchor': 'middle' }, w), nine ? (under = s('path', { class: 'pn un', d: linePath(progress.sign || flat(), 386, 456, y + 23, 1.7) })) : null)); });
  const el = h('div.cm-sheet.rec', { style: `--r:${W / H}` }, s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cm-svg' }, graphite(), s('g', {}, pr), s('g', { filter: 'url(#cm-gr)' }, pc)));
  if (onNone && upTo > 8) el.append(h('button.cm-none', { type: 'button', 'aria-label': t('story.noRecord'), on: { click: e => { e.stopPropagation(); onNone(); } } })); return { el, under };
}
/** The end of a mission: what happened in one line, the next line of the table, on. */
export function epilogue(S, R) {
  const a = S.app, m = R.mission, no = a.missionNo(m), next = R.won ? a.nextMission(m) : null, own = R.won && (m.wonKey || []).find(w => [w.if].flat().every(f => (R.flags || {})[f])), line = (own && t(own.key)) || (!R.won && R.reason && a.mText(m, 'lost_' + R.reason, true)) || a.mText(m, R.won ? 'won' : 'lost', true) || a.mText(m, 'title');
  return h('div.scr.cam.cm-epi', null, h('div.l', null, h('h1', { text: line }), h('div.btns', null, next ? S.b('go', t('result.goOn'), () => a.startMission(next)) : !R.won && R.redo ? S.b('go', t('result.againFrom', { t: mmss(R.redo.tick / 20) }), () => a.start(R.redo.cfg, R.redo)) : null, R.won ? null : S.b(R.redo ? 'sec' : 'go', t(R.redo ? 'result.fromStart' : 'result.again'), () => a.restart()), S.b('sec', t('result.title'), () => a.toTitle()))), R.won ? record(S, { upTo: no, fresh: true }).el : null);
}
/** The page signed long ago, laid over what is there. No word, no sound; a tap puts it away. */
function signedPage(root) { if (root.querySelector('.cm-over')) return; const o = h('div.cm-over', { on: { click: e => { e.stopPropagation(); o.classList.add('off'); setTimeout(() => o.remove(), 260); } } }, ledger('m3', { only: true, bare: true }).el); o.querySelector('.cm-sheet').dataset.lock = 1; root.append(o); }
/** After the campaign, from the list of missions. */
export function recordScreen(S, { then }) { const root = h('div.scr.cam.cm-out', { on: { click: () => then() } }, h('div.cm-mid', null, record(S, { upTo: 9, onNone: () => signedPage(root) }).el)); return root; }

// ---------------------------------------------------------------- the end
/** Black and silent within the frame it is called in; two seconds; then the outpost. */
export function cut(S, then) {
  const a = S.app; a.hush = true; a.veil && a.veil(true); S.show(null); a.light && a.light(); const b = h('div.scr.cm-black'); S.root.append(b); try { a.audio && a.audio.suspend(); } catch { /* silent already */ } a.scene('silence'); const el = document.getElementById('hud'); if (el) el.hidden = true;
  let on = true; const off = after(2, () => { if (!on) return; a.hush = false; try { a.audio && a.audio.resume(); } catch { /* no sound */ } S.stop = null; S.show('ending', { then }); }); S.stop = () => { on = false; a.hush = false; off(); };
}
const INK = ['#d99a78', '#b3583a', '#8f3a22', '#7a2c1a'], WHEN = [1.4, 11, 21.5, 32.5]; // seconds at which the four reports begin to come in
/** The log of the outpost, the record, the last choice. A tap always brings the next line; the sound follows. */
export function ending(S, { then }) {
  const a = S.app, F = progress.flags, L = ((a.m.story || {}).outside || []).filter(x => x && !x.black && open(x)), log = h('div.cm-log'), cv = h('canvas.cm-pen'), box = h('div.cm-stage'), st = { k: null, from: 0, ink: INK[0] }; let on = true, wake = null, films = null, penOn = null;
  const root = h('div.scr.cam.cm-out', { on: { click: () => { if (wake) wake(true); } } }, box); S.stop = () => { on = false; films && films.stop(); penOn && penOn.stop(); wake && wake(false); };
  const wait = (sec, tap = true) => new Promise(r => { const f = q => { if (wake === f) wake = null; off(); r(q); }, off = after(sec, () => f(false)); if (tap) wake = f; }), forTap = () => new Promise(r => { wake = () => { wake = null; r(true); }; });
  const write = x => { const p = h('p', { text: x }); log.append(p); [...log.children].forEach((e, k, A) => { e.style.opacity = k === A.length - 1 ? 1 : Math.max(0.16, 0.62 - 0.13 * (A.length - 2 - k)); }); return p; }, vars = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, has(v) ? t(v).replace(/[。.]$/, '') : v]));
  const reports = L.filter(x => x.report); let base = 0, plan = [];
  const send = i => { const R = reports.slice(i), off = WHEN[i] - (i ? 0.1 : WHEN[0]), G = call(S, 'outside', R.map((x, k) => [WHEN[i + k] - off, x.report])); base = seen(); plan = R.map((x, k) => { const p = Array.isArray(G) && G.find(q => q.day === x.report); return p ? { at: p.at, k: p.stretch } : { at: WHEN[i + k] - off + 0.8, k: { 3200: 2.06, 3219: 9.64, 3220: 15, 3221: 38.1 }[x.report] || 2 }; }); };
  (async () => {
    box.replaceChildren(h('div.cm-ol', null, log, cv)); penOn = pen(cv, st); let n = 0, first = 0;
    for (const x of L) {
      if (!on) return;
      if (x.log) {
        if (x.report) { if (!plan.length) { send(n); first = n; } let p = plan[n - first]; const left = p.at - (seen() - base); if (left > 0.05 && await wait(left)) { if (!on) return; if (p.at - (seen() - base) > 1) { send(n); first = n; p = plan[0]; await wait(p.at, false); } } if (!on) return; Object.assign(st, { k: p.k, from: seen(), ink: INK[Math.min(3, n)] }); write(t(x.log)); n++; if (x.wave) await wait(9); }
        else if (/\.head$/.test(x.log)) root.append(h('div.cm-oh', { text: t(x.log) }));
        else { if (/\.l7$/.test(x.log)) { st.lift = seen(); await wait(2.6); if (!on) return; } write(t(x.log, vars(x.vars))); if (/\.l9$/.test(x.log)) { delete st.lift; st.k = null; } await wait(x.wait || 3.4 + t(x.log).length * (zh() ? 0.07 : 0.022)); }
      } else if (x.record) {
        await wait(1.6); if (!on) return; call(S, 'cue', 'crossings'); const V = record(S, { upTo: 9, onNone: () => signedPage(root) }), nx = h('button.next.cm-go', { type: 'button', 'aria-label': t('campaign.next') }, icon('next', 22)); box.replaceChildren(h('div.cm-mid', null, V.el)); root.append(nx); root.querySelector('.cm-oh')?.remove(); await wait(1.4, false); const id = setTimeout(() => V.under.classList.add('again'), 5000); await forTap(); clearTimeout(id); nx.remove(); if (!on) return; log.replaceChildren(); box.replaceChildren(h('div.cm-ol.end', null, log)); await wait(1, false);
      } else if (x.choice) {
        await wait(1.5); if (!on) return; const f = h('canvas.cm-film'), D = { born: seen(), gap: 0 }, w = h('div.cm-last'); box.replaceChildren(f, w); films = dwarfs(f, D); await wait(2.4, false); const o = await new Promise(r => { w.append(h('p', { text: t(x.key) }), h('div.cm-opts', null, x.options.map(q => h('button.cm-slipb', { type: 'button', on: { click: e => { e.stopPropagation(); r(q); } } }, h('span', { text: t(q.key) }))))); }); if (!on) return;
        for (const q of x.options) delete F[q.id]; F[x.choice] = o.id; F[o.id] = 1; saveProgress(); w.classList.add('off'); a.sound('confirm'); D.how = o.film; D.at = seen(); if (o.film === 'lamp') { await wait(2.6, false); call(S, 'cue', 'lamp'); await wait(6, false); if (!on) return; box.append(h('p.cm-cap', { text: t(o.then) })); await wait(22.5); } else { call(S, 'cue', 'dark'); await wait(9, false); if (!on) return; a.sound('close'); const [d, place, ok] = t(o.then).split(/[。.]\s*/); box.replaceChildren(report({ day: num(d), place, big: ok, by: t('story.who.luo') }, { quiet: true })); await wait(12); }
      } else if (x.end) { await wait(1.6); if (!on) return; call(S, 'cue', 'dark'); const Q = readLetter(t(x.end)), lid = h('div.cm-case', null, Q.body ? h('p', { text: Q.body }) : null, h('div.cm-ins', null, instruments(Q)), h('u')); box.replaceChildren(lid); await wait(8); if (!on) return; lid.classList.add('shut'); await wait(1); /* the lid is down: out, no empty plate */ }
    }
    if (!on) return; root.classList.add('fade'); await wait(1.6, false); if (!on) return; F.lampOut = 1; saveProgress(); /* only here: seen to the end */ then();
  })(); return root;
}
