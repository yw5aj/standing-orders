// What the tide made possible. view.tide.mine / his = ticks until each home tears by the tide alone.
import { dist, sec, C, DATA } from './lib.js'; import { bindIfWorth } from './env.js';
const SPEED = DATA.FLING.speed, WAIT = DATA.FLING.time; // from the numbers, not from memory
// 炮 the cannon: a star of ours thrown into his home takes 12 grip a mass from it. Ours loses its 10 a mass only as far as nobody has hurt it: a star that is still loose, or a home that hooks have pulled at, loses nothing.
export function cannon(m, { always = false } = {}) {
  const T = m.v.tide, r = m.rival, { t, me, home } = m; if (!T || !r || m.others.length > 1 || (me.pulled || []).some((q) => q.fling) || t - m.lastFling < sec(2)) return;
  const left = Math.min(T.mine, T.his), way = WAIT + dist(home, r) * C / SPEED + 40; if (t < T.from - sec(20) || left < way) return; const slack = home.gripMax - home.grip; // hooks only: Mind adds the tide's share back
  const S = (me.pulled || []).filter((q) => !q.pledged && me.money >= q.mass * 10 && (always || (q.boundAt || 0) > t + WAIT && !(q.bindCost && me.money > q.bindCost + 150) || slack >= q.mass * 6 || (T.mine < T.his && slack >= q.mass * 3))).sort((a, b) => ((b.boundAt || 0) > t) - ((a.boundAt || 0) > t) || b.mass - a.mass);
  if (S.length) m.want(86, { type: 'fling', star: S[0].id, x: Math.round(r.x), y: Math.round(r.y) }, () => { m.lastFling = t; });
}
// who would tear first has to go and pull; who would tear last only has to stand. margin in ticks
export const behind = (m, margin = 0) => !!m.v.tide && m.t > m.v.tide.from - sec(30) && m.v.tide.mine < m.v.tide.his + margin;
export const ahead = (m, margin = 0) => !!m.v.tide && m.t > m.v.tide.from - sec(30) && m.v.tide.mine > m.v.tide.his + margin;

// money that lies about ties stars: the more of it, the smaller the gain that is worth it. Bound first and thrown afterwards a star counts twice in a home that hooks have hurt
export function wind(m) { if (!bindIfWorth) return; const c = bindIfWorth(m.v, { worth: m.me.money > 900 ? 0.25 : m.me.money > 500 ? 0.45 : 0.7, keep: 120 }); if (c) m.want(84, c); }
