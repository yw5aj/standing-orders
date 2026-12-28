// trap: stars and an army that stays alive at home. When the big body comes it is let in; the last stand at 70 % is the spring; then to his home at once.
import { bot, sumOf, mid, dist, sec, toward } from './hand.mjs';
export const plan = (m) => {
  const { t, home, me } = m, { team } = m.lines(); m.screens(); m.shop(); if (m.dived(m.live.filter((s) => s.unit !== 'tug'))) return; if (m.citadel(m.live.filter((s) => s.unit !== 'tug' && !m.rope(s)))) return;
  m.escort(true); let l = m.free_(m.gather(team)); m.rallyAt(m.front(5)); if (!l.length) return; const c = mid(l), my = sumOf(l);
  if (m.storming(l) || m.won() || (me.stood && t - me.stood < sec(70) && m.foePower() < my * 0.9)) { m.storm(75, l); return; }
  if (m.tooBig(l, 1)) { m.fallBack(84, l); return; }
  const q = m.prize(c, my); if (q && t > sec(12) && m.rival && dist(q, home) < dist(q, m.rival) + 6) { l = m.haul(l, q); if (l.length) m.march(70, l, toward(q, home, 1.5), 'prize' + q.id); return; }
  m.post(40, l, 5);
};
export const createBot = bot({ name: 'trap', stopPull: 110, handAt: 100, zone: 32, pledge: 999, margin: -2, first: ['tug', 'frigate'], mix: { frigate: 3.4, lancer: 3, picket: 1.4 } }, plan);
