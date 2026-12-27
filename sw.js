// Offline play. One release = one cache, filled completely and checked against the SHA-256 list below before it is ever used.
// If the server is half way through a deploy, a checksum fails, the install is dropped and the old release keeps running whole.
// The list is written by: node tools/build-sw.mjs   (run it as the last step before every deploy)
/*BEGIN*/
const VERSION = 'e9c14434f9', FILES = {
 "index.html": "72e0192287326e1b",
 "manifest.webmanifest": "7e486d6303d539f6",
 "css/app.css": "f46710b41559e3ff",
 "icons/icon-192.png": "32ee463b2a4d7afa",
 "icons/icon-512.png": "5b29e8aa5dd46335",
 "icons/icon.svg": "d8e04605b6bf4e5b",
 "js/audio/effects.js": "b683cb9b62ed6913",
 "js/audio/index.js": "6b07ee71ab39486e",
 "js/audio/kit.js": "56e9c7864a7303ad",
 "js/audio/levels.js": "6a736aec489e0b51",
 "js/audio/recipes.js": "f80fb364a03edc43",
 "js/audio/score.js": "7a81807747501d1b",
 "js/audio/worker.js": "a9fdaaa3110a9062",
 "js/bot/index.js": "29cf2897a71c84c4",
 "js/bot/styles.js": "574104fa7e41dbb5",
 "js/i18n/en.js": "925de7790872cfd6",
 "js/i18n/zh.js": "5c049cb6c0fa414b",
 "js/render/cast.js": "c7ede7ea1e95e22c",
 "js/render/demo.js": "fbabb04d0121ca6f",
 "js/render/field.glsl.js": "da76f119320190d9",
 "js/render/fx.js": "21aa57f0e949ca13",
 "js/render/geo.js": "14f87cdf2d721944",
 "js/render/glsl.js": "a01c453ca6be63bf",
 "js/render/index.js": "fc9104ffbeb0bfbb",
 "js/render/overlay.js": "9edd79d866a4c8f7",
 "js/render/palette.js": "238bbbac6e401d86",
 "js/render/river.js": "7df196df9240d8cd",
 "js/render/sky.js": "6d6c5cbbf8c6b22c",
 "js/render/structs.js": "12974b83ca33c986",
 "js/render/terrain.js": "2a1e651e921e44ab",
 "js/render/title.js": "ff1d299eb1a0dd37",
 "js/render/units.js": "c3e52d623a83cc1f",
 "js/render/world.js": "d1247b2735c7683b",
 "js/sim/actors.js": "4297bb3068bdd6c1",
 "js/sim/commands.js": "a9db3f7bbb57ca0a",
 "js/sim/core.js": "9d1eafb060f516e0",
 "js/sim/data.js": "a3bceb5fa25d7a9b",
 "js/sim/economy.js": "5f38bc1bb11d0f84",
 "js/sim/fx.js": "f397dd810ac1f880",
 "js/sim/index.js": "5741d872a9b2260c",
 "js/sim/light.js": "9e9603b130fdf23f",
 "js/sim/link.js": "c77a1d9391f929d9",
 "js/sim/maps.js": "663eaf70c2456d48",
 "js/sim/mission.js": "e47b200da7d5c249",
 "js/sim/nav.js": "d84ba8609fb6c993",
 "js/sim/powers.js": "e9642a10030c7d2e",
 "js/sim/squads.js": "f8843685d3cacebd",
 "js/sim/view.js": "3bb5a739e2af5f5b",
 "js/story/index.js": "59d87cecbd1496f3",
 "js/story/kit.js": "3fd5a32d32bf407b",
 "js/story/m1.js": "bfa4f99f3856ed6a",
 "js/story/m2.js": "ca50eea20d2f475a",
 "js/story/m3.js": "e0e1651926b4e4cc",
 "js/story/m4.js": "f1ee0c0556da5f4c",
 "js/story/m5.js": "bddd76ab4edf336c",
 "js/story/m6.js": "d3aaf5f9e4414ffc",
 "js/story/m7.js": "fb9bf3cbdc639142",
 "js/story/m8.js": "1da2010f340e9b3c",
 "js/story/m9.js": "0c927e0caebfba0f",
 "js/story/maps.js": "dc08af928b53ceb9",
 "js/story/missions.js": "4ff466eec5c237a4",
 "js/story/text.en.js": "e5eeaaa52b005b63",
 "js/story/text.zh.js": "01b316e572d1bde4",
 "js/ui/alerts.js": "754dc2e1a664362a",
 "js/ui/backdrop.js": "5eb6dce760cf6bda",
 "js/ui/dom.js": "ae4fc865f0e0f235",
 "js/ui/fake/bot.js": "8412acc468879ed3",
 "js/ui/fake/render.js": "55e2a81461359ec7",
 "js/ui/fake/sim.js": "cfddf3975fdcd46c",
 "js/ui/geom.js": "2ea451a5f0411de0",
 "js/ui/hints.js": "b33434dfad527649",
 "js/ui/hud.js": "eaa3fc66ddf22945",
 "js/ui/i18n.js": "c16b9d1162d6fad0",
 "js/ui/icons.js": "2e25a3508908a4e1",
 "js/ui/input.js": "b86a89da288d5407",
 "js/ui/main.js": "5ef64d9ac73a887f",
 "js/ui/mapinfo.js": "0b948f34ca84618c",
 "js/ui/modules.js": "af068d8e3635aee4",
 "js/ui/offline.js": "0d251a34b9abbe04",
 "js/ui/overlay.js": "54ff8464e8a5da8d",
 "js/ui/press.js": "5fe50bb094a0cac7",
 "js/ui/screens.js": "58c9e808441a22e7",
 "js/ui/session.js": "8a03493b9d3cee92",
 "js/ui/settings.js": "ddcce37892bb2c73",
 "js/ui/taps.js": "c19b5adc2f0d009a",
 "js/ui/theme.js": "d53ddff8c9104805",
 "js/ui/turning.js": "963cc0a69424790f",
 "js/ui/version.js": "d6ca04d498cb2ded",
 "vendor/three.core.js": "f84ae785ebe5b5de",
 "vendor/three.module.js": "a8894a2da424bbce"
};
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
