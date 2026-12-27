// Colours of the three peoples (same as js/render/palette.js) and of the glass.
export const FCOL = { man: '#ffd9a0', slow: '#7df0d0', fall: '#a79bff', stray: '#c4b8a8', none: '#a08a80' };
export const COL = { paper: '#eef3fb', dim: '#9aa6b8', ink: '#05070c', bad: '#ff8a6a', call: '#c9deff', lamp: '#ff9a5c', rope: '#ffc894' };
export const FONT = '"SO Num","SO Sans",system-ui,-apple-system,"Noto Sans SC","PingFang SC",sans-serif';
export const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
