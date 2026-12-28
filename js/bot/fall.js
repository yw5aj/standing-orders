// The Falling: nobody walks and nobody listens on the way. Only which squad, where to, how hard, and when, so that several land in the same second.
import * as SIM from '../sim/index.js';
import { DATA, U, C, dist, near, mid, toward, worth, sec, INF, clamp } from './mind.js';

const TH = DATA.THROW || {}, vmin = TH.min || 51, vmax = TH.max || 102;
export function fall(m) {
  const { v, t, me, live, home, L, P } = m;
  m.buy({ stone: 3, shard: 2.4, needle: 2.4, anchor: live.some((s) => s.unit === 'anchor') || t < sec(60) ? 0.2 : 1 }, P.rush ? ['shard', 'stone'] : []);
  m.gone = m.gone || new Map(); const ground = live.filter((s) => s.state !== 'fly' && t > (m.gone.get(s.id) || 0) && !s.cd), idle = ground.filter((s) => !m.rope(s)); const down = live.filter((s) => s.state !== 'fly' && s.state !== 'fight' && t > (m.gone.get(s.id) || 0) && !m.rope(s)); // whoever has just come down cannot be thrown yet, but he can take a rope
  const taken = (s) => { const i = idle.indexOf(s); if (i >= 0) idle.splice(i, 1); }; if (!ground.length && !down.length) return;
  // flight for one squad to a place; hard: 0..1 of the strongest pull
  const far = (TH.reach || 1e9) / C, shot = (s, to, hard = 0.8) => { if (dist(s, to) > far) to = toward(s, to, far - 1.5); const a = SIM.aim && SIM.aim(v, { squad: s.id, x: Math.round(to.x + (L.lead ? 0 : (m.rnd() - 0.5) * 5 * C)), y: Math.round(to.y + (L.lead ? 0 : (m.rnd() - 0.5) * 5 * C)), speed: Math.round(vmin + (vmax - vmin) * hard) }); return a && a.vx * a.vx + a.vy * a.vy > 256 * 0.51 * vmin * vmin && a.ticks >= (TH.minTicks || 20) && { s, a, eta: (s.eta || 0) + a.ticks }; };
  const send = (w, plans, why) => { // the slowest first; the others wait, so that all come down together
    const last = Math.max(...plans.map((q) => q.eta)); for (const q of plans) { const hold = L.lead >= 0.9 ? last - q.eta : 0, at = t + L.delay + hold; m.want(w, { type: 'launch', squad: q.s.id, vx: q.a.vx, vy: q.a.vy, ticks: q.a.ticks }, () => { m.gone.set(q.s.id, at + q.eta + 20); const j = m.job(q.s); j.sig = why; j.at = t; j.rope = 0; }, at); idle.splice(idle.indexOf(q.s), 1); }
  };
  m.chores(toward(home, m.rival || { x: 0, y: 0 }, P.home ? 3 : 10));
  const plan = (list, to, hard, slack = 160) => { const l = list.map((s) => shot(s, to, hard)).filter(Boolean).sort((a, b) => a.eta - b.eta); return l.filter((q) => q.eta - l[0].eta < slack); };
  const siege = P.rush && m.rival && (P.begin === 0 || t > sec(60)); // whoever has landed at the core stays there and hangs on
  const foes = [...m.foes.values()].filter((f) => t - f.at < 200 && !(siege && !near(f, m.rival, 9)));
  if (P.begin === 0 && P.rush && !m.opened && m.rival) { // everybody at once onto the squads as they stand in the first second
    m.opened = true; const d = (DATA.START_AT[v.players[m.rival.owner].faction] || 800) / C, pl = plan(idle.slice(), toward(m.rival, home, d), 1, 400); if (pl.length) { send(99, pl, 'core'); return; } }
  // --- out of a losing fight: up and away
  for (const s of idle.slice()) { if (s.state !== 'fight' || P.rush || near(s, home, 6) || m.miss()) continue; const f = m.foeAt(s, 6, 140), o = m.ourAt(s, 6); if (f > 60 && (o < f * 0.5 || s.hp < s.hpMax * 0.3)) { const q = shot(s, toward(home, { x: 0, y: 0 }, 3), 1); if (q) send(90, [q], 'away'); } }
  // --- finishing: one order for all of them, as a player's group throw. The way there with its stops and the common second of landing are the game's own (sim/relay.js)
  if (m.push && !m.danger()) {
    const r = m.rival, sum = (l) => l.reduce((a, s) => a + worth(s), 0), under = new Set((me.relays || []).map((q) => q.squad)), men = live.filter((s) => !near(s, r, 5) && !(s.state === 'fight' && near(s, home, 9)) && !under.has(s.id)), on = sum(live.filter((s) => under.has(s.id) || near(s, r, 5)));
    if (men.length && men.some((s) => idle.includes(s)) && t - (m.massed || -999) > 200 && (sum(men) + on > m.foeAt(r, 9) * 0.8 || m.left < 45)) {
      const l = men.sort((a, b) => dist(a, r) - dist(b, r)).slice(0, 12), c = mid(l), to = toward(r, c, 2); m.want(89, { type: 'launch', squads: l.map((s) => s.id), x: Math.round(to.x), y: Math.round(to.y) }, () => { m.massed = t; for (const s of l) { const j = m.job(s); j.sig = 'core'; j.at = t; j.rope = 0; } }); }
    for (const s of idle.slice()) if (under.has(s.id) || near(s, r, 5) || men.includes(s)) idle.splice(idle.indexOf(s), 1);
  }
  // --- they hang on our core or stand at our rope: land on their heads
  const posts = [home, ...m.stars.filter((q) => q.by === m.p && q.state === 'winched')].map((h) => ({ h, f: m.foeAt(h, h === home ? 9 : 6, 180) })).filter((q) => q.f > 25).sort((a, b) => b.f - a.f);
  for (const { h, f } of posts) { const x = foes.filter((q) => near(q, h, 9)).sort((a, b) => worth(b) - worth(a))[0], l = idle.filter((s) => !(s.state === 'fight') && (!x || !near(s, x, 3))); if (!x || !l.length) continue; const pl = plan(l, m.where(x, 50), 1, 120).slice(0, f > 180 ? 3 : 2); if (pl.length) { send(87, pl, 'defend'); break; } }
  const wait = m.opening === 'ambush' && t < sec(28) && L.lead && !P.rush; // nobody spends himself before there is somebody to hit; only what lies at the door is pulled
  // --- ropes: whoever has landed by a star pulls it. No order can walk them there
  const end = m.ready() && m.urge() === 1;
  if (!P.rush && (!end || m.left < 60)) { const b = m.pickStar(down, 3.8); if (b) { m.pull(84, b); taken(b.s); } }
  if (!end || m.left < 60) { const b = m.heave(down.filter((s) => !m.rope(s)), 3.8); if (b) taken(b.s); }
  // --- a star is coming down: be there a second after it, two of us
  if (!P.rush && !end && L.lead && idle.length) { const l = idle.filter((s) => s.state !== 'fight'), q = l.length ? m.race(mid(l), 5, 6) : null; if (q && !(m.sent && m.sent.has(q.id)) && !live.some((s) => near(s, q, 3))) { const pl = plan(l, q, 0.8, 120).slice(0, 2); if (pl.length && t + L.delay + pl[pl.length - 1].eta >= q.land - 30) { send(83, pl, 'star'); (m.sent = m.sent || new Set()).add(q.id); } } }
  if (!P.rush && !end && !wait && idle.length) { // or is thrown to one
    let b = null, bv = -INF; const lines = me.lines || { used: 0, max: 2 }, coming = live.filter((s) => m.job(s).sig === 'star' && t - m.job(s).at < 260).length;
    if (lines.used + coming < Math.min(lines.max, L.lines)) for (const q of m.stars) { if (q.state === 'winched' && q.by === m.p || q.sent || !m.mayPull(q.mass, !!q.land) || t - (m.asked.get(q.id) || -999) < 300 || live.some((s) => near(s, q, 3.6))) continue; for (const s of idle) { if (s.state === 'fight' || m.foeAt(q, 6) > worth(s) * 0.6) continue; const k = m.starValue(q, s); if (k > bv) { bv = k; b = { q, s }; } } }
    if (b) { const p = shot(b.s, b.q, 0.8); if (p) { m.asked.set(b.q.id, t - 300 + Math.min(290, p.eta)); send(80, [p], 'star'); } }
  }
  // --- the heavies again: whoever pulls one far out does not stand there alone
  if (m.opening === 'heavies' && t < sec(50) && L.lead >= 0.6 && idle.length) { const q = m.stars.find((x) => x.mass >= 8 && x.by === m.p && x.state === 'winched' && !(m.guard && m.guard.has(x.id)) && live.filter((s) => near(s, x, 5)).length < 2); if (q) { const pl = plan(idle.filter((s) => s.state !== 'fight' && s.unit !== 'anchor' && !near(s, q, 6)), toward(q, { x: 0, y: 0 }, 1.5), 0.9); if (pl.length) { send(79, pl.slice(0, 1), 'guard'); (m.guard = m.guard || new Set()).add(q.id); } } }
  if (!idle.length) return;
  // --- together, on somebody who cannot leave: at a rope, on a hook, or simply standing
  if (!P.home && m.begun(m.opening === 'ambush' ? 4 : 25) && !m.miss()) {
    const ready = idle.filter((s) => s.state !== 'fight' && !(siege && near(s, m.rival, 5))), my = ready.reduce((a, s) => a + worth(s), 0); let b = null, bv = 45;
    for (const f of foes) { const calm = f.at - f.still, tied = f.state === 'winch' || f.state === 'hook', at = m.where(f, tied ? 0 : 60); let k = 0; let two = false; for (const g of foes) { if (near(m.where(g, tied ? 0 : 60), at, 2.5)) k += worth(g); if (g.owner !== f.owner && near(g, f, 6)) two = true; } const all = m.foeAt(at, 7, 200) * (two ? 0.5 : m.others.length > 1 ? 2.6 : 1); if (all > my * 1.3) continue; if (two) k *= 1.6; const sd = m.side(f.owner); k *= sd > 0 ? 1.15 : sd < 0 ? 0.9 : 1; // two others are at each other: the best moment there is
      k *= (tied ? 1.7 : calm > 60 ? 1.1 : 0.5) * (all > my ? 0.6 : 1); if (k > bv) { bv = k; b = at; } }
    // an empty hull first: whoever raises his screen or draws together for it has nothing left six seconds later
    const J = me.pledge || {}; if (b && m.road() === 'shell' && t >= (J.shellAt || 0) && me.money > 60 && t > (m.feint || 0) + 160 && ready.length > 1) { const q = shot(ready[0], b, 1); if (q) { m.want(77, { type: 'launch', squad: q.s.id, vx: q.a.vx, vy: q.a.vy, ticks: q.a.ticks, shell: true }, () => { m.feint = t + L.delay + q.eta + 125; }); return; } }
    if (b && ready.length) { const pl = plan(ready, b, 0.9).slice(0, 4).filter((q) => t + L.delay + q.eta >= (m.feint || 0)), need = Math.min(3, ready.length); if (pl.length >= Math.max(1, Math.min(2, need))) { send(76, pl, 'blow'); return; } }
    // the core: three hooks, once nobody is there to cut them; hardest first, then stand
    if (m.rival && m.ready() && ready.length >= (end ? 1 : 2)) { const g = m.foeAt(m.rival, 9), there = ready.filter((s) => near(s, m.rival, 4.6)), l = ready.filter((s) => !there.includes(s)), at = toward(m.rival, l.length ? mid(l) : home, 2.5); if (l.length && (g < my || (end && m.others.length < 2) || m.left < 45)) { // with three nobody throws himself at a full house: the third one would thank him
      const pl = plan(l, at, 0.9, 200); if (pl.length) { send(68, pl.slice(0, 4), 'core'); return; } } }
  }
  // --- otherwise wait where a throw can reach everything: near the middle, never far apart
  const post = toward(home, m.rival || { x: 0, y: 0 }, P.home ? 3 : 11); for (const s of idle) { if (s.state === 'fight' || (near(s, home, 8) && s.hp < s.hpMax * 0.85) || near(s, post, 7) || t - (m.job(s).at || 0) < 400 || m.rnd() > 0.2 || near(s, m.rival || post, 5)) continue; const p = shot(s, { x: post.x + (m.rnd() - 0.5) * 6 * C, y: post.y + (m.rnd() - 0.5) * 6 * C }, 0.6); if (p) { send(35, [p], 'wait'); break; } }
}
