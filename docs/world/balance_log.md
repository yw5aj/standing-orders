# Balance log (owner: bots and balance)
Every table: level 3 against level 3, real bots (js/bot), only view(). Seeds the same for every variant. "nr" = no record; a rate is a share of the decided matches.
Targets in docs/world/design_review.md and NOMINAL.md. One change per table, except where it says BASE.

## 0. Baseline after the money fix (eae4b1b8, 200 a pair)
Man v Fall 12 % (nr 18), Man v Slow 99 % (nr 15), Slow v Fall 0 % (nr 2). Median 5:14, first shot 1:03, comebacks 38 %. Three-way: 80 % nr.

## 1. The Falling at 0:02 with everything onto the enemy core (persona all0)
Wins 92 % against man (over at 0:42), 89 % against the Slow. Tried one at a time, 60 a pair (wins of the drop against man / Slow):
| change | man | Slow |
|---|---|---|
| start squads 6 cells apart | 98 | 77 |
| no slip before 1:30 | 0 | 85 |
| **a throw reaches 52 cells at most (THROW.reach)** | 2 | 26 |
Taken: the reach.

## 2. A thought of the Slow left its own ropes behind (80 a pair)
`go` and `close` took pulling squads off their stars. Fixed in js/sim/slow.js. Man v Slow 82 % -> 12 %. Rejected: `go` keeps the shape of the body (nr 60 %), `go` in a hexagon 3.3 cells apart (no gain).

## 3. The Falling too strong (60 a pair; Man v Fall / Slow v Fall, wins of the first)
The bots changed twice between rows (man takes one heavy star instead of two; level 2 sharper), so compare neighbours only.
| blast | together | feed % | rope fall | M v F | S v F | nr |
|---|---|---|---|---|---|---|
| 1 | 100/125/150 | 25 | 130 | 0 | 3 | 14 |
| 0.6 | same | 25 | 130 | 10 | 2 | 22 |
| 0.3 | same | 25 | 130 | 17 | 5 | 59 |
| 0.3 | same | 10 | 130 | 14 | 0 | 53 |
| 0.3 | same | 10 | 100 | 45 | 6 | 61 |
| 0.6 | same | 10 | 100 | 5 | 3 | 38 |
| 0.6 | same | 10 | 80 | 16 | 19 | 38 |
| 0.6 | same | 25 | 80 | 8 | 9 | 41 |
| 0.35 | 100/150/200 | 10 | 100 | 24 | 5 | 55 |
| 0.35 | 100/150/200 | 10 | 80 | 50 | 28 | 60 |
Whoever is first everywhere must not pull fastest too. Two or three together now make the blow.

## BASE (27 Dec 14:11), in the tree
blast x 0.35 (shard 133, stone 168, needle 151, anchor 84), more 100/150/200, feed 25 -> 10, rope man 100 -> 115, slow 115 -> 100, fall 130 -> 80, door 750 -> 900 s.
60 a pair: Man v Fall 68, Man v Slow 24, Slow v Fall 31; nr 34; median 8:21; first shot 0:24; comebacks 65 %; decided to end 0:56; money idle at 5:00 1178. Factions: Falling 51, Mankind 46, Slow 54.
