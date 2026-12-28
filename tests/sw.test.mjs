// Updates and an unfinished match: sw.js itself, run against a small stand-in for the browser's caches, windows and worker life. The same in a real Chrome: python3 tools/ui_check.py update
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const SRC = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), ROOT = 'https://game.test/x/', sha = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const NAMES = v => ['index.html', 'js/a.js', ...(v === 'v1' ? ['js/only1.js'] : ['js/only2.js'])], body = (v, f) => `${f} of ${v}`;
/** A browser with this one site: `server` is the release online. One worker active, one waiting, as many windows as are open. */
function browser() {
  const store = new Map(), B = { server: 'v1', active: null, waiting: null, windows: [], store, quota: false };
  const caches = { open: async n => { if (!store.has(n)) store.set(n, new Map()); const m = store.get(n), key = u => String(u.url || u); return { match: async u => (m.has(key(u)) ? new Response(m.get(key(u))) : undefined), put: async (u, r) => { if (B.quota) throw new Error('QuotaExceededError'); m.set(key(u), await r.text()); }, delete: async u => m.delete(key(u)) }; }, keys: async () => [...store.keys()], has: async n => store.has(n), delete: async n => store.delete(n) };
  const worker = v => {
    const W = { v, on: {} }, reg = { get waiting() { return B.waiting; }, get active() { return B.active; } }, files = Object.fromEntries(NAMES(v).map(f => [f, sha(body(v, f))]));
    W.boot = () => { W.on = {}; const self = { location: ROOT + 'sw.js', registration: reg, addEventListener: (k, f) => { W.on[k] = f; }, skipWaiting: async () => { W.skip = true; }, clients: { matchAll: async () => B.windows.map(w => ({ visibilityState: 'visible', url: ROOT, postMessage: m => w.got.push(m) })), claim: async () => {} } };
      vm.runInNewContext(SRC.replace(/\/\*BEGIN\*\/[\s\S]*?\/\*END\*\//, `const VERSION='${v}',FILES=${JSON.stringify(files)};`), { self, caches, URL, Response, Uint8Array, Array, JSON, crypto: globalThis.crypto, setTimeout, fetch: async u => { const f = String(u.url || u).slice(ROOT.length) || 'index.html'; return NAMES(B.server).includes(f) ? new Response(body(B.server, f)) : new Response('net ' + f, { status: 200 }); } }); };
    W.send = async (k, e = {}) => { const P = []; let r; W.on[k]({ ...e, waitUntil: p => P.push(p), respondWith: p => { r = p; } }); await Promise.all(P); return r; }; W.boot(); return W;
  };
  const turn = async () => { if (B.waiting && (!B.active || B.waiting.skip || !B.windows.length)) { B.active = B.waiting; B.waiting = null; await B.active.send('activate'); } };
  const get = async (f, mode = 'no-cors') => { B.active.boot(); /* the browser stops an idle worker whenever it likes: nothing may live in its memory alone */ const r = await B.active.send('fetch', { request: { url: ROOT + f, method: 'GET', mode } }); return r === undefined ? 'browser' : (await r).type === 'error' ? 'error' : (await r).text(); };
  return Object.assign(B, {
    async release(v) { B.server = v; const w = worker(v); try { await w.send('install'); } catch { return false; } B.waiting = w; await turn(); return true; },
    /** Opens the game: what version comes up. */ async open() { const t = await get('', 'navigate'), w = { got: [], v: t.split(' of ')[1] }; B.windows.push(w); return w; },
    get, async close(w) { B.windows.splice(B.windows.indexOf(w), 1); await turn(); },
    async say(w, m, to = B.active) { await to.send('message', { data: m, source: { postMessage: x => w.got.push(x) } }); await turn(); },
    async hold(v) { const c = await caches.open('an-hold'); if (v) await c.put(ROOT + 'hold', new Response(v)); else await c.delete(ROOT + 'hold'); },
    releases: () => [...store.keys()].filter(k => k.startsWith('so-')).sort().join() });
}
const begun = async () => { const B = browser(); await B.release('v1'); const w = await B.open(); assert.equal(w.v, 'v1'); return [B, w]; };
test('no match kept: the new release is there at the next start, and the old one is gone', async () => { const [B, w] = await begun(); await B.release('v2'); assert.equal(await B.get('js/a.js'), 'js/a.js of v1'); await B.close(w); assert.equal((await B.open()).v, 'v2'); assert.equal(B.releases(), 'so-v2'); });
test('a match kept: the old release runs on, whole, over many restarts and further releases; when the match is over it changes', async () => {
  const [B, w] = await begun(); await B.hold('v1'); await B.release('v2'); await B.close(w); let p;
  for (let i = 0; i < 9; i++) { p = await B.open(); assert.equal(p.v, 'v1', `start ${i}`); assert.equal(await B.get('js/a.js'), 'js/a.js of v1'); assert.equal(await B.get('js/only1.js'), 'js/only1.js of v1'); assert.equal(await B.get('js/only2.js'), 'error', 'never a file of another release'); assert.equal(await B.get('lab/x.html'), 'net lab/x.html'); await B.say(p, { type: 'up' }); if (i === 4) await B.release('v3'); await B.close(p); }
  assert.equal(B.releases(), 'so-v1,so-v3', 'the one in between is not kept'); p = await B.open(); await B.say(p, { type: 'version?' }); assert.deepEqual({ ...p.got.at(-1) }, { type: 'version', version: 'v3', pin: 'v1' });
  await B.hold(null); assert.equal(await B.get('js/a.js'), 'js/a.js of v1', 'the open page keeps its release'); await B.say(p, { type: 'go' }); assert.equal(p.got.at(-1).type, 'gone'); await B.close(p); assert.equal((await B.open()).v, 'v3'); assert.equal(B.releases(), 'so-v3');
});
test('match over, and closed before the change: the next start is the new release', async () => { const [B, w] = await begun(); await B.hold('v1'); await B.release('v2'); await B.close(w); const p = await B.open(); await B.hold(null); await B.close(p); assert.equal((await B.open()).v, 'v2'); assert.equal(B.releases(), 'so-v2'); });
test('the player asks for it himself, with a match kept: it changes', async () => { const [B, w] = await begun(); await B.hold('v1'); await B.release('v2'); await B.say(w, { type: 'go' }, B.waiting); assert.equal(B.active.v, 'v2'); assert.equal(B.releases(), 'so-v2'); assert.equal((await B.open()).v, 'v2'); });
test('the old release cannot start: a script is missing, or four starts without a sign of life, or its files are gone', async () => {
  const made = async () => { const [B, w] = await begun(); await B.hold('v1'); await B.release('v2'); await B.close(w); return B; };
  let B = await made(), p = await B.open(); assert.equal(p.v, 'v1'); await B.say(p, { type: 'dead' }); assert.equal((await B.open()).v, 'v2'); assert.equal(B.releases(), 'so-v2');
  B = await made(); for (let i = 0; i < 4; i++) { p = await B.open(); assert.equal(p.v, 'v1'); await B.close(p); } assert.equal((await B.open()).v, 'v2');
  B = await made(); B.store.get('so-v1').clear(); assert.equal((await B.open()).v, 'v2');
});
test('the browser has thrown the files away but not the worker: the server helps out', async () => { const [B] = await begun(); B.store.get('so-v1').clear(); assert.equal((await B.open()).v, 'v1'); assert.equal(await B.get('js/a.js'), 'js/a.js of v1'); });
test('no room for the new release: the old one and its match stay', async () => { const [B, w] = await begun(); await B.hold('v1'); B.quota = true; assert.equal(await B.release('v2'), false); B.quota = false; await B.close(w); assert.equal((await B.open()).v, 'v1'); assert.equal(B.releases(), 'so-v1'); });
test('the page leaves word of a match as long as one is kept, in the order it happened', async () => {
  const M = new Map(), was = globalThis.caches, loc = globalThis.location; Object.defineProperty(globalThis, 'caches', { configurable: true, value: { open: async () => ({ put: async (u, r) => { await new Promise(q => setTimeout(q, 5)); M.set(u, await r.text()); }, delete: async u => M.delete(u) }) } }); Object.defineProperty(globalThis, 'location', { configurable: true, value: { href: ROOT + '?x=1' } });
  try { const { hold, forget } = await import('../js/ui/keep.js'), { VERSION } = await import('../js/ui/version.js'); await hold(); assert.equal(M.get(ROOT + 'hold'), VERSION); hold(); forget(); await hold(false); assert.equal(M.size, 0); forget(); await hold(); assert.equal(M.size, 1); } finally { Object.defineProperty(globalThis, 'caches', { configurable: true, value: was }); Object.defineProperty(globalThis, 'location', { configurable: true, value: loc }); }
});
