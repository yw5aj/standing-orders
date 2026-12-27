// Colours and faction look. All hex values are sRGB; three.Color converts to linear.
import { Color } from '../../vendor/three.module.js';

export const FACTIONS = {
  ebb:   { team: 0x2ff5bd, glow: 0x9dffe6, hull: 0xc6d8d1, mid: 0x3f8480, dark: 0x0d2f35, alt: 0x4aa8ff },
  wane:  { team: 0xff5a14, glow: 0xff9a34, hull: 0x6f7377, mid: 0x84492f, dark: 0x1d1b1e, alt: 0xffd21f },
  chord: { team: 0xe06bff, glow: 0xf3c4ff, hull: 0xdcd6ec, mid: 0x6d6299, dark: 0x211c38, alt: 0xff5f8f },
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
