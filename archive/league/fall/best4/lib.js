// The Falling, shared hands of the five ways. Sees view() only (through Mind). One hammer = ONE order: launch {squads, x, y}, as a person marks a group and drags.
// 34 orders a minute refill, 6 in hand: never more than 40 in any 60 s. 8 ticks from thought to order.
import { Mind, DATA, U, C, dist, near, mid, toward, worth, sec, clamp } from './env.js';
export { DATA, U, C, dist, near, mid, toward, worth, sec, clamp };
export const APM = 34, sum = (l) => l.reduce((a, s) => a + worth(s), 0);
const T = DATA.THROW, REACH = T.reach / C;
export function make(name, P, plan) {
  return (o = {}) => {
    const m = new Mind({ ...o, faction: 'fall', level: 4, persona: 'thief', opening: name, apm: APM });
    m.L = { ...m.L, delay: 8 };
    m.P = { pledge: 14, go: 25, nerve: 0.25, floor: 100, save: 0, quota: 99, trust: 0.4, bold: 1, from: 60, spite: 0, steal: 1, stand: 0.55, ...P }; m.runs = false; m.free = false; m.gone = new Map(); m.no.add('hand'); m.no.add('pledge'); // a pledged star can never be thrown out: its pull counts to the end
    const may = m.mayPull.bind(m); m.mayPull = (k, l) => { const T = m.v.tide; if (!T) return m.left > 100 && may(k, l); if (m.P.ammo && m.t > T.from - sec(60)) return m.left > (k * 3 / 0.84) + 26 && (m.me.lines || { used: 0, max: 2 }).used < (m.me.lines || { max: 2 }).max; return may(k, l); }; // without the tide the last pull shall be his. ammo: with it a star that will not be bound in time is still worth a throw
    const run = (q) => { frame(q); plan(q); };
    return { due: (t) => m.due(t), flush: (t) => m.flush(t), think: (v) => m.think(v, run), persona: name, opening: name, style: name, level: 4, faction: 'fall', debug: () => m };
  };
}
// what everybody needs to know each time
export function frame(m) {
  const { t, live, home, me } = m; const under = new Set((me.relays || []).map((q) => q.squad));
  m.down = live.filter((s) => s.state !== 'fly' && t > (m.gone.get(s.id) || 0) && !under.has(s.id));   // on the ground, as far as we know, and not promised to a throw
  m.hale = (s) => s.hp > s.hpMax * (near(s, home, 9) ? 0.75 : 0.45);
  m.idle = m.down.filter((s) => !s.cd && !m.rope(s));                                             // may be thrown now
  m.fit = m.idle.filter((s) => m.hale(s));                                                        // and is worth throwing. Below 30 % `care` throws them home by itself: an order on top of that hits them somewhere else
  m.landed = m.stars.filter((q) => q.land);
}
export const out = (m, l) => { m.idle = m.idle.filter((s) => !l.includes(s)); m.fit = m.fit.filter((s) => !l.includes(s)); m.down = m.down.filter((s) => !l.includes(s)); };
export const flight = (l, to) => Math.max(...l.map((s) => (s.eta || 0) + clamp(dist(s, to) * C / T.max, T.minTicks, T.maxTicks)));
// one order for a group. Over the reach the game itself finds the stop
export function group(m, w, l, to, why) {
  l = l.filter((s) => dist(s, to) > 4.5); // nearer than that the game refuses the hop again and again (tooFar)
   if (!l.length) return false; const t = m.t; // until it is on its way me.relays says who is promised
  const cmd = { type: 'launch', x: Math.round(to.x), y: Math.round(to.y), squads: l.map((s) => s.id) };
  m.want(w, cmd, () => { for (const s of l) { m.gone.set(s.id, t + 16); const j = m.job(s); j.sig = why; j.at = t; j.rope = 0; j.to = to; } }); out(m, l); return true;
}
export const blast = (n) => { let k = 0; for (let i = 0; i < n; i++) k += T.more[Math.min(2, i)] / 100; return k; };
// where one fist does most: what the blow takes from everybody within 2.6 cells. tied = at a rope or a hook. ok(f) = may this one be the target
export function mark(m, l, { ok = () => true, tiedOnly = false, odds = 1.5, least = 60 } = {}) {
  const { t } = m; let b = null, bv = least; if (!l.length) return null; const c = mid(l), my = sum(l);
  const F = [...m.foes.values()].filter((f) => t - f.at < 130 && f.owner !== m.p);
  for (const f of F) {
    const tied = f.state === 'winch' || f.state === 'hook'; if ((tiedOnly && !tied) || !ok(f)) continue; const lead = (g) => (g.state === 'winch' || g.state === 'hook' || g.state === 'fight' ? 0 : Math.min(60, flight(l, f)));
    const at = m.where(f, lead(f)); if (dist(at, c) > REACH) continue; const n = flight(l, at) + 8, ticks = Math.min(T.full, Math.max(...l.map((s) => dist(s, at))) * C / T.max);
    const all = m.foeAt(at, 8, 200); if (all > my * odds) continue;
    const each = 200 * blast(l.length) * Math.max(0.5, ticks / T.full) * 0.8; let k = 0; for (const g of F) { const sure = g.state === 'winch' || g.state === 'hook' ? 1 : g.state === 'fight' ? 0.8 : t - g.still > 60 ? 0.7 : 0.25; if (near(m.where(g, lead(g)), at, 2.6)) k += (U(g.unit).cost || 100) * Math.min(g.hp, each) / g.hpMax * sure; }
    k *= all > my ? 0.7 : 1; k -= n * 0.1; if (k > bv) { bv = k; b = { at, f, all }; }
  }
  return b;
}
// ropes. Whoever stands within the creep of a star takes it; stones first at what fell in by itself: the crew that comes with it is of the kind that hauled it, and counted by heads
export function ropes(m, { reach = 24, lines = 3, throwOne = true, small = true } = {}) {
  const { me, home, t } = m, L = me.lines || { used: 0, max: 2 }, max = Math.min(L.max, lines); let have = L.used, used = have + m.live.filter((s) => m.job(s).sig === 'star' && t - m.job(s).at < 240 && !m.rope(s)).length;
  const open = m.stars.filter((q) => !(q.state === 'winched' && q.by === m.p) && !q.sent && t - (m.asked.get(q.id) || -999) >= 200 && m.mayPull(q.mass, !!q.land)), rank = (q) => (q.land ? 20 : 0) + q.mass;
  for (const q of open.slice().sort((a, b) => rank(b) - rank(a))) {
    if (have >= max) break; const l = m.down.filter((s) => !m.rope(s) && dist(s, q) < 4.5 && s.hp > s.hpMax * 0.2).sort((a, b) => (q.land ? (b.unit === 'stone') - (a.unit === 'stone') : (b.unit === 'anchor') - (a.unit === 'anchor')) || b.hp - a.hp); if (!l.length || m.foeAt(q, 7, 120) > m.ourAt(q, 7) * 1.1) continue;
    m.pull(86, { q, s: l[0] }); out(m, [l[0]]); used++; have++;
  }
  if (!throwOne || used >= max || !m.fit.length) return; let b = null, bv = -1e9;
  for (const q of open) { if (dist(q, home) > reach || (!small && !q.land && q.mass < 4) || m.live.some((s) => near(s, q, 4) || (m.job(s).sig === 'star' && m.job(s).to && near(m.job(s).to, q, 3) && t - m.job(s).at < 240)) || m.foeAt(q, 8, 300) > 40) continue; for (const s of m.fit) { if (s.state === 'fight') continue; const k = q.mass * 3 + (q.land ? 14 : 0) - dist(s, q) * 0.6 - dist(q, home) * 0.3 + (q.land && s.unit === 'stone' ? 6 : 0) + (!q.land && s.unit === 'anchor' ? 3 : 0); if (k > bv) { bv = k; b = { q, s }; } } }
  if (b && dist(b.s, b.q) > 2.2) group(m, 78, [b.s], b.q, 'star');
}
// something hangs on our core or stands at our rope: the whole fist on its head
export function guard(m, r = 10) {
  const l = m.idle.filter((s) => s.hp > s.hpMax * 0.35), b = mark(m, l, { ok: (f) => near(f, m.home, r) || m.stars.some((q) => q.by === m.p && q.state === 'winched' && near(f, q, 6)), odds: 3, least: 30 });
  if (!b) return false; const g = l.filter((s) => s.state !== 'fight' || !near(s, b.at, 6)); return g.length > 1 || m.danger() ? group(m, 88, g.slice(0, 8), b.at, 'guard') : false;
}
export const berth = (m, d = 5) => toward(m.home, { x: 0, y: 0 }, d);
// is there already somebody of ours at that place or on the way
export const covered = (m, x) => m.live.some((s) => near(s, x, 4) || (m.job(s).to && near(m.job(s).to, x, 4) && m.t - m.job(s).at < 200));
// out there and nothing to win: all of them home with one order; there it costs half to be whole again
export function away(m, { bad = 1.25, stay = () => false } = {}) {
  const l = m.idle.filter((s) => !near(s, m.home, 11) && !stay(s) && s.hp > s.hpMax * 0.3); if (!l.length) return false; const go = [];
  for (const s of l) { const f = m.foeAt(s, 8, 140), o = m.ourAt(s, 8); if (f > 40 && f < o * bad && s.hp > s.hpMax * 0.4) continue; if (f <= 40 && m.stars.some((q) => q.by === m.p && q.state === 'winched' && near(q, s, 6))) continue; go.push(s); } // who wins stays, who guards a rope stays
  return go.length > (m.t - (m.lastAway || -999) > 160 ? 0 : 1) ? (m.lastAway = m.t, group(m, 74, go, berth(m), 'home')) : false;
}
// the end: everybody onto his home, hang on, and send after them in threes
export function finish(m, { odds = 1.35, from = 150, least = 3, storm = 0 } = {}) {
  const r = m.rival; if (!r) return false; const w = m.power / Math.max(180, m.foePower(r.owner)), last = m.v.lastStar, T = m.v.tide, must = T ? m.t > T.from - sec(30) && T.mine < T.his - 40 : last && last.owner === m.p && m.left < 80, soft = r.grip < r.gripMax * 0.4 && w > 0.7;
  m.siege = (m.siege ? w > 0.8 || must || soft : m.t > sec(from) && m.power > 350 && (w > odds || must || soft || (storm && m.t > sec(storm) && w > 0.7))) && !(m.home.slip || m.home.grip < m.home.gripMax * 0.35);
  if (!m.siege) return false; const l = m.fit.filter((s) => !near(s, r, 5.5)), there = m.ourAt(r, 8);
  if (l.length >= (there > 150 ? 2 : least) || (must && l.length)) group(m, 90, l.slice(0, 12), toward(r, mid(l), 2.5), 'core');
  return true;
}
// v.lastStar: whoever pulled last loses if both stand. Throw it out again in time, at his home
export function unlast(m, at = 130) {
  const q = m.v.tide ? null : m.v.lastStar, r = m.rival; if (!q || q.owner !== m.p || !r || m.left > at || m.t - m.lastFling < sec(3)) return; const need = q.left || q.mass, P = (m.me.pulled || []).filter((x) => !x.fling && !x.pledged).sort((a, b) => a.mass - b.mass), x = P.find((z) => z.mass >= need) || P[P.length - 1];
  if (x && m.me.money >= x.mass * 10 && !(m.me.pulled || []).some((z) => z.fling)) m.want(91, { type: 'fling', star: x.id, x: Math.round(r.x), y: Math.round(r.y) }, () => { m.lastFling = m.t; });
}
export const stonesFirst = (l) => l.slice().sort((a, b) => (b.unit === 'stone') - (a.unit === 'stone'));
// a star that fell in, nobody seen at it, nobody of ours on the way
export const loose = (m, far, my) => m.landed.filter((x) => x.by !== m.p && !x.sent && !covered(m, x) && m.foeAt(x, 8, 300) < my && dist(x, m.home) < far && m.mayPull(x.mass, true)).sort((a, b) => dist(a, m.home) - dist(b, m.home))[0];
export const calm = (m) => m.fit.filter((s) => s.state !== 'fight' || m.foeAt(s, 7, 100) < 40);
// The last two minutes. A star that lies on the field and is thrown out by us pays for a pull of ours just as well as one from the ring, takes a third of the time, costs nothing and may weigh 16: so whoever is near one throws it out.
export function late(m, from = 130) {
  const { t } = m; if (m.v.tide || m.left > from) return; const L = m.me.lines || { used: 0, max: 2 }; let have = L.used;
  const S = m.landed.filter((q) => !(q.state === 'winched' && q.by === m.p) && !q.sent && t - (m.asked.get(q.id) || -999) > 160).sort((a, b) => b.mass - a.mass);
  for (const q of S) { if (have >= L.max) return; const s = m.down.filter((x) => !m.rope(x) && dist(x, q) < 4.5).sort((a, b) => b.hp - a.hp)[0]; if (!s || m.foeAt(q, 6, 120) > m.ourAt(q, 6)) continue; const k = 60 * C / (Math.sqrt(q.x * q.x + q.y * q.y) || 1);
    m.want(87, { type: 'fling', star: q.id, squad: s.id, x: Math.round(q.x * k), y: Math.round(q.y * k) }, () => { m.asked.set(q.id, t); const j = m.job(s); j.rope = q.id; j.ropeAt = t; j.sig = 'heave'; }); out(m, [s]); have++; }
  if (m.siege || have >= L.max) return; const l = calm(m), q = S.filter((x) => !covered(m, x) && m.foeAt(x, 8, 260) < 120 && dist(x, m.home) < 45).sort((a, b) => b.mass - dist(b, m.home) * 0.3 - a.mass + dist(a, m.home) * 0.3)[0]; if (q && l.length > 1) group(m, 83, stonesFirst(l).slice(0, 2), toward(q, m.home, 1), 'heave');
}
