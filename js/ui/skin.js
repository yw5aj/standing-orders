// Which skin the match wears. The deck can be taken off again (?skin=glass, or DEFAULT below): then everything stands where app.css puts it.
export const DEFAULT = 'glass';
const Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search); let want = (Q && Q.get('skin')) || DEFAULT, made = null;
export const deckOn = () => want === 'deck';
export const setSkin = n => { want = n; };
/** The one who draws the steel. Without its pictures plain metal does the work. */
export function makeDeck(cv) { return (made ||= (async () => { if (want === 'deck' && !(Q && Q.has('plain'))) try { const m = await import('./deck.js'), d = m.createDeck(cv); await d.ready; return Object.assign(d, { art: true }); } catch (e) { console.warn('[so] deck.js:', e && e.message); } return (await import('./deck_plain.js')).createDeck(cv); })()); }
