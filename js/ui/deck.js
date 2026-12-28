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
  const nine = (c, li, n, q, e = 46, m = 14 * 1.25, sm = 1) => {
    const r = A.m.parts[n]; if (!r) return; const s = L.k / A.m.px * sm, M = m * s, X = q.x - M, Y = q.y - M, W = q.w + 2 * M, H = q.h + 2 * M, E = Math.min(e, r[2] / 2 - 1, r[3] / 2 - 1), z = Math.min(E * s, W / 2, H / 2), sx = [0, E, r[2] - E, r[2]], sy = [0, E, r[3] - E, r[3]], dx = [0, z, W - z, W], dy = [0, z, H - z, H];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const w = dx[i + 1] - dx[i], h = dy[j + 1] - dy[j]; if (w > 0 && h > 0) c.drawImage(A.parts[li], r[0] + sx[i], r[1] + sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], X + dx[i], Y + dy[j], w + 0.25, h + 0.25); }
  };
  const well = (c, li, q) => nine(c, li, 'well', F === 'man' ? q : { x: q.x - 6 * L.k, y: q.y - 4 * L.k, w: q.w + 12 * L.k, h: q.h + 8 * L.k });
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
    for (const id of ['res', 'ruler']) if (at[id]) well(x, li, at[id]);
    { const r = A.m.parts.fairlead, w = r[2] * s, h = r[3] * s; part(x, li, 'fairlead', L.W / 2 - w / 2, L.lip(L.W / 2) - h * 0.56, w, h); }
  }
  /** Two directions of light lie on top of each other; the upper one is as strong as the lamp has moved. Quarters are fine enough. */
  function shade() {
    if (!L || !A) return; const v = lamp === null ? 1 : lamp, lo = Math.min(2, Math.floor(v)), t = Math.round((v - lo) * 4) / 4, a = nearest(lo), b = nearest(lo + 1), want = t === 0 || a === b ? [a, a] : [a, b];
    if (!shown.includes(want[0])) { const i = shown[0] === want[1] ? 1 : 0; still(under[i], want[0]); shown[i] = want[0]; } if (!shown.includes(want[1])) { const i = shown[0] === want[0] ? 1 : 0; still(under[i], want[1]); shown[i] = want[1]; }
    const ia = shown.indexOf(want[0]), ib = shown.indexOf(want[1]); if (ia === ib) { under[ia].style.opacity = 1; under[1 - ia].style.opacity = 0; } else { under[1].style.opacity = ib === 1 ? t : 1 - t; under[0].style.opacity = 1; } if (top !== lit()) { top = lit(); key = ''; if (S) api.state(S); }
  }
  // ---- what changes
  const OUT = 1.6, put = (n, r, dy = 0, al = 1) => thing(g, n, r.x + r.w / 2, r.y + r.h / 2 + dy, r.w, r.h, al), dim = (q, a) => { const k = L.k; g.fillStyle = `rgba(4,6,10,${a})`; g.beginPath(); g.roundRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6, 6 * k); g.fill(); };
  /** The light in a slot: what stands in it is lit from inside, so the eye finds it at once. */
  const glowAt = (r, col, a) => { const x = r.x + r.w / 2, y = r.y + r.h / 2, R = F === 'man' ? Math.max(r.w, r.h) * 0.72 : Math.min(r.w, r.h) * 0.62, G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, `rgba(${col},${a})`); G.addColorStop(1, `rgba(${col},0)`); g.fillStyle = G; g.fillRect(r.x, r.y, r.w, r.h); }, FIRE = { man: '255,150,80', slow: '60,220,150', fall: '140,110,255' };
  function berth(q, s, li) {
    if (!s.there) return; const n = s.sel ? 'berth_sel' : 'berth', u = n + '_' + s.unit, r = q.art || q; if (A.m.parts[u]) nine(g, li, u, q, 999); else nine(g, li, n, q);
    glowAt(r, s.fight ? '255,60,30' : FIRE[F], s.fight ? 0.5 : s.sel ? 0.42 : 0.2); put(s.unit, r, s.down ? OUT * L.k : 0);
  }
  /** Words lie in a dark recess of the key. */
  const recess = r => { const k = L.k, x = r.x - 1, y = r.y - 0.5, w = r.w + 2, h = r.h + 1; g.fillStyle = 'rgba(3,5,9,.74)'; g.beginPath(); g.roundRect(x, y, w, h, F === 'man' ? 3 * k : h / 2); g.fill(); if (F === 'man') { g.fillStyle = 'rgba(210,220,232,.13)'; g.fillRect(x + 3 * k, y + h - 0.4, w - 6 * k, 0.8); } };
  function button(q, s, li) {
    if (!s.there) return; const k = L.k, order = q.act || q.id === 'all', dy = s.down ? OUT * k : 0; nine(g, li, (order && !q.answer ? 'och' : 'key') + (s.down ? '_down' : s.on && q.id[0] !== 'u' ? '_on' : ''), { x: q.x + 1, y: q.y + 1, w: q.w - 2, h: q.h - 2 }, 52);
    if (q.id === 'pause') return thing(g, 'pause', q.x + q.w / 2, q.y + q.h / 2 + dy, q.w * 0.5, q.h * 0.46); const r = q.art || q; if (q.answer && !q.art) return;
    if (q.answer && q.art) { /* the three ropes: each in a lit pit of its own */ const e = { x: q.x + 5 * k, y: q.y + 4 * k + dy, w: q.w - 10 * k, h: q.h - 9 * k }; g.fillStyle = 'rgba(3,5,9,.78)'; g.beginPath(); g.roundRect(e.x, e.y, e.w, e.h, 5 * k); g.fill(); glowAt({ x: e.x, y: e.y, w: e.w, h: e.h - 14 * k }, FIRE[F], s.down ? 0.6 : 0.3); put(s.act, { x: e.x + 3 * k, y: e.y + 2 * k, w: e.w - 6 * k, h: e.h - 20 * k }); return; }
    if (q.text) recess({ ...q.text, y: q.text.y + dy });
    if (s.unit) { if (q.wide !== false) { const e = { x: r.x, y: r.y + dy, w: r.w, h: r.h }; e.w -= 4 * k; if (A.m.parts['berth_' + s.unit]) nine(g, li, (s.on ? 'berth_sel_' : 'berth_') + s.unit, e, 999); else nine(g, li, s.on ? 'berth_sel' : 'berth', e, 34, 14 * 1.25, 0.62); const i = 4 * k; g.save(); g.beginPath(); g.rect(e.x + i, e.y + i, e.w - 2 * i, e.h - 2 * i); g.clip(); glowAt({ x: e.x + i, y: e.y + i, w: e.w - 2 * i, h: e.h - 2 * i }, FIRE[F], s.no ? 0.12 : 0.28); put(s.unit, { x: e.x - 1 * k, y: e.y + 3 * k, w: e.w + 2 * k, h: e.h - 6 * k }, 0, s.no ? 0.72 : 1); g.restore(); } else put(s.unit, r, dy, s.no ? 0.7 : 1); if (s.no) return; }
    else { put(s.act, { x: r.x - 2, y: r.y - 2.5, w: r.w + 4, h: r.h + 4 }, dy, s.no ? 0.55 : 1); } if (s.no) dim(q, 0.3);
  }
  /** Who is chosen: a drawing in light that rises out of its well. */
  function holo(q, s, li) { well(g, li, q); if (!s.there) return; const r = q.art, x = r.x + r.w / 2, b = q.y + q.h - 5, G = g.createLinearGradient(0, b, 0, r.y - 4); G.addColorStop(0, 'rgba(96,160,255,.42)'); G.addColorStop(1, 'rgba(96,160,255,0)'); g.fillStyle = G; g.beginPath(); g.moveTo(x - r.w * 0.24, b); g.lineTo(x + r.w * 0.24, b); g.lineTo(x + r.w * 0.52, r.y); g.lineTo(x - r.w * 0.52, r.y); g.fill(); put('h_' + (A.m.things['h_' + s.unit] ? s.unit : 'flagship'), { x: r.x - 2, y: r.y, w: r.w + 4, h: r.h }); }
  /** The foe's number is told by the foe's own stuff: it creeps over your steel. */
  function foe(q, s, li) { well(g, li, q); const a = s.faction && s.faction !== F && art.get(s.faction); if (!a) { if (s.faction && s.faction !== F) load(s.faction).then(() => { key = ''; if (S) api.state(S); }, () => {}); return; } if (!a.done) { a.then(v => { a.done = v; key = ''; if (S) api.state(S); }); return; } const v = a.done, r = v.m.parts.creep; if (!r) { const K = A; A = v; nine(g, v.have[0], 'well', q); A = K; return; } const kx = q.w / 232 * 300, ky = q.h / 56 * 118; g.drawImage(v.parts[v.have[0]], r[0], r[1], r[2], r[3], q.x + q.w / 2 - kx / 2, q.y + q.h / 2 - ky / 2 - q.h * 0.07, kx, ky * 136 / 118); }
  const api = {
    art: true, ready: load('man').then(() => {}),
    async place(l, o = {}) { const f = o.faction || 'man', mine = ++turn; let a; try { a = await load(f); } catch { a = await load('man'); } if (mine !== turn) return; L = l; d = o.dpr || 1; F = f; A = a; shown = [-1, -1]; key = ''; cv.width = Math.round(L.W * d); cv.height = Math.round(L.H * d); for (const c of under) c.hidden = false; shade(); if (S) api.state(S); a.rest.then(() => { if (mine === turn && L) { shade(); } }); },
    state(s) { S = s; if (!L || !A) return; const li = lit(), k = li + JSON.stringify(s); if (k === key) return; key = k; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, L.W, L.H); { const R = L.at.res, x = s.res; if (R && R.marks && (!x || x.there !== false)) for (const m of R.marks) put(m.act, m); } for (const q of [...L.slots].sort((a, b) => /^(foe|goal|askset)/.test(b.id) - /^(foe|goal|askset)/.test(a.id))) { const x = s[q.id] || {}; if (q.kind === 'berth') berth(q, x, li); else if (q.kind === 'key') button(q, q.id === 'pause' ? { ...x, there: true } : x, li); else if (/^foe/.test(q.id)) { if (x.there) foe(q, x, li); } else if (q.id === 'line') { if (x.there) { well(g, li, q); const w = 40 * L.k; (x.items || []).slice(0, Math.floor(q.w / w)).forEach((u, i) => { const r = { x: q.x + q.w - (i + 1) * w + 2, y: q.y + 3, w: w - 9, h: q.h - 6 }; if (!i) glowAt({ x: r.x, y: r.y, w: r.w, h: r.h }, FIRE[F], 0.3); put(u, r, 0, i ? 0.75 : 1); }); } } else if (q.id === 'goal' || q.id === 'askset') { if (x.there) { beam(g, li, q.x - 12 * L.k, q.x + q.w + 4 * L.k, q.y + q.h + 7 * L.k); well(g, li, q); if (q.id === 'askset' && (s.goal || {}).there) nine(g, li, 'well', L.at.goal); } } else if (q.id === 'askline') { if (x.there) well(g, li, q); } else if (q.id === 'sum' || q.id === 'num') { if (x.there) { beam(g, li, 0, q.x + q.w + 12 * L.k, q.y + q.h + 8 * L.k, true); well(g, li, q); } } else if (q.kind === 'holo') holo(q, x, li); else if (q.id === 'asks' && x.there) for (let i = 0; i < (x.of || 8); i++) { const n = i < x.n ? 'lamp_on' : 'lamp_off', r = A.m.parts[n], z = Math.min(q.h, q.w / (x.of || 8)) * 1.5; part(g, li, n, q.x + (i + 0.5) * q.w / (x.of || 8) - z / 2, q.y + q.h / 2 - z / 2, z, z); } } },
    /** Where the lamp stands on the screen: {x, y, k}, CSS px. Left 0, above left 1, above right 2, right 3. */
    light(p) { if (!L || !p) return; const dx = p.x - L.W / 2, dy = L.H - L.hc / 2 - p.y, a = Math.atan2(Math.max(0, dy), dx) / Math.PI, v = Math.max(0, Math.min(3, (1 - a) * 3)); const q = Math.round(v * 4) / 4; if (q === lamp) return; lamp = q; shade(); },
    /** The rope from the winch to a star. The one who draws the field calls this on his own canvas, every frame. o: {slack 0..1 (how far it hangs through), cut 0..1 (parted, and how far the ends have fallen back)}. Far off it is thin and dark: it goes a long way. */
    cable(c, x1, y1, o = {}) {
      if (!L || !A) return; const x0 = L.W / 2, y0 = L.lip(x0) + 2 * L.k, n = Math.hypot(x1 - x0, y1 - y0); if (n < 24) return; if (F !== 'man') return this.thread(c, x0, y0, x1, y1, o); const r = A.m.parts.rope, P = A.parts[lit()];
      const cut = o.cut || 0, sag = (o.slack || 0) * Math.min(90, n * 0.22), N = sag || cut ? 22 : Math.max(5, Math.min(12, Math.round(n / 40))), w0 = 7.2 * L.k, w1 = 2.6 * L.k, at = t => ({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + sag * 4 * t * (1 - t) + (cut ? cut * cut * 60 * Math.abs(Math.sin(t * 3)) : 0) }); c.save();
      const px = r ? r[3] - 2 * 0 : 1, tile = r ? r[2] : 1; let u = 0, p = at(0); for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, q = at(t1); if (cut && t1 > 0.42 - cut * 0.3 && t0 < 0.58 + cut * 0.3) { p = q; continue; } const l = Math.hypot(q.x - p.x, q.y - p.y), w = w0 + (w1 - w0) * (t0 + t1) / 2, sc = w / (px * 0.62), len = Math.min(tile, l / sc); c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(q.y - p.y, q.x - p.x)); if (r) { if (u + len > tile) u = 0; c.drawImage(P, r[0] + u, r[1], len, r[3], -0.3, -r[3] * sc / 2, l + 0.6, r[3] * sc); u += len; } else { c.fillStyle = '#8d959f'; c.fillRect(0, -w / 2, l + 0.5, w); } c.fillStyle = `rgba(3,5,9,${(0.08 + 0.42 * t1).toFixed(2)})`; c.fillRect(-0.3, -w / 2, l + 0.6, w); c.restore(); p = q; }
      c.restore();
    },
    /** The others haul with what they are: the Slow with three strands that wind around each other, the Falling with one line that thins as it falls. */
    thread(c, x0, y0, x1, y1, o) {
      const slow = F === 'slow', n = Math.hypot(x1 - x0, y1 - y0), sag = (o.slack || 0) * Math.min(90, n * 0.22), ux = -(y1 - y0) / n, uy = (x1 - x0) / n, N = 26, cut = o.cut || 0; c.save(); c.lineCap = 'round'; if (cut) c.globalAlpha *= 1 - cut;
      for (let j = 0; j < (slow ? 3 : 1); j++) { let p = null; for (let i = 0; i <= N; i++) { const t = i / N, w = slow ? Math.sin(t * n / 24 + j * 2.1) * 3.2 * L.k * (1 - 0.6 * t) : Math.sin(t * Math.PI) * n * 0.07, q = { x: x0 + (x1 - x0) * t + ux * w, y: y0 + (y1 - y0) * t + uy * w + sag * 4 * t * (1 - t) }; if (p && !(cut && Math.abs(t - 0.5) < cut * 0.4)) { c.lineWidth = slow ? (2 - 1.2 * t) * L.k : (4.6 - 3.6 * t) * L.k; c.strokeStyle = slow ? ['#0f5a41', '#2fb888', '#7df0d0'][j] : `rgba(${Math.round(52 + 90 * t)},${Math.round(44 + 80 * t)},${Math.round(96 + 150 * t)},${(0.95 - 0.35 * t).toFixed(2)})`; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); } p = q; } }
      c.restore();
    },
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
