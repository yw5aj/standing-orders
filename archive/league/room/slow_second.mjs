// slow/best4/second.js as it is, plus the order for room when the army is full
import { createBot as base } from '../slow/best4/second.js'; import { roomIfFull } from '../tree5/js/bot/mind.js';
export const createBot = (o) => { const b = base(o), think = b.think; b.think = (v) => { const L = think.call(b, v) || [], c = roomIfFull(v); return c ? L.concat([c]) : L; }; return b; };
