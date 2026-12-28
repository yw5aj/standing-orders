// Another release may play it, too: the sum says whether it is the same match, and if not he is told (App.lostMatch).
// A match outlives the page: seed, set-up and every order with its tick. Played again it is the same match to the last bit (the sum over the whole state proves it).
import { VERSION } from './version.js';
const KEY = 'an.match', SOON = 6 * 3600e3;
const read = () => { try { const K = JSON.parse(localStorage.getItem(KEY)); return K && K.cfg && Array.isArray(K.log) && K.tick > 0 ? K : null; } catch { return null; } };
export const kept = () => read();
/** Left only a moment ago (a call, the camera, a page the phone threw away): then he is put back without asking. */
export const fresh = K => !!K && Date.now() - K.at < SOON && !(K.tries > 1);
export function forget() { try { localStorage.removeItem(KEY); } catch { /* private mode */ } hold(false); }
/** Tells sw.js, which cannot read localStorage, that a match of this release is unfinished: until it is over no other release takes its place, not even after a restart. One after the other, in the order asked for. */
let last = Promise.resolve();
export function hold(on = true) { if (typeof caches === 'undefined' || typeof location === 'undefined') return last; const url = new URL('./hold', location.href).href; return (last = last.then(async () => { const c = await caches.open('an-hold'); if (on) await c.put(url, new Response(VERSION)); else await c.delete(url); }).catch(() => { /* private mode */ })); }
/** Called whenever the match may be about to vanish. */
export function keep(app) {
  const s = app.session, c = app.cfg; if (!s || !c || s.cfg.watch || s.view.tick < 40) return; if (s.over()) return forget(); const { mission, ...cfg } = c, k = app.r && app.r.camera, T = app.teach;
  const K = { v: VERSION, at: Date.now(), cfg: { ...cfg, mission: mission ? mission.id : undefined }, tick: s.view.tick, sum: s.sum(), log: s.log, cam: k && [Math.round(k.x), Math.round(k.y), k.zoom], teach: T && [T.steps, [...T.done]], waits: app.input ? [...app.input.waits] : [] };
  hold(); try { localStorage.setItem(KEY, JSON.stringify(K)); } catch { /* private mode, or full: this match lives as long as the page */ }
}
/** After a loss: the point to play on from. list = ticks, loss = when it was lost, last = {tick, loss} of the time before. 40 s or more before the loss; no further than last time from the same point: the one before it. */
export function redoFrom(list, loss, last) { const L = (list || []).filter(t => t <= loss - 800); if (last && L.length && L[L.length - 1] === last.tick && loss <= last.loss) L.pop(); return L.length ? L[L.length - 1] : null; }
/** Counts the tries, so that a match that kills the page cannot do it for ever. */
export function trying(K) { try { localStorage.setItem(KEY, JSON.stringify({ ...K, tries: (K.tries || 0) + 1 })); } catch { /* */ } }
/** Bring a new session to where the old one was, a slice at a time. say(0..1). true = the very same match. */
export async function replay(s, K, say = () => {}) {
  const L = K.log; let i = 0, t = 0; const due = () => { while (i < L.length && L[i][0] === t) { s.queue.push({ ...L[i][1], p: s.me }); i++; } };
  s.look = () => ({ tick: ++t }); s.view = s.prev = { tick: 0 }; // nobody is watching: no picture is made of it
  while (t < K.tick && !s.game.result) { const end = performance.now() + 24; while (t < K.tick && !s.game.result && performance.now() < end) { due(); s.tick(); } say(t / K.tick); await new Promise(r => setTimeout(r, 0)); }
  due(); delete s.look; s.view = s.prev = s.look(); s.log = L.slice(); return s.view.tick === K.tick && (K.sum === undefined || s.sum() === K.sum);
}
