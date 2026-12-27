// Scripted players for trying the rules. They read only view(). Not the game's bots.
import { UNITS, ROSTER, BEATS, THROW, D, S, aim, willDelay } from '../js/sim/index.js';
const dist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
const mean = (L) => ({ x: L.reduce((a, s) => a + s.x, 0) / L.length, y: L.reduce((a, s) => a + s.y, 0) / L.length });
// pull: wanted mass against a common curve; attack: own strength needed against the guessed foe; from: first second away from home
export const STYLES = {
  normal: { pull: 1, attack: 1.0, from: 60 }, greed: { pull: 9, attack: 1.3, from: 240 }, none: { pull: 0, attack: 0.9, from: 40 },
  turtle: { pull: 1, attack: 99, from: 9999, home: true }, rush: { pull: 0.4, attack: 0.5, from: 20 }, spite: { pull: 9, attack: 1.0, from: 60, spite: true }, centre: { pull: 1, attack: 1.0, from: 60, centre: true }, peace: { pull: 1, attack: 99, from: 9999, peace: true },
};
export function player({ style = 'normal', seed = 1, every = 12 } = {}) {
  const st = { ...STYLES[style] }, foes = new Map(), last = {}; let r = seed * 7919 + 13, mode = 'home', since = -9999; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
  st.attack *= 0.85 + rnd() * 0.3; st.pull *= 0.8 + rnd() * 0.4;
  const val = (e) => UNITS[e.unit].cost * e.hp / e.hpMax;
  function think(v) {
    const t = v.tick, me = v.me, out = []; if (me.out || v.result) return out;
    for (const e of v.squads) if (e.owner !== me.id && e.owner < 3 && e.visible) { const o = foes.get(e.id), f = { t, seen: e.seen, x: e.x, y: e.y, vx: 0, vy: 0, owner: e.owner, unit: e.unit, hp: e.hp, hpMax: e.hpMax }; if (o && e.seen > o.seen && e.seen - o.seen < 40) { f.vx = (e.x - o.x) / (e.seen - o.seen); f.vy = (e.y - o.y) / (e.seen - o.seen); } else if (o && e.seen === o.seen) { f.vx = o.vx; f.vy = o.vy; } foes.set(e.id, f); }
    for (const e of v.events) if (e.type === 'squadLost') foes.delete(e.squad);
    if ((t + seed * 5) % every) return out;
    const f = me.faction, core = me.core, all = v.squads.filter((s) => s.owner === me.id), mine = all.filter((s) => s.state !== 'fly'), eny = v.squads.filter((s) => s.owner !== me.id && s.owner >= 0 && !(f === 'slow' && s.owner === 3));
    let army = mine.filter((s) => !s.star && !s.pending && !(last['q' + s.id] > v.tick - S(3)) && s.unit !== 'flagship' && s.unit !== 'tug'); const flag = mine.find((s) => s.unit === 'flagship');
    let seenP = 0; for (const [id, e] of foes) { if (t - e.t > S(70)) foes.delete(id); else seenP += val(e); }
    const rate = (c) => c.grip / c.gripMax * 40 + dist(c, core) / 256, foe = v.cores.filter((c) => c.owner !== me.id).sort((a, b) => rate(a) - rate(b))[0]; if (!foe) return out;
    const guessP = Math.max(seenP, 260 + 10 * v.players[foe.owner].mass + t / 40), power = me.power - (flag ? 150 : 0), left = v.sum ? v.sum.etaLo : 9999;
    // ---- winch
    const want = st.spite && core.grip < core.gripMax * 0.45 ? 99 : st.pull, mass = me.pulled.reduce((a, q) => a + q.mass, 0), aimMass = want * (8 + t / 220), wantsStar = me.lines.used < (st.pull > 5 ? me.lines.max : Math.min(me.lines.max, 2)) && mass < aimMass && (left > S(45) || want > 5);
    if (wantsStar && (army.length > (t < S(60) ? 0 : 1) || f !== 'man')) {
      let best = null, bs = 1e9; for (const w of v.stars) {
        if (w.state !== 'free' && w.state !== 'winched') continue; if (w.sent || (w.by === me.id && all.some((s) => s.star === w.id))) continue; if (me.money < w.mass * 10 && !(w.kind === 'neutron' && w.by < 0)) continue;
        const near = army.slice().sort((a, b) => dist(a, w) - dist(b, w))[0]; if (!near) break; if (f !== 'man' && dist(near, w) > (f === 'slow' ? D(19) : D(3.6))) continue; if (dist(w, core) > dist(w, foe) * 1.1 && st.pull < 5) continue;
        const danger = eny.filter((e) => e.visible && dist(e, w) < D(9)).length, sc = -(w.mass * 55) / (dist(near, w) / 700 + (w.progMax - w.prog) / 2000 + 3) + dist(w, core) / 256 * (t < S(90) ? 0.03 : 0.08) + danger * 3 - (t < S(12) && w.kind === 'neutron' && dist(w, { x: 0, y: 0 }) < D(8) ? 9 : 0); if (sc < bs) { bs = sc; best = { w, near }; }
      }
      if (best) { const tug = mine.find((s) => s.unit === 'tug' && !s.star && !s.pending), q = tug && dist(tug, best.w) < D(16) ? tug : best.near; out.push({ type: 'winch', star: best.w.id, squad: q.id }); last['q' + q.id] = t; army = army.filter((s) => s !== q); }
    }
    // ---- buy
    const cls = { fast: 0, heavy: 0, far: 0 }; for (const e of foes.values()) { const c = UNITS[e.unit].cls; if (cls[c] !== undefined) cls[c] += val(e); }
    const worth = (u) => { const U = UNITS[u], have = all.filter((s) => s.unit === u).length; if (U.cls === 'special') return have ? -9 : t > S(50) ? 0.55 : -1; const b = BEATS[U.cls], bad = Object.keys(BEATS).find((k) => BEATS[k] === U.cls); return 1 + (cls[b] - cls[bad]) / (200 + cls.fast + cls.heavy + cls.far) - have * 0.12 + rnd() * 0.25; };
    if (me.queue.length < 3) { const u = ROSTER[f].map((k) => [worth(k), k]).sort((a, b) => b[0] - a[0])[0][1]; if (me.money >= UNITS[u].cost + (wantsStar ? 30 : 0) && me.used + UNITS[u].cost <= me.cap) out.push({ type: 'buy', unit: u }); if (f === 'man' && !flag && me.money > 220) out.push({ type: 'buy', unit: 'flagship' }); }
    if (f === 'man') for (const s of mine) if (s.unit === 'frigate' && !s.cd && (s.state === 'fight' || s.state === 'hook') && s.hp < s.hpMax * 0.85) out.push({ type: 'ability', squad: s.id });
    // ---- the army
    const near = eny.filter((e) => e.visible && dist(e, core) < D(13)), own = v.cores.find((c) => c.owner === me.id), guards = eny.filter((e) => e.visible && e.state === 'winch' && dist(e, core) < dist(core, foe) * 0.85).sort((a, b) => dist(a, core) - dist(b, core)); let goal = null, then = 'fight';
    if (near.length || (own && own.hooks.length)) { goal = near[0] || core; mode = 'defend'; } else if (t > S(st.from) && !st.home) {
      const go = power > guessP * st.attack * (t > S(400) || left < S(150) ? 0.75 : 1), stay = power > guessP * st.attack * 0.55 || (army.some((s) => dist(s, foe) < D(8)) && power > 200);
      if (mode === 'attack' ? stay : go && t - since > S(12)) { if (mode !== 'attack') since = t; mode = 'attack'; goal = foe; } else if (guards.length) { mode = 'raid'; goal = guards[0]; then = 'surround'; } else { mode = 'gather'; const k = st.centre ? 0.1 : 0.62; goal = { x: core.x * k, y: core.y * k }; }
    } else { mode = 'home'; goal = { x: core.x * 0.85, y: core.y * 0.85 }; if (guards.length && t > S(30) && !st.home) { goal = guards[0]; then = 'surround'; } }
    if (goal && army.length) (f === 'man' ? man : f === 'slow' ? slow : fall)(v, army, goal, then, out, foe);
    if (f === 'man' && flag && !flag.pending) { const mid = army.length ? mean(army) : core, to = mode === 'attack' || mode === 'raid' ? { x: (mid.x * 3 + core.x) / 4, y: (mid.y * 3 + core.y) / 4 } : { x: core.x * 0.8, y: core.y * 0.8 }; if (dist(flag, to) > D(6)) out.push({ type: 'move', squad: flag.id, x: Math.round(to.x), y: Math.round(to.y), then: 'back' }); }
    return out;
  }
  function man(v, army, goal, then, out) {
    if (mode === 'attack' && army.length > 2) { const c = mean(army), wide = Math.max(...army.map((s) => dist(s, c))); if (wide > D(12) && dist(c, goal) > D(18)) goal = army.slice().sort((a, b) => dist(b, v.me.core) - dist(a, v.me.core))[Math.floor(army.length / 2)]; } // gather before a far march
    const ids = []; for (const s of army) {
      if (s.state === 'hook' || (s.order && s.order.type === 'back')) continue;
      if (s.state === 'fight') { if (s.hp < s.hpMax * 0.3 && dist(s, v.me.core) > D(12)) out.push({ type: 'retreat', squad: s.id }); continue; }
      if (dist(s.order && s.order.type === 'go' ? s.order : s, goal) > D(4.5) && dist(s, goal) > D(4)) ids.push(s.id);
    }
    if (ids.length) out.push({ type: 'move', squads: ids, x: Math.round(goal.x), y: Math.round(goal.y), then });
  }
  const circle = (L) => { const c = mean(L); return { x: Math.round(c.x), y: Math.round(c.y), r: Math.round(Math.max(...L.map((s) => dist(s, c))) + D(1.2)) }; };
  function slow(v, army, goal, then, out) {
    const t = v.tick, me = v.me; if (me.will) return;
    const hit = v.squads.filter((e) => e.owner !== me.id && e.owner !== 3 && e.visible).map((e) => ({ e, c: army.filter((s) => !s.cd && dist(s, e) < UNITS[s.unit].range + D(2.5)) })).sort((a, b) => b.c.length - a.c.length)[0];
    if (hit && hit.c.length >= 2) { const c = circle(hit.c); if (willDelay(c.r) < S(2.2)) { out.push({ type: 'will', ...c, act: 'strike', tx: hit.e.x, ty: hit.e.y }); return; } }
    if (t - (last.go || 0) < (army.some((s) => s.state === 'fight') ? S(9) : S(3))) return;
    const L = army.filter((s) => s.state !== 'hook'); if (!L.length) return; const c = circle(L); if (dist(c, goal) < D(4) && c.r < D(8)) return; last.go = t;
    if (c.r > D(14)) { const far = L.slice().sort((a, b) => dist(b, c) - dist(a, c)), g = far[far.length - 1]; out.push({ type: 'will', ...circle(L.filter((s) => dist(s, far[0]) < D(6))), act: 'go', tx: Math.round(g.x), ty: Math.round(g.y) }); } else out.push({ type: 'will', ...c, act: 'go', tx: Math.round(goal.x), ty: Math.round(goal.y) });
  }
  const lead = (e, v, L) => { const f = foes.get(e.id); if (!f || !L.length) return e; const c = mean(L), T = Math.min(160, e.age + dist(c, e) / THROW.max + (L[0].eta || 0)); return { x: Math.round(e.x + f.vx * T * 0.8), y: Math.round(e.y + f.vy * T * 0.8) }; };
  function fall(v, army, goal, then, out, foe) {
    const t = v.tick, me = v.me, L = army.filter((s) => !s.cd), mass = me.pulled.reduce((a, q) => a + q.mass, 0);
    if (me.lines.used < (st.pull > 5 ? me.lines.max : Math.min(me.lines.max, 2)) && mass < st.pull * (8 + t / 220) && (!v.sum || v.sum.etaLo > S(45) || st.pull > 5) && t - (last.pull || -999) > S(6)) {
      const w = v.stars.filter((q) => q.state === 'free' && dist(q, me.core) < dist(q, foe) && (q.roped || me.money >= q.mass * 10) && !(last['w' + q.id] > t - S(14))).sort((a, b) => dist(a, me.core) - a.mass * (t < S(20) ? 1400 : 500) - dist(b, me.core) + b.mass * (t < S(20) ? 1400 : 500))[0], s = w && L.slice().sort((a, b) => dist(a, w) - dist(b, w))[0];
      if (s && dist(s, w) > D(3.6)) { const a = aim(v, { squad: s.id, x: w.x + D(1.5), y: w.y, speed: THROW.max }); if (a) { out.push({ type: 'launch', squad: s.id, ...a }); last.pull = t; last['w' + w.id] = t; L.splice(L.indexOf(s), 1); } }
    }
    const tgt = v.squads.filter((e) => e.owner !== me.id && e.visible && dist(e, goal) < D(14)).sort((a, b) => dist(a, goal) - dist(b, goal) + ((b.state === 'winch' || b.state === 'hook') - (a.state === 'winch' || a.state === 'hook')) * D(9))[0], p = tgt ? lead(tgt, v, L) : goal, hit = !!tgt || mode === 'attack';
    const own = v.squads.filter((q) => q.owner === me.id && q.star).length, short = (s) => { if (UNITS[s.unit].cls !== 'far' || !hit) return p; const d = Math.max(1, dist(s, p)), k = Math.max(0, d - D(5.5)) / d; return d < D(7) ? null : { x: Math.round(s.x + (p.x - s.x) * k), y: Math.round(s.y + (p.y - s.y) * k) }; };
    // hurt ones leave through the air and feed: at home, or beside a star far from the foe
    for (const s of L) if (s.hp < s.hpMax * 0.45 && (mode !== 'defend' || s.state !== 'fight')) { const a = aim(v, { squad: s.id, x: Math.round(me.core.x * 0.95) + (s.id % 5 - 2) * 200, y: Math.round(me.core.y * 0.95) + (s.id % 3 - 1) * 300, ticks: Math.max(60, Math.min(110, Math.round(dist(s, me.core) / 80))) }); if (a) { out.push({ type: 'launch', squad: s.id, ...a }); s.used = 1; } }
    const go = L.filter((s) => !s.used && s.state !== 'hook' && short(s) && dist(s, short(s)) > D(hit ? 2.8 : 6) && !(s.state === 'fight' && UNITS[s.unit].cls === 'far')); if (go.length < (mode === 'attack' ? Math.min(3, Math.max(2, army.length - own - 1)) : 1) || t - (last.salvo || -999) < S(3)) return;
    const plan = go.map((s) => { const p = short(s), a = aim(v, { squad: s.id, x: p.x, y: p.y, speed: THROW.max }); return a && { s, need: a.ticks + (s.eta || 0), eta: s.eta || 0 }; }).filter(Boolean); if (!plan.length) return;
    const T = Math.max(...plan.map((q) => q.need)); last.salvo = t; // together: everybody lands when the slowest does
    for (const q of plan) { const ticks = T - q.eta, z = short(q.s), a = ticks <= THROW.maxTicks && aim(v, { squad: q.s.id, x: z.x, y: z.y, ticks }); if (a) out.push({ type: 'launch', squad: q.s.id, ...a }); }
  }
  return { style, get mode() { return mode; }, think };
}
