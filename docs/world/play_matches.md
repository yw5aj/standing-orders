# Whole matches by hand (skirmish playtester)
Real 3D on the MacBook, iframe 915x412, touch PointerEvents, English UI. Screenshot every 3 to 9 s of game time; decisions from the picture only; state read only afterwards to check. The session is paused while I look, so my "thinking time" is free: a real thumb is slower. The first three-order burst at a moving squad missed (squads had moved while I aimed); after that a drag starts at the squad's live badge, as an eye would follow it.
Snapshot 6f3af2b9, seed 5.

## 1. man (me) v slow, level 1: **won at 3:06**. Sum 30 : 12 (theirs flung to 0). Door still 5 min away.
**Timeline**
- 0:00 two haulers out (4 with picket, 2 with frigate). Clean, quick, two drags. Good opening.
- 0:27 scout to their home: went to the wrong place (see misread 1), then died. Regret, but the light made it sting: it was told to take the free heavy star it was flying past, the order was 3 s behind, and it had flown on into five of them. **First time the delay made play.**
- 0:46 a falling star with a clock on it, next to the heavy one: both, and everybody to the middle. Greedy, right, proud. Its crew then joined me; nothing told me, I only saw two frigates I had not bought.
- 1:09 took the picket off the second white dwarf because it looked finished (ring almost full). It was not: 54 of 64. Lost it. Regret, half the picture's fault.
- 1:46 three pickets in piecemeal, one died. Regret.
- 2:00 four frigates and "pincer": their line broke in 15 s. Proud.
- 2:29 three hooks on, and they fling every star out and drop three heavy squads on my head. **Best moment of the match.** Lost four squads, spent money at last, won with the flagship as the third hook.
**No decision over 15 s**: 1:15 to 1:33 (cap full, both lines busy, 91 to 139 money, nothing to buy, nobody in sight).
**Misread orders**
1. Scout dragged onto the small map with a standing order (stop, slide down): the slide leaves the small map and the squad goes to the ground *under* it. A standing order cannot be given on the small map at all. It then stood hidden behind the map.
2. Squad dragged onto a half-pulled star that nobody holds: sends `move`, not `winch` (input.js: `a.star` only when `state === 'free'`; an abandoned star is `winched` for 10 s and more). The squad stands beside it and it unwinds.
3. Squad dropped on a landing star (3 s to go): `move`. It lands, the squad stands there and does nothing until the star is held.
4. Third haul refused (`lines`): right, but the squad does not even walk there. No reason left on screen a few seconds later.
**Could not read**
- Two hint gestures (white dot, dashed line, reticle) look exactly like an order I had given; still playing at 0:45 on top of the squad I needed. "Hold still, then slide aside." says nothing of what for.
- Things under plates: a star behind the sum at the start, one behind Lamp/Flag, the picket at the 6 behind the rivals plate, a frigate behind the cards, the enemy core behind Screen/Lamp.
- Screen / Lamp / Flag / Recall change place as the selection changes: Lamp was in three different places in one fight.
- Nine equal cards: which of four pickets is which? They re-sort when one dies.
- Three enemy badges on one blob, dashed, on each other.
**Light delay**: yes. "-2s" on enemies and "3s" on cards are honest and clear. Made play once (scout).
**Falling stars and door**: falling star yes, at once. The door never: 5 min left at the end, the sum never changed anything I did.
**Money**: 339 at 1:36, 1122 at 2:45. Army cap stops buying, so half of the match the four build plates are grey.
**Again?** Yes, once. The one change: let money do something at the cap (or raise the cap with money), so that the greed pays in the fight.
