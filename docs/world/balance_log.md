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

## 4. One kind of squad must not pay (nasty suite: an army of one class against the ordinary bots, 48 to 96 matches)
| change | far | fast | heavy | M v F | M v S | S v F |
|---|---|---|---|---|---|---|
| base | 78 | 25 | 37 | 75 | 14 | 34 |
| far range 7 -> 5.5 | 66 | 22 | 43 | 66 | 6 | 14 |
| counters 125 -> 150 % | 67 | 19 | 12 | 77 | 14 | 26 |
| range 5.5, far damage x 0.88 | 55 | 32 | 48 | 52 | 30 | 7 |
| **the same, fast damage x 1.2** | 45 | 31 | 53 | 76 | 17 | 7 |
| the same, fast hull x 1.15 instead | 55 | 31 | 38 | 76 | 19 | 7 |
(The last four rows include the shorter threads of no. 5.) Taken: the fourth row. The claim "pickets are nearly always best" is not true with these bots.
Rest of the suite on the base, wins of the decided: allPull 55, harass 50, spite 48, all0 11 (Slow 31), centre 5, rush 4, stars, turtle, noPull 0. 48 matches each, so +-14.

## 5. The counter to the Slow (Man v Slow, 48 each; base 14)
strike 27 -> 20: 11 (80 matches). Reach of the rope 20 -> 12 cells: 3. No `surround`: 13. Core hooks 10 -> 16 a second: 13. Cut off after 10 s: 15. **Threads 12 -> 8 cells, root 20 -> 14, cut off after 12 s: 28.** Taken, with the warning at 4 s instead of 8.

## 6. Bots, same numbers (Man v Slow)
Man hunts lone squads, falls back before a bigger body, waits for the rear: 13 to 16. Marching in steps, so that pickets do not arrive before frigates: 36 (60 matches, with a trial refit). Man had been ahead in army and mass until 5:00 and lost it on the last march.

## 7. The ring broken (32 a pair, so +-17; median, nr = no record, left = ended by letting go)
| | M v F | M v S | S v F | median | nr | left |
|---|---|---|---|---|---|---|
| a0: tree with no. 4, 5, 6 and bots that let go in time | 58 | 66 | 26 | 7:48 | 5 % | 45 % |
| **a1: threads share a landing's blow (50 %), blast x 1.5** | 45 | 66 | 42 | 7:53 | 5 % | 45 % |
Taken: a1. The bots let go far too often; their nerve is lengthened (greedy 0.7 -> 0.4, careful 1 -> 0.65, thief 0.85 -> 0.5 of the other's strength).
Then the refit came into the rules (hurt squads mend at home for money, the cap counts living ships): new baseline in no. 8.

## 8. Baseline with the refit (b0, 32 a pair)
Man v Fall 77, Man v Slow 52, Slow v Fall 67; median 8:10; nr 9 %, left 43 %; comebacks 56 %; money idle at 5:00 807 (before the refit 1100 to 1300). The Falling do not profit: hurt squads do not go home by themselves yet (rules lead builds it).

## 9. Pledge, second roads, opening star, bots that run for announced stars; then the numbers
| copy | M v F | M v S | S v F | n | nr | median |
|---|---|---|---|---|---|---|
| with refit and pledge, before opening star | 71 | 31 | 38 | 32 | 20 | 8:13 |
| landing together 100/200/260 | 88 (18) | 31 | 43 | 32 | 16 | 8:00 |
| everything in, numbers unchanged (q0) | 63 | 46 | 33 | 60 | 16 | 7:44 |
| hull of the Slow x 0.95 (q1) | 63 | 57 | 22 | 60 | 12 | 7:07 |
| q1 and screen only 35 % against the Falling | 57 | 57 | 22 | 60 | 14 | 6:59 |
| q1 and rope of the Falling 90 | 50 | 57 | 33 | 60 | 16 | 7:18 |
| q1 and hull of the Falling x 1.06 | 51 | 57 | 27 | 60 | 16 | 7:43 |
| **rope of the Falling 80 -> 90, MIND.share 50 -> 30** | 48 | 49 | 45 | 80 | 21 | 7:31 |
| the same, hull of the Slow x 0.97 | 48 | 53 | 43 | 80 | 17 | 7:41 |
| the same, hull x 0.95 and rope of the Slow 112 | 48 | 35 | 52 | 80 | 18 | 7:48 |
Taken: the bold row. **Confirmed with 300 a pair: 50 / 50 / 47, maps 44 to 55, nr 19 %, median 7:42, comebacks 45 %.**
Three-way (90): Slow 76, man 22, Falling 2, nr 46 %.

## 10. Three seats (60 matches a variant; Slow / man / Falling, share of the decided)
| variant | Slow | man | Fall | nr |
|---|---|---|---|---|
| tree of no. 9 (90 matches) | 76 | 22 | 2 | 46 |
| bots gang up on the leader | 90 | 10 | 0 | 67 |
| DOOR.base 3: 90 | 82 | 16 | 3 | 37 |
| hidden damage factor 105/75/130 (man/Slow/Fall); 110/65/160 | 50; 29 | 28; 29 | 22; 43 | 70; 77 |
| base 80 and grips that thin from 3:00 while three stand | 82 | 11 | 7 | 27 |
| the same, the third is paid 40 % (Falling 80 %) of what two destroy | 62 | 23 | 15 | 35 |
| **the same, 60 % (120 %)** | 59 | 26 | 15 | 23 |
| in the tree, as the rules lead built it (36 matches) | 50 | 38 | 12 | 28 |
The hidden factor is rejected although it balances: nobody would end a match, and a player would see the same ship hit differently.

## 11. Bots and levels
Bots no longer "leave" against somebody who never attacked them: star-puller 50 -> 8 %, turtle 40 -> 6 % (their matches end without a record instead, 67 and 71 %).
`go` of the Slow ends at most 4 cells from the place meant (it was up to 18 behind it with a wide circle). Beginner with the Slow v level 1: nr 75 -> 25 %.
Level 3 is now slower than the bot of these tables, which is level 4 and not for players.
24 per people, share of ALL matches won by the scripted beginner against level 1: man 100, Falling 75, Slow 63. "Person" script v level 2 50 %, v level 3 21 % of the decided (36 each).

## 12. The method changes (27 Dec, 20:30)
Until here rules, bots and numbers moved while we measured, tables of 32 to 48 were read as facts (+-14 points), and the same seeds were tuned on all day. Worse, **from about 15:00 to 20:24 the Slow's bot opened with four single squads instead of one body** (the shorter threads of no. 5 had shrunk the radius by which it knows itself). Everything about the Slow in no. 5 to 11 was measured with that. The notes for the analyst (/home/claude/balance_study/notes_from_lead.md) name every known defect.
From now on: rules and bots frozen, many numbers varied at once by design, the same seeds for every setting, a logistic fit for each pairing, and one confirmation on fresh seeds. Tool: tools/experiment.mjs. Model and choice of points: the analyst.

### Run 1 (copy X2, snapshot 4f6d4828; 32 settings of a 2^(9-4) fraction, resolution IV, and the centre four times; 36 a pairing and setting, 3888 matches, 42 min)
Points of win rate (first named) for half the range of a factor, near 50 %, standard error 1.8 to 2.4:
| factor, range | M v S | M v F | S v F | ahead wins (+-1.2) |
|---|---|---|---|---|
| rope of man 107-131 | +1 | +9 | . | -3 |
| rope of the Slow 76-100 | -11 | . | +9 | -2 |
| hulls of the Slow x 0.8-1.0 | -13 | . | +15 | -2 |
| rope of the Falling 80-100 | . | -12 | -6 | 0 |
| slope of money and room per mass x 0.5-1, same at 26 mass | 0 | +6 | -5 | **+6** |
| landing blow x 0.8-1.25 | . | -12 | -10 | -3 |
| share of a blow in the net 15-45 | . | . | -21 | 0 |
| threads 7-8 cells, cut 8-12 s | **-24** | . | +23 | -2 |
| thicker grips early 100-170 % | 0 | 0 | 0 | 0 |
A dot stands for a pairing the factor cannot touch. Man v Falling has only 16 different corners (four factors do nothing there), so its errors are larger than the fit says.
Numbers of the tree at that time, by the fit: M v S 10, M v F 39, S v F 75; ahead wins 77; no record 7 / 21 / 40.
Who leads (army + 10 x mass) at 1/4, 1/2, 3/4 of a decided match wins: slope 1: 76 / 85 / 92 %, slope 0.5: 69 / 76 / 87 %. Chance of the better side at half time above 90 % / 75 to 90 % / closer: slope 1: 53 / 26 / 22 % of the matches, slope 0.5: 19 / 36 / 44 % (wanted 25 / 35 / 40).
Maps: with the repaired bot no pairing depends on the map beyond the error (4 to 5 points).

### Run 2 (copy Y1 = X2 with two bug fixes in js/sim; round the solution of run 1; 3888 matches on new seeds, 45 min)
| factor, range | M v S | M v F | S v F | no record | length |
|---|---|---|---|---|---|
| rope of man 122-136 | +4 | +10 | . | . | 0 to +0.1 min |
| rope of the Falling 74-86 | . | -3 | -2 | +3 to +4 | 0 to +0.2 |
| hulls of the Slow x 0.80-0.92 | -11 | . | +10 | +4 (S v F) | +0.1 to +0.25 |
| slope x 0.4-0.7 | -3 | 0 | -2 | -2 to -6 | -0.2 to 0 |
| blow x 1.0-1.32 | . | -13 | -9 | -3 to +3 | -0.1 |
| share 15-31 | . | . | -11 | -3 | -0.1 |
| threads 7-7.8 cells | -26 | . | +25 | -2 to -6 | -0.4 (S v F) |
| base sum of the horizon 40-60 | 0 | +4 | -2 | -6 (M v S), 0, -2 | +0.2 to +0.4 |
| pull of a hook 10-16 | 0 | 0 | -3 | -1 to -4 | 0 to -0.2 |
Points per half range, standard error about 2. Half-time shares (above 90 % / 75-90 / closer): slope 0.4: 10 / 32 / 58, 0.55: 9 / 39 / 52, 0.7: 24 / 33 / 42. Leader wins at 1/4, 1/2, 3/4: 69 / 74 / 85 at 0.4, 69 / 75 / 86 at 0.7. So slope 0.7; the first quarter is decided by the opening fight, not by the snowball.

## 13. Matches without a winner (27 Dec, 22:30 to 23:30; numbers of setting 300, 48 a pair, same seeds)
| | man v Slow | man v Falling | Slow v Falling | all |
|---|---|---|---|---|
| old bots, old end rules: nobody | 10 % | 33 % | 42 % | 28 % |
| finishing bots, old end rules | 10 % | 27 % | 10 % | 16 % |
| finishing bots, first form of the new end rules | 0 % | 4 % | 2 % | 2 % |
| the same, frozen copy Z6 (a star counts until as much mass is out) | 2 % | 2 % | 0 % | 1 % |

**Why nobody finished.** The Falling had 2 to 3 times the army and threw it in one squad at a time: its own staging needed an order for each squad, and 40 orders a minute is one every 1.5 s. Now it uses the group throw, one order. The Slow stood at home with everything as soon as one squad landed nearby. Now whoever is clearly stronger (1.3 times what it believes of the other) after 6:10 marches until the ratio is under 0.75; whoever brought in the last star has to march in the last 75 s, the other one stays at home and no longer pulls in the last 50 s.
**How it ends now** (144): core before the closing 103, let go 27, last star 9, core after the closing 3, draw 2. Median 8.3 min.
**Loosening grips by the clock (H1): no.** 6:00 to 25 % at about 8:00: 0 without a winner; 5:30 by 20 % a minute to 25 %: 1; without: 2. The half-time leader wins 58, 52, 59 %; first hook at 4.3 min in all three.
**Abuse**, 60 mirror matches each against ordinary bots, under the first form of the rule: spite 26:34, sits at home 9:49 (2 draws), only pulls 10:47 (3), stops early and sits 20:31 (9). Throwing out the smallest star to be rid of the role: the side without the trick won 33:26.
**What it cost:** with bots that finish the Falling is too strong at setting 300: man v Slow 27:20, man v Falling 19:28, Slow v Falling 9:39. The fit of runs 1 to 4 was made with bots that did not finish, and does not hold.

## 14. The refit with finishing bots, and why it stopped (28 Dec, 0:40)
Runs 6 (2268 matches, copy Z6) and 7 (1296): under 1 % without a winner everywhere. Hulls and threads still work (threads -14 man v Slow, +14 Slow v Falling per half range), the blow and the ropes have about half to two thirds of their old effect, slope next to none.
**Confirmation 1: failed.** Setting 400: rateM 140, rateF 84, hullS .88, blast 1.03, share 5, threads 7.34, slope .57; 396 a pair, fresh seeds, a draw as half, 80 % intervals: man v Slow 37.2 (34..40), man v Falling 51.3 (48..55), Slow v Falling 44.3 (41..48). Without a winner 4 of 1188. Median 8.4 min; the half-time leader by army wins 61 %. Ends: core 797, let go 227, last star 124 (79 of them man v Falling), late core 36, draw 4.
**The circle.** Slow beat man, man beats the Falling, the Falling beat the Slow, about 7 points a pair. Numbers that make one people stronger cannot remove it. SCREEN.land (how much of a landing gets through man's screen) was to do that and is too weak: about 7 (+-6) of the 20 points needed, at 100. It is in js/sim/data.js at 40, which changes nothing.
**Never played, not confirmed:** rateM 140, rateF 84, hullS .86, blast .92, share 5, threads 7.34, slope .50, land 100; predicted 45 / 53 / 46.
**Stopped by the owner's decision (0:27):** no more runs until coached bots exist. js/sim/data.js still has the numbers from before section 12; they were never played with the finishing bots.
Open: confirmation 2; newcomer and levels, three seats (also sitting still there), all to be measured again with the final numbers and bots.
