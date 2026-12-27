// Plays missions by script, through view() and ordinary commands only.
import { createGame, step, view, hash, aim, canDo } from '../js/sim/index.js';
import { kill, squadOf } from '../js/sim/core.js';
import zh from '../js/story/text.zh.js';
export const text = (k, d = zh) => k.split('.').reduce((o, q) => o && o[q], d);
export const order = (v, tag, x, y, then) => (v.mission.tags[tag] ? [{ p: 0, type: 'move', squad: v.mission.tags[tag], x: Math.round(x * 256), y: Math.round(y * 256), ...(then ? { then } : {}) }] : []);
export function play(m, script, { max = 21000, log = false, seed = 3, flags = {} } = {}) {
  const g = createGame({ seed, map: m.map, players: m.players.map((p) => ({ ...p })), mission: m, carry: { flags } }), said = [], bad = [], ghosts = []; let q = [];
  while (g.tick < max && !g.result) {
    step(g, q); const v = view(g, 0), s = (g.tick / 20).toFixed(1);
    for (const e of v.events) {
      if (e.type === 'missionEvent') { said.push([g.tick / 20, e.who || '', e.key, e.vars || {}]); const S = (m.ships || {})[e.who]; if (S && !S.tags.some((t) => { const s = g.mission.tags[t] && squadOf(g, g.mission.tags[t]); return s && !s.dead; }) && (!g.mission.flags['saved_' + e.who] || (S.there || []).some((k) => e.key.endsWith('.' + k)))) ghosts.push(`${e.who} ${e.key} ${s}`); if (log) console.log(s, e.who || '--', text(e.key)); }
      else if (log && ['squadLost', 'starIn', 'starOut', 'standing', 'rejected', 'goalDone', 'ask', 'cutOff', 'tookBack', 'land'].includes(e.type)) console.log('     ', s, e.type, JSON.stringify({ ...e, type: undefined, tick: undefined, x: undefined, y: undefined }));
      if (e.type === 'rejected') bad.push([s, e.cmd, e.reason]);
    }
    q = (script(v, g.tick / 20, g) || []).filter((c) => canDo(g, 0, c).ok); // like the UI: what cannot be done is not sent
  }
  const out = { g, said, bad, ghosts, winner: g.result ? g.result.winner : null, seconds: g.tick / 20, hash: hash(g), keys: said.map((e) => e[2].split('.').pop()) };
  if (log) console.log('END', out.seconds, 'winner', out.winner, JSON.stringify(g.mission.flags)); return out;
}
// the same script, but from second t on the squads with these tags are dead as soon as they are there
export const without = (script, tags, t = 0) => { const gone = new Set(); return (v, s, g) => { if (s >= t) for (const tag of tags) { const q = !gone.has(tag) && squadOf(g, g.mission.tags[tag]); if (q && !q.dead) { gone.add(tag); kill(g, q); } } return script(v, s, g); }; };
// a script written as { second: (view) => commands }
export const timed = (plan) => { const L = Object.entries(plan).map(([s, f]) => [+s, f]).sort((a, b) => a[0] - b[0]); return (v, s) => { const out = []; while (L.length && L[0][0] <= s) out.push(...L.shift()[1](v)); return out; }; };
// whoever stands under a listed stone steps out of the circle, away from its middle; the Falling cannot walk, they are thrown
function dodge(v, out, list) {
  for (const s of list) { const r = v.mission.rain.find((q) => q.ticksLeft < 260 && Math.hypot(q.x - s.x, q.y - s.y) < q.r + 300); if (!r || s.state === 'fly' || (s.order && s.order.type === 'go')) continue;
    let best = null, bd = 1e9; for (let a = 0; a < 16; a++) for (const d of [4, 6]) { const x = Math.round(s.x + Math.cos(a / 8 * Math.PI) * d * 256), y = Math.round(s.y + Math.sin(a / 8 * Math.PI) * d * 256), hit = v.mission.rain.some((q) => q.ticksLeft < 260 && Math.hypot(q.x - x, q.y - y) < q.r + 400), k = (hit ? 1e6 : 0) + Math.hypot(x + 2000, y); if (k < bd) { bd = k; best = { x, y }; } }
    if (['shard', 'needle', 'stone', 'anchor'].includes(s.unit)) { const t = aim(v, { squad: s.id, ...best, speed: 80 }); if (t) out.push({ p: 0, type: 'launch', squad: s.id, vx: t.vx, vy: t.vy, ticks: t.ticks }); }
    else out.push({ p: 0, type: 'move', squad: s.id, ...best, then: 'fight' }); }
}
const scout = (v) => ['marit', 'first', 'second', 'third'].find((t) => v.mission.tags[t]) || 'marit';
export const PLANS = {
  m1: () => timed({ 15: (v) => order(v, 'marit', 17, -6), 30: (v) => [...order(v, 'first', 13, 8), ...order(v, 'second', 24, 3)], 102: (v) => order(v, 'seven', 26, -14, 'hold') }),
  m2: () => timed({ 14: (v) => order(v, scout(v), 22, -9), 26: (v) => order(v, scout(v), -9, 0), 62: (v) => order(v, 'flag', -11, -7), 64: (v) => [...order(v, 'first', -9, -3), ...order(v, 'second', -12, -4), ...order(v, 'third', -11, -4)], 104: (v) => order(v, 'flag', -11, -7), 156: (v) => order(v, scout(v), 19, -14), 164: (v) => order(v, scout(v), -9, -3), 215: (v) => ['first', 'second', 'third', 'fourth', 'marit'].flatMap((t) => order(v, t, 18, -16)) }),
  m3: (pick = 'deal_no') => (v, s) => { // two ropes at a time, the near ones first, and buy when there is money
    if (v.mission.ask) return [{ p: 0, type: 'answer', id: pick }]; if (v.tick % 20) return []; const busy = v.stars.filter((w) => w.by === 0 && w.state === 'winched' && !w.stale).length, out = [];
    if (busy + (v.me.lines.used || 0) < 2) { const pool = v.stars.slice(0, 8).filter((q, i) => i !== 5 || v.mission.flags._short), w = pool.filter((q) => q.state === 'free' || (q.state === 'winched' && q.by !== 0)).sort((a, b) => a.x ** 2 + 0 - b.x ** 2)[0]; const near = pool.filter((q) => q.state === 'free' || (q.by === 0 && q.stale)).sort((a, b) => a.x - b.x)[0] || w; const who = near && v.squads.filter((q) => q.owner === 0 && q.unit !== 'flagship' && !q.star && q.state !== 'winch' && !(q.order && q.order.type === 'winch') && !q.pending).sort((a, b) => (a.unit !== 'tug') - (b.unit !== 'tug') || Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y))[0]; if (near && who && v.me.money >= near.mass * 10) out.push({ p: 0, type: 'winch', star: near.id, squad: who.id }); }
    const sent = out.map((c) => c.squad), foe = v.squads.find((q) => q.owner === 1 && q.visible), free = v.squads.filter((q) => !sent.includes(q.id) && !q.pending && q.owner === 0 && q.unit !== 'flagship' && q.unit !== 'tug' && q.state !== 'winch' && !(q.order && q.order.type === 'winch')).map((q) => q.id);
    if (foe && free.length > 1 && v.tick % 100 === 0) out.push({ p: 0, type: 'move', squads: free, x: foe.x, y: foe.y, then: 'fight' }); if (!foe && s > 50 && v.tick % 200 === 0 && free.length > 1) out.push({ p: 0, type: 'move', squads: free, x: 3 * 256, y: -12 * 256, then: 'fight' });
    if (!out.length && v.me.money > 200 && !v.me.queue.length && v.me.used + 120 <= v.me.cap) out.push({ p: 0, type: 'buy', unit: 'frigate' }); return out; },
  m4: (pick = 'block') => { let asked = 0; return (v, s) => { const own = v.squads.filter((q) => q.owner === 0 && q.unit !== 'flagship').map((q) => q.id), go = (x, y) => [{ p: 0, type: 'move', squads: own, x: x * 256, y: y * 256, then: 'fight' }];
    if (v.mission.ask && !asked) { asked = s; return [{ p: 0, type: 'answer', id: pick }]; } if (v.tick % 200 === 100 && v.me.money > 130 && s < 400) return [{ p: 0, type: 'buy', unit: 'lancer' }];
    if (v.tick % 100) return []; if (asked) return go(15, 14); return s < 60 ? [] : v.mission.tags.r1 ? go(12, -3) : v.mission.tags.r2 || s < 110 ? go(12, 3) : go(4, 0); }; },
  // out from under the circles, back to the winch afterwards
  m5: (pick = 'ship') => { let asked = 0; return (v) => { const out = []; if (v.mission.ask && !asked) { asked = 1; out.push({ p: 0, type: 'answer', id: pick }); } if (v.tick % 10) return out;
    if (v.me.money > 140 && !v.me.queue.length && v.tick % 100 === 0) { const c = { p: 0, type: 'buy', unit: 'frigate' }; if (v.me.used + 120 <= v.me.cap) out.push(c); } dodge(v, out, v.squads.filter((q) => q.owner === 0)); return out; }; },
  m6: (pick = 'cr_pull', then = 'fight') => { let asked = 0, hung = 0; return (v, s) => { const out = [], f = v.mission.tags.flag, ask = v.mission.ask; if (ask && !asked) { asked = 1; out.push({ p: 0, type: 'answer', id: pick }); }
    if (v.mission.flags.hang && !hung) { hung = 1; out.push(...order(v, 'seven', 38, -22, then)); } if (v.tick % 20) return out; const din = v.mission.rain.find((r) => r.name === 'dinner' && r.ticksLeft < 200), me = v.squads.find((q) => q.id === f); if (!me) return out;
    const want = s < 20 ? null : din ? [-1024, -400] : [-300, 0]; if (want && Math.hypot(me.x - want[0], me.y - want[1]) > 300) out.push({ p: 0, type: 'move', squad: f, x: want[0], y: want[1], then: 'hold' });
    if (v.tick % 200 === 0) { const own = v.squads.filter((q) => q.owner === 0 && q.id !== f && q.tag !== 'seven' && q.id !== v.mission.tags.seven).map((q) => q.id); if (own.length) out.push({ p: 0, type: 'move', squads: own, x: din ? -1500 : 500, y: din ? 0 : 600, then: 'fight' }); if (v.me.money > 130 && v.me.used + 120 <= v.me.cap) out.push({ p: 0, type: 'buy', unit: 'lancer' }); } return out; }; },
  m7: () => (v) => { const out = []; if (v.tick % 10) return out; dodge(v, out, v.squads.filter((q) => (q.owner === 0 || q.lent || ['la', 'lb', 'lc', 'fa', 'fb'].some((t) => v.mission.tags[t] === q.id)) && q.id !== v.mission.tags.seven)); return out; },
  m8: () => { let next = 30; return (v, s) => { const out = []; if (s >= next && v.mission.flags.sum >= 970) { const q = v.me.pulled.find((w) => !w.fling); if (q && v.me.money >= q.mass * 10) { out.push({ p: 0, type: 'fling', star: q.id, x: -26 * 256, y: 40 * 256 }); next = s + 22; } } return out; }; },
  m9: (pick = 'o_fling') => { let asked = 0; return (v) => { const out = []; if (v.mission.ask && !asked && pick) { asked = 1; out.push({ p: 0, type: 'answer', id: pick }); }
    if (v.tick % 40 === 0 && v.me.money > 120 && v.me.used + 120 <= v.me.cap && v.me.queue.length < 2) out.push({ p: 0, type: 'buy', unit: ['frigate', 'lancer', 'picket'][(v.tick / 40) % 3] });
    if (v.tick % 200 === 0) { const w = v.stars.filter((q) => q.state === 'free').sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]; if (w && v.me.money > 150 && v.tick < 9000 && v.stars.filter((q) => q.by === 0 && q.state === 'winched').length < 1) { const c = { p: 0, type: 'winch', star: w.id }; out.push(c); } } return out; }; },
};
if ((process.argv[1] || '').endsWith('story_play.mjs')) { const { missions } = await import('../js/story/missions.js'), m = missions.find((q) => q.id === process.argv[2]); play(m, process.argv[3] === 'idle' ? () => [] : PLANS[m.id](), { log: true }); }
