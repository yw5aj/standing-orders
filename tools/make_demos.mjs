// Finds bot matches worth watching and writes js/demos.js. Words are written by hand, in tools/demos_text.mjs.
// node tools/make_demos.mjs scan [--n 360] [--seed 1] [--out /tmp/demos_scan.json]   play many, score, list the best per pairing and map
// node tools/make_demos.mjs log <map> <seed> <fA> <styleA> <fB> <styleB>              one match told in events, to write the words from
// node tools/make_demos.mjs write                                                     play the chosen ones again and write js/demos.js
import fs from 'node:fs';
import { replay } from '../js/bot/watch.js';
import { STYLES } from '../js/bot/styles.js';
import { SKIRMISH_MAPS } from '../js/sim/index.js';
import { UNITS, LEVEL } from '../js/sim/data.js';
const F = ['ebb', 'wane', 'chord'], cell = (v) => v >> 8;
const power = (g, p) => g.squads.reduce((a, s) => a + (s.p === p && !s.dead ? UNITS[s.unit].power * LEVEL.power[s.level - 1] / 100 * s.units.length / s.max : 0), 0);
const coreOf = (g, p) => { const s = g.structs.find((q) => q.kind === 'core' && q.p === p); return s ? Math.max(0, s.hp / s.hpMax) : 0; };
const wellsOf = (g, p) => g.structs.filter((s) => s.kind === 'well' && s.p === p).length;

export function study(d) { // one match with the figures that make it worth watching
  const lead = [], notes = [], units = [new Set(), new Set()], tricks = [new Set(), new Set()], fronts = []; let fight = [];
  const r = replay(d, (g, orders) => {
    const t = g.tick;
    for (const s of g.squads) units[s.p].add(s.unit);
    for (const o of orders) {
      const f = o.type === 'faction' ? [['earlyTide', 'fallBack'], ['burnDown', 'sacrifice'], ['sling', 'overload']][F.indexOf(d.players[o.p].faction)][o.slot] : o.mode === 'burn' ? 'oneWay' : ['tideOrder', 'cutLine', 'keep', 'strike', 'pickup', 'repair'].includes(o.type) ? o.type : o.type === 'buildRelay' && o.squad ? 'beaconHere' : null;
      if (f) { tricks[o.p].add(f); if (!['oneWay', 'repair', 'keep'].includes(f)) notes.push([t, 'p' + o.p, 'ORDER ' + f, o.squad || o.target || o.transport || '', o.x ? cell(o.x) + ',' + cell(o.y) : '']); }
    }
    for (const e of g.events) {
      const at = e.x !== undefined ? cell(e.x) + ',' + cell(e.y) : '', who = e.owner !== undefined ? 'p' + e.owner : 'm' + e._mask;
      if (e.type === 'abilityCast') tricks[e.owner].add(e.ability);
      if (['claimed', 'structLost', 'gate', 'rout', 'flagLost', 'flagSet', 'techDone', 'slingLand', 'slingCut', 'lineCut', 'dropped', 'sacrifice', 'burned', 'tideTurn', 'linkLost', 'linkBack', 'endgame'].includes(e.type)) notes.push([t, who, e.type, e.unit || e.kind || e.tech || e.phase || e.how || (e.squad || ''), at, e.reason || e.choice || '']);
      if (e.type === 'abilityCast') notes.push([t, who, 'cast ' + e.ability, e.squad, at]);
      if (e.type === 'minersKilled' && (e._mask & (1 << e.owner))) notes.push([t, who, 'tugsKilled', e.well, at, e.stolen]);
    }
    for (const q of g.log) if (q.tick === t && (q.type === 'squadLost' || q.type === 'strike' || q.type === 'vortex')) notes.push([t, 'p' + q.p, q.type.toUpperCase(), q.unit || '', cell(q.x) + ',' + cell(q.y), q.n + (q.type === 'squadLost' && !q.linked ? ' OUT OF LINK' : '')]);
    if (t % 100 === 0) for (const s of g.squads) if (s.eng && !s.dead) fight.push([cell(s.x), cell(s.y), s.p]);
    if (t % 600 === 0) {
      lead.push([Math.round(power(g, 0)), Math.round(power(g, 1)), wellsOf(g, 0), wellsOf(g, 1), Math.round(coreOf(g, 0) * 100), Math.round(coreOf(g, 1) * 100)]);
      const c = []; for (const f of fight) { if (!c.some((q) => (q[0] - f[0]) ** 2 + (q[1] - f[1]) ** 2 < 200)) c.push(f); } fronts.push(c.length); fight = [];
    }
  });
  // score
  const w = r.winner, m = r.ticks / 1200, bal = lead.map((q) => { const a = q[0] + 60 * q[2] + 6 * q[4], b = q[1] + 60 * q[3] + 6 * q[5]; return (a - b) / (a + b); });
  let turns = 0, side = 0; for (const b of bal.slice(2)) { const s = b > 0.08 ? 1 : b < -0.08 ? -1 : 0; if (s && side && s !== side) turns++; if (s) side = s; }
  const late = bal.slice(-5, -1), close = 1 - Math.min(1, late.reduce((a, b) => a + Math.abs(b), 0) / (late.length || 1) / 0.4), worst = w < 0 ? 0 : Math.max(0, ...bal.slice(3).map((b) => (w ? b : -b)));
  const kinds = units[0].size + units[1].size, tk = tricks[0].size + tricks[1].size, fr = fronts.slice(2).reduce((a, b) => a + b, 0) / Math.max(1, fronts.length - 2);
  const wLeft = lead.length ? lead[lead.length - 1][4 + w] : 0;
  const score = w < 0 || m < 6 || m > 11 ? -9 : Math.min(3, turns) * 1.2 + close * 2 + Math.min(1, worst / 0.3) * 1.6 + (kinds - 6) * 0.3 + (tk - 8) * 0.12 + Math.min(3, fr) * 0.5 + (r.reason === 'core' ? 0.8 : 0) + (wLeft < 60 ? 0.6 : 0);
  return { ...d, ...r, score: +score.toFixed(2), turns, close: +close.toFixed(2), worst: +worst.toFixed(2), kinds, tk, fronts: +fr.toFixed(1), wLeft, lead, notes, units: units.map((u) => [...u]), tricks: tricks.map((u) => [...u]) };
}
export const mmss = (t) => `${Math.floor(t / 1200)}:${String(Math.floor(t / 20) % 60).padStart(2, '0')}`;

const [cmd, ...rest] = process.argv.slice(2), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
if (process.argv[1] && process.argv[1].endsWith('make_demos.mjs')) {
  if (cmd === 'scan') {
    const n = +arg('n', 360), seed0 = +arg('seed', 1), out = arg('out', '/tmp/demos_scan.json'), pairs = [['ebb', 'wane'], ['ebb', 'chord'], ['wane', 'chord']], all = [];
    for (let i = 0; i < n; i++) {
      const k = i % 9, [x, y] = pairs[k % 3], map = SKIRMISH_MAPS[(k / 3) | 0], r = (i / 9) | 0, sx = Object.keys(STYLES[x])[r % 3], sy = Object.keys(STYLES[y])[((r / 3) | 0) % 3], a = { faction: x, style: sx, level: 3 }, b = { faction: y, style: sy, level: 3 };
      const { notes, ...s } = study({ map, seed: seed0 + i, players: ((r / 9) | 0) % 2 ? [b, a] : [a, b] }); all.push(s);
      if (i % 30 === 29) { fs.writeFileSync(out, JSON.stringify(all)); console.log(`${i + 1} of ${n}`); }
    }
    fs.writeFileSync(out, JSON.stringify(all));
  } else if (cmd === 'log') {
    const [map, seed, fa, sa, fb, sb] = rest, s = study({ map, seed: +seed, players: [{ faction: fa, style: sa, level: 3 }, { faction: fb, style: sb, level: 3 }] });
    let i = 0; for (const q of s.notes) { while (i < s.lead.length && q[0] > (i + 1) * 600) { const l = s.lead[i++]; console.log(`== ${mmss(i * 600)} army ${l[0]}:${l[1]} wells ${l[2]}:${l[3]} core ${l[4]}:${l[5]}`); } console.log(mmss(q[0]), q[0], ...q.slice(1)); }
    console.log({ winner: s.winner, reason: s.reason, ticks: s.ticks, score: s.score, turns: s.turns, units: s.units, tricks: s.tricks });
  } else if (cmd === 'write') {
    const { CHOSEN } = await import('./demos_text.mjs'); const list = [];
    for (const { say, ...d } of CHOSEN) {
      const r = replay(d); if (say.ticks !== r.ticks || say.winner !== r.winner) throw new Error(`${d.id}: the words were written for another match (${say.ticks}/${say.winner}, now ${r.ticks}/${r.winner}). Watch it again and rewrite them.`);
      list.push({ ...d, ticks: r.ticks, winner: r.winner, sum: r.sum, title: say.title, why: say.why, moments: say.moments });
    }
    fs.writeFileSync(new URL('../js/demos.js', import.meta.url), '// Written by tools/make_demos.mjs from tools/demos_text.mjs. Recipes, not recordings: js/bot/watch.js plays them.\nexport const DEMOS = ' + JSON.stringify(list, null, 1) + ';\n');
    console.log(list.map((d) => `${d.id} ${d.map} ${mmss(d.ticks)} winner ${d.winner} sum ${d.sum}`).join('\n'));
  } else console.log('scan | log | write');
}
