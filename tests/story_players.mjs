import { i18n } from '../js/story/index.js';
const text = (l, k) => k.split('.').reduce((o, q) => o && o[q], i18n[l]) || '';
// How far the radio falls behind the action if every line stays up as long as the UI keeps it (js/ui/main.js: radio)
export function radioLag(said, lang = 'zh') {
  let free = 0, worst = 0, at = '';
  for (const s of said) { if (s.flush) { free = s.t / 20; continue; } const t = s.t / 20, w = Math.max(0, free - t); if (w > worst) { worst = w; at = s.key; } free = Math.max(free, t) + (s.ms ? s.ms / 1000 : Math.max(3.8, text(lang, s.key).length * (lang === 'zh' ? 0.24 : 0.08))); }
  return { worst, at, left: free };
}
// Plays the campaign without a screen: runs a mission in the sim with a scripted player, answers the press plates as the UI would.
import { createGame, step, view, canDo, hash } from '../js/sim/index.js';
const C = 256;
export function play(m, script, { max = 14000, seed = 1, log = null, options = {}, carry } = {}) {
  const g = createGame({ seed, mission: m, carry, players: m.players, options: { units: 'stance', link: true, fear: true, ...options } });
  const said = [], down = {}; let v = view(g, 0);
  const id = (tag) => g.mission.tags[tag];
  const api = {
    get v() { return v; }, get t() { return v.tick / 20; }, flag: (f) => v.mission.flags[f], id,
    sq: (tag) => v.squads.find((s) => s.id === id(tag) && s.owner === 0), mine: () => v.squads.filter((s) => s.owner === 0),
    foes: () => v.squads.filter((s) => s.owner === 1 && s.visible),
    foeNear: (s, r = 9) => { let b = null, bd = (r * C) ** 2; for (const e of api.foes()) { const d = (e.x - s.x) ** 2 + (e.y - s.y) ** 2; if (d < bd) { bd = d; b = e; } } return b; },
    is: (s, x, y, r = 2) => !!s && (s.x - x * C) ** 2 + (s.y - y * C) ** 2 < (r * C) ** 2,
    move: (tag, x, y, mode = 'attack', o = {}) => ({ type: 'move', squad: typeof tag === 'string' ? id(tag) : tag, path: [{ x: Math.round(x * C), y: Math.round(y * C) }], mode, ...o }),
    once: {}, press: {},
  };
  while (!g.result && g.tick < max) {
    const cmds = [];
    if (script) for (const c of script(api) || []) if (c) cmds.push({ p: 0, ...c });
    for (const pr of m.press || []) { // the plate of the UI: finger down after a second, order at `ms`, finger up
      const F = g.mission.flags, on = F[pr.on] && !F[pr.id];
      if (!on || !script || script.neverPress) continue;
      const d = (down[pr.id] ||= g.tick + 30);
      if (g.tick === d) { F[pr.id + '_down'] = 1; said.push({ t: g.tick, flush: true }); }
      if (g.tick >= d + (script.pressFor || Math.round((pr.ms || 1500) / 50) + 60)) { F[pr.id] = 1; F[pr.id + '_up'] = 1; }
    }
    step(g, cmds);
    v = view(g, 0);
    for (const e of g.events) {
      if (e.type === 'missionEvent') { said.push({ t: g.tick, key: e.key, who: e.who, ms: e.ms }); if (log) log(`${(g.tick / 20).toFixed(1).padStart(6)}  ${e.who || '-'}: ${e.key}`); }
      else if (log && ['goalDone', 'squadLost', 'linkLost', 'linkBack', 'structLost', 'rejected', 'claimed', 'overload', 'gameOver', 'rout', 'strikeLand', 'tideTurn', 'boarded', 'unloaded'].includes(e.type)) log(`${(g.tick / 20).toFixed(1).padStart(6)}      [${e.type}${e.id ? ' ' + e.id : ''}${e.key ? ' ' + e.key : ''}${e.squad ? ' ' + (Object.keys(g.mission.tags).find((k) => g.mission.tags[k] === e.squad) || e.squad) : ''}${e.reason ? ' ' + e.reason : ''}${e.command ? ' ' + e.command : ''}${e.phase ? ' ' + e.phase : ''}${e.kind ? ' ' + e.kind : ''}]`);
    }
  }
  return { result: g.result, ticks: g.tick, secs: g.tick / 20, said, fired: g.mission.fired, flags: g.mission.flags, hash: hash(g), goals: g.mission.goals, g };
}
