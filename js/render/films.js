import { LOOKS } from './looks.js';
export const LENGTH = { title: 1e9 };
export class Films { constructor(st) { this.st = st; } draw(n, t) { this.st.begin(t); this.st.sh.uBlue.value = 0; this.st.end(LOOKS[n](this.st, t)); } dispose() {} }
