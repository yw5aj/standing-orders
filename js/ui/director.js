// The camera of a replay: goes where the fight is, and to every marked moment a little before it happens. Pure: ticks and milliseconds in, a place out.
const C = 256;
/** Like a hand on a heavy camera: starts and stops softly, never overshoots. */
function ease(o, k, to, dt, T) { const w = 2 / T, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = o[k] - to, v = o['v' + k] || 0, q = (v + w * d) * dt; o['v' + k] = (v - w * q) * e; o[k] = to + (d + q) * e; }
export class Director {
  constructor(moments) { this.m = moments; this.cam = null; this.spot = null; this.at = -1e9; }
  /** The moment on show at this tick, with 2.5 s before it to get there and 4.5 s after it, in the viewer's own time. */
  moment(tick, speed) { let r = null; for (const m of this.m) if (tick >= m.t - 50 * speed && tick < m.t + 90 * speed) r = m; return r; }
  cut() { this.spot = null; this.cam = null; }
  target(rep, speed, now) {
    const m = this.moment(rep.tick, speed); if (m) { this.spot = null; return { x: m.x * C, y: m.y * C, z: 1.15 }; }
    const H = rep.hot, row = H[Math.min(H.length - 1, Math.floor((rep.tick + 24 * speed) / 20))]; if (!row || !row.length) return this.last || null; const top = row[0], s = this.spot;
    if (s) { const near = row.find(q => Math.hypot(q[0] - s.x, q[1] - s.y) < 8 * C); if (near && (near === top || near[2] * 2.2 > top[2] || now - this.at < 3500)) { if (Math.hypot(near[0] - s.x, near[1] - s.y) > 1.6 * C) { s.x = near[0]; s.y = near[1]; } s.w = near[2]; return { x: s.x, y: s.y, z: s.w > 4 ? 1.1 : 0.95 }; } if (now - this.at < 3500) return { x: s.x, y: s.y, z: 0.95 }; }
    this.spot = { x: top[0], y: top[1], w: top[2] }; this.at = now; return { ...this.spot, z: top[2] > 4 ? 1.1 : 0.95 };
  }
  /** Moves the renderer's camera. */
  frame(rep, camera, speed, now, dt) {
    const g = this.target(rep, speed, now); if (!g) return; this.last = g; const o = this.cam; if (!o || Math.hypot(o.x - g.x, o.y - g.y) > 60 * C) this.cam = { ...g }; else { const k = Math.min(0.1, dt / 1000); ease(o, 'x', g.x, k, 0.75); ease(o, 'y', g.y, k, 0.75); ease(o, 'z', g.z, k, 1.2); }
    camera.zoom = this.cam.z; camera.jumpTo(this.cam.x, this.cam.y, true);
  }
}
