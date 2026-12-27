// Renders the score and effects to float WAV in Node and times them.  node tools/audio_render.mjs OUTDIR [substring]
import { writeFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
import { renderPiece, renderEffect, drain, clearCache } from '../js/audio/kit.js';
import { recipe, allKeys } from '../js/audio/recipes.js';
const decode = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', new URL(`../assets/sfx/${f}.ogg`, import.meta.url).pathname, '-ac', '1', '-ar', '24000', '-f', 'f32le', '-'], { maxBuffer: 1 << 26 }); return { rate: 24000, data: [new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))] }; };
const [out = '/tmp/audio_out', sub = ''] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const T = {};
for (const k of allKeys()) {
  if (!k.includes(sub)) continue; const d = recipe(k), t = performance.now(), r = d.file ? decode(d.file) : drain(k[0] === 's' ? renderEffect(d) : renderPiece(d)), ms = performance.now() - t; T[k] = ms;
  const c = r.data.length, n = r.data[0].length, b = Buffer.alloc(44 + n * c * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(r.rate, 24); b.writeUInt32LE(r.rate * c * 4, 28); b.writeUInt16LE(c * 4, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * c * 4, 40);
  const f = new Float32Array(b.buffer, b.byteOffset + 44, n * c); let bad = 0; for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { const v = r.data[j][i]; if (!Number.isFinite(v)) bad++; f[i * c + j] = v; } if (bad) console.log('NOT FINITE', k, bad); writeFileSync(`${out}/${k.replace(/\//g, '__')}.wav`, b);
}
const g = {}; for (const [k, v] of Object.entries(T)) { const q = k[0] === 'm' ? k.split('/').slice(0, 2).join('/') : k[0] === 'p' ? k : 's/' + k.slice(2).split('.')[0].split('~')[0]; g[q] = (g[q] || 0) + v; }
console.log('ms:', Object.entries(g).filter(([, v]) => v > 40).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')); console.log('total', Object.values(T).reduce((a, b) => a + b, 0).toFixed(0), 'ms for', Object.keys(T).length);
