// ONE BODY: the whole army in one group; goes home to help, attacks when stronger.
import { Skills } from '../skills.js';
export default class extends Skills { constructor(o) { super(o); this.name = 'onebody'; } fight(v) { this.body(v, 0); } }
