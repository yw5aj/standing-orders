const KEY = 'an.settings', PKEY = 'an.progress';
const sysLang = () => ((typeof navigator !== 'undefined' && navigator.language) || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
const DEF = { lang: null, quality: 'auto', music: 0.6, sfx: 0.8, lefty: false, hints: true, buzz: true, calm: false };
function read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: settings last for this visit */ } }
const own = read(KEY), old = Object.keys(own).length ? {} : read('so.settings'); // the first visit after the game that stood here before: its language, its hand and its volumes are kept
export const settings = { ...DEF, ...Object.fromEntries(['lang', 'lefty', 'music', 'sfx'].filter(k => old[k] !== undefined && old[k] !== null).map(k => [k, old[k]])), ...own };
if (!settings.lang) settings.lang = sysLang();
export function setSetting(k, v) { settings[k] = v; write(KEY, settings); }
export const progress = { done: {}, known: {}, flags: {}, lesson: 0, matches: 0, setup: { me: 'man', foes: ['slow'], level: 2 }, ...read(PKEY) };
export function saveProgress() { write(PKEY, progress); }
