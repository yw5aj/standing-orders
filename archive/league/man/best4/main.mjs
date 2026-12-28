// main: dark raids, and against the Falling a home of frigates. Far trips for every fallen star, the whole army together; loose stars wound tight for money (bind)
import { bot, sumOf, mid, dist, sec, toward } from './hand4.mjs';
export const plan = (m) => {
  const { t, home, me } = m; let { team } = m.lines(); m.screens(); m.shop(); if (m.dived(m.live.filter((s) => s.unit !== 'tug'))) return; const away = m.raid(team); team = team.filter((s) => !away.includes(s)); if (m.citadel(m.live.filter((s) => s.unit !== 'tug' && !m.rope(s) && !away.includes(s)))) return;
  m.escort(true); let l = m.free_(m.gather(team)); m.rallyAt(m.front(5)); if (!l.length) return; const c = mid(l), my = sumOf(l);
  if (m.storming(l) || m.won() || (me.stood && t - me.stood < sec(70) && m.foePower() < my * 0.9)) { m.storm(75, l); return; }
  if (m.rescue(l)) return; const T = m.clock(); if (T < 0 && my > (m.v.tide.mine < sec(45) ? 0 : m.foeAt(m.rival, 14, 400) * 0.8)) { m.storm(74, l); return; }
  if (m.tooBig(l, 1)) { m.fallBack(84, l); return; } if (T > 0 && (m.P.sit || my < m.foePower(m.rival.owner) * 1.1)) { m.post(60, l, 5); return; } if (T && !m.P.sit) { m.storm(73, l); return; }
  l = m.throwField(l); if (!l.length) return; const q = m.prize(c, my); if (q && t > sec(12) && m.rival && dist(q, home) < dist(q, m.rival) + (m.thrown ? m.P.far : 6)) { l = m.haul(l, q); if (m.thrown && m.P.ring && !q.drop && l.length && dist(c, q) < 11) { m.sentry(70, l, q); return; } if (l.length) m.march(70, l, toward(q, home, 1.5), 'prize' + q.id); return; }
  m.post(40, l, 5);
};
export const createBot = bot({ name: 'heavydark', fallMix: [{ frigate: 5, lancer: 1.2, picket: 2 }, { frigate: 4, lancer: 1, picket: 4 }], stopPull: 110, handAt: 100, zone: 32, margin: -2, first: ['tug', 'frigate'], mix: { frigate: 3.4, lancer: 3, picket: 1.4 } }, plan);
