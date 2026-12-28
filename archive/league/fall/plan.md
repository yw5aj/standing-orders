# FALL (垂): plan, 28 Dec

## Why this people loses (three ordinary matches against man read line by line: 1 won, 2 lost; tree 56a7692, numbers of data.js, not setting 400)
1. **The throws miss.** 56 of 324, 66 of 258, 60 of 220 landings hit anybody. A landing that hits nobody is 3 to 7 s without a shot and 5 s of rest.
2. **They come down alone.** Of 182 landings that hit, 158 were single, 19 double, 5 triple. The blow grows 100 / 150 / 200 % for those that land within 1 s and 3 cells: three together strike 4.5 times one, five together 8.5 times, and everything within 3 cells takes all of it (a picket has 480, a lancer 420, a frigate 760 hull).
3. **They are killed one by one.** A single squad lands beside three, cannot walk away (1 cell/s), rests 5 s, and dies.
4. **40 orders a minute are spent on single throws** (30 to 34 of 40). One order can throw a whole group and the game makes them land together. The ordinary bot uses it only to finish.
5. **Full blow needs 5 s of flight = 40 cells at the speed of the group order**; from 20 cells it is half. So the best place to strike from is HOME: full blow, half-price refit, landing at home feeds 10 %.
6. Mending costs half and only happens at home; out there a squad at 30 % is worth nothing.
7. The star that falls in brings mass x 25 / 100 squads OF THE KIND THAT HAULED IT, by heads: hauled by stones they are worth 130 each, by shards 85.

What the man does well: he retreats when outnumbered, gathers, and his screen lets 40 % of a landing through. What he cannot do: leave a rope without losing the work, or see where a throw lands.

## Five ways
| | idea | by thumb | what should beat it |
|---|---|---|---|
| **A 开局砸家 dive** | the first order throws all four at his core, everything bought goes after them; hang on, three times the defenders = hooks pull three times | mark all, drag to his core, twice more in the first minute | keeping the flagship and two squads at home |
| **B 流星锤 fist** | one army at home; each star that falls in is a meeting: let him start to pull, then all on his head, a stone takes the rope, home again | mark all, drag to the star, tap the rope, mark all, drag home: 4 orders in 25 s | scattering; pulling in two places; hitting home while the fist rests |
| **C 坐等 sit** | own half only, stop pulling early, throw the last star out again; he must come, we strike harder at home | few orders: drag onto whoever comes within 24 cells | taking all stars of the middle and coming once, late, with everything |
| **D 锚网偷绳 net** | bands of three to four with an anchor land on a rope that is well begun, hold him, kill, finish the pull ourselves | mark a band, drag to his star, tap the rope | guards of three at a rope, screens |
| **E 空城计 burgle** | he walks 2.4 to 4 cells/s, we fly 8: four of us at his core whenever his army is elsewhere, tear stars off, gone when he is back | look where his army is, one drag there, one drag home | one part left behind (the Slow do it), short leash |

All ways: at most 40 orders in any 60 s, at least 0.4 s from thought to order, view() only.

## Played (setting 400; first look = tuned seeds, last check = fresh seeds)
| way | man, ordinary | Slow, ordinary | kept |
|---|---|---|---|
| ordinary Falling | 19 / 40 | 25 / 40 | |
| A dive, straight at both | 27 / 40 | 25 / 40 | |
| A dive, side route for the Slow, nobody goes home hurt | 73 / 100 fresh | 95 / 100 fresh | gen 1 |
| B fist | 9 / 24 | 19 / 24 | no: waits, and money piles up |
| C sit | 9 / 24 | 18 / 24 | no: 12 lost by the last pull |
| D net | 15 / 24, then 12 / 24 | 22 / 24 | yes |
| D bolder when rich | 13 / 36 | 29 / 36 | no |
| D with throwing out field stars late | 27 / 48 (5 draws) | | yes |
| E burgle | 6 / 24 | 22 / 24 | no |
| gen 2 = A with a look, then D | 70 / 100 fresh; trap 69 / 100 fresh | 90 / 100 fresh; sitting Slow 33 / 60 fresh | gen 2 |
Dive variants against man, 60 each on the same seeds: 47 as it is, singles 49, stones first 50, press on 47, anchor stays at home 32, landing 3.5 cells off 39, side route 26. The first four cannot be told apart.

## Generation 3, the tide (tables in best/NOTE.md)
Without the cannon g3gun won 14/24 of the ordinary Falling, with it 18/24 (same seeds; too few to tell). Marching earlier (1.45 times from 3:20): 15/24 and, with a spared cannon, 18/24.
netS.log: we had 506 to 578 of army against 1460 to 1924, and won: our raid from 6:03 took his home from 1700 to 379 grip while his body was away.

## Generation 4 (setting_5, tree4, seeds 860000+, looked at once, 40 each)
best4/main.js (gun against man and the Falling, net against the Slow): dark 28, stones 15, count3 12. best4/second.js (net against everybody): dark 20; against the Slow it is the same play as main, not run again.
Tried and dropped, 20 or 24 each: two squads that stay home against the dark pickets 10/24 and 11/24 (15/24 without); wider reach and four ropes 15/24 man, 5/20 stones; storm at 5:40 7/20 stones; marching sooner 10/20 stones (9/20 as it was).
