// Renderer of ALL NOMINAL. Reads view() (docs/CONTRACT.md), never writes it. What it draws and what the UI may ask for: docs/RENDER.md.
import * as T from '../../vendor/three.module.js';
import { Stage, BK, SK } from './stage.js';
import { FACTIONS, lin } from './palette.js';
import { Badges } from './badges.js';
import { Battle, LOOK, H1 } from './battle.js';
import { Films, LENGTH, wide } from './films.js';

const C = 256, PITCH = 55 * Math.PI / 180, SP = Math.sin(PITCH), FOV = 26, TAN = Math.tan(FOV * Math.PI / 360), ROWS = 22, TIERS = { low: 0, med: 1, mid: 1, medium: 1, high: 2, auto: 2 }, MAXR = [1.25, 1.75, 2.25], clamp = (x, a, b) => x < a ? a : x > b ? b : x;

export function createRenderer(canvas, { quality = 'auto' } = {}) {
  let tier = TIERS[quality] ?? 1, share = 1, auto = quality === 'auto', ratio = 9, W = 1, H = 1, lost = false, disposed = false, frames = 0, ix = 0, iy = 0, sk = 1, ema = 16, slow = 0, fast = 0, args = null, films = null, limit = 48, titleT = 0;
  const gl = new T.WebGLRenderer({ canvas, antialias: tier === 0, alpha: false, powerPreference: 'high-performance', stencil: false }), portraits = new Map(); gl.setClearColor(0x000000, 1); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.info.autoReset = false;

  // ---------------------------------------------------------------- camera
  const camera = { x: 0, y: 0, zoom: 1, minZoom: .27, maxZoom: 3, panBy(dx, dy) { const k = ppc(); camera.x -= dx / k * C; camera.y -= dy / (k * SP) * C; keep(); }, jumpTo(x, y) { camera.x = x; camera.y = y; keep(); }, update() { keep(); } };
  const ppc = () => H / ROWS * camera.zoom, dist = () => H / ppc() / 2 / TAN;
  function keep() { camera.zoom = clamp(camera.zoom || 1, camera.minZoom, camera.maxZoom); const d = Math.hypot(camera.x, camera.y), m = limit * C; if (d > m) { camera.x *= m / d; camera.y *= m / d; } }
  function place() { keep(); const d = dist(), c = st.cam; c.fov = FOV; c.aspect = W / H; c.near = Math.max(1, d * .35); c.far = d * 2.2 + 170; c.up.set(0, 1, 0); c.position.set(camera.x / C, SP * d, camera.y / C + Math.cos(PITCH) * d); c.rotation.set(-PITCH, 0, 0); st.shift(ix, iy, W, H); sk = 1; st.camDone(); }
  /** What the interface covers, CSS px: camera.x, camera.y then lies in the middle of what is left. The angle and the zoom stay. Title and films do not move. */
  function setInset({ left = 0, top = 0, right = 0, bottom = 0 } = {}) { ix = (left - right) / 2; iy = (top - bottom) / 2; }
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; const _r = new T.Vector3();
  function screenToWorld(sx, sy) { place(); const o = st.cam.position; _r.set(sx / W * 2 - 1, 1 - sy / H * 2, .5).unproject(st.cam).sub(o); const t = o.y / Math.max(1e-4, -_r.y); return { x: Math.round((o.x + _r.x * t) * C), y: Math.round((o.z + _r.z * t) * C) }; }
  /** Points far off or behind the camera come out on the correct side of the picture, never mirrored. */
  function toScreen(X, Y, Z) { _r.set(X, Y, Z).applyMatrix4(st.cam.matrixWorldInverse); const dep = -_r.z, near = dist() * .3, k = H / 2 / TAN / Math.max(dep, near), x = W / 2 + ix * sk + _r.x * k, y = dep < near ? H * 1.5 : H / 2 + iy * sk - _r.y * k; return { x, y, on: dep > 0, inside: dep > near && x >= 0 && y >= 0 && x <= W && y <= H }; }
  const worldToScreen = (x, y, up = 0) => { place(); return toScreen(x / C, up, y / C); }, sees = (x, z, m = 2) => battle.far || Math.abs(x - camera.x / C) < (W * .56 + Math.abs(ix)) / ppc() + m && Math.abs(z - camera.y / C) < (H * .58 + Math.abs(iy)) / ppc() / SP + m;
  const _l = { x: 0, y: 0, k: 0 };
  /** Where the lamp stands in the picture last drawn (CSS px, also outside it) and how much of its light arrives in the middle, 0..1. The same object every time. */
  function lampDir() { const c = st.cam, L = st.sh.uLamp.value, f = H / 2 / Math.tan(c.fov * Math.PI / 360), v = c.view; _r.set(L.x, 0, L.z).applyMatrix4(c.matrixWorldInverse); const d = Math.max(.5, -_r.z); _l.x = W / 2 + _r.x * f / d - (v ? v.offsetX : 0); _l.y = H / 2 - _r.y * f / d - (v ? v.offsetY : 0); const m = Math.hypot(L.x - camera.x / C, L.z - camera.y / C) / st.sh.uLampR.value; _l.k = clamp(L.w / 8 / (1 + (films ? 0 : m * m)), 0, 1); return _l; }

  let st, badges, battle; function build() { st = new Stage(gl, tier); badges = new Badges(st.sh); battle = new Battle(st, badges, { camera, sees, toScreen }); } build();
  function tear() { if (films) films.dispose(); films = null; battle.dispose(); st.dispose(); badges.dispose(); }

  // ---------------------------------------------------------------- size and pace
  /** Pixels per CSS pixel at most: by tier; at the best tier on a computer up to the real ones, as long as the picture stays under nine million. */
  const most = () => tier === 2 && typeof matchMedia === 'function' && matchMedia('(pointer:fine)').matches ? Math.max(MAXR[2], Math.sqrt(9e6 / (W * H))) : MAXR[tier];
  function resize(w, h) { W = Math.max(1, w || canvas.clientWidth || canvas.width); H = Math.max(1, h || canvas.clientHeight || canvas.height); ratio = Math.min(auto ? ratio : 9, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1, most()) * (auto ? 1 : share); size(); }
  function size() { gl.setPixelRatio(ratio); gl.setSize(W, H, false); st.resize(canvas.width, canvas.height, ratio); }
  function setTier(t) { if (t === tier) return; tier = t; tear(); build(); ratio = 9; frames = 0; resize(W, H); }
  function pace(dt) { const ms = Math.min(dt * 1000, 60); if (ms <= 0 || dt > .25) return; if (frames < 90) return; ema += (ms - ema) * .04; /* hitches while things load prove nothing */ const dev = Math.min(devicePixelRatio || 1, MAXR[tier]); if (ema > 21) { slow++; fast = 0; } else if (ema < 17.4) { fast++; slow = 0; } else slow = fast = 0; if (slow > 110) { slow = 0; if (ratio > .85) { ratio = Math.max(.8, ratio * .86); size(); } else if (tier > 0) setTier(tier - 1); } else if (fast > 600 && ratio < dev - .02) { ratio = Math.min(dev, ratio * 1.08); fast = 0; size(); } }

  // ---------------------------------------------------------------- the field
  function setGame() { battle.reset(); args = null; }
  function frame(a = {}) {
    if (disposed || lost || !a.view) return; args = a; const dt = clamp(a.dt ?? 1 / 60, 0, .25); if (films) { films.dispose(); films = null; battle.reset(); } frames++; if (auto) pace(a.real ?? dt); if (a.camera && a.camera !== camera) { camera.x = a.camera.x; camera.y = a.camera.y; camera.zoom = a.camera.zoom ?? camera.zoom; }
    limit = Math.max(12, a.view.field ? a.view.field.r / C + 2 : 48); const now = battle.clock(a, dt); st.begin(now); place(); const w = battle.wide(a.view); if (w > 0) { const c = st.cam, d = dist(); wide(st, w, { p: c.position.toArray(), l: [camera.x / C, 0, camera.y / C], f: FOV }); sk = 1 - w; st.shift(ix * sk, iy * sk, W, H); st.camDone(); battle.far = true; } else battle.far = false; battle.draw({ ...a, now, calm: a.calm ?? still }, dt); const k = battle.kick; if (k[0] || k[1]) { const c = st.cam, q = dist() / 26 * .32; c.position.x += k[0] * q; c.position.z += k[1] * q; st.camDone(); } st.end({ vig: .55 }); badges.draw(gl, ratio, dt);
  }

  // ---------------------------------------------------------------- portraits: the same models in the same light
  function portrait(unit, faction, px = 256) {
    const key = unit + px + tier; if (portraits.has(key)) return portraits.get(key); const out = document.createElement('canvas'); out.width = out.height = px; if (lost || disposed || !LOOK[unit]) return out; const f = LOOK[unit].f, col = lin(FACTIONS[f].team), old = st.parts, amb = st.sh.uAmb.value.clone(); st.parts = []; gl.setPixelRatio(1); gl.setSize(px, px, false); st.resize(px, px); st.begin(3); if (battle.rim) battle.rim.set(0, 0); st.sh.uBlue.value = 0; st.lamp(-5, 4, -1, 5, { R: 9 }); st.field.set({ fill: 0, dust: 0, snow: 0 }); st.view([1.4, 2.0, 4.6], [0, .02, 0], unit === 'flagship' ? 36 : 28);
    if (f === 'man') { st.sh.uAmb.value.multiplyScalar(4); st.ship('man_' + unit, 0, 0, 0, 1.08, .5, { team: col, vis: 1, glow: 1.2, thrust: .7 }); } else if (f === 'fall') { st.sh.uStar.value.set(4, 2, 2, 5); st.ship('fall_' + unit, .1, 0, 0, unit === 'needle' ? .95 : 1.35, .5, { team: col, vis: 1, glow: 1.6 }); st.curve(BK.trail, [[-3, 0, -1.7], [-.9, 0, -.5]], .1, col, 1.2, { min: 1.5 }); st.marks.g(SK.glow, -.4, 0, -.3, 2, col, .25, { near: -1 }); }
    else { const N = { mote: 7, bulk: 2, spine: 3, root: 1 }[unit], R = { mote: .26, bulk: .72, spine: .42, root: .85 }[unit], P = Array.from({ length: N }, (_, i) => { const a = i * 2.4 + .6, r = N === 1 ? 0 : (unit === 'bulk' ? .85 : 1.25) * Math.sqrt((i + .4) / N); return [Math.cos(a) * r, (H1(i) - .5) * .5, Math.sin(a) * r]; }); P.forEach((p, i) => { st.mote(...p, R * (.8 + .4 * H1(i, 3)), col, (N < 3 ? -.12 : .18) + (i === 1 && N > 2 ? .5 : 0), i, H1(i, 5)); if (i) st.thread(P[i - 1], p, col, .9, i === 1 ? .5 : -1, .05); if (unit === 'spine') st.marks.b(BK.line, [p[0] - .7, p[1], p[2] - .35], [p[0] + 1.1, p[1], p[2] + .55], .05, col, 1); }); if (unit === 'root') for (let j = 0; j < 9; j++) { const a = j * .7; st.thread([0, 0, 0], [Math.cos(a) * 1.8, (H1(j) - .5) * 1.4, Math.sin(a) * 1.8], col, .9, j % 3 ? -1 : .6, .05); } }
    st.end({ vig: .2 }); out.getContext('2d').drawImage(canvas, 0, 0, px, px); st.sh.uAmb.value.copy(amb); st.parts = old; battle.key = ''; size(); portraits.set(key, out); if (args && !films) frame({ ...args, dt: 0 }); return out;
  }

  // ---------------------------------------------------------------- films
  function film() { if (!films) { films = new Films(st); st.parts.length = 0; } if (canvas.clientWidth && (canvas.clientWidth !== W || canvas.clientHeight !== H)) resize(); frames++; return films; }
  function title(dt = 1 / 60, { skip = false, lamp = true } = {}) { if (disposed || lost) return; if (auto) pace(dt); titleT += Math.min(dt, .1); if (skip) titleT = Math.max(titleT, 6); film().draw('title', titleT, { lamp }); }
  function cinema(name, t = 0, o = {}) { if (disposed || !LENGTH[name]) return false; if (!lost) film().draw(name, Math.max(0, t), o); return t < LENGTH[name]; }

  const onLost = e => { e.preventDefault(); lost = true; }, onBack = () => { lost = false; frames = 0; st.pipe.baked = null; st.pipe.t2 = null; st.pipe.bake(); size(); if (args && !films) frame({ ...args, dt: 0 }); };
  canvas.addEventListener('webglcontextlost', onLost, false); canvas.addEventListener('webglcontextrestored', onBack, false); resize();
  return { setGame, setTerrain() {}, frame, title, titleReset() { titleT = 0; }, cinema, cinemaPrepare: n => !!LENGTH[n], cinemaLength: LENGTH, screenToWorld, worldToScreen, setInset, lampDir, camera, resize, portrait, setQuality(q, k = 1) { auto = q === 'auto'; const n = TIERS[q] ?? 1, was = share; share = k; if (n !== tier) setTier(n); else if (k !== was) resize(W, H); } /* k: the share of that tier's pixels */, labels: () => battle.labels, badgeAt: id => battle.badgePos.get(id), beat: owner => { const h = battle.tide.home(owner); return h && !h.off ? h.beat : undefined; }, starAt: id => { const g = battle.tide.stars.get(id); return g && g.at === battle.time ? { x: g.x * C, y: g.z * C } : null; }, squadAt: id => { const g = battle.recs.get(id); return g ? { x: g.x * C, y: g.z * C } : null; }, squadBox: id => battle.box(id), stats: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles, ratio, ms: ema, tier }), get lost() { return lost; }, native: { badges: true, lines: true, circles: true, strikes: true, field: true }, debug: { gl, get st() { return st; }, get battle() { return battle; } },
    dispose() { disposed = true; canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); tear(); gl.dispose(); } };
}
