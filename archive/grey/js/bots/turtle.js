// TURTLE: guns and lines at its own posts, never attacks.
import { Skills } from '../skills.js';
export default class extends Skills {
  constructor(o) { super({ posts: [[0, 1], [75, 2], [280, 3]], works: 60, mix: { line: 3, gun: 4 }, ...o }); this.name = 'turtle'; }
  fight(v) { const al = this.alarms(v)[0], f = al || this.front(v); this.order(v, 0, 'hold', f.x, f.y, 99); }
}
