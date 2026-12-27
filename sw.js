// Offline play. One release = one cache, filled completely and checked against the SHA-256 list below before it is ever used.
// If the server is half way through a deploy, a checksum fails, the install is dropped and the old release keeps running whole.
// The list is written by: node tools/build-sw.mjs   (run it as the last step before every deploy)
/*BEGIN*/
const VERSION = 'c3ee050205', FILES = {
 "index.html": "6d62a5d80e37c5f8",
 "manifest.webmanifest": "71fd413649e5b0c8",
 "css/app.css": "37b93288eedb4968",
 "icons/icon-192.png": "3ce889d289f22db0",
 "icons/icon-512.png": "37ef90201c9e261f",
 "icons/icon.svg": "f7d235e745868a5a",
 "js/audio/effects.js": "04f2df2b5f6bd031",
 "js/audio/index.js": "dd0945d64a2ed6b7",
 "js/audio/kit.js": "2937a87015139609",
 "js/audio/levels.js": "de37f3487a8a8367",
 "js/audio/score.js": "2038275d5032f4c9",
 "js/i18n/en.js": "57b4d5e97936b475",
 "js/i18n/zh.js": "b68cdac4b9eb0983",
 "js/render/cast.js": "ca116687fda16b24",
 "js/render/demo.js": "c2b13310e5d525f5",
 "js/render/fx.js": "9f4b403336b2a0e7",
 "js/render/geo.js": "4a754dae686b0d1c",
 "js/render/glsl.js": "0963c2ff33d2d0fd",
 "js/render/index.js": "ee81c8aa4ac76aa7",
 "js/render/overlay.js": "9edd79d866a4c8f7",
 "js/render/palette.js": "7d48f421d98d214e",
 "js/render/structs.js": "95db3f4b0898d323",
 "js/render/terrain.js": "2a1e651e921e44ab",
 "js/render/units.js": "aef971bdba15f311",
 "js/render/world.js": "26603ac58b9786c4",
 "js/sim/commands.js": "7f3250bbafd0eed3",
 "js/sim/core.js": "ce9895a5b6a05f5d",
 "js/sim/data.js": "d10ad4bdbe96cf54",
 "js/sim/economy.js": "33f0addff4a6ca46",
 "js/sim/fx.js": "f397dd810ac1f880",
 "js/sim/index.js": "1d42f2cf72ae93e2",
 "js/sim/link.js": "0a60004c42217f88",
 "js/sim/maps.js": "53d8f2307eeed65d",
 "js/sim/mission.js": "34118e3bba91164d",
 "js/sim/nav.js": "41542d6954abbef1",
 "js/sim/powers.js": "9288a3f5ae9d8077",
 "js/sim/squads.js": "42183dea975363cd",
 "js/sim/view.js": "29134649e319174b",
 "js/ui/alerts.js": "8d704e31516909ae",
 "js/ui/dom.js": "ae4fc865f0e0f235",
 "js/ui/fake/bot.js": "8412acc468879ed3",
 "js/ui/fake/render.js": "45d0ad66d13887d9",
 "js/ui/fake/sim.js": "cfddf3975fdcd46c",
 "js/ui/geom.js": "2ea451a5f0411de0",
 "js/ui/hints.js": "013efd86adfc4144",
 "js/ui/hud.js": "f094d705dcfe03fd",
 "js/ui/i18n.js": "c16b9d1162d6fad0",
 "js/ui/icons.js": "73265a220a4e13f8",
 "js/ui/input.js": "057337f1fb365aa7",
 "js/ui/main.js": "f2b4d7d466862349",
 "js/ui/mapinfo.js": "0b948f34ca84618c",
 "js/ui/modules.js": "9fc68989a348367d",
 "js/ui/offline.js": "0d251a34b9abbe04",
 "js/ui/overlay.js": "2adf9a21ad6b8b6e",
 "js/ui/screens.js": "a6e0bb06f722655c",
 "js/ui/session.js": "ece07ac8a437e041",
 "js/ui/settings.js": "f30fbfa64d1ba5d2",
 "js/ui/theme.js": "c85d203527d46ab4",
 "js/ui/turning.js": "963cc0a69424790f",
 "js/ui/version.js": "36de779fa9165813",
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
