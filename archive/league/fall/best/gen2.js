// FALL generation 2: the dive with a look before the second leap (against the Slow: is their body in the middle, or at home?), and the net as the ordinary game behind it.
import { make } from './lib.js'; import { divePlan } from './dive.js'; import { netPlan } from './net2.js';
export const createBot = make('gen2', { floor: 90 }, divePlan(netPlan({ rich: false })));
