// Loads the other owners' modules without ever letting one of them take the page down.
import { register } from './i18n.js';
async function tryImport(path) {
  try { return await import(path); } catch (e) { console.warn('[so] module not available:', path, e && e.message); return null; }
}
export const status = {};
export async function loadModules() {
  const m = {};
  const forced = new URLSearchParams(location.search).get('fake') || '';
  const skip = n => forced === 'all' || forced.split(',').includes(n);
  const [sim, data, maps, bot, audio, story] = await Promise.all([
    skip('sim') ? null : tryImport('../sim/index.js'), skip('sim') ? null : tryImport('../sim/data.js'), skip('sim') ? null : tryImport('../sim/maps.js'),
    skip('bot') ? null : tryImport('../bot/index.js'), skip('audio') ? null : tryImport('../audio/index.js'), skip('story') ? null : tryImport('../story/index.js'),
  ]);
  const okSim = sim && sim.createGame && sim.step && sim.view;
  m.sim = okSim ? sim : await import('./fake/sim.js');
  m.data = okSim && data ? data : m.sim.data || {};
  m.maps = okSim ? maps || {} : {};
  m.bot = okSim && bot && bot.createBot ? bot : (okSim && await tryImport('./fake/bot.js')) || { createBot: () => ({ think: () => [] }) };
  m.audio = audio && audio.createAudio ? audio : null;
  const missions = story || (skip('story') ? null : await tryImport('../story/missions.js'));
  m.story = missions || {};
  m.missions = (okSim && missions && (missions.missions || missions.MISSIONS || missions.default)) || [];
  if (!Array.isArray(m.missions)) m.missions = Object.values(m.missions);
  for (const d of [m.story.i18n, m.story.dict, m.data.i18n]) if (d) register(d);
  Object.assign(status, { sim: okSim ? 'real' : 'fake', bot: okSim && bot && bot.createBot ? 'real' : okSim ? 'stand-in' : 'none', audio: m.audio ? 'real' : 'none', missions: m.missions.length });
  return m;
}
/** three.js is heavy, so the renderer loads after the title is up. Falls back to the plain 2D map. */
let rmod;
export async function makeRenderer(oldCanvas, opts) {
  const skip = (new URLSearchParams(location.search).get('fake') || '').match(/all|render/);
  if (!skip) {
    rmod ||= tryImport('../render/index.js');
    const r = await rmod;
    if (r && r.createRenderer) {
      try { const x = await r.createRenderer(oldCanvas, opts); status.render = 'real'; return { r: x, canvas: oldCanvas, lite: false }; }
      catch (e) { console.warn('[so] renderer failed, using the plain map', e); }
    }
  }
  const c = oldCanvas.cloneNode(false); oldCanvas.replaceWith(c);
  const { createRenderer } = await import('./fake/render.js');
  status.render = 'plain';
  return { r: createRenderer(c, opts), canvas: c, lite: !skip };
}
export function preloadRenderer() { if (/all|render/.test(new URLSearchParams(location.search).get('fake') || '')) return Promise.resolve(null); return (rmod ||= tryImport('../render/index.js')); }
