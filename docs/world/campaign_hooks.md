# Hooks for the campaign screens (campaign lead -> UI lead). Files: js/ui/campaign.js, campaign_art.js, campaign_hud.js, css/campaign.css
Seen alone, without renderer or sim: tools/campaign.html (`T.S.show('cards', {cards: T.M[2].open, ...})`), `python3 tools/ui_check_campaign.py [cards sign record end choice hud]`.

**index.html**: after app.css `<link rel="stylesheet" href="css/campaign.css">`.
**main.js**
1. `import * as Camp from './campaign.js';`; in `resize()`: `s.setProperty('--vh', this.H + 'px');` (paper is fitted to the turned stage).
2. `startMission(m)`, first line: `if (m === this.missions()[0] && Camp.lampOut()) Camp.newCampaign();` (the lamp burns again; choices and signature are cleared, `progress.done` stays).
3. `cardsOf`: filtering may stay, cards.js filters again. A list with an unsigned `sign:true` card must still open with `?nocards` off; Skip stops at it.
4. `finish()`: for `why === 'cut'` call at once, in the same frame: `Camp.cut(this.screens, () => this.toTitle())`. Delete `cut()`. It hides the HUD, silences the sound, waits 2 s, shows `ending`.
   When the campaign is closed in a mission's `close` cards nothing changes: `screens.show('cards', ...)`.
5. `line(e)`: put `letter: e.kind === 'letter'` in the queue entry; `radio()`: pass it on.
**screens.js**: `import * as Camp from './campaign.js'` and replace the bodies:
`cards(x) { return Camp.cards(this, x); }  epilogue(R) { return Camp.epilogue(this, R); }  ending(x) { return Camp.ending(this, x); }  recordScreen(x) { return Camp.recordScreen(this, x); }`
`card`, `sign`, `record` are then unused (`outside` stays for skirmish). `show()` must set `this.stop = null` BEFORE it builds the screen, as now: cards and ending set `S.stop`.
Title: `if (Camp.lampOut()) { const d = Camp.darkTitle(cv); this.stop = () => d.stop(); } else this.scene(cv, true);` (no 3D title then: it has the lamp in it).
Campaign list: row nine when done: `this.show('recordScreen', { then: () => this.show('campaign') })` on a tap on its 无记录, or as a small button "战绩" in the head.
**hud.js**: `import { numbers, question, stub } from './campaign_hud.js'; import { letterStrip } from './campaign.js';`
1. In place of E.asks: `this.num = numbers()`, `this.num.el` in `.top`; per frame `this.num.el.hidden = !two; if (two) this.num.update(v, this.app.oneWayDays(v));`
2. `this.ask = question(id => s.answer(id))`; `this.ask.el` FIRST child of `.foot`; per frame `this.ask.update(v)`. It serves every `ask` action (m4, m5, m6) and the timed order of m9 (`ask.id === 'order'`, gone when flag `sent` is set).
3. Mission 9 only: `stub()` anywhere in a free corner (62 x 44).
4. `radio(who, text, letter)`: when `letter`, `E.replaceChildren(letterStrip(text))` and `audio.letter({day})`.
5. `zoneAt`: add `.cm-q`.
**Fonts**: rerun tools/build-fonts.py after merging (new characters).
**Progress**: `progress.sign` (41 numbers, the player's own line), `progress.flags.lampOut`.

Not to be "helpful": no label, colour or sound on the slot, on day 3221, on the underline of 无记录.
