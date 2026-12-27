// Does the synthesis off the main thread. In: {id, kind: 'm'|'p'|'s', a, b}. Out: {id, rate, data: [Float32Array...], ms} or {id, error}.
import { renderPiece, renderEffect, drain } from './kit.js';
import { recipe } from './recipes.js';
onmessage = e => {
  const { id, key } = e.data, t = performance.now();
  try { const d = recipe(key), r = drain(key[0] === 's' ? renderEffect(d) : renderPiece(d)); postMessage({ id, rate: r.rate, data: r.data, ms: performance.now() - t }, r.data.map(x => x.buffer)); } catch (err) { postMessage({ id, error: String(err && err.stack || err) }); }
};
