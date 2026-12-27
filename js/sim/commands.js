// Orders of the players: what is legal, what it costs, and what it does when its light arrives.
import { UNITS, ROSTER, THEN, ACTS, WINCH, FLING, ECON, LEAVE, LAMP, FLAG, SCREEN, THROW, LIGHT, MIND, D, S } from './data.js';
import { squadOf, starOf, near, emit, costOf, linesOf, idiv, dist } from './core.js';
import { etaTo, sendOrder, eyeOf } from './light.js';
import { lineCount, sentTo, letGo } from './stars.js';
import { think, drop } from './slow.js';
import { launch } from './throw.js';
import { capOf } from './view.js';

const no = (reason, more) => ({ ok: false, reason, ...more });
const num = (...v) => v.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6);
const ONLY = { move: 'man', retreat: 'man', ability: 'man', flag: 'man', ignite: 'man', will: 'slow', unwill: 'slow', launch: 'fall' };
const mine = (g, p, id) => { const s = squadOf(g, id); return s && (s.p === p || s.lent === p) && (!s.dead || g.players[p].know.squads[id]) ? s : null; };
const reachOf = (f) => (f === 'man' ? 1e9 : f === 'slow' ? MIND.link : WINCH.near); // the Slow and the Falling pull only what they stand at
function guardFor(g, p, c) { // which squad goes to that star
  const w = starOf(g, c.star); if (c.squad) return mine(g, p, c.squad);
  let best = null, bs = Infinity; const reach = reachOf(g.players[p].faction);
  for (const s of g.squads) if (s.p === p && !s.dead && !s.fly && !s.star && !(s.ord && s.ord.type === 'winch') && s.unit !== 'flagship' && !s.ai) { const r = dist(s.x, s.y, w.x, w.y), d = r - (s.unit === 'tug' ? D(6) : 0); if (d < bs && r <= reach) { bs = d; best = s; } }
  return best;
}
export function canDo(g, p, c) {
  const pl = g.players[p]; if (!pl || !c || pl.gone) return no('off');
  const M = g.mission; if (M && M.deny[c.type]) return no('off');
  const s = c.squad ? squadOf(g, c.squad) : null, lent = s && s.lent === p;
  if (ONLY[c.type] && pl.faction !== ONLY[c.type] && !lent && !(M && M.may[c.type])) return no('faction');
  if (c.squad && !s) return no('noSquad'); if (s && s.p !== p && !lent) return no('notYours');
  if (s && s.dead && !g.players[p].know.squads[s.id]) return no('dead'); // a death nobody has heard of yet is not told by a refusal
  if (s && (s.ai || s.asleep)) return no('off');
  switch (c.type) {
    case 'buy': {
      const U = UNITS[c.unit]; if (!g.opt.buy || !U || !(ROSTER[pl.faction].includes(c.unit) || (c.unit === 'flagship' && pl.faction === 'man'))) return no('off');
      if (c.unit === 'flagship' && (g.squads.some((q) => q.p === p && !q.dead && q.unit === 'flagship') || pl.queue.some((q) => q.unit === 'flagship'))) return no('busy');
      if (pl.queue.length >= ECON.queue) return no('queue'); if (c.unit !== 'flagship' && costOf(g, p) + U.cost > capOf(pl)) return no('cap', { cost: U.cost });
      return pl.money < U.cost * 100 ? no('money', { cost: U.cost }) : { ok: true, cost: U.cost };
    }
    case 'cancel': return pl.queue[c.i || 0] ? { ok: true } : no('noTarget');
    case 'winch': {
      if (!g.opt.winch) return no('off'); const w = starOf(g, c.star); if (!w || pl.know.in[w.id]) return no('noTarget'); // only what he knows; the squad may find the place empty
      if ((w.by === p && w.sq) || sentTo(g, p).has(w.id)) return no('busy'); if (lineCount(g, p) >= linesOf(pl)) return no('lines');
      const cost = w.by === p || (w.roped && w.by < 0) ? 0 : WINCH.cost * w.mass; if (pl.money < cost * 100) return no('money', { cost });
      const q = guardFor(g, p, c); if (!q || q.unit === 'flagship') return no('noSquad'); if (!near(q, w, reachOf(pl.faction))) return no('tooFar');
      return q.fly ? no('busy') : { ok: true, cost, eta: etaTo(g, p, q), squad: q.id };
    }
    case 'fling': { const q = pl.pulled.find((z) => z.id === c.star); if (!q || !num(c.x, c.y)) return no('noTarget'); if (q.at) return no('busy'); const cost = FLING.cost * q.mass; return pl.money < cost * 100 ? no('money', { cost }) : { ok: true, cost }; }
    case 'unfling': return pl.pulled.some((z) => z.id === c.star && z.at) ? { ok: true } : no('noTarget');
    case 'leave': return c.on === false ? (pl.leaveAt ? { ok: true } : no('off')) : pl.leaveAt ? no('busy') : g.opt.leave === false ? no('off') : g.tick < LEAVE.from ? no('early') : { ok: true };
    case 'ceasefire': return { ok: true };
    case 'answer': return M ? { ok: true } : no('off');
    case 'move': if (!num(c.x, c.y) || (c.then && !THEN.includes(c.then))) return no('noTarget'); if (c.squads) return c.squads.some((id) => mine(g, p, id)) ? { ok: true } : no('noSquad'); return s ? { ok: true, eta: etaTo(g, p, s) } : no('noSquad');
    case 'retreat': return s ? { ok: true, eta: etaTo(g, p, s) } : no('noSquad');
    case 'ability': return !s || s.unit !== 'frigate' ? no('noTarget') : s.abAt > g.tick ? no('cooldown') : { ok: true, eta: etaTo(g, p, s) };
    case 'flag': { const f = pl.flag; if (f.at) return no('busy'); if (!c.squad) return f.sq ? { ok: true } : no('busy'); return f.sq === c.squad ? no('busy') : { ok: true, eta: FLAG.board }; }
    case 'ignite': if (!num(c.x, c.y)) return no('noTarget'); if (pl.lampAt > g.tick) return no('cooldown'); return pl.pulled.filter((q) => q.kind === 'iron' && !q.at).length < LAMP.need ? no('light') : { ok: true };
    case 'will': if (!num(c.x, c.y, c.r) || !ACTS.includes(c.act) || c.r <= 0) return no('noTarget'); if (pl.will) return no('thinking'); return g.squads.some((q) => q.p === p && !q.dead && near(q, c, c.r)) ? { ok: true, eta: Math.ceil(2 * c.r / LIGHT) } : no('noSquad');
    case 'unwill': return pl.will ? { ok: true } : no('off');
    case 'launch': {
      if (!s) return no('noSquad'); if (!num(c.vx, c.vy, c.ticks)) return no('noTarget'); if (s.fly || g.flights.some((f) => f.sq === s.id)) return no('busy'); if ((s.landAt || -999) + THROW.rest > g.tick) return no('cooldown');
      if (Math.sqrt(c.vx * c.vx + c.vy * c.vy) / 16 > THROW.max * 1.4 || c.ticks < THROW.minTicks || c.ticks > THROW.maxTicks) return no('tooFar'); return { ok: true, eta: etaTo(g, p, s) };
    }
    default: return no('off');
  }
}
export function apply(g, p, c, free = false) { // free = by a mission: at once, no light, no cost
  const pl = g.players[p], r = free ? { ok: true } : canDo(g, p, c);
  if (!r.ok) { emit(g, 'rejected', { cmd: c.type, reason: r.reason, squad: c.squad || 0 }, p); return false; }
  const t = g.tick; if (!free) pl.orders++;
  switch (c.type) {
    case 'buy': pl.money -= UNITS[c.unit].cost * 100; pl.queue.push({ unit: c.unit, at: 0, paid: UNITS[c.unit].cost * 100 }); break;
    case 'cancel': { const [q] = pl.queue.splice(c.i || 0, 1); if (q) pl.money += q.paid; break; }
    case 'fling': { const q = pl.pulled.find((z) => z.id === c.star), h = g.cores[p]; if (!q) break; if (!free) pl.money -= FLING.cost * q.mass * 100; q.at = t + FLING.time; q.tx = Math.round(c.x); q.ty = Math.round(c.y); emit(g, 'flingStart', { star: q.id, owner: p, x: h.x, y: h.y, tx: q.tx, ty: q.ty }, 'all'); break; }
    case 'unfling': { const q = pl.pulled.find((z) => z.id === c.star); if (q) { q.at = 0; pl.money += FLING.cost * q.mass * 100; } break; }
    case 'leave': { const h = g.cores[p]; pl.leaveAt = c.on === false ? 0 : t + LEAVE.time; emit(g, pl.leaveAt ? 'leaveStart' : 'leaveStop', { owner: p, x: h.x, y: h.y }, 'all'); break; }
    case 'ceasefire': pl.ceasefire = c.on !== false; break;
    case 'answer': g.mission.flags[c.id] = 1; if (g.mission.ask) { g.mission.flags[g.mission.ask.id] = c.id; g.mission.ask = null; } emit(g, 'answered', { id: c.id }, p); break;
    case 'flag': pl.flag.to = c.squad || -1; pl.flag.at = t + FLAG.board; emit(g, 'flagMoving', { squad: c.squad || null, at: pl.flag.at }, p); break;
    case 'ignite': {
      if (!free) for (const q of pl.pulled.filter((z) => z.kind === 'iron' && !z.at).slice(0, LAMP.need)) { pl.pulled = pl.pulled.filter((z) => z !== q); g.base += q.mass; } // burnt, but the mass is still there
      pl.lampAt = t + LAMP.cd; const at = t + S(3), z = { id: ++g.seq, kind: 'lamp', x: Math.round(c.x), y: Math.round(c.y), r: LAMP.r, t0: at, t1: at + LAMP.time, owner: p }; g.zones.push(z); emit(g, 'lampOn', { owner: p, x: z.x, y: z.y }, 'all'); break;
    }
    case 'will': think(g, p, { act: c.act, x: Math.round(c.x), y: Math.round(c.y), r: Math.round(c.r), tx: Math.round(c.tx === undefined ? c.x : c.tx), ty: Math.round(c.ty === undefined ? c.y : c.ty) }); break;
    case 'unwill': drop(g, p); break;
    case 'winch': { const s = guardFor(g, p, c); if (!s) break; if (free) { deliver(g, s, { type: 'winch', star: c.star }); s.gratis = true; } else sendOrder(g, s, { type: 'winch', star: c.star }, p); break; }
    case 'move': {
      const L = c.squads ? c.squads.map((id) => mine(g, p, id)).filter((q) => q && !q.ai) : [squadOf(g, c.squad)]; let mx = 0, my = 0; for (const q of L) { mx += q.x; my += q.y; } mx = idiv(mx, L.length); my = idiv(my, L.length);
      const cl = (v) => (L.length > 1 ? Math.max(-D(3), Math.min(D(3), v)) : 0);
      for (const q of L) { const cmd = { type: 'move', x: Math.round(c.x + cl(q.x - mx)), y: Math.round(c.y + cl(q.y - my)), then: c.then || q.then }; if (free) deliver(g, q, cmd); else sendOrder(g, q, cmd, p); } break;
    }
    case 'retreat': case 'ability': case 'launch': { const s = squadOf(g, c.squad); if (free) deliver(g, s, c); else sendOrder(g, s, { ...c }, p); break; }
    default:
  }
  return true;
}
export function deliver(g, s, c) { // the light has arrived
  if (c.type !== 'ability') { const w = s.star && starOf(g, s.star); if (w && w.sq === s.id && c.star !== w.id) letGo(g, w, 'ordered'); s.star = 0; s.trig = 0; s.home = { x: s.x, y: s.y }; }
  if (c.type === 'move') { s.ord = { type: 'go', x: c.x, y: c.y }; s.then = c.then || s.then; s.pinned = false; }
  if (c.type === 'retreat') { const e = eyeOf(g, s.p), h = e.squad && e.squad !== s.id ? e : g.cores[s.p] || e; s.ord = { type: 'back', x: h.x + (s.id % 3 - 1) * 300, y: h.y + (s.id % 2 ? 300 : -300) }; }
  if (c.type === 'ability') { s.screen = g.tick + SCREEN.time; s.abAt = g.tick + SCREEN.cd; emit(g, 'screen', { squad: s.id, owner: s.p, x: s.x, y: s.y }); }
  if (c.type === 'winch') { s.ord = { type: 'winch', star: c.star, x: s.x, y: s.y }; s.star = c.star; }
  if (c.type === 'launch') launch(g, s, c);
}
