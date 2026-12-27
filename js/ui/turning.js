// Finds the one moment that decided a match. Pure: samples and events in, one record out.
const W = { minersKilled: 1.2, squadLost: 1.1, strikeLand: 1.3, gate: 0.9, techLost: 0.9, relayLost: 0.8, wellLost: 0.7, claimed: 0.6, rout: 0.7 };
export class Recorder {
  constructor(me) { this.me = me; this.samples = []; this.events = []; this.st = new Map(); }
  sample(view, foe) {
    const pw = [0, 0]; for (const s of view.squads) { const p = s.power ?? (s.hpMax ? (s.hp / s.hpMax) * 120 * (1 + (s.level - 1) * 0.5) : 0); pw[s.owner === this.me ? 0 : 1] += p; }
    let w = 0; for (const s of view.structures) if (s.kind === 'well') { if (s.owner === this.me) w++; }
    const lost = view.squads.filter(s => s.owner === this.me && !s.linked).length;
    this.samples.push({ tick: view.tick, a: view.me.power ?? pw[0], b: foe ? foe() : pw[1], w, lost });
  }
  tick(view, foe) {
    if (view.tick % 40 === 0) this.sample(view, foe);
    for (const e of view.events || []) {
      const mine = e.owner === this.me || e.p === this.me;
      if (e.type === 'minersKilled') this.push(e, mine ? 'minersKilledOf' : 'minersKilledBy', mine ? -1 : 1, W.minersKilled);
      else if (e.type === 'squadLost') this.push(e, mine ? 'squadLostOf' : 'squadLostBy', mine ? -1 : 1, W.squadLost);
      else if (e.type === 'gate' && e.owner >= 0) this.push(e, mine ? 'gateBy' : 'gateOf', mine ? 1 : -1, W.gate);
      else if (e.type === 'claimed' && mine) this.push(e, 'wellBy', 1, W.claimed);
      else if (e.type === 'strikeLand') { const n = e.kills ?? e.dead ?? e.n ?? 0; if (n > 1) this.push(e, mine ? 'strikeBy' : 'strikeOf', mine ? 1 : -1, W.strikeLand); }
      else if (e.type === 'rout') this.push(e, mine ? 'routOf' : 'routBy', mine ? -1 : 1, W.rout);
    }
    const seen = new Set();
    for (const s of view.structures) { seen.add(s.id); this.st.set(s.id, s); }
    for (const [id, s] of this.st) if (!seen.has(id) || s.state === 'destroyed') {
      this.st.delete(id); const mine = s.owner === this.me;
      if (s.kind === 'relay') this.push({ tick: view.tick, x: s.x, y: s.y }, mine ? 'relayOf' : 'relayBy', mine ? -1 : 1, W.relayLost);
      if (s.kind === 'tech') this.push({ tick: view.tick, x: s.x, y: s.y }, mine ? 'techOf' : 'techBy', mine ? -1 : 1, W.techLost);
    }
  }
  push(e, key, side, w) { this.events.push({ tick: e.tick, key, side, w, unit: e.unit }); }
}
/** The sim's own log of the match, read from one side: complete, including what the player never saw. */
export function fromLog(log, me) {
  const out = [];
  for (const e of log) {
    const mine = e.p === me, add = (key, side, w) => out.push({ tick: e.tick, key, side, w, unit: e.unit, n: e.n });
    if (e.type === 'minersKilled') add(mine ? 'minersKilledOf' : 'minersKilledBy', mine ? -1 : 1, W.minersKilled);
    else if (e.type === 'squadLost') add(mine ? (e.linked === false ? 'lostAlone' : 'squadLostOf') : 'squadLostBy', mine ? -1 : 1, W.squadLost + (e.linked === false ? 0.2 : 0));
    else if (e.type === 'gate') add(mine ? 'gateBy' : 'gateOf', mine ? 1 : -1, W.gate);
    else if (e.type === 'claimed') { if (mine) add('wellBy', 1, W.claimed); }
    else if (e.type === 'strike') { if (e.n > 1) add(mine ? 'strikeBy' : 'strikeOf', mine ? 1 : -1, W.strikeLand + Math.min(0.6, e.n * 0.06)); }
    else if (e.type === 'vortex') { if (e.n > 2) add(mine ? 'vortexBy' : 'vortexOf', mine ? 1 : -1, 0.8 + Math.min(0.8, e.n * 0.08)); }
    else if (e.type === 'structLost' && e.how !== 'burned' && e.how !== 'burn') { const k = { relay: ['relayOf', 'relayBy', W.relayLost], tech: ['techOf', 'techBy', W.techLost], well: ['wellOf', 'wellKill', W.wellLost] }[e.kind]; if (k) add(k[mine ? 0 : 1], mine ? -1 : 1, k[2]); }
  }
  return out;
}
/** won: true / false / null */
export function turningPoint({ samples, events }, won, endTick) {
  const side = won ? 1 : -1;
  const adv = t => { let s = samples[0]; for (const q of samples) { if (q.tick > t) break; s = q; } return s ? (s.a - s.b) / Math.max(200, s.a + s.b) : 0; };
  let best = null;
  for (const e of events) {
    if (won !== null && e.side !== side) continue;
    if (e.tick < 200 || e.tick > endTick - 200) continue;               // the last blow is not the reason
    const before = adv(e.tick - 100), after = adv(Math.min(endTick, e.tick + 700));
    let near = 0; for (const o of events) if (o.side === e.side && Math.abs(o.tick - e.tick) < 300) near += o.w * 0.25;
    const score = e.w + near + Math.max(0, (after - before) * e.side) * 4 - (e.tick / Math.max(1, endTick)) * 0.3;
    if (!best || score > best.score) best = { ...e, score };
  }
  if (best) return best;
  if (samples.length > 4 && won !== null) {
    let b = null; for (let i = 0; i + 8 < samples.length; i++) { const d = (adv(samples[i + 8].tick) - adv(samples[i].tick)) * side; if (!b || d > b.d) b = { d, tick: samples[i].tick }; }
    if (b && b.d > 0.08) return { key: 'drift', tick: b.tick, side };
  }
  return null;
}
