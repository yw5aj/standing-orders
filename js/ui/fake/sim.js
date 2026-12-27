// Stand-in for js/sim while it is being built: enough behaviour to exercise every control. Not balanced, not the real rules.
const C = 256, W = 96, H = 54;
const ROLES = ['heavy', 'ranged', 'fast', 'caster', 'siege'];
const HP = { heavy: 90, ranged: 45, fast: 55, caster: 60, siege: 110 }, SPD = { heavy: 26, ranged: 28, fast: 44, caster: 28, siege: 18 };
const RNG = { heavy: 2, ranged: 6, fast: 2, caster: 5, siege: 8 }, COST = { heavy: 120, ranged: 110, fast: 100, caster: 160, siege: 200 };
export const BEATS = { fast: 'ranged', ranged: 'heavy', heavy: 'fast' };
const R = ROLES.map(r => (r === 'caster' ? 'special' : r));
export const data = { fake: true, UNITS: Object.fromEntries(ROLES.map((r, i) => [r, { faction: 'ebb', cls: R[i], power: COST[r], ability: r === 'caster' ? 'vortex' : 'volley', transport: r === 'fast' }])), ROSTER: { ebb: ROLES, wane: ROLES, chord: ROLES }, ABILITIES: { vortex: { aim: 'point', cd: 300, range: 7 * C, r: 5 * C }, volley: { aim: 'point', cd: 300, range: 9 * C, r: 2.5 * C } },
  FACTION_ABILITIES: { ebb: [{ id: 'earlyTide', aim: 'none' }, { id: 'fallBack', aim: 'none' }], wane: [{ id: 'burnDown', aim: 'structure' }, { id: 'sacrifice', aim: 'squad' }], chord: [{ id: 'sling', aim: 'node' }, { id: 'overload', aim: 'node' }] },
  TECH: { open: [2400, 5400], cost: [140, 220], forks: { ebb: [['longReach', 'deepVortex'], ['undertow', 'seawall']], wane: [['richAsh', 'longBurn'], ['whiteHot', 'hullPlate']], chord: [['twinLine', 'quickQueue'], ['resonance', 'longSpan']] } } };
const wells = [[8, 27], [88, 27], [24, 10], [72, 44], [24, 44], [72, 10], [48, 8], [48, 46], [38, 27]].map(([x, y], i) => ({ x: x * C, y: y * C, low: i % 2 === 0 }));
const gates = [[48, 18], [48, 36]].map(([x, y]) => ({ x: x * C, y: y * C }));
export const mapInfo = { w: W, h: H, wells, gates, centre: { x: 48 * C, y: 27 * C }, starts: [{ x: 6 * C, y: 27 * C }, { x: 90 * C, y: 27 * C }] };
const mkSquad = (g, owner, unit, x, y) => { const s = { id: g.nid++, owner, unit, level: 1, n: 8, max: 8, hp: HP[unit] * 8, hpMax: HP[unit] * 8, x: x * C, y: y * C, linked: true, lostTicks: 0, stance: 'skirmish', state: 'idle', morale: 'ok', order: null, cd: 0, path: [], hist: [] }; g.squads.push(s); return s; };
export function createGame({ seed = 1, players, options }) {
  const g = { tick: 0, seed, players: players.map(p => ({ ...p, money: p.faction === 'wane' ? 700 : 200, lane: 'army', strikeCd: 600, scoutCd: 0, fcd: [0, 0], charges: 3, core: 3000 })), options, squads: [], nid: 1, events: [], zones: [], strikes: [], tideShift: 0,
    st: [], result: null };
  mapInfo.starts.forEach((s, i) => g.st.push({ id: 100 + i, kind: 'core', owner: i, x: s.x, y: s.y, hp: 3000, hpMax: 3000 }));
  wells.forEach((w, i) => g.st.push({ id: 110 + i, kind: 'well', owner: i < 2 ? i : -1, x: w.x, y: w.y, low: w.low, hp: 400, hpMax: 400, miners: i < 2 ? 4 : 0, prog: 0 }));
  gates.forEach((w, i) => g.st.push({ id: 130 + i, kind: 'gate', owner: -1, x: w.x, y: w.y, hp: 1, hpMax: 1 }));
  g.st.push({ id: 140, kind: 'relay', owner: 0, x: 26 * C, y: 27 * C, hp: 300, hpMax: 300 }, { id: 141, kind: 'relay', owner: 1, x: 70 * C, y: 27 * C, hp: 300, hpMax: 300 });
  mkSquad(g, 0, 'heavy', 14, 24); mkSquad(g, 0, 'ranged', 13, 30); mkSquad(g, 1, 'fast', 34, 24); mkSquad(g, 1, 'ranged', 82, 30);
  return g;
}
const own = (g, p, id) => g.squads.filter(s => s.owner === p && (id === 'all' || s.id === id));
export function canDo(g, p, c) {
  const P = g.players[p];
  if (g.result) return { ok: false, reason: 'over' };
  if (c.squad !== undefined && c.type !== 'faction' && !own(g, p, c.squad).length) return { ok: false, reason: 'dead' };
  if (c.type === 'buy') { if (own(g, p, 'all').length >= 5) return { ok: false, reason: 'squads' }; if (P.money < COST[c.unit]) return { ok: false, reason: 'money' }; }
  if (c.type === 'upgrade' && P.money < 150) return { ok: false, reason: 'money' };
  if (c.type === 'strike' && P.strikeCd > 0) return { ok: false, reason: 'cooldown' };
  if (c.type === 'ability' && own(g, p, c.squad)[0].cd > 0) return { ok: false, reason: 'cooldown' };
  if (c.type === 'tech' && g.tick < [2400, 5400][c.fork]) return { ok: false, reason: 'fork' };
  return { ok: true };
}
const ev = (g, type, o) => g.events.push({ tick: g.tick, type, ...o });
export function step(g, cmds) {
  g.events = [];
  if (g.result) return g;
  g.tick++;
  for (const c of cmds) {
    const r = canDo(g, c.p, c); if (!r.ok) { ev(g, 'rejected', { p: c.p, reason: r.reason }); continue; }
    const P = g.players[c.p], S = own(g, c.p, c.squad);
    if (c.type === 'move') S.forEach(s => { s.path = c.path.map(p => ({ ...p })); s.order = { type: 'move', path: c.path, mode: c.mode }; s.state = 'move'; s.mode = c.mode; });
    if (c.type === 'retreat') S.forEach(s => { const h = mapInfo.starts[c.p]; s.path = [{ x: h.x + (c.p ? -8 : 8) * C, y: h.y }]; s.state = 'retreat'; s.mode = 'move'; s.order = { type: 'retreat' }; });
    if (c.type === 'stance') S.forEach(s => (s.stance = c.stance));
    if (c.type === 'priority') P.lane = c.lane;
    if (c.type === 'ability') S.forEach(s => { s.cd = 300; g.zones.push({ kind: 'vortex', owner: c.p, x: c.x, y: c.y, r: 5 * C, t0: g.tick + 30, t1: g.tick + 90 }); ev(g, 'abilityCast', { p: c.p, x: c.x, y: c.y }); });
    if (c.type === 'faction') { P.fcd[c.slot] = 600; ev(g, 'abilityCast', { p: c.p, x: c.x, y: c.y }); if (c.slot === 0) g.tideShift += 100; }
    if (c.type === 'strike') { P.strikeCd = 2400; g.strikes.push({ p: c.p, x: c.x, y: c.y, at: g.tick + 400 }); ev(g, 'strikeCalled', { p: c.p, x: c.x, y: c.y, at: g.tick + 400 }); }
    if (c.type === 'buy') { P.money -= COST[c.unit]; const h = mapInfo.starts[c.p]; mkSquad(g, c.p, c.unit, h.x / C + (c.p ? -5 : 5), h.y / C + (g.nid % 5) - 2); }
    if (c.type === 'upgrade') { P.money -= 150; S[0].level = Math.min(3, S[0].level + 1); }
    if (c.type === 'disband') g.squads = g.squads.filter(s => !S.includes(s));
  }
  // a dumb opponent so the fake is not empty
  if (g.tick % 200 === 100) for (const s of own(g, 1, 'all')) if (!s.path.length) { const k = (g.tick / 200 + s.id) % 3 | 0, q = [mapInfo.centre, g.st[4], mapInfo.starts[0]][k]; s.path = [{ x: q.x, y: q.y }]; s.mode = 'attack'; s.state = 'move'; }
  if (g.tick % 600 === 0) { const P = g.players[1]; if (own(g, 1, 'all').length < 4) mkSquad(g, 1, ROLES[(g.tick / 600) % 3], 85, 27); }
  g.players.forEach((P, i) => { if (g.tick % 20 === 0) P.money += g.st.filter(s => s.kind === 'well' && s.owner === i && !(s.stop > g.tick)).length * 2 + 1; P.strikeCd = Math.max(0, P.strikeCd - 1); P.fcd = P.fcd.map(x => Math.max(0, x - 1)); });
  for (const s of g.squads) {
    s.cd = Math.max(0, s.cd - 1);
    const foe = g.squads.filter(e => e.owner !== s.owner).map(e => ({ e, d: Math.hypot(e.x - s.x, e.y - s.y) })).sort((a, b) => a.d - b.d)[0];
    const inR = foe && foe.d < RNG[s.unit] * C + 300;
    if (inR && !(s.mode === 'move' && s.path.length)) {
      s.state = 'fight'; const m = BEATS[s.unit] === foe.e.unit ? 1.25 : BEATS[foe.e.unit] === s.unit ? 0.75 : 1;
      foe.e.hp -= Math.max(1, Math.round(s.n * 0.32 * m)); if (g.tick % 6 === 0) ev(g, 'shot', { x: s.x, y: s.y, tx: foe.e.x, ty: foe.e.y, squad: s.id });
      const n = Math.max(0, Math.ceil(foe.e.hp / HP[foe.e.unit])); if (n < foe.e.n) { ev(g, 'death', { squad: foe.e.id, owner: foe.e.owner, x: foe.e.x, y: foe.e.y }); foe.e.n = n; }
      if (foe.e.n && foe.e.n <= foe.e.max / 3 && foe.e.morale === 'ok') { foe.e.morale = 'shaken'; foe.e.reason = 'losses'; }
    } else if (s.path.length) {
      const p = s.path[0], d = Math.hypot(p.x - s.x, p.y - s.y), v = SPD[s.unit];
      if (d <= v) { s.x = p.x; s.y = p.y; s.path.shift(); if (!s.path.length) { s.state = 'idle'; s.order = null; } } else { s.x += Math.round((p.x - s.x) * v / d); s.y += Math.round((p.y - s.y) * v / d); }
    } else s.state = 'idle';
    const L = links(g, s.owner), ok = L.some(l => (l.x - s.x) ** 2 + (l.y - s.y) ** 2 < l.r * l.r);
    if (ok && !s.linked) { ev(g, 'linkBack', { squad: s.id, owner: s.owner, lostTicks: s.lostTicks, x: s.x, y: s.y }); s.linked = true; s.lostTicks = 0; }
    if (!ok) { if (s.linked) { s.linked = false; s.lastSeen = { x: s.x, y: s.y, tick: g.tick }; ev(g, 'linkLost', { squad: s.id, owner: s.owner, x: s.x, y: s.y }); } s.lostTicks++; }
    for (const w of g.st) {
      const d = Math.hypot(w.x - s.x, w.y - s.y);
      if ((w.kind === 'well' || w.kind === 'gate') && d < 3 * C && w.owner !== s.owner) {
        if (w.kind === 'well' && w.owner >= 0 && w.miners) { if (!(w.warn > g.tick)) { ev(g, 'minersAttacked', { owner: w.owner, x: w.x, y: w.y, id: w.id }); w.warn = g.tick + 200; } if (g.tick % 20 === 0 && --w.miners === 0) { w.stop = g.tick + 1200; g.players[s.owner].money += 60; ev(g, 'minersKilled', { owner: w.owner, by: s.owner, x: w.x, y: w.y, id: w.id }); } }
        else if (++w.prog > 100) { w.owner = s.owner; w.miners = 4; w.prog = 0; ev(g, w.kind === 'gate' ? 'gate' : 'claimed', { owner: s.owner, x: w.x, y: w.y, id: w.id }); }
      }
      if (w.kind === 'core' && w.owner !== s.owner && d < 7 * C) { w.hp -= s.n; if (g.tick % 100 === 0) ev(g, 'coreHit', { owner: w.owner, x: w.x, y: w.y }); if (w.hp <= 0) { g.result = { winner: s.owner, reason: 'core' }; ev(g, 'gameOver', { winner: s.owner }); } }
    }
  }
  for (const s of g.strikes.filter(s => s.at === g.tick)) { ev(g, 'strikeLand', { p: s.p, x: s.x, y: s.y }); g.squads.forEach(q => { if (Math.hypot(q.x - s.x, q.y - s.y) < 5 * C) { q.hp -= 250; q.n = Math.max(0, Math.ceil(q.hp / HP[q.unit])); } }); }
  g.strikes = g.strikes.filter(s => s.at > g.tick);
  g.zones = g.zones.filter(z => z.t1 > g.tick);
  for (const s of g.squads.filter(s => s.n <= 0)) ev(g, 'squadLost', { squad: s.id, owner: s.owner, unit: s.unit, x: s.x, y: s.y });
  g.squads = g.squads.filter(s => s.n > 0);
  const T = tide(g); if (T.ticksLeft === 100) ev(g, 'tideWarning', { next: T.next }); if (T.ticksLeft === 900) ev(g, 'tideTurn', { phase: T.phase });
  return g;
}
const tide = g => { const x = (g.tick + g.tideShift) % 1800, phase = x < 900 ? 'flood' : 'ebb'; return { phase, ticksLeft: 900 - (x % 900), next: phase === 'flood' ? 'ebb' : 'flood' }; };
function links(g, p) { const m = g.players[p].faction === 'ebb' ? (tide(g).phase === 'flood' ? 1.5 : 0.5) : g.players[p].faction === 'wane' ? 0.8 : 1; return g.st.filter(s => s.owner === p && s.kind !== 'gate').map(s => ({ x: s.x, y: s.y, r: Math.round((s.kind === 'core' ? 16 : 10) * C * m), owner: p })); }
export const hash = g => (g.tick * 2654435761 ^ g.squads.reduce((a, s) => a * 31 + s.x * 7 + s.y + s.hp | 0, 7)) >>> 0;
const NOFOG = new Uint8Array(W * H).fill(2);
export function view(g, p) {
  const P = g.players[p], pow = s => Math.round(COST[s.unit] * s.n / s.max * (1 + 0.3 * (s.level - 1))), mine = own(g, p, 'all');
  const share = l => (P.lane === l ? 70 : 15);
  return {
    tick: g.tick, me: { faction: P.faction, money: P.money, income: g.st.filter(s => s.kind === 'well' && s.owner === p).length * 2 + 1, cap: Math.min(1200, 300 + Math.floor(g.tick / 1200 * 150)), power: mine.reduce((a, s) => a + pow(s), 0), priority: P.lane, lanes: { army: share('army'), expand: share('expand'), tech: share('tech') }, abilities: P.fcd.map((cd, i) => ({ id: ['a', 'b'][i], ready: cd === 0, cd, charges: i ? undefined : 3 })), strike: { ready: P.strikeCd === 0, cd: P.strikeCd, pending: g.strikes.filter(s => s.p === p).map(s => ({ x: s.x, y: s.y, at: s.at })) }, tech: [null, null], core: { hp: g.st[p].hp, hpMax: 3000 } },
    tide: tide(g), squads: g.squads.map(s => ({ ...s, power: pow(s), path: undefined, order: s.order && { ...s.order, path: s.path.map(q => ({ ...q })) } })),
    units: g.squads.flatMap(s => Array.from({ length: s.n }, (_, i) => ({ id: s.id * 100 + i, squad: s.id, owner: s.owner, type: s.unit, x: s.x + ((i % 4) - 1.5) * 170 | 0, y: s.y + ((i >> 2) - 0.5) * 170 | 0, hp: 1, face: 0, state: s.state }))),
    structures: g.st.map(s => ({ ...s, state: s.stop > g.tick ? 'stopped' : 'ok' })), lines: [], links: links(g, p), zones: g.zones.concat(g.strikes.filter(s => s.p === p || s.at - g.tick < 60).map(s => ({ kind: 'strike', owner: s.p, x: s.x, y: s.y, r: 5 * C, t0: s.at - 400, t1: s.at }))), heat: [], fog: NOFOG, events: g.events, result: g.result,
  };
}
