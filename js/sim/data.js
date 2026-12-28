// Every number of the match. 256 units = 1 cell, 20 ticks = 1 s.
export const C = 256, TPS = 20;
export const S = (sec) => Math.round(sec * TPS);
export const D = (cells) => Math.round(cells * C);
export const V = (cps) => Math.round(cps * C / TPS); // cells per second -> units per tick
export const LIGHT = 123;                 // 9.6 cells per second
export const STRAY = 3;                   // owner of what the Slow lost
export const FACTIONS = ['man', 'slow', 'fall'];
export const THEN = ['fight', 'back', 'hold', 'surround', 'ignore'];
export const ACTS = ['go', 'strike', 'close', 'hold'];

export const FIELD = { r0: D(48), half: S(720), min: 0.36 };
// The door: progress += sqrt(M / M0) every tick; full after `time` at M0. The law of a free fall (fall.js).
export const DOOR = { time: S(900), unit: 100000, base: { 2: 40, 3: 80 }, off: { 2: 3, 3: 4 }, after: S(43), core: 10, lag: S(10.5) };

export const STAR = {
  iron: { mass: 2, r: D(0.7), time: S(16) },
  white: { mass: 4, r: D(0.8), time: S(32) },
  neutron: { mass: 8, r: D(0.6), time: S(64), roped: 50 }, // roped: old ropes hang on them, half the work is done and paid for
};
export const WINCH = { near: D(4), stand: D(2.2), cost: 10, now: 20, income: 25, cap: 15, lines: [0, 0, 12, 28], armour: 75, keep: S(10), back: 2, rate: { man: 115, slow: 100, fall: 90 }, reach: D(20), creep: D(6), tug: 160 }; // income: hundredths per s and mass
// lines: a third rope from 12 pulled mass on, a fourth from 28. armour: percent of damage a squad takes while it pulls, dug in at its star
// Everything falls: all match long more dead stars come in from the rim. `first` = when the first one lands, `every` = from one to the next, `seen` = how long before
// its landing it crosses the rim, for everybody to see. mass0 + grow x number; every second time two of half that mass, one on each side. pull: ticks per mass.
// Half of its mass counts from the landing on, whoever has it; the other half when it is pulled in. crew: energy worth of squads that come with each mass.
// open: before all these one single star, seen from 0:05, down at 0:30, half way between the homes: go for it, or pull at home?
export const ARRIVE = { open: { land: S(30), seen: S(25), mass: 6 }, first: S(70), every: S(40), seen: S(30), mass0: 6, grow: 1, most: 16, pull: S(3), crew: 25, out: 2 };
export const FLING = { time: S(12), cost: 10, speed: V(6), r: D(1.3), dmg: 55, grip: 12, coreR: D(2) };
export const ECON = { start: 100, income: 400, cap: 500, queue: 5, reserve: 3, reward: 200, yards: [0, 14, 30] }; // reserve: so many squads may be paid for and wait while the army is full; the first that finds room is built. yards: a second and a third squad are built at the same time from this mass on
export const CORE = {
  r: D(1.6), grip: 1300, perMass: 10, calm: S(8), regen: 6, hookR: D(5), hookTime: S(10), hookRate: 10, hooks: 3, hookCut: S(3), hookWait: S(3), sight: D(12), at: D(38),
  thin: [S(360), S(600), S(840)], thinTo: [100, 50, 25], // percent of the grip at those times
  home: D(10), homeDmg: 100, homeMass: 9, tear: [75, 50, 25], tearAt: D(7), // at home: 1 % more damage for every 9 of mass. tear: at these percents of grip one star is torn off
 
};
// Nobody is pulled to pieces slowly: where the besiegers at a core are `odds` times what defends it for `after`, hooks pull `times` as hard and cannot be scratched off.
// from: in a skirmish the 6 s are not counted before this tick, 0 = always (a switch: S(90) = no core slips before 1:36). Missions know nothing of it
// mc: 0 = off, always `times`. Else (a switch, skirmish only, first value 135) the more mass there is, the less a core is held: a slipping core is pulled 1 / (1 - S / mc) times as hard, `times` at most.
// S = the sum as light has brought it to that core, from the known start on, never the true one. 135: at 40 it is 1.4, at 60 1.8, at 75 2.25, from 90 on 3
export const SLIP = { r: D(10), odds: 3, after: S(6), times: 3, from: 0, mc: 0 };
// What pays for one's own pulls when the last star is reckoned. ring 0 = every star thrown out, also one that lies on the field; 1 (a switch) = only stars out of one's own ring, by a throw or in the last stand
export const LAST = { ring: 0 };
// The last stand, once a match, open below `grip` percent: all one's stars are let go at once. For every `mass` of them a squad stands up, everybody strikes harder for `time`, all hooks are torn off, and the stars going out hit every besieger within `blowR` with `blow` for each mass.
export const STAND = { grip: 70, mass: 4, most: 6, blow: 8, blowMax: 200, blowR: D(7), dmg: 140, time: S(25), free: S(8) };
// The pledge, once a match: from `from` pulled mass on, one star of `mass` or more. It keeps its room and its grip, pays nothing any more and can never be thrown out; it is torn off last, and with it the road is lost.
// double: an order to go carries a second standing order. twin: two thoughts at once, circles of `circle` at most. again: thrown again right after a landing, once in `again` for a squad
// dark: pickets that have not fired for `quiet` are seen within `near` only, or in the light of a lamp. long: threads `long` percent as long. shell: an empty hull is thrown that looks like the squad until it comes down
export const PLEDGE = { from: 12, mass: 4, roads: { man: ['double', 'dark'], slow: ['twin', 'long'], fall: ['again', 'shell'] }, circle: D(6), again: S(20), quiet: S(4), near: D(4), long: 150, shell: { cost: 15, wait: S(8) } };
// Only with three seats, and not in missions. One too many: as long as nobody has fallen every grip thins by this table instead of CORE.thin (percent at those ticks); a core goes back to CORE.thin
// when it sees the first one fall. What two waste, the third picks up: when one player destroys a squad of another, the third is paid `drop` percent of its price, the Falling `dropFall`
// Only with two seats, and not in missions; `on` switches it. Instead of CORE.thin all grips loosen evenly: from `start` on by `step` percent every `every`, down to `floor`. Everybody loses the same percentage, whatever he has left
export const TWO = { on: false, start: S(300), every: S(60), step: 10, floor: 20 };
export const THREE = { thin: [S(180), S(300), S(420)], thinTo: [100, 50, 20], drop: 60, dropFall: 120 };
// The tide (a switch, 0 = off; one match: options.tide; not in missions). The closer everything falls, the harder all homes are pulled apart: from TIDE.from on every home loses the same amount of grip, faster and faster,
// and whose home tears first has lost. It takes the place of CORE.thin, THREE.thin, TWO and of the last pull; the closing of the horizon decides nothing any more. No grip mends by itself while it runs.
// at, per: grip per s at so many ticks of the clock of the tide, in between evenly, after the last one as there. That clock is the time since TIDE.from, put forward by lead ticks for every mass above mass (by number of seats) and back
// for every one below (at most TIDE.back): a pull is a fast forward for all homes, a throw winds back. It never jumps: it runs at slow to fast percent and makes up a difference in about soft ticks. Each home goes by the sum as light has brought it to that home.
// settle: a star just pulled in is loose for so long: it pays and makes room at once, but gives its grip only when it is bound, and while the tide runs it tears its home loose percent faster for every mass. 0 = stars hold at once
// bind: the order to wind a loose star tight costs so much energy for every mass, times the share of the binding time that is left, and rise percent more for every time one has done it (0 = no such order). wind: so long it takes from when the order is there
export const TIDE = { on: 0, from: S(390), at: [0, S(60), S(165), S(200)], per: [0, 6, 19, 60], mass: { 2: 165, 3: 240 }, lead: S(0.8), back: S(25), slow: 50, fast: 200, soft: S(3), settle: S(60), loose: 2, bind: 40, wind: S(5), rise: 50 };
// Room in the army for energy, for the rest of the match (only with the tide): step = so much more on the cap, 0 = off (a switch, first value 60); cost of the first one, rise percent of that more for every next one, most = how often
export const ROOM = { step: 0, cost: 300, rise: 50, most: 5 };
export const LEAVE = { from: S(300), time: S(20), again: S(10) };
// refit: hurt squads in the circle of their own core get new ships for money, by themselves: thousandths of a full squad per s, at `price` percent of what they cost new; `siege` percent as fast while a foe stands within 10 cells of the core
export const REPAIR = { refit: 60, price: 50, siege: 33, calm: S(8), core: D(8), near: D(5), pct: 12, home: 1 }; // home: this many thousandths more for each mass pulled in // thousandths of full health per s
export const MATCHUP = 125;               // fast > far > heavy > fast
export const BEATS = { fast: 'far', far: 'heavy', heavy: 'fast', special: '', flag: '' };

const u = (faction, cls, name, o) => ({ id: name, faction, cls, sight: D(cls === 'fast' ? 12 : 9), ...o });
// hp and dmg are those of one ship; a squad fires every cd ticks, n x dmg
export const UNITS = {
  picket: u('man', 'fast', 'picket', { cost: 80, n: 6, hp: 80, dmg: 7, cd: 18, range: D(3), speed: V(4), time: S(8) }),
  frigate: u('man', 'heavy', 'frigate', { cost: 120, n: 4, hp: 190, dmg: 14, cd: 24, range: D(4), speed: V(2.4), time: S(12) }),
  lancer: u('man', 'far', 'lancer', { cost: 110, n: 4, hp: 105, dmg: 20, cd: 40, range: D(5.5), speed: V(2.8), time: S(11) }),
  tug: u('man', 'special', 'tug', { cost: 90, n: 2, hp: 210, dmg: 6, cd: 24, range: D(3), speed: V(3.2), time: S(9) }),
  flagship: u('man', 'flag', 'flagship', { cost: 150, n: 1, hp: 800, dmg: 36, cd: 24, range: D(5), speed: V(3), time: S(16) }),
  mote: u('slow', 'fast', 'mote', { cost: 85, n: 8, hp: 66, dmg: 6, cd: 20, range: D(3), speed: V(3.4), time: S(8) }),
  bulk: u('slow', 'heavy', 'bulk', { cost: 130, n: 2, hp: 430, dmg: 34, cd: 28, range: D(3.5), speed: V(2.1), time: S(13) }),
  spine: u('slow', 'far', 'spine', { cost: 110, n: 3, hp: 145, dmg: 30, cd: 44, range: D(5.5), speed: V(2.4), time: S(11) }),
  root: u('slow', 'special', 'root', { cost: 100, n: 1, hp: 560, dmg: 14, cd: 24, range: D(4), speed: V(2.4), time: S(10) }),
  shard: u('fall', 'fast', 'shard', { cost: 85, n: 7, hp: 68, dmg: 7, cd: 21, range: D(3), speed: V(1), time: S(8), blast: 200 }),
  stone: u('fall', 'heavy', 'stone', { cost: 130, n: 3, hp: 260, dmg: 18, cd: 25, range: D(3.5), speed: V(1), time: S(13), blast: 252 }),
  needle: u('fall', 'far', 'needle', { cost: 110, n: 3, hp: 135, dmg: 26, cd: 40, range: D(5.5), speed: V(1), time: S(11), blast: 225 }),
  anchor: u('fall', 'special', 'anchor', { cost: 100, n: 1, hp: 480, dmg: 12, cd: 24, range: D(4), speed: V(1), time: S(10), blast: 126 }),
};
export const ROSTER = {
  man: ['picket', 'frigate', 'lancer', 'tug'], slow: ['mote', 'bulk', 'spine', 'root'], fall: ['shard', 'stone', 'needle', 'anchor'],
};
export const START = { man: ['flagship', 'picket', 'frigate'], slow: ['mote', 'mote', 'spine', 'root'], fall: ['shard', 'stone', 'needle', 'anchor'] };
export const START_AT = { man: D(3.4), slow: D(14), fall: D(3.4) }; // how far in front of the core they stand at the start: the Slow has let its body out before it let go
export const ORDER = {
  chase: D(8), idle: D(6), body: D(3), stray: D(1), back: D(12), holdR: D(3), holdArmour: 80,
  pincerDmg: 125, round: S(8), // surround: only from two directions, 90 degrees apart or more. round: so long a squad looks for its own side
};
// What squads do without being told (12:55): care = below `low` percent a squad with `care` on goes home, and back to the rally point at `well`. escort = the flagship keeps this far behind the army.
export const AUTO = { low: 30, well: 90, screen: 60, escort: D(8) };
// percent that gets through a raised screen: pct = of shots, land = of the blow of a squad of the Falling that comes down
export const SCREEN = { time: S(6), cd: S(30), pct: 40, land: 40 };
export const LAMP = { near: D(9), r: D(14), time: S(60), cd: S(90), need: 2, range: D(2) }; // near: whoever is this close to the red lamp in the middle is seen by everybody
export const FLAG = { board: S(3), silent: S(3) };
// act 'hold' = stay behind: the squads in the circle become a part of their own, on purpose. It guards the place against everybody but the Slow, obeys nobody, still takes room in the army,
// and cannot be taken back before `stay` is over
// share: percent of a landing's blow that a squad takes which is tied to two others of its own
// body: a thought to go keeps the shape of the body, drawn together to 3/5, but nobody ends up further than this from the place that was meant (hooks reach 5 cells)
// guard: a part left behind on purpose within this distance of its own core defends it against the slip and is refitted there like the body itself, on its owner's money (0 = off; skirmish only)
// guardFree (a switch, 0 = off, first value 2): so many of these parts, the dearest, take no room in the army: what stays behind is no longer you
export const MIND = { guardFree: 0, guard: D(8), body: D(4), share: 30, stay: S(60), link: D(8), root: D(14), cut: S(12), weak: S(4), back: S(5), backR: D(6), sync: 3, syncDmg: 130, strike: 27, strikeReach: D(3), strikeR: D(2.5), strikeCd: S(12), close: S(6), closeArmour: 60, slowR: D(4), slowPct: 65 }; // strike: tenths of a volley
// reach: no throw goes further. From core to core it takes a stop on the way, in sight, at the start of a match
// feed: the Falling live on what drops: landing beside a dead star (or at home) gives back this many percent of full health, twice that at a heavy one; less after a short fall
export const THROW = { min: V(4), max: V(8), reach: D(52), minTicks: S(2.5), maxTicks: S(12), rest: S(5), r: D(3), full: S(5), wind: S(1), more: [100, 150, 200], feed: 10, feedR: D(4), holdT: S(8), holdR: D(4), g: 170000, soft: D(2) * D(2) };
// A throw beyond the reach goes by a stop: `spare` = kept back from the reach, `star`, `fall` = so far from a star that lies or is coming down, `foe`, `core`, `apart` = shy of known foes, foreign cores, each other's stops;
// `wait` = how much longer than reckoned the first wait for the last of a group, `most` = never longer than that after the order
export const RELAY = { spare: D(1.5), star: D(3), fall: D(4), foe: D(12), core: D(16), apart: D(6.5), wait: S(3), most: S(45) };
export const UNIT_FX = { screen: 1, armour: 2, slowed: 4, pincer: 8, thinking: 16, lit: 32, sync: 64, stand: 128, refit: 256, dark: 512 };
export const STALE = S(15);
