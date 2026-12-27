// The player's own finished skirmishes, kept as recipes: seed, sides, every order with its tick. The newest 20 stay; a full phone drops the oldest and says nothing.
import { VERSION } from './version.js';
const KEY = 'so.replays', ONE = 'so.rp.', KEEP = 20;
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const put = (k, v) => { try { store().setItem(k, v); return true; } catch { return false; } }, del = k => { try { store().removeItem(k); } catch { /* nothing to delete then */ } };
export function mine() { try { const l = JSON.parse(store().getItem(KEY)); return Array.isArray(l) ? l : []; } catch { return []; } }
export const playable = m => m.version === VERSION;
/** rec: {map, seed, players, options, cmds, ticks, winner, sum}. Returns its id, or null when nothing could be kept. */
export function keep(rec) {
  let l = mine(); const id = Date.now().toString(36) + (rec.seed >>> 0).toString(36), { cmds, ...head } = rec, text = JSON.stringify(cmds), meta = { id, at: Date.now(), version: VERSION, ...head };
  while (l.length >= KEEP) del(ONE + l.pop().id); while (!put(ONE + id, text)) { if (!l.length) return null; del(ONE + l.pop().id); put(KEY, JSON.stringify(l)); }
  while (!put(KEY, JSON.stringify([meta, ...l]))) { if (!l.length) { del(ONE + id); return null; } del(ONE + l.pop().id); } return id;
}
export function load(id) { const m = mine().find(x => x.id === id); if (!m) return null; try { return { ...m, cmds: JSON.parse(store().getItem(ONE + id)) || null }; } catch { return null; } }
export function forget(id) { put(KEY, JSON.stringify(mine().filter(x => x.id !== id))); del(ONE + id); }
