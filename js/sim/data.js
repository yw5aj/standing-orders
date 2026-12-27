// Every number of the game lives here. Distances 256 = 1 cell, times in ticks (20 per s).
// The simulation is integer-only: keep every value an integer.
export const C = 256;            // units per cell
export const TPS = 20;           // ticks per second
export const S = (sec) => Math.round(sec * TPS);
export const D = (cells) => Math.round(cells * C);
const V = (cellsPerSec) => Math.round(cellsPerSec * C / TPS);

export const FACTIONS = ['ebb', 'wane', 'chord'];
export const STANCES = ['hold', 'skirmish', 'preserve'];
export const LANES = ['army', 'expand', 'tech'];

// ---------------------------------------------------------------- units
// cls: heavy|ranged|fast|special|siege.  n = members per level 1..3. power = cost of a level 1 squad.
// dmg per hit, cd ticks between hits, r = body radius.
export const UNITS = {
  // Ebb
  warden:    { faction: 'ebb', cls: 'heavy',   n: [6, 7, 9],   hp: 1040,  dmg: 94, cd: 20, range: D(1.2), speed: V(2.45), r: 92,  sight: D(8),  power: 120, ability: 'brace' },
  slinger:   { faction: 'ebb', cls: 'ranged',  n: [8, 10, 12], hp: 435,  dmg: 56, cd: 22, range: D(6),   speed: V(2.6), r: 70,  sight: D(9),  power: 120, ability: 'volley' },
  ferry:     { faction: 'ebb', cls: 'fast',    n: [4, 5, 6],   hp: 960,  dmg: 92, cd: 18, range: D(2.2), speed: V(4.2), r: 110, sight: D(9),  power: 120, ability: 'surge', transport: true, hover: true },
  caller:    { faction: 'ebb', cls: 'special', n: [4, 5, 6],   hp: 620,  dmg: 64, cd: 24, range: D(5),   speed: V(2.7), r: 76,  sight: D(9),  power: 100, ability: 'vortex' },
  leviathan: { faction: 'ebb', cls: 'siege',   n: [2, 3, 3],   hp: 2200, dmg: 235, cd: 44, range: D(7),  speed: V(1.8), r: 170, sight: D(8),  power: 140, ability: 'jet' },
  // Wane
  hulk:      { faction: 'wane', cls: 'heavy',   n: [5, 6, 8],   hp: 1200, dmg: 106, cd: 20, range: D(1.2), speed: V(2.4), r: 100, sight: D(8),  power: 120, ability: 'rage' },
  thrower:   { faction: 'wane', cls: 'ranged',  n: [7, 9, 11],  hp: 460,  dmg: 67, cd: 24, range: D(5.5), speed: V(2.6), r: 72,  sight: D(9),  power: 120, ability: 'scorch' },
  tinder:    { faction: 'wane', cls: 'fast',    n: [9, 11, 13], hp: 400,  dmg: 42, cd: 16, range: D(1.1), speed: V(4.0), r: 66,  sight: D(9),  power: 110, ability: 'flash', hover: true },
  stripper:  { faction: 'wane', cls: 'special', n: [4, 5, 6],   hp: 660,  dmg: 62, cd: 22, range: D(4),   speed: V(2.8), r: 76,  sight: D(9),  power: 100, ability: 'strip' },
  furnace:   { faction: 'wane', cls: 'siege',   n: [2, 2, 3],   hp: 2300, dmg: 205, cd: 44, range: D(6.5), speed: V(2.0), r: 170, sight: D(8), power: 150, ability: 'kindle' },
  // Chord
  piler:     { faction: 'chord', cls: 'heavy',   n: [6, 7, 9],   hp: 1060, dmg: 92, cd: 20, range: D(1.2), speed: V(2.45), r: 94,  sight: D(8),  power: 120, ability: 'root' },
  arbalest:  { faction: 'chord', cls: 'ranged',  n: [7, 9, 11],  hp: 445,  dmg: 67, cd: 22, range: D(6),   speed: V(2.5), r: 70,  sight: D(9),  power: 120, ability: 'pin' },
  glider:    { faction: 'chord', cls: 'fast',    n: [8, 10, 12], hp: 450,  dmg: 48, cd: 17, range: D(1.2), speed: V(3.9), r: 68,  sight: D(9),  power: 115, ability: 'dash', hover: true },
  mender:    { faction: 'chord', cls: 'special', n: [4, 5, 6],   hp: 640,  dmg: 58, cd: 24, range: D(5),   speed: V(2.7), r: 76,  sight: D(9),  power: 100, ability: 'mend' },
  bell:      { faction: 'chord', cls: 'siege',   n: [2, 3, 3],   hp: 2100, dmg: 215, cd: 44, range: D(7),  speed: V(1.8), r: 165, sight: D(8),  power: 140, ability: 'toll' },
};
export const UNIT_IDS = Object.keys(UNITS);
export const ROSTER = Object.fromEntries(FACTIONS.map((f) => [f, UNIT_IDS.filter((u) => UNITS[u].faction === f)]));
export const LEVEL = { hp: [100, 118, 132], dmg: [100, 118, 132], power: [100, 150, 200] }; // percent of level 1

// ---------------------------------------------------------------- fighting
export const COMBAT = {
  dmgScale: 100,          // percent on all unit damage; the global fight-length knob
  triangle: 25,           // fast > ranged > heavy > fast, percent
  flank: 15, flankWindow: S(1.5),
  highGround: 15, quick: 15, cover: 15, coverMinDist: D(2.5),
  maxBonus: 50, maxCut: 35,
  siegeVsStruct: 350, vsStruct: 55, minerDmg: 100,
  fireStop: 10, meleeStop: 2, // 0.5 s rooted after a shot; blows are struck on the run
  autoFocusMax: 4,        // at most four members pick the same target by themselves
  outOfCombat: S(3),
  acquire: D(8.5), acquireExtra: D(2.5),
};
export const AI = {
  squadEvery: 10, unitEvery: 4,
  react: S(1),            // everyone needs 1 s to react to a danger circle
  manualLock: S(3),       // an order given in link overrules the squad's own ideas this long
  spot: D(1.25), tied: D(1.6),
  memory: S(10),          // a squad forgets an enemy it no longer sees after this
  chase: S(5), chaseRest: S(10), sore: S(1.5), stretch: D(5),
  loseRatio: 62, breakRatio: 85, // percent of the enemy's strength
  leash: { hold: D(6), skirmish: D(12), preserve: D(14) },
  preserveWait: S(10),    // a lost 'preserve' squad walks home after this
};
export const MORALE = {
  max: 10000, shaken: 5000, rout: 2000,
  deathTotal: 6200,       // losing a whole squad costs this much, spread per member
  flankPerSec: 350, friendRout: 1100, friendRadius: D(7),
  unlinkedPerSec: 60, unlinkedFloor: 5500,
  calmPerSec: 420, fightPerSec: 40, coverPerSec: 60, friendPerSec: 50,
  relink: 900, relinkEvery: S(30),
  warn: S(1.5), routTime: S(4), routImmune: S(15), afterRout: 4200,
  steady: 3500, steadyFocus: 300,
  cutLoss: 2500, regroup: S(3),
};

// ---------------------------------------------------------------- link and sight
export const LINK = {
  lostAfter: S(1.5), backAfter: S(0.5), reportEvery: S(15),
  courierSpeed: V(8), courierMin: S(3), courierMax: S(8), courierFind: D(8),
  radius: {               // cells for core / well / relay (chord: node)
    ebb:   { core: D(14), well: D(8), relay: D(10.5) },
    wane:  { core: D(13), well: D(8), relay: D(10) },
    chord: { core: D(14), well: D(9), relay: D(10) },
  },
  flood: 150, ebb: 50,    // percent, Ebb only
  uncertainPerTick: 40, uncertainMax: D(18),
};
// Orders to squads travel as light from the flag. speed: units per tick (1 cell = 20 cells/s)
export const LIGHT = { speed: C, max: S(5), board: S(3), silent: S(8), circle: D(5) };
export const SIGHT = { every: 5, core: D(11), well: D(7), relay: D(8), tech: D(5), uphill: 50, ghost: S(10) };
export const HEAT = { every: S(2), core: D(26), well: D(15), relay: D(17), grid: D(2), decoy: S(30) };
export const SCOUT = { speed: V(6), hp: 260, sight: D(7), respawn: S(40) };

// ---------------------------------------------------------------- tide
export const TIDE = {
  half: S(45), warn: S(5),
  slowFoe: 70, fastEbb: 115,         // percent speed on low ground at flood, only when an Ebb player is in the match
  deepAtEbb: 60,                     // transports over drained deep lanes, percent speed
  leviathanStrand: 70,
  fordSpeed: 45, fordBurn: 3,        // on a ford under fire: percent speed, percent of full health per second (light craft: neither)
};

// ---------------------------------------------------------------- economy (money kept in 1/100)
export const ECON = {
  split: [70, 15],                   // chosen lane / each other lane
  laneCap: 240,                      // a lane that holds this much passes the rest on to the chosen lane
  start: { ebb: 320, wane: 500, chord: 210 },
  startSplit: { army: 50, expand: 35, tech: 15 },
  waneReserve: 560, waneReserveTime: S(240),
  core: { ebb: 275, wane: 100, chord: 200 },      // 1/100 per second
  well: {                            // 1/100 per second, low ground at flood / ebb, high ground
    ebb:   { lowFlood: 300, lowEbb: 110, high: 150 },
    wane:  { lowFlood: 150, lowEbb: 150, high: 150 },
    chord: { lowFlood: 125, lowEbb: 125, high: 125 },
  },
  mainBonus: 60,
  cap0: { ebb: 340, wane: 500, chord: 300 }, capPerMin: 150, capMax: 1200,
  maxSquads: 5, startSquads: 2, startRelays: 2, train: S(10),
  overCap: 200,                      // burnt-out troops may exceed the cap by this
  claim: 60, claimTime: S(8), claimReach: D(6), claimSafe: D(5),
  relay: 50, relayTime: S(6), relayAgain: S(20), relayMax: 6, relayReach: D(2), relayGap: D(4),
  upgrade: [80, 110],
  refillEvery: S(2.5), refillReach: D(5),          // must stand in link; one member at a time
  chordQueue: { base: 200, perWell: 132, army: 120 }, // 1/100 power per second; percent when army is chosen
  queueMax: 3,
  raidStop: S(60), raidSteal: 60, raidImmune: S(60), evacBonus: 30,
  miners: 4, minerHp: 260, minerRing: D(1.5),
  wreckShare: 30, wreckLife: S(60), wreckMax: 48,
};
export const STRUCT = {
  core:  { hp: 60000, r: D(1.6), dmg: 240, cd: 10, range: D(7) },
  well:  { hp: 5200, r: D(0.9) },
  relay: { hp: 1900, r: D(0.6) },
  tech:  { hp: 2600, r: D(0.9) },
  regen: 1,                          // hp per tick once out of combat
};

// ---------------------------------------------------------------- tech: two forks, pick one of two
export const TECH = {
  open: [S(120), S(270)], cost: [140, 220], time: S(40),
  forks: {
    ebb:   [['longReach', 'deepVortex'], ['undertow', 'seawall']],
    wane:  [['richAsh', 'longBurn'], ['whiteHot', 'hullPlate']],
    chord: [['twinLine', 'quickQueue'], ['resonance', 'longSpan']],
  },
  fx: {
    longReach: { linkEbb: 85 }, deepVortex: { cd: 70, radius: D(1) },
    undertow: { speed: 130, dmg: 10 }, seawall: { cut: 15 },
    richAsh: { cash: 150 }, longBurn: { dur: 150, dmg: 140 },
    whiteHot: { dmg: 30, time: S(6) }, hullPlate: { cut: 12 },
    twinLine: { cut: 200, repair: 40 }, quickQueue: { rate: 145 },
    resonance: { dmg: 10 }, longSpan: { range: 125 },
  },
};

// ---------------------------------------------------------------- abilities
// aim: 'self' or 'point'. range from the squad centre to the point.
export const ABILITIES = {
  brace:  { aim: 'self', cd: S(28), time: S(6), cut: 35, slow: 50 },
  volley: { aim: 'point', cd: S(26), range: D(9), r: D(2.5), warn: S(1.5), dmg: 220 },
  surge:  { aim: 'self', cd: S(24), time: S(4), speed: 160 },
  vortex: { aim: 'point', cd: S(32), range: D(7), r: D(5), warn: S(1.5), pull: S(1), stun: S(1), dmg: 130, minerDmg: 2000 },
  jet:    { aim: 'point', cd: S(26), range: D(5), r: D(3.5), push: D(4), pushTime: 10, dmg: 120 },
  rage:   { aim: 'self', cd: S(28), time: S(7), dmg: 40, hpCost: 10 },
  scorch: { aim: 'point', cd: S(26), range: D(7), r: D(2.5), warn: S(0.8), time: S(6), dps: 90 },
  flash:  { aim: 'self', cd: S(26), burn: 2, r: D(2.5), dmg: 330 },
  strip:  { aim: 'self', cd: S(20), r: D(5) },
  kindle: { aim: 'self', cd: S(20), r: D(3.5), dmg: 420, unit: 'tinder' },
  root:   { aim: 'self', cd: S(12), cut: 15 },
  pin:    { aim: 'point', cd: S(26), range: D(8), r: D(2.8), warn: S(0.6), time: S(4), slow: 45 },
  dash:   { aim: 'point', cd: S(22), range: D(7), time: S(1.2), speed: 320 },
  mend:   { aim: 'self', cd: S(26), r: D(5), heal: 28 },
  toll:   { aim: 'self', cd: S(30), r: D(6), dmg: 110, morale: 2000, slow: 60, time: S(3) },
};
export const PASSIVE = {
  hulkRage: 40,                                  // up to +40 % damage as its health falls
  tinderPop: { r: D(1.3), dmg: 70 },
  arbalestLine: { near: D(3), range: D(1.5) },
  gliderLine: { near: D(3), speed: 135 },
  bellPerWell: 8, bellMax: 40,
  stripperBurn: 150,                             // cash percent when a stripper stands at the burnt well
  stripperReach: D(5),
};
export const FACTION_ABILITIES = {
  ebb: [
    { id: 'earlyTide', aim: 'none', cd: S(20), charges: 3 },
    { id: 'fallBack', aim: 'none', cd: S(60), time: S(5), speed: 135, cut: 25 },
  ],
  wane: [
    { id: 'burnDown', aim: 'structure', cd: S(25), cash: 130, relayCash: 50, stop: S(90), unit: 'tinder' },   // choice 'cash' | 'troops'
    { id: 'sacrifice', aim: 'squad', cd: S(60), time: S(12), dmg: 30, speed: 125, heal: 30 },  // squad dies, target frenzies
  ],
  chord: [
    { id: 'sling', aim: 'node', cd: S(45), time: S(3), reach: D(5), stun: S(3) },
    { id: 'overload', aim: 'node', cd: S(50), time: S(10), stop: S(40), range: D(8), dmg: 130, every: 8 },
  ],
};
export const BURN = { speed: 135, minDist: D(4), arrive: D(2.5) };        // Wane one-way attack
export const STRIKE = { open: S(180), cd: S(120), delay: S(20), warn: S(3), r: D(3.5), dmg: 1500, edge: 500, structPct: 80 };

// ---------------------------------------------------------------- Chord lines
export const LINE = {
  span: { core: D(20), well: D(19), relay: D(19) }, extra: D(15), touch: D(0.9), cutTime: S(3), cutTide: S(1.5), repair: S(20),
  burst: { time: S(6), dmg: 25 },
};

// ---------------------------------------------------------------- transports
export const CARGO = { load: D(2.6), loadTime: S(0.5), unloadTime: S(0.4), drop: D(1.8) };

// ---------------------------------------------------------------- endgame
export const END = {
  notice: S(420), start: S(480), hurry: S(600),   // from 'hurry' on the drain doubles
  drain: 100, half: 50,                          // 1/10000 of core hp per second... x100: 100 = 1 %
  gateR: D(4), gateTime: S(5), centreR: D(4), centreTime: S(5),
};
export const FOCUS = { max: 1000, regen: 2, slow: 10, min: 100 };  // per tick
export const TRUCE = S(5);
