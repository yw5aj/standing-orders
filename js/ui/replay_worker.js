// The lead of a replay, off the page's own thread. One message in (the demo), then a chunk every 15 s of play.
import { Lead, SNAP } from './replay.js';
onmessage = e => { const L = new Lead(e.data); while (!L.done) postMessage(L.run(SNAP)); };
