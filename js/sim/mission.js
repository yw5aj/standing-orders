/* Missions: starting forces, goals and deterministic triggers, run at the end of the step. Pure data; functions (api) => value are allowed if pure.
   Positions 256 = 1 cell, origin = lamp. Times in ticks (20 = 1 s). p = player. "tag" = your own name for a squad.
   MISSION { id, map, players:[{faction, team}], options:{light, door, winch, buy, leave, thin, cut}, start, goals:[{id,key,if}], triggers, win: COND, lose: COND, hero: 0, enemy: 1 }
   START   (replaces the standard set-up; standard:true keeps it)  squads:[SQUAD], pulled:[{p,star}] (star = index), stars:[{i | kind,x,y, off:true}] (change or add), players:[{money, cap, income, grip (percent)}],
           sum (base mass), clock: ticks (how far the field has already shrunk), still:true (no drift), day: tenths of a day at tick 0, fall:true (oneWay and asks from the campaign's one clock, fall.js),
           flags, timers:[TIMER], flag: tag, deny:[command types], may:[command types of another people the hero may use]
   SQUAD   { p, unit, x, y, tag, n, hpPct, then, order: COMMAND without squad, ai: AI, asleep, keep }     unit may be of any people. p:3 = the stray part. then: also (flags) => name
           far: ticks = every order to it takes that long, whatever the distance on the glass, until it has come within 12 cells of the eye, and the UI leaves it out of "all"; wild:true = it fights other peoples' wild squads, cease-fire or not. ACTION wild:{tag, on}
   AI      { mode:'guard' } stays | { mode:'path', path:[{x,y}..], loop } | { mode:'hunt' } nearest enemy | { mode:'core', p } goes for that core | { mode:'follow', tag }      obeys nobody but triggers
   TIMER   { id, ticks, key }
   TRIGGER { id, if, do, delay, repeat, times, until }
   COND    all keys must hold: any, all, not, at: tick, day: tenths, flag (+ is), fired: id, since:[id,ticks], timer: id, ring: id (has arrived), dead: tag, alive: tag, wiped: p, fewer:[p,n], area:{x,y,r, tag|p, n},
           hp:[tag,pct], idle: tag, flagOn: tag, pulled:[p, mass], star:{i, state, by}, sum: n, grip:[p,pct], hooks:[p,n] (hooks on p's core), out: p, money:[p,n], stray: tag|true, asks: n (at or below), event:{type,..,tag}
   ACTION  say (+ who, ms, kind, vars, x, y, look), ask:{id,key,options}, flag (+ value), goal: id, timer, timerOff, spawn, order:{tag, ...command}, command:{p, ...}, ai:{tag, ...AI|mode:null}, wake: tag,
           remove: tag, kill: tag, give:[tag,p], lend:{tag|p, to, off} (obeys `to` too), hurt:{tag|p,pct}, heal:{tag|p,pct}, money:[p,n], star:{i, state:'free'|'gone', p (pulled in by p)},
           sum: n (change of the base), clock: ticks, out:{p, how}, grip:[p, pct], reveal:{p,x,y,r,ticks}, deny / allow: [types], win: p (+ reason),
           rain: {id, x, y, x0, y0, ticks, unit, p, r, dmg, leave, shown (ticks before landing it is listed; default: at once), key} or a list      a stone thrown long ago; hits everybody; leave:true = its squad stays
           ring: {id, x, y, speed, max, ticks}      a free circle of light (view.rings); speed in units per tick (default LIGHT), max = where it ends (default the rim); `ticks` instead of speed = it crosses max in that time
   A tag may stand wherever a squad or star id does (order, command). Scripted pulls cost nothing. A squad may be `keep` (never moves by itself), `passive` players do nothing by themselves anyway.
   COND also: ringPast:[ringId, tag] or [ringId, x, y], standing:[tag, then].  star:{tag,..} as well as star:{i,..}.  win: p with why:'my word' -> result.why.
   start.stars may be {kind,x,y,tag,p} entries together with start.bare:true (the map's own stars are left out).  start.players[p].ceasefire.  start.campaign: day in tenths = day, still door, fall:true in one word.
   api for functions: tick, flags, sum, asks, oneWay, alive(tag), near(tag,x,y,r), anyNear(p,x,y,r), dist(tag,tag), star(tag) -> {x,y,st,by,prog}, squads(p), pulled(p), money(p), grip(p), fired, events */
import { CORE, UNITS, STRAY, THROW, LIGHT, D } from './data.js';
import { squadOf, spawnSquad, emit, starOf, near, radiusAt, kill, hurt, hpMaxOf, hostile, massOf, idiv, dist } from './core.js';
import { apply } from './commands.js';
import { eyeOf } from './light.js';
import { starIn, sumOf, out } from './stars.js';
import { makeFall, at as fallAt } from './fall.js';

const list = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]), copy = (v) => JSON.parse(JSON.stringify(v));
const starBy = (g, q) => (q === undefined ? null : typeof q === 'string' ? starOf(g, g.mission.stars[q]) : starOf(g, q)), resolve = (g, c) => { const o = { ...c }; if (typeof o.star === 'string') o.star = g.mission.stars[o.star]; if (typeof o.squad === 'string') o.squad = g.mission.tags[o.squad]; if (o.squads) o.squads = o.squads.map((q) => (typeof q === 'string' ? g.mission.tags[q] : q)); return o; };
const byTag = (g, tag) => { const id = g.mission.tags[tag]; return id ? squadOf(g, id) : null; };
const FALL = makeFall(1000), wayAt = (g) => { const q = fallAt(FALL, Math.round((g.day0 + g.tick * 0.3) * 100)); if (q.oneWay >= 0 || !g.oneWay) g.oneWay = Math.max(0, Math.round(q.oneWay / 30)); /* no order arrives any more: the last number stays */ g.asks = q.asks; };
// carried: what was chosen in earlier missions. A mission's own keepFlags are never given back to itself, and its own start.flags win
export function setupMission(g, m, carried) {
  const st = m.start || {}, set = (L) => Object.fromEntries(list(L).map((k) => [k, 1]));
  g.mission = { id: m.id, flags: { ...Object.fromEntries(Object.entries(carried || {}).filter(([k]) => !list(m.keepFlags).includes(k))), ...(st.flags || {}) }, tags: {}, stars: {}, why: '', fired: {}, due: {}, count: {}, goals: list(m.goals).map((q) => ({ id: q.id, key: q.key || q.id, done: false })), timers: [], rings: [], ask: null, deny: set(st.deny), may: set(st.may) };
  if (st.sum !== undefined) g.base = st.sum; if (st.clock) g.clock = st.clock; if (st.still) g.still = true; if (st.day !== undefined) g.day0 = st.day;
  g.fall = !!st.fall; if (st.campaign !== undefined) { g.day0 = st.campaign; g.fall = true; g.opt.door = false; }
  if (st.bare) g.stars = [];
  list(st.stars).forEach((q) => { if (q.i === undefined) star(g, q); else { const w = g.stars[q.i]; if (q.x !== undefined) { w.x = q.x; w.y = q.y; } if (q.off) { w.st = 'gone'; for (const pl of g.players) pl.know.in[w.id] = 1; } } });
  list(st.players).forEach((q, p) => { if (!q) return; const pl = g.players[p]; if (q.money !== undefined) pl.money = q.money * 100; if (q.cap) pl.capPlus = q.cap; if (q.income) pl.incomePlus = q.income * 100; if (q.ceasefire) { pl.ceasefire = true; for (const z of g.players) z.know.truce[p] = 1; } });
  if (g.fall) wayAt(g);
  for (const q of list(st.pulled)) take(g, q.star, q.p);
  list(st.players).forEach((q, p) => { if (q && q.grip) g.cores[p].grip = idiv(g.cores[p].max * q.grip, 100); }); // percent
  for (const q of list(st.timers)) addTimer(g, q);
  for (const q of list(st.squads)) spawn(g, q);
  if (st.flag) { const s = byTag(g, st.flag); g.players[s.p].flag.sq = s.id; }
}
function star(g, q) { const w = g.addStar(q); if (q.tag) g.mission.stars[q.tag] = w.id; if (q.p !== undefined && q.p >= 0) take(g, g.stars.indexOf(w), q.p); }
function take(g, i, p) { const w = g.stars[i], c = g.cores[p]; w.by = p; starIn(g, w, null, true); c.max += CORE.perMass * w.mass * 20; c.grip += CORE.perMass * w.mass * 20; for (const pl of g.players) { pl.know.in[w.id] = 1; pl.know.stars[p].push(w.id); pl.know.sum += w.mass; } }
function addTimer(g, q) { const T = g.mission.timers.filter((z) => z.id !== q.id); T.push({ id: q.id, key: q.key || '', at: g.tick + q.ticks }); g.mission.timers = T; }
function spawn(g, q) {
  const s = spawnSquad(g, q.p, q.unit, q.x, q.y, { n: q.n, then: typeof q.then === 'function' ? q.then(g.mission.flags) : q.then });
  if (q.hpPct) { s.hp = idiv(s.hp * q.hpPct, 100); s.n = Math.max(1, Math.ceil(s.hp / UNITS[s.unit].hp)); }
  if (q.tag) { g.mission.tags[q.tag] = s.id; s.tag = q.tag; }
  if (q.ai) s.ai = copy(q.ai); if (q.asleep) s.asleep = true; if (q.far) s.far = q.far; if (q.wild) s.wild = true; if (q.keep) { s.ord = { type: 'hold', x: s.x, y: s.y }; s.keep = true; } if (q.from !== undefined) s.from = q.from;
  if (q.order) apply(g, q.p, { ...resolve(g, q.order), squad: s.id }, true);
  if (q.unit === 'flagship' && q.p < 3) g.players[q.p].flag.sq = s.id;
  return s;
}
const api = (g) => ({ tick: g.tick, flags: g.mission.flags, sum: () => sumOf(g), asks: g.asks, oneWay: g.oneWay, near: (tag, x, y, r) => { const s = byTag(g, tag); return !!s && !s.dead && near(s, { x, y }, r); }, anyNear: (p, x, y, r) => g.squads.some((s) => s.p === p && !s.dead && near(s, { x, y }, r)), dist: (a, b) => { const p = byTag(g, a), q = byTag(g, b); return p && q ? dist(p.x, p.y, q.x, q.y) : 1e9; }, star: (tag) => { const w = starBy(g, tag); return w && { x: w.x, y: w.y, st: w.st, by: w.by, prog: w.prog }; }, pulled: (p) => g.players[p].pulled.length, money: (p) => idiv(g.players[p].money, 100), squads: (p) => g.squads.filter((s) => s.p === p && !s.dead).length, alive: (tag) => { const s = byTag(g, tag); return !!s && !s.dead; }, mass: (p) => massOf(g.players[p]), grip: (p) => idiv(g.cores[p].grip * 100, g.cores[p].max), fired: g.mission.fired, events: g.now });
function test(g, c) {
  if (!c) return false; if (typeof c === 'function') return !!c(api(g));
  const M = g.mission, t = g.tick, S1 = (tag) => { const s = byTag(g, tag); return s && !s.dead ? s : null; };
  if (c.any && !c.any.some((q) => test(g, q))) return false; if (c.all && !c.all.every((q) => test(g, q))) return false; if (c.not && test(g, c.not)) return false;
  if (c.at !== undefined && t < c.at) return false; if (c.day !== undefined && g.day0 + t * 0.3 < c.day) return false;
  if (c.flag !== undefined && (c.is === undefined ? !M.flags[c.flag] : M.flags[c.flag] !== c.is)) return false;
  if (c.fired !== undefined && !M.fired[c.fired]) return false; if (c.since && !(M.fired[c.since[0]] && t >= M.fired[c.since[0]] + c.since[1])) return false;
  if (c.timer !== undefined && !M.timers.some((q) => q.id === c.timer && q.at <= t)) return false; if (c.ring !== undefined && !M.rings.some((q) => q.id === c.ring && q.t1 <= t)) return false;
  if (c.ringPast) { const [id, a, b] = c.ringPast, r = M.rings.find((q) => q.id === id), o = typeof a === 'string' ? byTag(g, a) : { x: a, y: b }; if (!r || !o || dist(r.x, r.y, o.x, o.y) > ringR(g, r)) return false; }
  if (c.standing) { const s = S1(c.standing[0]); if (!s || s.then !== c.standing[1]) return false; }
  if (c.dead !== undefined && S1(c.dead)) return false; if (c.alive !== undefined && !S1(c.alive)) return false; if (c.idle !== undefined && !(S1(c.idle) && !S1(c.idle).ord)) return false;
  if (c.wiped !== undefined && g.squads.some((s) => s.p === c.wiped && !s.dead)) return false; if (c.fewer && api(g).squads(c.fewer[0]) >= c.fewer[1]) return false;
  if (c.area) { const a = c.area; if (g.squads.filter((s) => !s.dead && !s.fly && (a.p === undefined || s.p === a.p) && (!a.tag || M.tags[a.tag] === s.id) && near(s, a, a.r)).length < (a.n || 1)) return false; }
  if (c.hp) { const s = S1(c.hp[0]); if (s && s.hp * 100 > hpMaxOf(s) * c.hp[1]) return false; } if (c.flagOn !== undefined && g.players[0].flag.sq !== M.tags[c.flagOn]) return false;
  if (c.pulled && massOf(g.players[c.pulled[0]]) < c.pulled[1]) return false; if (c.star) { const w = c.star.tag ? starBy(g, c.star.tag) : g.stars[c.star.i]; if (!w || (c.star.state && w.st !== c.star.state) || (c.star.by !== undefined && w.by !== c.star.by)) return false; }
  if (c.sum !== undefined && sumOf(g) < c.sum) return false; if (c.grip && api(g).grip(c.grip[0]) > c.grip[1]) return false; if (c.hooks && g.cores[c.hooks[0]].hooks.filter((h) => h.on).length < c.hooks[1]) return false;
  if (c.out !== undefined && !g.cores[c.out].out) return false; if (c.money && g.players[c.money[0]].money < c.money[1] * 100) return false; if (c.asks !== undefined && (g.asks < 0 || g.asks > c.asks)) return false;
  if (c.stray !== undefined && !(c.stray === true ? g.squads.some((s) => s.p === STRAY && !s.dead) : S1(c.stray) && S1(c.stray).p === STRAY)) return false;
  if (c.event) { const { tag, ...w } = c.event; if (!g.now.some((e) => { if (tag !== undefined && e.squad !== M.tags[tag]) return false; for (const k in w) if (e[k] !== w[k]) return false; return true; })) return false; }
  return true;
}
const ringR = (g, r) => Math.min(r.max, idiv((g.tick - r.t0) * r.max, r.t1 - r.t0));
const some = (g, a) => (a.tag !== undefined ? list(a.tag).map((q) => byTag(g, q)).filter(Boolean) : g.squads.filter((s) => s.p === a.p)).filter((s) => !s.dead);
function act(g, a) {
  if (typeof a === 'function') { for (const b of list(a(api(g)))) act(g, b); return; } if (!a) return;
  const M = g.mission, each = (tags, f) => { for (const q of list(tags)) { const s = byTag(g, q); if (s && !s.dead) f(s); } }, scale = (s, d) => { s.hp = Math.max(1, Math.min(hpMaxOf(s), s.hp + d)); s.n = Math.max(1, Math.min(UNITS[s.unit].n, Math.ceil(s.hp / UNITS[s.unit].hp))); };
  if (a.say) emit(g, 'missionEvent', { key: a.say, who: a.who, kind: a.kind, ms: a.ms, vars: a.vars, x: a.x, y: a.y, look: !!a.look }, 0);
  if (a.ask) { M.ask = copy(a.ask); emit(g, 'ask', copy(a.ask), 0); } if (a.flag) M.flags[a.flag] = a.value === undefined ? 1 : a.value;
  if (a.timer) addTimer(g, a.timer); if (a.timerOff) M.timers = M.timers.filter((q) => q.id !== a.timerOff);
  for (const q of list(a.spawn)) spawn(g, q);
  for (const o of list(a.order)) each(o.tag, (s) => { const { tag, ...c } = o; apply(g, s.p === STRAY ? 0 : s.p, { ...resolve(g, c), squad: s.id }, true); });
  for (const c of list(a.command)) apply(g, c.p, resolve(g, c), true);
  for (const q of list(a.ai)) each(q.tag, (s) => { const { tag, ...o } = q; s.ai = o.mode ? copy(o) : null; if (!s.ai) s.ord = null; });
  for (const q of list(a.wild)) each(q.tag, (s) => { s.wild = q.on !== false; s.trig = 0; });
  each(a.wake, (s) => { s.asleep = false; }); each(a.remove, (s) => { s.dead = true; s.fly = null; g.anyDead = true; }); each(a.kill, (s) => kill(g, s));
  if (a.give) each(a.give[0], (s) => { s.p = a.give[1]; s.ord = null; s.star = 0; s.cutT = 0; });
  for (const q of list(a.lend)) for (const s of some(g, q)) { const to = q.to === undefined ? (q.tag !== undefined && q.p !== undefined ? q.p : 0) : q.to; s.lent = q.off || to < 0 ? undefined : to; }
  for (const q of list(a.hurt)) for (const s of some(g, q)) scale(s, -idiv(hpMaxOf(s) * q.pct, 100)); for (const q of list(a.heal)) for (const s of some(g, q)) scale(s, idiv(hpMaxOf(s) * q.pct, 100));
  if (a.money) g.players[a.money[0]].money += a.money[1] * 100; if (a.sum) g.base += a.sum; if (a.clock !== undefined) g.clock = a.clock;
  if (a.star) { let w = a.star.tag ? starBy(g, a.star.tag) : g.stars[a.star.i]; if (!w && a.star.kind) { star(g, a.star); w = null; } if (!w) ; else if (a.star.p !== undefined) { w.by = a.star.p; starIn(g, w, null); } else { w.st = a.star.state; if (w.st === 'gone') for (const pl of g.players) pl.know.in[w.id] = 1; } }
  if (a.out) out(g, a.out.p, a.out.how || 'flung', -1); if (a.grip) g.cores[a.grip[0]].grip = idiv(g.cores[a.grip[0]].max * a.grip[1], 100);
  if (a.reveal) g.players[a.reveal.p || 0].reveal.push({ x: a.reveal.x, y: a.reveal.y, r: a.reveal.r, until: g.tick + (a.reveal.ticks || 1e9) });
  for (const k of list(a.deny)) M.deny[k] = 1; for (const k of list(a.allow)) delete M.deny[k];
  for (const r of list(a.throw)) act(g, { rain: { ...r, leave: r.land, shown: r.known ? undefined : 0 } });
  for (const r of list(a.rain)) { const x0 = r.x0 === undefined ? r.x * 3 : r.x0, y0 = r.y0 === undefined ? r.y * 3 - D(30) : r.y0; g.rain.push({ id: ++g.seq * 4 + 3, name: r.id || '', key: r.key || '', x: r.x, y: r.y, x0, y0, t0: g.tick, t1: g.tick + r.ticks, unit: r.unit || 'stone', p: r.p === undefined ? 1 : r.p, r: r.r || THROW.r, dmg: r.dmg === undefined ? 350 : r.dmg, leave: !!r.leave, shown: r.shown === undefined ? 0 : g.tick + r.ticks - r.shown }); }
  for (const r of list(a.ring)) { const o = r.tag ? byTag(g, r.tag) : r, max = r.max || radiusAt(g.tick + g.clock), ticks = r.ticks || Math.ceil(max / (r.speed || LIGHT)); M.rings = M.rings.filter((q) => q.id !== r.id); M.rings.push({ id: r.id, x: o.x || 0, y: o.y || 0, max, t0: g.tick, t1: g.tick + ticks }); }
  if (a.goal) { const q = M.goals.find((z) => z.id === a.goal); if (q && !q.done) { q.done = true; emit(g, 'goalDone', { id: q.id, key: q.key }, 0); } }
  if (a.win !== undefined) { M.why = a.why || a.reason || ''; g.finish(a.win, 'mission'); }
}
export function updateRain(g) {
  for (const r of g.rain) if (g.tick >= r.t1) {
    let sum = 0; for (const s of g.squads) if (!s.dead && !s.fly && near(s, r, r.r)) sum += hurt(g, s, r.dmg, r.p, null);
    g.zones.push({ id: r.id, kind: 'burst', x: r.x, y: r.y, r: r.r, t0: g.tick, t1: g.tick + 16, owner: r.p });
    emit(g, 'land', { squad: r.id, name: r.name, unit: r.unit, owner: r.p, dmg: sum, together: 1, x: r.x, y: r.y }, 'all'); if (r.leave) spawnSquad(g, r.p, r.unit, r.x, r.y);
  }
  if (g.rain.length) g.rain = g.rain.filter((r) => g.tick < r.t1);
}
export const ringsView = (g) => (g.mission ? g.mission.rings.filter((r) => g.tick < r.t1 + 40).map((r) => ({ id: r.id, x: r.x, y: r.y, r: ringR(g, r), max: r.max, t0: r.t0, t1: r.t1 })) : []);
export function missionView(g, p) {
  const M = g.mission, tags = {}; for (const k in M.tags) { const s = squadOf(g, M.tags[k]); if (s && (g.players[p].know.squads[s.id] || (!s.dead && s.p === p))) tags[k] = s.id; }
  return { id: M.id, goals: copy(M.goals), flags: { ...M.flags }, tags, ask: M.ask ? copy(M.ask) : null, deny: Object.keys(M.deny), rings: ringsView(g), stars: { ...M.stars }, timers: M.timers.map((q) => ({ id: q.id, key: q.key, at: q.at, ticksLeft: Math.max(0, q.at - g.tick) })), rain: g.rain.filter((r) => r.shown <= g.tick).map((r) => ({ id: r.id, name: r.name, key: r.key, x: r.x, y: r.y, r: r.r, p: r.p, ticksLeft: r.t1 - g.tick })) };
}
function runAi(g) {
  for (const s of g.squads) {
    if (!s.ai || s.dead || s.fly || s.asleep || s.ord) continue; const a = s.ai, go = (x, y) => { if (dist(s.x, s.y, x, y) > 300) { s.ord = { type: 'go', x, y }; s.trig = 0; s.home = { x: s.x, y: s.y }; } };
    if (a.mode === 'path') { a.i = a.i || 0; if (a.i >= a.path.length && a.loop) a.i = 0; if (a.i < a.path.length) { const q = a.path[a.i++]; go(q.x, q.y); } }
    if (a.mode === 'follow') { const q = byTag(g, a.tag); if (q && !q.dead) go(q.x, q.y); }
    if (a.mode === 'core' && !g.cores[a.p].out) go(g.cores[a.p].x, g.cores[a.p].y);
    if (a.mode === 'hunt') { let b = null, bd = 1e18; for (const q of g.squads) if (!q.dead && !q.fly && hostile(g, s.p, q.p)) { const d = (q.x - s.x) ** 2 + (q.y - s.y) ** 2; if (d < bd) { bd = d; b = q; } } if (b) go(b.x, b.y); }
  }
}
export function updateMission(g) {
  const m = g._mission, M = g.mission; if (!m || g.over) return;
  if (g.fall && g.tick % 10 === 0) wayAt(g);
  if (g.tick % 10 === 0) runAi(g);
  if (g.tick % 10 === 0) for (const q of g.squads) if (q.far && !q.dead && g.players[q.p] && near(eyeOf(g, q.p), q, D(12))) q.far = 0; // it has come home: from here on only its light counts
  list(m.triggers).forEach((q, i) => {
    if (g.over) return; const id = q.id || 't' + i;
    if (M.due[id]) { if (g.tick >= M.due[id]) { M.due[id] = 0; for (const a of list(q.do)) act(g, a); } return; }
    if (M.fired[id] && (!q.repeat || g.tick < M.fired[id] + q.repeat || (q.times && M.count[id] >= q.times))) return;
    if (q.until && test(g, q.until)) return; if (!test(g, q.if || { at: 0 })) return;
    M.fired[id] = g.tick; M.count[id] = (M.count[id] || 0) + 1; if (q.delay) { M.due[id] = g.tick + q.delay; return; } for (const a of list(q.do)) act(g, a);
  });
  if (g.tick % 5 || g.over) return;
  for (const q of list(m.goals)) if (q.if && test(g, q.if)) act(g, { goal: q.id });
  if (test(g, m.lose)) g.finish(m.enemy === undefined ? 1 : m.enemy, 'mission'); else if (test(g, m.win)) g.finish(m.hero || 0, 'mission');
}
