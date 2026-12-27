# Leaks, cheats, crashes: hostile review (27 Dec, code as of 11:47)
Worst first. **[ran]** = shown with a small Node script against the real sim. **[read]** = from the code only; nothing here was tried in a browser. Line numbers will drift; the function name is given too. Balance was not measured.

## Fix before anybody plays
**1. `me.sooner` tells that the door has closed. HIGH [ran]**
`js/sim/stars.js:55, 62` (starIn, throwOut) -> `view.js:64` -> `js/ui/hud.js:105` (sumCard).
It is computed from the true `g.prog` and the hidden base. After the door `FULL - prog` is negative, so pulling a star makes "you made it earlier by" go DOWN: 0 -> -20 ticks for one heavy star. Before the door its jump gives the true time left: with 600 s left it allows 560-639 s, the honest band said 457-630 s.
Fix: keep the true value only in `rec.pulls`; add to `pl.sooner` a value from `pl.guess` (its `at` and `mass`), never below 0.

**2. Milliseconds passed to the renderer as seconds: already repaired in `js/ui/main.js:134` while this was being written.** It had made quality `auto` step down on every phone. Check once in a browser that the tier now stays.

**3. The sky and the day give a false closing at 8:14. HIGH [read]**
`js/sim/index.js:16` (DAY0 = 29500), `js/render/battle.js:16` (blueOf), `hud.js` band (`E.now`).
Every skirmish passes "day 3221" at 7:33 and "day 3247", the end of the fall, at 8:15. `blueOf` rises steeply up to 8:14 and then stands still. It has nothing to do with this match's door, yet it looks like it, close to the 8:30 median length.
Fix: start the skirmish day so early that the latest end (about 13:45, later still if a side is flung out) is well before day 3221: `DAY0 <= 27000`.

**4. The Slow gets free army by losing it. HIGH [ran: cap use 380 -> 100 after cutting three squads]**
`js/sim/core.js:83` (costOf) counts only `s.p === p`; `squads.js:9` (foes): strays never shoot the Slow and the Slow never shoots them. Leave squads beside the middle stars, let them go stray, buy a new army under the same cap: permanent guards that shoot only the rival.
Fix: count strays with `from === p` in costOf until they die. Second step if needed: strays also shoot the Slow.

**5. Flinging everything at once wins from home. HIGH [ran]**
`commands.js:44` has no limit on stars being flung; `stars.js:70` takes 12 grip per mass. At 9:10 a core with grip 604 fell to one volley of 48 mass, for 480 energy, with no squad near it. Hoard, then shoot: no counter exists.
Fix: one star in the fling at a time per side (`pl.pulled.some(z => z.at)` -> busy). If still too strong, cap the grip one side's stars can take at 25 % of the maximum.

**6. A squad of the Falling can sit out a fight in the air. HIGH for bots and scripts [ran]; the UI cannot aim it**
`commands.js:58` has no lower speed limit: `vx = vy = 0, ticks = 240` is legal. The squad is untouchable for 12 s, lands on the same spot with a full blast (a frigate squad at 760 hp was dead at the end), rests 2 s, repeats.
Fix: refuse a mean speed below about 0.7 x `THROW.min`.

**7. Holding the core throws an error where there is no sum. HIGH [ran: laterBy(null)]**
`js/ui/overlay.js:124` calls `laterBy(v.sum, ...)`; `v.sum` is null when the door is off (campaign, lesson 1). With one star pulled in, holding the own core throws every frame, so overlay and HUD stop until the finger lifts.
Fix: `laterBy` returns 0 without a sum, and the "later" line is left out.

## Knowing more than light has brought
**8. The death of a far squad of yours shows at once. HIGH [ran]**
The squad is still in `view.squads`, yet in the same moment:
- `me.power` (350 -> 270) and `me.used` fall; the HUD prints power (`hud.js:41`).
- its circle leaves `view.sight` (`view.js:72`), drawn on the minimap (`hud.js:74`).
- for the Slow, `eye` (the mean of all squads) jumps.
- an order sent to it vanishes at once (`light.js:83`): send a move; if the ring disappears, it is dead.

Fix: compute power, used and sight from the squads as seen; keep a flight to a dead squad until its light would have arrived.

**9. Far away things told or paid at once. MEDIUM [ran for the first, read for the rest]**
- `stars.js:103` reward for a core flung out: paid and told in the same tick; in a three-way test the `coreOut` light came 129 ticks later.
- `stars.js:24, 28` `rejected` from a squad that has just reached a far star.
- `stars.js:27, 29, 39` the money changes at the true moment, the event comes later.
- `light.js:87` `orderHere` (with a sound and a mark) at the true arrival, with the true position.
- `me.lines.used` drops the moment a far rope guard dies.

Fix: send these through `emit(..., 'at')` and pay when the event is delivered.

**10. `canDo` answers from the truth. MEDIUM [read]**
`commands.js:26` a squad cut off by the Slow is `notYours` before the news arrives; `:39, :40` `busy` and the price tell whether the rope is still yours; `:54` the circle finds only living squads; `:18` guardFor skips the dead.
Fix: decide from what is known (know.squads, know.seen); let the order fail on arrival.

**11. The shown band moves with things not yet seen. MEDIUM [read]**
`view.js:23` uses the true `w.by === pl.i`: a rope taken over out of sight widens the band at once. Use `m.by`. Also `light.js:62` sets one global `g.fresh`, so a rival's news recomputes everybody's guess off the 10-tick beat. Make it `pl.fresh`.

**12. Ids count what rivals do. MEDIUM for bots [read]**
`g.seq` is shared by squads, orders, lamps and bursts. The gap between two of your own order ids is the number of things others did meanwhile. `index.js:59` also uses `g.seq % 5` for the place where a new squad appears, so a player can see it.
Fix: one counter per side, for example `id = 100 + 4 * n + p`, and a counter of its own for the spawn place.

**13. Orders of the player drawn to true positions. LOW [read]**
`view.js:92` `x1, y1, t1`, and `eta`, `order`, `star`, `cutIn` of own squads (`view.js:83`) are the present state, not the aged one. The 3D view already prefers the seen squad. Use the seen position, and record order state in the history.

## The band after zero
**14. The text stands still, the picture does not. MEDIUM [read]**
`hud.js` band: at `etaLo = 0` the words are right ("any time"), but the glowing patch goes on shrinking until `etaHi = 0`, when it is a stub that breathes fast. At that point the door is certainly closed. `pullInfo` (`view.js:99`) and `laterBy` run to 0:00 in the same way.
Fix: once `etaLo` is 0, keep the last drawn width and rhythm; replace the "sooner" and "later" lines by "any time".

## Faster than light
**15. Changing flagship is instant over any distance. HIGH for this owner, who asked for light to matter [ran: 60 ticks for a way light needs 110]**
`commands.js:52, 75`: 3 s flat. Hop to a far scout, see everything fresh, give near orders, hop back.
Fix: `FLAG.board + delay(eye, target)`, in both places.

**16. The Slow commands across the map without delay. HIGH, same reason [ran: 5 ticks where light from the eye needs 97]**
`slow.js:4, 7`: only the size of the circle counts, not where it lies. One small circle per squad, anywhere, is the fastest control in the game.
Fix: `t1 = t0 + max(2r, distance(eye, centre) + r) / LIGHT`, and the same number in canDo, `willDelay` and the finger's label. This changes balance: the rules lead must decide.

## Rules a cynic would use
**17. Hooks: the first three block the rest. MEDIUM [ran]**
`stars.js:82-90`: a squad whose hook has been cut stays in `c.hooks`. Three squads under fire held all three slots while an untouched fourth, standing there for 20 s, never got one. The defender only has to keep scratching the first three; in a three-way a third side can block slots on purpose.
Fix: remove the hook when it is cut and let that squad wait 3 s.

**18. Letting go to escape being flung out. MEDIUM [read]**
`stars.js:93-94`: the 20 s run on under hooks, and "left" ranks above "flung". From 5:00 a loser with more than 20 s of grip always presses it. In a three-way he also picks the moment his mass leaves, which is kingmaking.
Fix: the countdown stands still while a hook is on. Starting and stopping is free and seen by everybody: add 10 s before it can be started again.

**19. A truce is allowed in a skirmish. LOW today, bots never ask for it [ran: canDo ok]**
`commands.js:47`. The design says there is none. Fix: `M ? ok : off`.

**20. Fling, then take it back, costs nothing. LOW [read]**
`commands.js:71` refunds everything, while everybody sees the start. A free bluff, repeated without end. Fix: refund half.

No endless loop of winch and fling was found: a flung star is gone for good. Spite is limited by the square-root law as designed.

## Same bits everywhere
**21. Looking changes the game. HIGH for replays and tests [ran]**
`view.js:42-43` writes `know.squads`. Two equal games, one looked at every tick, one not, end with different hashes. It can also change play: `commands.js:13, 27` read that memory for squads that are dead, and an accepted order uses up a `g.seq`, which moves later spawns.
Fix: update `know.squads` in `step` (in `look()`), and make `view()` read only.

**22. The hash is blind to fractions. LOW [read]**
`fx.js` hashState uses `n | 0`: a value that drifts from 5.0 to 5.3 is not noticed. Add a test that every number in the state is an integer.

**23. `** 2` in rules. LOW [read]**
`light.js`, `throw.js`, `stars.js`, `slow.js`, `mission.js`. Exact for these integers in Node and Chrome as far as I know, but `x * x` needs no trust.

Nothing else found: no sines, no clock and no Math.random in the rules; sorts are stable in both; the `Map`s in the state are only looked up by id.

## Soft locks
**24. An error in the sim freezes the match silently. MEDIUM [read]**
`session.js:45` + `main.js:136`: if `step` throws, the clock is not paid back, so the same half-done tick is tried again every frame; only the console knows.
Fix: after about 30 bad frames in a row show the `fatal` plate with a way to the title.

**25. Two sides in one team crash the first tick. LOW [read]**
`index.js:90` reads the last entry of an empty `outs`. The UI never sets this up. Fix: `(outs[outs.length - 1] || {}).how || 'left'`.

## Checked and clean
- Audio reads no sum, day or door field, and a test holds it to that.
- No event, refusal or bot branch depends on `shutAt`; only the end of the match, 43 s later, does. Bots read `view()` and nothing else.
- Mission 9: the timed order's ring starts in the very tick of the door (`m9.js`, SEND). That follows from the physics and is the story's intent, but it is the one visible thing at that moment. Story lead: keep it knowingly.
- `window.__so` lets anyone read `session.game.shutAt` in the console. Fine for a one-player game.
