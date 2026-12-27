// Which skin the match wears. The deck can be taken off again (?skin=glass, or DEFAULT below): then everything stands where app.css puts it.
export const DEFAULT = 'glass';
const Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search); let want = (Q && Q.get('skin')) || DEFAULT, made = null;
export const deckOn = () => want === 'deck';
export const setSkin = n => { want = n; };
/** The one who draws the steel. Without it the slots are plain outlines and everything still works. */
export async function makeDeck(cv) { if (!made) { try { const m = await import('./deck.js'); made = m.createDeck(cv); await made.ready; } catch (e) { made = null; console.warn('[so] no deck.js yet:', e && e.message); } } return made; }
