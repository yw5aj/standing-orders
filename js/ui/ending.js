// The one gate to the black screen and the outpost's log. The ninth mission, and nothing else, may pass it, whatever word a mission or the rules end with.
// (Mission 4 once won with the word 'cut' and opened it by accident.)
export const isEnding = (mission, no, result) => !!(mission && result && no === 9 && mission.ending === 'outside' && result.why === 'cut');
