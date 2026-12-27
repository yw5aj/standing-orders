// Colours and faction look. All hex values are sRGB; three.Color converts to linear.
import { Color } from '../../vendor/three.module.js';

export const FACTIONS = { // team colours keep clear of the river's reds and oranges
  ebb:   { team: 0xc58fff, glow: 0xe9d2ff, hull: 0xe9e2f2, mid: 0x8d7fae, dark: 0x2a2340, alt: 0xff7fc4 },   // The Swell: silk
  wane:  { team: 0xffd24a, glow: 0xffe9a0, hull: 0x50545d, mid: 0x5e3626, dark: 0x15161b, alt: 0xa6e34a },   // Wheatport: old iron, wheat
  chord: { team: 0x38c6ff, glow: 0xa8f0ff, hull: 0x3d485c, mid: 0x28323f, dark: 0x10151f, alt: 0x4dffc3 },   // The Reef: filament and a palmful of sea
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
