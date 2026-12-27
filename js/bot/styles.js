// What a bot wants. Every style is a plan a person could play; the numbers say how much of each thing it likes.
// mix: wanted share per unit. wells: how many to hold [by 1:00, 2:30, 4:30, later]. bold: strength ratio at which the army sets out.
// flee: ratio below which a fight is left. raid: how gladly small groups go for tugs. tech: fork choices. goal: weights on kinds of targets.
const base = { wells: [2, 3, 4, 5], bold: 1.05, flee: 0.55, raid: 1, tech: [0, 0], techAt: [2600, 5800], goal: {}, burn: 1, relays: 2, from: 1500, open: null };
const S = (o) => ({ ...base, ...o });
export const STYLES = {
  ebb: {
    drop: S({ mix: { ferry: 2.5, caller: 2.8, slinger: 3.5, warden: 1.5, leviathan: 0.7 }, raid: 2, tech: ['deepVortex', 'undertow'], open: ['slinger', 'warden'] }),
    flood: S({ mix: { warden: 2, slinger: 4, ferry: 2, caller: 1.5, leviathan: 0.8 }, tide: 1, tech: ['longReach', 'undertow'], bold: 0.95, open: ['slinger', 'warden'] }),
    dam: S({ mix: { leviathan: 2.6, slinger: 3.6, warden: 2, caller: 1.6, ferry: 1.8 }, tech: ['longReach', 'seawall'], bold: 1.05, raid: 0.8, relays: 4, goal: { gate: 1.4, relay: 1.3 }, open: ['leviathan', 'slinger'] }),
  },
  wane: {
    ash: S({ mix: { stripper: 2.6, thrower: 3, hulk: 2.5, tinder: 2, furnace: 1.5 }, tech: ['richAsh', 'hullPlate'], wells: [2, 3, 5, 6], burnRich: 1, open: ['stripper', 'thrower'] }),
    blitz: S({ mix: { tinder: 3, hulk: 3, thrower: 2, stripper: 1, furnace: 1 }, tech: ['longBurn', 'whiteHot'], wells: [2, 3, 4, 5], bold: 1.05, from: 1500, raid: 1.4, burn: 2, open: ['tinder', 'thrower'] }),
    pyre: S({ mix: { furnace: 3, thrower: 3, hulk: 2, tinder: 2, stripper: 1 }, tech: ['longBurn', 'whiteHot'], bold: 1.0, goal: { core: 1.4, tech: 1.4 }, open: ['furnace', 'tinder'] }),
  },
  chord: {
    web: S({ mix: { arbalest: 3, piler: 2.5, mender: 2.6, bell: 2, glider: 1 }, tech: ['quickQueue', 'resonance'], wells: [2, 4, 6, 7], relays: 4, bold: 1.1, open: ['piler', 'mender'] }),
    lance: S({ mix: { glider: 4, arbalest: 3, piler: 2, mender: 1, bell: 1 }, tech: ['quickQueue', 'longSpan'], raid: 2, bold: 0.95, open: ['arbalest', 'piler'] }),
    toll: S({ mix: { bell: 2.8, piler: 2, arbalest: 3, mender: 1.3, glider: 1.8 }, tech: ['twinLine', 'resonance'], wells: [2, 3, 5, 6], bold: 1.0, relays: 4, goal: { gate: 1.3, relay: 1.2 }, open: ['bell', 'piler'] }),
  },
};
// One-trick players. None of them may win more than 60 % against the good styles.
const mass = (u) => ({ ...base, mix: { [u]: 1 }, only: u, wells: [2, 3, 4, 4] });
export function nasty(faction, id, roster, cls) {
  const all = Object.fromEntries(roster.map((u) => [u, 1])), pick = (c) => roster.find((u) => cls(u) === c);
  switch (id) {
    case 'rush': return S({ mix: { [pick('heavy')]: 2, [pick('ranged')]: 2, [pick('fast')]: 1 }, wells: [1, 1, 2, 2], bold: 0, flee: 0, from: 0, raid: 0, rush: 1, tech: null, relays: 0 });
    case 'turtle': return S({ mix: { [pick('ranged')]: 3, [pick('siege')]: 2, [pick('heavy')]: 2 }, wells: [2, 3, 3, 3], bold: 9, raid: 0, turtle: 1, relays: 3 });
    case 'massHeavy': return mass(pick('heavy'));
    case 'massRanged': return mass(pick('ranged'));
    case 'massFast': return { ...mass(pick('fast')), raid: 3 };
    case 'massSiege': return mass(pick('siege'));
    case 'massSpecial': return mass(pick('special'));
    case 'stayHome': return S({ mix: all, bold: 1.1, leash: 1, raid: 0 });       // never leaves the link circles
    case 'relayHunt': return S({ mix: { ...all, [pick('fast')]: 3 }, goal: { relay: 5, well: 0.3 }, bold: 0.9 });
    case 'allPreserve': return S({ mix: all, stance: 'preserve' });
    case 'relayBurn': return faction === 'wane' ? S({ mix: { hulk: 3, thrower: 3, tinder: 2, stripper: 1 }, relayBurn: 1, relays: 4, tech: ['richAsh', 'hullPlate'], bold: 1.1 }) : S({ mix: all }); // builds beacons only to burn them
    case 'pushOnly': return S({ mix: all, plain: 1, bold: 0.7, flee: 0, raid: 0 });      // no abilities, no retreat: the yardstick
  }
  return null;
}
export const NASTY = ['rush', 'turtle', 'massHeavy', 'massRanged', 'massFast', 'massSiege', 'massSpecial', 'stayHome', 'relayHunt', 'allPreserve', 'relayBurn', 'pushOnly'];
