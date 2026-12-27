const KEY = 'so.settings', PKEY = 'so.progress';
const sysLang = () => ((typeof navigator !== 'undefined' && navigator.language) || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
const DEF = { lang: null, units: 'stance', light: true, link: true, fear: true, quality: 'auto', music: 0.6, sfx: 0.8, lefty: false, hints: true };
function read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: settings last for this visit */ } }

export const settings = { ...DEF, ...read(KEY) };
if (!settings.lang) { let old = null; try { old = localStorage.getItem('so.lang'); } catch { /* same */ } settings.lang = old || sysLang(); }
export function setSetting(k, v) { settings[k] = v; write(KEY, settings); }

export const progress = { started: false, done: {}, learned: {}, matches: 0, setup: { me: 'ebb', foe: 'wane', level: 1 }, choices: {}, ...read(PKEY) };
export function saveProgress() { write(PKEY, progress); }
