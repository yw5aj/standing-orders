// 24x24 stroke paths, shared by DOM (SVG) and canvas (Path2D). Shape carries the meaning; colour only repeats it.
export const P = {
  // mankind: built
  flagship: 'M12 2l5 8v7l-5 5-5-5v-7zM12 8v8M9 13h6', picket: 'M12 4l7 15-7-4-7 4z', frigate: 'M12 3l7 6v9H5V9zM5 13h14', lancer: 'M12 2v20M8 8l4-6 4 6M8 16h8', tug: 'M7 4h10v7H7zM9 11v4a3 3 0 1 0 6 0v-4',
  // the slow: grown
  mote: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3', bulk: 'M7 4h10l4 8-4 8H7l-4-8zM8 12h8', spine: 'M12 2v20M7 6l5 3 5-3M7 11l5 3 5-3M7 16l5 3 5-3', root: 'M12 3v8M12 11c-6 0-7 4-7 10M12 11c6 0 7 4 7 10M12 11v10',
  // the falling: thrown
  shard: 'M6 5l3 5M12 3v6M18 5l-3 5M5 14l3 5M12 13v8M19 14l-3 5', stone: 'M8 4h8l5 7-4 9H7l-4-9z', needle: 'M12 2l2 14-2 6-2-6zM8 9h8', anchor: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4M12 7v14M5 14c0 4 3 7 7 7s7-3 7-7M8 11h8',
  // standing orders
  fight: 'M5 5l14 14M19 5L5 19M4 15l5 5M20 15l-5 5', back: 'M20 6v12M16 12H4M9 7l-5 5 5 5', hold: 'M4 20h16M7 20V8h10v12M7 12h10', surround: 'M9 20C2 18 2 6 9 4M15 20c7-2 7-14 0-16M12 10v4M10 12h4',
  // acts of the slow
  go: 'M4 12h14M13 6l6 6-6 6', strike: 'M4 5l8 7M4 12h8M4 19l8-7M15 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0', close: 'M4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4', circle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v2',
  screen: 'M4 4v16M9 7a9 9 0 0 1 0 10M14 4a14 14 0 0 1 0 16', ignite: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-4 1-8z', board: 'M6 21V3M6 4h12l-3.500 4L18 12H6',
  star: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12', winch: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 1v7M12 16v7M3 12h5M16 12h5', fling: 'M5 19L19 5M19 5h-8M19 5v8M5 12v7h7', all: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', money: 'M12 3l7 9-7 9-7-9z', power: 'M5 5h14v8l-7 7-7-7z', leave: 'M12 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 10V2M8 6l4-4 4 4', hook: 'M12 2v12a4 4 0 1 1-8 0M12 2l3 3M12 2L9 5',
  pause: 'M8 5v14M16 5v14', prev: 'M14 5l-7 7 7 7', next: 'M10 5l7 7-7 7', closex: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10', plain: 'M12 12h.01',
};
const NS = 'http://www.w3.org/2000/svg';
export function icon(name, size = 24) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.classList.add('ico');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', P[name] || P.plain); s.append(p); return s;
}
const cache = {};
export const path2d = name => (cache[name] ||= new Path2D(P[name] || P.plain));
