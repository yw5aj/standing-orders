// The Slow: one thought at a time, for everybody inside one circle. A small body thinks fast; a scattered one falls apart.
import { DATA, TPS, priceOf, U, C, dist, near, mid, toward, worth, sec, INF, clamp } from './mind.js';

const wait = (r) => 2 * r / (DATA.LIGHT || 123);       // ticks light needs to cross a circle
const ring = (list) => { const c = mid(list); let r = 0; for (const s of list) r = Math.max(r, dist(s, c) + (s.state === 'move' ? 1.6 + (s.age || 0) * 0.01 : 0)); return { ...c, r: r + 1.2 }; }; // who walks is no longer quite where the light shows it
export function slow(m) {
  const { t, me, live, home, L, P } = m; const LINK0 = DATA.MIND.link / C, ROOT0 = DATA.MIND.root / C, CUT = DATA.MIND.cut / TPS, longer = m.road() === 'long' ? ((DATA.PLEDGE || {}).long || 100) / 100 : 1, LINK = LINK0 * longer, ROOT = ROOT0 * longer; if (!live.length) { m.buy({ bulk: 1, spine: 1 }); return; }
  m.buy({ bulk: 2.6, spine: 3, mote: 2, root: live.some((s) => s.unit === 'root') ? 0.3 : t > sec(60) ? 1.5 : 0.4 }, P.rush ? ['mote', 'bulk'] : []);
  m.twin = 0; const say = (w, list, act, to) => {
    const c = ring(list); if (me.will && m.road() === 'twin' && !me.will2 && me.will.r <= 6 * C && c.r <= 6 && !list.some((s) => near(s, me.will, me.will.r / C + 0.5)) && !m.twin) { m.twin = 1; m.want(w, { type: 'will', x: Math.round(c.x), y: Math.round(c.y), r: Math.round(clamp(c.r, 1.5, 6) * C), act, tx: Math.round(to.x), ty: Math.round(to.y) }, () => { for (const s of list) { const j = m.job(s); j.sig = act; j.at = t; j.to = to; } }); return true; }
    if (me.will && !(w >= 92 && me.will.act === 'go')) return false; const cmd = { type: 'will', x: Math.round(c.x), y: Math.round(c.y), r: Math.round(clamp(c.r, 1.5, 48) * C), act, tx: Math.round(to.x), ty: Math.round(to.y) };
    if (me.will) { m.want(w + 1, { type: 'unwill' }); return false; }
    m.want(w, cmd, () => { for (const s of list) { const j = m.job(s); j.sig = act; j.at = t; j.to = to; } }); return true;
  };
  // the body: everybody within reach of everybody. The largest lump is me; the others are on their way back
  const lumps = []; for (const s of live) { const hit = lumps.filter((q) => q.some((x) => near(x, s, LINK * 0.96))); if (!hit.length) lumps.push([s]); else { hit[0].push(s); for (const h of hit.slice(1)) { hit[0].push(...h); lumps.splice(lumps.indexOf(h), 1); } } }
  const sumOf = (l) => l.reduce((a, s) => a + worth(s), 0); lumps.sort((a, b) => sumOf(b) - sumOf(a));
  const all = lumps[0], body = all.filter((s) => !m.rope(s)), c = mid(all), my = sumOf(all), end = m.ready() && m.urge() === 1;
  const thrown = m.rival && m.v.players[m.rival.owner].faction === 'fall' && t > sec(100) && L.lead && !P.rush && false; // tried: a guard at home against the thrown ones. It only made the body smaller (Slow v Fall 36 -> 14 %) // they come out of the sky, and to an empty house if there is one
  m.chores(thrown || m.push ? toward(home, c, 5) : toward(c, home, 2)); // the young ones walk to where the body is
  // --- a thread is fraying: draw together before that part starts to think for itself
  const fray = live.filter((s) => s.cutIn > 0 && s.cutIn < CUT * 15).sort((a, b) => a.cutIn - b.cutIn)[0];
  if (fray && t - (m.job(fray).back || -999) > 120) { const lump = lumps.find((l) => l.includes(fray)).filter((s) => !m.rope(s) || s.cutIn < 120), near1 = live.filter((s) => s !== fray).sort((a, b) => dist(a, fray) - dist(b, fray))[0]; if (lump.length && near1 && say(94, lump, 'go', toward(near1, fray, 5))) m.job(fray).back = t; }
  else { const far = lumps.slice(1).filter((l) => !l.some((s) => m.rope(s)) && dist(mid(l), c) > 9 && !((thrown || m.push) && near(mid(l), home, 11) && sumOf(l) < Math.max(230, my * 0.45)))[0]; if (far && t - m.job(far[0]).at > 160) say(72, far, 'go', c); }
  // --- we are about to go far: one part stays behind on purpose and guards the house by its own mind
  if (!m.stayed && L.lead && !P.rush && !P.home && !m.no.has('stay') && m.urge() > 0 && live.length >= 6 && dist(c, home) < 22 && t > sec(150)) {
    const g = live.filter((s) => near(s, home, 13) && !m.rope(s) && s.hp > s.hpMax * 0.6 && s.unit !== 'root' && !live.some((x) => x !== s && near(x, s, 1.7))).sort((a, b) => priceOf(b.unit) - priceOf(a.unit))[0]; if (g && say(73, [g], 'hold', g)) m.stayed = true; }
  // --- the stray part: a circle over it and two of ours takes it back
  const lost = [...m.foes.values()].find((f) => f.owner === 3 && !m.stayed && t - f.at < 300 && near(f, c, 16)); if (lost && body.length > 1 && !end) { if (!near(lost, c, 5)) say(70, body, 'go', lost); else say(80, body.concat([lost]), 'close', lost); }
  // --- one blow: as many as can reach, aimed where they will be when light has crossed us
  const guns = all.filter((s) => !s.cd), foes = [...m.foes.values()].filter((f) => t - f.at < 140);
  if (guns.length >= Math.min(3, all.length) && !m.miss() && !m.no.has('strike')) {
    const q = ring(guns), lead = wait(q.r * C) + 4; let b = null, bv = 60;
    for (const f of foes) { const at = m.where(f, lead), n = guns.filter((s) => dist(s, at) < (U(s.unit).range || 1500) / C + 0.5).length; let k = 0; for (const g of foes) if (near(m.where(g, lead), at, 2)) k += worth(g); k *= n / guns.length * (0.7 + 0.15 * n); if (n >= 2 && k > bv) { bv = k; b = { at, l: guns.filter((s) => dist(s, at) < (U(s.unit).range || 1500) / C + 0.5) }; } }
    if (b && ring(b.l).r < 11) say(93, b.l, 'strike', b.at);
  }
  // --- losing: close up towards home. Something falling on us: the same
  const f = m.foeAt(c, 10, 160), falling = (m.v.flying || []).some((q) => q.owner !== m.p && near({ x: q.x + q.vx / 16 * 30, y: q.y + q.vy / 16 * 30 }, c, 6));
  if (!P.rush && t - (m.closed || -999) > 180 && ((f > my * 1.6 && !near(c, home, 6)) || (falling && ring(all).r < 7 && !m.miss()))) { if (say(91, body.length ? body : all, 'close', falling ? c : toward(c, home, 6))) m.closed = t; }
  if (m.opening === 'blow' && t < sec(24) && L.lead && !P.rush && P.quota && !P.home) { // together onto whoever stands at a rope beyond the lamp
    const x = m.prey(c, my * 1.3).b, q = x || toward({ x: 0, y: 0 }, m.rival || { x: 0, y: 0 }, 4); const o = m.job(all[0]); if (!(o.to && near(o.to, q, 2.5) && t - o.at < 160)) { say(88, all, 'go', q); return; } if (t < sec(16)) return;
  }
  if (m.opening === 'centre' && t < sec(45) && L.lead && !P.rush && P.quota) { // the lamp first: everybody forward, and a heavy star for whoever comes within reach
    const b = m.pickStar(body, 19.5, (q) => q.mass >= 8 && !q.land); if (b) { m.pull(89, b); return; } if (t < sec(8)) { say(88, all, 'go', toward({ x: 0, y: 0 }, home, 3)); return; }
  }
  const go = (w, list, to, again = 220) => { if (!list.length) return false; const o = mid(list); if (list.length > 2 && L.lead && dist(o, to) > 12) { if (ring(list).r > 8.5 && !list.some((s) => s.state === 'fight')) return say(w, list, 'go', o); to = toward(o, to, 10); again = Math.min(again, 110); } // in steps: the quick ones must not run ahead of the heavy ones
    const stale = list.filter((s) => { const j = m.job(s); return !(j.to && j.sig === 'go' && near(j.to, to, 2.5) && t - j.at < again); }); if (stale.length < Math.max(1, list.length * 0.5) || list.every((s) => near(s, to, 2.6))) return false; return say(w, list, 'go', to); };
  // --- finishing: the whole body to his home, in steps, and what is young stays and guards ours
  if (m.push && body.length > 1 && !m.danger()) { go(90, body, toward(m.rival, c, 2), 120); return; }
  // --- somebody at our core or at a rope
  const wide = m.watch(c), post = [home, ...m.stars.filter((q) => q.by === m.p && q.state === 'winched')].map((h) => ({ h, f: m.foeAt(h, h === home ? wide : 8, 200) })).filter((q) => q.f > 25).sort((a, b) => b.f - a.f)[0];
  // --- ropes cost no thought, but whoever holds one is a limb: only what the body can keep in reach
  const brief = (q, s) => (q.progMax - q.prog) / (DATA.WINCH.rate.slow * TPS) + Math.max(0, Math.min(...live.map((x) => (x === s ? INF : dist(x, q) - LINK * 0.85))) * 2) / 3 < CUT - 3; // a limb far out thinks for itself after twenty seconds: what is done sooner is no risk
  if (!P.rush && (!end || m.left < 60) && !(post && body.length < 3)) {
    const held = (q, s) => near(q, home, 11.5) || live.some((x) => x !== s && near(x, q, x.unit === 'root' ? ROOT * 0.9 : LINK * 0.9)) || brief(q, s), early = t < sec(25) && L.lead, b = m.pickStar(body.filter((s) => !early || s.unit !== 'root'), end ? 6 : 19.5, early ? null : held);
    if (b) { m.pull(82, b); return; }
    const far = !post && (!me.lines || me.lines.used === 0) ? m.pickStar(body, 40) : null; if (far && !end && !(b && early)) { go(75, body, toward(far.q, c, 3), 260); return; }
  }
  if (post && body.length && (post.h === home || post.f < my * 1.6)) { const x = foes.filter((q) => near(q, post.h, post.h === home ? wide : 12)).sort((a, b) => dist(a, post.h) - dist(b, post.h))[0]; go(85, body, x ? m.where(x, 30) : post.h, 140); return; }
  if (!end || m.left < 60) m.heave(body, 9);
  // --- a star is coming down: the whole body, in time
  if (!end && body.length && L.lead) { const q = m.race(c, 2.3, 8); if (q) { go(74, body, q, 200); return; } }
  // --- while a rope runs, the body stays close to that limb
  const limb = live.filter((s) => m.rope(s)); if (limb.length && !end && m.urge() < 1) { const l = mid(limb); if (dist(l, c) > 4 && body.length) go(66, body, l, 300); if (!m.stars.some((q) => q.state === 'winched' && q.by !== m.p && q.by >= 0 && near(q, l, 14))) return; }
  // --- worn out: home, where wounds close
  const full = all.reduce((a, s) => a + s.hp, 0) / (all.reduce((a, s) => a + s.hpMax, 0) || 1); m.worn = m.worn ? full < 0.85 : full < 0.5; if (m.worn && !end && body.length && L.lead && t > sec(60)) { go(64, body, toward(home, c, 4), 500); return; }
  if (!body.length) return; if (P.home) { go(38, body, toward(home, { x: 0, y: 0 }, 3), 900); return; }
  // --- forward, as one
  let b = null, bv = 0; if (m.begun(m.opening ? 10 : 30)) ({ b, bv } = m.prey(c, my));
  if (m.rival && m.ready()) { const k = (end ? 200 : 32) + 40 * (1 - m.rival.grip / m.rival.gripMax) - dist(m.rival, c) * 0.3 - Math.max(0, m.foeAt(m.rival, 12) - my) * (end ? 0 : 0.4); if (k > bv) { bv = k; b = m.rival; } }
  if (b) go(63, body, b === m.rival ? toward(b, c, 2.5) : b, 260); else go(40, body, toward(home, m.rival || { x: 0, y: 0 }, t < sec(150) ? 8 : 13), 700);
}
