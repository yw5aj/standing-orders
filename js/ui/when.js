// When a plate is there and when it is not. Only that: where it stands and how it looks is css. No DOM, so it can be tested.
/** At most three plates at once. The map, the pause and the squads are the frame and always there; nothing that cannot be used is shown.
 *  x: {mission, asks (a question with answers is open), talks (radio, hint), card (a plate beside a thing), full (no room for any squad), noBuy, noRes (not part of this mission)} */
export function plates(x) {
  const buy = !x.noBuy && !x.full && !x.asks;
  return { buy, acts: !x.asks, res: !x.noRes && !x.asks && !(x.mission && (x.noBuy || x.full)), goals: !!x.mission && !x.asks && !x.talks && !x.card };
}
