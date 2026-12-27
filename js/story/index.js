import { missions, withGoals } from './missions.js';
import zh from './text.zh.js';
import en from './text.en.js';
export const i18n = { zh: withGoals(zh), en: withGoals(en) };
import { outside } from './outside.js';
export { missions, outside };
export default missions;
