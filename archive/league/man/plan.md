# Man: why it loses, and five ways of playing (coach of man, 28 Dec 00:35)
Read from four logged matches with the tree's old numbers (logs/01 to 04): three against the Slow (lost, lost, won), one against the Falling (lost). Four matches show how, not how often.

## Why man loses to the Slow
1. **It feeds.** logs/01, 3:38 to 5:24: about 30 squads die, nearly all pickets, one or two at a time, walking from home into a body of 12 to 18. By 5:30 man has lost 3850 energy, the Slow 410. logs/02 the same: 4990 to 2875 by 7:00.
2. **The blow kills one squad each time.** All the Slow in the circle hit the squad nearest to the point aimed at, about 190 damage each at 100 % (js/sim/slow.js). Against a trickle that is a whole reinforcement each time; against ten squads that stand 3 cells apart most of it is wasted, and the strikers are silent for 2 s.
3. **It is late for what falls.** Fallen stars are free and bring squads (mass / 4, of the kind that hauled it). In logs/01 the Slow took 3 of the first 3 and had 28 mass at 2:00, man 16.
4. **The last stand is spent on an empty house.** logs/01, 5:43: with no army left, the stand and what stood up for it still took the Slow from 1678 to 211 by 6:00. With an army beside it that would have been the match.
5. A dead flagship (800 hull, needs no room, 150 energy) is never bought again.

## Shared discipline (bots/hand.mjs)
Never one by one; single squads only for stars near home; the fist for fallen stars, hauled by a frigate; home when the other is a quarter bigger; flagship bought again; the last pull given back before the door. A think step every 0.5 s, 0.4 s from thought to touch, 40 orders in 60 s at most.

## The five ways
| way | by thumb | what should beat it |
|---|---|---|
| **fist**: one army from 1:20 on, hits whoever holds a rope, never stops | group button on all, tap the rope that glows; "surround"; back home by one tap when outnumbered | staying together and giving up that rope; a landing of three on the clump |
| **trap**: many stars, army alive at home; when the big body comes, step aside 12 cells, let it hang on, last stand at 70 %, everybody back in with 40 % more for 25 s, then to his home | drag the army beside the core, watch the grip ring, press stand, tap the crowd | not hanging on: take the stars outside; come with a small part first; stand 8 cells off |
| **backdoor**: pickets with lights out wait beside his home; when his body is far away they hang three hooks. Frigates and lancers hold ours | one group of pickets parked at the side; look at where his body is; one tap on his core with "ignore" | one part left behind on guard, a lamp, coming home early |
| **lamp**: lancers behind frigates, a lamp where the next fight will be (2 cells more reach for a minute), forward only in its light | hold two small stars back; lamp on the place, group order "hold" in it | waiting the minute out; pickets or motes from the side; landing on the lancers |
| **lasthand**: pull early and much so that the door comes soon, stop two minutes before it, throw stars out so that the other one has the last pull, sit at home till the end | stop pulling when the band says two minutes; throw out the newest star; keep all at home on "hold" | throwing out his own; killing the home before the door |

## What came of it (01:20)
First look, 12 matches a pair, setting 400, seeds 1000+ (Slow / Falling won): ordinary 6/6, fist 0/3, trap 10/8, backdoor 11/5, lamp 4/5, lasthand 10/5.
Generation 1 = trap; fresh 100: Slow 88, Falling 55. Generation 2 = answer to dive; fresh 100: Slow 87, Falling 57, dive 44 (generation 1: 38, 56 of its losses before 3:00; now none).
Tuning seeds had promised 70 % against the Falling; fresh ones gave 55. Without the trap itself: 34 of 40 against the Slow, so it is the discipline and the storm that win there, not the spring.
backdoor after the common repairs: 17 of 20 against the Slow, 4 of 20 against the Falling (tuning seeds, not confirmed). fist and lamp were not taken further.

## Generation 3, with the tide (05:45)
Table in best/NOTE.md. Kept: dark raids (ordinary Falling 4 -> 14 of 40 on the same seeds; against g3net nothing, 14 -> 14). Kept without proof: standing apart, no lonely rope. Not kept: ring of guards round a rope (22 of 48 against 29 of 48 without it, old rule), storm at 5:00 instead of 6:10, more pickets, sitting on a longer clock.

## Generation 4 (07:15, tree4, setting_5): best4/main.mjs, best4/second.mjs
Won of 40, fresh seeds 990000+ (g3net / g3gun / stones): main 17 / 15 / 28, second 20 / 12 / 28, generation 3 on the same seeds 18 / 10 / 20 of 34 (stopped by the clock). No proven gain on generation 3. Main = frigates against the Falling, second = the mixed army.
Median idle energy at 5:00 (same order): main 1167 / 1304 / 682, second 1737 / 1384 / 682. Nothing tried brought it under 950 without losing.
First looks against g3net, 24 each, same seeds: base 13; bind off 12; parties as soon as the army is full 12, in fours 11; places inside the refit circle 11; lamp at home 11; lamp, arc and lancers 12; frigates 13; orders to every landing 7; no trip beyond 27 cells from home 0; far trips 14.
Where the armies die (8 logs v g3net, energy man : Falling): at our home after 6:30 15870 : 9330; at his 6710 : 4865; field before 5:00 9630 : 5290.
