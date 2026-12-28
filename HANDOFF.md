# 一切正常 / All Nominal: state on 28 Dec 2026, paused by the owner
**Why paused.** Many tokens, little progress on what matters. The owner found every big problem himself (dead endings, story logic inside an e-sport, uncoached bots, battles too small). The reviewers were only ever asked whether parts were right, never whether the game was. Whoever goes on: ask that first.

## What the game still lacks (the owner's words)
- **Grandeur and complexity.** The whole map fits on one screen, homes 1.5 screens apart, about 100 ships at the peak, and all three coaches found only one way of playing: one clump. Model: StarCraft 1, several places alive at once, more than one screen holds. Prettier pictures alone do not answer it.
- Direction agreed on, NOT built: field about twice as large, three star fields worth holding, army about double, far fronts living by orders given beforehand (standing orders, light delay: built, but the field was too small to need them). First test: do good bots split up, in how many places is there fighting at once, can a thumb follow. Only then balance.
- Do not balance before the shape is right.

## What stands
- Branch `nominal`, tests green at the last commit. Nothing of it is published: the live page still has the old game 《天还亮着》.
- Campaign of 9 missions, story final (zh, en); art, sound, fonts, interface done for the small field.
- New end of a skirmish, the tide (`TIDE.on`, still 0): homes are torn apart, the first to break loses; no draws in many hundred bot matches. Also off: `ROOM.step` (60 = energy buys army room). Bind comes with the tide.
- `archive/league`: coached bots (best4, room = with the room line), briefs, debriefs. `archive/balance`: method, designs, data. tools/experiment.mjs plays any two bot files. tree5 = js/sim of this branch.
- Balance, small field, coached bots, 96 a pair, different settings, not confirmed: man v slow 58, man v fall 51, slow v fall 54.

## To publish the small version as it is (about half a day)
Balance numbers and the two switches on, missions 7 to 9 retuned, levels measured, fresh playtest, phone never tested, sound of the tide never heard by a person. Then `node tools/build-sw.mjs`, main.
