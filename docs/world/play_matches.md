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

## 2. man (me) v slow, level 2, seed 6: **won at 4:49**. Sum 36 : 18 (theirs flung to 0). Door 3 min away.
The best one so far: I nearly threw it away twice.
**Timeline**
- 0:29 flagship and second picket straight to the lamp; both heavy stars mine by 1:48. Proud: nobody contested the middle at all, so also too cheap.
- 1:30 a tug sent alone to a falling 6 in the south. Beautiful picture, real greed.
- 1:36 sent three pickets forward as bait-scouts, 1:41 into five squads that had been one blob. Regret.
- 1:48 pulled back; **the flagship would not go** (misread 1). It died at 1:56, and I watched it die six seconds later in old light. Terrible and wonderful: the light rule's finest moment, spoiled because the cause was a bug.
- 2:32 whole army, both fronts meet, two motes gone in 5 s. Proud.
- 3:20 three hooks on, "slipping", and then they stand: four spines, five of my squads dead in 7 s. I had seen the last stand the match before and still walked in. **Regret, and exactly the kind that makes one play again.**
- 3:50 rebuilt eight squads from idle money in 25 s, home side of the lamp, turned round and won. Good comeback for both sides.
**No decision over 15 s**: 0:53 to 1:09 (cap looked full, see below); 4:35 to 4:49 (it is over, they slip).
**Misread orders**
1. **A flagship in sight of an enemy cannot be ordered away.** Its standing order is `hold` from birth; a plain move is cancelled one tick later (order at tick 2258, `trig` 2259, `ord` = hold where it stood; squads.js `if (!s.trig) standing(...)`). Twice. It has no wheel, so the player cannot change that either. The same for any squad: with `hold` it stops, with `fight` it turns to the enemy within its leash. Dragging away does not break off a fight. A hold on the squad (0.5 s = retreat) would have; in two matches nothing on the screen told me it exists.
2. **Dragging a card out diagonally takes the neighbours along.** `cardsBetween` counts rows; dragging the lancer card also took the tug off its star, a picket and the flagship. Then dragging any of them moves all four until one taps empty space.
3. "Screen" pressed, "Flag" done: the column shifted because my last drag had changed the selection. The flag went to a squad about to die, and every order was 6 to 7 s late in the middle of the battle. Worst single slip of the match.
4. "All" dragged, view moved: two squads had died and the button had gone up a row under my finger. The retreat never went out.
5. "All" always takes the hauling squad off its star too.
6. A star I had left: held 0.9 s, twice, 45 s apart: "On your rope. The squad must stay." There was no squad. It could not be pulled again. (input.js hold: `winched` and `by === s.me` returns at once; and the rules answer `busy` as long as the last light from it says so.)
**Could not read**
- **The army number lies.** It shows strength with the flagship in it (600/620), the check uses cost without it. At 600/620 I could buy 170 more; at 497/920 with 1025 in the bank a frigate was refused, because hurt squads count whole. I sat on money because of that number.
- Whose move it is after "care": hurt squads leave by themselves, also from hooks; a small word says so for a second.
- Half-ring on the heavy stars (they come half-pulled and cost nothing): found out from my purse.
- What the four diamonds are. Hex, sun, fern, fork: after two matches I know them by the bodies, not by the badge. No counter hint anywhere.
- Ten cards in two columns plus "All" cover the left sixth, and that is where my own squads stand when I look at the enemy.
**Light delay**: strong. See 1:48. "-6s" over a dying ship is the best thing in the interface.
**Falling stars**: greedy three times. **Door**: no. I looked at the time once, to see whether I could ignore it.
**Money** 1757 at the end.
**Again?** Yes, at once. The one change: a squad that is told to leave, leaves.

## 3. slow (me) v fall, level 2, seed 7, snapshot dd5bf7a: **won at 2:37**. Sum 26 : 12 (theirs flung to 0). Door 5:30 away.
**Timeline**
- 0:12 one mote sent alone to the lamp. The white ring round it said it would soon be cut off, so I sent a second one behind as the link. First decision that only this people has; I like it.
- 0:33 both motes on an anchor that was pulling the heavy star alone: anchor dead. Proud for four seconds, then two squads landed on them and both were gone (one dead, one limping home). Perfect counter-punch, my fault: I stood still on one point.
- 1:09 purple trails leave the lamp. I did not know where they would land, so I marched my four squads out of the place where they stood. They were not coming for me at all. The fear was real and good; the reading was a guess.
- 1:15 both heavy stars for me, one of them already half pulled by the enemy. Greedy and right.
- 1:35 to 1:45 the only real battle, at the lamp, while both ropes held. Won.
- 1:54 five squads to its core in one thought. Nobody there. Over.
**No decision over 15 s**: 0:44 to 0:53 almost; 1:58 to 2:15 (march across the empty right half).
**Misread orders**
1. A large circle did not take a mote I meant. The circle is a flat ellipse on the screen, the finger measures it sideways, and squads inside are ringed only while the finger is down, not after, when one stops to think. I saw it 8 s later when only the bulk had moved. The left-behind mote nearly became a stray.
2. Two spines stood hooking while a needle and a stone killed the bulk three cells away. Hooking squads look on.
**Could not read**
- Where a throw will land. The trail is lovely; the place is what I need.
- "Volley" and "Close up": two more words, no hint what differs from March. Used Volley once, saw no difference.
- The badge of my own mote under the sum plate at the start (the top one of the line).
**Fixed since matches 1 and 2, seen here**: the dial round a star (line done, dots left, colour when pulled, grey when not) can be read at once; a star I had left could be taken up again; "All" has its own corner and stays there.
**Light delay**: only as the 1 to 4 s on the cards. For this people the delay is the circle, and a small circle felt instant. I never had to pay for a big one, so the main idea of the people did not bite.
**Falling stars**: yes. **Door**: no. **Money**: 918 at the end, cap again.
**The enemy**: went for 6 and 8 with one squad each, spent its throws on a far star while I took the middle, and did not come home until the hooks were on. No last stand came this time (its stars went out, no new squads that I saw).
**Again?** Yes, against something harder. The one change: make big circles tempting (the more squads in one thought, the harder the first blow, and say the number on the circle).

## 4. fall (me) v man, level 2, seed 8, snapshot a45bbab: **won at 3:43**. Sum 36 : 2. Door 4 min away.
(While I aim, the clock runs at 1/50 so that I can look at the preview. A person aims in real time.)
**Timeline**
- 0:03 shard and needle thrown to the lamp with one second between them; the path bends round the dwarfs. The first ten seconds of this people are the best opening of the three.
- 0:04 the needle I threw had just been given the rope of the second star. Nobody told me; the star lay there grey. Regret, not my fault (misread 2).
- 0:27 a frigate sits on "my" heavy star; stone thrown at it, "lands in 7.4 s", and it landed on its head with the shard coming from the other side. Took the star at 90 %. Proud.
- 1:03 "2 land together" with needle and stone, on a frigate that had left five seconds before. Fair, funny, my lesson: throw where it will be.
- 1:47 the same with two stones on a hauling picket: **white flash, both in one second. The best single moment of all four matches.**
- 2:00 to 3:20: waves of two, three, four against the core. Each lands, dies or hooks; the news comes 7 s late, the next hop is 7 s away and lands 3 s after that. More post office than battle.
- 3:10 threw two anchors off the core they were already hooked to, because I saw them 7 s old. Regret, and the light's work.
**No decision over 15 s**: 1:35 to 1:47, 2:18 to 2:30, 2:36 to 2:48, 3:20 to 3:43: waiting for landings. None quite 15, together a fifth of the match.
**Misread orders**
1. **Short throws are refused: "Too far".** Three in a row, each with a clean preview and "lands in 3.0 s". The rule refuses a slow start (under 0.7 of the smallest speed), aim() finds slow starts for near places. The hop to the first dwarf at home and the hop from beside a heavy star onto it cannot be made; and near landing is how this people pulls.
2. Holding a star picks the squad by itself, the needle in the first try, the anchor now; the choice is shown only by a small mark at the squad. Throwing the hauler drops the rope without a word.
3. A squad under the rivals plate cannot be taken: the plate gets the finger and the view jumps to the enemy core.
4. **The teacher moves my view.** A hint that finds nothing to point at jumps home in the middle of the match; twice I had just thrown to the right and stood at the far left.
**Could not read**
- "Busy", "Too far", "No free squad near": three short words, no place shown.
- Where the reach for a pull ends after landing. I guessed four times.
- Enemy badges in old light over my own squads beside their core: I threw at ghosts and never knew what was still alive.
- The hint "Throw far, then at once another." came back seven times, also after I had done it twice.
**Light delay**: everywhere, and for this people it is the game. At the lamp it is good (3 to 4 s). At the enemy core it is 7 to 8 s each way, there is no way to bring the ear closer, and the siege is blind.
**Falling stars**: two came and I left them, too busy. **Door**: no.
**Money**: 1429 at the end. In the opening worse: 425 of 500 used at the start, cheapest squad 85: **nothing can be bought for the first 14 s although 100 lie there.**
**The enemy**: 0 stars until 1:55, 2 mass in the whole match. A level 2 Mankind that does not pull is not an opponent. The last stand came late and small.
**Again?** Yes, this is the people I would play first, with a better enemy. The one change: a forward ear (an anchor at rest hears for the others within 20 cells), so the siege is skill and not post.

## 5. Three-way: man (me) v slow v fall, level 2, seed 9, snapshot b77628e: **won at 7:58, about 25 s before the door**. Sum 56 : 0 : 0. The Falling flung at about 5:10 (by me), the Slow at 7:58.
**This is the game.** Everything that is a promise in 1 v 1 happened here.
**Timeline**
- 0:38 my picket pulls a heavy star at the lamp; shard and stone land on it together. Dead. First time in five matches that somebody came for me.
- 1:33 my five and the Slow's five meet over the same star, and the Falling lands on both. Two frigates, a root and the motes gone in one breath. Best chaos of the day.
- 1:58 the star, nine tenths pulled, lies there alone; one frigate runs for it. Greedy, right.
- 2:12 three pickets to the Falling's home, a gamble on it being weak. It was not; the Slow arrived there at the same moment. Regret, then laughter.
- 3:45 to 5:10 siege of the Falling while the Slow stands behind me. Won the siege, lost the flagship.
- 3:41 my own order pulled three hooks off its core (misread 1). A minute lost.
- 4:58 the Slow's whole army is in the south, so five squads go round the north to its empty home. **The decision I am proudest of.** Hooks on at 5:22.
- 5:48 it had 50 mass, and its last stand put about ten new squads on my five. All dead. It then stood with some sixteen squads and no star, and I with 2500 money and no room in the army.
- 6:05 door in 2:11, stars of 8, 12 and 14 lying about. Each means army now and door sooner. **Here, for the first time, the lever of the game was in my hand and I weighed it.** Took 8 and 12.
- 7:13 threw my own 12 out, to win time and in its direction. It flew into the middle of its army 15 s later, just as mine arrived. White. Seven left of sixteen.
- 7:30 everybody to the core, "slipping", clock at 0:32. Won.
**No decision over 15 s**: none.
**Misread orders**
1. **The view slides under an order let go near the edge** (input.js: 18 px at the bottom and top, 30 px at the sides). The core lay at the lower edge; "All" was dropped on it, the view moved on for a few frames, the target slid 4 to 5 cells behind it, and the army walked off with three hooks on. At 0:01 the same at the right side: a picket for the heavy star stopped short of it.
2. A star still falling is drawn like a star; twice I sent a squad to the flying body (`move` to an empty place). The clock circle is the target and it stands elsewhere.
3. Holding a star while a hurt squad flies over it: the squad got `retreat`.
4. Flag asked for while the flag was still at home, 4 to 7 s: unclear each time whether it had been heard.
**Could not read**
- How much time a fling wins. I paid 120 and lost 180 room in the army on a guess.
- Badges with "x3", "x5", "x9": good, I could count at last. Which of them are hurt: no.
- The core that is flung: one word "flung" in the corner. My biggest success of the match passed without a picture (I was looking elsewhere, and nothing called me).
- The plates still cover the core at the top right, exactly where the last siege was.
- "The three heaviest pulls" names 4, 8, 8 of the others; my 12 at 6:30, which I remember, is not there.
- "Victory" on this snapshot is in another typeface than before (font file without these letters?).
**Fixed, seen here**: the army number is honest; buttons have fixed places; "All" leaves the haulers; "Hold a squad: it falls back." came at the right second; a plain move out of a fight is obeyed.
**Light delay**: yes, all the time, and good: 1 to 5 s. Losing the flagship makes everything 5 s late and is punishment enough.
**Falling stars**: the motor of the match. **Door**: yes, from 3 minutes on.
**Money**: 2830 at the end. Still the worst idle thing in the game.
**Again?** At once.

---
# Verdict
I won all five. My thinking time was free and I aimed the sling in slow motion, so read the results as "a very careful player", not as balance; one match per pairing says nothing about balance either.
**Is it fun?** The three-way: yes, without a "but". 1 v 1: good for three minutes, then it ends before the game's own idea begins. It is beautiful throughout.
- **Mankind**: the complete one; sending men where I cannot hear them and being let down or saved by what I told them is real play.
- **The Slow**: strong and elegant, but it plays like an army with a lasso; the price of thinking big never bit.
- **The Falling**: the best hands of the three and the best single moments, spoiled by a blind siege 7 s away and by short throws that are refused.

# The ten biggest problems
| | Problem | Owner |
|---|---|---|
| 1 | In 1 v 1 the door does not matter: over at 2:37 to 4:49 with 3 to 5:30 min left. In the three-way it is the best thing in the game. Longer 1 v 1, or a much earlier door there | rules |
| 2 | Money is dead at the army cap: 918 to 2830 idle in every match. Fling could be the way to spend it, if it told what it buys | rules |
| 3 | 1 v 1 bots at level 2 do not frighten: no attack on my home or haulers, Mankind pulled 2 mass in 3:43 | bots |
| 4 | An order let go near the edge of the screen goes somewhere else, because the view is still sliding | interface |
| 5 | Falling: near throws refused as "Too far" with a clean preview | rules (preview: interface) |
| 6 | Falling: siege of a far core is waiting for post, no forward ear | rules |
| 7 | The teacher moves the view in the middle of a fight | interface |
| 8 | A star in flight looks like a star one can send a squad to | picture, interface |
| 9 | Plates cover the fight: enemy core at the top right and under the build plates, my own squads under ten cards | interface |
| 10 | The last stand grows with mass (10 squads at 50): superb at 10 to 20, at 50 it wipes out a siege that was won cleanly, without warning. Say what is coming, or cap it at 6 | rules |

**The one change that would make me press "again" in 1 v 1**: let the third one in. Give 1 v 1 what the three-way has: more heavy stars falling in the middle, and a door near enough that the seventh star is a question.

---
# Second round, 27 Dec evening: frozen copy of 702e457 (new deck, relay throws, pledge)
Mac not reachable, so headless Chrome here, real renderer on low, 915x412, real touch events, English. The machine was loaded (4 pictures a second), so from match 7 on the clock is stepped by hand: rules and timing of the game are right, my thinking time is free, and I judge no smoothness. Knowledge of the rules: my first round; I looked into the code only where the screen did not explain something, and say so.

## Lesson five (Falling), twice, missed on purpose
- **Missing the first pair (two throws, one place)**: threw them to two different places. The lesson says nothing for 10 s, then the same sentence "Throw far, then at once another." It never says what was wrong. The silence between two sentences is 7 to 9 s.
- **Missing the triple landing: I could not do it.** Once the tap is given, every squad answers "Busy", also at the point in between. Two runs, both ended with "Three squads, one second. That is a landing." The sentence for a miss ("{s} seconds apart") exists; the hand has no way to earn it. A lesson that cannot be failed teaches that one tap wins.
- "Tap their home": the enemy home lies under the small map or the rivals plate at that moment; the second sentence ("On the small map: their big one.") saves it.
- The lesson ends without saying so. After Plumb's line the match simply goes on, no button, no "next".
- The best teaching: hold the star, "Within six cells of it they can pull."

## 6. fall (me) v man, level 1, seed 21: **won at 5:24**. 30 : 0 (his 20 flung). Door 4:11 away.
- 0:00 to 0:25 good: two throws to the lamp, two stars at home. At 0:38 both heavy stars on my ropes. Nobody came: level 1 is polite.
- 0:58 first relay with three. A frigate shot the shard down at the point in between, two arrived at 1:23 against three squads at home, both came home hurt. **Fair**: I had seen the frigate stand there and did not think.
- 1:37 four more, one lost on the way, three landed, died. 2:37 four more, the same.
- 4:05 he comes to my home with five squads; they walk into my new army. 4:18 his home is empty: two squads there in 14 s, then seven. **7 land together**, hooks, over. Proud.
**The wait of a relay throw (I had 17 to 26 s): tense the first time, dull from the third.** Tense, because the points in between lie among his ships and I count. Dull, because there is nothing to do with it: no calling off, no changing the second arc, "Busy". It wants one decision on the way (at the point in between: go on, stay, or another place).
**Bored**: 1:23 to 1:37 and 1:55 to 2:15 (waiting for a landing I could not change); 4:51 to 5:24 (watching the core slip). Money 2539 at the end.
**Cheap?** The other way round: one tap for seven squads that land in the same second is too easy for what it does. The hand-made pair of round one was worth more to me.

## 7. man (me) v slow, level 2, seed 22: **no record**. Door 9:05, flung out 37 s after it. The best 1 v 1 I have played.
- 0:55 lost the middle: five squads of theirs sit on it, a rock that hits first. Right.
- 1:05 to 1:20 took the upper heavy star back with frigates in front and pickets round the side. Proud.
- 2:24 three dark pickets to their home; the whole body stood there. Regret.
- 2:55 their body came out to the star at the top, my dark pickets went in behind: three hooks begun, half of the body had to turn round, the other half lost its star. **Proud: the second road made a plan that would not exist without it.**
- 4:20 eleven squads broke theirs, 4:50 seven hooks, "slipping". **4:58 last stand: some eight of my squads lost within half a minute, a fresh army for them, 48 to 6.** (I wrote ten new squads at first; the rule in this copy gives six at most, so I counted others in.) I had broken the army and the home and was the weaker one a moment later. The stars flew off to the far side, so I could take none.
- 5:35 to 8:40 I had 53 mass against 12 to 24, 2000 money, and could not finish: five in the queue, three built at a time, 8 s each. Four more attacks. Two dark pickets round the south at 7:35 brought them down to 78 % and "slipping" with a minute left. Best minute of the evening.
- 9:05 door. 9:42 flung out.
**Unfair**: the last stand at 48 mass. It is the largest swing of the match, belongs to the side that lost the fight, and nothing told me how large it would be. **Fair and great**: that the door then took the win from me.
**Bored**: never. 0:18 to 0:33 nothing to buy.
**Could not do: pledge.** Nothing on the screen offers it (in this copy no key sends it; it is being built). I sent it from the console to try "Lights out".
**Could not understand**: why at zoomed-out view a squad stands 80 px from its emblem, tied by a hair line: with 12 squads I grabbed by guess. Which star goes when I fling: it said 4, I wanted the 12.
**Good**: "Door about 0:02 later" on the fling; refit at home; counted cards; the grey -5s over my own far pickets.
**Another match?** Yes, at once, and angry. That is the right feeling.

## 8. slow (me) v man, level 2, seed 24: **won at 7:59, about a minute before the door**. 42 : 0 (his 54 went out in the last stand).
(A first try, seed 23, given up at 1:38: my test driver swallowed quick taps on the build plates. The driver's fault, not the game's.)
- 0:33 two motes to the lower heavy star, the root as the link behind them. Good.
- 1:06 greedy for the falling six: a mote and a spine against two lancers and a frigate. Lost both. Regret.
- 1:28 pledge (from the console again): **Two minds**. It changed how I play this people: spines from the left, motes from the right, in the same second. Before it, "Still on the last thought" was the sentence of the match.
- 2:36 the whole body to their core with one circle. The front arrived 5 s before the tail, and died first. **First time that the price of a big circle bit.** I came home with four.
- 4:20 four lancer squads at my home, I had three motes and a queue. Seven motes later they were gone. Proud.
- 5:10 three ropes at the lamp at once, then lost two of the pullers. Greedy, half right.
- 6:05 their four frigates died at my home, their own was empty. Eight motes there in 20 s, three hooks, "slipping". **6:47 last stand at 54 mass: all eight hurt at one blow (6 to 62 % left), six new pickets, and seven of the eight died on the way out.** The second match in a row with exactly this turn. This time 2000 money and three bulks at once turned it in 50 s, because I knew what would come and what to build against it.
**Could not understand**
- A squad that thinks for itself: in the first try a mote sent for a star of 2 at the edge of my own home was lost to me after half a minute; here the bulk at 4:05 while the body was elsewhere. The warning is a thin arc round an emblem; I noticed it once in five. "Two beside it for five seconds, and it is taken back" stands nowhere; I found it in the code. Later seven motes stood what looked like close by the bulk for ten seconds and nothing happened; I could not see how near is near.
- "Whole" takes in only who stands inside one circle on the screen; strays look the same but for the yellow.
- Which of the two heavy stars that lie on each other ("14" and "12" printed on top of each other) I am holding.
**Money** 1000 to 1900 idle from 3:50 to the end. The cap line loses its "/1130" when four figures stand before it: "1158" of what?
**Bored**: 0:09 to 0:22 (11 energy, five squads, one rope).
**Another match?** Yes. The Slow is now my second favourite, with two minds; without it, no.

## 9. Three-way: fall (me) v man v slow, level 2, seed 25: **no record**. Door 10:02; I was flung out 27 s after it with 70 mass and 6700 money.
(From about 9:20 on I gave no more orders and let it run, so that last minute says nothing about strength.)
- 0:00 to 1:00 calm, rich: heavy star, the six in the lamp, nobody near. A little dull: two ropes, and five taps on stars refused because both were busy.
- 1:15 the Slow lands on my shard at the lamp, Mankind on both. Good.
- 1:28 his pickets and lancers at my home. **I was afraid for the first time in the whole test.** Good.
- 2:08 the Slow's army stands in the middle, its home is empty: four squads by relay, "4 land together", hooks, slipping, its last stand at 28 mass. Proud.
- 3:20 a frigate hook on my own core. Real alarm.
- 3:40 six at the Slow again, who has no last stand left: **"The Slow: flung out" in large letters at 4:31.** Best moment; in the last round this was one word in a corner.
- 4:40 to 9:00 five landings on Mankind (62 mass): 5, 3, 6, 8, 8 squads. Every time three hooks, "slipping", his army back after 8 to 12 s, my squads dead or gone "to mend". He never fell below about 70 %. From the third on it was the same minute again and again.
- 5:16 a stone hit something at the lamp: the largest light I have seen in this game.
**Bored**: 0:15 to 0:27, 0:42 to 0:55 (ropes), and from about 6:30 to 9:00.
**The wait of a relay throw (18 to 26 s)**: here it was good while there was something else to do in it: buy, pull a star, look home. It is dull as soon as the plan is only "once more".
**Could not do**
1. **A group can be thrown at an enemy home and at nothing else.** I had three to five squads picked and the enemy army or a star before me: a tap there opens a reading card. Every other target means one drag for each squad.
2. **Squads that lie on one spot share one emblem ("x7"), and a drag always takes the same one**: "Busy" for the second and third. One has to wait until the first has left. Seven stones could not be brought to the lamp in any reasonable time.
3. Taking three emblems in a fight: they slide while I tap; twice I ended with nobody selected and saw it only because no line appeared.
4. A squad that has been thrown stays selected. The next group silently has one more in it.
5. Four stars on one another at the lamp, numbers on numbers (6, 10, 12, 14): I never knew which I held.
**Felt cheap or unfair**: money. 3000 at 5:00, 5100 at 8:58, 6700 at the end, "Army is full" at every tap. Half of my economy did nothing.
**Another match?** Yes for the first five minutes, no for the last three.

# Second round: verdict
Lesson five twice, and four matches: level 1 won easily, one won (Slow), two without a record. The aborted seed 23 is not counted.
**Would I start another match? Yes, at once, 1 v 1 against level 2.** In the first round I said: ends before the idea begins. That is repaired. 9:42 and 7:59, the door in my neck both times, bots that take the middle, come to my home and turn round when theirs is hit.

| | What is left, worst first | Owner |
|---|---|---|
| 1 | The last stand. Three matches in a row the winner of the fight lost most of the force that stood there (about 8, 7 of 8, 4 of 7 squads, within half a minute) to a side that was beaten (48, 54 and 28 mass), although it is already capped at six squads. Nothing on the screen says that it is coming or how large it will be | rules |
| 2 | Money dead at the cap: 2200 to 6700 at the end of every match | rules |
| 3 | The Falling can throw a group only at a home; a stack gives up only one squad at a time | interface, rules |
| 4 | Lesson five cannot be failed, and says nothing useful when the first pair misses | story, interface |
| 5 | The main button has no label (Let go, Again). The style sheet has a rule for it now; I have not seen it drawn | interface |
| 6 | Pledge could not be reached from the screen in this copy (hud.js sends it since; not tried). With it, Mankind and above all the Slow are better peoples | interface |
| 7 | Relay throw: nothing to decide on the way | rules |
| 8 | Cut-off squads of the Slow: seen too late, and nobody says how to get them back | interface |
| 9 | Stars on one another, numbers on one another | picture, interface |
| 10 | Hints of the lesson come back through a whole match ("Pick three squads", more than ten times in match 9, also after I had done it) | interface |
