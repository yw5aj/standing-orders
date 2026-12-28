# Balance with coached bots and the tide: design and rules, written 28 Dec 05:30, before any match of it was played

**Frame.** league/tree3, TIDE.on 1, base = setting 400 (setting_tide.json). Frozen for the whole study: tree3 and the bot files are copied and hashed at the start; a change of either starts a new study.
Bots: slow stones, count3 (+ ordinary); fall g3net, g3gun, g3storm; man = what the coach hands in (dark, + trap of gen 2, + ordinary to fill up to three). "Best" = the main bot named by its coach: stones, g3net, dark.

## Step 1. Screening, best against best (design_L1.json, run_L1.sh)
Nine knobs, two levels, 32 settings, resolution IV: every main effect is clear of every other and of all two-knob interactions. Setting 500 is setting 400 itself.
| knob | 400 | other level | what a player notices |
|---|---|---|---|
| rope of the Falling | 84 | 75 | their stars come slower |
| landing blow | 1.03 | 0.82 | a landing hurts less |
| hull of the Falling | 1.0 | 0.9 | they die sooner |
| hull of the Slow | 0.88 | 1.0 | back to today's ships |
| rope of man | 140 | 126 | nearer today's 115 |
| slope of money and room | 0.57 | 0.75 | a star is worth more |
| SLIP.times | 3 | 2 | a home outnumbered 3 to 1 holds longer |
| FLING.speed | 77 (6 cells/s) | 51 (4) | a thrown star can be dodged |
| FLING.dmg | 55 | 40 | it hurts less |
12 matches a pair and setting = 384 a pair, 1,152 in all, seeds 1200000+ in four blocks. One effect is known to +-6.5 points (80 %). One knob at a time would need about four times as many matches for the same.
Known flaw: the Falling's cannon (fall/best/tide.js) has the flight speed 77 written into it, so at 51 it misjudges its last throws. FLING.speed is therefore measured slightly against the Falling.

Read-out: effect per pair and on the half-time leader; logistic model with map, side and setting terms; old directions only as weak priors (sd 8 points, mean at most 3). A knob stays in play if its effect in some pair is above 1.65 standard errors (8 points), or if it lowers the half-time leader by as much as 4 points.

## Step 2. Candidates in all cells
Setting 400 and up to three candidates: one with at most two changed knobs, one with at most four, the model's best. All 9 bot pairings a pair, 12 matches each: 108 a pair and candidate, 1,296 in all, seeds 1300000+.
Here "best" is checked: if another bot is better at the new numbers (equilibrium of the 3 x 3 table), it becomes "best" for step 3, fixed before step 3.
Choice: smallest distance from 50 in the worst of six numbers (three pairs, best and average); if two are within 2 points, the one with fewer changes.

## Step 3. Confirmation, one look, seeds 1400000+
396 a pair: best against best 108, the other eight pairings 36 each. 1,188 in all.
It passes if ALL hold:
1. Average over the nine pairings, equally weighted: 80 % interval inside 40-60, every pair.
2. Best against best: point estimate inside 40-60, every pair (its interval is +-6; it is reported).
3. No single pairing surely outside 30-70, i.e. no 80 % interval wholly outside. Every pairing whose point estimate lies outside is named.
4. Half-time leader (army + 10 x mass, at the full minute nearest half time) wins under 78 % of the decided matches.
5. Draws at most 2 %. No crash.
If it fails: one refit with those data, one more confirmation on seeds 1500000+. Then the result is reported as it is.

Chance to pass 1 to 3, simulated: about 76 % for a truly even game, 54 % at 54/46/50, 6 % if one pair is truly at 60, 10 % if best against best is at 65. So a pass is worth something, and one failure is no proof of a bad game.

## What it cannot tell
- The coaches trained at setting 400. New numbers can open ways nobody has looked for. After a pass each coach should get one more generation at the new numbers; if a bot then beats another people's best in 65 % or more, the pass is void.
- 36 matches a pairing give +-11 points.
- Two seats only.

## Time
At 80 to 100 matches a minute about 13 minutes a step, 40 for all three. Coached bots may be slower; the first 200 matches will tell.

## After step 1 (28 Dec 06:45)
- Speed is 21 to 25 matches a minute, not 80 to 100. Steps 2 and 3 as planned take about an hour each.
- Idle knobs (e.g. the Falling's rope in man v Slow) change nothing, checked match by match, yet two of them read -10 in the table. That is chance: 62 empty contrasts have rms 0.90 standard errors. Single stars in the table are weak evidence.
- setting_5.json was chosen after a look at 108 matches (runs_S5.jsonl, seeds 1250000) of the same point without hullF .92. Those matches do not count as a test.
- For step 2: income base (560 / 480), income per mass (15 / 11), hull of the Falling, threads (8 / 8.5) as knobs; the cap stays apart from the income.

## Steps 2 and 3 on tree5 (written 28 Dec 08:00, before any match of them)
- Frozen copy f5 (hashes f5.md5): tree5, room/*.mjs, best4. Two coached bots a people, so four bot pairings a pair (mm, ms, sm, ss; first = first people).
- Step 2a: 8 settings (2^(4-1)) in Slow's hull .89/.97, threads 7.4/7.85, Falling's hull .88/1.0, base income 480/600; all 4 pairings, 6 matches each: 192 a pair, 576 in all, seeds 1300000+. Step 2b: two or three candidates, seeds 1320000+. More small batches if they clearly help.
- "Best" = main, unless step 2 shows the second to be better at the chosen numbers; fixed before step 3.
- Step 3, seeds 1400000+ (refit 1500000+): 396 a pair = best v best 108, the other three pairings 96 each. Pass rules 1 to 5 as above, "average" = the four pairings weighted equally, "single pairing" = these four.
- 08:25: man's two bots are the same against the Slow, the Falling's two the same against the Slow (48 of 48 matches identical). So the distinct pairings are MS 2, SF 2, MF 4; step 2a held 96 different matches a pair, not 192. Step 3 weights the distinct pairings equally: MS 198 + 198, SF 198 + 198, MF 108 + 96 + 96 + 96 (each 396).
- Step 2b: MF rope 70/78, blow .8/1.03, SCREEN.land 10/40, Falling's prices 1/1.1; SF rope, blow, share 5/30, prices; MS hull .94/.98. Base hull .97, threads 8.
