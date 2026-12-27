// Out of contact, and one beacon would bring them back: find where it has to stand. Pure reading, a few hundred cheap questions twice a second.
const C = 256;
export function beaconOffer(s) {
  const O = s.game.options || {}, D = s.data, v = s.view; if (O.link === false || !D.LINK || !D.LINK.radius) return null;
  const lost = s.mine().filter(q => !q.linked && !q.asleep); if (!lost.length) return null; const at = q => q.lastSeen || q;
  if ((Array.isArray(v.me.queue) && v.me.queue.some(q => q.type === 'buildRelay')) || v.structures.some(k => k.kind === 'relay' && k.owner === s.me && k.state === 'building')) return null;
  const base = (D.LINK.radius[s.faction] || {}).relay || 10 * C, pct = s.faction === 'ebb' ? (v.tide.phase === 'flood' ? D.LINK.flood : D.LINK.ebb) / 100 : 1, R = base * pct * 0.9, near = v.structures.filter(k => k.owner === s.me && k.linked !== false); if (!near.length) return null;
  const cand = new Map(), n = Math.ceil(R / (2 * C));
  for (const q of lost) { const p = at(q); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = Math.round(p.x / (2 * C) + i) * 2 * C, y = Math.round(p.y / (2 * C) + j) * 2 * C, k = x + ',' + y; if (cand.has(k) || Math.hypot(x - p.x, y - p.y) > R) continue; const got = lost.filter(o => Math.hypot(at(o).x - x, at(o).y - y) <= R).length, d = Math.min(...near.map(b => Math.hypot(b.x - x, b.y - y))); cand.set(k, { x, y, got, score: got * 1000 - d / C, squad: q.id }); } }
  for (const c of [...cand.values()].sort((a, b) => b.score - a.score).slice(0, 160)) { const r = s.can({ type: 'buildRelay', x: c.x, y: c.y }); if (r.ok) return { ...c, queued: !!r.queued }; }
  // no place on the edge does it: let one of them plant it where it stands, if that joins the net
  for (const q of lost) { const r = s.can({ type: 'buildRelay', squad: q.id }); if (r.ok && r.joins) return { x: r.x, y: r.y, plant: q.id, squad: q.id, got: 1, queued: false }; }
  return null;
}
