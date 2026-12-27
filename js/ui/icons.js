// 24x24 stroke paths, shared by DOM (SVG) and canvas (Path2D). Shape carries the meaning; colour only repeats it.
export const P = {
  play: 'M8 5l11 7-11 7z', skip: 'M5 5l9 7-9 7zM18 5v14', film: 'M3 8h12v10H3zM15 12l6-4v10l-6-4M5 5h3M10 5h3', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  heavy: 'M5 5h14v8l-7 7-7-7z', ranged: 'M3 12h12M15 7l6 5-6 5zM6 8v8', fast: 'M4 6l6 6-6 6M12 6l6 6-6 6',
  caster: 'M12 12a2 2 0 1 1 2 2 4.5 4.5 0 1 1 2.5-6.500A8 8 0 1 0 19 16', siege: 'M4 20v-7a8 8 0 0 1 16 0v7M9 20v-6a3 3 0 0 1 6 0v6', scout: 'M2.5 12c5-7 14-7 19 0-5 7-14 7-19 0zM12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
  hold: 'M4 20h16M7 20V8h10v12M7 12h10', skirmish: 'M8 4L4 8l4 4M4 8h13M16 12l4 4-4 4M20 16H7', preserve: 'M20 5v14M16 12H4M9 7l-5 5 5 5',
  retreat: 'M12 6l-6 6 6 6M19 6l-6 6 6 6', strike: 'M3 3c5 1 8 4 9 9M8 2c4 2 6 5 6 10M2 8c4 0 7 2 9 6M14.500 13.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  army: 'M5 5h14v8l-7 7-7-7z', expand: 'M12 4v16M4 12h16M4 4h4M4 4v4M20 4h-4M20 4v4M4 20h4M4 20v-4M20 20h-4M20 20v-4', tech: 'M12 3l8 5v8l-8 5-8-5V8zM12 3v18M4 8l16 8M20 8L4 16',
  build: 'M4 7h16M4 12h16M4 17h9M18 15v6M15 18h6', pause: 'M8 5v14M16 5v14', back: 'M14 5l-7 7 7 7', slow: 'M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9',
  steady: 'M4 14h16M4 18h16M8 14V7M12 14V4M16 14V7', undo: 'M4 9h10a5 5 0 0 1 0 10H8M8 5L4 9l4 4', tide: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12M12 12l3.500-3M12 2v1.500M12 20.500V22M2 12h1.500M20.500 12H22',
  plus: 'M12 5v14M5 12h14', burn: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-4 1-8z', sling: 'M4 19L20 5M20 5h-6M20 5v6M4 13a6 6 0 0 0 6 6', overload: 'M13 2L6 13h5l-1 9 8-12h-5z',
  sacrifice: 'M12 3v18M7 8h10M4 21h16', fallback: 'M4 20h16M12 4v12M7 11l5 5 5-5', cut: 'M3 12h6M15 12h6M9 7l6 10', drop: 'M4 5h16l-3 6H7zM12 13v8M9 18l3 3 3-3', pickup: 'M4 19h16l-3-6H7zM12 11V3M9 6l3-3 3 3',
  lumen: 'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19', flag: 'M6 21V3M6 4h12l-3.500 4L18 12H6', well: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4', relay: 'M12 21V10M8 21h8M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4M6 12a7 7 0 0 1 0-9M18 12a7 7 0 0 0 0-9', target: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 1v6M12 17v6M1 12h6M17 12h6',
  up: 'M12 20V5M6 11l6-6 6 6', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10', gate: 'M5 3v18M19 3v18M5 8h14M5 16h14M12 8v8', ability: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
};
const NS = 'http://www.w3.org/2000/svg';
export function icon(name, size = 24) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.classList.add('ico');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', P[name] || P.ability); s.append(p); return s;
}
const cache = {};
export const path2d = name => (cache[name] ||= new Path2D(P[name] || P.ability));
