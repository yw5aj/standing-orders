// Colours of the three peoples (same as js/render/palette.js) and of the glass.
export const FCOL = { man: '#ffd9a0', slow: '#7df0d0', fall: '#a79bff', stray: '#c4b8a8', none: '#a08a80' };
/** Two sides of one people: the other one wears its second colour. */
export const FALT = { man: '#b8ff9a', slow: '#5aa8ff', fall: '#ff8fd8' };
export const sideColours = (players, me) => players.map((p, i) => (i !== me && players.some((q, j) => j !== i && q.faction === p.faction && (j === me || j < i)) ? FALT : FCOL)[p.faction]);
export const COL = { paper: '#e9f0fa', dim: '#93a1b7', ink: '#05070c', bad: '#ff8a6a', call: '#c9deff', lamp: '#ff9a5c', rope: '#ffc894' };
import { deckOn } from './skin.js';
export const FONT = (deckOn() ? '"Loushu Text",' : '') + '"SO Num","SO Sans",system-ui,-apple-system,"Noto Sans SC","PingFang SC",sans-serif';
export const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
