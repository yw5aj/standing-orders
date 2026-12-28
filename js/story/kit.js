// Small words the missions are written in. Everything here only builds data for js/sim/mission.js.
import zh from './text.zh.js';
import en from './text.en.js';
export const U = (cells) => Math.round(cells * 256);
export const len = (x, y) => Math.sqrt(x * x + y * y); // not Math.hypot: its last digit differs between browsers, and a replay or a second player would drift apart
export const P = (x, y) => ({ x: U(x), y: U(y) });
export const sec = (s) => Math.round(s * 20);
// Seconds a radio line stays up, in the slower of the two languages. Scenes are paced by it, so nobody is talked over.
const text = (d, key) => key.split('.').reduce((o, k) => o && o[k], d) || '';
export const secsOf = (key) => Math.max(2.6, text(zh, key).length * 0.2, text(en, key).length * 0.065);
export const at = (p, unit, x, y, o = {}) => ({ p, unit, ...P(x, y), ...o });
export const spot = (x, y) => `at:${U(x)},${U(y)}`; // a place, for vars.point / vars.to of a hint
export const near = (tag, x, y, r) => ({ area: { tag, ...P(x, y), r: U(r) } });
export const anyNear = (p, x, y, r) => ({ area: { p, ...P(x, y), r: U(r) } });
export const dead = (...tags) => (tags.length === 1 ? { dead: tags[0] } : { all: tags.map((t) => ({ dead: t })) });
export const flag = (name, value) => ({ flag: name, ...(value === undefined ? {} : { value }) });
export const not = (c) => ({ not: c });
export const all = (...c) => ({ all: c });
export const any = (...c) => ({ any: c });
export const done = (id) => ({ flag: '_' + id });
export const after = (id, s) => ({ since: [id, sec(s)] });
export const go = (tag, x, y, then) => ({ order: { tag, type: 'move', ...P(x, y), ...(then ? { then } : {}) } });
export const hunt = (...tags) => ({ ai: tags.map((tag) => ({ tag, mode: 'hunt' })) });
export const truce = (p, on = true) => ({ command: { p, type: 'ceasefire', on } });
export const timer = (id, s, key) => ({ timer: { id, ticks: sec(s), key } });
export const ring = (id, s, x = 0, y = 0, max) => ({ ring: { id, ticks: sec(s), ...P(x, y), ...(max ? { max: U(max) } : {}) } });
export const star = (i) => 11 + i; // the id of the i-th star of the mission's map

// one mission's vocabulary
export function book(id) {
  const triggers = [];
  const key = (k) => (k.startsWith('story.') ? k : `story.${id}.${k}`);
  const say = (who, k, o = {}) => ({ say: key(k), who: who || undefined, ...(who ? {} : { kind: 'caption' }), ...o });
  // T(name, condition, actions, {delay, repeat, times, until}): afterwards done(name) is true
  const T = (name, cond, acts = [], o = {}) => { triggers.push({ id: name, if: cond, do: [...acts, flag('_' + name)], ...o }); return done(name); };
  // talk(name, condition, [[gap in seconds, who, key, more] | [gap, action, action..]]): a scene. A gap counts from the end of the line before.
  // done(name) when the last line begins, done(name + '.') when it has been read.
  const talk = (name, cond, lines) => {
    let t = 0; triggers.push({ id: name + '~', if: cond });
    lines.forEach(([gap, ...what], i) => {
      const acts = typeof what[0] === 'string' ? [say(what[0], what[1], what[2])] : what, line = acts.find((a) => a && a.say); t += gap;
      triggers.push({ id: `${name}~${i}`, if: { fired: name + '~' }, delay: Math.max(1, sec(t)), do: i === lines.length - 1 ? [...acts, flag('_' + name)] : acts });
      if (line) t += line.ms ? line.ms / 1000 : secsOf(line.say);
    });
    triggers.push({ id: name + '.', if: { fired: name + '~' }, delay: Math.max(1, sec(t)), do: flag(`_${name}.`) });
    return done(name + '.');
  };
  // nag: says it again and again as long as the condition holds
  const nag = (name, cond, every, who, k, o) => triggers.push({ id: name + '^', if: cond, delay: sec(every), do: flag('_' + name + '^') }, { id: name, if: all(done(name + '^'), cond), repeat: sec(every), times: 5, do: say(who, k, o) });
  const story = (k, o = {}) => ({ text: key(k), ...o });
  return { triggers, say, T, talk, nag, story, key };
}
// what most missions share. M: { hero squads mend under way; flags that later missions read }
export const mend = (pct = 2, every = 40) => ({ id: 'mend', if: { at: 40 }, repeat: every, do: { heal: { p: 0, pct } } });
export const KEEP = ['signed', 'rest_free', 'ship', 'cradle', 'telegram', 'order'];
export const choose = (id, k, options) => ({ ask: { id, key: k, options } });
// waves([[second, [squad, ..]], ..]): bodies that come for something; every squad gets a tag of its own, wave k = w0, w1 ..
export const waves = (id, from, list) => list.map(([s, squads], k) => ({ id: `${id}${k}`, if: all(from, after0(from, s)), do: { spawn: squads.map((q, i) => ({ ...q, tag: q.tag || `${id}${k}_${i}` })) } }));
const after0 = (from, s) => (from.fired ? { since: [from.fired, sec(s)] } : { at: sec(s) });
// The flagship is lost and the game goes on (m3, m9): everybody got off, and the orders come from the home star. The second one gets a line of its own.
export const bridge = (T, say, until = 1e9) => [1, 2].forEach((n) => T('bridge' + n, all({ event: { type: 'flagLost' } }, ...(n > 1 ? [done('bridge1')] : []), (q) => q.tick < until), [say('ding', 'story.saved.' + (n > 1 ? 'bridge2' : 'bridge'))], { delay: sec(2) }));
// Nobody speaks after his ship is lost. m.ships: { who: { tags: [his squads], there: [keys that only somebody on the spot can say], or: { key: [who, key] }, saved: [who, key], from: trigger that brings them in, if they are not there from the start } }
// With all his squads dead his lines fall away, or somebody else has them (or). `saved`: five seconds later one line says he was fished out; from then on he speaks again, but not the `there` lines.
export function aboard(m) {
  if (!m.ships) return m; const full = (k) => (k.startsWith('story.') ? k : `story.${m.id}.${k}`);
  for (const who in m.ships) {
    const S = m.ships[who], there = (S.there || []).map(full), or = Object.fromEntries(Object.entries(S.or || {}).map(([k, [w, l]]) => [full(k), [w, full(l)]]));
    const lost = (q) => !S.tags.some((t) => q.alive(t));
    const wrap = (a) => (!a || a.say === undefined || a.who !== who ? a : Object.assign((q) => (!lost(q) || (q.flags['saved_' + who] && !there.includes(a.say)) ? a : or[a.say] ? { ...a, who: or[a.say][0], say: or[a.say][1] } : []), { line: a }));
    for (const t of m.triggers) t.do = Array.isArray(t.do) ? t.do.map(wrap) : wrap(t.do);
    if (S.saved) m.triggers.push({ id: 'saved_' + who, if: { all: [...S.tags.map((tag) => ({ dead: tag })), ...(S.from ? [{ fired: S.from }] : [])] }, delay: sec(5), do: [{ flag: 'saved_' + who }, { say: full(S.saved[1]), who: S.saved[0] }] });
  }
  return m;
}
