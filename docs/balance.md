# RULES CHANGED AGAIN 27 Dec 07:00 (sim owner; details in INTERFACES, fifth pass). Win rates measured before are stale
Flag circle 5 -> 8 cells and always in contact; attack moves onto buildings no longer chase; moves in one tick march as a group at the slowest pace; core fire falls to half with its hull; a retreated squad stays put.

# RULES CHANGED 27 Dec 05:30 (sim owner). Bots must learn this; every win rate below this box is from before it
- Openings (js/sim/openings.js, skirmish only): Swell ferry 1 + caller 1; Wheatport hulk level 2 with the flag already aboard + thrower 1; Reef arbalest 1 + glider 1 and its third beacon (map.relays, own third place) already growing. Money (ECON.start) is unchanged. `players:[{squads:[ids]}]` still replaces the opening.
- Orders to squads out of link always go (boat, 2 to 6 s, newer replaces older of the same sort). No courierBusy.
- A held well is always in link and carries its circle, on the cables or not. Relays touching it join (Wheatport, Swell).
- buildRelay{squad}: beacon where the squad stands, linked or not, 50 from expand at the tap. canDo says `joins`.
- Flagship lost = 3 s, orders wait and go. Any living squad can take the flag.
- Hold = 2.5 cells and no farther (was 6 plus stretch).
- Army gone (no squad, none in training or rebuild): `buy` may draw on all purses (view.me.troops). Purses with nothing left to buy flow to army every 5 s.
- Late sink (view.me.late): with five squads or at the cap, `upgrade` passes the cap (price +30 % per late purchase) and `repair{squad}` refills hulls and members.
Level 3 bots, first looks: caller at level 2 (90 games) Swell 62, Reef 45, Wheatport 43 %; caller at level 1, as it is now (120 games) Swell 46, Reef 61, Wheatport 43 %, median about 8:35. Samples are small: per map and pair they swing by 30 points.

# CURRENT STATE: final rules (fifth pass), measured 27 Dec 07:05-07:42
`node tools/balance.mjs`, level 3, random styles, both sides, 600 games, no crash, sim and bots unchanged during and since the run. Error: 3.5 points per pairing, 6 per map cell.
| first wins | all maps | crest | ford | disc | median |
|---|---|---|---|---|---|
| chord v ebb | **58** (200) | 49 (68) | 56 (66) | **70** (66) | 8:10 |
| chord v wane | 48 (200) | 46 (68) | **38** (66) | **61** (66) | 8:44 |
| ebb v wane | **61** (200) | **63** (68) | **62** (66) | 56 (66) | 8:58 |

Bold = outside 45-55 for a pairing, 40-60 for a map cell. Totals: chord 53, ebb 51, wane 46 %. Side: left 49, right 52. Median 8:41, 10-90 % 6:44-9:43. Comebacks 51 %. Time out of link 23 %; squads lost out of link 56 %.
Styles: ebb dam 55, flood 52, drop 48 | wane pyre 53, ash 45, blitz 39 | chord lance 63, web 57, toll 41.
Disc, chord v ebb is the one cell clearly off. Tried afterwards on Disc only: the Reef's third beacon at the other place, 198 games on new seeds, 79 / 56 / 48: no better, not adopted.

One-trick bots, final rules: mass siege 56 (96 games, two runs: 71 of the first 24, 51 of the next 72), mass ranged 48 (96: 63, then 43). 24 games each: relay hunter 54, all preserve 50, relay burner 50, stay home 33, mass fast 29, turtle 25, mass heavy 25, mass special 25, push only 17, rush 0.
Levels: the scripted newcomer beats level 1 in 30 of 36 and level 2 in 15 of 36. The newcomer is a script; no person has played these two levels yet.
Bought per game: leviathan 0.6, furnace 0.9, bell 0.4 (0.3 / 0.8 / 0.2 before); caller 1.2, stripper 1.3, mender 0.4 (1.0 / 0.7 / 0.3). Siege styles dam and pyre hold their own, toll does not.

What changed in this round
- Mass ranged got answers: heavies at a post use `keep`; ranged and siege fire at fast squads on the move does 15 points less (`COMBAT.quick`); volley warns 1.5 s instead of 1.2. Tested together, not one by one.
- One-way attacks of Wane are not slowed by the flood; Ebb's hulls saw a Chord cable in 1.2 s instead of 3 (`LINE.cutTide`).
- Money: start ebb 335, wane 500, chord 210; core ebb 2.75; first cap ebb 340; Chord rebuild 2 + 1.24 per well.
- Maps: Crest flows at 10 / 7 (was 12 / 8), river 10 (was 20), fourth well a little nearer. Ford's side wells farther out. Disc turns at 24 / 10 / 4 (was 30 / 15 / 6), home gap narrower.
- Bots: openings, beacon on the spot, flag on any squad, repair, line squads levelled before casters, no early drop.
- Two crashes in the sling fixed (powers.js): an order arriving by boat when the line is gone; a cable whose node has just died.
Not done: what each signature ability is worth, bots that dodge it, equilibrium shares.

# Balance process (owner's steer: diversity and counterplay first, numbers last)
Order of levers when a faction loses too much:
1. Teach: coach agents look for new tactics for the weak side (10 rounds).
2. Map: well positions, choke widths, high ground, relay places.
3. Mechanics: give the opponent an answer; do not blunt the strong thing.
4. Numbers: last, at most two per round, at most 10 % each.
Goal: every faction owns something that feels unfair and can be answered.
Accept only if ALL hold:
- each cross-faction pairing 45-55 % between best strategy mixes
- at least three strategies per faction with >= 10 % share in equilibrium
- strategies counter each other; none wins > 60 % against the whole field
- every signature ability: removing it costs 5-15 points of win rate, and a bot told to dodge/counter it cuts its value by at least a third
- nasty bots (docs/TODO.md) all <= 60 %
- picks-its-moment bot beats push-only bot >= 85 %
- changing a unit's AI counts as changing its numbers: rerun everything

# HISTORY, older rules, void now: state at the freeze, 27 Dec 04:50 (numbers in js/sim/data.js as of 04:33)
Harness: `node tools/balance.mjs` (options at the top of the file; one worker by default, about one game per second on a quiet core). Bots see only `view()`. A win rate has a standard error of 3.5 points at 200 games, 10 at 24.

## Final run: 600 games, level 3, random style, crest / ford / disc, both sides, frozen numbers and bots
| pairing | games | first wins | median length | ended by core / drain |
|---|---|---|---|---|
| chord v ebb | 200 | 48 % | 8:25 | 143 / 57 |
| chord v wane | 200 | **59 %** (target 45-55) | 8:51 | 127 / 73 |
| ebb v wane | 200 | **43 %** (target 45-55) | 8:55 | 117 / 83 |

Overall: chord 53, ebb 48, wane 49 %. Left side 47, right 53. Median 8:42, 10-90 %: 6:56-9:43. Comebacks (winner once below 65 % of the other's army) 38 %. 34 commands a minute.

| style | wins (games) | | map | chord | ebb | wane |
|---|---|---|---|---|---|---|
| ebb dam / drop / flood | 58 (137) / 43 (127) / 42 (136) | | crest | 38 | **67** | 46 |
| wane ash / blitz / pyre | 57 (127) / **35** (150) / 58 (123) | | disc | **73** | **26** | 51 |
| chord lance / toll / web | 53 (129) / 48 (135) / 58 (136) | | ford | 49 | 50 | 51 |

The even totals hide the maps: Disc is Chord's, Crest is Ebb's (132-136 games per map and faction).
Squads lost while out of link 57 %; time out of link 32 % (wanted 15-30).

Per player and game. Ebb: brace 2.7, volley 9.0, vortex 1.2, jet 0.5, surge 3.1, early tide 2.5, tide orders 1.4, pick-ups 0.5, strike 2.9. Wane: rage 2.0, scorch 6.7, flash 4.0, kindle 0.3, strip 0.4, burn down 7.1, one-way attack 5.0, sacrifice 2.3, strike 3.0. Chord: pin 8.8, dash 2.5, mend 0.4, root 1.4, toll 0.4, sling 2.7, overload 4.3, cut line 1.6, strike 2.9.
Bought per game: warden 2.5, slinger 3.7, ferry 5.0, caller 1.0, leviathan 0.3 | hulk 2.7, thrower 4.8, tinder 7.2, stripper 0.7, furnace 0.8 | piler 0.2, arbalest 1.0, glider 1.2, mender 0.3, bell 0.2 (Chord rebuilds free, so it buys little). Every type is used; specials and siege rarely.

## One-trick bots against the good styles
NOT rerun on the final numbers. Each row is the latest run that had it; small samples, tuning went on afterwards.
| bot | wins | games | run | | bot | wins | games | run |
|---|---|---|---|---|---|---|---|---|
| mass ranged | **65** | 48 | 04:33 | | relay hunter | 42 | 24 | 04:10 |
| mass siege | 48 | 48 | 04:14 | | mass fast | 33 | 24 | 04:10 |
| all preserve | 46 | 24 | 04:10 | | mass special | 29 | 24 | 04:10 |
| turtle | 43 | 42 | 04:20 | | stay home | 17 | 24 | 04:10 |
| relay burner | 40 | 48 | 04:14 | | push only | 13 | 24 | 04:10 |
| | | | | | rush / mass heavy | 8 / 8 | 24 | 04:10 |

## Levels (04:10)
Level 3 beats level 2 in 13 of 18, level 2 beats level 1 in 18 of 18. A scripted newcomer (about one tap every seven seconds, often forgets abilities) beats level 1 in 10 of 18 (final numbers) and level 2 in 0 of 18 (04:10): the step from 1 to 2 is too steep. No human has tested any level.

## What the coach rounds taught
New bot against the version before, mirror matches. Under 100 games the last column is only a hint.
| round | lesson | result |
|---|---|---|
| 1 | claim roles end, idle expand money is spent, army leaves as one body, reserves wait | not measured alone |
| 2 | couriers call back lost squads, focus fire by the triangle | not measured alone |
| 3 | do not feed squads one by one; remember where squads died; pull the front back when weak | 53 % of 102 |
| 4 | rebuild the first beacons; guard held gates; sit in the middle when ahead late | 54 % of 102 |
| 5 | expect Wane to be rich early | 70 % of 60 (style and leviathan changes in the same round) |
| 6 | fly the flag aboard the ferry for a drop | tugs killed 3 of 17 drops before, 18 of 19 after; both squads home 12 -> 18 |
| 7 | buy what answers the enemy; attack guarded places with more | 63 % of 75 |
| 8 | upgrade what answers the enemy | 45 % of 60: no gain shown, still in |

## Mechanics and numbers changed
- Beacon burning was a mint (cost 50, paid 170). It now pays 50 (`relayCash`, one line in powers.js); wells and tech pay 130 (was 170). **js/ui/hud.js shows `cash` for every structure, so it is wrong for beacons.**
- Siege was good at everything. Damage to squads cut, `siegeVsStruct` 260 -> 350; ranged now beats it. Leviathan is less stranded at ebb.
- Ranged squads weaker (health and damage), heavies and specials tougher, volley 260 -> 220.
- Income: start ebb 260, wane 475 (was 700), chord 220; Wane reserve 560 (was 800); Chord rebuild 2 + 1.32 per well (was 1.5; SPEC still says 1.5); Ebb core 2.6, low well at ebb 1.1. `laneCap` 400 -> 240, less idle money.
- Balance is touchy: Wane's start 470 -> 510 with Chord's rebuild 1.35 -> 1.28 and a weaker volley moved Wane from 38 to 67 %. Move these in steps of 10 or less.

## Open
1. chord v wane and ebb v wane are outside 45-55; mass ranged was above 60; wane/blitz is weak.
2. Disc for Ebb and Crest for Chord: look at the map first, not at unit numbers.
3. Acceptance tests not done on these rules: value of each signature ability, bots that dodge it, equilibrium shares, a full nasty run.
