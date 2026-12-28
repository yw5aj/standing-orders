// Offline play. sw.js holds one complete, checksum-verified release; a new release takes over by itself on the title screen, before play starts: never in a match, never under a finger.
import { VERSION } from './version.js';
import { kept, fresh } from './keep.js';
export function setupWorker(app) {
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname); const q = new URLSearchParams(location.search);
  if (!('serviceWorker' in navigator) || (local && !q.has('sw')) || q.has('fake')) return;
  const title = () => { if (app.screens.cur === 'title') app.screens.redraw(); };
  let asked = false; const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked && !app.session) location.reload(); });
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.type === 'version') { app.offlineReady = true; if (e.data.version !== VERSION && !app.session && !had && app.screens.cur === 'title') return location.reload(); title(); } // first visit straddled a release
  });
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch { /* the browser decides */ } // ask it not to clear the game away
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const wait = w => { if (!w) return; const chk = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { app.updateReady = true; title(); } else if (w.state === 'activated') w.postMessage({ type: 'version?' }); }; chk(); w.addEventListener('statechange', chk); };
    wait(reg.waiting); wait(reg.installing); if (reg.active) reg.active.postMessage({ type: 'version?' });
    reg.addEventListener('updatefound', () => wait(reg.installing)); app.applyUpdate = () => { if (app.session || app.starting) return; asked = true; const w = reg.waiting; if (w) w.postMessage({ type: 'go' }); else location.reload(); };
    // The new one is complete (sw.js has checked every file) and nobody is playing: change over, once. Should the page then still be the old one, the line with the key on the title remains.
    const KEY = 'an.update'; let busy = 0; for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => { busy = performance.now(); }, true);
    setInterval(() => { if (!app.updateReady || !reg.waiting || asked || app.session || app.starting || document.hidden || app.screens.cur !== 'title' || performance.now() - busy < 1500 || fresh(kept())) return; /* a match he has just left is played on by the release it began in */ try { if (sessionStorage.getItem(KEY) === VERSION) return; sessionStorage.setItem(KEY, VERSION); } catch { return; } app.applyUpdate(); }, 400);
    setInterval(() => { if (!document.hidden && !app.session && navigator.onLine) reg.update().catch(() => {}); }, 18e5);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !app.session && app.screens.cur === 'title') reg.update().catch(() => {}); });
  }).catch(e => console.warn('[so] service worker', e));
}
