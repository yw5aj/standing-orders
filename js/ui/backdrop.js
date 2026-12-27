// The menu's own picture: black, one small warm lamp, and everything falling towards it. The 3D view takes over when it is ready.
export function backdrop(cv) {
  const g = cv.getContext('2d'); let on = true, W = 0, H = 0, d = 1; const N = 420, P = Array.from({ length: N }, (_, i) => ({ a: i * 2.39996, r: (i * 0.618034) % 1, s: 0.4 + ((i * 0.37) % 1) * 1.1, big: i % 37 === 0 }));
  const size = () => { d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); };
  const loop = n => {
    if (!on) return; requestAnimationFrame(loop); if (document.hidden) return; if (cv.clientWidth !== W || cv.clientHeight !== H) size(); if (!W) return; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#030406'; g.fillRect(0, 0, W, H); const cx = W * 0.68, cy = H * 0.47, R = W * 0.62, T = n / 1000;
    const L = g.createRadialGradient(cx, cy, 0, cx, cy, H * 0.62); L.addColorStop(0, 'rgba(255,206,160,1)'); L.addColorStop(0.012, 'rgba(255,150,84,.95)'); L.addColorStop(0.05, 'rgba(232,82,34,.4)'); L.addColorStop(0.3, 'rgba(120,34,14,.13)'); L.addColorStop(1, 'rgba(60,14,8,0)'); g.fillStyle = L; g.fillRect(0, 0, W, H);
    for (const p of P) { const u = 1 - ((T * 0.006 + 1 - p.r) % 1), r = R * Math.pow(u, 0.8), a = p.a + 0.25 * (1 - u), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.56, I = Math.min(1, 0.16 + 26 / (r + 20)) * Math.min(1, (1 - u) * 8) * Math.min(1, u * 20); g.strokeStyle = g.fillStyle = `rgba(${p.big ? '190,206,240' : '240,150,110'},${I})`; if (p.big) { g.beginPath(); g.arc(x, y, 1.6 + 1.5 * p.s, 0, 7); g.fill(); } else { const k = 2 + 90 / (r + 30); g.lineWidth = p.s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * 0.56); g.stroke(); } }
  }; size(); requestAnimationFrame(loop); return { stop() { on = false; } };
}
