// FALL generation 4, main. Against man (and the Falling) the battery: stars of our half, army at home, stars wound tight and then thrown into his home, march at 1.6 times his strength from 4:00.
// Against the Slow, who come as one body and crush whoever sits, the net: bands on their ropes, hooks on the home they left.
import { make } from './lib.js'; import { gunPlan } from './gun.js'; import { netPlan } from './net2.js'; import { cannon, wind } from './tide.js';
const gun = gunPlan({ odds: 1.6, from: 240 }), net = netPlan({ rich: false });
export const createBot = make('main4', { floor: 70 }, (m) => { if (!m.way) { m.way = m.rival && m.v.players[m.rival.owner].faction === 'slow' ? 'net' : 'gun'; if (m.way === 'gun') m.P.ammo = 1; } wind(m); if (m.way === 'gun') gun(m); else { cannon(m); net(m); } });
