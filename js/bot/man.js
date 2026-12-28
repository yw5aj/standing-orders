// Mankind: few squads, each sent off with an order and with what to do if events overtake it.
import { U, C, dist, near, int, mid, toward, worth, sec, INF } from './mind.js';

export function man(m) {
  const { t, me, live, home, L, P } = m, line = live.filter((s) => s.unit !== 'tug'), fast = live.filter((s) => s.unit === 'picket');
  const go = (w, list, at, then, id, again = 260) => {
    const k = list.filter((s) => { const j = m.job(s); return !(j.sig === id && (t - j.at < again || near(s, at, id[0] === 's' ? 3.5 : 2))) && !(s.pending > 1); }); if (!k.length) return;
    const cmd = { type: 'move', ...int(at), then }; if (k.length > 1) cmd.squads = k.map((s) => s.id); else cmd.squad = k[0].id; if (m.road() === 'double' && (then === 'fight' || then === 'surround') && m.urge() < 1) cmd.then2 = 'back'; // half gone: out of it, without being told
    m.want(w, cmd, () => { for (const s of k) { const j = m.job(s); j.sig = id; j.at = t; } });
  };
  // --- outnumbered: out of it. Who is merely hurt goes home by itself
  for (const s of live) {
    if (s.state !== 'fight' && s.state !== 'winch' || P.rush || near(s, home, 7) || m.miss()) continue; const tied = s.state === 'winch', f = m.foeAt(s, tied ? 11 : 8, 160), o = m.ourAt(s, 8);
    if (f > 60 && o < f * (tied ? 0.6 : 0.45) && t - (m.job(s).ran || -999) > 200) m.want(90, { type: 'retreat', squad: s.id }, () => { const j = m.job(s); j.ran = t; j.sig = 'ran'; j.rope = 0; j.till = t + 200; });
  }
  // --- the screen goes up by itself under fire; before a landing somebody has to think of it
  for (const s of live) if (s.unit === 'frigate' && !s.cd && !m.no.has('ability') && !m.miss() && (m.v.flying || []).some((q) => q.owner !== m.p && near({ x: q.x + q.vx / 16 * 25, y: q.y + q.vy / 16 * 25 }, s, 4))) m.want(88, { type: 'ability', squad: s.id });
  // --- the news from that star has changed since the order left: call it back
  if (L.lead) for (const s of live) { const j = m.job(s); if (j.rope && j.sig === 'rope' && s.state === 'move' && t - j.ropeAt < 200 && t - (j.back || -999) > 300) { const q = m.stars.find((x) => x.id === j.rope); if (q && m.foeAt(q, 7, 160) > worth(s) * 1.6) m.want(86, { type: 'recall', squad: s.id }, () => { j.back = t; j.rope = 0; j.sig = ''; }); } }
  const early = m.opening === 'raid' && t < sec(100) && L.lead, raid = early || (m.road() === 'dark' && fast.length > 1 && m.urge() < 1 && !P.home); let raiders = [];
  if (raid) { // the fast ones together, from the first second: whoever pulls is tied
    raiders = fast.filter((s) => !m.rope(s) && m.job(s).till < t); const c = raiders.length ? mid(raiders) : home, my = raiders.reduce((a, s) => a + worth(s), 0), hv = early ? m.stars.filter((q) => q.mass >= 8 && !q.land) : [], q = (raiders.length && m.race(c, 3.6, 7)) || m.prey(c, my * 1.4).b || hv.sort((a, b) => dist(a, m.rival || home) - dist(b, m.rival || home))[0];
    const own = raiders.length && t > sec(9) && L.lines > 0 && m.pickStar(raiders, 9, (x) => x.mass >= 4); // nobody there to be driven off: then it is ours
    if (own) { m.pull(86, own); raiders = raiders.filter((s) => s !== own.s); }
    if (raiders.length && q) { const g = m.foeAt(q, 7); if (g > my * 1.7 && dist(q, c) < 14) go(84, raiders, toward(q, home, 12), 'back', 'off' + q.id + (t / 160 | 0)); else go(84, raiders, q, raiders.length > 1 ? 'surround' : 'fight', 'raid' + q.id + (g > 0), 500); }
  }
  let team = live.filter((s) => !m.rope(s) && m.job(s).till < t && !(s.unit === 'flagship' && me.escort) && !raiders.includes(s)); const taken = new Set(); // the flagship keeps behind the army by itself
  // --- somebody hangs on our core, or stands at our rope
  const far = m.watch(team.length ? mid(team) : home), posts = [{ h: home, f: m.foeAt(home, far, 220) }].concat(m.stars.filter((q) => q.by === m.p && q.state === 'winched').map((h) => ({ h, f: m.foeAt(h, 8, 200) }))).filter((q) => q.f > 25);
  for (const { h, f } of posts) {
    let sum = h === home ? 0 : m.ourAt(h, 6); const g = []; for (const s of team.filter((q) => !taken.has(q.id) && q.unit !== 'tug').sort((a, b) => dist(a, h) - dist(b, h))) { if (sum > f * 1.4 || (h !== home && dist(s, h) > 22)) break; sum += worth(s); g.push(s); }
    if (!g.length || (sum < f * 0.7 && h !== home)) continue; for (const s of g) taken.add(s.id);
    const foe = [...m.foes.values()].filter((q) => t - q.at < 200 && near(q, h, h === home ? far : 12)).sort((a, b) => dist(a, h) - dist(b, h))[0]; go(85, g, foe ? m.where(foe, 40) : h, g.length > 1 && sum > f ? 'surround' : 'fight', 'd' + (h.id || 'home') + (t / 200 | 0));
  }
  team = team.filter((s) => !taken.has(s.id));
  // --- ropes. Tugs first, then whoever is near
  const end = m.ready() && m.urge() === 1;
  if (!P.rush) { const tugs = team.filter((s) => s.unit === 'tug'), b = (tugs.length && m.pickStar(tugs, 99, (q) => !q.land || q.mass < 6)) || (!end || m.left < 60 ? m.pickStar(team.filter((s) => s.unit !== 'flagship' || t < sec(60)), end ? 8 : 40) : null); if (b) { m.pull(82, b); team = team.filter((s) => s !== b.s); } }
  if (!end || m.left < 60) { const b = m.heave(team, 14); if (b) team = team.filter((s) => s !== b.s); }
  // --- eyes: one fast squad, where the news is oldest
  if (fast.length && !raid && !end && !P.home && team.includes(fast[0]) && L.lead) {
    const s = fast[0], j = m.job(s); if (t > sec(12) && !(j.look && t - j.at < 360 && !near(s, j.look, 4))) {
      let b = null, bv = -INF; for (const q of m.stars.concat(m.others)) { const k = Math.min(900, q.age || 0) * 0.05 - dist(q, s) * 0.5 + (q.gripMax ? 12 : q.mass) - m.foeAt(q, 9) * 0.05 + m.rnd() * 8; if (k > bv) { bv = k; b = q; } }
      if (b) { const at = toward(b, home, 7); m.want(55, { type: 'move', squad: s.id, ...int(at), then: 'back' }, () => { j.look = at; j.at = t; j.sig = 'look'; }); }
    }
    if (live.length > 3 || t < sec(60)) team = team.filter((q) => q !== s);
  }
  const idleTugs = team.filter((s) => s.unit === 'tug'); team = team.filter((s) => s.unit !== 'tug');
  if (idleTugs.length && team.length && L.lead) go(42, idleTugs, toward(mid(team), home, 4), 'back', 'mend' + (t / 300 | 0)); // nothing to pull: mend
  // --- one army, not a string of squads: whoever is far behind waits near home until there are enough to go after the others
  if (team.length > 2 && !P.home && !P.rush && L.lead && !m.no.has('mass')) {
    let core = null, bv = 0; for (const s of team) { const k = m.ourAt(s, 9); if (k > bv) { bv = k; core = s; } }
    const main = team.filter((s) => near(s, core, 9)), rest = team.filter((s) => !main.includes(s)), sum = (l) => l.reduce((a, s) => a + worth(s), 0), mc = mid(main);
    if (rest.length && main.length && (m.left > 60 || m.push)) { const enough = sum(rest) > Math.max(220, sum(main) * 0.4), at = near(mid(rest), mc, 13) || enough ? mc : toward(home, mc, Math.min(10, dist(home, mc))); go(61, rest.filter((s) => s.state !== 'fight'), at, 'fight', (enough ? 'after' : 'wait') + (t / 240 | 0), 200); team = main; }
  }
  // --- the rest together: the squad at one of their ropes, or the core
  if (team.length && !P.home) {
    const c = mid(team), my = team.reduce((a, s) => a + worth(s), 0), u = m.urge(), big = m.foeAt(c, 13, 170); let b = null, bv = 0;
    // a body bigger than ours is coming: not one squad after the other. Home, where the new ones stand, and then all at once
    if (L.lead && !m.no.has('fallback') && big > my * (m.push ? 2.2 : u === 1 || t < (m.calmTill || 0) ? 1.6 : 1.2) && big > 200 && dist(c, home) > 8 && !(m.rival && dist(c, m.rival) < 10)) { go(79, team, toward(home, c, 4), 'back', 'gather' + (t / 200 | 0)); if (!(t < (m.calmTill || 0) + 200)) m.calmTill = t + 300; m.chores(toward(home, c, 5)); m.buy({ frigate: 3, lancer: 3, picket: 2 }); return; }
    if (m.begun(30)) ({ b, bv } = m.prey(c, my));
    if (u !== 1 && L.lead) { const q = m.race(c, 2.6); if (q) { const k = 34 + q.mass * 2 - dist(q, c) * 0.4; if (k > bv) { bv = k; b = q; } } }
    if (m.rival && m.ready()) { const r = m.rival, g = m.foeAt(r, 12), k = (u === 1 ? 200 : 32) + 40 * (1 - r.grip / r.gripMax) - dist(r, c) * 0.3 - Math.max(0, g - my) * (u === 1 ? 0 : 0.4); if (k > bv) { bv = k; b = r; } }
    if (b) {
      const lone = team.filter((s) => dist(s, c) > 7), d = dist(c, b), g = m.foeAt(b, 9), hot = team.some((s) => s.state === 'fight') || m.foeAt(c, 9, 160) > 0;
      if (!hot && lone.reduce((a, s) => a + worth(s), 0) > my * 0.3 && d > 14 && (u !== 1 || m.left > 100)) { go(60, team, toward(c, b, 1), 'fight', 'join' + b.id + (t / 240 | 0)); }
      else if (!hot && team.length > 2 && L.lead && d > 17 && !m.no.has('steps')) go(63, team, toward(c, b, 8), 'fight', 'step' + b.id + Math.round(d / 7), 200); // the quick ones must not be there before the heavy ones
      else if (b === m.rival && g < my * 0.4 && (d < 16 || !hot)) go(66, team, toward(b, c, 2.5), 'ignore', 'hook' + b.id); // nobody left there: stand still and hang the hooks
      else go(63, team, b === m.rival ? toward(b, c, 3) : b, team.length > 1 && my > g * 0.9 ? 'surround' : 'fight', 't' + b.id + (g > 0));
    } else go(40, team, toward(home, m.rival || { x: 0, y: 0 }, t < sec(150) ? 9 : 14), 'fight', 'front' + (t / 900 | 0), 600);
  } else if (team.length) go(40, team, toward(home, { x: 0, y: 0 }, 4), 'hold', 'home', 700);
  // --- a lamp where the fight is
  const small = (me.pulled || []).filter((q) => q.kind === 'iron' && !q.fling).length;
  if (small >= 2 && t >= (me.lampAt || 0) && t > sec(200) && m.rival && L.lead && !m.no.has('ignite')) { const f = team.filter((s) => s.state === 'fight' && U(s.unit).cls === 'far'); if (f.length > 1) m.want(58, { type: 'ignite', ...int(mid(f)) }); }
  // --- we are where the flag is: not on a squad that is about to go
  if (me.flag && L.lead && !m.no.has('flag') && t - (m.lastFlag || -999) > 300) {
    const on = live.find((s) => s.id === me.flag.squad), big = line.filter((s) => s.hp > s.hpMax * 0.6 && !m.rope(s) && s.unit !== 'picket').sort((a, b) => m.ourAt(b, 8) - m.ourAt(a, 8) || b.hp - a.hp)[0];
    if (big && big !== on && (!on || on.hp < on.hpMax * 0.35)) m.want(83, { type: 'flag', squad: big.id }, () => { m.lastFlag = t; });
  }
  m.chores(P.home ? toward(home, { x: 0, y: 0 }, 4) : m.urge() === 1 && m.rival ? toward(home, m.rival, 18) : toward(home, m.rival || { x: 0, y: 0 }, t < sec(150) ? 9 : 14));
  m.buy({ frigate: 3, lancer: 3, picket: m.road() === 'dark' ? 4.5 : 2.4, tug: live.some((s) => s.unit === 'tug') || t < sec(50) || m.left < 200 || P.quota === 0 ? 0 : 1 }, P.rush ? ['picket', 'picket'] : early ? ['picket', 'picket'] : []);
}
