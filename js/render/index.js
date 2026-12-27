// Renderer for Standing Orders. See docs/INTERFACES.md. Reads views, never writes them. Input coordinates are sim units (256 = 1 cell).
//
// frame({view, prevView, alpha, dt, preview, camera, me, badges=true, colors})
// preview (all optional):
//   lines:  [{pts:[{x,y}...], mode:'attack'|'move'|'burn', matchup:-1|0|1|null, lostAt:{x,y,seg}|null|undefined(auto), dim:bool}]
//   links:  true | [{x,y,r}]            shows where orders reach
//   aim:    {x, y, r, from:{x,y}, range, ok:bool, kind:'vortex'|'strike'|...}
//   select: squadId | [ids]     ping: {x, y, t0(tick)}      target: {x, y, r}
// Extras: labels() -> [{key, x, y, value}] screen anchors for texts the HUD may print; stats() -> {calls, tris, ratio, fps}.
import * as T from '../../vendor/three.module.js';
import { MODEL_VERT, MODEL_FRAG } from './glsl.js';
import { FACTIONS, NEUTRAL, UI, lin, factionLook } from './palette.js';
import { MODELS, LOOK, buildModel, modelOf, modelHeight, registerUnits, ROLES } from './units.js';
import { buildStruct, structModel, STRUCT_LOOK } from './structs.js';
import { createWorld, detailTexture } from './world.js';
import { Fx, DK } from './fx.js';
import { Cast, abilityFlavour } from './cast.js';
import { Overlay, F, GLYPHS } from './overlay.js';
import { gasTexture } from './sky.js';
import { Title } from './title.js';
import { Cinema, LENGTH } from './cinema.js';
import { Swell } from './swell.js';
import { UNITS, ABILITIES } from '../sim/data.js';

registerUnits(UNITS);
const C = 256, PITCH = 52 * Math.PI / 180, FOV = 26, BASE_CELLS = 16.5, TAU = Math.PI * 2;
const TIERS = { low: 0, med: 1, mid: 1, medium: 1, high: 2, auto: 1 };
const MAXR = [1.15, 1.75, 2.25];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const angTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** One instanced model: units, buildings, scenery. */
class Batch {
  constructor(geo, mat, cap) { this.cap = cap; this.a = new Float32Array(cap * 16); this.n = 0; this.buf = new T.InstancedInterleavedBuffer(this.a, 16, 1); this.buf.setUsage(T.DynamicDrawUsage); ['iPos', 'iState', 'iMisc', 'iMore'].forEach((k, i) => geo.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4))); this.mesh = new T.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.g = geo; }
  put(...v) { if (this.n < this.cap) this.a.set(v, this.n++ * 16); }
  flush() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * 16); this.buf.needsUpdate = true; } }
}

export function createRenderer(canvas, { quality = 'auto', world: worldId = 'river' } = {}) {
  let tier = TIERS[quality] ?? 1; const auto = quality === 'auto';
  const gl = new T.WebGLRenderer({ canvas, antialias: tier > 0, alpha: false, powerPreference: 'high-performance', stencil: true });
  gl.autoClear = true; gl.setClearColor(0x03060c, 1); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.info.autoReset = false;
  const scene = new T.Scene(), cam3 = new T.PerspectiveCamera(FOV, 2, 4, 140); scene.matrixWorldAutoUpdate = false;
  const V4 = () => [0, 1, 2, 3].map(() => new T.Vector4());
  const shared = { uTime: { value: 0 }, uSun: { value: new T.Vector3(.66, .52, -.54).normalize() }, uKeyC: { value: new T.Vector3(1.35, 1.65, 2.1) }, uGi: { value: new T.Vector3(-.72, .38, -.58).normalize() }, uGiC: { value: new T.Vector3(2.0, .46, .19) }, uUnder: { value: new T.Vector3(.4, .11, .03) }, uAmb: { value: new T.Vector3(.06, .072, .105) }, uFall: { value: new T.Vector3(-13, 3.2, 1) }, uDawn: { value: new T.Vector4(0, 0, 0, -1e4) }, uWin: { value: 13 }, uGas: { value: gasTexture() }, uL: { value: V4() }, uLC: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, uMap: { value: new T.Vector4(96, 54, 18, 4) }, uRes: { value: new T.Vector2(1, 1) }, uExpo: { value: 1 }, uHeight: { value: null }, uFog: { value: null }, uWaterY: { value: -.5 }, uTide: { value: 0 }, uCam: { value: new T.Vector3() } };
  const teamU = { value: Array.from({ length: 8 }, () => new T.Vector3(.5, .55, .62)) };
  const detail = detailTexture(); const fx = new Fx(shared, detail, teamU, tier, worldId !== 'ice'), ov = new Overlay(shared), swell = new Swell(shared); let flags0 = null; scene.add(fx.group, ov.group);
  let map = null, world = null, ratio = 1, W = 1, H = 1, lost = false, disposed = false, lastArgs = null;
  let fogTex = null, fogA = null, fogCur = null, fogTarget = null, linkSig = '';
  const batches = new Map(), recs = new Map(), corpses = [], squadRec = new Map(), portraits = new Map(); let labels = [];
  let lastTick = -1, lastTime = 0, frames = 0, ema = 16, slow = 0, fast = 0, ownerF = {}, prevMap = null, prevRef = null, me = 0, linkOn = 0, structPrev = new Map(), strikeSeen = new Set(), vortexSeen = new Map();
  const cast = new Cast(fx, { h: (x, z) => surface(x, z), water: () => shared.uTide.value > .25 ? shared.uWaterY.value : -9 });

  const modelMat = (motion, struct, pulse = 0) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: MODEL_VERT, fragmentShader: MODEL_FRAG, side: T.FrontSide, uniforms: { ...shared, uMotion: { value: new T.Vector4(...motion) }, uTeam: teamU, uStruct: { value: struct }, uStruct01: { value: struct ? 1 : 0 }, uPulse: { value: pulse } } });
  function batch(id, struct) { let b = batches.get(id); if (!b) { const low = id.endsWith('~'), key = id; if (low) id = id.slice(0, -1); const L = LOOK[id]; b = new Batch(struct ? buildStruct(id, low ? .30 : 0) : buildModel(id, low ? .22 : 0), modelMat(L ? L.m : [0, 0, 0, 0], struct, (!struct && L && L.pulse) || 0), struct ? 24 : id === 'miner' ? 48 : 90); b.mesh.renderOrder = struct ? 2 : 0; batches.set(key, b); scene.add(b.mesh); } return b; }

  // ---------------------------------------------------------------- map
  function makeWorld(F = 0) {
    let m = map; if (F > 0) { const t = map.terrain.slice(); for (let y = 1; y < map.h - 1; y++) for (let x = 1; x <= F; x++) t[y * map.w + x] = 0; m = { ...map, terrain: t }; }   // what lies under the flood need not be modelled
    world = createWorld(worldId, m, { shared, detail, place, tier }); scene.add(...world.objects); cullKey = '';
    if (!fogA || fogA.length !== map.w * map.h * 4) { fogA = new Uint8Array(map.w * map.h * 4).fill(255); fogCur = new Float32Array(map.w * map.h).fill(1); fogTarget = new Float32Array(map.w * map.h).fill(1); } if (fogTex) fogTex.dispose(); fogTex = new T.DataTexture(fogA, map.w, map.h); fogTex.magFilter = fogTex.minFilter = T.LinearFilter; fogTex.needsUpdate = true; shared.uFog.value = fogTex; linkSig = '';
  }
  function setGame(mapInfo) {
    if (light0) endTitle(); const same = map === mapInfo; map = mapInfo; reset(); if (same && world) return; dropWorld();
    makeWorld(); fogTarget.fill(1);
    camKey = ''; clampCam();
  }
  /** Static scenery: one batch per model, filled once by the world. */
  const scenery = new Set(); let cullKey = ''; function place(id, cap = 420) { const b = new Batch(buildStruct(id), modelMat([0, 0, 0, 0], 1), cap); b.mesh.renderOrder = 3; b.all = []; b.thin = id === 'rubble' || id === 'wreck'; scenery.add(b); scene.add(b.mesh); return (x, y, z, yaw, scale, seed) => { b.all.push([x, y, z, yaw, 0, 0, 0, 0, 7, 0, scale, 1, 0, seed, 0, 1]); }; }
  /** Only what the camera can see goes to the GPU; refilled when the view has moved by a cell. Zoomed far out every second splinter is left out. */
  function cullScenery() { const fx0 = world.front ? Math.floor(world.front()) : -99, key = Math.round(cs.x) + ',' + Math.round(cs.z) + ',' + Math.round(camera.zoom * 8) + ',' + W + ',' + fx0; if (key === cullKey) return; cullKey = key; const thin = camera.zoom < .75; for (const b of scenery) { b.n = 0; b.all.forEach((v, i) => { if ((!thin || !b.thin || i & 1) && v[0] > fx0 && inSight(v[0], v[2], 4 + v[10])) b.put(...v); }); b.flush(); } }
  /** The ground changed under a running game (view.mission.rev): new map object, same troops, same camera, same tide. */
  function setTerrain(mapInfo) { if (!mapInfo || (mapInfo === map && world)) return; const lv = world && world.level ? world.level() : null, F = floodFlag(), old = map, a = old && old.terrain, b = mapInfo.terrain, fr = world && world.front ? world.front() : -99;
    // the flood of m9 redraws the ground every few seconds: that part is painted by its own uniform, so nothing is baked again
    if (world && world.flooding && a && a.length === b.length && mapInfo.w === old.w) { let only = true; for (let i = 0; i < b.length && only; i++) if (a[i] !== b[i] && !(b[i] === 3 && i % mapInfo.w <= F + 9)) only = false; if (only) { map = mapInfo; return; } }
    map = mapInfo; const was = world, props = [...scenery]; scenery.clear(); makeWorld(F); scene.remove(...was.objects); was.dispose(); for (const b of props) { scene.remove(b.mesh); b.g.dispose(); b.mesh.material.dispose(); }   // new first, old after: the shaders stay compiled
     if (lv !== null && world.setLevel) world.setLevel(lv); if (fr > -50 && world.setFront) world.setFront(fr); }
  const floodFlag = () => { const v = lastArgs && lastArgs.view, f = v && v.mission && v.mission.flags && v.mission.flags.front; return typeof f === 'number' ? f : 0; };
  function dropWorld() { if (!world) return; scene.remove(...world.objects); world.dispose(); world = null; for (const b of scenery) { scene.remove(b.mesh); b.g.dispose(); b.mesh.material.dispose(); } scenery.clear(); }
  function reset() { recs.clear(); corpses.length = 0; squadRec.clear(); fx.clear(); cast.reset(); structPrev.clear(); strikeSeen.clear(); vortexSeen.clear(); swell.clear(); flags0 = null; lastTick = -1; prevRef = null; if (world) world.reset(); ownerF = {}; }

  const surface = (x, z) => (world ? world.surface(x, z) : 0), lineH = (x, z) => world.lineH(x, z); lineH.over = (x, z) => !!(world.lineH.over && world.lineH.over(x, z));

  // ---------------------------------------------------------------- camera
  const camera = { x: 48 * C, y: 27 * C, zoom: 1, panBy(dx, dy) { const k = pxPerCell(); camera.x -= dx / k * C; camera.y -= dy / (k * Math.sin(PITCH)) * C; clampCam(); }, jumpTo(x, y) { camera.x = x; camera.y = y; clampCam(); } };
  const pxPerCell = () => H / BASE_CELLS * camera.zoom;
  function clampCam() { camera.zoom = clamp(camera.zoom || 1, .5, 4); if (!map) return; const vx = W / pxPerCell() / 2, vy = H / pxPerCell() / Math.sin(PITCH) / 2; const mx = Math.min(map.w / 2, Math.max(3, vx - 4)), my = Math.min(map.h / 2, Math.max(3, vy - 3)); camera.x = clamp(camera.x, mx * C, (map.w - mx) * C); camera.y = clamp(camera.y, my * C, (map.h - my) * C); }
  const cs = { x: 0, z: 0, d: 30 }, _v = new T.Vector3(), _r = new T.Vector3();
  function placeCam(shx = 0, shy = 0) { const d = (H / pxPerCell()) / 2 / Math.tan(FOV * Math.PI / 360); cs.x = camera.x / C; cs.z = camera.y / C; cs.d = d; cam3.position.set(cs.x + shx, Math.sin(PITCH) * d + shy, cs.z + Math.cos(PITCH) * d); cam3.rotation.set(-PITCH, 0, 0); cam3.near = Math.max(1, d - 26); cam3.far = d + 46; cam3.aspect = W / H; cam3.updateProjectionMatrix(); cam3.updateMatrixWorld(true); cam3.matrixWorldInverse.copy(cam3.matrixWorld).invert(); shared.uCam.value.copy(cam3.position); }
  /** Screen place of a sim point. Points far off or behind the camera come out on the correct side of the picture, never mirrored. */
  function worldToScreen(x, y, up = 0) {
    placeCamIfNeeded(); const X = x / C, Z = y / C; _v.set(X, surface(X, Z) + up, Z).applyMatrix4(cam3.matrixWorldInverse); const depth = -_v.z, near = cs.d * .30, f = 1 / Math.tan(FOV * Math.PI / 360), k = H / 2 * f / Math.max(depth, near); let sx = W / 2 + _v.x * k, sy = H / 2 - _v.y * k;
    if (depth < near) sy = Math.max(sy, H / 2 + (Z - cs.z) * pxPerCell() * Math.sin(PITCH), H * 1.5); return { x: sx, y: sy, on: depth > 0, inside: depth > near && sx >= 0 && sy >= 0 && sx <= W && sy <= H }; }
  let camKey = ''; const placeCamIfNeeded = () => { const k = camera.x + ',' + camera.y + ',' + camera.zoom + ',' + W + ',' + H; if (k !== camKey) { camKey = k; clampCam(); placeCam(); } };
  function screenToWorld(sx, sy) { placeCamIfNeeded(); _r.set(sx / W * 2 - 1, -(sy / H * 2 - 1), .5).unproject(cam3).sub(cam3.position).normalize(); const o = cam3.position; let t = (o.y - 4.5) / -_r.y, y = 0; for (let i = 0; i < 60; i++) { const x = o.x + _r.x * t, z = o.z + _r.z * t; y = surface(x, z); const gap = o.y + _r.y * t - y; if (gap < .02) break; t += Math.max(.02, gap * .7); } return { x: Math.round((o.x + _r.x * t) * C), y: Math.round((o.z + _r.z * t) * C) }; }

  function resize() { W = Math.max(1, canvas.clientWidth || canvas.width); H = Math.max(1, canvas.clientHeight || canvas.height); const dev = (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1; ratio = Math.min(ratio || 9, dev, MAXR[tier]); if (!frames) ratio = Math.min(dev, MAXR[tier]); gl.setPixelRatio(ratio); gl.setSize(W, H, false); shared.uRes.value.set(canvas.width, canvas.height); camKey = ''; clampCam(); }
  function autoQuality(dt) { // follow the frame time; small steps, slow to go back up
    const ms = dt * 1000; if (ms <= 0 || ms > 250) return; ema += (ms - ema) * .06; if (frames < 40) return; const dev = Math.min(devicePixelRatio || 1, MAXR[tier]);
    if (ema > 21) { slow++; fast = 0; } else if (ema < 17.4) { fast++; slow = 0; } else slow = fast = 0;
    if (slow > 45 && ratio > .8) { ratio = Math.max(.8, ratio * .86); slow = 0; resizeKeep(); } else if (fast > 600 && ratio < dev - .02) { ratio = Math.min(dev, ratio * 1.08); fast = 0; resizeKeep(); } }
  function resizeKeep() { gl.setPixelRatio(ratio); gl.setSize(W, H, false); shared.uRes.value.set(canvas.width, canvas.height); }

  // ---------------------------------------------------------------- view helpers
  function owners(view) { const p = view.players; if (Array.isArray(p)) p.forEach((q, i) => { if (q && q.faction) ownerF[q.id ?? i] = q.faction; }); me = view.me && (view.me.id ?? view.me.p ?? view.me.player); if (me === undefined || me === null) me = view.p ?? 0; if (view.me && view.me.faction) ownerF[me] = view.me.faction; if (view.foe && view.foe.faction) ownerF[view.foe.id ?? 1 - me] = view.foe.faction; for (const s of view.squads || []) if (ownerF[s.owner] === undefined && UNITS[s.unit]) ownerF[s.owner] = UNITS[s.unit].faction; for (const u of view.units || []) if (ownerF[u.owner] === undefined && UNITS[u.type]) ownerF[u.owner] = UNITS[u.type].faction;
    for (let i = 0; i < 7; i++) { const c = lin(teamHex(i)); teamU.value[i].set(...c); } teamU.value[7].set(...lin(NEUTRAL.team)); }
  const teamHex = o => { const f = ownerF[o]; if (!f) return NEUTRAL.team; const L = factionLook(f); return o !== me && ownerF[me] === f ? L.alt : L.team; };
  const teamIdx = o => (o >= 0 && o < 7 && ownerF[o] ? o : 7);

  // ---------------------------------------------------------------- frame
  function frame(args = {}) {
    if (disposed || lost || !world) return; const { view, prevView, alpha = 1, dt = 1 / 60, preview = null, badges = true } = args; lastArgs = args; if (args.camera && args.camera !== camera) { camera.x = args.camera.x; camera.y = args.camera.y; camera.zoom = args.camera.zoom ?? camera.zoom; }
    if (!view) return; if (light0) endTitle(); frames++; if (auto) autoQuality(dt); owners(view); labels = [];
    const time = Math.max(0, (view.tick - 1 + alpha) / 20), sdt = clamp(time - lastTime, 0, .25); if (time < lastTime - 1) reset(); lastTime = time; shared.uTime.value = time % 3600;
    fx.begin(time); ov.begin(); world.update({ view, dt: sdt, time, cam: { x: camera.x / C, z: camera.y / C }, cast, linkOn }); fog(view, sdt || dt); clampCam(); placeCam(); placedShake(dt); cullScenery();
    if (view.tick !== lastTick) { const isNew = lastTick >= 0; lastTick = view.tick; for (const e of view.events || []) event(e, view, isNew); }
    storyBeats(view, time); const sw = swell.update(time, fx.tier, scene); if (sw && sw.h > .4 && swell.on.k !== 'flare') fx.shake = Math.max(fx.shake, .05 * sw.h);
    if (prevView !== prevRef) { prevRef = prevView; prevMap = new Map(); for (const u of (prevView && prevView.units) || []) prevMap.set(u.id, u); prevMap.sq = new Map(((prevView && prevView.squads) || []).map(s => [s.id, s])); }
    for (const b of batches.values()) b.n = 0;
    zones(view, time); structures(view, sdt, time); units(view, alpha, sdt, time); linesOf(view); previews(view, preview, time); lightRings(view, preview, time); if (badges) emblems(view, alpha, preview, time);
    for (const b of batches.values()) b.flush();
    fx.end(dt); ov.end(ratio, dt); shared.uExpo.value = (1 - fx.dim) * (1 + fx.flash * 2.2) * 1.12;
    if (world.prepass) { world.prepass(gl, cam3, frames < 4); gl.info.reset(); } gl.render(scene, cam3);
  }
  function placedShake(dt) { if (fx.shake < .004) return; const s = fx.shake, t = performanceNow(); placeCam(Math.sin(t * .071) * s * .42, Math.cos(t * .093) * s * .34); camKey = ''; }
  let pn = 0; const performanceNow = () => (pn += 16.7);

  function fog(view, dt) {
    const f = view.fog, n = map.w * map.h; if (f && f.length === n && frames) { for (let i = 0; i < n; i++) fogTarget[i] = f[i] >= 2 ? 1 : f[i] === 1 ? .34 : .06; } else fogTarget.fill(1);
    const k = lastTick < 0 ? 1 : 1 - Math.exp(-dt * 6); let ch = false; for (let i = 0; i < n; i++) { const d = fogTarget[i] - fogCur[i]; if (d > .004 || d < -.004) { fogCur[i] += d * k; fogA[i * 4] = fogCur[i] * 255; ch = true; } }
    const p = lastArgs.preview, want = p && p.links ? (Array.isArray(p.links) ? p.links : (view.links || []).filter(l => l.owner === me)) : null; linkOn += ((want ? 1 : 0) - linkOn) * Math.min(1, dt * 12 + (frames < 3 ? 1 : 0)); if (linkOn < .01) linkOn = 0;
    if (want) { const sig = want.map(l => (l.x >> 5) + ':' + (l.y >> 5) + ':' + (l.r >> 4)).join(); if (sig !== linkSig) { linkSig = sig; ch = true; for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) { let d = -99; for (const l of want) d = Math.max(d, l.r / C - Math.hypot(x + .5 - l.x / C, y + .5 - l.y / C)); fogA[(y * map.w + x) * 4 + 1] = clamp((d / 32 + .5) * 255, 0, 255); } } }
    if (ch) fogTex.needsUpdate = true;
  }

  /** Moments the story marks with a flag and nothing else. Only the change counts, so a mission resumed later does not replay them. */
  function storyBeats(view, time) {
    const M = view.mission, F = M && M.flags; if (!F) return; const f0 = flags0; flags0 = { _over: F._over, fired: F.fired }; if (!f0) return;
    if (M.id === 'm2' && F._over && !f0._over) { swell.rise(time, 36, 22, [20, 1, 50, 42, -20, 2.6]); cast.uprise(36, 22, 7); }
    if (M.id === 'm9' && F.fired && !f0.fired) { swell.flare(time, 48.5, 34, 3.2, 10.5); cast.closeGap(48.5, 25.5, 42.5); }
  }

  // ---------------------------------------------------------------- troops
  const inSight = (x, z, m = 3) => Math.abs(x - cs.x) < W / pxPerCell() / 2 + m + 2 && Math.abs(z - cs.z) < H / pxPerCell() / Math.sin(PITCH) / 2 + m + 2;
  function units(view, alpha, sdt, time) {
    const seen = new Set(), vort = [...vortexSeen.values()].filter(v => v.on); const sqs = new Map((view.squads || []).map(s => [s.id, s])), strung = new Map(), cents = new Map(); for (const u of view.units || []) { const p = (prevMap && prevMap.get(u.id)) || u, c = cents.get(u.squad) || [0, 0, 0]; c[0] += lerp(p.x, u.x, alpha) / C; c[1] += lerp(p.y, u.y, alpha) / C; c[2]++; cents.set(u.squad, c); } for (const c of cents.values()) { c[0] /= c[2]; c[1] /= c[2]; c[3] = c[4] = 0; c[5] = 1e9; } for (const u of view.units || []) { const c = cents.get(u.squad); if (c && u.id < c[5]) c[5] = u.id; }
    { const L = [...cents].map(([id, c]) => ({ c, o: (sqs.get(id) || {}).owner })); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i].c, b = L[j].c, dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz), want = L[i].o === L[j].o ? 2.2 : 3.2; if (d < want) { const k = (want - d) * .5 / Math.max(d, .2); const X = d < .2 ? 1 : dx, Z = d < .2 ? .3 : dz; a[3] -= X * k; a[4] -= Z * k; b[3] += X * k; b[4] += Z * k; } } for (const { c } of L) { const m = Math.hypot(c[3], c[4]); if (m > .95) { c[3] *= .95 / m; c[4] *= .95 / m; } } }   // two squads locked together are drawn a little apart, so both can be read
    for (const u of view.units || []) {
      const p = (prevMap && prevMap.get(u.id)) || u, jump = Math.abs(p.x - u.x) + Math.abs(p.y - u.y) > 4 * C; let x = (jump ? u.x : lerp(p.x, u.x, alpha)) / C, z = (jump ? u.y : lerp(p.y, u.y, alpha)) / C; seen.add(u.id);
      let r = recs.get(u.id); const model = modelOf(u.type || u.kind || (sqs.get(u.squad) || {}).unit, ownerF[u.owner]); if (!r) { r = { x, z, yaw: faceOf(u), gait: (u.id % 97) * .13, spd: 0, fire: -9, hit: -9, hp: u.hp, seed: ((u.id * 2654435761) >>> 0) % 997 / 997, open: 0, model, owner: u.owner, ex: 0, ez: 0 }; recs.set(u.id, r); }
      const dx = x + r.ex - r.x, dz = z + r.ez - r.z, d = Math.hypot(dx, dz); if (sdt > 0) { const v = Math.min(1, d / sdt / 2.4); r.spd += (v - r.spd) * Math.min(1, sdt * 10); r.gait += Math.min(d, .6); } r.x = x + r.ex; r.z = z + r.ez; r.model = model; r.owner = u.owner; if (u.hp < r.hp) r.hit = time; r.hp = u.hp;
      let want = faceOf(u); if (u.face === undefined && d > .004) want = Math.atan2(dz, dx); r.yaw += angTo(r.yaw, want) * (sdt > 0 ? Math.min(1, sdt * 11) : 0);
      if (!inSight(x, z)) continue; const L = LOOK[model]; const sq = sqs.get(u.squad), cen = sq && cents.get(u.squad); let ex = 0, ez = 0; if (cen && !sq.inTransport) { ex = clamp((x - cen[0]) * .46, -.95, .95) + cen[3]; ez = clamp((z - cen[1]) * .78, -1.15, 1.15) + cen[4]; if (world.blocked(x + ex, z + ez) || Math.abs(world.at(x + ex, z + ez) - world.at(x, z)) > .6) ex = ez = 0; for (const v of vort) if (Math.hypot(x - v.x, z - v.z) < v.r) ex = ez = 0; } const ek = sdt > 0 ? Math.min(1, sdt * 6) : 0; r.ex += (ex - r.ex) * ek; r.ez += (ez - r.ez) * ek; x += r.ex; z += r.ez; r.x = x; r.z = z; let y = surface(x, z), tilt = 0, yaw = r.yaw; const lead = cen && cen[5] === u.id && !model.endsWith('siege'), s = model.endsWith('siege') || u.type === 'scout' ? L.s : lead ? L.s * 1.34 : Math.min(.995, L.s * .80), far = camera.zoom < .8 && !lead;
      const nx = surface(x + Math.cos(yaw) * .4, z + Math.sin(yaw) * .4) - surface(x - Math.cos(yaw) * .4, z - Math.sin(yaw) * .4); tilt = Math.atan2(nx, .8) * .7;
      const flung = u.state === 'sling'; if (flung) { y += 2.2; cast.sling(u.id, [x, y + .4, z], r.fly); r.fly = [x, y + .4, z]; } else r.fly = null;
      for (const v of vort) { const q = Math.hypot(x - v.x, z - v.z); if (q < v.r) { const k = (1 - q / v.r); y -= k * .28; tilt -= .28 + .45 * k; yaw += time * 5 * k; } }
      const up = swell.lift(x, z); if (up > .02) { y += up; const k = Math.min(1, up / 2), w = swell.carrying() ? 1 : .35, p = r.seed * 6.28; tilt += k * w * .75 * Math.sin(time * 3.4 + p); yaw += k * w * .85 * Math.sin(time * 2.3 + p * 1.7); }
      const fire = clamp(1 - (time - r.fire) / .32, 0, 1), fl = clamp(1 - (time - r.hit) / .16, 0, 1); r.open += (((sq && (sq.landing || sq.state === 'load' || sq.state === 'land')) ? 1 : (u.cargo || (sq && sq.cargo)) ? .22 : .04) - r.open) * Math.min(1, sdt * 6);
      const hot = sq && (sq.rage || sq.frenzy || sq.mode === 'burn' || (sq.order && sq.order.mode === 'burn')) ? .5 : 0;
      batch(far && MODELS[model] ? model + '~' : model, 0).put(x, y, z, yaw, r.gait, r.spd, fire * fire, 0, teamIdx(u.owner), fl, s, r.open, 0, r.seed, tilt, 1); fx.blob(x, y, z, L.b, teamHex(u.owner), .9); lightsOf(L, x, y, z, yaw, s, r, teamHex(u.owner));
      if (hot && cast.often('hot' + u.id, .06)) { fx.part(0, x - Math.cos(yaw) * .5, y + .5, z - Math.sin(yaw) * .5, -Math.cos(yaw) * 2, .5, -Math.sin(yaw) * 2, .4, .45, .1, 0xff6a18, .8); }
      emitTrail(model, u.id, x, y, z, yaw, r, s, time);
      if (L.string && u.squad) { const q = strung.get(u.squad), p1 = [x, y + L.string * s, z]; if (q && Math.hypot(q.p[0] - x, q.p[2] - z) < 4) model[0] === 'c' ? ov.cable(q.p, p1, .045, teamHex(u.owner), 4, .6, -.12, cam3.position) : ov.cable(q.p, p1, .020, 0xf2e2c4, 7, 1.6, .10, cam3.position); strung.set(u.squad, { p: p1 }); }
    }
    for (const [id, r] of recs) if (!seen.has(id)) { r.gone = (r.gone || 0) + 1; if (r.gone > 30) recs.delete(id); }
    for (let i = corpses.length - 1; i >= 0; i--) { const c = corpses[i], k = (time - c.t0) / (c.big ? 3.4 : 2.2); if (k >= 1 || k < 0) { corpses.splice(i, 1); continue; } batch(c.model, 0).put(c.x, c.y, c.z, c.yaw, 0, 0, 0, Math.max(.001, k), teamIdx(c.owner), clamp(1 - k * 10, 0, 1), LOOK[c.model].s, .4, .25 + k * .75, c.seed, 0, 1 - k * .3); }
    if (view.scout && view.scout.x !== undefined && !(view.units || []).some(u => u.type === 'scout' && u.owner === me)) { const s = view.scout, x = s.x / C, z = s.y / C; batch('scout', 0).put(x, surface(x, z) + .4, z, faceOf(s), 0, 1, 0, 0, teamIdx(me), 0, 1, 0, 0, .3, 0, 1); fx.blob(x, surface(x, z), z, .3, teamHex(me), .7); }
  }
  const faceOf = u => (u.face || 0) * TAU / 32;
  /** Engines in the owner's colour, hearts in sea blue. One additive pool, one draw call. */
  function lightsOf(L, x, y, z, yaw, s, r, hex) { const cx = Math.cos(yaw), cz = Math.sin(yaw), bob = L.m[3];
    if (L.jet) { const [bx, by, w, len] = L.jet, k = .55 + 1.35 * r.spd, X = x + cx * bx * s, Z = z + cz * bx * s; fx.glow(X, y + (by + bob) * s, Z, w * s * 1.3, hex, .80, -cx * len * k * s, 0, -cz * len * k * s); }
    if (L.halo) fx.glow(x, y + (L.halo[0] + bob) * s, z, L.halo[1] * s, 0x49cfff, .62 + .2 * Math.sin(lastTime * 3.1 + r.seed * 17)); }
  function emitTrail(m, id, x, y, z, yaw, r, s, time) { if (LOOK[m].trail === 'light' && r.spd > .25 && cast.often('t' + id, .06)) fx.part(0, x, y + .3, z, 0, 0, 0, .4, .20, .04, FACTIONS.chord.team, .5); }

  // ---------------------------------------------------------------- buildings, miners, cables
  function structures(view, sdt, time) {
    const seen = new Set();
    for (const s of view.structures || []) {
      const x = s.x / C, z = s.y / C, y = world.at(x, z), f = ownerF[s.owner]; seen.add(s.id); let kind = s.kind; if ((kind === 'relay') && f === 'chord') kind = 'node'; const id = structModel(kind, f || 'ebb'), L = STRUCT_LOOK[s.kind] || STRUCT_LOOK.building, k = s.hpMax ? clamp(s.hp / s.hpMax, 0, 1) : 1;
      let r = structPrev.get(s.id); if (!r) { r = { hp: s.hp, hit: -9, open: 0, owner: s.owner, x, z, kind: s.kind, f, seed: (s.id * .618) % 1 }; structPrev.set(s.id, r); } if (s.hp < r.hp) r.hit = time; r.hp = s.hp; if (r.owner !== s.owner) { if (s.owner >= 0) { fx.timer(.9, q => fx.decal(DK.shock, x, z, 4.2, teamHex(s.owner), q, .8)); fx.light(x, y + 1.6, z, 6, teamHex(s.owner), 2, .8); } r.owner = s.owner; } r.f = f;
      if (!inSight(x, z, 6)) continue; const stopped = s.state === 'stopped' || s.state === 'burnt' || (s.timers && (s.timers.stop > 0 || s.timers.burn > 0)) || s.stopped > 0, burning = s.state === 'burning' || s.state === 'burnt' || !!s.burning; const build = s.build !== undefined ? s.build : s.done === false || s.state === 'building' ? (s.prog && s.progMax ? s.prog / s.progMax : s.prog > 1 ? s.prog / 800 : s.prog || .4) : 1;
      const open = s.kind === 'gate' ? (s.state === 'open' || s.owner === me ? 1 : 0) : 1; r.open += (open - r.open) * Math.min(1, sdt * 2); const pulse = clamp(1 - (time - r.hit) / .18, 0, 1), hurt = clamp((.62 - k) * 1.7, 0, 1);
      batch(camera.zoom < .8 && s.kind !== 'gate' ? id + '~' : id, s.kind === 'tech' || s.kind === 'building' ? 2 : 1).put(x, y - .04, z, s.kind === 'gate' ? 0 : s.kind === 'core' ? (f === 'ebb' ? .35 : .5) : r.seed * .8, 0, 0, pulse, 0, teamIdx(s.owner), pulse * .5, s.kind === 'core' ? 1.0 : 1, s.kind === 'gate' ? r.open : build, burning ? .85 : hurt * .7, r.seed, 0, stopped ? .22 : 1);
      fx.blob(x, y + 60 * 0, z, L.b * .8, 0, -.8);
      const lampHex = f ? teamHex(s.owner) : 0xffc87a; if (!stopped) { fx.decal(DK.light, x, z, L.b * (s.kind === 'core' ? 2.4 : 1.9), 0xffc27a, 0, .10); fx.decal(DK.light, x, z, L.b * (s.kind === 'core' ? 3 : 2.3), lampHex, 0, s.kind === 'core' ? .24 : .18); }
      if (burning || hurt > .25) cast.fire(s.id, x, y + .4, z, burning ? 1.2 : hurt); if (!stopped && s.kind === 'well') { fx.glow(x, y + .3, z, 1.15, 0xff9a3c, .55); fx.glow(x, y + 1.2, z, .5, 0xffd9a0, .5); if (cast.often('tp' + s.id, .22)) fx.part(2, x + cast.r(.2), y + .3, z + cast.r(.2), cast.r(.3), 2.2, cast.r(.3), .7, .05, .02, 0xffc070, .9, 0, 0, .06); } if (s.kind === 'core') { if (f === 'wane') fx.glow(x, y + .7, z, 2.5, 0xffc04a, .38); else if (f === 'chord') fx.glow(x, y + 2.95, z, 1.9, 0x49cfff, .75); else fx.glow(x + .8, y + .7, z + .9, .8, 0xffd9a0, .4); } else if (f === 'chord' && s.kind !== 'well' && s.kind !== 'gate') fx.glow(x, y + (s.kind === 'tech' ? 1.15 : 1.95), z, .8, 0x49cfff, .6);
      if (s.kind === 'well') miners(s, x, y, z, stopped, time);
      const cl = s.claim || (s.timers && s.timers.claim) || 0, cp = typeof cl === 'object' ? cl.k ?? cl.prog / cl.max : cl; if (cp > 0) fx.decal(DK.claim, x, z, L.b * 1.35, teamHex((typeof cl === 'object' ? cl.owner : undefined) ?? me), clamp(cp > 1 ? cp / 160 : cp, 0, 1), 1);
      if (s.hpMax && k < .995 && s.owner >= 0) ov.emblem(x, y + L.h, z, 0, 8, 0, 1, s.owner === me ? F.own : 0, teamHex(s.owner), 0, k, -1, k, 1);
      const st = s.stopLeft || (s.timers && (s.timers.stop || s.timers.burn)); if (st > 0) ov.emblem(x, y + L.h, z, 0, 22, 0, 2, F.warn, 0xffffff, 0, 1, Math.ceil(st / 20), 0, 1);
    }
    for (const [id, r] of structPrev) if (!seen.has(id)) { if (r.hp !== undefined && r.kind !== 'well' && r.kind !== 'gate' && r.dead) cast.structDown(r.x, r.z, r.f); structPrev.delete(id); }
  }
  function miners(s, x, y, z, stopped, time) { // little shifts between the ice face and the collar
    const list = Array.isArray(s.miners) ? s.miners : null, n = list ? list.length : s.miners || 0; const b = batch('miner', 0), ti = teamIdx(s.owner);
    for (let i = 0; i < Math.min(n, 6); i++) { let px, pz, yaw, sp = 0, atk = 0; const o = list && list[i];
      const a = i / Math.max(4, n) * TAU + .5, k = (time / 9 + i * .27 + s.id * .11) % 1, R0 = 1.45, R1 = 3.0; { const q = .5 + .5 * Math.cos(k * TAU), R = lerp(R1, R0, q), w = a + Math.sin(k * TAU) * .42; px = x + Math.cos(w) * R; pz = z + Math.sin(w) * R * .92; const dq = Math.sin(k * TAU) * .5 * (R1 - R0), dw = Math.cos(k * TAU) * .42 * R; yaw = Math.atan2(Math.sin(w) * dq + Math.cos(w) * dw, Math.cos(w) * dq - Math.sin(w) * dw); sp = .8; }
      if (o && o.x !== undefined) { px = o.x / C; pz = o.y / C; yaw = o.face !== undefined ? o.face * TAU / 32 : a; } const h = surface(px, pz); b.put(px, h, pz, yaw, time * 1.6 + i, sp, atk, 0, ti, 0, LOOK.miner.s, 0, 0, i / 6, 0, 1); fx.glow(px - Math.cos(yaw) * .28, h + .3, pz - Math.sin(yaw) * .28, .10, teamHex(s.owner), .8, -Math.cos(yaw) * .5, 0, -Math.sin(yaw) * .5); fx.glow(px + Math.cos(yaw) * .3, h + .3, pz + Math.sin(yaw) * .3, .22, 0xffb060, .6); } }
  function nodeTop(s) { const x = s.x / C, z = s.y / C, f = ownerF[s.owner]; return [x, world.at(x, z) + (s.kind === 'core' ? 3.0 : s.kind === 'well' ? 2.1 : s.kind === 'tech' ? 1.4 : 1.95), z]; }
  function linesOf(view) { if (!view.lines || !view.lines.length) return; const by = new Map((view.structures || []).map(s => [s.id, s])); for (const l of view.lines) { const A = typeof l.a === 'object' ? l.a : by.get(l.a), B = typeof l.b === 'object' ? l.b : by.get(l.b); const pa = A ? nodeTop(A) : l.x0 !== undefined ? [l.x0 / C, surface(l.x0 / C, l.y0 / C) + 2.3, l.y0 / C] : null, pb = B ? nodeTop(B) : l.x1 !== undefined ? [l.x1 / C, surface(l.x1 / C, l.y1 / C) + 2.3, l.y1 / C] : null; if (!pa || !pb) continue; const down = l.cut || l.down === true || l.up === false || (typeof l.down === 'number' && l.down > view.tick) || l.state === 'cut'; const hex = teamHex(l.owner ?? l.p ?? (A && A.owner)); ov.cable(pa, pb, down ? .10 : .17, down ? 0x6a7080 : hex, down ? 5 : 4, down ? .7 : 1, down ? 1.4 : -.30, cam3.position); if (!down) ov.ground([[pa[0], pa[2]], [pb[0], pb[2]]], .55, hex, 6, .16, surface); } }

  // ---------------------------------------------------------------- zones: anything that will or does happen on a piece of ground
  function zones(view, time) {
    const live = new Set(); for (const q of view.zones || []) {
      const x = q.x / C, z = q.y / C, r = (q.r || 512) / C, id = q.id ?? q.kind + q.x + ',' + q.y + ',' + q.t0, t0 = (q.t0 ?? view.tick) / 20, t1 = (q.t1 ?? view.tick + 20) / 20; live.add(id);
      if (q.kind === 'strike') { strikeZone({ id, x, z, r, at: t1, mine: q.mine ?? q.owner === me }, time); continue; }
      const start = q.at !== undefined ? q.at / 20 : t0, before = start - time, left = t1 - time;
      if (before > 0) { const w = Math.max(.3, (q.warn ? q.warn / 20 : 0) || (q.t00 !== undefined ? start - q.t00 / 20 : 0) || (ABILITIES[q.kind] && ABILITIES[q.kind].warn ? ABILITIES[q.kind].warn / 20 : 1.5)); fx.decal(DK.danger, x, z, r, q.owner === me ? 0xffb03a : UI.danger, clamp(1 - before / w, 0, 1), 1); if (q.kind === 'vortex' && cast.often('vp' + id, .08)) { const a = fx.rand() * TAU; fx.part(4, x + Math.cos(a) * r * .8, surface(x, z) + .1, z + Math.sin(a) * r * .8, -Math.cos(a) * 1.6, .4, -Math.sin(a) * 1.6, .9, .2, .8, 0xbdf5ee, .3); } continue; }
      if (left < 0) continue;
      switch (q.kind) {
        case 'vortex': { let v = vortexSeen.get(id); if (!v) { v = { x, z, r, id, on: true, full: fx.claim(6, left + .4) }; vortexSeen.set(id, v); } v.left = left; if (v.full >= 1) cast.vortex(v, time - start); else fx.decal(DK.swirl, x, z, r, FACTIONS.ebb.team, 1, .8); break; }
        case 'scorch': case 'fire': case 'burn': fx.decal(DK.fire, x, z, r, 0xff7a20, Math.min(1, left * 2, (time - start) * 4), 1); cast.scorch(id, x, z, r); if (cast.often('zl' + id, .35)) fx.light(x, surface(x, z) + 1, z, r * 1.8, 0xff6a18, 1.1, .5); break;
        case 'overload': cast.overload({ id, x, z, r }, time - start, left); break;
        case 'claim': fx.decal(DK.claim, x, z, r, teamHex(q.owner), q.k ?? 1 - left / Math.max(.1, t1 - t0), 1); break;
        case 'pin': fx.decal(DK.field, x, z, r, FACTIONS.chord.team, 0, Math.min(1, left * 2) * .8); break;
        default: fx.decal(DK.danger, x, z, r, q.owner === me ? 0xffb03a : UI.danger, 1, .8);
      } }
    for (const [id, v] of vortexSeen) if (!live.has(id) || v.left < .04) { if (v.on) { v.on = false; if (v.full >= 1) cast.vortexEnd(v); } if (!live.has(id)) vortexSeen.delete(id); }
    const st = view.me && view.me.strike && view.me.strike.pending; for (const p of Array.isArray(st) ? st : st ? [st] : []) if (p.x !== undefined) strikeZone({ id: p.x + ',' + p.y, x: p.x / C, z: p.y / C, r: (p.r || 3.5 * C) / C, at: (p.at ?? p.t1) / 20, mine: true }, time);
    for (const h of view.heat || []) fx.decal(DK.heat, h.x / C, h.y / C, (h.r || 2.2 * C) / C, 0xff7a3a, 0, clamp((h.v ?? h.heat ?? 1) > 1 ? .8 : (h.v ?? .8), .25, 1));
  }
  const strikeFrame = new Map();
  function strikeZone(s, time) { const key = Math.round(s.x * 8) + ',' + Math.round(s.z * 8); if (strikeFrame.get(key) === frames) return; strikeFrame.set(key, frames); const left = s.at - time; if (left > 3) { if (s.mine) { fx.decal(DK.strike, s.x, s.z, s.r, 0xffd36a, clamp(1 - left / 20, 0, 1), .9, 1); labels.push({ key: 'strikeIn', value: Math.ceil(left), ...anchor(s.x, s.z) }); } } else if (left > 0) cast.strikeWarn(s, left); else if (left > -.6) land(s); }
  function land(s) { const key = Math.round(s.x * 4) + ',' + Math.round(s.z * 4) + ',' + Math.round((s.at || lastTime) / 3); if (strikeSeen.has(key)) return; strikeSeen.add(key); cast.strikeHit(s); }
  const anchor = (x, z, up = 0) => { const p = worldToScreen(x * C, z * C, up); return { x: p.x, y: p.y }; };

  // ---------------------------------------------------------------- events
  function event(e, view, isNew) {
    const x = (e.x || 0) / C, z = (e.y || 0) / C;
    switch (e.type) {
      case 'shot': { const r = recs.get(e.unit), t = recs.get(e.target), model = r ? r.model : modelOf(e.kind, ownerF[e.owner]); if (r) { r.fire = lastTime; if (e.tx !== undefined) r.yaw += angTo(r.yaw, Math.atan2(e.ty - e.y, e.tx - e.x)) * .7; } const tx = t ? t.x : e.tx / C, tz = t ? t.z : e.ty / C; if (!inSight(x, z) && !inSight(tx, tz)) break; const L = LOOK[model] || { s: 1 }, mh = (modelHeight(model) || 1.2) * L.s, st = e.kind === 'core' || e.kind === 'node'; const a = Math.atan2(tz - z, tx - x), m = model.endsWith('siege') ? 1.5 : .6; cast.shot(st ? 'chord_ranged' : model, [x + Math.cos(a) * m, surface(x, z) + (st ? 2.6 : Math.min(1.25, mh * .62)), z + Math.sin(a) * m], [tx, surface(tx, tz) + .5, tz]); break; }
      case 'hit': if (inSight(x, z)) cast.sparks([x, surface(x, z) + .5, z], 0, 0, 2, 0xcfe0ff); break;
      case 'death': { const id = e.unit ?? e.id, r = recs.get(id), model = r ? r.model : modelOf(e.kind || e.utype, ownerF[e.owner]), X = r ? r.x : x, Z = r ? r.z : z; if (!inSight(X, Z)) break; const y = surface(X, Z); if (MODELS[model]) { cast.death(model, X, y, Z); corpses.push({ big: model.endsWith('siege'), model, x: X, y, z: Z, yaw: r ? r.yaw : 0, seed: fx.rand(), t0: lastTime, owner: r ? r.owner : e.owner }); } recs.delete(id); break; }
      case 'minersKilled': for (let i = 0; i < 5; i++) { const a = i * 1.3; cast.spray([x + Math.cos(a) * 2, surface(x, z) + .3, z + Math.sin(a) * 2], 0xffd9a0, 4, 3); } cast.blast(x, z, 3.4, 0xff8a5a, .7); break;
      case 'strikeLand': land({ x, z, r: (e.r || 3.5 * C) / C, at: e.tick / 20 }); break;
      case 'abilityCast': case 'ability': { const id = e.ability || e.id || e.kind, k = abilityFlavour(id), A = ABILITIES[id]; if (id === 'vortex' || id === 'overload' || id === 'scorch') break; const go = () => { const r = (e.r || (A && A.r) || 3 * C) / C; if (e.x !== undefined && inSight(x, z, r)) cast.splash(x, z, r, teamHex(e.owner ?? e.p ?? me), k); }; const w = A && A.warn && !e.landed ? A.warn / 20 : 0; w ? fx.later(w, go) : go(); break; }
      case 'zoneLand': { const A = ABILITIES[e.kind]; if (e.kind !== 'vortex') cast.splash(x, z, (e.r || (A && A.r) || 3 * C) / C, teamHex(e.owner ?? me), abilityFlavour(e.kind)); break; }
      case 'burned': cast.splash(x, z, 3.4, 0xff8a2a, 'fire'); break;
      case 'structHit': if (inSight(x, z, 2)) cast.sparks([x + cast.r(.8), surface(x, z) + 1.2, z + cast.r(.8)], 0, 0, 3, 0xffd0a0); break;
      case 'structLost': case 'structDown': case 'structureLost': case 'relayDown': case 'techDown': if (inSight(x, z, 4)) cast.structDown(x, z); break;
      case 'lineCut': if (e.x !== undefined) { const p = [x, surface(x, z) + 1.8, z]; cast.sparks(p, 0, 0, 16, 0xf3c4ff); fx.part(5, ...p, 0, 0, 0, .3, 1.8, .4, 0xf3c4ff, 1); fx.light(x, p[1], z, 5, 0xe080ff, 2, .5); } break;
      case 'claimed': case 'techDone': if (e.x !== undefined) fx.timer(.9, k => fx.decal(DK.shock, x, z, 4.5, teamHex(e.owner ?? e.p ?? me), k, .8)); break;
      case 'sling': case 'slingLand': case 'slingCut': if (inSight(x, z)) { const p = [x, surface(x, z) + 1.2, z]; cast.blast(x, z, e.type === 'sling' ? 2.2 : 3.2, FACTIONS.chord.team, .8); cast.sparks(p, 0, 0, 14, 0xf3c4ff); } break;
      case 'coreHit': fx.shake = Math.max(fx.shake, .12); break;
      case 'wave': if (view.mission && view.mission.flags && view.mission.flags.front) break; if (Math.abs(e.dx) >= Math.abs(e.dy)) swell.carry(lastTime, e.x0 / C, e.y0 / C, e.x1 / C, e.y1 / C, e.dx / C, (e.ticks || 40) / 20); cast.surge(e.x0 / C, e.y0 / C, e.x1 / C, e.y1 / C, e.dx, e.dy, (e.ticks || 40) / 20); break;
      case 'gameOver': break;
    }
  }

  // ---------------------------------------------------------------- orders travel as rings of light from the flag
  const flagAt = view => { const f = view.me && view.me.flag; if (!f || f.on === false) return null; const sid = typeof f.squad === 'number' ? f.squad : f.on !== undefined && typeof f.on !== 'string' ? f.on : null; const q = sid !== null && sid >= 0 && (view.squads || []).find(s => s.id === sid); if (q) { const o = (prevMap && prevMap.sq && prevMap.sq.get(q.id)) || q, k = lastArgs.alpha ?? 1; return { x: lerp(o.x, q.x, k) / C, z: lerp(o.y, q.y, k) / C, squad: q.id }; } if (f.x !== undefined) return { x: f.x / C, z: f.y / C }; const c = (view.structures || []).find(s => s.kind === 'core' && s.owner === me); return c ? { x: c.x / C, z: c.y / C } : null; };
  let flagPos = null;
  function lightRings(view, p, time) {
    const f = flagPos = flagAt(view), sq = new Map((view.squads || []).map(s => [s.id, s])), now = time * 20 + 1;
    for (const o of view.orders || []) { const x = o.x0 / C, z = o.y0 / C, T1 = Math.max(o.t0 + 1, o.t1), k = (now - o.t0) / (T1 - o.t0); if (!(k >= 0)) continue; const q = sq.get(o.squad), tx = q ? q.x / C : x + (T1 - o.t0), tz = q ? q.y / C : z, D = Math.max(1, Math.hypot(tx - x, tz - z)), aim = Math.atan2(tz - z, tx - x);
      if (k < 1) { fx.wave(x, z, D * k, Math.min(5, 1 + D * .22), 0xffe9b8, 1, aim); if (D * k > .5) { const hx = x + Math.cos(aim) * D * k, hz = z + Math.sin(aim) * D * k; if (inSight(hx, hz)) fx.glow(hx, .25, hz, .9, 0xfff0cc, .8); } } else if (k < 1 + 12 / (T1 - o.t0)) { const e = (now - T1) / 12; fx.decal(DK.ping, tx, tz, 1.9, 0xfff0cc, clamp(e, 0, 1), 1); } }
    const l = p && p.light; if (l && l.tx !== undefined) { const x = l.x !== undefined ? l.x / C : f && f.x, z = l.y !== undefined ? l.y / C : f && f.z; if (x !== undefined && x !== null) { const tx = l.tx / C, tz = l.ty / C, D = Math.hypot(tx - x, tz - z); fx.wave(x, z, D, Math.min(1.2, D), 0xffe9b8, .38, Math.atan2(tz - z, tx - x)); labels.push({ key: 'lightIn', value: l.secs ?? D / 20, ...anchor(tx, tz) }); } }
    if (f && inSight(f.x, f.z, 4)) { const core = f.squad === undefined, y = core ? (ownerF[me] === 'chord' ? 4.3 : 1.7) : .75; batch('flag', 1).put(f.x + (core && ownerF[me] !== 'chord' ? .9 : 0), y, f.z, .25, 0, 0, 0, 0, teamIdx(me), 0, core ? 1.7 : 1.75, 1, 0, .4, 0, 1); fx.glow(f.x + (core && ownerF[me] !== 'chord' ? .9 : 0), y + 2.62, f.z, .55, 0xffffff, .8); fx.decal(DK.ring, f.x, f.z, core ? 3.3 : 1.7, 0xfff0cc, 0, .55, 1); }
  }

  // ---------------------------------------------------------------- order previews
  function previews(view, p, time) {
    if (!p) return; const col = m => m === 1 ? UI.good : m === -1 ? UI.bad : m === 0 ? UI.even : 0xdfeefa;
    for (const l of p.lines || []) { if (!l.pts || l.pts.length < 2) continue; const pts = l.pts.map(q => [q.x / C, q.y / C]), hex = l.mode === 'burn' ? 0xff4a22 : col(l.matchup), w = clamp(.30 / camera.zoom, .22, .5) * (l.dim ? .7 : 1), al = l.dim ? .55 : 1; let cut = l.lostAt === undefined ? exitOf(l.pts, (view.links || []).filter(k => k.owner === me)) : l.lostAt; const main = l.mode === 'burn' ? 3 : 1; let e;
      if (cut && cut.seg !== undefined) { const c = [cut.x / C, cut.y / C], a = [...pts.slice(0, cut.seg + 1), c], b = [c, ...pts.slice(cut.seg + 1)]; const m = ov.ground(a, w, hex, main, al, lineH); e = ov.ground(b, l.mode === 'burn' ? w : w * 1.05, hex, l.mode === 'burn' ? 3 : 2, al, lineH, m ? m.d : 0); fx.decal(DK.ping, c[0], c[1], .95, 0xffffff, .12 + .1 * Math.sin(ov.u.uUi.value * 6), 1); labels.push({ key: l.mode === 'burn' ? 'burnHere' : 'lostHere', ...anchor(c[0], c[1]) }); } else e = ov.ground(pts, w, hex, main, al, lineH);
      if (e) { ov.arrow(e.x + Math.cos(e.a) * .3, e.z + Math.sin(e.a) * .3, e.a, w * 3.0, hex, al, lineH); if (!l.dim) fx.decal(DK.ring, e.x, e.z, 1.5, hex, 0, .75, 1); } }
    if (p.aim) { const a = p.aim, bad = a.ok === false, hex = bad ? 0x9aa6b4 : a.kind === 'strike' ? 0xffd36a : 0x8ff2ff; if (a.range && a.from) fx.decal(DK.ring, a.from.x / C, a.from.y / C, a.range / C, 0xdfeefa, 0, .55, 1); if (a.x !== undefined) { if (a.kind === 'strike') fx.decal(DK.strike, a.x / C, a.y / C, (a.r || 3.5 * C) / C, hex, .0, 1, 1); fx.decal(DK.ring, a.x / C, a.y / C, (a.r || 1.2 * C) / C, hex, 0, 1, 0); fx.decal(DK.light, a.x / C, a.y / C, (a.r || 1.2 * C) / C, hex, 0, .3); } }
    if (p.target) fx.decal(DK.ring, p.target.x / C, p.target.y / C, (p.target.r || 1.6 * C) / C, col(p.target.matchup), 0, 1, 1); if (p.ping) fx.decal(DK.ping, p.ping.x / C, p.ping.y / C, 1.6, p.ping.color || 0xffffff, clamp(((view.tick - (p.ping.t0 ?? view.tick)) / 14), 0, 1), 1);
  }
  function exitOf(route, links) { if (!links.length) return null; const inL = p => links.some(l => (p.x - l.x) ** 2 + (p.y - l.y) ** 2 <= l.r * l.r); if (inL(route[route.length - 1])) return null; for (let i = route.length - 1; i > 0; i--) { const a = route[i - 1], b = route[i], n = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 128)); for (let k = n; k >= 0; k--) { const p = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }; if (inL(p)) return { ...p, seg: i - 1 }; } } return { ...route[0], seg: 0 }; }

  // ---------------------------------------------------------------- emblems
  function emblems(view, alpha, p, time) {
    const sel = p && p.select !== undefined && p.select !== null ? (Array.isArray(p.select) ? p.select : [p.select]) : [], list = [];
    for (const s of view.squads || []) { if (s.state === 'cargo' || s.inTransport) continue; const mine = s.owner === me, lostS = s.linked === false, seen = lostS && mine && s.lastSeen, o = (prevMap && prevMap.sq && prevMap.sq.get(s.id)) || s; const x = (seen ? s.lastSeen.x : lerp(o.x, s.x, Math.abs(o.x - s.x) + Math.abs(o.y - s.y) > 4 * C ? 1 : alpha)) / C, z = (seen ? s.lastSeen.y : lerp(o.y, s.y, Math.abs(o.x - s.x) + Math.abs(o.y - s.y) > 4 * C ? 1 : alpha)) / C; if (!inSight(x, z, 1)) continue;
      const model = modelOf(s.unit, ownerF[s.owner]), role = ROLES.indexOf(model.split('_')[1]); const hp = clamp(s.hpMax ? s.hp / s.hpMax : s.max ? s.n / s.max : 1, 0, 1); let g = squadRec.get(s.id); if (!g) { g = { ghost: hp, ox: 0, oy: 0 }; squadRec.set(s.id, g); } g.ghost = Math.max(hp, g.ghost - .006);
      const unc = (s.uncertainty || 0) / C; const stale = !mine && s.visible === false; if ((lostS && mine || stale) && unc > .4) { const on = sel.includes(s.id), R = Math.min(unc, 18); if (mine || R < 7) fx.decal(DK.unsure, x, z, R, teamHex(s.owner), 0, on ? 1 : mine ? clamp(5 / R, .30, .8) : .35, on ? 1 : clamp(1.3 - R / 4, 0, 1)); } // big circles keep only their edge, or five lost squads would paint the whole field
      if (s.courier && mine) { const c = s.courier, X = c.x / C, Z = c.y / C, Y = surface(X, Z) + .8; fx.decal(DK.light, X, Z, .9, UI.link, 0, .7); if (cast.often('cr' + s.id, .05)) fx.part(0, X, Y, Z, 0, 0, 0, .5, .30, .05, UI.link, .9); }
      const up = swell.lift(x, z), a = worldToScreen(x * C, z * C, modelHeight(model) * LOOK[model].s + .15 + up); let fl = (mine ? F.own : 0) | (lostS || stale ? F.lost : 0) | (sel.includes(s.id) ? F.sel : 0) | (s.morale === 'rout' ? F.rout : 0) | (s.cargo ? F.cargo : 0); const sh = s.morale === 'shaken' || s.morale === 'rout' ? Math.sin(ov.u.uUi.value * 38 + s.id) * 1.7 : 0;
      list.push({ s, g, x: a.x, y: a.y - 26, ax: a.x, ay: a.y, wx: x, wz: z, wy: surface(x, z) + modelHeight(model) * LOOK[model].s + .15 + up, fl, sh, hp, role, mine, num: lostS && mine && s.lostTicks > 0 ? Math.round(s.lostTicks / 20) : -1 }); }
    for (let it = 0; it < 6; it++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, ox = 41 - Math.abs(dx), oy = 50 - Math.abs(dy); if (ox > 0 && oy > 0) { if (ox < oy) { const k = ox * .5 * (dx >= 0 ? 1 : -1); a.x -= k; b.x += k; } else { const k = oy * .5 * (dy >= 0 ? 1 : -1); a.y -= k; b.y += k; } } }
    list.sort((a, b) => a.y - b.y); for (const l of list) { l.x = clamp(l.x, 20, W - 20); l.y = clamp(l.y, 32, H - 30); l.g.ox += (l.x - l.ax - l.g.ox) * (l.g.set ? .25 : 1); l.g.oy += (l.y - l.ay - l.g.oy) * (l.g.set ? .25 : 1); l.g.set = 1; ov.emblem(l.wx, l.wy, l.wz, l.g.ox + l.sh, -l.g.oy, Math.max(0, l.role), 0, l.fl, teamHex(l.s.owner), l.s.level || 1, l.hp, l.num, l.g.ghost, 1); badgePos.set(l.s.id, { x: l.ax + l.g.ox, y: l.ay + l.g.oy }); }
  }
  const badgePos = new Map();

  // ---------------------------------------------------------------- portraits: drawn with the same models, copied to 2D
  function portrait(unitType, faction, size = 256) {
    const f = faction || (UNITS[unitType] && UNITS[unitType].faction) || 'ebb', id = modelOf(unitType, f), key = id + size; if (portraits.has(key)) return portraits.get(key); const out = document.createElement('canvas'); out.width = out.height = size; if (lost || disposed) return out;
    const b = new Batch(buildModel(id), modelMat(LOOK[id].m, 0), 1); const team = teamU.value[6].clone(); teamU.value[6].set(...lin(factionLook(f).team)); b.put(0, 0, 0, .62, 0, 0, 0, 0, 6, 0, 1, .15, 0, .3, 0, 1); b.flush();
    const sc = new T.Scene(); sc.add(b.mesh); const h = modelHeight(id), big = id.endsWith('siege') ? 2.05 : id === 'ebb_fast' ? 1.35 : id === 'chord_fast' ? 1.25 : 1; const c = new T.PerspectiveCamera(24, 1, .1, 50); const D = 4.1 * Math.max(big, h * .85), a = .42; c.position.set(0, h * .5 + Math.sin(a) * D, Math.cos(a) * D); c.lookAt(0, h * .47, 0); c.updateMatrixWorld(true);
    const sv = { t: shared.uTime.value, e: shared.uExpo.value, r: shared.uRes.value.clone(), c: shared.uCam.value.clone(), f: shared.uFog.value }; if (!shared.uFog.value) shared.uFog.value = detail; if (!shared.uHeight.value) shared.uHeight.value = detail; shared.uTime.value = 1.2; const td = shared.uTide.value; shared.uTide.value = 1; shared.uExpo.value = 1.35; shared.uCam.value.copy(c.position); shared.uL.value.forEach(v => (v.w = 0));
    const pr = gl.getPixelRatio(), ow = canvas.width, oh = canvas.height; gl.setPixelRatio(1); gl.setSize(size, size, false); shared.uRes.value.set(size, size); gl.setClearColor(0x2c3852, 1); gl.render(sc, c); shared.uTide.value = td; out.getContext('2d').drawImage(canvas, 0, 0, size, size); gl.setClearColor(0x03060c, 1); gl.setPixelRatio(pr); gl.setSize(W, H, false);
    shared.uTime.value = sv.t; shared.uExpo.value = sv.e; shared.uRes.value.set(canvas.width, canvas.height); shared.uCam.value.copy(sv.c); shared.uFog.value = sv.f; teamU.value[6].copy(team); b.g.dispose(); b.mesh.material.dispose(); portraits.set(key, out); if (lastArgs) frame({ ...lastArgs, dt: 0 }); return out;
  }

  // ---------------------------------------------------------------- the opening shot
let intro = null, light0 = null; const LK = ['uDawn', 'uSun', 'uGi', 'uKeyC', 'uGiC', 'uUnder', 'uAmb', 'uFall', 'uTide', 'uExpo', 'uFog', 'uHeight', 'uWaterY'];
  const keepLight = () => LK.map(k => { const v = shared[k].value; return v && v.clone && !v.isTexture ? v.clone() : v; }), giveLight = o => LK.forEach((k, i) => { const v = shared[k].value; if (v && v.copy && !v.isTexture && o[i]) v.copy(o[i]); else shared[k].value = o[i]; });
  function titleReset() { if (intro) intro.t = 0; fx.clear(); }
  function title(dt = 1 / 60, { skip = false } = {}) {
    if (disposed || lost) return; if (cine) { cine.dispose(); cine = null; } shared.uDawn.value.set(0, 0, 0, -1e4); if (!intro) intro = new Title(shared, detail, fx, (id, struct, cap) => new Batch(MODELS[id] ? buildModel(id) : buildStruct(id), modelMat(LOOK[id] ? LOOK[id].m : [0, 0, 0, 0], struct), cap), tier); if (!light0) { light0 = keepLight(); fx.clear(); lastTime = 0; } if (!shared.uFog.value) shared.uFog.value = detail; if (!shared.uHeight.value) shared.uHeight.value = detail;
    if (canvas.clientWidth && (canvas.clientWidth !== W || canvas.clientHeight !== H)) resize(); if (skip && intro.t < 14) intro.t = 14; frames++; if (auto) autoQuality(dt); teamU.value[7].set(...lin(NEUTRAL.team)); shared.uL.value.forEach(v => (v.w = 0)); gl.info.reset(); intro.draw(gl, W, H, Math.min(dt, .1), teamU);
  }
  /** The wordless scenes; see docs/INTERFACES.md, Story contract. */
  let cine = null; const cineBatch = id => new Batch(MODELS[id] ? buildModel(id) : buildStruct(id), modelMat(LOOK[id] ? LOOK[id].m : [0, 0, 0, 0], 0), 60);
  function cinemaPrepare(name) { if (disposed || lost || !LENGTH[name]) return false; if (cine && cine.name !== name) { cine.dispose(); cine = null; } if (!cine) cine = new Cinema(name, shared, fx, ov, cineBatch, tier); return true; }
  function cinema(name, t = 0, { mood = '' } = {}) {
    if (disposed || !LENGTH[name]) return false; if (lost) return t < LENGTH[name]; cinemaPrepare(name); if (!light0) { light0 = keepLight(); fx.clear(); } if (!shared.uFog.value) shared.uFog.value = detail; if (!shared.uHeight.value) shared.uHeight.value = detail;
    if (canvas.clientWidth && (canvas.clientWidth !== W || canvas.clientHeight !== H)) resize(); teamU.value[7].set(...lin(NEUTRAL.team)); shared.uL.value.forEach(v => (v.w = 0)); gl.info.reset(); return cine.draw(gl, W, H, Math.max(0, t), teamU, mood);
  }
  function endTitle() { if (cine) { cine.dispose(); cine = null; } giveLight(light0); light0 = null; if (intro) { intro.dispose(); intro = null; } fx.clear(); lastTick = -1; prevRef = null; }

  const onLost = e => { e.preventDefault(); lost = true; }, onBack = () => { lost = false; frames = 0; camKey = ''; resize(); if (lastArgs) frame({ ...lastArgs, dt: 0 }); };
  canvas.addEventListener('webglcontextlost', onLost, false); canvas.addEventListener('webglcontextrestored', onBack, false);
  function setQuality(q) { const t = TIERS[q] ?? 1; tier = t; fx.tier = t; if (world && world.setTier) world.setTier(t); ratio = 9; frames = 0; resize(); }
  resize();
  return { setGame, setTerrain, frame, title, titleReset, cinema, cinemaPrepare, cinemaLength: LENGTH, screenToWorld, worldToScreen, camera, resize, portrait, setQuality, labels: () => labels, badgeAt: id => badgePos.get(id), stats: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles, ratio, ms: ema, tier }), get lost() { return lost; }, native: { badges: true, lines: true, circles: true, strikes: true }, debug: { gl, scene, fx, cast, world: () => world, batches },
    dispose() { disposed = true; if (intro) intro.dispose(); if (cine) cine.dispose(); swell.dispose(); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); fx.dispose(); ov.dispose(); dropWorld(); detail.dispose(); if (fogTex) fogTex.dispose(); for (const b of batches.values()) { b.g.dispose(); b.mesh.material.dispose(); } gl.dispose(); } };
}
