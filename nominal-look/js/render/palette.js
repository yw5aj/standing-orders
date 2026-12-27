// Colours. The world is black, iron and ember; only the living have a colour of their own. sRGB hex; lin() gives linear light.
import { Color } from '../../vendor/three.module.js';
export const FACTIONS = {
  man:  { team: 0xffd9a0, glow: 0xfff0d2, alt: 0xb8ff9a, hull: 0x8d8a84, mid: 0x5b5752, dark: 0x24211f },   // window light
  slow: { team: 0x7df0d0, glow: 0xd8fff2, alt: 0x5aa8ff, hull: 0x1c2a2a, mid: 0x122020, dark: 0x070d0d },   // a thought
  fall: { team: 0xa79bff, glow: 0xe4e0ff, alt: 0xff8fd8, hull: 0xc9c6e0, mid: 0x55506e, dark: 0x14121e },   // what hits a neutron star
};
export const FACTION_IDS = ['man', 'slow', 'fall'];
export const NEUTRAL = { team: 0xa08a80, glow: 0xffc9a0, alt: 0xa08a80, hull: 0x6b625e, mid: 0x453c38, dark: 0x1c1715 };
export const UI = { good: 0x8fe6a8, even: 0xffe2a0, bad: 0xff7a5c, danger: 0xff6a4a, own: 0xfff4e4, enemy: 0xff7a5c, link: 0xffe9c0, light: 0xffeccb };
export const LAMP = [1.0, .33, .095];
const cache = new Map(), scache = new Map();
export function lin(hex) { let v = cache.get(hex); if (!v) { const c = new Color(hex); v = [c.r, c.g, c.b]; cache.set(hex, v); } return v; }
export function srgb(hex) { let v = scache.get(hex); if (!v) { v = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; scache.set(hex, v); } return v; }
export const factionLook = f => FACTIONS[f] || NEUTRAL;
