// Every interface sound: does each name the UI uses have an effect, and is each effect instant, clean and audible on a phone?
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { uiEffect } from '../js/audio/index.js'; import { EFFECTS } from '../js/audio/effects.js'; import { TRIM } from '../js/audio/levels.js'; import { renderEffect, drain } from '../js/audio/kit.js';
const dir = new URL('../js/ui/', import.meta.url);
test('every sound name in js/ui has an effect', () => {
  const names = new Set(); for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) { const s = readFileSync(new URL(f, dir), 'utf8'); for (const m of s.matchAll(/(?:\.sound|audio\.ui)\('(\w+)'\)/g)) names.add(m[1]); for (const m of s.matchAll(/(?:\bsend|\bfire)\(\{[^;]*?\}, [^;{}]*?'(\w+)'(?:, [\w.]+)?\)/g)) names.add(m[1]); }
  assert.ok(names.has('tap') && names.has('order') && names.has('buy'), [...names].join()); for (const n of names) assert.ok(uiEffect(n), `no effect for '${n}'`);
});
for (const n of Object.keys(EFFECTS).filter(n => n.startsWith('ui.'))) test(n, () => {
  const { rate, data: [x] } = drain(renderEffect(EFFECTS[n])), g = 10 ** (TRIM['s/' + n] / 20); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v)); pk = Math.max(pk, Math.abs(v)); }
  assert.ok(pk < 1 && pk * g < 0.5, 'peak'); const on = x.findIndex(v => Math.abs(v) > pk * 0.1) / rate; assert.ok(on < 0.005, `onset ${on}`); assert.ok(Math.abs(x[x.length - 1]) < 1e-3 && Math.abs(x[0]) < pk * 0.05, 'ends');
});
