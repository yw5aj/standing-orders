// All player-facing text goes through t(key, vars). Dictionaries are nested objects, one top-level namespace per owner.
import zh from '../i18n/zh.js';
import en from '../i18n/en.js';

const flat = { zh: new Map(), en: new Map() };
const listeners = new Set();
export const missing = new Set();
let lang = 'zh';

function flatten(o, prefix, map) {
  for (const k in o) {
    const v = o[k], key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, map); else map.set(key, v);
  }
}
/** Add or extend dictionaries at runtime: register({zh:{ns:{..}}, en:{ns:{..}}}). Nested or dotted keys both work. */
export function register(d) { for (const l of ['zh', 'en']) if (d && d[l]) flatten(d[l], '', flat[l]); }
register({ zh, en });

export function has(key) { return flat[lang].has(key); }
export function t(key, vars) {
  let s = flat[lang].get(key);
  if (s === undefined) { missing.add(lang + ':' + key); s = flat.en.get(key) ?? flat.zh.get(key) ?? String(key).split('.').pop(); }
  s = String(s);
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k])) : s;
}
export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'zh' ? 'zh' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  for (const f of listeners) f(lang);
}
export function onLang(f) { listeners.add(f); return () => listeners.delete(f); }
export const dict = flat;
