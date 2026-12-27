// Scripted players for every mission: `win` plays like a careful newcomer (one order every second or two), `lose` plays badly on purpose.
// Each entry returns a fresh function of the api in story_players.mjs.
// pace 1 = quick hands; 3 = somebody who reads everything first
// pace 'one' = a real newcomer: a single order every three seconds, one squad at a time
const every = (n, f, pace = 1) => {
  const one = pace === 'one', gap = one ? 60 : n * 20 * pace; let last = -1e9, turn = 0;
  return (a) => { if (a.v.tick - last < gap || a.t < (one ? 8 : pace * 3)) return []; const r = (f(a) || []).filter(Boolean); if (r.length) last = a.v.tick; return one && r.length ? [r[turn++ % r.length]] : r; };
};
const far = (s, x, y, r) => s && !((s.x - x * 256) ** 2 + (s.y - y * 256) ** 2 < (r * 256) ** 2);
const idle = (s) => !!s && s.state === 'idle' && !s.pending;
const hit = (a, tag, r = 8) => { const s = a.sq(tag), e = s && s.cd === 0 && !s.pending && a.foeNear(s, r); return e ? { type: 'ability', squad: s.id, x: e.x, y: e.y } : null; };
// send a squad somewhere once it has nothing to do and is not there yet
const to = (a, tag, x, y, r = 3, mode, o) => { const s = a.sq(tag); return idle(s) && far(s, x, y, r) ? a.move(tag, x, y, mode, o) : null; };
const well = (a, no) => a.v.structures.find((k) => k.kind === 'well' && k.no === no);
export const scripts = {
  m1: {
    win: (pace) => every(1.5, (a) => {
      const ada = a.sq('ada'), six = a.sq('six'), f = a.flag;
      if (a.t < 3) return [];
      const e = ada && a.foeNear(ada, 8);
      if (ada && e && ada.cd === 0 && f('hud_unit')) return [{ type: 'ability', squad: ada.id, x: e.x, y: e.y }];
      if (!f('_stump')) return ada && idle(ada) ? [a.move('ada', 20, 29)] : [];
      if (!f('_six')) return [far(ada, 25, 28, 3) && idle(ada) ? a.move('ada', 25, 28) : null, far(six, 26, 27, 3) && idle(six) ? a.move('six', 26, 27) : null];
      if (!f('_lash')) return [ada && idle(ada) ? a.move('ada', 33, 30) : null, idle(six) ? a.move('six', 34, 33) : null];
      if (!f('_guard')) return [ada && idle(ada) ? a.move('ada', 43, 28) : null, idle(six) ? a.move('six', 47, 28) : null];
      if (f('_hinge') && !f('in')) return [idle(six) ? a.move('six', 50.5, 25) : null, ada && idle(ada) && far(ada, 45, 26, 3) ? a.move('ada', 45, 26) : null];
      return [];
    }, pace),
    lose: () => every(2, (a) => [to(a, 'six', 47, 27, 2)]),
  },
  m2: {
    win: (pace) => every(1.5, (a) => {
      const f = a.flag, w = [0, 1, 2].map((i) => well(a, i)), g = a.v.me.abilities[1];
      if (a.t < 4) return [];
      if (f('_lift')) return [];
      if (f('_third')) { const near = a.foes().filter((e) => e.x > 34 * 256).length; if (near >= 2 && g.ready && w[0].owner === 0) return [{ type: 'faction', slot: 1, target: w[0].id, x: w[0].x, y: w[0].y }]; return [to(a, 'pillar', 40, 21), to(a, 'lash', 43, 24), to(a, 'thread', 43, 20), hit(a, 'lash')]; }
      if (w[1].owner !== 0) { const c = to(a, 'thread', 41, 8, 2, 'attack', { claim: w[1].id }); if (c) return [c]; }
      if (w[2].owner !== 0) { const c = to(a, 'lash', 41, 36, 2, 'attack', { claim: w[2].id }); if (c) return [c]; }
      return [hit(a, 'lash'), to(a, 'pillar', 41, 12, 4), hit(a, 'thread', 4)];
    }, pace),
    lose: () => every(2, (a) => a.t < 200 ? ['pillar', 'lash', 'thread'].map((t) => to(a, t, 70, 5)) : []),
  },
  m3: {
    win: (pace) => every(1.2, (a) => {
      const f = a.flag, S = [[34, 9], [36, 34], [57, 12], [61, 33], [69, 22]], flood = a.v.tide.phase === 'flood';
      if (a.t < 3 || f('_four')) return [];
      const i = [0, 1, 2, 3, 4].find((k) => !f('_b' + k)); const [x, y] = S[i];
      if (!flood) return ['shield', 'mirror', 'eddy', 'ferry'].map((t) => { const s = a.sq(t); return s && !s.tideOrder && a.v.tide.ticksLeft < 200 ? { type: 'tideOrder', squad: s.id, order: { type: 'move', path: [{ x: x * 256, y: y * 256 }], mode: 'attack' } } : null; });
      return [hit(a, 'mirror'), to(a, 'shield', x, y, 2), to(a, 'mirror', x - 3, y, 2), to(a, 'eddy', x - 3, y - 2, 2), hit(a, 'eddy'), to(a, 'ferry', x - 2, y + 2, 2), hit(a, 'shield', 3)];
    }, pace),
    lose: () => () => [],
  },
  m5: {
    win: (pace) => every(1.5, (a) => {
      const f = a.flag, T = ['ada', 'old', 'fire'], all = (x, y, r, mode) => T.map((t) => to(a, t, x, y, r, mode));
      if (f('_run')) return [f('_tow') || !a.sq('old') ? to(a, 'old', 8, 25, 5, 'move') : to(a, 'old', 45, 41, 2, 'move'), to(a, 'ada', 8, 22, 5, 'move'), to(a, 'fire', 8, 28, 5, 'move')];
      if (f('_close')) return [];
      const ab = [hit(a, 'ada'), hit(a, 'old', 3)]; if (!f('_t1')) return [...ab, ...all(29, 40, 3)];
      const s = a.sq('old') || a.sq('ada') || a.sq('fire'); if (!f('_lane')) return all(38, 35, 2); if (!f('_t2')) return [...ab, ...all(38, 9, 2)];
      return s ? [...ab, ...all(53, 25, 2)] : [];
    }, pace),
    lose: () => Object.assign(scripts.m5.win(2), { neverPress: true }),
  },
  m9: {
    win: (pace) => every(1.5, (a) => {
      const f = a.flag, lead = !a.sq('tower') && !a.sq('sail'), on = (x, y, r = 3) => (lead ? [to(a, 'you', x, y, r), to(a, 'ada', x - 2, y, r)] : [to(a, 'you', x - 6, y, r), to(a, 'ada', x - 4, y, r), to(a, 'tower', x, y - 1, r), to(a, 'sail', x - 2, y + 1, r)]);
      if (f('reached')) return [];
      const use = [hit(a, 'ada'), hit(a, 'you', 3)].filter(Boolean); if (use.length) return use;
      if (!f('_first')) return on(23, 31); if (!f('open')) return on(33, 31, 2); if (!f('_crest')) return a.foeNear(a.sq('you') || { x: 0, y: 0 }, 9) ? [] : on(36, 32);
      const rest = ['ada', 'tower', 'sail'].filter((t) => a.sq(t));
      if (!f('_way')) { const lone = rest.length < 2; return [...rest.map((t, k) => to(a, t, 46 - k, 29 + k, 2)), lone ? to(a, 'you', 46, 28, 2) : to(a, 'you', 39, 30, 2)]; }
      return [to(a, 'you', 50, 27, 1)];
    }, pace),
    lose: () => every(2, (a) => [to(a, 'you', 47, 29, 2)]),
  },
  m4: {
    win: (pace) => every(1.5, (a) => {
      const f = a.flag, w = [1, 2, 3, 4].map((i) => well(a, i)), me = a.v.me, C = 256, T = a.mine().filter((s) => s.id !== a.id('relief'));
      if (f('_both')) return [];
      if (a.v.tick % 800 > 400 && a.v.tick % 800 < 460 && me.strike.ready && !f('_patrolDown')) return [{ type: 'strike', x: 47 * C, y: 11 * C }];
      const buy = T.length < 5 && !me.queue.length && a.t > 30 ? { type: 'buy', unit: T.length % 2 ? 'hulk' : 'thrower' } : null;
      const grab = [w[0].owner !== 0 ? to(a, 'ada', 18, 10, 2, 'attack', { claim: w[0].id }) : null, w[1].owner !== 0 ? to(a, 'old', 18, 36, 2, 'attack', { claim: w[1].id }) : null];
      const ab = [hit(a, 'ada'), hit(a, 'old', 3)];
      if (!f('_patrolDown') && a.t < 420) return [buy, ...grab, ...ab, a.t > 170 ? to(a, 'ada', 28, 20) : null];
      const y = f('_a') ? 36 : 10; return [buy, ...ab, ...T.map((s) => idle(s) && far(s, 48, y, 3) ? a.move(s.id, 48, y) : null)];
    }, pace),
    lose: () => every(3, (a) => ['ada', 'old', 'ting'].map((t) => to(a, t, 47, 11, 2))),
  },
  m6: {
    win: (pace) => every(1, (a) => { const f = a.flag, g = (x, y) => [to(a, 'you', x, y, 1.5, 'move')];
      if (!f('_ada')) return g(21, 12.5); if (!f('_tom')) return g(21, 35.5); if (!f('_field')) return g(34, 23); if (!f('_harrow')) return []; if (!f('_nadia')) return g(51, 14.5); return [...g(59, 21), to(a, 'gun', 55, 20, 3, 'move'), to(a, 'dock', 55, 23, 3, 'move'), to(a, 'relief', 56, 18, 3, 'move')]; }, pace),
    lose: () => every(1, (a) => (a.flag('_field') ? [to(a, 'you', 48, 36.5, 1, 'move')] : [to(a, 'you', 34, 23, 1.5, 'move')])),
  },
  m7: {
    win: (pace, greedy) => every(1, (a) => {
      const f = a.flag, out = [], jobs = [['ting', 's1', 32, 34, 9, 23], ['ting', 's2', 53, 11, 9, 23], ...(greedy ? [['ting', 's3', 75, 34, 9, 23]] : []), ['ting', 'plug', 14, 30, 57, 23]], busy = new Set();
      for (const [b, s, x, y, hx, hy] of jobs) {
        const B = a.sq(b), Q = a.sq(s); if (!B || busy.has(b) || !Q) continue; if (f(s === 'plug' ? '_down' : '_h' + s[1])) continue; busy.add(b); if (!idle(B)) continue;
        const e = a.foeNear(B, 9); if (e) { out.push(a.move(b, e.x / 256, e.y / 256)); continue; }
        if (B.cargo) out.push({ type: 'land', transport: B.id, x: hx * 256, y: hy * 256 }); else if (a.is(B, x, y, 7)) out.push({ type: 'pickup', transport: B.id, squad: Q.id }); else out.push(a.move(b, x, y, 'move'));
      }
      return out;
    }, pace),
    all: (pace) => Object.assign(scripts.m7.win(pace, true), { neverPress: true }),
    lose: () => every(2, (a) => [to(a, 'ting', 73, 22, 2)]),
  },
  m8: {
    win: (pace) => every(1.5, (a) => {
      const f = a.flag, palm = a.sq('palm'), T = a.mine().filter((q) => q !== palm), all = (x, y, r = 4, mode) => T.map((q, i) => idle(q) && far(q, x, y, r) ? a.move(q.id, x, y + (i % 3) - 1, mode) : null);
      if (f('_hail') && !f('_ask')) return [];
      if (f('_ask')) { const there = T.some((q) => a.is(q, 57, 35, 7)), out = a.foes().some((e) => a.is(e, 57, 35, 6)); if (there && !out) a.once.south = 1; return a.once.south ? [to(a, 'palm', 66, 27, 4, 'move')] : [...all(57, 35, 2), to(a, 'palm', 50, 28, 2)]; }
      const use = [hit(a, 'lash'), hit(a, 'palm', 6)].filter(Boolean); if (use.length) return use;
      if (!f('_south')) return [...all(47, 35), to(a, 'palm', 57, 35)];
      if (!f('_mid')) return [...all(45, 28), to(a, 'palm', 57, 35)]; if (!f('_north')) return [...all(47, 10), to(a, 'palm', 57, 9)];
      return [to(a, 'palm', 48, 28, 2), ...all(44, 29)];
    }, pace),
    lose: () => every(2, (a) => [to(a, 'palm', 47, 34, 2)]),
  },
};
