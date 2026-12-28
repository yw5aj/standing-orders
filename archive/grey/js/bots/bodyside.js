// BODY+SIDE: the same body, and a party of 4 raiders at the rival's haulers.
import { Skills } from '../skills.js';
export default class extends Skills {
  constructor(o) { super({ mix: { line: 5, gun: 2, raider: 2 }, ...o }); this.name = 'bodyside'; }
  dest(v, k) { return k === 'raider' && this.group(v, 1).us.length + v.queue.filter(q => q.g === 1).length < 4 ? 1 : 0; }
  fight(v) { this.body(v, 0); this.party(v, 1, { min: 4 }); }
}
