// A scripted newcomer: one tap every five to eight seconds, does the plain thing with whoever has nothing to do,
// forgets half of what it could use. Only to see whether level 1 can be beaten; no person has been measured.
import * as SIM from '../js/sim/index.js';
import { ROSTER, THROW, UNITS, WINCH } from '../js/sim/data.js';
const C = 256, d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export function newcomer(f, seed) {
  let k = (seed * 7919 + 1) >>> 0, next = 60; const r = () => { k = (Math.imul(k, 1103515245) + 12345) >>> 0; return (k >>> 8) / 16777216; };
  return { persona: 'newcomer', think(v) {
    if (v.tick < next || v.result) return []; next = v.tick + 100 + Math.floor(r() * 60);
    const late = v.tick > 4800; // by now it has understood what it is all about: the star over there
    const me = v.me, p = me.id, mine = v.squads.filter((s) => s.owner === p && s.hp > 0), home = v.cores.find((c) => c.owner === p), foe = v.cores.filter((c) => c.owner !== p && !c.out).sort((a, b) => d2(a, home) - d2(b, home))[0], foes = v.squads.filter((s) => s.owner !== p && s.visible !== false);
    const units = (ROSTER && ROSTER[f] || []).filter((u) => u !== 'flagship' && me.used + UNITS[u].cost <= me.cap); if (units.length && me.money >= 110 && r() < 0.6 && me.queue.length < 1) return [{ type: 'buy', unit: units[Math.floor(r() * units.length)] }];
    const reach = f === 'fall' ? WINCH.creep : f === 'slow' ? WINCH.reach : 1e9, hand = mine.filter((s) => !s.star && s.unit !== 'flagship' && s.state !== 'fly'), all = v.stars.filter((s) => s.state === 'free'), free = all.filter((w) => hand.some((s) => d2(s, w) < reach * reach)).sort((a, b) => d2(a, home) - d2(b, home)); if (free.length && me.lines.used < me.lines.max && me.money >= free[0].mass * 10 && r() < (late ? 0.25 : 0.5)) return [{ type: 'winch', star: free[Math.floor(r() * Math.min(2, free.length))].id }];
    const idle = mine.filter((s) => s.state !== 'winch' && s.state !== 'fight' && s.state !== 'fly' && s.state !== 'hook' && !s.order); if (!idle.length || !foe) return [];
    if (f === 'fall' && me.lines.used < me.lines.max && all.length && r() < (late ? 0.2 : 0.5)) { const q = idle[Math.floor(r() * idle.length)], w = all.slice().sort((a, b) => d2(a, q) - d2(b, q))[0], a = d2(w, q) > (5 * C) ** 2 && SIM.aim && SIM.aim(v, { squad: q.id, x: w.x + Math.round((r() - 0.5) * 3 * C), y: w.y + Math.round((r() - 0.5) * 3 * C), speed: 80 }); if (a) return [{ type: 'launch', squad: q.id, vx: a.vx, vy: a.vy, ticks: a.ticks }]; } // it throws one to the next star
    const danger = foes.filter((s) => d2(s, home) < (13 * C) ** 2)[0]; let at = danger || (v.tick > 3000 ? foe : foes[0]) || null; const go = late && r() < 0.6; if (!at) return [];
    if (go) at = foe; const x = Math.round(at.x), y = Math.round(at.y);
    if (f === 'slow') { let cx = 0, cy = 0; for (const s of mine) { cx += s.x; cy += s.y; } cx /= mine.length; cy /= mine.length; if (me.will) return []; return [{ type: 'will', x: Math.round(cx), y: Math.round(cy), r: Math.round(late ? Math.min(30 * C, Math.sqrt(Math.max(...mine.map((q) => d2(q, { x: cx, y: cy })))) + 2 * C) : 14 * C), act: r() < 0.25 && foes.length ? 'strike' : 'go', tx: x, ty: y }]; }
    if (f === 'man' && idle.length > 3 && r() < 0.5) return [{ type: 'move', squads: idle.map((q) => q.id), x, y }]; // the button All is on the screen
    const s = idle[Math.floor(r() * idle.length)];
    if (f === 'fall') { // two or three of them to the same place, roughly together
      const speed = Math.round(((THROW && THROW.min) || 51) * 1.4), out = []; for (const q of idle.slice().sort((a, b) => d2(a, at) - d2(b, at)).slice(0, r() < 0.6 ? 3 : 1)) { const far = Math.sqrt(d2(q, at)), k = Math.min(1, ((THROW.reach || 1e9) * 0.95) / Math.max(1, far)), a = SIM.aim && SIM.aim(v, { squad: q.id, x: Math.round(q.x + (x - q.x) * k + (r() - 0.5) * 5 * C), y: Math.round(q.y + (y - q.y) * k + (r() - 0.5) * 5 * C), speed }); if (a) out.push({ type: 'launch', squad: q.id, vx: a.vx, vy: a.vy, ticks: a.ticks }); }
      return out; }
    return [{ type: 'move', squad: s.id, x, y }];
  } };
}
