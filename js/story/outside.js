// After m9. One light year out. The UI plays it in this order; a line with `if` / `ifNot` depends on the campaign's flags. Sound: audio.outside() gives the times of l1..l4.
const L = (k, o = {}) => ({ log: 'story.outside.' + k, ...o });
export const outside = [
  { black: 2 }, L('head'), L('l1', { report: 3200 }), L('l2', { report: 3219 }), L('l3', { report: 3220 }), L('l4', { report: 3221, wave: true }),
  L('l5', { wait: 4.5 }), L('l6', { wait: 2 }), L('l7', { wait: 4.5 }),
  L('l8', { if: 'tg_lamp', vars: { line: 'story.m8.tLamp' } }), L('l8', { if: 'tg_sum', vars: { line: 'story.m8.tSum' } }), L('l8', { if: 'tg_leave', vars: { line: 'story.m8.tLeave' } }),
  L('l9', { wait: 4.5 }), L('l10'), L('l11'), L('l11b', { wait: 7 }),
  // nine rows, the same hand, the same columns. The ninth: a day, and no record. Under those two words a pencil line: a tap opens the ledger of m3 with the player's own signature. No text, no sound.
  { record: true, last: { title: 'story.m9.title', day: 'story.outside.row9', result: 'story.noRecord', opens: 'm3' } },
  L('l12'), L('lShip', { if: 'ship' }), L('lDark', { if: 'ship', wait: 4 }),
  { choice: 'lastLamp', ifNot: 'ship', key: 'story.outside.ask', options: [{ id: 'meet', key: 'story.outside.meet', film: 'lamp', then: 'story.outside.eMeet' }, { id: 'pass', key: 'story.outside.pass', film: 'dark', then: 'story.outside.ePass' }] },
  { end: 'story.outside.eShip', if: 'ship', film: 'dark' },
];
export default outside;
