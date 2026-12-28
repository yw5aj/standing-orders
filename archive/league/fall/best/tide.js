// What the tide made possible. view.tide.mine / his = ticks until each home tears by the tide alone.
import { mark, group, dist, near, toward, mid, sum, worth, sec, calm, C } from './lib.js';
// 炮 the cannon: a star of ours thrown into his home takes 12 grip a mass from it. Ours loses its 10 a mass only as far as nobody has hurt it: a star that is still loose, or a home that hooks have pulled at, loses nothing.
export function cannon(m, { always = false } = {}) {
  const T = m.v.tide, r = m.rival, { t, me, home } = m; if (!T || !r || m.others.length > 1 || (me.pulled || []).some((q) => q.fling) || t - m.lastFling < sec(2)) return;
  const left = Math.min(T.mine, T.his), way = sec(12) + dist(home, r) * C / 77 + 40; if (t < T.from - sec(20) || left < way) return; const slack = home.gripMax - home.grip; // hooks only: Mind adds the tide's share back
  const S = (me.pulled || []).filter((q) => !q.pledged && me.money >= q.mass * 10 && (always || (q.boundAt || 0) > t + sec(12) || slack >= q.mass * 6 || (T.mine < T.his && slack >= q.mass * 3))).sort((a, b) => ((b.boundAt || 0) > t) - ((a.boundAt || 0) > t) || b.mass - a.mass);
  if (S.length) m.want(86, { type: 'fling', star: S[0].id, x: Math.round(r.x), y: Math.round(r.y) }, () => { m.lastFling = t; });
}
// who would tear first has to go and pull; who would tear last only has to stand. margin in ticks
export const behind = (m, margin = 0) => !!m.v.tide && m.t > m.v.tide.from - sec(30) && m.v.tide.mine < m.v.tide.his + margin;
export const ahead = (m, margin = 0) => !!m.v.tide && m.t > m.v.tide.from - sec(30) && m.v.tide.mine > m.v.tide.his + margin;
