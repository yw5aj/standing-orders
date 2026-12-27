// The map as the HUD and renderer want it, wherever the sim keeps it.
export function mapInfo(m, s) {
  const g = s.game; if (g.map && g.map.w) return g.map; if (m.sim.mapInfo) return m.sim.mapInfo;
  const id = s.cfg.mission ? s.cfg.mission.map : s.cfg.map; if (id && id.w) return id; if (m.maps.getMap) return m.maps.getMap(id); return { w: 96, h: 54, wells: [], gates: [], starts: [] };
}
