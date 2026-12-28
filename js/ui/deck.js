// The deck: paints the machine under the plates. Places come from layout.js, facts from hud.js, pictures from css/skin/deck (baked with four directions of light).
// The still part (steel, edge, sockets) is painted once per size and people, on two canvases that fade into each other as the lamp wanders; what changes (berths, keys) is painted on #dk when a fact changes. Nothing here runs by the clock.
const DIR = new URL('../../css/skin/deck/', import.meta.url).href, art = new Map();
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => no(new Error('no picture ' + src)); i.src = src; });
/** The pictures of one people. One direction of light is enough to begin; the other three come later. */
function load(f) {
  if (art.has(f)) return art.get(f); const p = (async () => {
    const m = await (await fetch(DIR + f + '.json')).json(), a = { m, strip: [], parts: [], f }, one = async i => { [a.strip[i], a.parts[i]] = await Promise.all([img(`${DIR}${f}-strip-${i}.webp`), img(`${DIR}${f}-parts-${i}.webp`)]); }, first = m.lights.includes(1) ? 1 : m.lights[0];
    [a.things] = await Promise.all([img(`${DIR}${f}-things.webp`), one(first)]); a.have = [first]; a.rest = Promise.all(m.lights.filter(i => i !== first).map(one)).then(() => { a.have = m.lights.slice(); }, () => {}); return a;
  })(); art.set(f, p); p.catch(() => art.delete(f)); return p;
}
export function createDeck(cv) {
  const under = [0, 1].map(() => { const c = document.createElement('canvas'); c.className = 'dks'; c.setAttribute('aria-hidden', 'true'); cv.before(c); return c; }), g = cv.getContext('2d');
  let L = null, d = 1, F = 'man', A = null, S = null, key = '', lamp = null, top = 0, shown = [-1, -1], turn = 0; const made = new Map();
  const nearest = i => (A.have.includes(i) ? i : A.have.reduce((b, q) => (Math.abs(q - i) < Math.abs(b - i) ? q : b))), lit = () => nearest(lamp === null ? 1 : Math.round(lamp));
  // ---- painting with parts
  const part = (c, li, n, x, y, w, h) => { const r = A.m.parts[n]; if (r) c.drawImage(A.parts[li], r[0], r[1], r[2], r[3], x, y, w, h); };
  /** Nine slices: corners keep their size, the rest gives way. e = corner in picture pixels, m = the soft rim outside the thing itself. */
  const nine = (c, li, n, q, e = 46, m = 14 * 1.25) => {
    const r = A.m.parts[n]; if (!r) return; const s = L.k / A.m.px, M = m * s, X = q.x - M, Y = q.y - M, W = q.w + 2 * M, H = q.h + 2 * M, E = Math.min(e, r[2] / 2 - 1, r[3] / 2 - 1), z = Math.min(E * s, W / 2, H / 2), sx = [0, E, r[2] - E, r[2]], sy = [0, E, r[3] - E, r[3]], dx = [0, z, W - z, W], dy = [0, z, H - z, H];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const w = dx[i + 1] - dx[i], h = dy[j + 1] - dy[j]; if (w > 0 && h > 0) c.drawImage(A.parts[li], r[0] + sx[i], r[1] + sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], X + dx[i], Y + dy[j], w + 0.25, h + 0.25); }
  };
  const thing = (c, n, x, y, w, h, a = 1) => { const r = A.m.things[n]; if (!r) return; const s = Math.min(w / r[2], h / r[3], 1.15 * L.k / A.m.px * 2), W = r[2] * s, H = r[3] * s; c.globalAlpha = a; c.drawImage(A.things, r[0], r[1], r[2], r[3], x - W / 2, y - H / 2, W, H); c.globalAlpha = 1; };
  /** A casting that hangs from the upper edge of the screen. */
  const beam = (c, li, x0, x1, h, flip) => { const r = A.m.parts.beam; if (!r) return; const s = L.k / A.m.px, a = 62, b = 40, z = a * s, v = b * s, P = A.parts[li]; c.save(); if (flip) { c.translate(x0 + x1, 0); c.scale(-1, 1); } for (const [sx, sw, dx, dw] of [[0, a, x0, z], [a, r[2] - a - 6, x0 + z, x1 - x0 - z]]) { c.drawImage(P, r[0] + sx, r[1], sw, r[3] - b, dx, 0, dw + 0.3, h - v + 0.3); c.drawImage(P, r[0] + sx, r[1] + r[3] - b, sw, b, dx, h - v, dw + 0.3, v); } c.restore(); };
  // ---- the still part
  function still(c, li) {
    c.width = Math.round(L.W * d); c.height = Math.round(L.H * d); const x = c.getContext('2d'), P = A.strip[li], s = L.k / A.m.px, T = 12 * 1.25, n = Math.ceil(L.W * d), half = P.width / 2; x.setTransform(d, 0, 0, d, 0, 0); x.imageSmoothingQuality = 'high';
    for (let i = 0; i < n; i += 2) { const X = (i + 1) / d, u = ((((X - L.W / 2) / s + half) % P.width) + P.width) % P.width, y = L.lip(X) - T * s, w = Math.min(2 / d / s, P.width - u); x.drawImage(P, u, 0, w, P.height, i / d, y, 2 / d + 0.35, P.height * s); const e = y + P.height * s; if (e < L.H) x.drawImage(P, u, P.height - 90, w, 90, i / d, e - 1, 2 / d + 0.35, L.H - e + 1); }
    // the edge burns where the lamp is and sinks into the dark away from it; downwards the steel gets darker, the letters stand better there
    x.globalCompositeOperation = 'source-atop'; const lx = L.W * li / 3, H0 = x.createLinearGradient(0, 0, L.W, 0); for (let i = 0; i <= 8; i++) H0.addColorStop(i / 8, `rgba(3,5,9,${(0.52 * Math.min(1, Math.abs(L.W * i / 8 - lx) / (L.W * 0.75))).toFixed(3)})`); x.fillStyle = H0; x.fillRect(0, 0, L.W, L.H); const V0 = x.createLinearGradient(0, L.H - L.hs, 0, L.H); V0.addColorStop(0, 'rgba(3,5,9,.05)'); V0.addColorStop(1, 'rgba(3,5,9,.5)'); x.fillStyle = V0; x.fillRect(0, L.H - L.hs, L.W, L.hs); x.globalCompositeOperation = 'source-over';
    const at = L.at, m = at.mini, fs = L.slots.filter(q => /^foe/.test(q.id)), pa = at.pause; if (m && A.m.corner) { const r = A.m.parts.corner, [cx, cy, R] = A.m.corner, z = m.w / 2 / R; part(x, li, 'corner', m.x + m.w / 2 - cx * z, m.y + m.h / 2 - cy * z, r[2] * z, r[3] * z); if (pa && fs.length) { const x0 = Math.min(...fs.map(q => q.x)) - 12 * L.k; if (fs[1]) beam(x, li, x0, fs[1].x + fs[1].w + 14 * L.k, fs[1].y + fs[1].h + 9 * L.k); beam(x, li, x0, pa.x + pa.w + 7 * L.k, pa.y + pa.h + 7 * L.k); } else if (pa) beam(x, li, pa.x - 12 * L.k, pa.x + pa.w + 7 * L.k, pa.y + pa.h + 7 * L.k); }
    for (const id of ['res', 'ruler']) if (at[id]) nine(x, li, 'well', at[id]);
    if (at.holo) nine(x, li, 'well', at.holo); { const r = A.m.parts.fairlead, w = r[2] * s, h = r[3] * s; part(x, li, 'fairlead', L.W / 2 - w / 2, L.lip(L.W / 2) - h * 0.56, w, h); }
  }
  /** Two directions of light lie on top of each other; the upper one is as strong as the lamp has moved. Quarters are fine enough. */
  function shade() {
    if (!L || !A) return; const v = lamp === null ? 1 : lamp, lo = Math.min(2, Math.floor(v)), t = Math.round((v - lo) * 4) / 4, a = nearest(lo), b = nearest(lo + 1), want = t === 0 || a === b ? [a, a] : [a, b];
    if (!shown.includes(want[0])) { const i = shown[0] === want[1] ? 1 : 0; still(under[i], want[0]); shown[i] = want[0]; } if (!shown.includes(want[1])) { const i = shown[0] === want[0] ? 1 : 0; still(under[i], want[1]); shown[i] = want[1]; }
    const ia = shown.indexOf(want[0]), ib = shown.indexOf(want[1]); if (ia === ib) { under[ia].style.opacity = 1; under[1 - ia].style.opacity = 0; } else { under[1].style.opacity = ib === 1 ? t : 1 - t; under[0].style.opacity = 1; } if (top !== lit()) { top = lit(); key = ''; if (S) api.state(S); }
  }
  // ---- what changes
  const OUT = 1.6;
  function berth(q, s, li) {
    if (!s.there) return; { const n = s.sel ? 'berth_sel' : 'berth', u = n + '_' + s.unit; if (A.m.parts[u]) nine(g, li, u, q, 999); else nine(g, li, n, q); } const k = L.k, dy = s.down ? OUT * k : 0; if (s.fight) { g.fillStyle = 'rgba(255,74,38,.26)'; g.fillRect(q.x + 5 * k, q.y + 5 * k, q.w - 10 * k, q.h - 10 * k); } thing(g, s.unit, q.x + q.w / 2, q.y + q.h / 2 - 3 * k + dy, q.w - 9 * k, q.h - 17 * k);
  }
  function button(q, s, li) {
    const k = L.k, order = q.act || q.id === 'all'; if (!s.there) return; const n = order ? 'och' : 'key', dy = s.down ? OUT * k : 0; nine(g, li, n + (s.down ? '_down' : s.on && q.id[0] !== 'u' ? '_on' : ''), { x: q.x + 2, y: q.y + 2, w: q.w - 4, h: q.h - 4 }, 52);
    if (s.unit && q.wide === false) thing(g, s.unit, q.x + q.w / 2, q.y + q.h * 0.36 + dy, q.w - 8 * k, q.h * 0.56, s.no ? 0.5 : 1); else if (s.unit) { const w = q.w * 0.46; g.fillStyle = 'rgba(3,5,9,.62)'; g.beginPath(); g.roundRect(q.x + 5 * k, q.y + 5 * k, w, q.h - 10 * k, 4 * k); g.fill(); thing(g, s.unit, q.x + 5 * k + w / 2, q.y + q.h / 2 + dy, w - 4 * k, q.h - 13 * k, s.no ? 0.5 : 1); } else if (q.id === 'pause') thing(g, 'pause', q.x + q.w / 2, q.y + q.h / 2 + dy, q.w * 0.5, q.h * 0.46); else thing(g, s.act, q.x + q.w / 2, q.y + q.h * 0.36 + dy, q.w * 0.74, q.h * 0.54, s.no ? 0.5 : 1);
    if (s.no) { g.fillStyle = 'rgba(4,7,12,.42)'; g.beginPath(); g.roundRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6, 6 * k); g.fill(); }
  }
  const api = {
    art: true, ready: load('man').then(() => {}),
    async place(l, o = {}) { const f = o.faction || 'man', mine = ++turn; let a; try { a = await load(f); } catch { a = await load('man'); } if (mine !== turn) return; L = l; d = o.dpr || 1; F = f; A = a; shown = [-1, -1]; key = ''; cv.width = Math.round(L.W * d); cv.height = Math.round(L.H * d); for (const c of under) c.hidden = false; shade(); if (S) api.state(S); a.rest.then(() => { if (mine === turn && L) { shade(); } }); },
    state(s) { S = s; if (!L || !A) return; const li = lit(), k = li + JSON.stringify(s); if (k === key) return; key = k; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, L.W, L.H); for (const q of L.slots) { const x = s[q.id] || {}; if (q.kind === 'berth') berth(q, x, li); else if (q.kind === 'key') button(q, q.id === 'pause' ? { ...x, there: true } : x, li); else if (/^foe|line/.test(q.id)) { if (x.there) nine(g, li, 'well', q); } else if (q.id === 'sum') { if (x.there) { beam(g, li, 0, q.x + q.w + 12 * L.k, q.y + q.h + 8 * L.k, true); nine(g, li, 'well', q); } } else if (q.kind === 'holo' && x.there) thing(g, 'h_' + x.unit, q.x + q.w * 0.3, q.y + q.h * 0.44, q.w * 0.54, q.h * 1.12); } },
    /** Where the lamp stands on the screen: {x, y, k}, CSS px. Left 0, above left 1, above right 2, right 3. */
    light(p) { if (!L || !p) return; const dx = p.x - L.W / 2, dy = L.H - L.hc / 2 - p.y, a = Math.atan2(Math.max(0, dy), dx) / Math.PI, v = Math.max(0, Math.min(3, (1 - a) * 3)); const q = Math.round(v * 4) / 4; if (q === lamp) return; lamp = q; shade(); },
    /** The rope from the winch to the star that is home. The one who draws the field calls this on his own canvas, every frame: three plain strokes. */
    cable(c, x1, y1) { if (!L) return; const x0 = L.W / 2, y0 = L.lip(x0) + 4 * L.k, n = Math.hypot(x1 - x0, y1 - y0); if (n < 30) return; const G = c.createLinearGradient(x0, y0, x1, y1); G.addColorStop(0, 'rgba(150,160,172,.95)'); G.addColorStop(1, 'rgba(120,130,142,.35)'); c.save(); c.lineCap = 'butt'; const w = 3.4 * L.k; for (const [a, b, col, dash] of [[w + 1.4, 0, 'rgba(2,4,8,.7)', null], [w, 0, G, null], [w, 0, 'rgba(10,14,20,.55)', [2.2, 3.4]]]) { c.setLineDash(dash || []); c.strokeStyle = col; c.lineWidth = a; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.restore(); },
    /** A squad's plate on the field: the same thing as its berth, small. Call it on your own canvas, every frame if you like; each kind is put together once. b: {unit, faction, sel, ghost}, x y = middle, w = width in CSS px. Returns false while the pictures of that people are not here yet: draw the old one then. */
    badge(c, x, y, b, w = 34) {
      const f = b.faction || F, a = art.get(f); if (!a) { load(f).catch(() => {}); return false; } if (!a.done) { a.then(q => { a.done = q; }, () => {}); return false; }
      const k = [f, b.unit, b.sel ? 1 : 0, w, d].join(), h = Math.round(w * 0.84), m = 4; let q = made.get(k); if (!q) { q = document.createElement('canvas'); q.width = Math.round((w + 2 * m) * d); q.height = Math.round((h + 2 * m) * d); const x = q.getContext('2d'), A0 = A, L0 = L; x.setTransform(d, 0, 0, d, 0, 0); A = a.done; L = { ...(L0 || {}), k: 0.72 }; const li = A.have[0], n = b.sel ? 'berth_sel' : 'berth', u = n + '_' + b.unit, r = { x: m, y: m, w, h }; if (A.m.parts[u]) nine(x, li, u, r, 999); else nine(x, li, n, r); thing(x, b.unit, m + w / 2, m + h / 2, w - 9, h - 8); A = A0; L = L0; made.set(k, q); }
      if (b.ghost) c.globalAlpha *= 0.45; c.drawImage(q, x - w / 2 - m, y - h / 2 - m, w + 2 * m, h + 2 * m); if (b.ghost) c.globalAlpha /= 0.45; return true;
    },
    clear() { turn++; L = null; S = null; key = ''; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); for (const c of under) { c.width = c.height = 1; c.hidden = true; } shown = [-1, -1]; },
  };
  return api;
}
