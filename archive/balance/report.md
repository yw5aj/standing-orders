# What the balance runs of 27 December can and cannot tell

Rates are shares of the decided matches, first named side. Points are percentage points near 50 %. Intervals are 90 %.

## 1. What could be tied to code

| source | runs in runs.csv | tied how |
|---|---|---|
| files on this machine (nom_out_*, bal2/out/*) | 74 | exact: the code copy that ran still exists |
| MacBook two-seat rows from balance_log.md | 35 | 10 by exact name or hash, 25 by numbers, code, order or time |
| MacBook three-seat rows | 2 | one exact, one by time and numbers |

- **Used:** 81 runs of the ordinary or forced-opening mix, about 8,500 matches (190 run-and-pairing rows).
- **Missing:** the agents' transcripts are not on this machine. MacBook results exist only where the log has a row, so most of the 129 snapshots have no result here. `lab_list.txt` lists all snapshots with their hashes.
- **Rounded:** MacBook win counts are rebuilt from printed percentages. The log gives no-record shares mostly per run, not per pairing. Rows of sections 4 and 5 of the log give none, so 20 % is assumed; in section 4 the sample size (32) is a guess too.
- **Not included:** the other three-seat variants (log section 10), the runs with forced styles in section 1, and everything before 11:40, which was another game.
- **Code flags:** the numbers were read by loading data.js of each copy, not from the log.

## 2. Noise

- **Within one code there is no extra scatter.** Successive blocks of seeds in nine runs: chi2 57 on 72 degrees of freedom. Plain sampling error is the right error.
- **At 24 to 60 matches a pairing the error is +-19 to +-12 points.** At 300 it is +-5.
- Same code and seed give the same match. All tables without `--seed` replay the same first seeds, so repeating them adds nothing.
- Same-seed results of two versions correlate about 0.25 on average, 0.5 to 0.6 for near neighbours. Pairing seeds saves a quarter to a half of the matches.
- **The first seeds are lopsided.** Among the first 32 a pairing, the Falling's `heavies` falls on map `pair` in 14 of 26 matches, `ambush` in 10 of 38. At 300 this evens out.

| stretch | against "nothing changed" | reading |
|---|---|---|
| 13:20 to 14:11 | 12/99/0 to 68/24/31 | real |
| 15:19 to 16:17 (a0 to d1) | p = 0.003 | something real; refit, pledge and bots changed together |
| 16:58 (q0 to q4) | p = 0.81 | no difference shown between the five variants |
| 17:04 to 18:37 (s1, s2, D3, G0 to G3, H1) | p = 0.99 | flat |
| 19:20 to 20:19 (K0 to N1) | p = 0.04 | probably real |

Of 101 single before-and-after comparisons, 10 have p < 0.05, where about 5 would by chance. Only one survives a correction for the many comparisons: the Slow's opening, `home` to `blow`.

**Taken or discussed as changes, but not shown by the data:** home damage 4 to 9, earlier thinning, grip 1300, screen against the Falling, hull of the Falling +6 %, hull of the Slow x 0.97, counters 150 %, feed. Not shown is not the same as zero: most of these had 24 to 60 matches a pairing.

**Real or probably real:** ropes of the Falling, the landing blow, the share of a blow the Slow carries on, the Slow's opening, man marching in steps.

## 3. Effects

Logistic model per pairing, 41 to 45 runs from 13:36 on. Each effect is pulled towards zero (prior sd 0.35 logit); bot versions follow a random walk (sd 0.5 logit a step). Both sizes were chosen by marginal likelihood. All rows are in effects.csv.

| step | man v Fall | man v Slow | Slow v Fall |
|---|---|---|---|
| rope of the Falling +10 | **-8** (-12..-4) | | **-9** (-14..-4) |
| rope of man +10 | **+11** (+2..+20) | -3 (-14..+7) | |
| rope of the Slow +10 | | **-8** (-16..0) | +4 (-3..+11) |
| hull of the Slow +5 % | | **-7** (-13..0) | +6 (-1..+13) |
| landing blow x 1.5 | **-15** (-23..-8) | | +2 (-7..+11) |
| Slow takes 20 less of a blow (share) | | | **+11** (+4..+18) |
| threads 12 to 8 cells | | **+12** (+1..+23) | -3 (-17..+10) |
| reserve | +3 (-8..+14) | -5 (-15..+6) | +7 (-4..+18) |
| refit | +7 (-6..+20) | -4 (-15..+8) | +4 (-9..+17) |
| pledge | +1 (-12..+14) | -3 (-16..+9) | -5 (-18..+8) |
| opening star and second roads | -3 (-16..+10) | +2 (-10..+15) | -2 (-15..+10) |

**Confounded, cannot be separated with these data**
- Refit, pledge, relay: each came with new bots.
- Opening star and second roads: always together, and with new bots.
- The last stand bound by light and the reserve: both came with new bots after L1. Only M1 against M2 isolates the reserve.
- The share of the blow: every time it moved, the blow, a rope or the Slow's hull moved in the same step.
- Threads 8 cells: one clean run (48 matches). All later runs also have the bot bug below.
- Large blow, feed and `more` values: only from before 14:15, with other bots.

**Test on a known bug (the Slow opens as four single squads)**
- By code it starts with copy j0 at **14:32**, not about 15:00. There the lump radius became min(7.5, thread x 0.8). It is in every later copy up to N1.
- Across that moment Slow v Fall falls from 27 % (32 of 118) to 8 % (6 of 78), p = 0.001. Man v Slow goes from 15 % to 22 %, p = 0.17.
- This is **not a clean measure of the bug**: threads, far range and far damage changed at the same time. Against the nearest run (far range already 5.5) the fall is only 15 % to 8 %, which is within noise. The model gives the bug -3 (-17..+10).
- There are no results after the repair (20:24), so the second jump cannot be tested. The method passes this test only in part: it sees a jump, not its cause.

## 4. Regularities

- **Strength and cycle.** From 15:19 on, about 54 % of the true spread of the matrix is strength and 46 % is a cycle: man beats the Falling, the Falling beat the Slow, the Slow beat man. Its size is about 8 points a pairing, and near zero in the 300-a-pairing run. A knob for one people's strength cannot remove a cycle.
- **Bots move results as much as rules.** Man marching in steps goes with +17 points against the Slow (with a trial refit), and the next bot version with another +20. From H1 to K0 man v Slow drops from 55 to 27 % with no two-seat number changed.
- **The Slow's opening.** Forced `home`: man wins 19 of 23. Forced `blow`: 6 of 22. Same seeds, same two-seat rules; other bot code changed too, and both had the bug above.
- **Early lead.** Whoever is first 10 % ahead in army after 2:00 wins 70 to 77 % of the decided matches (M0 to N1, 367 matches). Across runs, a 10 % better army at 2:00 goes with 6 to 9 points more wins. This is a correlation, but it fits steep ropes: they feed money, cap and grip at once. Short matches are the clearest case, see the check below.
- **Maps.** Slow v Fall is 48 % on `pair` and 23 % on `ring` (z = 3.7 each). Man v Fall is 45 % on `bridge`, 63 % on `pair`. The runs share seeds, so the true certainty is lower than these z values say.
- **Openings of the Falling.** In the ordinary runs `ambush` wins 73 %, `heavies` 37 %. Most of that gap looks like the lopsided seeds. Forced on the same seeds the gap was 7 points in H2 (52 against 45 %), within noise, and 8 in the check below.
- **Side and style** show nothing: seats 51 and 49 %, styles 48 to 52 %.

**Check with new matches** (225 matches, nice 19, 9.5 minutes, code 4b7185d, new seeds, `hyp.jsonl`): man and Slow against the Falling, which plays `ambush` or `heavies` on the same seeds.
- `ambush` wins 59 of 88 decided, `heavies` 43 of 73. Paired over 112 seeds: +8 +-8 points, counting no record as half. So the gap is small, not the 36 points of the ordinary runs.
- Whoever is first 10 % ahead wins 138 of 161. In matches under 6:00 it is 84 of 88, in longer ones 54 of 73: the early lead decides the short matches almost completely.

## 5. Advice sent to the balance lead

| factor | low / centre / high |
|---|---|
| rope of the Falling | 80 / 90 / 100 |
| rope of man | 107 / 115 / 123 |
| rope of the Slow | 92 / 100 / 108 |
| hull of the Slow | x 0.94 / 1.00 / 1.06 |
| landing blow | x 0.8 / 1 / 1.25 |
| share | 15 / 30 / 45 |
| threads (link, root, cut as one factor) | 8/14/12 s against 10/17/16 s |
| reserve | 0 / 3, only if undecided |

- **Freeze first:** js/sim had uncommitted rule edits at 20:27.
- **Leave alone:** home damage, thinning, grip, feed, counters, screen, `more` 260, hull of the Falling.
- **Priors:** the table in section 3. Those for the Slow come from the bugged bot, so they are rough.
- **Size:** 32 settings and 4 centre copies. 50 matches a pairing and setting gives main effects to +-4.6 points, 200 gives +-2.3.
- **Seeds:** new ones, the same in every setting, a multiple of 6.
- **Structure to look at:** what an early lead in ropes snowballs into, and the Slow's opening, before any number for man v Slow.

## Files

runs.csv (one row per run, scope and pairing), effects.csv, changes.csv, trees.csv (hash of every copy), hyp.jsonl. Scripts in order: hashes.py, knobs.mjs, parse.py, build.py, model.py, noise.py, blocks.py, cycle.py, charts.py. Charts: chart1_knobs.png, chart2_noise.png, chart3_samples.png.

# Addendum, 28 December 00:30: runs 1 to 8, stopped by the owner's decision

## Batch 8 (1,080 matches, copy Z7, 108 a cell, uncoached bots)

1. Two points (P1, P2) with man v Slow and Slow v Falling pulled towards 50, and three values of `SCREEN.land` in man v Falling only.
2. P1 (rateM 140, rateF 80, hullS .85, blast .76, share 5, threads 7.29, slope .53): man v Slow 50, Slow v Falling 43 (each ±6, 80 %).
3. P2 (rateF 79, blast .88, threads 7.32, the rest as P1): man v Slow 47, Slow v Falling 41 (±6).
4. Man v Falling at `SCREEN.land` 40 / 70 / 100: P1 70 / 69 / 62, P2 61 / 64 / 59 (±6 each).
5. The knob is worth -7 ±6 points (90 %) over its whole range, at 100, where the screen does nothing against landings. About 20 points were needed: it is too weak.
6. The single test of 1,188 matches at another point before it (setting 400): man v Slow 37 (34..40), man v Falling 51 (48..55), Slow v Falling 44 (41..48). It failed.
7. The cycle (man > Falling > Slow > man) stayed at 5 to 8 points a pair in every fit under the new end rules.
8. Best point of the last fit: rateM 140, rateF 84, hullS .86, blast .92, share 5, threads 7.34, slope .50, land 100. Predicted 45 / 53 / 46, 80 % ranges ±5 to 6. Chance that all three point estimates of a 396 test lie inside 40-60: about 69 %.
9. That point was never played. No confirmation 2 was started, and nothing is running.
10. All of it comes from uncoached bots. Do not ship numbers on this basis alone.

## What depends on how the bots play

**Does not depend on it**
- The error for a given number of matches, and that small samples misled us.
- That most matches end with a winner once the end rules exist: a rule does this. How they end does depend on the bots.
- The code facts: which knob can touch which pairing, exact copies in the first design, the Slow bot's bug.
- The method: one frozen copy, the same seeds for all settings, the gate written down first.

**Probably keeps its direction, not its size**
- Hull and threads move man v Slow and Slow v Falling in opposite directions. A stronger landing blow helps the Falling against man. A gentler slope makes a lead weigh less at half time.
- These held in every version of the bots, but the ropes and the blow lost a third to a half of their effect when the bots learned to finish.

**Depends on the bots, treat as open**
- Every win rate, and so every "best point".
- The size of the cycle, perhaps the cycle itself.
- The Slow's opening (55 points between two of them), the Falling's finishing (Slow v Falling fell from 32 to 45 % in three samples to 19 % with the finishing bots).
- How strongly the leader wins, the length of a match, the share decided by the last pull, the value of the screen.

## Design with coached bots (on paper, nothing started)

- **Cells:** every coached bot is one level of a factor, per people. With 3 coached bots each there are 9 cells a pairing, 27 in all. The uncoached bot stays in as a reference.
- **Step 0, are the coaches better?** Each coached bot against the uncoached one of its own people, 96 matches each. Only those that win at least 55 % go on. Nine bots: 864 matches, about 9 minutes at 95 a minute.
- **Step 1, one setting, all cells:** the point of line 8, 48 matches a cell, 1,296 matches, about 14 minutes. A cell is then known to ±9, a pairing to ±3 (80 %).
- **Decision after step 1, fixed now:** if the coached pairings differ from the uncoached prediction by more than 8 points in any pairing, all earlier levels are dropped, and only the direction of the effects stays as a loose prior.
- **Step 2, the knobs:** the same knobs, 8 settings in a balanced fraction, all 27 cells, 12 matches a cell and setting (3 maps x 2 sides x 2 seeds): 2,592 matches, about 27 minutes. Effects of the knobs are estimated across cells, with a term per cell and one for knob x cell.
- **What is judged:** the win rate with every cell weighted equally, and the rate when both sides pick their best bot (the equilibrium of the 3 x 3 table). People will find the best opening, so the second one counts more. No cell outside 30-70.
- **Step 3, confirmation:** 396 a pairing, 44 a cell, new seeds (300000 is still unused), one look, the same gate as agreed.
- **If the cycle is still there:** it is then a matter of the rules, not of the bots, and the next step is a mechanic for one pairing, not another round of numbers.
