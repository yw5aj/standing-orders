# What js/story needs (story lead, 27 Dec). Rules first, then UI, then sound
Story writes missions as in CONTRACT v2 section 7. Conditions and actions kept from the old mission.js: all of `at flag fired since any all not dead wiped fewer area hp money event timer`, function conditions `(api) => bool`, function actions `(api) => ACTION | [ACTION]`, `say ask flag goal timer timerOff spawn order command remove give hurt heal kill ai reveal win`, trigger fields `delay repeat times until`. Units in cells x 256, ticks.

## Rules
1. **ring** `do:{ring:{id, x, y, speed (units per tick, default LIGHT), max}}`: one circle of light, nothing to do with squads. `view.rings:[{id,x,y,r,max}]`. Condition `ringPast:[id, tag]` (it has reached that squad) and `ringPast:[id, x, y]`. Missions 1 (stop order), 7 (cease-fire), 9 (the timed order: 30 s to the rim).
2. **api** in functions: `tick, flags, alive(tag), near(tag,x,y,r), anyNear(p,x,y,r), dist(tag,tag), star(tag) -> {x,y,st,by,prog}, pulled(p), sum(), money(p)`. Positions are those of now; a mission point drifts with the field unless `fixed`.
3. **stars** `start.stars:[{kind, x, y, tag, p?}]` instead of the map's; p = already pulled in. `star:{tag, ...}` action to add or remove one.
4. **pulls by order**: `order:{tag, type:'winch', star:TAG_OF_STAR}` (a tag may stand wherever an id does), also for `passive` players; it costs them nothing.
5. **command:{p, type:'ceasefire', on}** and `start.players[p].ceasefire`.
6. **lend** `do:{lend:{tag, p}}` / `{lend:{tag, p:-1}}`: player p gives that squad its orders for a while, by its own hand (mission 7).
7. **stones** `do:{throw:{p, unit, x0, y0, x, y, ticks, land:false}}`: something of the Falling in flight that lands at x,y after `ticks`, hits within THROW.r and leaves nothing (`land:true` = the squad stays). Seen in view.flying with tx, ty when `known:true`.
8. **then** condition `standing:[tag, 'fight']`: that squad carries that standing order (as arrived).
9. `keep:true` on a squad: never moves by itself. `spare:true`: nobody aims at it.
10. `clock` in start (day of the campaign, tenths): `view.day`, `oneWay`, `asks` from fall.js. `end:tick` for mission 9 (cut).
11. `do:{win:p, reason}`; `result.reason:'mission'`, `result.why` = my word.

## UI
1. Card kinds in `open` and `close`: `{text, scene}` as before; `{kind:'report', day, oneWay}` (the daily report); `{kind:'letter', text, day}`; `{kind:'table', text}`; `{kind:'ledger', page:n}` (rows from story.ledger, the player's pencil line if the flag `signed` is set; zoom by tap); `{if:flag}` / `{ifNot:flag}` on any card; `{ask:{id, options}}` = choose on a card; `{sign:true}` = the long press on the ledger.
2. Two numbers on the HUD from mission 2 (`hud:['numbers']`).
3. Flags that outlive a mission: mission.keepFlags = [names]; they come back as `start.flags` of the next ones and in cards.
4. Mission 9: `result.why === 'cut'` = hard black for 2 s, all sound off in the same frame, then `story.outside` (a list of `{log, if}` lines), the record table, the last choice.
5. Fields on a mission beyond the grammar: `hud` (what shows), `hide`, `labels` (tag -> name), `foe`, `wonKey:[{if, key}]` (another result line), `goals[].from` (hidden until that flag), `goals[].count:{flag, of}`, `bigWin` (m8: the one big 胜 with cheers), `noRecord` (m9), `ending:'outside'` (js/story/outside.js, exported by index.js), ledger card `edge:true` (m6: the timetable under it).
6. Radio lines without `who` are hints (`kind:'caption'`, `vars.point` = 'squad:TAG' | 'star:ID' | 'tag:TAG' | 'pulled') or letters (`kind:'letter'`: paper, no speaker).
7. Flags the UI shows: `sum` (m8, the big number, in hundred millions: 1000 in Chinese, 100.0 in English), `stones` of 22 (m7), `departing` 1 | 2 and `restGone` (m9: readings 正在离开), `slot` (m9: the empty place 22:31; the ring leaves by itself), `rimFalls` (m1).
8. A mission's own `keepFlags` are never given back to itself when it is played again; only earlier missions' flags go into `start.flags`.

## Sound (calls belong to the UI, see the head of js/audio/index.js)
`{kind:'report'}` -> `audio.report({day, outside:false})`; `{kind:'letter'}` -> `audio.letter({day})`; the ending -> `audio.outside()`, and the log lines follow the times of the plan it returns; `audio.cue('crossings')` with the record table after mission 9, `audio.cue('lamp')` or `audio.cue('dark')` for the last choice.
Three voices of one motif: Largo's lines as one chord, Plumb's as thrown notes; `say.who` (`largo`, `rest`, `plumb`) is the key.

## Hints that point at a place (27 Dec, after the touch test of m2 to m4)
`vars.to` / `vars.point` may be `at:X,Y` in world units (kit.js `spot(x, y)`), beside `squad:TAG` and `star:ID`. `place()` in js/ui/teach.js does not know `at:` yet: without it the hint shows its words but no ghost finger. Used in m2 (the image, the berth) and m4 (the roots).
`why: 'cut'` belongs to m9 alone; m4 now says `parted`.
