// Colours and faction look. All hex values are sRGB; three.Color converts to linear.
import { Color } from '../../vendor/three.module.js';

export const FACTIONS = {
  ebb:   { team: 0x2ff5bd, glow: 0x9dffe6, hull: 0xe9efe6, mid: 0x5fa39a, dark: 0x123c40, alt: 0x4aa8ff },
  wane:  { team: 0xff5a14, glow: 0xffb648, hull: 0x7d6c60, mid: 0xa04a26, dark: 0x201c1d, alt: 0xffd21f },
  chord: { team: 0xe06bff, glow: 0xf3c4ff, hull: 0xeeeaf6, mid: 0x7d72a8, dark: 0x28243f, alt: 0xff5f8f },
};
export const FACTION_IDS = ['ebb', 'wane', 'chord'];
export const NEUTRAL = { team: 0xb9c8dc, glow: 0xffd9a0, hull: 0x9aa7b8, mid: 0x5c6b80, dark: 0x222b3a, alt: 0xb9c8dc };
export const UI = { good: 0x58e08a, even: 0xffd34d, bad: 0xff5a4d, danger: 0xff3b30, own: 0xeaf4ff, enemy: 0xff4a3d, link: 0x9fd8ff };

const cache = new Map();
/** Linear-space [r,g,b] of an sRGB hex. */
export function lin(hex) {
  let v = cache.get(hex);
  if (!v) { const c = new Color(hex); v = [c.r, c.g, c.b]; cache.set(hex, v); }
  return v;
}
const scache = new Map();
/** Display-space [r,g,b] (effects and overlays blend in display space). */
export function srgb(hex) {
  let v = scache.get(hex);
  if (!v) { v = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; scache.set(hex, v); }
  return v;
}
export const factionLook = f => FACTIONS[f] || NEUTRAL;
