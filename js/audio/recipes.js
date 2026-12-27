// key -> recipe. m/<set>/<stem> music layer, p/<piece> one-off piece, s/<effect>.
import { SETS, PIECES } from './score.js';
import { EFFECTS } from './effects.js';
export function recipe(key) { const [kind, a, b] = key.split('/'); const d = kind === 'm' ? SETS[a]?.stems[b] : kind === 'p' ? PIECES[a] : EFFECTS[a]; if (!d) throw new Error('no recipe ' + key); return d; }
export const allKeys = () => [...Object.entries(SETS).flatMap(([s, v]) => Object.keys(v.stems).map(n => `m/${s}/${n}`)), ...Object.keys(PIECES).map(n => 'p/' + n), ...Object.keys(EFFECTS).map(n => 's/' + n)];
