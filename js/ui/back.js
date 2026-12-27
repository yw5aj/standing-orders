// Android's back. One entry of history stands in front of everything but the title, so that back means "one step out" and never "away with it all".
// An entry made without a touch is skipped by Chrome, so it is made on the first touch after it is needed.
export function setupBack(app) {
  let armed = false, going = false; const home = () => !app.session && !app.starting && !app.hush && (app.screens.cur === 'title' || !app.screens.cur);
  const settle = () => { if (going) return; try { if (!armed && !home()) { history.pushState({ an: 1 }, ''); armed = true; } else if (armed && home()) { going = true; history.back(); } } catch { /* an embedded page */ } };
  addEventListener('popstate', () => { armed = false; if (going) { going = false; return; } app.back(); });
  for (const n of ['pointerup', 'click', 'keyup']) addEventListener(n, () => setTimeout(settle, 0), true);
  // in a browser tab the first back only leaves the full screen: the match waits then, too
  let full = false; document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; if (full && !on && app.session && !document.hidden) app.togglePause(true); full = on; });
}
