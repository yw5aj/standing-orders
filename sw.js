// Offline play. One release = one cache, filled completely and checked against the SHA-256 list below before it is ever used.
// If the server is half way through a deploy, a checksum fails, the install is dropped and the old release keeps running whole.
// The list is written by: node tools/build-sw.mjs   (run it as the last step before every deploy)
/*BEGIN*/
const VERSION = 'dev', FILES = {};
/*END*/
const NAME = 'so-' + VERSION, ROOT = new URL('./', self.location).href;
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');

async function fill() {
  const cache = await caches.open(NAME), names = Object.keys(FILES); let i = 0;
  if (!names.length) throw new Error('no release list: run tools/build-sw.mjs');
  const one = async () => {
    while (i < names.length) {
      const f = names[i++], url = ROOT + f, res = await fetch(url, { cache: 'reload' });
      if (!res.ok) throw new Error(f + ' ' + res.status);
      const body = await res.arrayBuffer(), sum = hex(await crypto.subtle.digest('SHA-256', body)).slice(0, 16);
      if (sum !== FILES[f]) throw new Error(f + ' does not belong to ' + VERSION);
      await cache.put(url, new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' } }));
    }
  };
  try { await Promise.all([one(), one(), one(), one()]); } catch (e) { await caches.delete(NAME); throw e; }
}
self.addEventListener('install', e => e.waitUntil(fill()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('so-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
  for (const c of await self.clients.matchAll()) c.postMessage({ type: 'version', version: VERSION });
})()));
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'go') self.skipWaiting();
  if (e.data && e.data.type === 'version?' && e.source) e.source.postMessage({ type: 'version', version: VERSION });
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(ROOT)) return;
  let f = u.href.slice(ROOT.length).split(/[?#]/)[0]; if (e.request.mode === 'navigate' && (f === '' || f === 'index.html')) f = 'index.html';
  if (!(f in FILES)) return;                                             // not part of the game: leave it to the browser
  e.respondWith(caches.open(NAME).then(c => c.match(ROOT + f)).then(r => r || Response.error())); // never a file from another release
});
