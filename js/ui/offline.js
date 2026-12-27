// Offline play. sw.js holds one complete, checksum-verified release; a new release waits until the player asks for it on the title screen.
import { VERSION } from './version.js';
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
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !app.session && app.screens.cur === 'title') reg.update().catch(() => {}); });
  }).catch(e => console.warn('[so] service worker', e));
}
