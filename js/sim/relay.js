// A throw that is too long for one leap: a stop on the way, and on to the target as soon as that is allowed again.
// Nothing here is quicker or knows more than a hand: it looks only at view(), and what it sends are ordinary throws, one at a time, when canDo would take them.
import { THROW, RELAY, LAMP, D, S } from './data.js';
import { squadOf, dist, emit, dropRelay } from './core.js';
import { delay } from './light.js';
import { aim, trace, SPOT } from './throw.js';
import { view } from './view.js';

const far = (a, b) => dist(a.x, a.y, b.x, b.y);
// places to come down between s and the target, the best first. taken = stops that others of the group have chosen
function stops(v, s, to, taken) {
  const R = THROW.reach - RELAY.spare, d = Math.max(1, far(s, to)), ux = (to.x - s.x) / d, uy = (to.y - s.y) / d, one = d <= 2 * R, lo = one ? Math.max(D(6), d - R) : R * 0.9, hi = one ? Math.min(R, d - D(6)) : R * 0.97, out = [], me = v.players[v.me.id];
  const foes = v.squads.filter((q) => q.owner !== v.me.id && q.state !== 'fly' && (q.owner === 3 || v.players[q.owner].team !== me.team)), homes = v.cores.filter((c) => c.owner !== v.me.id && v.players[c.owner].team !== me.team);
  for (let i = 0; i <= 8; i++) for (const side of [0, 3, -3, 6, -6, 9, -9, 12, -12, 16, -16]) {
    const a = lo + (hi - lo) * i / 8, b = D(side), q = { x: Math.round(s.x + ux * a - uy * b), y: Math.round(s.y + uy * a + ux * b) }, one_ = far(s, q), two = far(q, to), mid = dist(q.x, q.y, 0, 0);
    if (one_ > R || (one && two > R) || one_ < D(4) || mid < D(3) || mid > v.field.r * 0.95) continue;
    if (v.stars.some((w) => (w.state === 'falling' ? dist(q.x, q.y, w.tx, w.ty) < RELAY.fall : (w.state === 'free' || w.state === 'winched') && far(q, w) < RELAY.star))) continue; // never on a star, nor where one is coming down
    let cost = one_ + two - d + Math.abs(one_ - two) / 8; const shy = (o, r, k) => { const z = far(q, o); if (z < r) cost += (r - z) * k; };
    for (const e of foes) shy(e, RELAY.foe, 2); for (const c of homes) shy(c, RELAY.core, 2); for (const o of taken) shy(o, RELAY.apart, 2); if (mid < LAMP.near) cost += D(4); // under the lamp everybody would see it stand
    out.push({ ...q, cost, n: out.length });
  }
  return out.sort((a, b) => a.cost - b.cost || a.n - b.n);
}
// how one squad gets to (x, y): directly, or by a stop. Times are ticks of landing, the second one as far as it can be known now
function plan(v, id, to, taken = []) {
  const s = v.squads.find((q) => q.id === id); if (!s) return null; const eta = s.eta || 0, t = v.tick;
  if (far(s, to) <= THROW.reach) { const a = aim(v, { squad: id, x: to.x, y: to.y, speed: THROW.max }); return a && { squad: id, stop: null, leg: a, eta, land1: t + 1 + (s.cd || 0) + eta + a.ticks, land2: 0, go: t }; }
  for (const q of stops(v, s, to, taken).slice(0, 8)) {
    const a = aim(v, { squad: id, x: q.x, y: q.y, speed: THROW.max }); if (!a) continue;
    const land1 = t + 1 + (s.cd || 0) + eta + a.ticks, light = delay(v.eye, q), go = land1 + Math.max(light, v.me.pledge.road === 'again' ? 0 : THROW.rest), w = { ...v, squads: [{ id, x: q.x, y: q.y, age: 0, eta: go + light - t }] }; // he sees it down, sends the order, the order arrives
    if (far(q, to) > THROW.reach) return { squad: id, stop: { x: q.x, y: q.y }, leg: a, eta, land1, land2: go + light + Math.round(far(q, to) / THROW.max), go };
    const b = aim(w, { squad: id, x: to.x, y: to.y, speed: THROW.max }); if (b) return { squad: id, stop: { x: q.x, y: q.y }, leg: a, eta, land1, land2: go + light + 1 + b.ticks, go, next: [w, { squad: id, ...b }] };
  }
  return null;
}
// for the hand on the glass, before the order: the same reckoning. -> [{squad, stop: {x, y} | null, land1, land2 (0 = one throw), path1, path2}] or null
export function relay(v, c) {
  const L = [], taken = []; for (const id of c.squads || [c.squad]) { const q = plan(v, id, c, taken); if (!q) continue; if (q.stop) taken.push(q.stop); L.push(q); } if (!L.length) return null;
  const all = Math.max(...L.map((q) => q.land2 || q.land1)); return L.map((q) => { const p = trace(v, { squad: q.squad, ...q.leg }), z = q.next && trace(...q.next); return { squad: q.squad, stop: q.stop, land1: q.stop ? q.land1 : all, land2: q.stop ? all : 0, path1: p ? p.path : [], path2: z ? z.path : [] }; });
}
export const rested = (pl, q, s, t) => (q.landAt || -999) + THROW.rest <= t || (pl.know.road === 'again' && (s.againAt || 0) <= t);
export const casting = (pl, id) => pl.rings.some((r) => r.squad === id && r.kind === 'launch'); // a throw is on its way to it. Any other order under way arrives first and is overruled by a newer one
const free = (g, pl, id) => { const q = pl.know.squads[id], s = squadOf(g, id); return !!q && !!s && q.st !== 'fly' && !casting(pl, id) && rested(pl, q, s, g.tick); };
export function setRelay(g, pl, ids, c) { // the order is taken: from here on `updateRelays` sees to it
  const t = g.tick, was = new Map(pl.relays.flatMap((r) => r.sq.map((q) => [q.id, q]))), sq = ids.map((id) => { const o = was.get(id); return { id, out: o ? o.out : 0, key: o ? o.key : -1, limit: o ? o.limit : 0, stop: false, x: 0, y: 0, land1: 0, land2: 0, last: false, miss: 0 }; });
  dropRelay(pl, ids); const wait = Math.max(0, ...ids.map((id) => (free(g, pl, id) ? 0 : pl.know.squads[id].st === 'fly' ? THROW.maxTicks + THROW.rest : THROW.rest)));
  pl.relays.push({ x: Math.round(c.x), y: Math.round(c.y), t0: t, until: t + wait + RELAY.wait, of: ids.length, down: [], sq });
}
export function updateRelays(g) { // at the end of a tick, for the next one: exactly when a hand could act on what is seen
  for (const pl of g.players) {
    if (!pl.relays.length && !pl.late.length) continue; const p = pl.i, t = g.tick, K = pl.know.squads; if (pl.gone || pl.know.out[p]) { pl.relays = []; pl.auto = []; pl.late = []; continue; }
    for (const id of pl.late) if (pl.casts[id] && K[id] && squadOf(g, id)) { dropRelay(pl, [id]); setRelay(g, pl, [id], pl.casts[id]); } pl.late = []; // the throw came too late, the squad had already thrown itself (home, to the rally point): the order still holds, from where it comes down
    let v = null; const V = () => v || (v = view(g, p)), send = (q, a, eta, later) => { pl.auto.push({ type: 'launch', squad: q.id, vx: a.vx, vy: a.vy, ticks: a.ticks, later }); q.out = t + 1; q.key = K[q.id].landAt === undefined ? -1 : K[q.id].landAt; q.limit = t + 2 * eta + S(3); q.miss = 0; };
    const fail = (r, q) => { if (++q.miss < 20) return; r.sq = r.sq.filter((z) => z !== q); emit(g, 'rejected', { cmd: 'launch', reason: 'tooFar', squad: q.id }, p); };
    for (const r of pl.relays) {
      r.sq = r.sq.filter((q) => { const k = K[q.id], s = squadOf(g, q.id); if (!k || !s || (k.p !== p && s.lent !== p)) return false;
        if (q.out && k.st !== 'fly') { const at = k.landAt === undefined ? -1 : k.landAt; if (at !== q.key) { if (q.last) { r.down.push({ id: q.id, t: at }); return false; } q.out = 0; } else if (t > q.limit) { q.out = 0; q.last = false; } } else if (q.out && k.fly) { q.limit = t + S(3); if (q.last) q.land2 = k.fly.t1; else q.land1 = k.fly.t1; }
        return q.out || k.st === 'fly' || dist(k.x, k.y, r.x, r.y) >= SPOT; }); // it is there already
      if (!r.sq.length && r.down.length) { const T = r.down.map((q) => q.t); emit(g, 'relayIn', { squads: r.down.map((q) => q.id), n: r.down.length, of: r.of, spread: Math.max(...T) - Math.min(...T), x: r.x, y: r.y }, p); continue; }
      const open = r.sq.filter((q) => !q.last), ready = open.filter((q) => !q.out && free(g, pl, q.id)); if (!ready.length) continue;
      const long = ready.filter((q) => far(K[q.id], r) > THROW.reach), taken = open.filter((q) => q.stop).map((q) => ({ x: q.x, y: q.y }));
      for (const q of long) { const a = plan(V(), q.id, r, taken); if (!a || !a.stop) { fail(r, q); continue; } taken.push(a.stop); const later = q.stop; Object.assign(q, { stop: true, x: a.stop.x, y: a.stop.y, land1: a.land1, land2: a.land2 }); r.until = Math.min(r.t0 + RELAY.most, Math.max(r.until, a.go + RELAY.wait)); send(q, a.leg, a.eta, later); }
      const L = ready.filter((q) => !long.includes(q)); if (!L.length || (t < r.until && L.length < open.length)) continue; // the last leg: together, but nobody waits for ever
      const A = L.map((q) => [q, plan(V(), q.id, r)]).filter(([q, a]) => { if (!a) fail(r, q); return a; }), T = Math.max(...A.map(([, a]) => a.eta + a.leg.ticks));
      for (const [q, a] of A) { const n = T - a.eta, b = (n !== a.leg.ticks && n <= THROW.maxTicks && aim(V(), { squad: q.id, x: r.x, y: r.y, ticks: n })) || a.leg; q.last = true; if (q.stop) q.land2 = t + 1 + a.eta + b.ticks; else q.land1 = t + 1 + a.eta + b.ticks; send(q, b, a.eta, q.stop); }
    }
    pl.relays = pl.relays.filter((r) => r.sq.length);
  }
}
// what its owner sees of it, and he alone
export const relaysView = (pl) => pl.relays.flatMap((r) => { const all = Math.max(...r.sq.map((q) => q.land2)); return r.sq.map((q) => ({ squad: q.id, x: r.x, y: r.y, stop: q.stop ? { x: q.x, y: q.y } : null, leg: q.stop && q.last ? 2 : 1, on: !!q.out, land1: q.land1, land2: q.stop ? (q.last ? q.land2 : all) : 0 })); });
