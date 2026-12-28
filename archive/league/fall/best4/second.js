// FALL generation 4, second: the net against everybody.
import { make } from './lib.js'; import { netPlan } from './net2.js'; import { cannon, wind } from './tide.js';
const net = netPlan({ rich: false }); export const createBot = make('second4', { floor: 70 }, (m) => { wind(m); cannon(m); net(m); });
