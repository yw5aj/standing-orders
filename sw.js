// Offline play. One release = one cache, filled completely and checked against the SHA-256 list below before it is ever used.
// If the server is half way through a deploy, a checksum fails, the install is dropped and the old release keeps running whole.
// The list is written by: node tools/build-sw.mjs   (run it as the last step before every deploy)
/*BEGIN*/
const VERSION = '003d6c7966', FILES = {
 "index.html": "152f1849ce523c35",
 "manifest.webmanifest": "7e486d6303d539f6",
 "css/app.css": "818298956c4027dd",
 "css/fonts/chars.json": "4c5242a85b8ca726",
 "css/fonts/ox-300.woff2": "4e29a0f7d5fe7d91",
 "css/fonts/ox-500.woff2": "14cbcea1b25a19b9",
 "css/fonts/ox-700.woff2": "6ce3d529d573ff8f",
 "css/fonts/sc-200.woff2": "457b8936e5aa0fdc",
 "css/fonts/sc-300.woff2": "18da65f016562c87",
 "css/fonts/sc-500.woff2": "fca46c2d73cd64c8",
 "css/fonts/sc-700.woff2": "61b3eacdff5104e4",
 "css/fonts/sp-200.woff2": "14033635fd984a41",
 "css/fonts/sp-300.woff2": "914698b9e2bbf156",
 "css/fonts/sp-500.woff2": "b906ed2af453fb42",
 "css/fonts/sp-700.woff2": "6884f26420513640",
 "css/fonts.css": "3b55530826d5abb8",
 "css/space.css": "6afe0991e670389e",
 "icons/icon-192.png": "32ee463b2a4d7afa",
 "icons/icon-512.png": "5b29e8aa5dd46335",
 "icons/icon.svg": "d8e04605b6bf4e5b",
 "js/audio/effects.js": "f0013e04227dd479",
 "js/audio/index.js": "da249810dc0be791",
 "js/audio/kit.js": "d0dc2f2c21d960c9",
 "js/audio/levels.js": "10586df4b7a3dfc0",
 "js/audio/recipes.js": "f80fb364a03edc43",
 "js/audio/score.js": "7a81807747501d1b",
 "js/audio/worker.js": "a9fdaaa3110a9062",
 "js/bot/index.js": "90ba5d857f9a553c",
 "js/bot/styles.js": "d88c35e0d10fef07",
 "js/bot/watch.js": "abc91f70a2d003fe",
 "js/demos.js": "5ded000518e504b5",
 "js/i18n/en.js": "44125cf503371680",
 "js/i18n/zh.js": "89da93e0a55ed974",
 "js/render/cast.js": "d5cf789328f3a4d6",
 "js/render/cinema.js": "3845b22c1db7a699",
 "js/render/demo.js": "fbabb04d0121ca6f",
 "js/render/field.glsl.js": "c79214fec1b1718e",
 "js/render/fx.js": "fa2943322927fe05",
 "js/render/geo.js": "14f87cdf2d721944",
 "js/render/glsl.js": "60758901e733c79f",
 "js/render/index.js": "7868b908b84e37bc",
 "js/render/overlay.js": "9edd79d866a4c8f7",
 "js/render/palette.js": "238bbbac6e401d86",
 "js/render/river.js": "3e337836911bda68",
 "js/render/sky.js": "fd41ca578e59ec06",
 "js/render/structs.js": "c6ddbf216ccb7c7c",
 "js/render/swell.js": "378195107c6c355f",
 "js/render/terrain.js": "2a1e651e921e44ab",
 "js/render/title.js": "377ecb467cc644f0",
 "js/render/units.js": "c3e52d623a83cc1f",
 "js/render/world.js": "d1247b2735c7683b",
 "js/sim/actors.js": "4297bb3068bdd6c1",
 "js/sim/commands.js": "7003f7ad63911ffa",
 "js/sim/core.js": "e48c1f21d418db9e",
 "js/sim/data.js": "b3ee853608e17ad3",
 "js/sim/economy.js": "489d5a04c81307ba",
 "js/sim/fx.js": "f397dd810ac1f880",
 "js/sim/index.js": "04124c3e590e3913",
 "js/sim/light.js": "f6531ff0b1ec92ba",
 "js/sim/link.js": "e9f863b6d787efac",
 "js/sim/maps.js": "7916941f703859a4",
 "js/sim/mission.js": "8c4e2c601b1ce765",
 "js/sim/nav.js": "d84ba8609fb6c993",
 "js/sim/openings.js": "ab1fe6b18904c050",
 "js/sim/powers.js": "f7fb123eeba1d43a",
 "js/sim/squads.js": "0c7c46292f6063a9",
 "js/sim/view.js": "3b6f9af368d58b8e",
 "js/story/index.js": "59d87cecbd1496f3",
 "js/story/kit.js": "edfc93e78a66b34b",
 "js/story/m1.js": "7a11b2ca552c95e0",
 "js/story/m2.js": "9e815987a0b99161",
 "js/story/m3.js": "1f475079def673dd",
 "js/story/m4.js": "3ed40b24ab3cf395",
 "js/story/m5.js": "3579725616d74dfd",
 "js/story/m6.js": "e603ff099f8ac37d",
 "js/story/m7.js": "d5e643fe4590296e",
 "js/story/m8.js": "183fa0282e52c80f",
 "js/story/m9.js": "8fca3bd555e9c9e7",
 "js/story/maps.js": "734316f66c2a49ef",
 "js/story/missions.js": "82536180c0362b6f",
 "js/story/text.en.js": "f76706878a976dab",
 "js/story/text.zh.js": "3bf2560e5a5eb98c",
 "js/ui/alerts.js": "d58bbbf25309e0c3",
 "js/ui/backdrop.js": "ff08e818ca7d504b",
 "js/ui/director.js": "257e43e073d1a610",
 "js/ui/dom.js": "ae4fc865f0e0f235",
 "js/ui/fake/bot.js": "8412acc468879ed3",
 "js/ui/fake/render.js": "55e2a81461359ec7",
 "js/ui/fake/sim.js": "cfddf3975fdcd46c",
 "js/ui/geom.js": "2ea451a5f0411de0",
 "js/ui/hints.js": "eb7c0fce922602a3",
 "js/ui/hud.js": "579098f21c351858",
 "js/ui/i18n.js": "c16b9d1162d6fad0",
 "js/ui/icons.js": "dc9ce8e4142c2520",
 "js/ui/input.js": "9108562ae6cc97f2",
 "js/ui/main.js": "96d31f885f644145",
 "js/ui/mapinfo.js": "0b948f34ca84618c",
 "js/ui/modules.js": "af068d8e3635aee4",
 "js/ui/mymatches.js": "2400b0e0fcc26c09",
 "js/ui/offer.js": "d7fa76cc71d41d4f",
 "js/ui/offline.js": "c94807567d369ccb",
 "js/ui/overlay.js": "dff347f89256224a",
 "js/ui/perf.js": "a2904ac28c53af77",
 "js/ui/press.js": "d38bdc6dda569489",
 "js/ui/replay.js": "e178318df98914ff",
 "js/ui/replay_worker.js": "0549b8055e70edf0",
 "js/ui/screens.js": "741a1c0038f4e969",
 "js/ui/session.js": "fc3f0c6c22fa2056",
 "js/ui/settings.js": "ddcce37892bb2c73",
 "js/ui/taps.js": "7620e7992f0813fd",
 "js/ui/theme.js": "bddf67a7c8077222",
 "js/ui/tips.js": "3dcfcd7aa05ccf33",
 "js/ui/turning.js": "1958dcf062d1ab38",
 "js/ui/version.js": "f52163c166769bfb",
 "js/ui/watch.js": "58eeb3f1a971cbf0",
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
