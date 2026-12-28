// What a squad does by itself, every tick: see, decide by its standing order, march, shoot.
import { PLEDGE, ECON, AUTO, SCREEN, STAND, UNITS, C, ORDER, CORE, WINCH, REPAIR, MIND, STRAY, THROW, LAMP, D, S, BEATS } from './data.js';
import { guards, dark, costOf, squadOf, starOf, near, hostile, emit, hurt, hpMaxOf, massOf, dist, d2, idiv, face32, fac } from './core.js';
import { eyeOf } from './light.js';
import { giveBack } from './stars.js';
import { roomAtHome } from './commands.js';
import { aim, launch, skyOf } from './throw.js';

const enemy = (g, s, q) => !q.dead && !q.fly && !(!near(s, q, PLEDGE.near) && dark(g, q)) && (hostile(g, s.p, q.p) || (s.wild && q.wild && s.p !== q.p)) && !(s.p < 3 && q.p === STRAY && fac(g, s.p) === 'slow') && !(s.p === STRAY && fac(g, q.p) === 'slow');
const contact = (g, s) => Math.max(UNITS[s.unit].sight, rangeOf(g, s));
const wary = (s) => s.then === 'hold' || s.then === 'back';
// An order to march beats the standing order. Whoever is in contact when it arrives has not been "met": with hold or back nothing counts until the squad has got clear of them all;
// with fight or surround those it is led away from are left alone, those it is led towards are fought. s.met = whom it does not count
export function depart(g, s) {
  const o = s.ord; s.met = []; if (!o || o.type !== 'go' || s.then === 'ignore') return; const r = contact(g, s), dx = o.x - s.x, dy = o.y - s.y, d = dist(o.x, o.y, s.x, s.y);
  for (const q of g.squads) if (enemy(g, s, q) && near(q, s, r)) { const x = q.x - s.x, y = q.y - s.y; if (wary(s) || !(near(q, o, rangeOf(g, s)) || 2 * (dx * x + dy * y) > d * dist(q.x, q.y, s.x, s.y))) s.met.push(q.id); }
  if (s.met.length) s.tgt = 0;
}
const foes = (g, s, r) => { // best target within r: near ones first, those it beats count as nearer
  let best = null, bs = Infinity; const U = UNITS[s.unit];
  for (const q of g.squads) {
    if (!enemy(g, s, q) || (s.met.length && s.ord && s.ord.type === 'go' && s.met.includes(q.id))) continue;
    const d = d2(s.x, s.y, q.x, q.y); if (d > r * r) continue;
    let w = d; if (BEATS[U.cls] === UNITS[q.unit].cls) w = w * 0.6; if (q.id === s.tgt) w = w * 0.6; if (q.id === s.mark) w = 0; if (UNITS[q.unit].cls === 'special') w = w * 0.85;
    if (w < bs) { bs = w; best = q; }
  }
  return best;
};
function step(g, s, x, y, pct = 100) {
  const U = UNITS[s.unit]; let v = U.speed; if (!v || s.held > g.tick) return false;
  if (s.slow > g.tick) v = idiv(v * MIND.slowPct, 100); v = idiv(v * pct, 100);
  const dx = x - s.x, dy = y - s.y, d = Math.sqrt(dx * dx + dy * dy); if (d < 2) return true;
  s.face = face32(dx, dy); s.moved = g.tick;
  if (d <= v) { s.x = x; s.y = y; return true; }
  s.x += Math.round(dx * v / d); s.y += Math.round(dy * v / d); return false;
}
export function rangeOf(g, s) { const U = UNITS[s.unit]; let r = U.range; if (U.cls === 'far' && U.faction === 'man') for (const z of g.zones) if (z.kind === 'lamp' && z.owner === s.p && z.t0 <= g.tick && z.t1 > g.tick && near(z, s, z.r)) { r += LAMP.range; break; } return r; }
function fire(g, s, t) {
  const U = UNITS[s.unit]; if (s.cd > g.tick || !t || t.dead) return;
  s.cd = g.tick + U.cd; s.shotT = g.tick; s.face = face32(t.x - s.x, t.y - s.y);
  let dmg = s.n * U.dmg;
  if (s.pin > g.tick) dmg = idiv(dmg * ORDER.pincerDmg, 100);
  if (s.sync > g.tick) { dmg = idiv(dmg * MIND.syncDmg, 100); s.sync = 0; }
  if (g.players[s.p] && g.players[s.p].fury > g.tick) dmg = idiv(dmg * STAND.dmg, 100);
  const c = g.cores[s.p]; if (c && !c.out && near(c, s, CORE.home)) dmg = idiv(dmg * (CORE.homeDmg + idiv(massOf(g.players[s.p]), CORE.homeMass)), 100);
  if (!g.firstShot) g.firstShot = g.tick;
  emit(g, 'shot', { squad: s.id, target: t.id, owner: s.p, unit: s.unit, x: s.x, y: s.y, x1: t.x, y1: t.y });
  if (UNITS[s.unit].id === 'bulk') t.slow = g.tick + S(1.5);
  hurt(g, t, dmg, s.p, s.unit);
}
// close in to its range, and shoot
function attack(g, s, t, stand = false) {
  const r = rangeOf(g, s), d = dist(s.x, s.y, t.x, t.y);
  if (d <= r) { fire(g, s, t); s.st = 'fight'; if (d > r - 40 && !stand && t.moved === g.tick) step(g, s, t.x, t.y, 100); return true; }
  if (!stand) { step(g, s, t.x, t.y); s.st = 'fight'; }
  return false;
}
function standing(g, s, t) { // the standing order goes off
  s.trig = g.tick; s.home = { x: s.x, y: s.y };
  if (s.p < 3 && fac(g, s.p) === 'man' && s.then !== 'fight') emit(g, 'standing', { squad: s.id, then: s.then, target: t.id, x: s.x, y: s.y }, { p: s.lent === undefined ? s.p : s.lent }); // to whoever commands it alone: it would tell others of a dark picket
  if (s.then === 'back') { const e = eyeOf(g, s.p), dx = e.x - s.x, dy = e.y - s.y, d = Math.max(1, dist(e.x, e.y, s.x, s.y)); const run = Math.min(d, ORDER.back); s.ord = { type: 'back', x: s.x + idiv(dx * run, d), y: s.y + idiv(dy * run, d) }; }
  if (s.then === 'hold') s.ord = { type: 'hold', x: s.x, y: s.y };
}
// a second standing order (the road `double`) takes over when the first is done: back and ignore when they have got there, the others when half of what the squad had is gone
function second(g, s) {
  s.then = s.then2; s.then2 = ''; s.trig = 0; s.met = []; s.home = { x: s.x, y: s.y }; s.ord = null; emit(g, 'standing', { squad: s.id, then: s.then, second: true, target: s.tgt, x: s.x, y: s.y }, { p: s.p });
  if (s.then === 'back' || s.then === 'hold') { const then = s.then; standing(g, s, { id: s.tgt }); s.then = then; }
}
export function hookCore(g, s) { for (const c of g.cores) if (!c.out && hostile(g, s.p, c.p) && near(c, s, CORE.hookR)) return c; return null; }
export function updateSquads(g) {
  const t = g.tick;
  for (const s of g.squads) {
    if (s.dead || s.fly) continue;
    if (s.asleep) { s.st = 'idle'; continue; }
    if (s.unit === 'frigate' && s.p < 3 && t >= s.abAt && t - s.hurtT < 5 && s.hp * 100 < hpMaxOf(s) * AUTO.screen) screenUp(g, s);
    if (s.care && t % 10 === s.id % 10 && s.p < 3 && !s.ai) care(g, s);
    if (s.then2 && s.then !== 'back' && s.then !== 'ignore' && s.hp * 2 < s.hp0 && !(s.ord && s.ord.type === 'back')) second(g, s);
    const U = UNITS[s.unit], slow = U.faction === 'slow', o = s.ord;
    if (s.met.length && (t + s.id) % 5 === 0) s.met = s.met.filter((id) => { const q = squadOf(g, id); return q && enemy(g, s, q) && near(q, s, contact(g, s) + D(1)); });
    if ((t + s.id) % 5 === 0 || (s.tgt && (!squadOf(g, s.tgt) || squadOf(g, s.tgt).dead))) { const e = foes(g, s, s.unit === 'needle' || U.cls === 'far' ? Math.max(U.sight, rangeOf(g, s)) : U.sight); s.tgt = e ? e.id : 0; if (!e && s.trig && t - s.trig > 40) s.trig = 0; }
    let e = s.tgt ? squadOf(g, s.tgt) : null; if (e && (e.dead || e.fly)) e = null;
    s.st = 'idle';
    if (s.close > t) { if (o && o.type === 'close') { if (step(g, s, o.x, o.y, 130)) s.ord = null; s.st = 'move'; } continue; }
    if (o && o.type === 'close') s.ord = null;
    if (o && o.type === 'back') { s.st = 'back'; if (step(g, s, o.x, o.y, 110)) { s.ord = null; s.home = { x: s.x, y: s.y }; s.trig = t; if (s.then2 && s.then === 'back' && !s.sick) second(g, s); } continue; }
    if (o && o.type === 'winch') {
      const w = starOf(g, o.star), q = w && w.sq && w.sq !== s.id ? squadOf(g, w.sq) : null;
      if (!w || (w.st !== 'free' && w.st !== 'winched') || (q && !hostile(g, s.p, q.p))) { // somebody was quicker: go there all the same, and hold the place
        giveBack(g, s, o.paid, s.p); emit(g, 'rejected', { cmd: 'winch', reason: q ? 'busy' : 'noTarget', squad: s.id, star: o.star, x: s.x, y: s.y }, { p: s.p }); s.star = 0; s.home = { x: s.x, y: s.y };
        const to = w && w.st !== 'fling' && w.st !== 'gone' ? w : o; s.ord = { type: 'go', x: to.x + (s.id % 5 - 2) * 200, y: to.y + D(1.5), stay: true }; s.trig = t; continue;
      }
      if (q) { // a foe has his rope on it: drive him off first, then pull
        s.star = w.id; s.st = 'move'; const T = e && dist(s.x, s.y, e.x, e.y) <= rangeOf(g, s) ? e : near(q, s, U.sight) ? q : null;
        if (T) attack(g, s, T); else step(g, s, w.x, w.y); continue;
      }
      s.star = w.id; s.st = 'winch';
      if (!near(w, s, WINCH.stand + (w.sq === s.id ? D(1) : 0))) { if (U.speed) step(g, s, w.x, w.y); else if (!near(w, s, WINCH.near)) { giveBack(g, s, o.paid, s.p); s.ord = null; s.star = 0; continue; } s.st = near(w, s, WINCH.near) ? 'winch' : 'move'; }
      if (e) { if (dist(s.x, s.y, e.x, e.y) <= rangeOf(g, s)) fire(g, s, e); }
      continue;
    }
    s.star = 0;
    const hk = hookCore(g, s);
    if (hk && !(o && o.type === 'go' && !near(hk, o, CORE.hookR))) { // at a foreign core: stay, shoot, hang on
      if (!near(hk, s, CORE.hookR - D(1.5))) step(g, s, hk.x, hk.y);
      if (e && dist(s.x, s.y, e.x, e.y) <= rangeOf(g, s)) { fire(g, s, e); s.st = 'fight'; } else s.st = 'hook';
      if (o && o.type === 'go') { s.ord = null; s.home = { x: s.x, y: s.y }; }
      continue;
    }
    if (o && o.type === 'go') {
      if (e && s.then !== 'ignore' && !(wary(s) && s.met.length)) {
        if (!s.trig) { standing(g, s, e); if (!s.ord || s.ord.type !== 'go') continue; }
        if (s.then === 'surround' && pincer(g, s, e)) continue;
        const reach = ORDER.chase; // the leash moves on with the march: from where it saw them
        if (dist(e.x, e.y, s.home.x, s.home.y) <= reach + rangeOf(g, s)) { attack(g, s, e); continue; }
      }
      s.st = 'move'; if (step(g, s, o.x, o.y)) { s.ord = o.stay ? { type: 'hold', x: s.x, y: s.y } : null; s.home = { x: s.x, y: s.y }; s.trig = 0; if (!wary(s)) s.met = []; if (s.then2 && s.then === 'ignore') second(g, s); }
      continue;
    }
    if (o && o.type === 'hold') { s.st = 'hold'; if (e) { const d = dist(s.x, s.y, e.x, e.y), r = rangeOf(g, s); if (d <= r) fire(g, s, e); else if (dist(o.x, o.y, e.x, e.y) <= r + ORDER.holdR && !s.keep) step(g, s, e.x, e.y); else if (!near(s, o, 40)) step(g, s, o.x, o.y); } else if (!near(s, o, 40)) step(g, s, o.x, o.y); continue; }
    // no order: its place is `home`
    const leash = s.keep ? 0 : s.p === STRAY ? ORDER.stray : slow ? ORDER.body : s.then === 'hold' ? ORDER.holdR : ORDER.idle;
    if (e) {
      if (!s.trig && !s.met.length && !slow && s.p !== STRAY && U.speed && (s.then === 'back' || s.then === 'surround')) { standing(g, s, e); if (s.ord) continue; }
      if (s.then === 'surround' && dist(s.home.x, s.home.y, e.x, e.y) <= leash + rangeOf(g, s) && pincer(g, s, e)) continue;
      const d = dist(s.x, s.y, e.x, e.y), r = rangeOf(g, s);
      if (d <= r) attack(g, s, e, s.keep); else if (!s.keep && dist(s.home.x, s.home.y, e.x, e.y) <= leash + r && U.speed) attack(g, s, e); else if (!near(s, s.home, 60) && U.speed) step(g, s, s.home.x, s.home.y);
      if (d > r && s.st === 'idle' && !U.speed) s.st = 'idle';
    } else if (!near(s, s.home, 60)) { if (U.speed) { step(g, s, s.home.x, s.home.y); s.st = 'move'; } else s.home = { x: s.x, y: s.y }; }
  }
  apart(g);
}
// To surround: two squads that have the same foe in reach from directions 90 degrees apart or more, both strike him harder, for as long as that holds.
// Whoever was sent in a group goes round to its own side first. True = this tick it is still on its way there.
function pincer(g, s, e) {
  const t = g.tick, r = rangeOf(g, s), ux = s.x - e.x, uy = s.y - e.y;
  if (ux * ux + uy * uy <= (r + 40) ** 2) for (const q of g.squads) {
    if (q === s || q.p !== s.p || q.dead || q.fly || q.unit === 'flagship') continue; const vx = q.x - e.x, vy = q.y - e.y; if (ux * vx + uy * vy > 0) continue; const R = rangeOf(g, q) + 40; if (vx * vx + vy * vy <= R * R) { s.pin = t + 6; break; }
  }
  if (!s.side || s.pin > t || !s.trig || t - s.trig > ORDER.round) return false;
  const ax = s.ax - e.x, ay = s.ay - e.y, A = Math.max(1, Math.sqrt(ax * ax + ay * ay)), k = Math.max(0, r - D(0.5)), x = Math.round(e.x + (ax * 512 - s.side * ay * 887) / 1024 * k / A), y = Math.round(e.y + (ay * 512 + s.side * ax * 887) / 1024 * k / A); // 60 degrees off the line it came by
  if (near(s, { x, y }, 200)) return false; if (dist(s.x, s.y, e.x, e.y) <= r) fire(g, s, e); step(g, s, x, y); s.st = 'fight'; return true;
}
// who goes round which side: those left of the line of march to the left, the others to the right. at = [{id, x, y}] -> {id: -1 | 1}
export function sidesOf(at, x, y) {
  if (at.length < 2) return {}; let mx = 0, my = 0; for (const q of at) { mx += q.x; my += q.y; } mx = idiv(mx, at.length); my = idiv(my, at.length); const dx = x - mx, dy = y - my, off = (q) => (q.x - mx) * dy - (q.y - my) * dx;
  const L = at.slice().sort((a, b) => off(b) - off(a) || a.id - b.id), out = {}; L.forEach((q, i) => { out[q.id] = i < L.length / 2 ? 1 : -1; }); return out;
}
function apart(g) { // nobody stands in one point
  const R = 230, L = g.squads;
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead || a.fly) continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || b.fly) continue; const dx = b.x - a.x, dy = b.y - a.y; if (dx > R || dx < -R || dy > R || dy < -R) continue; const d = dx * dx + dy * dy; if (d >= R * R) continue; const q = Math.sqrt(d) || 1, f = Math.min(12, (R - q) / 6), ux = d ? dx / q : (a.id & 1 ? 1 : -1), uy = d ? dy / q : 0; const mx = Math.round(ux * f), my = Math.round(uy * f); if (!a.star && a.st !== 'winch') { a.x -= mx; a.y -= my; } if (!b.star && b.st !== 'winch') { b.x += mx; b.y += my; } } }
}
export function screenUp(g, s) { s.screen = g.tick + SCREEN.time; s.abAt = g.tick + SCREEN.cd; emit(g, 'screen', { squad: s.id, owner: s.p, x: s.x, y: s.y }); }
function homeward(g, s, c) { // the Falling throw themselves home, with a stop on the way if it is too far for one throw
  const pl = g.players[s.p], R = Math.max(1, Math.sqrt(c.x * c.x + c.y * c.y)), x = c.x - c.x / R * D(3) + (s.id % 5 - 2) * 300, y = c.y - c.y / R * D(3) + (s.id % 3 - 1) * 400, d = dist(s.x, s.y, x, y), k = Math.min(1, (THROW.reach - D(2)) / Math.max(1, d)), a = aim(skyOf(g, pl, s.id, s), { squad: s.id, x: Math.round(s.x + (x - s.x) * k), y: Math.round(s.y + (y - s.y) * k) });
  if (!a) return; if (s.ord && s.ord.paid) { giveBack(g, s, s.ord.paid, s.p); s.ord.paid = 0; } if (!s.sick) emit(g, 'standing', { squad: s.id, then: 'care', target: s.tgt, x: s.x, y: s.y }, { p: s.p }); s.sick = true; launch(g, s, a);
}
function care(g, s) { // the hurt go home by themselves and come back when they are well
  const c = g.cores[s.p], U = UNITS[s.unit]; if (s.hp * 100 >= hpMaxOf(s) * AUTO.well) s.bid = false; if (c.out || U.cls === 'flag' || near(c, s, CORE.home)) { if (s.sick && s.hp * 100 >= hpMaxOf(s) * AUTO.well) { s.sick = false; if (!s.ord) toRally(g, s); } return; }
  if (U.faction === 'fall') { if (!s.bid && !s.keep && (s.sick || s.hp * 100 < hpMaxOf(s) * AUTO.low) && !(s.ord && s.ord.type === 'winch' && !s.tgt) && (s.landAt || -999) + THROW.rest <= g.tick) homeward(g, s, c); return; }
  if (s.bid || s.sick || s.keep || s.hp * 100 >= hpMaxOf(s) * AUTO.low || (s.ord && s.ord.type === 'winch' && !s.tgt)) return;
  if (s.ord && s.ord.paid) { giveBack(g, s, s.ord.paid, s.p); s.ord.paid = 0; } s.sick = true; s.star = 0; const R = Math.max(1, Math.sqrt(c.x * c.x + c.y * c.y)); s.ord = { type: 'back', x: Math.round(c.x - c.x / R * D(3) + (s.id % 5 - 2) * 300), y: Math.round(c.y - c.y / R * D(3) + (s.id % 3 - 1) * 400) }; emit(g, 'standing', { squad: s.id, then: 'care', target: s.tgt, x: s.x, y: s.y }, { p: s.p });
}
export function toRally(g, s) { // where new and mended squads gather
  const pl = g.players[s.p], r = pl.rally; if (!r || s.ai || s.unit === 'flagship') return; const ox = (s.id % 5 - 2) * 420, oy = (s.id % 3 - 1) * 520;
  if (UNITS[s.unit].faction === 'fall') { const v = skyOf(g, pl, s.id, s), far = dist(s.x, s.y, r.x + ox, r.y + oy), k = Math.min(1, (THROW.reach - D(2)) / Math.max(1, far)), a = far > D(5) && aim(v, { squad: s.id, x: Math.round(s.x + (r.x + ox - s.x) * k), y: Math.round(s.y + (r.y + oy - s.y) * k) }); if (a) launch(g, s, a); return; }
  s.ord = { type: 'go', x: r.x + ox, y: r.y + oy }; s.home = { x: s.x, y: s.y }; s.trig = 0;
}
export function escort(g) { // the flagship stays behind the army, for whoever wants that
  for (const pl of g.players) { if (!pl.escort || pl.gone || !pl.flag.sq) continue; const f = squadOf(g, pl.flag.sq); if (!f || f.dead) continue; let n = 0, x = 0, y = 0; for (const id in pl.know.squads) { const s = pl.know.squads[id]; if (s.p === pl.i && +id !== f.id && !s.star && s.unit !== 'tug' && s.unit !== 'flagship' && s.st !== 'back') { x += s.x; y += s.y; n++; } } // where he sees them: he stands there himself
    if (!n) continue; x = idiv(x, n); y = idiv(y, n);
    const c = g.cores[pl.i], d = Math.max(1, dist(c.x, c.y, x, y)), k = Math.max(0, d - AUTO.escort) / d, tx = Math.round(c.x + (x - c.x) * k), ty = Math.round(c.y + (y - c.y) * k); if (dist(f.x, f.y, tx, ty) > D(4)) { f.ord = { type: 'go', x: tx, y: ty }; f.then = 'ignore'; } }
}
export function repair(g) { // once a second
  for (const s of g.squads) {
    const M = hpMaxOf(s); if (s.dead || s.fly || s.hp >= M || g.tick - s.hurtT < REPAIR.calm) continue;
    const home = s.p === STRAY && s.from !== undefined && g.cores[s.from] && guards(g, s, g.cores[s.from]) ? s.from : s.p, c = g.cores[home]; let ok = c && !c.out && near(c, s, REPAIR.core); const pct = REPAIR.pct + (ok ? REPAIR.home * massOf(g.players[home]) : 0);
    if (!ok) for (const q of g.squads) if (q.p === s.p && !q.dead && !q.fly && q !== s && (q.unit === 'tug' || q.unit === 'root') && near(q, s, REPAIR.near)) { ok = true; break; }
    if (!ok) continue; let add = idiv(M * pct, 1000); const pl = g.players[home], U = UNITS[s.unit];
    if (g.opt.buy && pl && !pl.gone && near(c, s, REPAIR.core)) { // new ships for money, as long as there is room for them
      const k = idiv(REPAIR.refit * (c.siege ? REPAIR.siege : 100), 100), more = Math.min(idiv(M * k, 1000), M - s.hp - add), n = idiv(s.hp + add + more + U.hp - 1, U.hp) - s.n, bill = more > 0 ? Math.ceil(U.cost * REPAIR.price * more / M) : 0;
      if (more > 0 && pl.money >= bill && (n <= 0 || s.unit === 'flagship' || idiv(U.cost * n, U.n) <= Math.min(roomAtHome(g, home), ECON.cap + pl.capPlus + (pl.extra || 0) + WINCH.cap * massOf(pl) - costOf(g, home)))) { pl.money -= bill; add += more; s.fit = g.tick + 25; }
    }
    s.hp = Math.min(M, s.hp + add); s.n = Math.min(UNITS[s.unit].n, idiv(s.hp + UNITS[s.unit].hp - 1, UNITS[s.unit].hp));
  }
}
