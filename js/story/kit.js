// Small words the missions are written in. Nothing here runs outside the sim's own mission step.
import { P, U } from './maps.js';
import zh from './text.zh.js';
import en from './text.en.js';
// Seconds a radio line stays up in the slower of the two languages (same rule as the UI). Scenes are paced by it, so nobody is talked over.
const secsOf = (key) => { const f = (d) => key.split('.').reduce((o, k) => o && o[k], d) || ''; return Math.max(3.8, f(zh).length * 0.24, f(en).length * 0.08); };
export const sec = (s) => Math.round(s * 20);
// an enemy that is not told to hold goes looking for you once its marching order is done, so no mission can wait for a squad lost in a corner
export const at = (p, unit, x, y, o = {}) => ({ p, unit, ...P(x, y), ...(p === 1 && !o.stance && !('ai' in o) ? { ai: { mode: 'hunt' } } : {}), ...o });
// a mission left alone ends by itself after a long while
export const longDay = (min) => ({ at: min * 1200 });
export const calm = (...tags) => tags.map((tag) => ({ ai: { tag, mode: null } }));
export const hunt = (...tags) => tags.map((tag) => ({ ai: { tag, mode: 'hunt' } }));
export const near = (tag, x, y, r) => ({ area: { tag, ...P(x, y), r: U(r) } });
export const anyNear = (p, x, y, r) => ({ area: { p, ...P(x, y), r: U(r) } });
// east of column x, wherever on the map (a circle so wide that its edge is a line)
export const past = (tag, x) => ({ area: { tag, ...P(x + 200, 22), r: U(200) } });
export const go = (tag, path, mode = 'attack') => ({ order: { tag, type: 'move', path: path.map(([x, y]) => P(x, y)), mode } });
export const cast = (tag, x, y) => ({ order: { tag, type: 'ability', ...P(x, y) } });
export const stance = (tag, s) => ({ order: { tag, type: 'stance', stance: s } });
export const dead = (...tags) => (tags.length === 1 ? { dead: tags[0] } : { all: tags.map((t) => ({ dead: t })) });
export const flag = (name, value) => ({ flag: name, ...(value === undefined ? {} : { value }) });
export const done = (id) => ({ flag: '_' + id });
export const not = (c) => ({ not: c });
export const truce = (p, on = true) => ({ command: { p, type: 'ceasefire', on } });
export const wave = (x0, y0, x1, y1, dx, dy, s, o = {}) => ({ wave: { x0: U(x0), y0: U(y0), x1: U(x1), y1: U(y1), dx: U(dx), dy: U(dy), ticks: sec(s), ...o } });
export const ground = (to, ...rects) => ({ terrain: { rects, to } }); // 0 open, 2 wall, 3 fire
export const show = (x, y, r, s, p = 0) => ({ reveal: { p, ...P(x, y), r: U(r), ticks: sec(s) } }); // never send the camera to the dark: light the place first
export const timer = (id, s, key) => ({ timer: { id, ticks: sec(s), key } });
export const STILL = { phase: 'flood', ticksLeft: 100000, live: false }; // no swell in this battle
// one mission's vocabulary
export function book(id) {
  const triggers = []; let n = 0;
  const say = (who, key, o = {}) => ({ say: `story.${id}.${key}`, who: who || undefined, ...o });
  // T(name, condition, [actions]): fires once and then sets the flag _name, so later triggers can wait for done(name)
  // The watchdog, o.or: other ways into this beat, so that no road leads past the story. A condition (say, somebody is already beyond the place),
  // or [beat, seconds]: that long after that beat this one comes anyway, for whatever its condition waits for is lost, stuck or was gone round.
  const ways = (cond, or) => (or ? { any: [cond, ...or.map((w) => (Array.isArray(w) ? { all: [done(w[0]), { since: [w[0], sec(w[1])] }] } : w))] } : cond);
  const T = (name, cond, acts, { or, ...o } = {}) => { triggers.push({ id: name, if: ways(cond, or), do: [...acts, flag('_' + name)], ...o }); return done(name); };
  // talk(name, condition, [[seconds, who, key, opts] | [seconds, action...]], ...): a scene; the pauses add up. done(name) is true after the last line
  const talk = (name, cond, lines, { or } = {}) => {
    let t = 0, busy = 0; const start = `${name}~`;
    T(start, cond, [], { or });
    lines.forEach(([wait, ...what], i) => {
      const acts = typeof what[0] === 'string' ? [say(what[0], what[1], what[2])] : what, line = acts.find((a) => a && a.say);
      t = line ? Math.max(t + wait, busy) : t + wait; if (line) busy = t + (line.ms ? line.ms / 1000 : secsOf(line.say));
      const last = i === lines.length - 1;
      triggers.push({ id: `${name}~${++n}`, if: done(start), delay: Math.max(1, sec(t)), do: last ? [...acts, flag('_' + name)] : acts });
    });
    triggers.push({ id: `${name}.`, if: done(start), delay: Math.max(1, sec(Math.max(t, busy))), do: [flag(`_${name}.`)] }); // the last word has been read
    return done(name);
  };
  // nag(name, while, every seconds, who, key): says it again and again as long as the player has not done it
  const nag = (name, cond, every, who, key, o) => { triggers.push({ id: name + '~', if: cond, delay: sec(every), do: [flag('_' + name + '~')] }, { id: name, if: { all: [done(name + '~'), cond] }, do: [say(who, key, o)], repeat: sec(every) }); };
  const after = (name, cond, s, acts) => T(name, cond, acts, { delay: Math.max(1, sec(s)) });
  // tugs plant a beacon here, and plant it again when it has been shot down and the place is quiet
  const beacon = (x, y) => { const k = `bc_${x}_${y}`, r = { relay: { p: 0, ...P(x, y), building: true } }; triggers.push({ id: k, if: { all: [{ flag: k }, not({ relay: { p: 0, ...P(x, y), r: U(1.5) } }), not({ area: { p: 1, ...P(x, y), r: U(9) } })] }, repeat: 240, delay: 160, do: [r] }); return { ...r, flag: k }; };
  const cards = (kind, list) => list.map(([scene, who], i) => ({ text: `story.${id}.${kind}${i + 1}`, scene, ...(who ? { who } : {}) }));
  return { triggers, say, T, talk, nag, after, cards, beacon };
}
export { P, U };
