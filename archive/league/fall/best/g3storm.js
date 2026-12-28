// 潮前总攻 THE STORM: steal and pull until 5:40, then everybody onto his core and after them in threes. What hooks take from 6:30 on never mends.
import { make, finish, guard, berth, sec } from './lib.js'; import { netPlan } from './net2.js'; import { cannon, ahead } from './tide.js';
const net = netPlan({ rich: false }); export const createBot = make('g3storm', { floor: 70 }, (m) => { cannon(m);
  if (m.t > sec(340) && !ahead(m, 500)) { m.buy({ stone: 4, shard: 3, needle: 2 }); m.chores(berth(m, 7)); if (guard(m, 7)) return; if (finish(m, { storm: 340, odds: 1.2 })) return; } net(m); });
