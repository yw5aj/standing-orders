// The fall. One exact solution of general relativity (Oppenheimer-Snyder 1939): an even, cold, unspinning ball of
// dead stars let go from rest. Everything the game says about the door comes from here.
//
// Bits: only + - * / and Math.sqrt / floor are used (IEEE 754 fixes those to the last bit), sine and logarithm are
// summed below, and every result is a rounded integer. Same answers in Node and Chrome.
//
// Units in and out: mass   = "heaps", 1 heap = 100 million suns (1000 heaps = the campaign's 100 billion)
//                   radius = mld, thousandths of a light day        day = mday, thousandths of a day
//                   ratios = thousandths (1000 = unchanged)
// Clocks: a day inside is a day on the clock of whoever falls; a day at the outpost is a day on the outpost's clock.
// Both are set to 0 at the moment of letting go.

export const HEAP_LD = 295325008 / 25902068371.2;  // Schwarzschild radius of one heap, light days (2GM/c^2)
export const PI = 3.141592653589793;
const LN2 = 0.6931471805599453;
const int = (x) => Math.floor(x + 0.5);
const ratio = (a, b) => (a < 1000 * b ? int(a / b * 1000) : 1000000);  // a thousandfold is the most we say

function sin(x) {                                   // 0 <= x <= pi
  if (x > PI / 2) x = PI - x;
  const q = x * x; let t = x, s = x;
  for (let k = 2; k < 24; k += 2) { t = -t * q / (k * (k + 1)); s += t; }
  return s;
}
const cos = (x) => (x <= PI / 2 ? 1 - 2 * sq(sin(x / 2)) : 2 * sq(sin((PI - x) / 2)) - 1);
const sq = (x) => x * x;
function ln(x) {                                    // x > 0
  let n = 0;
  while (x > 1.5) { x /= 2; n++; }
  while (x < 0.75) { x *= 2; n--; }
  const y = (x - 1) / (x + 1), q = y * y; let t = y, s = 0;
  for (let k = 1; k < 40; k += 2) { s += t / k; t *= q; }
  return 2 * s + n * LN2;
}
function asin(s) { let x = s; for (let i = 0; i < 12; i++) x -= (sin(x) - s) / cos(x); return x; }

// ---- one ball ----
// e runs from 0 (let go) to pi (the end). Light crosses from the centre to the rim in exactly w of e, always.
//   radius = r0/2 (1 + cos e)      day = k (e + sin e)      door shuts at the centre at e = pi - 3w
// So whatever the mass and the size, light has exactly three crossings left when the door shuts:
// an order out, its answer back, and one more order that arrives with the end.
export function makeFall(mass = 1000, r0mld = 365250) {
  const r0 = r0mld / 1000, rs = HEAP_LD * mass;
  const f = { mass, r0, rs, k: 0, w: 0, eDoor: 0, K: 0, E: 0 };
  if (!(mass > 0) || rs >= 0.75 * r0) { f.k = mass > 0 ? r0 / 2 * Math.sqrt(r0 / rs) : 0; f.w = PI / 3; return f; } // too much at once: shut at letting go
  f.k = r0 / 2 * Math.sqrt(r0 / rs);
  f.w = asin(Math.sqrt(rs / r0));
  f.eDoor = PI - 3 * f.w;
  f.K = Math.sqrt(r0 / rs - 1);
  f.E = Math.sqrt(1 - rs / r0);
  return f;
}
const dayOf = (f, e) => f.k * (e + sin(e));
const radOf = (f, e) => f.r0 * sq(cos(e / 2));
function eOf(f, day) {                              // the other way round, by halving
  if (day <= 0) return 0;
  if (day >= f.k * PI) return PI;
  let a = 0, b = PI;
  for (let i = 0; i < 54; i++) { const m = (a + b) / 2; if (dayOf(f, m) < day) a = m; else b = m; }
  return (a + b) / 2;
}

export const doorRadius = (f) => int(f.rs * 1000);         // the size of the finished door
export const doorDay = (f) => int(dayOf(f, f.eDoor) * 1000);
export const endDay = (f) => int(f.k * PI * 1000);
export const rimDay = (f) => int(dayOf(f, PI - 2 * f.w) * 1000);  // the door reaches the rim: nobody is outside it any more

// everything about one day, as seen from the centre
export function at(f, mday) {
  const e = eOf(f, mday / 1000), shut = e >= f.eDoor, r = radOf(f, e), cr = f.w;
  const out = e + cr <= PI ? dayOf(f, e + cr) - dayOf(f, e) : -1;
  let door = 0;                                            // how far out the door already is
  if (shut) { const x = e - f.eDoor; door = x >= cr ? f.rs : r * sin(x) / sin(cr); }
  const back = e - cr;                                     // when the light now arriving from the rim left it
  return {
    radius: int(r * 1000),
    seen: int((back > 0 ? radOf(f, back) : f.r0) * 1000),  // where the rim appears to be (old light)
    oneWay: out < 0 ? -1 : int(out * 1000),                // an order from the centre to the rim; -1: it will not arrive
    asks: Math.floor((PI - e) / (2 * cr)),                 // questions that can still be asked and answered. HUD number
    crossings: int((PI - e) / cr * 1000),                  // the same, in single crossings, thousandths
    asksDoor: shut ? 0 : Math.floor((f.eDoor - e) / (2 * cr)), // the same up to the door. Do not show: it would give it away
    shut, door: int(door * 1000),
    left: int((f.k * PI - dayOf(f, e)) * 1000),
    speed: r > 0 ? Math.min(1000, int(Math.sqrt(Math.max(0, (f.rs / r - f.rs / f.r0) / (1 - f.rs / f.r0))) * 1000)) : 1000, // of the rim, thousandths of c (against someone hovering there; 1000 from the door radius in)
    blue: ratio(back > 0 ? radOf(f, back) : f.r0, r), // light from the rim, seen at the centre: frequency x this
  };
}

// a message from the centre, sent on `mday`, received by an outpost hovering at `post` (mld, >= r0).
// null: it never arrives. stretch: a minute lasts this many minutes, a tone drops by the same factor.
export function outward(f, mday, post = f.r0 * 1000) {
  const e = eOf(f, mday / 1000), s = e + f.w;
  if (e >= f.eDoor) return null;
  const ro = post / 1000, T = sin(s / 2) / cos(s / 2), r = radOf(f, s);
  const poly = f.rs * f.K * (s + f.r0 / (2 * f.rs) * (s + sin(s)));
  if (!(f.K - T > 1e-12)) return null;
  const u = poly - r - f.rs * (2 * ln(f.K - T) - ln(1 + T * T));
  const g = Math.sqrt(1 - f.rs / ro), arrive = (u + ro + f.rs * ln(ro / f.rs - 1)) * g;
  const V = Math.sqrt(Math.max(0, f.rs / r - f.rs / f.r0));
  const stretch = r / radOf(f, e) / (f.E - V) * g;
  return { arrive: int(arrive * 1000), travel: int((arrive - mday / 1000) * 1000), stretch: int(stretch * 1000), cents: -int(1200 * ln(stretch) / LN2) };
}

// a letter from the outpost, sent on its day `mday`, read at the centre. Letters inward go on arriving after the door.
// null: it comes too late for anybody.
export function inward(f, mday, post = f.r0 * 1000) {
  const ro = post / 1000, g = Math.sqrt(1 - f.rs / ro), v = mday / 1000 / g + ro + f.rs * ln(ro / f.rs - 1);
  const vOf = (s) => { const T = sin(s / 2) / cos(s / 2); return f.rs * f.K * (s + f.r0 / (2 * f.rs) * (s + sin(s))) + radOf(f, s) + f.rs * (2 * ln(f.K + T) - ln(1 + T * T)); };
  let a = 0, b = PI - f.w;
  if (vOf(b) <= v) return null;
  for (let i = 0; i < 54; i++) { const m = (a + b) / 2; if (vOf(m) < v) a = m; else b = m; }
  const s = (a + b) / 2, r = radOf(f, s), V = Math.sqrt(Math.max(0, f.rs / r - f.rs / f.r0));
  const stretch = radOf(f, s + f.w) / r * (f.E + V) / g;
  return { arrive: int(dayOf(f, s + f.w) * 1000), stretch: int(stretch * 1000), cents: -int(1200 * ln(stretch) / LN2) };
}

// ---- a match: the same ball, smaller, with a sum that changes ----
// The state is one integer: how far the fall has gone (e, in units of 2^-28). Each tick moves it on along the
// solution that belongs to the sum of that tick. More pulled in: it falls faster AND the door shuts at an earlier e.
// Flung out: the reverse. Once shut, shut (the true door would also know the future; the game cannot).
// 0.6 days a second. Released from 90 light days. With the full 1000 heaps: 26 days, 43 s, from the door to the end.
export const MATCH = { r0: 90000, sum: 600, dayPerTick: 0.03, tps: 20 };
const Q = 268435456, END = Math.floor(PI * Q);
const last = { sum: -1, r0: 0, f: null };                  // a memo, not state
function ball(sum, r0) { if (last.sum !== sum || last.r0 !== r0) { last.f = makeFall(sum, r0); last.sum = sum; last.r0 = r0; } return last.f; }

export const matchStart = () => ({ e: 0, shut: 0, shutAt: 0, shutSum: 0 });  // shutAt: tick of closing, shutSum: the sum then
export function matchStep(st, sum, tick = 0, r0 = MATCH.r0) {   // returns a new state; never tells anybody
  const f = ball(sum, r0), e = st.e / Q;
  const n = st.e >= END || sum <= 0 ? st.e : Math.min(END, Math.max(st.e + 1, Math.floor(eOf(f, dayOf(f, e) + MATCH.dayPerTick) * Q)));
  const shut = st.shut || (sum > 0 && n / Q >= f.eDoor ? 1 : 0);
  return { e: n, shut, shutAt: st.shut ? st.shutAt : shut ? tick : 0, shutSum: st.shut ? st.shutSum : shut ? sum : 0 };
}
// ticks until the door, if the sum stayed as it is. Call it with what a side BELIEVES the sum to be (low, high): that is its honest band
export function doorIn(st, sum, r0 = MATCH.r0) {
  if (st.shut) return 0;
  const f = ball(sum, r0); if (sum <= 0) return -1;
  return Math.max(0, Math.ceil((dayOf(f, f.eDoor) - dayOf(f, st.e / Q)) / MATCH.dayPerTick));
}
export function matchNow(st, sum, r0 = MATCH.r0) {
  const f = ball(sum, r0), e = Math.min(PI, st.e / Q), c = sq(cos(e / 2)), cr = f.w;
  return {
    scale: int(c * 65536),                                 // the size of the falling field, 65536 = at the start. Drift, delay, zoom
    oneWay: e + cr <= PI ? int((dayOf(f, e + cr) - dayOf(f, e)) / MATCH.dayPerTick) : -1, // ticks, centre to rim of the whole field
    asks: Math.floor((PI - e) / (2 * cr)),
    endIn: Math.max(0, Math.ceil((f.k * PI - dayOf(f, e)) / MATCH.dayPerTick)),
    blue: ratio(e > cr ? sq(cos((e - cr) / 2)) : 1, c),
  };
}
