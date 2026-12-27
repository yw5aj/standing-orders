// How it runs on this very phone: frames per second, the one judge of the picture's quality (the renderer is only told), and a report the owner can paste.
// It steps down one step at a time, and up again after twenty good seconds (longer each time a step has failed). The next visit begins one step higher than the last one ended.
// Only honest frames count: none while hidden, without the focus (a covered window is slowed down by the browser), just after coming back, or so far apart that the browser is holding them.
// A step that has failed on two visits running is left alone for a week, or until the next version.
import { VERSION } from './version.js';
import { settings, progress } from './settings.js';
const KEY = 'an.diag', SLOW = 40, HOLD = 4000, WEEK = 7 * 864e5, NAMES = ['low', 'med', 'high'];
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
/** Milliseconds of good frames before a step up, by how often that step has already failed in this visit. */
export const goodFor = n => 20000 * 3 ** Math.min(3, n);
/** Where a visit begins: old = {auto, bad: {tier: {n, at, v}}} from the last one. Nothing known: the best. */
export function firstTier(old, now, version) { const i = NAMES.indexOf(old && old.auto); if (i < 0) return 'high'; const up = NAMES[Math.min(2, i + 1)], b = (old.bad || {})[up]; return up !== NAMES[i] && b && b.n > 1 && b.v === version && now - b.at < WEEK ? NAMES[i] : up; }
export class Perf {
  constructor(app) {
    this.app = app; const old = read(); this.prev = old.now || null; this.auto = firstTier(old, Date.now(), VERSION); this.bad = old.bad || {}; this.held = {}; this.fell = {}; this.good = 0; this.fps = 0; this.last = 0; this.win = []; this.graceTo = 0; this.hist = []; this.steps = []; this.errors = []; this.lost = 0; this.bucket = { t: 0, n: 0, worst: 0 }; this.savedAt = 0;
    const err = s => { s = String(s).slice(0, 300); const e = this.errors.find(x => x.s === s); if (e) e.n++; else if (this.errors.length < 20) this.errors.push({ at: Math.round(performance.now() / 1000), s, n: 1 }); };
    addEventListener('error', e => err(`${e.message || 'load'} ${(e.filename || (e.target && (e.target.src || e.target.href)) || '').split('/').pop()}:${e.lineno || ''}`), true); addEventListener('unhandledrejection', e => err('promise ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason)));
    for (const k of ['error', 'warn']) { const o = console[k].bind(console); console[k] = (...a) => { o(...a); if (String(a[0]).startsWith('[so]')) err(a.map(x => (x && x.stack ? x.stack.split('\n').slice(0, 2).join(' ') : x)).join(' ')); }; }
    document.addEventListener('webglcontextlost', () => { this.lost++; err('webgl context lost'); }, true); addEventListener('pagehide', () => this.save());
  }
  /** Which tier is being drawn: the chosen one, or the one the automatic has settled on. */
  get tier() { return settings.quality === 'auto' ? this.auto : NAMES.includes(settings.quality) ? settings.quality : 'med'; }
  apply() { const r = this.app.r; if (r && r.setQuality) r.setQuality(this.tier); this.grace(2000); }
  /** Shaders are being built, a new map is up: slow frames mean nothing for a moment. */
  grace(ms) { this.graceTo = performance.now() + ms; this.win = []; this.last = 0; }
  frame(now) {
    const dt = this.last ? now - this.last : 0; this.last = now; if (dt <= 0) return; if (document.hidden || !document.hasFocus() || dt > 220) { this.graceTo = Math.max(this.graceTo, performance.now() + 3000); this.win = []; this.good = 0; return; }
    this.win.push([now, dt]); while (this.win.length && now - this.win[0][0] > HOLD) this.win.shift(); const span = this.win.reduce((a, x) => a + x[1], 0), one = this.win.filter(x => now - x[0] < 1000), s1 = one.reduce((a, x) => a + x[1], 0); this.fps = Math.round(one.length * 1000 / Math.max(1, s1));
    const b = this.bucket; b.t += dt; b.n++; b.worst = Math.max(b.worst, dt); if (b.t >= 10000) { this.hist.push([Math.round(b.n * 1000 / b.t), Math.round(b.worst), this.tier[0]]); if (this.hist.length > 90) this.hist.shift(); this.bucket = { t: 0, n: 0, worst: 0 }; this.save(); }
    if (settings.quality !== 'auto' || performance.now() < this.graceTo || span < HOLD * 0.95) return; const avg = this.win.length * 1000 / span, i = NAMES.indexOf(this.auto);
    if (avg >= 50) { this.held[this.auto] = (this.held[this.auto] || 0) + dt; if (this.held[this.auto] > 60000) delete this.bad[this.auto]; } // a good minute clears its name
    if (avg < SLOW && i > 0) { const b = this.bad[this.auto] || { n: 0 }; this.bad[this.auto] = { n: b.v === VERSION ? b.n + 1 : 1, at: Date.now(), v: VERSION }; this.fell[this.auto] = (this.fell[this.auto] || 0) + 1; return this.step(NAMES[i - 1], avg); }
    this.good = avg >= 54 ? this.good + dt : 0; if (i < 2 && this.good > goodFor(this.fell[NAMES[i + 1]] || 0)) this.step(NAMES[i + 1], avg);
  }
  step(to, avg) { this.auto = to; this.good = 0; this.steps.push([Math.round(performance.now() / 1000), Math.round(avg), to]); if (this.steps.length > 40) this.steps.shift(); this.apply(); this.grace(4000); this.save(); }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ auto: this.auto, bad: this.bad, now: { version: VERSION, at: new Date().toISOString(), last: this.where(), hist: this.hist.slice(-30), steps: this.steps, errors: this.errors.slice(0, 8), lost: this.lost } })); } catch { /* private mode */ } }
  where() { const a = this.app, s = a.session, c = a.cfg; if (!c) return 'title'; const n = c.mission ? c.mission.id : `skirmish ${c.me}-${(c.foes || []).join('-')} L${c.level} ${c.map}`; return `${n} seed ${c.seed} tick ${s ? s.view.tick : a.lastResult ? a.lastResult.ticks : '?'}${s ? '' : a.lastResult ? (a.lastResult.won ? ' won' : ' lost') : ''}`; }
  gpu() { try { const c = document.createElement('canvas'), g = c.getContext('webgl'); if (!g) return 'no webgl'; const x = g.getExtension('WEBGL_debug_renderer_info'), n = g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); const L = g.getExtension('WEBGL_lose_context'); L && L.loseContext(); return n; } catch (e) { return String(e); } }
  report() {
    const a = this.app, n = navigator, st = a.r && a.r.stats ? a.r.stats() : null, h = x => x.map(q => `${q[0]}/${q[1]}${q[2]}`).join(' ') || '-', er = x => (x && x.length ? x.map(e => `  ${e.at}s x${e.n} ${e.s}`).join('\n') : '  none'), P = this.prev;
    return ['All Nominal report', `version ${VERSION}  ${new Date().toISOString()}`, `device ${n.userAgent}`, `screen ${innerWidth}x${innerHeight} @${devicePixelRatio}  cores ${n.hardwareConcurrency || '?'}  memory ${n.deviceMemory || '?'}GB  installed ${matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches}  online ${n.onLine}  offline-ready ${!!a.offlineReady}`, `gpu ${this.gpu()}`,
      `quality ${settings.quality} -> ${this.tier}  fps ${this.fps}${st ? `  ratio ${(+st.ratio).toFixed(2)}  ms ${(+st.ms).toFixed(1)}  calls ${st.calls}  tris ${st.tris}` : ''}`, `steps (s, fps, to) ${JSON.stringify(this.steps)}  context lost ${this.lost}`, `fps per 10 s (average/worst ms, tier) ${h(this.hist)}`, `last ${this.where()}`, `done ${Object.keys(progress.done).join(',') || '-'}  matches ${progress.matches}`, `options ${JSON.stringify(settings)}`, 'errors', er(this.errors),
      ...(P ? ['', `previous visit ${P.version} ${P.at}  last ${P.last}`, `fps ${h(P.hist || [])}  step-downs ${JSON.stringify(P.steps || [])}  context lost ${P.lost || 0}`, er(P.errors)] : [])].join('\n');
  }
  async copy() {
    const text = this.report(); try { await navigator.clipboard.writeText(text); return { ok: true, text }; } catch { /* older way below */ }
    const x = document.createElement('textarea'); x.value = text; x.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.append(x); x.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* shown instead */ } x.remove(); return { ok, text };
  }
}
