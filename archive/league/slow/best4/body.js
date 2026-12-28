// The body: a copy of js/bot/slow.js (27 Dec) with the coach's changes behind switches, F = m.F.
// The Slow: one thought at a time, for everybody inside one circle. A small body thinks fast; a scattered one falls apart.
import { DATA, TPS, priceOf, U, C, dist, near, mid, toward, worth, sec, INF, clamp } from '../tree/js/bot/mind.js';

const wait = (r) => 2 * r / (DATA.LIGHT || 123);       // ticks light needs to cross a circle
const ring = (list) => { const c = mid(list); let r = 0; for (const s of list) r = Math.max(r, dist(s, c) + (s.state === 'move' ? 1.6 + (s.age || 0) * 0.01 : 0)); return { ...c, r: r + 1.2 }; }; // who walks is no longer quite where the light shows it
export function body(m) { const F0 = m.F, H = m.H, vs = m.rival ? m.v.players[m.rival.owner].faction : '', F = { ...F0, ...(F0[vs] || {}) };
  const { t, me, home, L, P } = m; let live = m.live; let watch = F.keepers ? keepers(m, H, F) : 0; if (F.raid) live = raid(m, H, F, live); live = live.filter((s) => !(H.kept || []).includes(s.id)); if (F.guard && t > sec(F.guard) && !m.no.has('guard')) { live = guards(m, H, live, F.men || 3, F.per || 3); if (F.per) { const G = m.live.filter((s) => (H.guards || []).includes(s.id) && near(s, home, 9)); if (live.length < m.live.length) watch += G.reduce((a, s) => a + worth(s), 0); } } const LINK0 = DATA.MIND.link / C, ROOT0 = DATA.MIND.root / C, CUT = DATA.MIND.cut / TPS, longer = m.road() === 'long' ? ((DATA.PLEDGE || {}).long || 100) / 100 : 1, LINK = LINK0 * longer, ROOT = ROOT0 * longer; if (!live.length) { m.buy({ bulk: 1, spine: 1 }); return; }
  if (F.keepers && H.wantBulk && live.length > 3 && !(me.queue || []).concat(me.reserve || []).some((q) => q.unit === 'bulk') && !live.some((s) => s.unit === 'bulk')) m.buy({ bulk: 1 }); else m.buy(F.mix ? { ...F.mix, root: F.root0 && t > sec(100) ? 0 : live.some((s) => s.unit === 'root') ? 0.3 : t > sec(60) ? 1.5 : 0.4 } : { bulk: 2.6, spine: 3, mote: 2, root: live.some((s) => s.unit === 'root') ? 0.3 : t > sec(60) ? 1.5 : 0.4 }, P.rush ? ['mote', 'bulk'] : []);
  m.twin = 0; const say = (w, list, act, to) => {
    if (F.dodge && act === 'go' && !(m.rival && near(to, m.rival, 4))) to = H.off(to); const c = ring(list); if (me.will && m.road() === 'twin' && !me.will2 && me.will.r <= 6 * C && c.r <= 6 && !list.some((s) => near(s, me.will, me.will.r / C + 0.5)) && !m.twin) { m.twin = 1; m.want(w, { type: 'will', x: Math.round(c.x), y: Math.round(c.y), r: Math.round(clamp(c.r, 1.5, 6) * C), act, tx: Math.round(to.x), ty: Math.round(to.y) }, () => { for (const s of list) { const j = m.job(s); j.sig = act; j.at = t; j.to = to; if (act === 'strike') H.struck.set(s.id, t); } }); return true; }
    if (me.will && !(w >= 92 && me.will.act === 'go')) return false; const cmd = { type: 'will', x: Math.round(c.x), y: Math.round(c.y), r: Math.round(clamp(c.r, 1.5, 48) * C), act, tx: Math.round(to.x), ty: Math.round(to.y) };
    if (me.will) { m.want(w + 1, { type: 'unwill' }); return false; }
    m.want(w, cmd, () => { for (const s of list) { const j = m.job(s); j.sig = act; j.at = t; j.to = to; if (act === 'strike') H.struck.set(s.id, t); } }); return true;
  };
  // the body: everybody within reach of everybody. The largest lump is me; the others are on their way back
  const lumps = []; for (const s of live) { const hit = lumps.filter((q) => q.some((x) => near(x, s, LINK * 0.96))); if (!hit.length) lumps.push([s]); else { hit[0].push(s); for (const h of hit.slice(1)) { hit[0].push(...h); lumps.splice(lumps.indexOf(h), 1); } } }
  const sumOf = (l) => l.reduce((a, s) => a + worth(s), 0); lumps.sort((a, b) => sumOf(b) - sumOf(a));
  const all = lumps[0], body = all.filter((s) => !m.rope(s)), c = mid(all), my = sumOf(all), end = m.ready() && m.urge() === 1;
  const thrown = m.rival && m.v.players[m.rival.owner].faction === 'fall' && t > sec(100) && L.lead && !P.rush && false; // tried: a guard at home against the thrown ones. It only made the body smaller (Slow v Fall 36 -> 14 %) // they come out of the sky, and to an empty house if there is one
  m.chores(thrown || m.push ? toward(home, c, 5) : toward(c, home, 2)); // the young ones walk to where the body is
  if (F.dodge) for (const l of lumps) { const q = mid(l), to = H.off(q), free = l.filter((s) => !m.rope(s)), j = m.job(l[0]); if (dist(q, to) > 1.2 && t - (j.dodge || -999) > 60 && say(96, free.length ? free : l, 'go', to)) { j.dodge = t; break; } }
  // --- a thread is fraying: draw together before that part starts to think for itself
  const fray = live.filter((s) => s.cutIn > 0 && s.cutIn < CUT * 15).sort((a, b) => a.cutIn - b.cutIn)[0];
  if (fray && t - (m.job(fray).back || -999) > 120) { const lump = lumps.find((l) => l.includes(fray)).filter((s) => !m.rope(s) || s.cutIn < 120), near1 = live.filter((s) => s !== fray).sort((a, b) => dist(a, fray) - dist(b, fray))[0]; if (lump.length && near1 && say(94, lump, 'go', toward(near1, fray, 5))) m.job(fray).back = t; }
  else { const far = lumps.slice(1).filter((l) => !l.some((s) => m.rope(s)) && dist(mid(l), c) > 9 && !((thrown || m.push) && near(mid(l), home, 11) && sumOf(l) < Math.max(230, my * 0.45)))[0]; if (far && t - m.job(far[0]).at > 160) say(72, far, 'go', c); }
  // --- we are about to go far: one part stays behind on purpose and guards the house by its own mind
  if (!m.stayed && L.lead && !P.rush && !P.home && !m.no.has('stay') && m.urge() > 0 && live.length >= 6 && dist(c, home) < 22 && t > sec(150)) {
    const g = live.filter((s) => near(s, home, 13) && !m.rope(s) && s.hp > s.hpMax * 0.6 && s.unit !== 'root' && !live.some((x) => x !== s && near(x, s, 1.7))).sort((a, b) => priceOf(b.unit) - priceOf(a.unit))[0]; if (g && say(73, [g], 'hold', g)) m.stayed = true; }
  // --- the stray part: a circle over it and two of ours takes it back
  const lost = [...m.foes.values()].find((f) => f.owner === 3 && !m.stayed && !F.keepers && t - f.at < 300 && near(f, c, 16)); if (lost && body.length > 1 && !end) { if (!near(lost, c, 5)) say(70, body, 'go', lost); else say(80, body.concat([lost]), 'close', lost); }
  const f0 = (x) => m.foeAt(x, 7, 160);
  // --- one blow: as many as can reach, aimed where they will be when light has crossed us
  const guns = all.filter((s) => !s.cd && !(F.cold && t - (H.struck.get(s.id) || -999) < 262)), foes = [...m.foes.values()].filter((f) => t - f.at < 140);
  if (guns.length >= Math.min(3, all.length) && !m.miss() && !m.no.has('strike')) {
    const q = ring(guns), lead = wait(q.r * C) + 4; let b = null, bv = 60;
    for (const f of foes) { const at = m.where(f, lead), n = guns.filter((s) => dist(s, at) < (U(s.unit).range || 1500) / C + 0.5).length; let k = 0; for (const g of foes) if (near(m.where(g, lead), at, 2)) k += worth(g); k *= n / guns.length * (0.7 + 0.15 * n); if (n >= 2 && k > bv) { bv = k; b = { at, l: guns.filter((s) => dist(s, at) < (U(s.unit).range || 1500) / C + 0.5) }; } }
    if (b && ring(b.l).r < 11) say(93, b.l, 'strike', b.at);
  }
  // --- losing: close up towards home. Something falling on us: the same
  const f = m.foeAt(c, 10, 160), falling = (m.v.flying || []).some((q) => q.owner !== m.p && near({ x: q.x + q.vx / 16 * 30, y: q.y + q.vy / 16 * 30 }, c, 6));
  if (!P.rush && t - (m.closed || -999) > 180 && ((f > my * 1.6 && !near(c, home, 6)) || (falling && ring(all).r < 7 && !m.miss()))) { if (say(91, body.length ? body : all, 'close', falling ? c : toward(c, home, 6))) m.closed = t; }
  // --- the spring: a siege that is too big is let in. We step aside, the core slips to 70 %, the stars go out among them, and then all of us on what is left
  if (F.spring && t > sec(60)) { const f = m.foeAt(home, 12, 160), S = me.stood && t - me.stood < 500, b = foes.filter((q) => q.owner !== 3 && near(q, home, 13)); const near0 = dist(c, home) < 20, share = home.grip / home.gripMax;
    if (me.canStand && f > 150 && m.mass >= 10 && (home.slip || f > m.ourAt(home, 12) * 0.6 || share < 0.55)) m.want(98, { type: 'stand' });
    if (S && f > 60 && near0 && b.length) { const x = mid(b), j = m.job(all[0]); if (!(j.sig === 'go' && j.to && near(j.to, x, 3) && t - j.at < 80)) say(92, all, 'go', x); return; }
    if (!me.stood && m.mass >= 12 && f > my * 1.1 && near0 && f > 200) { H.aside = H.aside || { s: (mid(b).x - home.x) * -home.y + (mid(b).y - home.y) * home.x > 0 ? -1 : 1, t }; if (t - H.aside.t < sec(50)) { const R = dist(home, { x: 0, y: 0 }) || 1, k = H.aside.s * 11 / R, to = { x: home.x - home.y * k, y: home.y + home.x * k }, j = m.job(all[0]); if (!(j.to && near(j.to, to, 3) && t - j.at < 200) && !all.every((s) => near(s, to, 4))) say(90, all, j.shut && t - j.shut < 300 ? 'go' : 'close', to); if (all[0]) j.shut = j.shut || t; return; } } else if (f < 60) H.aside = null; }
  // --- a bigger one in the open: home in time, armoured first
  if (F.shy && m.rival && t > sec(40) && dist(c, home) > 9 && dist(c, m.rival) > 13) { const f = m.foeAt(c, 13, 170); if (f > 200 && f > my * F.shy * (F.rich && me.money > 500 && (me.reserve || []).length > 1 ? F.rich : 1)) { H.shyTill = t + 160; if (t - (H.shut || -999) > 260 && say(91, body.length ? body : all, 'close', toward(c, home, 7))) { H.shut = t; return; } } if (t < (H.shyTill || 0)) { const to = toward(c, home, Math.min(14, dist(c, home) - 3)), j = m.job((body[0] || all[0])); if (!(j.sig === 'go' && t - j.at < 90)) say(90, body.length ? body : all, 'go', to); return; } }
  if (F.house && m.rival && m.v.players[m.rival.owner].faction === 'fall' && t < sec(60)) {
    const air = (m.v.flying || []).filter((q) => q.unit !== 'star' && q.owner !== m.p).length, near0 = foes.filter((q) => q.owner !== 3 && near(q, home, 12)); if (air >= 3 && t < sec(14)) H.dive = true;
    if (H.dive && (t < sec(28) || near0.length)) { const x = near0.sort((a, b) => dist(a, home) - dist(b, home))[0]; const to = x ? m.where(x, 20) : toward(home, { x: 0, y: 0 }, 2.5), j = m.job(all[0]); if (!(j.sig === 'go' && j.to && near(j.to, to, 2.5) && t - j.at < 90) && !all.every((s) => near(s, to, 2.5) && !x)) say(89, all, 'go', to); return; } }
  if (F.open && t < sec(F.open)) { // the first minute in front of the own house: its three stars, everybody inside the threads, and whoever comes meets all of us
    const b = m.pickStar(body, 14, (q) => dist(q, home) < (F.lane || 15)); if (b) m.pull(82, b);
    const x = foes.filter((q) => q.owner !== 3 && near(q, toward(home, { x: 0, y: 0 }, 9), 13)).sort((a, b) => dist(a, c) - dist(b, c))[0], to = x && f0(x) < my * 1.4 ? m.where(x, 20) : toward(home, { x: 0, y: 0 }, 11), j = m.job(body[0] || all[0]);
    if (body.length && !body.every((s) => near(s, to, x ? 2.5 : 5)) && !(j.sig === 'go' && j.to && near(j.to, to, 2.5) && t - j.at < (x ? 90 : 300))) say(86, body, 'go', to); return; }
  if (m.opening === 'blow' && t < sec(24) && L.lead && !P.rush && P.quota && !P.home) { // together onto whoever stands at a rope beyond the lamp
    const x = m.prey(c, my * 1.3).b, q = x || toward({ x: 0, y: 0 }, m.rival || { x: 0, y: 0 }, 4); const o = m.job(all[0]); if (!(o.to && near(o.to, q, 2.5) && t - o.at < 160)) { say(88, all, 'go', q); return; } if (t < sec(16)) return;
  }
  if (m.opening === 'centre' && t < sec(45) && L.lead && !P.rush && P.quota) { // the lamp first: everybody forward, and a heavy star for whoever comes within reach
    const b = m.pickStar(body, 19.5, (q) => q.mass >= 8 && !q.land); if (b) { m.pull(89, b); return; } if (t < sec(8)) { say(88, all, 'go', toward({ x: 0, y: 0 }, home, 3)); return; }
  }
  const go = (w, list, to, again = 220) => { if (!list.length) return false; const o = mid(list); if (list.length > 2 && L.lead && dist(o, to) > 12) { if (ring(list).r > 8.5 && !list.some((s) => s.state === 'fight')) return say(w, list, 'go', o); to = toward(o, to, 10); again = Math.min(again, 110); } // in steps: the quick ones must not run ahead of the heavy ones
    const stale = list.filter((s) => { const j = m.job(s); return !(j.to && j.sig === 'go' && near(j.to, to, 2.5) && t - j.at < again); }); if (stale.length < Math.max(1, list.length * 0.5) || list.every((s) => near(s, to, 2.6))) return false; return say(w, list, 'go', to); };
  // --- his last stand: 200 to everybody within seven cells, a squad for every four of mass, blows 40 % harder for 25 s. Three hang on the core, the others stand outside; and when it comes we are gone, armoured, until it is over
  if (F.siege && m.rival) { const S = (m.v.stands || []).find((q) => q.owner === m.rival.owner); if (S) H.stood = true; const left = !S || F.face && my > m.foeAt(m.rival, 15, 120) * F.face ? 0 : S.until - t; // running from it with slow ones, armoured and silent, has cost whole armies: whoever is as strong stays and fights
    if (left > 60 && dist(c, m.rival) < 16) { const to = toward(m.rival, near(c, m.rival, 1.5) ? home : c, 17); if (t - (H.fled || -999) > 125 && say(97, all, 'close', toward(c, to, 8))) H.fled = t; else if (H.fled) go(96, all, to, 100); return; }
    if (left > 60 && !near(c, home, 20) && dist(c, m.rival) < 24) return; }
  const siege = (w) => { const r = m.rival, d = dist(c, r); if (!F.siege || H.stood || body.length < 5) return go(w, body, toward(r, c, 2), 120); if (d > 12.5) return go(w, body, toward(r, c, 9.2), 120);
    const at = body.filter((s) => near(s, r, 5.2)), rest = body.filter((s) => !near(s, r, 5.2)); if (at.length >= 3) { const x = rest.filter((s) => dist(s, r) < 7.3); return x.length > 1 ? go(w, x, toward(r, mid(x), 9), 200) : false; }
    const van = rest.slice().sort((a, b) => dist(a, r) - (a.unit === 'bulk' ? 3 : 0) + (a.unit === 'root' ? 4 : 0) - dist(b, r) + (b.unit === 'bulk' ? 3 : 0) - (b.unit === 'root' ? 4 : 0)).slice(0, 3 - at.length); if (van.some((s) => { const j = m.job(s); return j.sig === 'go' && near(j.to, r, 4) && t - j.at < 140; })) return false; return say(w, van, 'go', toward(r, mid(van), 2.4)); };
  // --- breath: refitting is half the price of building and mends everybody at once, but only at home. So out of the fight before anybody is lost, home, whole again, and back
  if (F.breathe && t > sec(50) && all.length > 1) { const [lo, hi] = F.breathe, hp = all.reduce((a, s) => a + s.hp / s.hpMax * priceOf(s.unit), 0) / all.reduce((a, s) => a + priceOf(s.unit), 0), r0 = m.rival, win = r0 && near(c, r0, 9) && r0.grip < r0.gripMax * 0.5, f = m.foeAt(c, 9, 160), late = m.tide && m.tide.low && m.tide.behind && m.left < 40;
    if (!H.breath && hp < lo && me.money > 120 && !win && !late && f > my * (F.brave || 0.45)) H.breath = t; if (H.breath && (hp > hi || me.money < 40 || win || late || t - H.breath > sec(45))) H.breath = 0;
    if (H.breath) { if (dist(c, home) > 7) { const hot = m.foeAt(c, 7, 100) > 80; if (hot && t - (H.shut || -999) > 260 && say(95, body.length ? body : all, 'close', toward(c, home, 8))) { H.shut = t; return; } const l = body.length ? body : all, j = m.job(l[0]), to = toward(home, c, 4); if (!(j.sig === 'go' && j.to && near(j.to, to, 3) && t - j.at < 160)) say(94.5, l, 'go', to); return; }
      if (f < 60) return; } }
  // --- finishing: the whole body to his home, in steps, and what is young stays and guards ours
  if (F.tide && m.tide && m.tide.low && m.push && m.power < m.foePower(m.rival.owner) * 0.85 && m.left > 50) m.push = false;
  if (m.push && body.length > 1 && (F.commit ? inTime(m, c) : !m.danger())) { siege(90); return; }
  // --- somebody at our core or at a rope
  const wide = m.watch(c), post = [home, ...m.stars.filter((q) => q.by === m.p && q.state === 'winched')].map((h) => ({ h, f: m.foeAt(h, h === home ? wide : 8, 200) })).filter((q) => q.f > (q.h === home && watch ? watch * 1.4 : 25)).sort((a, b) => b.f - a.f)[0];
  // --- the tide: a star that cannot be bound in time holds nothing any more, but thrown from where it lies, for nothing, it takes 12 of his grip for every mass
  if (F.stone && m.tide && m.rival && body.length > 1) { const left = m.left, r0 = m.rival, busy = m.stars.some((q) => q.state === 'winched' && q.by === m.p);
    if (t > sec(F.stone)) { let b0 = null, v0 = 0; const lines = me.lines || { used: 0, max: 2 };
      if (lines.used < lines.max) for (const q of m.stars) { if (q.sent || q.state === 'winched' && q.by === m.p || t - (m.asked.get(q.id) || -999) < 300 || q.mass < 4) continue; const bind = left > 62 + (q.progMax - q.prog) / (DATA.WINCH.rate.slow * TPS) + 8, fly = (q.progMax - q.prog) / (DATA.WINCH.rate.slow * 2 * TPS) + dist(q, r0) / 6 + 3; if (bind && !(F.stoneAll && !q.land) || fly > left) continue;
        for (const s of body) { const d = dist(s, q); if (d > 19 || m.foeAt(q, 7) > my * 0.8 || !(near(q, c, F.tight || 12) || near(q, home, 14))) continue; const v = q.mass * 3 - d; if (v > v0) { v0 = v; b0 = { q, s }; } } }
      if (b0) H.toss(83, b0.q.id, b0.s.id, r0);
      // and those in our own ring that are still loose when it is too late
      const L = (me.pulled || []).filter((q) => !q.fling && !q.pledged && q.boundAt && q.boundAt > t + left * TPS - 40 && me.money >= q.mass * 10 && left > 12 + dist(home, r0) / 6 + 2).sort((x, y) => y.mass - x.mass)[0]; if (L && !(me.pulled || []).some((q) => q.fling)) m.want(82.5, { type: 'fling', star: L.id, x: Math.round(r0.x), y: Math.round(r0.y) }); }
    // idle money at the very end: every mass of a bound star costs us 10 and him 12
    if (F.empty && m.tide.low && left < 75 && left > 26 && me.used + 100 > me.cap && me.money > 300 && !(me.pulled || []).some((q) => q.fling)) { const q = (me.pulled || []).filter((x) => !x.pledged && x.mass * 10 + 100 < me.money).sort((x, y) => y.mass - x.mass)[0]; if (q) m.want(81.5, { type: 'fling', star: q.id, x: Math.round(r0.x), y: Math.round(r0.y) }); }
  }
  // --- ropes cost no thought, but whoever holds one is a limb: only what the body can keep in reach
  const brief = (q, s) => (q.progMax - q.prog) / (DATA.WINCH.rate.slow * TPS) + Math.max(0, Math.min(...live.map((x) => (x === s ? INF : dist(x, q) - LINK * 0.85))) * 2) / 3 < CUT - 3; // a limb far out thinks for itself after twenty seconds: what is done sooner is no risk
  if (!P.rush && (!end || m.left < 60) && !(post && body.length < 3)) {
    const held = (q, s) => near(q, home, 11.5) || live.some((x) => x !== s && near(x, q, x.unit === 'root' ? ROOT * 0.9 : LINK * 0.9)) || brief(q, s), early = t < sec(25) && L.lead, b = m.pickStar(body.filter((s) => !early || s.unit !== 'root'), end ? 6 : 19.5, early ? null : F.tight && t > sec(60) ? (q, s) => held(q, s) && (dist(q, c) < F.tight || near(q, home, 11)) : held);
    if (b) { m.pull(82, b); return; }
    const far = !post && (!me.lines || me.lines.used === 0) ? m.pickStar(body, 40) : null; if (far && !end && !(b && early) && !(F.sit && t > sec(F.sit) && dist(far.q, home) > (F.reach || 26))) { go(75, body, toward(far.q, c, 3), 260); return; }
  }
  if (post && body.length && (post.h === home || post.f < my * 1.6)) { const x = foes.filter((q) => near(q, post.h, post.h === home ? wide : 12)).sort((a, b) => dist(a, post.h) - dist(b, post.h))[0]; go(85, body, x ? m.where(x, 30) : post.h, 140); return; }
  if (!end || m.left < 60) m.heave(body, 9);
  // --- a star is coming down: the whole body, in time
  if (!end && body.length && L.lead) { const q = m.race(c, 2.3, 8); if (q && !(F.sit && t > sec(F.sit) && dist(q, home) > (F.reach || 26))) { go(74, body, q, 200); return; } }
  // --- while a rope runs, the body stays close to that limb
  const limb = live.filter((s) => m.rope(s)); if (limb.length && !end && m.urge() < 1) { const l = mid(limb); if (dist(l, c) > 4 && body.length) go(66, body, l, 300); if (!m.stars.some((q) => q.state === 'winched' && q.by !== m.p && q.by >= 0 && near(q, l, 14))) return; }
  // --- worn out: home, where wounds close
  const full = all.reduce((a, s) => a + s.hp, 0) / (all.reduce((a, s) => a + s.hpMax, 0) || 1); m.worn = m.worn ? full < 0.85 : full < 0.5; if (m.worn && !end && body.length && L.lead && t > sec(60)) { go(64, body, toward(home, c, 4), 500); return; }
  if (F.drum && body.length > 2) { const q = body.filter((s) => s.state === 'fight'); if (q.length >= Math.max(3, body.length * 0.5)) { const f0 = m.foeAt(c, 9, 160), x = foes.filter((f) => f.owner !== 3 && near(f, c, 9)).sort((a, b) => dist(a, c) - dist(b, c))[0]; if (x && f0 < my * 1.5 && t - (H.beat || -999) > F.drum) { if (say(65, body, 'go', toward(c, x, 1))) H.beat = t; return; } } }
  if (!body.length) return; if (P.home) { go(38, body, toward(home, { x: 0, y: 0 }, 3), 900); return; }
  // --- forward, as one
  if (F.tide && m.tide && m.tide.low && !m.tide.behind && !m.push) { go(62, body, toward(home, { x: 0, y: 0 }, 5), 400); return; }
  const sit = F.sit && t > sec(F.sit) && !m.push; if (sit) { go(38, body, toward(home, { x: 0, y: 0 }, F.at || 5), 500); return; }
  let b = null, bv = 0; if (m.begun(m.opening ? 10 : 30)) ({ b, bv } = m.prey(c, my));
  if (m.rival && m.ready()) { const k = (end ? 200 : 32) + 40 * (1 - m.rival.grip / m.rival.gripMax) - dist(m.rival, c) * 0.3 - Math.max(0, m.foeAt(m.rival, 12) - my) * (end ? 0 : 0.4); if (k > bv) { bv = k; b = m.rival; } }
  if (F.keep && b) { const g = H.goal, id = b === m.rival ? 'core' : b.id; if (g && g.id !== id && t - g.at < F.keep && bv < g.v * 1.4 && !near(g.b, c, 3)) b = g.id === 'core' ? m.rival : g.b; else H.goal = { id, b, v: bv, at: g && g.id === id ? g.at : t }; }
  if (b === m.rival && F.siege && dist(c, b) < 14) siege(63); else if (b) go(63, body, b === m.rival ? toward(b, c, 2.5) : b, 260); else go(40, body, toward(home, m.rival || { x: 0, y: 0 }, t < sec(150) ? 8 : 13), 700);
}

// Once on the way: whose house falls first? Only if it is ours the body turns round. Half a way back and forth has lost more matches than any fight
function inTime(m, c) {
  const { home: h, rival: r } = m, k = (DATA.CORE.hookRate || 10), far = m.foeAt(r, 10, 200), ours = m.ourAt(r, 10), at = m.foeAt(h, 9, 200); if (at < 60) return true;
  const n = Math.max(1, Math.min(3, (h.hooks || []).filter((q) => q.on).length)), slip = h.slip || m.ourAt(h, 10) * 3 < at, his = h.grip / (k * n * (slip ? 3 : 1)) + ((h.hooks || []).some((q) => q.on) ? 0 : 8);
  const mine = Math.max(0, dist(c, r) - 3) / 2.3 + ((r.hooks || []).some((q) => q.on) ? 0 : 8) + r.grip / (k * 3 * (far * 3 < Math.max(ours, m.ourAt(c, 9)) ? 3 : 1)), back = Math.max(0, dist(c, h) - 5) / 2.3;
  return mine < his + 3 || back > his; // too late for home in any case: then his
}

function guards(m, H, live, men, per) {
  const G = H.guards = (H.guards || []).filter((id) => live.some((s) => s.id === id)), all = live.reduce((a, s) => a + worth(s), 0), rank = (s) => (s.unit === 'bulk' ? 3 : s.unit === 'spine' ? 2 : 1);
  for (const s of live.slice().sort((a, b) => rank(b) - rank(a))) if (G.length < Math.min(men, per === 'late' ? Math.max(0, Math.floor((live.length - 8) / 2)) : Math.floor(live.length / per)) && !G.includes(s.id) && s.unit !== 'root' && near(s, m.home, 11) && !m.rope(s)) G.push(s.id);
  const L = live.filter((s) => G.includes(s.id)), rest = live.filter((s) => !G.includes(s.id)); if (!L.length || rest.length < 2) return live; if (per === 'late' && live.length < 10) { H.guards = []; return live; } const post = toward(m.home, { x: 0, y: 0 }, 2.5);
  if (!m.me.will && mid(rest) && dist(mid(rest), m.home) > 9) { const c = mid(L), hot = [...m.foes.values()].filter((f) => f.owner < 3 && f.owner !== m.p && m.t - f.at < 120 && near(f, m.home, 11)), g = L.filter((s) => !s.cd && m.t - (H.struck.get(s.id) || -999) > 262);
    let r = 1.5; for (const s of L) r = Math.max(r, dist(s, c) + 1); const send = (act, to, w) => m.want(w, { type: 'will', x: Math.round(c.x), y: Math.round(c.y), r: Math.round(Math.min(r, 12) * C), act, tx: Math.round(to.x), ty: Math.round(to.y) }, () => { for (const s of L) { const j = m.job(s); j.sig = act; j.at = m.t; j.to = to; if (act === 'strike') H.struck.set(s.id, m.t); } });
    const x = hot.sort((a, b) => dist(a, c) - dist(b, c))[0]; if (x && g.length === L.length && dist(x, c) < 6) send('strike', x, 87); else if (L.some((s) => dist(s, x || post) > 5.5 && m.t - m.job(s).at > 120)) send('go', x || post, x ? 86.5 : 58); }
  return rest;
}

// two heavy ones stay at the core by the thought `hold`: they think for themselves, count as its defenders, are mended for money. -> what they are worth
function keepers(m, H, F) {
  const { t, me, home, live } = m, own = [...m.foes.values()].filter((f) => f.owner === 3 && near(f, home, 7) && t - f.at < 900), n = own.length; H.kept = [];
  if (t < sec(F.keepFrom || 100) || n >= F.keepers) return own.reduce((a, f) => a + worth(f), 0);
  const near0 = live.filter((s) => near(s, home, 14) && !m.rope(s)), rank = (s) => (s.unit === 'bulk' ? 3 : s.unit === 'spine' ? 1 : s.unit === 'mote' ? 0.5 : -9), at = toward(home, { x: 0, y: 0 }, 1.2);
  // one is chosen, sent to the core, and told to stay when it is there
  let s = live.find((x) => x.id === H.pick); if (!s) { s = near0.sort((a, b) => rank(b) - rank(a))[0]; if (!s || rank(s) < (F.keepAny ? 0.4 : 3)) { H.wantBulk = true; return own.reduce((a, f) => a + worth(f), 0); } H.pick = s.id; } H.wantBulk = false; H.kept = [s.id];
  if (!me.will) { const alone = !live.some((x) => x !== s && near(x, s, 1.7)), j = m.job(s), put = (act, to, r) => m.want(89.5, { type: 'will', x: Math.round(s.x), y: Math.round(s.y), r: Math.round(r * C), act, tx: Math.round(to.x), ty: Math.round(to.y) }, () => { j.sig = act; j.at = t; j.to = to; });
    if (near(s, at, 2.6) && alone && s.state !== 'move') put('hold', s, 1.5); else if (t - j.at > 90 || j.sig !== 'go') put('go', at, 1.5); }
  return own.reduce((a, f) => a + worth(f), 0);
}
// idle money: three of us go round the side to his core and hang on; whoever does not come back is paid for already
function raid(m, H, F, live) {
  const { t, me, home, rival: r } = m; let G = (H.raid || []).filter((id) => live.some((s) => s.id === id)); if (!r) return live;
  if (!G.length && t > sec(F.raid) && t - (H.raidAt || -9999) > sec(F.raidEvery || 40) && me.used > me.cap - 120 && (me.reserve || []).length > 1 && live.length >= 7 && !(m.tide && m.tide.low && !m.tide.behind)) {
    const free = live.filter((s) => !m.rope(s) && !(H.kept || []).includes(s.id) && s.hp > s.hpMax * 0.6 && s.unit !== 'root'), sd = H.side = -(H.side || 1), d = dist(home, r) * C || 1, px = -(r.y - home.y) / d * sd, py = (r.x - home.x) / d * sd; let b = null;
    for (const s of free) { const g = free.slice().sort((x, y) => dist(x, s) - dist(y, s)).slice(0, 3), q = ring(g), all = live.filter((x) => near(x, q, q.r)); if (q.r > 5.5 || all.length > 4 || all.length < 3 || all.some((x) => x.unit === 'root')) continue; const v = all.filter((x) => x.unit === 'mote').length * 3 - all.length * 2 - all.filter((x) => x.unit === 'bulk').length * 3 + (q.x * px + q.y * py) / C * 0.15; if (!b || v > b.v) b = { v, all }; }
    if (b) { G = b.all.map((s) => s.id); H.raidAt = t; H.way = { x: px * 22 * C, y: py * 22 * C }; H.passed = false; } }
  H.raid = G; if (!G.length) return live; const L = live.filter((s) => G.includes(s.id)), c = mid(L); if (dist(c, H.way) < 7 || dist(c, r) < 24) H.passed = true;
  if (!me.will && !L.every((s) => near(s, r, 4.6))) { const to = H.passed ? toward(r, c, 2.4) : H.way, q = ring(L), j = m.job(L[0]); if (!(j.sig === 'go' && j.to && near(j.to, to, 2.5) && t - j.at < 200)) m.want(H.passed ? 84 : 83, { type: 'will', x: Math.round(q.x), y: Math.round(q.y), r: Math.round(clamp(q.r, 1.5, 12) * C), act: 'go', tx: Math.round(to.x), ty: Math.round(to.y) }, () => { for (const s of L) { const k = m.job(s); k.sig = 'go'; k.at = t; k.to = to; } }); }
  return live.filter((s) => !G.includes(s.id));
}
