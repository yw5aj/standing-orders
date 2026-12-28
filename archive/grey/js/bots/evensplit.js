// EVEN SPLIT: two halves, each fights head-on at a place of its own.
import { Skills } from '../skills.js';
export default class extends Skills {
  constructor(o) { super(o); this.name = 'evensplit'; }
  dest(v) { return this.group(v, 0).pow <= this.group(v, 1).pow ? 0 : 1; }
  fight(v) { this.body(v, 0, { edge: .62, minPow: 350 }); this.body(v, 1, { edge: .62, minPow: 350, target: (v, G) => { const L = this.foePlaces(v, G.at); return L[1] || L[0]; } }); }
}
