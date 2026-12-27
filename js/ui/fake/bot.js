// Stand-in opponent, used only while js/bot is missing: claims wells, buys, walks at things. Not a rival, just something to shoot at.
import { ROSTER, UNITS } from '../../sim/data.js';
const C = 256, d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export function createBot({ faction, seed = 1 }) {
  let k = seed >>> 0; const next = () => { const last = k; k = (k * 1103515245 + 12345) >>> 0; return last; };
  return { think(v) {
    if (v.tick % 40 !== 20) return []; const out = [], me = v.me.id, mine = v.squads.filter(s => s.owner === me && !s.inTransport && !s.courier && (s.linked || next() % 6 === 0)), foes = v.squads.filter(s => s.owner !== me && s.visible);
    if (v.tick % 400 === 20) out.push({ type: 'priority', lane: ['army', 'expand', 'army', 'tech'][next() % 4] });
    if (mine.length < 5 && !v.me.queue.some(q => q.lane === 'army')) { const R = ROSTER[faction]; out.push({ type: 'buy', unit: R[next() % R.length] }); }
    const free = v.structures.filter(s => s.kind === 'well' && s.owner < 0);
    for (const s of mine) {
      if (s.hp * 3 < s.hpMax && s.state !== 'retreat') { out.push({ type: 'retreat', squad: s.id }); continue; }
      const near = foes.find(f => d2(f, s) < (9 * C) ** 2);
      if (near && s.cd === 0 && s.state === 'fight') out.push({ type: 'ability', squad: s.id, x: near.x, y: near.y });
      const w = free.find(q => d2(q, s) < (5 * C) ** 2); if (w && !v.me.queue.some(q => q.well === w.id)) out.push({ type: 'claim', well: w.id });
      if (s.order || s.state === 'fight') continue;
      const goals = [...free, ...v.structures.filter(q => q.owner >= 0 && q.owner !== me && (q.kind !== 'core' || v.tick > 6000)), ...v.structures.filter(q => q.kind === 'gate' && q.owner !== me)]; if (!goals.length) continue;
      const near3 = goals.sort((a, b) => d2(a, s) - d2(b, s) || a.id - b.id).slice(0, 3), g = near3[next() % near3.length];
      out.push({ type: 'move', squad: s.id, path: [{ x: g.x, y: g.y }], mode: 'attack' });
    }
    return out;
  } };
}
export { UNITS };
