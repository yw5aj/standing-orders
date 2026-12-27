// The nine battlefields. Same cells as any other map: 0 low (open space), 1 high (the crest), 2 cliff (towers, wrecks), 3 deep (the river of fire).
// `look` is a hint for the renderer: what stands on those cells. The rules never read it.
const LOW = 0, HIGH = 1, CLIFF = 2, DEEP = 3;
export const U = (v) => Math.round(v * 256);
export const P = (x, y, extra) => ({ x: U(x), y: U(y), ...extra });

function sheet(w, h) {
  const t = new Uint8Array(w * h);
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
  const rect = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
  const oval = (cx, cy, rx, ry, v) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = 2 * x + 1 - 2 * cx, dy = 2 * y + 1 - 2 * cy; if (dx * dx * ry * ry + dy * dy * rx * rx <= 4 * rx * rx * ry * ry) set(x, y, v); } };
  const box = (cx, cy, r = 4) => { rect(cx - r, cy - r, cx + r, cy + r, CLIFF); rect(cx - r + 1, cy - r + 1, cx + r - 1, cy + r - 1, LOW); }; // a walled place nobody leaves: the far headquarters of a side that is not in this fight
  const frame = () => { rect(0, 0, w - 1, 0, CLIFF); rect(0, h - 1, w - 1, h - 1, CLIFF); rect(0, 0, 0, h - 1, CLIFF); rect(w - 1, 0, w - 1, h - 1, CLIFF); };
  return { t, set, rect, oval, box, frame };
}
const map = (id, w, h, k, o) => { k.frame(); return { id, w, h, terrain: k.t, wells: [], gates: [], centre: null, relays: [], techSites: [[P(3, 3), P(3, 5)], [P(w - 3, 3), P(w - 3, 5)]], sym: 'none', look: [], ...o }; };

// m1, m8, m9: the gate. The dam stands across the river; the hinge is the low pocket on its south bank.
function gate(id, wide) {
  const w = 80, h = 44, k = sheet(w, h);
  const a = wide ? 15 : 18, b = wide ? 24 : 22;
  k.rect(1, a, 78, b, wide ? DEEP : LOW); if (!wide) k.rect(55, a, 78, b, DEEP);                   // before the gate opens the bed below the dam is dry
  if (wide) { k.rect(10, a, 14, b, LOW); k.rect(29, a, 33, b, LOW); }
  k.oval(33, 34, 7, 4, HIGH); k.rect(29, 39, 38, 40, CLIFF); k.rect(27, 30, 28, 32, CLIFF);      // crest above the bank
  k.oval(26, 9, 6, 4, HIGH); k.rect(20, 5, 22, 7, CLIFF);
  k.rect(52, 1, 54, 42, CLIFF); k.rect(52, a, 54, b, wide ? DEEP : CLIFF);                         // the dam and its mouth
  k.rect(52, 7, 54, 10, LOW); k.rect(52, 34, 54, 37, LOW);                                       // two breaks where towers stood
  if (wide) k.rect(35, b + 1, 38, 42, DEEP);                                                     // m9: a tongue of fire across the south bank
  k.rect(49, b + 1, 53, b + 5, LOW); k.rect(48, b + 5, 51, b + 5, CLIFF); k.rect(49, b + 1, 49, b + 1, CLIFF); // the hinge, open to the west
  k.box(73, 38, 4);
  return map(id, w, h, k, { starts: [P(7, 32), P(73, 38)], wells: [P(6, 38, { main: 0 })], relays: [], hinge: P(51.5, b + 3),
    look: [{ kind: 'dam', x0: 52, y0: 1, x1: 54, y1: 42 }, { kind: 'gate', x: 53, y: (a + b) / 2 }, { kind: 'wreck', x: 28, y: 31 }] });
}
// m8: the same place from the other side. Nothing has moved except the attackers.
function gateEast() {
  const m = gate('gateEast', false), river = (x0, x1) => { for (let y = 18; y <= 22; y++) for (let x = x0; x <= x1; x++) m.terrain[y * m.w + x] = DEEP; }, i = (x, y) => y * m.w + x;
  river(1, 13); river(18, 32); river(37, 54);
  for (let y = 33; y < 43; y++) for (let x = 68; x < 79; x++) m.terrain[i(x, y)] = LOW;
  for (let y = 28; y <= 36; y++) for (let x = 2; x <= 11; x++) if (y === 28 || y === 36 || x === 2 || x === 11) m.terrain[i(x, y)] = CLIFF;
  m.starts = [P(70, 28), P(7, 32)]; m.wells = [P(64, 20), P(64, 37)];
  return m;
}
// m2: along the dam, seen by the Reef. The river behind (east), the human fleet from the west.
function crown() {
  const w = 76, h = 44, k = sheet(w, h);
  k.rect(52, 1, 57, 42, DEEP); k.rect(52, 19, 57, 24, LOW);
  k.rect(43, 13, 45, 15, CLIFF); k.rect(43, 29, 45, 31, CLIFF);                                  // dead towers between the living ones
  k.oval(41, 8, 5, 4, HIGH); k.oval(41, 36, 5, 4, HIGH);
  k.rect(18, 20, 20, 24, CLIFF); k.rect(26, 11, 27, 14, CLIFF); k.rect(26, 30, 27, 33, CLIFF);
  k.box(6, 38, 4);
  return map('crown', w, h, k, { starts: [P(60, 22), P(6, 38)], wells: [P(41, 22), P(41, 8), P(41, 36)],
    look: [{ kind: 'dam', x0: 43, y0: 1, x1: 45, y1: 42 }, { kind: 'wreck', x: 19, y: 22 }] });
}
// m3: open swell with four beacons, each further out than the rope is long at ebb
function swell() {
  const w = 84, h = 44, k = sheet(w, h);
  k.rect(24, 19, 27, 25, CLIFF); k.rect(46, 1, 48, 6, CLIFF); k.rect(46, 37, 48, 42, CLIFF); k.rect(46, 18, 48, 25, CLIFF);
  k.oval(36, 10, 5, 4, HIGH); k.oval(62, 33, 5, 4, HIGH);
  k.rect(1, 1, 80, 3, DEEP); k.rect(30, 40, 78, 42, DEEP);
  k.box(79, 6, 4);
  return map('swell', w, h, k, { starts: [P(8, 22), P(79, 6)], wells: [P(34, 9), P(36, 34), P(57, 12), P(61, 33), P(69, 22)], look: [{ kind: 'dam', x0: 46, y0: 1, x1: 48, y1: 42 }, { kind: 'sleepers', x: 8, y: 22, r: 6 }] });
}
// m4: the curved wall. Two anchor towers with a road between them, and a patrol that keeps time on it.
function wall() {
  const w = 80, h = 46, k = sheet(w, h);
  k.rect(54, 1, 57, 44, CLIFF); k.rect(58, 1, 63, 44, DEEP);
  k.rect(44, 4, 53, 41, LOW); k.rect(38, 14, 40, 17, CLIFF); k.rect(38, 28, 40, 31, CLIFF);
  k.oval(26, 23, 6, 4, HIGH); k.rect(24, 6, 26, 9, CLIFF); k.rect(24, 36, 26, 39, CLIFF);
  k.box(73, 23, 4);
  return map('wall', w, h, k, { starts: [P(8, 23), P(73, 23)], wells: [P(6, 14, { main: 0 }), P(18, 10), P(18, 36), P(50, 10), P(50, 36)],
    look: [{ kind: 'dam', x0: 54, y0: 1, x1: 57, y1: 44 }] });
}
// m5: the disc. The dwarf in the middle, a fast inner lane behind a ring of wrecks, the towers facing outwards.
function disc() {
  const w = 76, h = 50, k = sheet(w, h);
  k.oval(38, 25, 14, 12, CLIFF); k.oval(38, 25, 12, 10, LOW); k.oval(38, 25, 5, 5, CLIFF); k.oval(38, 25, 4, 4, DEEP);
  k.rect(36, 34, 40, 38, LOW); k.rect(36, 12, 40, 16, LOW); k.rect(49, 23, 53, 27, LOW);          // gaps south, north, east; none to the west
  k.oval(65, 25, 6, 6, HIGH); k.box(70, 6, 4);
  k.rect(16, 11, 18, 14, CLIFF); k.rect(16, 36, 18, 39, CLIFF);
  // the inner lane turns: with you from the south gap to the east one, against you on the way back
  const flow = { x: new Int8Array(w * h), y: new Int8Array(w * h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = 2 * x + 1 - 76, dy = 2 * y + 1 - 50, r2 = dx * dx + dy * dy, r = Math.sqrt(r2);
    if (k.t[y * w + x] !== CLIFF && r2 > 100 && dx * dx * 100 + dy * dy * 144 < 4 * 14400) { flow.x[y * w + x] = Math.round(dy * 14 / r); flow.y[y * w + x] = Math.round(-dx * 14 / r); }
  }
  return map('disc', w, h, k, { starts: [P(7, 25), P(70, 6)], wells: [P(30, 42), P(38, 6), P(66, 25)], flow, look: [{ kind: 'dwarf', x: 38, y: 25, r: 5 }] });
}
// m6: the city. The wheat in the middle, five docks around it, one mouth to the north-east.
function city() {
  const w = 72, h = 44, k = sheet(w, h);
  k.oval(34, 23, 9, 6, HIGH);                                                                     // the field
  for (const [x, y] of [[20, 10], [20, 33], [47, 34], [50, 12], [34, 6]]) k.rect(x - 1, y - 1, x + 2, y, CLIFF);
  k.rect(9, 19, 12, 21, CLIFF); k.rect(9, 26, 12, 28, CLIFF);
  k.rect(58, 1, 59, 17, CLIFF); k.rect(58, 25, 59, 42, CLIFF);                                    // harbour wall, the mouth between
  k.box(66, 38, 4);
  return map('city', w, h, k, { starts: [P(6, 23), P(66, 38)], look: [{ kind: 'wheat', x: 34, y: 23, r: 8 }, { kind: 'city', x: 34, y: 22, r: 22 }, { kind: 'gate', x: 58.5, y: 21 }] });
}
// m7: three lanes of fire, each faster than the last; the sleepers lie on the islands between them
function lanes() {
  const w = 84, h = 46, k = sheet(w, h);
  k.rect(20, 1, 24, 44, DEEP); k.rect(40, 1, 45, 44, DEEP); k.rect(62, 1, 68, 44, DEEP);
  k.oval(32, 10, 4, 3, HIGH); k.oval(53, 35, 4, 4, HIGH); k.rect(30, 24, 33, 26, CLIFF); k.rect(52, 20, 54, 23, CLIFF);
  k.box(78, 6, 4);
  return map('lanes', w, h, k, { starts: [P(8, 23), P(78, 6)], look: [{ kind: 'sleepers', x: 32, y: 34, r: 3 }, { kind: 'sleepers', x: 53, y: 12, r: 3 }, { kind: 'sleepers', x: 75, y: 34, r: 3 }] });
}
export const MAPS = { gate: gate('gate', false), crown: crown(), swell: swell(), wall: wall(), disc: disc(), city: city(), lanes: lanes(), gateEast: gateEast(), gateWide: gate('gateWide', true) };
