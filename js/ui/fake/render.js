// Plain 2D picture of the field. Used while js/render is missing and, for good, on phones where WebGL will not start.
import { FCOL } from '../theme.js';
const C = 256, KIND = { white: '#dfe8ff', iron: '#8a6a5c', brown: '#a8512e', neutron: '#a9c4ff' };
export function createRenderer(canvas) {
  const g = canvas.getContext('2d'); let W = 0, H = 0, dpr = 1, lim = 50 * C, cx = 0, cy = 0, ins = { left: 0, top: 0, right: 0, bottom: 0 }; const TILT = 0.82;
  const px = () => (H / 22) * cam.zoom / C, clamp = () => { cam.zoom = Math.max(cam.minZoom, Math.min(cam.maxZoom, cam.zoom)); const d = Math.hypot(cam.x, cam.y); if (d > lim) { cam.x *= lim / d; cam.y *= lim / d; } };
  const cam = { x: 0, y: 0, zoom: 1, minZoom: 0.3, maxZoom: 2.2, panBy(dx, dy) { const k = px(); cam.x -= dx / k; cam.y -= dy / (k * TILT); clamp(); }, jumpTo(x, y) { cam.x = x; cam.y = y; clamp(); }, update: clamp };
  const w2s = (x, y) => ({ x: cx + (x - cam.x) * px(), y: cy + (y - cam.y) * px() * TILT }), s2w = (x, y) => ({ x: Math.round(cam.x + (x - cx) / px()), y: Math.round(cam.y + (y - cy) / (px() * TILT)) });
  const snow = Array.from({ length: 260 }, (_, i) => ({ a: i * 2.399, r: ((i * 97) % 260) / 260 }));
  function resize(w, h) { W = w || canvas.clientWidth; H = h || canvas.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr; mid(); clamp(); }
  const mid = () => { cx = (W + ins.left - ins.right) / 2; cy = (H + ins.top - ins.bottom) / 2; };
  const dot = (p, r, col) => { g.beginPath(); g.ellipse(p.x, p.y, r, r, 0, 0, 7); g.fillStyle = col; g.fill(); }, ring = (p, r, col) => { g.beginPath(); g.ellipse(p.x, p.y, r, r * TILT, 0, 0, 7); g.strokeStyle = col; g.stroke(); };
  resize();
  return {
    camera: cam, resize, setInset(o) { ins = { ...ins, ...o }; mid(); }, screenToWorld: s2w, worldToScreen: w2s, setGame() {}, setQuality() {}, dispose() {},
    frame({ view, prevView, alpha = 1, colors }) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#030406'; g.fillRect(0, 0, W, H); if (!view) return; const k = px(), o = w2s(0, 0), R = view.field.r; lim = R;
      for (const s of snow) { const r = R * ((s.r + 1 - (view.tick % 24000) / 24000) % 1), p = w2s(Math.cos(s.a) * r, Math.sin(s.a) * r); dot(p, 0.8, 'rgba(190,140,110,.35)'); }
      const L = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, 9 * C * k); L.addColorStop(0, 'rgba(255,170,100,.95)'); L.addColorStop(0.06, 'rgba(255,90,40,.6)'); L.addColorStop(1, 'rgba(120,30,10,0)'); g.fillStyle = L; g.fillRect(0, 0, W, H); g.lineWidth = 1; ring(o, R * k, 'rgba(160,190,240,.2)');
      const col = i => (colors && colors[i]) || FCOL.none, old = new Map((prevView ? prevView.squads : []).map(q => [q.id, q])), mid = q => { const p = old.get(q.id) || q; return w2s(p.x + (q.x - p.x) * alpha, p.y + (q.y - p.y) * alpha); };
      for (const s of view.stars) if (s.state !== 'gone') { const p = w2s(s.x, s.y); dot(p, s.r * k, KIND[s.kind] || '#777'); } for (const c of view.cores) if (!c.out) { const p = w2s(c.x, c.y); dot(p, c.r * 0.6 * k, '#1a2230'); g.lineWidth = 2; ring(p, c.r * k, col(c.owner)); }
      for (const q of view.squads) { const p = mid(q); for (let i = 0; i < (q.n || 1); i++) { const a = i * 2.4 + q.id, r = Math.sqrt(i) * 0.5 * C * k; dot({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }, 0.18 * C * k, col(q.owner)); } }
      for (const s of view.flying || []) dot(w2s(s.x, s.y), s.unit === 'star' ? 6 : 3.5, col(s.owner)); g.lineWidth = 1; g.strokeStyle = 'rgba(255,240,210,.7)'; for (const e of view.events || []) if (e.type === 'shot' && e.x1 !== undefined) { const p = w2s(e.x, e.y), q = w2s(e.x1, e.y1); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
    },
  };
}
