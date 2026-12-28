// Which skin the match wears. The deck can be taken off again (?skin=glass, or DEFAULT below): then everything stands where app.css puts it.
export const DEFAULT = 'deck';
const Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search); let want = (Q && Q.get('skin')) || DEFAULT, made = null;
export const deckOn = () => want === 'deck';
export const setSkin = n => { want = n; };
/** The one who draws the steel. Without its pictures plain metal does the work. */
export function makeDeck(cv) { return (made ||= (async () => { if (want === 'deck' && !(Q && Q.has('plain'))) try { const m = await import('./deck.js'), d = m.createDeck(cv); await d.ready; return Object.assign(d, { art: true }); } catch (e) { console.warn('[so] deck.js:', e && e.message); } return (await import('./deck_plain.js')).createDeck(cv); })()); }
/** The pictures of these peoples' decks, waited for while the match is being set up; five seconds at most, plain metal serves until they come. */
export async function deckReady(L) { if (!deckOn() || (Q && Q.has('plain'))) return; try { const { load } = await import('./deck.js'); await Promise.race([Promise.all(L.filter(Boolean).map(f => load(f))), new Promise(r => setTimeout(r, 5000))]); } catch { /* deck_plain.js */ } }
