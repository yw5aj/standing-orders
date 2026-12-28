// How it runs on this very phone: the time of every frame, the one judge of the picture's quality (the renderer is only told), and a report the owner can paste.
// Seven levels: first fewer pixels, then fewer effects. Three seconds with a median over 20 ms: one level down. Up again one at a time after twenty good seconds, longer each time that level has failed,
// so it never swings between two. The level is kept on the device; the next visit begins one higher than the last one ended, unless that one failed on two visits running (then a week, or the next version).
// Only honest frames count: none while hidden, without the focus (a covered window is slowed down by the browser), just after coming back, or so far apart that the browser is holding them.
import { VERSION } from './version.js';
import { settings, progress } from './settings.js';
const KEY = 'an.diag', ERR = 'an.errors', SLOW = 20, HOLD = 3000, WEEK = 7 * 864e5;
/** [tier, share of its pixels], worst first. */
export const LEVELS = [['low', 0.75], ['low', 1], ['med', 0.8], ['med', 1], ['high', 0.7], ['high', 0.85], ['high', 1]];
const TOP = LEVELS.length - 1, topOf = n => LEVELS.findIndex(l => l[0] === n && l[1] === 1), get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
/** Milliseconds of good frames before a step up, by how often that level has already failed in this visit. */
export const goodFor = n => 20000 * 3 ** Math.min(3, n);
/** Where a visit begins: old = {lv, bad: {lv: {n, at, v}}} from the last one (or an older {auto: tier}). Nothing known: the best. */
export function firstLevel(old, now, version) { const i = old && Number.isInteger(old.lv) && LEVELS[old.lv] ? old.lv : old && topOf(old.auto) >= 0 ? topOf(old.auto) : -1; if (i < 0) return TOP; const up = Math.min(TOP, i + 1), b = (old.bad || {})[up]; return up !== i && b && b.n > 1 && b.v === version && now - b.at < WEEK ? i : up; }
/** Of the frame times of the last seconds: too slow, good, or neither? */
export function judge(ms) { if (!ms.length) return ''; const L = ms.slice().sort((a, b) => a - b), med = L[L.length >> 1], avg = ms.reduce((a, x) => a + x, 0) / ms.length; return med > SLOW || avg > SLOW * 1.2 ? 'slow' : med < 17.9 && avg < 18.6 ? 'good' : ''; }
export class Perf {
  constructor(app) {
    this.app = app; const old = get(KEY, {}); this.prev = old.now || null; this.lv = firstLevel(old, Date.now(), VERSION); this.bad = old.bad || {}; this.held = {}; this.fell = {}; this.good = 0; this.hot = 0; this.fps = 0; this.last = 0; this.win = []; this.graceTo = 0; this.hist = []; this.steps = []; this.lost = 0; this.bucket = { t: 0, n: 0, worst: 0 };
    this.errors = get(ERR, []); if (!Array.isArray(this.errors)) this.errors = []; const born = Date.now(), err = s => { s = String(s).slice(0, 300); const L = this.errors, e = L.find(x => x.s === s && x.v === VERSION && x.b === born); if (e) e.n++; else L.push({ at: new Date().toISOString().slice(0, 19), v: VERSION, b: born, s, n: 1, w: this.where() }); if (L.length > 20) L.splice(0, L.length - 20); if (!e || e.n < 5) try { localStorage.setItem(ERR, JSON.stringify(L)); } catch { /* private mode */ } };
    addEventListener('error', e => err(`${e.message || 'load'} ${(e.filename || (e.target && (e.target.src || e.target.href)) || '').split('/').pop()}:${e.lineno || ''}`), true); addEventListener('unhandledrejection', e => err('promise ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason)));
    for (const k of ['error', 'warn']) { const o = console[k].bind(console); console[k] = (...a) => { o(...a); if (String(a[0]).startsWith('[so]')) err(a.map(x => (x && x.stack ? x.stack.split('\n').slice(0, 2).join(' ') : x)).join(' ')); }; }
    document.addEventListener('webglcontextlost', () => { this.lost++; err('webgl context lost'); }, true); addEventListener('pagehide', () => this.save());
    try { new PressureObserver(L => { const st = L[L.length - 1].state; if (st === 'critical') { const now = performance.now(); if (now > this.hot - 50000 && settings.quality === 'auto' && this.app.session && this.lv > 0) this.step(this.lv - 1, 0); this.hot = now + 60000; } }).observe('cpu', { sampleInterval: 2000 }).catch(() => {}); } catch { /* this browser does not tell when it is hot: the frame times do */ }
  }
  /** Which tier is being drawn, and with what share of its pixels: the chosen one, or the one the automatic has settled on. */
  get level() { return settings.quality === 'auto' ? LEVELS[this.lv] : [['low', 'med', 'high'].includes(settings.quality) ? settings.quality : 'med', 1]; }
  get tier() { return this.level[0]; }
  get down() { return settings.quality === 'auto' && this.lv < TOP; }
  apply() { const r = this.app.r; if (r && r.setQuality) r.setQuality(...this.level); this.grace(2000); }
  /** Shaders are being built, a new map is up: slow frames mean nothing for a moment. */
  grace(ms) { this.graceTo = Math.max(this.graceTo, performance.now() + ms); this.win = []; this.last = 0; }
  frame(now) {
    const dt = this.last ? now - this.last : 0; this.last = now; if (dt <= 0) return; if (document.hidden || !document.hasFocus() || dt > 220) { this.graceTo = Math.max(this.graceTo, performance.now() + 3000); this.win = []; this.good = 0; return; }
    this.win.push([now, dt]); while (this.win.length && now - this.win[0][0] > HOLD) this.win.shift(); const span = this.win.reduce((a, x) => a + x[1], 0), one = this.win.filter(x => now - x[0] < 1000), s1 = one.reduce((a, x) => a + x[1], 0); this.fps = Math.round(one.length * 1000 / Math.max(1, s1));
    const b = this.bucket; b.t += dt; b.n++; b.worst = Math.max(b.worst, dt); if (b.t >= 10000) { this.hist.push([Math.round(b.n * 1000 / b.t), Math.round(b.worst), this.tier[0] + (this.level[1] < 1 ? Math.round(this.level[1] * 100) : '')]); if (this.hist.length > 90) this.hist.shift(); this.bucket = { t: 0, n: 0, worst: 0 }; this.save(); }
    if (settings.quality !== 'auto' || performance.now() < this.graceTo || span < HOLD * 0.95) return; if (now - (this.judged || 0) < 250) return; const gone = Math.min(1000, now - (this.judged || now)); this.judged = now; const v = judge(this.win.map(x => x[1])), i = this.lv;
    if (v !== 'slow') { this.held[i] = (this.held[i] || 0) + gone; if (this.held[i] > 60000) delete this.bad[i]; } // a good minute clears its name
    if (v === 'slow' && i > 0) { const b = this.bad[i] || { n: 0 }; this.bad[i] = { n: b.v === VERSION ? b.n + 1 : 1, at: Date.now(), v: VERSION }; this.fell[i] = (this.fell[i] || 0) + 1; return this.step(i - 1, this.fps); }
    this.good = v === 'good' && performance.now() > this.hot ? this.good + gone : 0; if (i < TOP && this.good > goodFor(this.fell[i + 1] || 0)) this.step(i + 1, this.fps);
  }
  step(to, fps) { this.lv = to; this.good = 0; this.steps.push([Math.round(performance.now() / 1000), Math.round(fps), LEVELS[to].join('')]); if (this.steps.length > 40) this.steps.shift(); this.apply(); this.save(); }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ lv: this.lv, bad: this.bad, now: { version: VERSION, at: new Date().toISOString(), last: this.where(), hist: this.hist.slice(-30), steps: this.steps, lost: this.lost } })); } catch { /* private mode */ } }
  where() { const a = this.app, s = a.session, c = a.cfg; if (!c) return 'title'; const n = c.mission ? c.mission.id : `skirmish ${c.me}-${(c.foes || []).join('-')} L${c.level} ${c.map}`; return `${n} seed ${c.seed} tick ${s ? s.view.tick : a.lastResult ? a.lastResult.ticks : '?'}${s ? '' : a.lastResult ? (a.lastResult.won ? ' won' : ' lost') : ''}`; }
  gpu() { try { const c = document.createElement('canvas'), g = c.getContext('webgl'); if (!g) return 'no webgl'; const x = g.getExtension('WEBGL_debug_renderer_info'), n = g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); const L = g.getExtension('WEBGL_lose_context'); L && L.loseContext(); return n; } catch (e) { return String(e); } }
  report() {
    const a = this.app, n = navigator, st = a.r && a.r.stats ? a.r.stats() : null, h = x => x.map(q => `${q[0]}/${q[1]}${q[2]}`).join(' ') || '-', er = x => (x && x.length ? x.map(e => `  ${e.at} ${e.v} x${e.n} ${e.s}  [${e.w || ''}]`).join('\n') : '  none'), P = this.prev;
    return ['All Nominal report', `version ${VERSION}  ${new Date().toISOString()}`, `device ${n.userAgent}`, `screen ${innerWidth}x${innerHeight} @${devicePixelRatio}  cores ${n.hardwareConcurrency || '?'}  memory ${n.deviceMemory || '?'}GB  installed ${matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches}  online ${n.onLine}  offline-ready ${!!a.offlineReady}`, `gpu ${this.gpu()}`,
      `quality ${settings.quality} -> ${this.level.join(' ')}  fps ${this.fps}${st ? `  ratio ${(+st.ratio).toFixed(2)}  ms ${(+st.ms).toFixed(1)}  calls ${st.calls}  tris ${st.tris}` : ''}`, `steps (s, fps, to) ${JSON.stringify(this.steps)}  context lost ${this.lost}`, `fps per 10 s (average/worst ms, tier) ${h(this.hist)}`, `last ${this.where()}`, `done ${Object.keys(progress.done).join(',') || '-'}  matches ${progress.matches}`, `options ${JSON.stringify(settings)}`, 'last 20 errors, all visits', er(this.errors),
      ...(P ? ['', `previous visit ${P.version} ${P.at}  last ${P.last}`, `fps ${h(P.hist || [])}  step-downs ${JSON.stringify(P.steps || [])}  context lost ${P.lost || 0}`] : [])].join('\n');
  }
  async copy() {
    const text = this.report(); try { await navigator.clipboard.writeText(text); return { ok: true, text }; } catch { /* older way below */ }
    const x = document.createElement('textarea'); x.value = text; x.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.append(x); x.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* shown instead */ } x.remove(); return { ok, text };
  }
}
