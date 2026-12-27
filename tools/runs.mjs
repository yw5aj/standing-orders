// Many matches: node tools/runs.mjs man,man normal,greed 40 [map]
import { playMatch, clock } from './match.mjs';
const [, , F = 'man,man', ST = 'normal,normal', N = '20', map] = process.argv, f = F.split(','), st = ST.split(',');
const med = (a, q = 0.5) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * q)] || 0, R = [], bad = { sum: 0, door: 0, n: 0 }, t0 = Date.now();
for (let i = 0; i < +N; i++) {
  const flip = f.length === 2 && i % 2, A = flip ? [1, 0] : f.map((_, k) => k), w60 = [], low = [0, 0, 0]; let o60 = 0;
  const g = playMatch({ f: A.map((k) => f[k]), styles: A.map((k) => st[k % st.length]), seed: i + 1, map, onTick: (g) => {
    if (g.tick === 1200) o60 = Math.min(...g.players.map((q) => q.orders));
    if (g.tick % 50 === 0) for (const pl of g.players) if (!pl.gone) { const q = pl.guess, m = g.rec.sum.length ? g.rec.sum[g.rec.sum.length - 1][1] : g.base; bad.n++; if (m < q.lo || m > q.hi) bad.sum++; if (g.shutAt && (g.shutAt < q.a - 2 && 0)) bad.door++; }
    if (g.tick === 1200 || g.tick === 6000) w60.push((g.players[0].guess.b - g.players[0].guess.a) / 20);
    if (g.tick % 200 === 0 && g.tick > 1200) { const p = g.rec.power[g.rec.power.length - 1]; g.players.forEach((q, k) => { const o = Math.max(...g.players.filter((z) => z !== q).map((z) => p[z.i + 1])); if (p[k + 1] < 0.65 * o) low[k] = 1; }); }
  } });
  const r = g.result; R.push({ who: r.winner < 0 ? -1 : A[r.winner], app: r.apparent < 0 ? -1 : A[r.apparent], late: r.reason === 'noRecord', end: g.tick / 20, door: g.shutAt / 20, first: r.record.firstShot / 20, o60, w60, mass: A.map((_, k) => { const p = A.indexOf(k); return r.record.pulls.filter((q) => q.p === p && q.kind === 'in').reduce((a, q) => a + q.mass, 0); }), back: r.winner >= 0 && low[r.winner], hooks: r.record.hooks, flings: r.record.flings });
}
const iv = (n) => { const N = R.length, z = 1.96, q = n / N, d = 1 + z * z / N, c = q + z * z / 2 / N, w = z * Math.sqrt(q * (1 - q) / N + z * z / 4 / N / N); return `${Math.round(100 * q)}% [${Math.round(100 * (c - w) / d)}-${Math.round(100 * (c + w) / d)}]`; }, pc = (n, d = R.length) => Math.round(100 * n / Math.max(1, d)) + '%', won = R.filter((r) => r.who >= 0);
console.log(`${F} ${ST} ${map || ''} n=${N} | wins ${f.map((_, k) => iv(R.filter((r) => r.who === k).length))} noRecord ${iv(R.filter((r) => r.late).length)} (apparent ${f.map((_, k) => R.filter((r) => r.late && r.app === k).length)}) | end ${clock(med(R.map((r) => r.end)) * 20)} [${clock(med(R.map((r) => r.end), 0.1) * 20)} ${clock(med(R.map((r) => r.end), 0.9) * 20)}] | first shot ${Math.round(med(R.map((r) => r.first)))}s | orders<60 ${med(R.map((r) => r.o60))} | mass ${f.map((_, k) => med(R.map((r) => r.mass[k])))} | band@1m ${Math.round(med(R.map((r) => r.w60[0])))}s @5m ${Math.round(med(R.map((r) => r.w60[1] || 0)))}s | comeback ${pc(won.filter((r) => r.back).length, won.length)} | hooks ${med(R.map((r) => r.hooks))} | sum outside ${bad.sum}/${bad.n} | ${Math.round((Date.now() - t0) / N)}ms`);
