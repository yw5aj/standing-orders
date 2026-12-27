import { icon } from './icons.js';
/** h('button.cls', {on, attrs}, ...children) */
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'); const e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (props) for (const k in props) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k === 'on') for (const ev in v) e.addEventListener(ev, v[ev]); else if (k === 'data') Object.assign(e.dataset, v); else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : String(c)); return e;
}
export { icon };
/** Set text only when it changed, so the HUD costs nothing while nothing happens. */
export function txt(e, s) { s = String(s); if (e._t !== s) { e._t = s; e.textContent = s; } }
export function cls(e, name, on) { on = !!on; const k = '_c' + name; if (e[k] !== on) { e[k] = on; e.classList.toggle(name, on); } }
export function sty(e, k, v) { const n = '_s' + k; if (e[n] !== v) { e[n] = v; e.style.setProperty(k, v); } }
