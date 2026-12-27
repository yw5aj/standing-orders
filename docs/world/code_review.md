# Code review, 27 Dec, 13:10 (reading, plus three node scripts of a few seconds)

The tree was being edited during the review: line numbers are those of 13:10. "Run" = seen in a script on the real sim. "Read" = followed twice through the code. "Suspected" = needs a phone.
No browser, phone or GPU was used. Nothing but this file was changed.

## The ten worst

### 1. The ending can be missed, and then never seen again. (Read)
- Where: `js/ui/campaign.js:140` (`wait` = setTimeout), `:137-160`; `js/ui/main.js:135` (`progress.done.m9 = 1` is saved before the ending starts); `js/ui/screens.js:46` (a finished m9 opens only the record table). No `wakeLock` anywhere in js/.
- How: the ending runs for minutes on timers and asks for almost no touch, so the phone dims and locks by itself. Hidden, only the sound stops; the lines go on. A call, another app or a killed page does the same. m9 already counts as done, so its row opens the table and there is no other way back in. `lampOut` is set only at the very end, so a new campaign does not start clean either.
- Player: comes back to a later line or the title. Reopening shows nine rows, no ending.
- Fix: (a) if `progress.done.m9 && !progress.flags.lampOut`, row 9 and the title open `ending`; (b) `wait` counts only while `!document.hidden`, and re-plan the audio on return as the tap path already does (`send(n)`); (c) ask for a screen wake lock during cards, ending and matches, again on every return.

### 2. No choice of the campaign ever reaches a later mission. (Run)
- Where: `js/ui/main.js:85` and `js/ui/session.js:10` pass `carry:{flags}`; `js/sim/index.js` `createGame` does not take `carry`; `js/sim/mission.js:33` reads only `start.flags`. Agreed in docs/world/story_needs.md, UI 3 and 8.
- How: all nine missions created with `carry:{flags:{rest_free:1, ship:1}}`: both flags undefined in every one. The story tests pass because `tests/story_play.mjs:7` merges the flags itself.
- Player: Rest never comes in m6, m7, m8, m9; the ship called in m5 never arrives, the letters stay the "nobody called" ones; Plumb forgets the bargain of m3. Cards do follow the choice, so the text contradicts the mission.
- Fix: in `setupMission`, `flags: {...carried, ...(st.flags || {})}`, with the mission's own `keepFlags` left out of `carried`. Then replay m6 to m9 with the flags on: those branches have never run in the real game.

### 3. Mission 6 cannot be won once the Seventh Boats are dead. (Run)
- Where: `js/story/m6.js`: `hung` needs `standing:['seven','fight']`, `standing` needs the squad alive (`js/sim/mission.js:66`); `ways` needs `hung`; the choice, the hold and the win need `ways`.
- How: the squad can be ordered from the first second. Lost before it has got "fight", nothing more happens. Script: with it, won at 238 s; without it, no question, lost by time at 1000 s.
- Player: up to a quarter of an hour of waves, a hint that points at nobody, then "lost" for no visible reason.
- Fix: `hung` = `any(all(flag hang, standing fight), all(flag hang, dead('seven')))` with its own line, or keep the squad from dying and from moving until `hang`.
- Same shape, smaller: m2 `empty` asks for marit, first or second at the image. If those three die, `third` cannot do it and the mission waits for its limit of 900 s. Add `third`.

### 4. Mission 8 can become impossible without a word. (Stand: run. Torn stars: read)
- Where: `js/story/m8.js` trigger `out` (one step of 3 per tick), start `deny` without `stand`, `winch:false`; `js/sim/stars.js` `stand`, `tear`.
- How: (a) the last stand button appears at 70 % grip, also in missions. It throws all seven stars in one tick, the trigger counts one: script 1000 -> 997, no star left. With the six of the others that gives 979; the goal is under 970. (b) hooks tear a star off at 75, 50 and 25 %. It cannot be pulled in again here. After three, 4 + 6 throws = 970, still not under 970.
- Player: keeps defending until the limit at 720 s, then "lost".
- Fix: `opt.stand:false` for all missions unless a mission wants it (m3 and m9 offer it too); in m8 count `starTorn` like a throw, or count by `mass`.

### 5. Stars can be pulled with no money; the energy goes below zero. (Run)
- Where: `js/sim/commands.js:49`. The money check stands behind `//` on the same line: `// what fell in ... if (pl.money < cost * 100) return no('money', { cost });`
- How: money 0, `canDo` ok, after the order the HUD has -19.
- Player: a negative number, and nothing can be bought until it is paid off. The lever has no price. Bots check for themselves, so only people profit, and balance runs with test players since that edit are doubtful.
- Fix: put the check on its own line; add a test.

### 6. The end of a match is told before its light, and the falling core is never seen. (Run)
- Where: `js/sim/index.js` `step`: `live.size <= 1` finishes in the same tick; the next `step` returns at once because `g.result` is set, so `g.pend` is never delivered.
- How: script: enemy core out at tick 41, result `flung` at tick 41, enemy core still standing in the view, `coreOut` and all `squadLost` in `pend` for ever. The eye can be 8 s of light away.
- Player: on killing the last core nothing happens on the field, then the result screen. No explosion, no sound of it. This also breaks the first rule of the game.
- Fix: remember winner and reason, go on stepping (no new commands) until `coreOut` has reached every eye, then `finish`. Judge "no record" by the tick of the core's fall, not by the later one.

### 7. A match does not survive the page. (Read; how often Android kills it: suspected)
- Where: no save of a running match, no `popstate`, no `beforeunload` in js/. `Session.log` is kept and never used.
- How: hidden, the match pauses correctly. If Android drops the page (20 minutes in another app, camera, a call), or the back gesture from the edge leaves the app, the match is gone. The squad strip and the panning finger are at that same edge.
- Player: comes back to the title; 5 to 12 minutes lost.
- Fix: push one history entry at the start of a match, on `popstate` open the pause menu. On `pagehide` and on hide store seed, setup and `log`; on boot offer "go on" by replaying it (the sim is deterministic; the log needs the exact tick of each command). The history entry alone is a few lines.

### 8. Decisions of lost or repeated missions stick. (Read)
- Where: `js/ui/main.js:132`: `keepFlags` are copied whatever the result, and only those that are set. `js/ui/campaign.js:20` `newCampaign` does not delete `deal_yes, deal_broke, joined, engage, cr_pull, cr_fling`.
- How: call the ship in m5, lose, play again, do not call: `ship` stays 1. Free Rest in m4, replay and let it join: `rest_free` and `joined` are both set.
- Player: letters, cards and ending follow a choice that was taken back. Becomes much more visible once 2 is fixed.
- Fix: only when won; for each `k` of `keepFlags` set it or delete it. In `newCampaign` delete every `keepFlags` of all missions.

### 9. "Our core is losing its grip" while you are winning. (Read)
- Where: `js/sim/stars.js` `pull` sends `gripLow` with 'at' (owner and whoever looks there); `js/ui/main.js:118` shows the toast without asking for the owner; `js/audio/index.js` `case 'gripLow'` plays the alarm at 95 % and sets the heat to 1.
- Player: at 50 and 25 % of the enemy's core, during every successful siege, the text and the alarm say that his own core is failing. `tookBack` has the same fault.
- Fix: in both places `if (e.owner === me)`.

### 10. One bad moment lowers the picture for good. (Read; how often: suspected)
- Where: `js/ui/perf.js:8, 23-24`; `js/ui/main.js:72`; `js/render/index.js:9, 12, 33`.
- How: 3 s under 40 fps sets `auto` to `low`. It is stored in `an.diag`, read at every start, also after an update, and nothing ever raises it. The renderer calls 'auto' high (tier 2) while Perf calls it `med`, so the first step goes from high to low and skips medium. The renderer steps down by itself as well.
- Player: after one hot or busy minute the game looks plain on every later day.
- Fix: one judge only. Start with the tier Perf believes in; step high, med, low; store it with the version and a date and try one step higher at the next launch.

## Smaller

| # | Where | What happens | Fix | Sure |
|---|---|---|---|---|
| 11 | `js/sim/mission.js` act `remove`; `js/sim/light.js:55` | A removed squad has no history, so it stays in view, visible, for 11.5 s and takes orders. m8: every thrown star; also m4 and m6 | On `remove` delete it from every `know.squads` | run |
| 12 | `js/sim/view.js:65`, `js/sim/mission.js:130` | For the first 10 ticks one way and questions are wrong: m2 shows 3 days / 79, then 361 / 8. In the last second of m9 one way is -1, becomes 0 and falls back to the field's own number | Compute once in `setupMission`; use the fallback only without `g.fall` | run (start), read (m9) |
| 13 | `js/ui/campaign.js:103` | `_done` is written on the mission's own card. Second time through m8 in the same visit the telegram's buttons are dead; after a new campaign no telegram is stored | Keep it in a local Set | read |
| 14 | `js/ui/main.js:154`, `js/audio/index.js` `unlock` | Any touch resumes suspended audio: music starts under the pause menu, and a thumb still fighting breaks the two silent seconds of the cut | `unlock` does not resume while paused or in `cut` | read |
| 15 | `js/render/index.js:55`, `js/ui/main.js:140-147` | While the GL context is lost the match runs on over a black field, and nothing is said. `r.lost` is not used | Pause while `r.lost`; after 5 s offer a reload | read; never coming back: suspected |
| 16 | `js/sim/view.js` zones, `js/sim/slow.js` `drop` | A foreign thought that is dropped, or whose owner is out, vanishes at once, faster than light. The same for `players[].ceasefire` and for `me.pulled[].fling` when one's own core loses that star far away | Keep the ended thought until its light has passed | read, small |
| 17 | `sw.js` fetch | If the browser clears the cache but keeps the worker, every file answers with an error, online too | No hit: `fetch(e.request)`; ask for `navigator.storage.persist()` | read; how often: suspected |
| 18 | `js/ui/main.js:140` | Paused, the full 3D picture goes on at full rate | Draw every tenth frame | read |
| 19 | `js/sim/stars.js` `pull` | `hurtBy` gets up to 60 entries a second under hooks and is never cut | Drop those older than 20 s | read, small |
| 20 | `js/ui/main.js:87-97` | Started while hidden (app switched during loading) the match is not paused and stays silent until the next touch | After creating the session: `if (document.hidden) togglePause(true)` | read |

## Before the deploy
- `node tools/build-sw.mjs --check` says STALE: `sw.js` still lists the files of the old game (ox-, sc-, sp- fonts). It must run as the very last step. Without it the new game is never installed for offline use.
- Then test on a phone that has the old game installed: title, update line, tap, new title.

## Checked and found clean
- **Horizon.** `shutAt` is read only by `updateDoor` and `step` (the end after 43 s) and leaves the sim only in the record. The guess, the band, the word "any time", sound and the sky of a match do not depend on it. The HUD keeps width and rhythm of the band from the first "any time" on. m9 says nothing at 3221.6.
- **Determinism.** No Math.random, Date or performance in js/sim, js/bot, js/story. Only + - * / and square roots; loops over ids are loops over whole numbers, so their order is fixed. Cosine is used only for drawing places in the view.
- **Light, otherwise.** Squads, stars, cores, events, orders, rewards, refusals and "can I" go through what the player knows. Exceptions: 6 and 16.
- **Lost touch.** Cancel, lost capture, blur, hide, second finger: every path clears the aim; the check in every frame catches the rest. No gesture is sent by an abort. Holding "last stand" across an app switch does not fire, since the match is paused.
- **Offline list.** The walk of build-sw covers every script, style, font, icon, the audio worker, mark.svg and the 2D fallback. No address outside the site is loaded.
- **Update from the old game.** Same cache prefix `so-`, same worker code, same messages: the old release stays whole until the player taps update, then its cache is deleted. Saved data does not collide: old keys are `so.*`, new ones `an.*`. The old choice of language is not taken over.
- **Storage.** Full or blocked storage and unreadable JSON are caught everywhere. (JSON that is valid but of the wrong shape, such as `setup: null`, would break the setup screen; nothing in the game writes that.)
- **Memory.** Pictures of the past, trails, sparks, buffers, voices, sound sets and the reports have a limit or are cleared at the start of a match. Exception: 19.
- **Missions.** m1, m3, m4, m5, m7 and m9 always reach an end; exceptions are 3 and 4.
