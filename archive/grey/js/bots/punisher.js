// PUNISHER: stands well defended, and strikes when much of the rival's army is seen away from his main road home.
import { Skills, army, pow, dist } from '../skills.js';
export default class extends Skills {
  constructor(o) { super(o); this.name = 'punisher'; }
  fight(v) {
    const G = this.group(v, 0); if (!G.us.length) return; const fresh = army(v.foes).filter(e => v.t - e.t < 25), all = Math.max(this.foeArmy(v), v.t * 1.2);
    const away = pow(fresh.filter(e => dist(e.x, e.y, v.home.x, v.home.y) < dist(e.x, e.y, v.foeHome.x, v.foeHome.y) && dist(e.x, e.y, G.at.x, G.at.y) > 700));
    if (away > all * .2 && G.pow > (all - away) * 1.05 && G.pow > 400) this.till = v.t + 70;
    if (v.t < (this.till || 0)) { const p = this.foePlaces(v, G.at)[0]; return this.order(v, 0, 'hold', p.x, p.y, 1.8); }
    this.body(v, 0);
  }
}
