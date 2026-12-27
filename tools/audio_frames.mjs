// A match played by the scripted players, as frames for tools/audio_check.py match:  node tools/audio_frames.mjs man fall 3 /tmp/frames.json
import { writeFileSync } from 'node:fs'; import { playMatch } from './match.mjs'; import { view } from '../js/sim/index.js';
const [a = 'man', b = 'slow', seed = 1, out = '/tmp/frames.json'] = process.argv.slice(2), frames = [], count = {};
playMatch({ f: [a, b], seed: +seed, onTick: g => { if (g.tick >= 13000) return; const v = view(g, 0), e = v.events; for (const q of e) count[q.type] = (count[q.type] || 0) + 1;
  frames.push({ e, v: { tick: v.tick, me: { id: 0, faction: a }, players: v.players.map(p => ({ faction: p.faction, team: p.team })), cores: v.cores.map(({ id, owner }) => ({ id, owner })), squads: v.squads.map(({ id, owner, unit, x, y, state, order }) => ({ id, owner, unit, x, y, state, order: owner === 0 ? order : undefined })) } }); } });
writeFileSync(out, JSON.stringify({ fac: a, frames })); console.log(a, b, seed, frames.length / 20 | 0, 's', JSON.stringify(count));
