// Writes js/ui/version.js and the release list in sw.js. Run last, before every deploy: node tools/build-sw.mjs
// node tools/build-sw.mjs --check   says whether the list still matches the files (exit code 1 if not) and writes nothing.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url)), sha = b => createHash('sha256').update(b).digest('hex');
const files = ['index.html', 'manifest.webmanifest'];
const walk = d => { for (const n of readdirSync(root + d).sort()) { const p = d + '/' + n; if (statSync(root + p).isDirectory()) walk(p); else if (/\.(js|css|svg|png|json|glsl|woff2|bin|webp|ogg)$/.test(n)) files.push(p); } };
for (const d of ['assets/sfx', 'css', 'icons', 'js', 'vendor']) walk(d);
const V = 'js/ui/version.js', all = createHash('sha256'); for (const f of files) if (f !== V) all.update(f + sha(readFileSync(root + f)));
const version = all.digest('hex').slice(0, 10);
if (process.argv.includes('--check')) { const ok = readFileSync(root + V, 'utf8').includes(`'${version}'`) && readFileSync(root + 'sw.js', 'utf8').includes(`VERSION = '${version}'`); console.log(ok ? 'release list is current: ' + version : 'release list is STALE: run node tools/build-sw.mjs'); process.exit(ok ? 0 : 1); }
writeFileSync(root + V, `export const VERSION = '${version}';\n`);
const list = Object.fromEntries(files.map(f => [f, sha(readFileSync(root + f)).slice(0, 16)]));
const sw = readFileSync(root + 'sw.js', 'utf8'); writeFileSync(root + 'sw.js', sw.replace(/\/\*BEGIN\*\/[\s\S]*?\/\*END\*\//, () => `/*BEGIN*/\nconst VERSION = '${version}', FILES = ${JSON.stringify(list, null, 1)};\n/*END*/`));
console.log(version, files.length, 'files', Math.round(files.reduce((a, f) => a + statSync(root + f).size, 0) / 1024) + ' kB');
