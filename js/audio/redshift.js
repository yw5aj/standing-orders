// What a sound becomes on its way out of the fall, or in. A ball of dust let go from rest one light year across (Oppenheimer and Snyder, 1939):
// 365.25 light days out, 11.4 light days of door. pitch(day) = heard / played, for something sent from the exact centre on that day;
// it is also how much slower it runs. Plain numbers; the game's own tables are in js/sim/fall.js, and a test compares the two.
const DOOR = 11.4, R0 = 365.25, CHI = Math.asin(Math.sqrt(DOOR / R0)), A = R0 / Math.sin(CHI), E = Math.cos(CHI);
const day = h => A / 2 * (h + Math.sin(h)), size = h => A / 2 * (1 + Math.cos(h));
const angle = d => { let a = 0, b = Math.PI; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (day(m) < d) a = m; else b = m; } return a; };
/** centre to outpost: 0.99 on the first day, 0.72 on day 3160, 0.08 on day 3220, 0 from the day the door closes */
export function outward(d) { const h = angle(d), s = h + CHI; if (s >= Math.PI) return 0; const f = 1 - DOOR / (size(s) * Math.sin(CHI)); return f <= 0 ? 0 : size(h) / size(s) * f / (E + Math.sqrt(Math.max(0, E * E - f))) / E; }
/** outpost to centre, by the day it is heard. The way in is not flat: it arrives a little sharp and a little fast (1.01 in the eighth year, 1.17 at the end). */
export function inward(d) { const h = angle(d), s = Math.max(0, h - CHI), f = 1 - DOOR / (size(s) * Math.sin(CHI)); const v = Math.sqrt(Math.max(0, E * E - f)); return E * (Math.abs(f) < 1e-9 ? 1 / (2 * E) : (E - v) / f) * size(s) / size(h); }
