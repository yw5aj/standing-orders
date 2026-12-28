// The coach's common hand for the Slow. It reads view() through Mind (memory of what light has brought) and nothing else.
// What all five ways share: no second blow before the first is cold, off the line of a thrown star, one goal kept until it is done, never one squad alone, at most 40 orders in any 60 s.
import { body } from './body3.js';
import { Mind, DATA, TPS, C, U, INF, dist, near, mid, toward, worth, sec, clamp, priceOf } from '../tree/js/bot/mind.js';
export { DATA, TPS, C, U, INF, dist, near, mid, toward, worth, sec, clamp, priceOf };
const APM = 40, BURST = 6;
export const circle = (l) => { const c = mid(l); let r = 0; for (const s of l) r = Math.max(r, dist(s, c) + (s.state === 'move' ? 1.6 + (s.age || 0) * 0.01 : 0)); return { ...c, r: r + 1.2 }; };
export const strength = (l) => l.reduce((a, s) => a + worth(s), 0);

// the ordinary body with switches
export const over = (F) => make('body', (m, h) => { m.F = F; m.H = h; if (F.last) unlast(m, h, F.last); if (F.toss) spare(m, h); body(m); }, F);
// money the army cannot take: a star thrown at him, one at a time
// whoever finished the last pull has lost if both still stand: so our newest ones are thrown out again before it closes
function unlast(m, h, s) { const L0 = m.v.lastStar, me = m.me; if (!L0 || L0.owner !== m.p || m.left > s || (me.pulled || []).some((q) => q.fling) || t_(m) - (h.tossed || -999) < 60) return; const need = L0.left === undefined ? L0.mass : L0.left, l = me.pulled.filter((x) => !x.pledged && x.mass * 10 <= me.money), q = l.filter((x) => x.mass >= need).sort((a, b) => a.mass - b.mass)[0] || l.sort((a, b) => b.mass - a.mass)[0]; if (q) h.toss(95, q.id, 0, m.rival || { x: 0, y: 0 }); }
const t_ = (m) => m.t;
function spare(m, h) { const { me, t, rival } = m; if (!rival || m.mass < 20 || me.money < F_(m) || t - (h.tossed || -999) < 300 || (me.pulled || []).some((q) => q.fling) || me.used + 110 < me.cap) return; const q = me.pulled.filter((x) => !x.pledged && x.mass >= 4 && x.mass * 10 + 120 < me.money).sort((a, b) => b.mass - a.mass)[0]; if (q) h.toss(84, q.id, 0, rival); }
const F_ = (m) => m.F.toss;
export function make(name, plan, conf = {}) {
  return function createBot(o = {}) {
    const m = new Mind({ ...o, faction: 'slow', level: 4, apm: APM, opening: conf.opening || o.opening, off: [...(o.off || []), ...(conf.off || [])], ...(conf.persona ? { persona: conf.persona } : {}) }); if (conf.stock) m.free = m.free && true;
    m.L = { ...m.L, burst: BURST, delay: 8, ...(conf.L || {}) }; if (conf.apm) m.rate = conf.apm / 1200; m.P = { ...m.P, ...(conf.P || {}) }; if (conf.runs !== undefined) m.runs = conf.runs; if (conf.road) m.pickRoad = () => conf.road; if (!conf.stock) m.chose = true; if (conf.guess) { const seen = m.foePower.bind(m); m.foePower = (o) => { const s = seen(o); if (o === undefined || !m.v || m.v.players.length > 2 || o === m.p) return s; const mass = (m.v.players[o] || {}).mass || 0, inc = DATA.ECON.income / 100, earned = 420 + inc * Math.max(0, m.t / 20 - 14) + mass * 14 + mass * DATA.WINCH.income / 100 * m.t / 50, room = DATA.ECON.cap + mass * DATA.WINCH.cap + 120; return Math.max(s, conf.guess * Math.min(room, earned - (m.hand.dead || 0))); }; }
    if (conf.push) push(m, conf.push); if (conf.crew) { const sv = m.starValue.bind(m); m.starValue = (q, s) => sv(q, s) + (q.land ? (conf.haul && m.rival && m.v.players[m.rival.owner].faction === 'man' ? conf.haul : { bulk: 12, spine: 3, mote: 0, root: -8 })[s.unit] : 0); } // squads of the kind that hauled it come with a fallen star: the dearest shall haul
    const want = m.want.bind(m); m.want = (w, cmd, tag, at) => { if (cmd.type === 'fling' && (m.me.pulled || []).some((q) => q.id === cmd.star && q.pledged)) return; want(w, cmd, tag, at); };
    const sent = [], cap = (L, t) => { const go = []; while (sent.length && sent[0] <= t - 1200) sent.shift(); for (const q of L) if (sent.length < 40) { sent.push(t); go.push(q); } return go; }; // a last guard: never a 41st
    const h = { bowls: new Map(), struck: new Map() }; m.hand = h;
    return { due: (t) => m.due(t), flush: (t) => cap(m.flush(t), t), think: (v) => { news(m, h, v); while (sent.length && sent[0] <= v.tick - 1200) sent.shift(); m.tokens = Math.min(m.tokens, 39 - sent.length - m.pipe.length); return cap(m.think(v, () => { hand(m, h); plan(m, h); }), v.tick); }, persona: m.persona, opening: name, style: m.persona, level: 4, faction: 'slow', debug: () => m };
  };
}
// the lines of thrown stars: told 12 s before the throw, or seen in flight
const unit = (x, y) => { const l = Math.sqrt(x * x + y * y) || 1; return { dx: x / l, dy: y / l }; };
function news(m, h, v) {
  for (const e of v.events) if (e.type === 'squadLost' && e.owner !== v.me.id && e.owner < 3) h.dead = (h.dead || 0) + priceOf(e.unit);
  for (const e of v.events) { if (e.type === 'flingStart' && e.owner !== v.me.id) h.bowls.set(e.star, { x: e.x, y: e.y, ...unit(e.tx - e.x, e.ty - e.y), till: e.tick + 240 + 260 }); if (e.type === 'flingStop') h.bowls.delete(e.star); }
  for (const f of v.flying || []) if (f.unit === 'star' && f.owner !== v.me.id) h.bowls.set(f.id, { x: f.x, y: f.y, ...unit(f.vx, f.vy), till: v.tick + 60 });
  for (const [k, b] of h.bowls) if (b.till < v.tick) h.bowls.delete(k);
}

function hand(m, h) {
  const { t, me, live, home } = m, k = m.road() === 'long' ? DATA.PLEDGE.long / 100 : 1; h.LINK = DATA.MIND.link / C * k; h.ROOT = DATA.MIND.root / C * k; h.said = false;
  const tied = (a, b) => near(a, b, (a.unit === 'root' || b.unit === 'root' ? h.ROOT : h.LINK) * 0.95), lumps = [];
  for (const s of live) { const hit = lumps.filter((q) => q.some((x) => tied(x, s))); if (!hit.length) lumps.push([s]); else { hit[0].push(s); for (const z of hit.slice(1)) { hit[0].push(...z); lumps.splice(lumps.indexOf(z), 1); } } }
  lumps.sort((a, b) => strength(b) - strength(a)); h.lumps = lumps; h.all = lumps[0] || []; h.body = h.all.filter((s) => !m.rope(s)); h.c = h.all.length ? mid(h.all) : home; h.my = strength(h.all);
  h.foes = [...m.foes.values()].filter((f) => f.owner < 3 && t - f.at < 140);
  h.theirs = m.rival ? m.foePower(m.rival.owner) : 0; h.edge = m.power / Math.max(150, h.theirs);
  // one thought: a circle, an act. With the road `twin` a second one, both small
  h.say = (w, list, act, to, note) => {
    if (h.said || !list.length) return false; const c = circle(list), twin = m.road() === 'twin';
    if (me.will && !(twin && !me.will2 && me.will.r <= 6 * C && c.r <= 6 && !list.some((s) => near(s, me.will, me.will.r / C + 0.4)))) return false;
    const r = Math.round(clamp(c.r, 1.5, twin && me.will ? 6 : 48) * C); h.said = true;
    m.want(w, { type: 'will', x: Math.round(c.x), y: Math.round(c.y), r, act, tx: Math.round(to.x), ty: Math.round(to.y) }, () => { for (const s of list) { const j = m.job(s); j.sig = act; j.at = t; j.to = to; if (act === 'strike') h.struck.set(s.id, t); } if (note) note(); }); return true;
  };
  // off the line of a thrown star: where we mean to stand -> the same, or five and a half cells beside the line
  h.off = (p) => { for (const b of h.bowls.values()) { const x = p.x - b.x, y = p.y - b.y, al = x * b.dx + y * b.dy, side = x * -b.dy + y * b.dx; if (al < -2 * C || Math.abs(side) > 5 * C) continue; const s = (side < 0 ? -1 : 1) * 5.5 * C - side; p = { x: p.x - b.dy * s, y: p.y + b.dx * s }; } return p; };
  // go, in steps when it is far, drawn together first when it is wide; not again while the last word still holds
  h.go = (w, list, to, o = {}) => {
    if (!list.length) return false; const at = mid(list), step = o.step || 11, hot = list.some((s) => s.state === 'fight'); let again = o.again || 170;
    if (!o.core) to = h.off(to);
    if (list.length > 2 && dist(at, to) > step + 1) { if (!hot && circle(list).r > 8.5) return h.say(w, list, 'go', at); to = toward(at, to, step); again = Math.min(again, 100); }
    const stale = list.filter((s) => { const j = m.job(s); return !(j.to && j.sig === 'go' && near(j.to, to, 2.5) && t - j.at < again); });
    if (stale.length < Math.max(1, list.length * 0.5) || list.every((s) => near(s, to, o.stand || 3))) return false; return h.say(w, list, 'go', to);
  };
  // one goal kept: a new one only if the old one is gone, old, or clearly worse
  h.keep = (id, at, v, least = 160) => { const g = h.goal; if (!g || g.id === id || t - g.at > least || v > g.v * 1.5) h.goal = { id, x: at.x, y: at.y, v, at: g && g.id === id ? g.at : t }; return h.goal; };
  // the blow: whoever is not cold. The game wants 12 s between two, light shows it late, so we count ourselves
  h.strike = (w = 93, list = h.all, least = 60) => {
    const guns = list.filter((s) => !s.cd && t - (h.struck.get(s.id) || -999) > 262); if (guns.length < Math.min(3, list.length) || !guns.length) return false;
    const q = circle(guns), lead = 2 * q.r * C / DATA.LIGHT + 4; let b = null, bv = least;
    for (const f of h.foes) { const at = m.where(f, lead), can = guns.filter((s) => dist(s, at) < U(s.unit).range / C + 0.5); if (can.length < Math.min(2, guns.length)) continue; const v = worth(f) * (0.6 + 0.2 * can.length) * can.length / guns.length * (f.state === 'winch' || f.state === 'hook' ? 1.3 : 1); if (v > bv) { bv = v; b = { at, can }; } }
    return b && circle(b.can).r < 11 ? h.say(w, b.can, 'strike', b.at) : false;
  };
  // what comes before every plan: a star rolling at us, a landing, a fraying limb, a lump that has to come back. true = the thought is spent
  h.first = (o = {}) => {
    for (const l of lumps) { const c = mid(l), to = h.off(c), free = l.filter((s) => !m.rope(s)); if (dist(c, to) > 1.2 && !(o.core && m.rival && near(c, m.rival, 6)) && h.go(96, free.length ? free : l, to, { stand: 1, again: 70 })) return true; }
    const under = (m.v.flying || []).some((q) => q.unit !== 'star' && q.owner !== m.p && near({ x: q.x + q.vx / 16 * 28, y: q.y + q.vy / 16 * 28 }, h.c, 5));
    if (under && h.body.length > 1 && h.body.length < 4 && circle(h.body).r < 7 && t - (h.closed || -999) > 240 && h.say(94, h.body, 'close', h.c, () => { h.closed = t; })) return true; // three threads and more carry it off by themselves
    const fray = live.filter((s) => s.cutIn > 0 && s.cutIn < 200).sort((a, b) => a.cutIn - b.cutIn)[0];
    if (fray && t - (m.job(fray).back || -999) > 110) { const o2 = live.filter((s) => s !== fray).sort((a, b) => dist(a, fray) - dist(b, fray))[0], to = o2 && dist(o2, fray) < dist(home, fray) ? o2 : home, l = lumps.find((q) => q.includes(fray)); if (h.say(92, l, 'go', toward(to, fray, 3), () => { m.job(fray).back = t; })) return true; }
    if (!o.apart) { const far = lumps.slice(1).filter((l) => !l.some((s) => m.rope(s)) && dist(mid(l), h.c) > 9 && (l.length > 1 || dist(mid(l), h.c) < 24 || !near(mid(l), home, 9)))[0]; if (far && t - m.job(far[0]).at > 150 && h.go(o.join || 60, far, h.c, { again: 150 })) return true; }
    return false;
  };
  // somebody at our core -> {x, f} or null
  h.guest = (r = 12) => { const f = m.foeAt(home, r, 200); if (f < 25) return null; const x = h.foes.filter((q) => near(q, home, r)).sort((a, b) => dist(a, home) - dist(b, home))[0]; return x ? { x: m.where(x, 25), f } : null; };
  // ropes cost no thought. Only where the others are near enough for a thread
  h.rope = (list = h.body, reach = 19.5, ok = null) => { const tie = (q, s) => (near(q, home, h.LINK) || live.some((x) => x !== s && near(x, q, (x.unit === 'root' ? h.ROOT : h.LINK) * 0.88))) && (!ok || ok(q, s)), b = m.pickStar(list, Math.min(reach, 19.5), tie); if (b) m.pull(82, b); return b; };
  // a star as a stone. From the core (12 s, money) or, for nothing, from where it lies: whoever stands at it throws it along the line through x, y
  h.toss = (w, star, squad, to) => m.want(w, { type: 'fling', star, ...(squad ? { squad } : {}), x: Math.round(to.x), y: Math.round(to.y) }, () => { h.tossed = t; if (squad) { m.asked.set(star, t); const j = m.job(live.find((s) => s.id === squad)); j.rope = star; j.ropeAt = t; j.sig = 'rope'; } });
  h.unlast = (s) => unlast(m, h, s);
  h.front = (d) => toward(home, m.rival || { x: 0, y: 0 }, d);
}

// finishing earlier: from `at` s on and with `dare` times his army everything goes to his home, until it is under `till`
function push(m, conf) {
  const old = m.settle.bind(m); m.settle = () => { const was = m.push; old(); const r = m.rival; if (!r || m.others.length > 1) return; const p = conf[m.v.players[r.owner].faction] || conf; if (!p.dare) return; const { at, dare, till = 0.75 } = p; if (p.only) m.push = false; const w = m.power / Math.max(150, m.foePower(r.owner)); if (!m.push && (was ? w > till : m.t > sec(at) && m.power > 350 && w > dare)) { m.push = true; m.hold = false; } };
}
