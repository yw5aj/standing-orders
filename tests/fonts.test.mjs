import test from 'node:test'; import assert from 'node:assert'; import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), have = new Set(JSON.parse(readFileSync(new URL('css/fonts/chars.json', root), 'utf8')));
test('every Chinese character the game can show is in the cut typeface (else rerun tools/build-fonts.py)', () => {
  const miss = new Set(); for (const d of ['js/i18n/', 'js/story/', 'js/ui/']) for (const f of readdirSync(new URL(d, root)).filter(f => f.endsWith('.js'))) for (const c of readFileSync(new URL(d + f, root), 'utf8')) if (/[\u3400-\u9fff]/.test(c) && !have.has(c)) miss.add(c);
  assert.deepEqual([...miss], []);
});
test('and in the letters of the machine (else rerun tools/build-datum.py)', () => {
  const cut = new Set(JSON.parse(readFileSync(new URL('css/fonts/datum.json', root), 'utf8'))), miss = new Set(); for (const d of ['js/i18n/', 'js/story/', 'js/ui/']) for (const f of readdirSync(new URL(d, root)).filter(f => f.endsWith('.js'))) for (const c of readFileSync(new URL(d + f, root), 'utf8')) if (/[\u3400-\u9fff]/.test(c) && !cut.has(c)) miss.add(c);
  assert.deepEqual([...miss], []);
});
