// The deck without its art: dark metal, a bright edge, sunk slots. It keeps the game whole when deck.js or its pictures are missing, and shows whether the places are right.
const COL = { man: '#ffb867', slow: '#3fd6a0', fall: '#8f86ff' };
export function createDeck(cv) {
  const g = cv.getContext('2d'); let L = null, col = '', d = 1, last = '';
  const box = (q, r = 5) => { g.beginPath(); g.roundRect(q.x + 0.5, q.y + 0.5, q.w - 1, q.h - 1, r); };
  function paint(S) {
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, L.W, L.H); g.beginPath(); g.moveTo(0, L.H); for (let x = 0; x <= L.W; x += 6) g.lineTo(x, L.lip(x)); g.lineTo(L.W, L.lip(L.W)); g.lineTo(L.W, L.H); g.closePath(); const G = g.createLinearGradient(0, L.H - L.hs, 0, L.H); G.addColorStop(0, '#2b3038'); G.addColorStop(1, '#14171c'); g.fillStyle = G; g.fill();
    g.beginPath(); for (let x = 0; x <= L.W; x += 6) g.lineTo(x, L.lip(x) + 1); g.lineWidth = 3; g.strokeStyle = '#6a727e'; g.stroke();
    for (const q of L.slots) { const s = S[q.id] || {}; if (q.kind === 'dial' || (!s.there && (q.loose || /^foe|sum/.test(q.id)))) continue; const key = q.kind === 'key'; box(q); const lit = s.sel || (s.on && q.id[0] !== 'u'); g.fillStyle = lit ? col : key && s.there ? (s.down ? '#1b1f26' : '#363c46') : '#07090c'; g.globalAlpha = s.sel ? 0.45 : 1; g.fill(); g.globalAlpha = 1; g.lineWidth = s.sel ? 2 : 1; g.strokeStyle = s.sel ? '#fff' : s.on ? col : s.there ? '#59616e' : '#2a2f37'; g.stroke(); }
  }
  return { ready: Promise.resolve(), place(l, o) { L = l; d = o.dpr || 1; col = COL[o.faction]; cv.width = Math.round(L.W * d); cv.height = Math.round(L.H * d); last = ''; }, state(S) { const k = JSON.stringify(S); if (!L || k === last) return; last = k; paint(S); }, clear() { last = ''; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); } };
}
