// Offline play. sw.js holds one complete, checksum-verified release; a new release takes over by itself on the title screen, before play starts: never in a match, never under a finger, and never while an unfinished match is kept: that one is played to its end by the release it began in, over any number of restarts (sw.js, `pin`).
import { VERSION } from './version.js';
import { kept, forget, hold } from './keep.js';
export function setupWorker(app) {
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname); const q = new URLSearchParams(location.search);
  if (!('serviceWorker' in navigator) || (local && !q.has('sw')) || q.has('fake')) return;
  const title = () => { if (app.screens.cur === 'title') app.screens.redraw(); };
  hold(!!kept()); let asked = false, pinned = false, up = false; const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked && !app.session) location.reload(); });
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.type === 'gone' && asked && !app.session) return location.reload();
    if (e.data && e.data.type === 'version') { app.offlineReady = true; if (e.data.version !== VERSION && e.data.pin === VERSION) app.updateReady = pinned = true; /* the new one is in charge already and lets this one run */ if (e.data.version !== VERSION && !app.session && !had && app.screens.cur === 'title') return location.reload(); title(); } // first visit straddled a release
  });
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch { /* the browser decides */ } // ask it not to clear the game away
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const wait = w => { if (!w) return; const chk = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { app.updateReady = true; title(); } else if (w.state === 'activated') w.postMessage({ type: 'version?' }); }; chk(); w.addEventListener('statechange', chk); };
    wait(reg.waiting); wait(reg.installing); if (reg.active) reg.active.postMessage({ type: 'version?' });
    reg.addEventListener('updatefound', () => wait(reg.installing)); app.applyUpdate = () => { if (app.session || app.starting) return; asked = true; forget(); /* only he himself gets here with a match still kept, and he has been told */ const w = reg.waiting || (pinned && reg.active); if (w) w.postMessage({ type: 'go' }); else location.reload(); };
    // The new one is complete (sw.js has checked every file) and nobody is playing: change over, once. Should the page then still be the old one, the line with the key on the title remains.
    const KEY = 'an.update'; let busy = 0; for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => { busy = performance.now(); }, true);
    setInterval(() => { if (!up && (app.session || app.screens.cur)) { up = true; const c = navigator.serviceWorker.controller; c && c.postMessage({ type: 'up' }); } if (!app.updateReady || !(reg.waiting || pinned) || asked || app.session || app.starting || document.hidden || app.screens.cur !== 'title' || performance.now() - busy < 1500 || kept()) return; try { if (sessionStorage.getItem(KEY) === VERSION) return; sessionStorage.setItem(KEY, VERSION); } catch { return; } app.applyUpdate(); }, 400);
    setInterval(() => { if (!document.hidden && !app.session && navigator.onLine) reg.update().catch(() => {}); }, 18e5);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !app.session && app.screens.cur === 'title') reg.update().catch(() => {}); });
  }).catch(e => console.warn('[so] service worker', e));
}
