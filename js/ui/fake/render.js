// Plain 2D map. Used while js/render is missing and, for good, on phones where WebGL will not start.
const C = 256;
export const COLORS = { ebb: '#5fc4d6', wane: '#e9b04f', chord: '#b9a5ee', none: '#7f939c' };
export function createRenderer(canvas) {
  const g = canvas.getContext('2d'); let map = { w: 96, h: 54 }, W = 0, H = 0, dpr = 1; const TILT = 0.82;
  const cam = { x: 14 * C, y: 27 * C, zoom: 1,
    panBy(dx, dy) { const k = px(); cam.x -= dx / k; cam.y -= dy / (k * TILT); clamp(); }, jumpTo(x, y) { cam.x = x; cam.y = y; clamp(); } };
  const px = () => (H / 19) * cam.zoom / C;
  const clamp = () => { cam.zoom = Math.max(0.55, Math.min(2.2, cam.zoom)); cam.x = Math.max(4 * C, Math.min((map.w - 4) * C, cam.x)); cam.y = Math.max(4 * C, Math.min((map.h - 4) * C, cam.y)); };
  const w2s = (x, y) => ({ x: W / 2 + (x - cam.x) * px(), y: H / 2 + (y - cam.y) * px() * TILT });
  const s2w = (x, y) => ({ x: Math.round(cam.x + (x - W / 2) / px()), y: Math.round(cam.y + (y - H / 2) / (px() * TILT)) });
  function resize() { W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr; clamp(); }
  function dot(p, r, col, fill) { g.beginPath(); g.ellipse(p.x, p.y, r, r * TILT, 0, 0, 7); if (fill) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = col; g.stroke(); } }
  resize();
  return {
    camera: cam, resize, screenToWorld: s2w, worldToScreen: w2s, setGame(m) { map = m || map; clamp(); }, dispose() {},
    portrait() { return null; },
    frame({ view, prevView, alpha = 1, colors }) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#16262f'; g.fillRect(0, 0, W, H); if (!view) return;
      const a = w2s(0, 0), b = w2s(map.w * C, map.h * C); g.fillStyle = view.tide && view.tide.phase === 'flood' ? '#23414d' : '#2a3a41'; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= map.w; x += 6) { const p = w2s(x * C, 0), q = w2s(x * C, map.h * C); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); }
      for (let y = 0; y <= map.h; y += 6) { const p = w2s(0, y * C), q = w2s(map.w * C, y * C); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); } g.stroke();
      const k = px(), col = o => (colors && colors[o]) || COLORS.none;
      for (const s of view.structures || []) { const p = w2s(s.x, s.y); g.lineWidth = 2; dot(p, (s.kind === 'core' ? 1.8 : 0.9) * C * k, col(s.owner), false); dot(p, (s.kind === 'core' ? 0.8 : 0.35) * C * k, col(s.owner), true); for (let i = 0; i < (s.miners || 0); i++) dot({ x: p.x + Math.cos(i * 1.6 + view.tick / 40) * 1.5 * C * k, y: p.y + Math.sin(i * 1.6 + view.tick / 40) * 1.2 * C * k }, 2, '#dfe9ea', true); }
      for (const z of view.zones || []) { g.lineWidth = 2; dot(w2s(z.x, z.y), z.r * k, '#e2644c', false); }
      const old = new Map((prevView && prevView.units || []).map(u => [u.id, u]));
      for (const u of view.units || []) { const o = old.get(u.id) || u, p = w2s(o.x + (u.x - o.x) * alpha, o.y + (u.y - o.y) * alpha); dot({ x: p.x, y: p.y + 2 }, 0.3 * C * k, 'rgba(0,0,0,.35)', true); dot(p, 0.26 * C * k, col(u.owner), true); }
      g.lineWidth = 1; g.strokeStyle = 'rgba(255,240,200,.7)'; for (const e of view.events || []) if (e.type === 'shot' && e.tx !== undefined) { const p = w2s(e.x, e.y), q = w2s(e.tx, e.ty); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
    },
  };
}
