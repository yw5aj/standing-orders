# The campaign played by touch (campaign tester, 27 Dec, 740 x 360, zh, plain map)
How: real touch events in Chrome on the real sim. The game stood still while the tester looked at a picture, so a human has less time than this. In most orders the test moved the camera first, then dragged by touch; positions of squads and stars were also read from the view, not only from the screen. The missions were changing while they were played. Not tested: 3D map, sound, English in battle, a phone in the hand. "Nothing to decide" means no order was needed; much of it is good dialogue.

| | m1 | m2 | m3 | m4 |
|---|---|---|---|---|
| Result | 4 losses, then won 3:50 | lost 2:49, lost 1:45, won 4:07 | won first time, 3:15 | won first time, 3:28 |
| First understanding | 0:14 | 0:16 (go and touch the image) | 0:23 (pull) | about 0:44, when a scout saw them |
| First loss | star, 1:03 | frigate, 0:56 | tug, 1:37, as foretold | scout, 0:48 |
| Over 20 s with nothing to decide | 3:13 to 3:50 (closing scene) | 1:03 to 1:35 (talk) | 2:38 to 3:14 (waiting for the last star) | 0:00 to 0:40 nothing to see; 1:30 to 2:54 talk, one small fight |
| Covered or unreadable | none seen after the fixes | "two numbers, top right": not there | the question showed "null" (fixed) | goal 3 under 张盾 and the queue; energy runs into 单程 |
| The next one tonight? | Yes, for the ring; not after four losses | Yes. The empty image and "我正站在它里头" are the hook | Yes. The bargain over the east star is a real choice | Yes, at once. "接上不疼。就是没有我了。" |

m1: two of the four losses came from a bug (the first order was refused), two from the tester's hand (stale coordinates).

## Found in m1 to m4
1. **m4 played the ending of the game.** It won with the word 'cut', which the UI takes for the end of m9. Story has renamed it.
2. **The standing-order gesture** did not open in m1: the wheel refuses drags under 70 px, and the hint asks for about 30. With 28 it works by touch (checked in a patched copy). Told to UI.
3. **m3: a squad sent to pull a star the enemy is pulling does nothing**: accepted, no word, stands idle. squads.js drops the order when `w.sq` belongs to another. Ruta says "请把人赶开，绳子还在，可以接着拉", so this is the very thing the player tries. It should go there, fight, then pull. For the rules lead.
4. m2: the berth had no mark on the map; the tester had to read the code to finish. Story has added a ring.
5. m2: the flagship died off screen within about 6 s, without a warning. Story has added two lines.
6. Timers are drawn nowhere. Told to UI.
7. A line on screen when the game is paused is gone afterwards. Told to UI.
8. After 全队 one badge drags everybody. Told to UI.

# m5 and m6 (second tester, 27 Dec, 740 x 360, zh, real 3D on the MacBook)
How: every order was a synthetic touch at a place read off the screenshot. The clock stood still while the tester looked, 3 to 5 s of game between looks. Hidden state was read only when an order did nothing.

| | m5 雨 | m6 灯下 |
|---|---|---|
| Result | won first time, 4:54 | lost 0:53 (the flagship could not be moved: bug), won second time, 4:35, with that bug patched in a copy |
| First understanding | 0:33, when the first counting circle appears | 0:05, "旗舰站到灯边" |
| First loss | none of the start squads; many near ones | flagship 0:52; second try Rest, about 2:10 |
| Over 20 s with nothing to decide | 0:46 to 1:07 (talk, good) | 1:36 to 1:54; 3:40 to 4:12 (nothing comes in the hold) |
| Covered or unreadable | flagship and boat badges under the radio plate and the day plate; the fight goes on under the buy buttons; goal text over a star | goal plate over the enemy badges at the start; "/1360" cut off by the day plate |
| The next one tonight? | Yes. "还有一颗，落点在灯上，还早" is the hook | Yes, at once |

What was felt. m5: the best action so far. Circles that count down, and getting everybody out from under one 3 s before it falls, need no rule explained. "那是我们原来的位子" lands. Calling the ship while stones fall is the right moment. m6: "半分钟后，我们开饭，从你们头上过。劳驾让一让" and "现在。那是家。" are the two best lines so far. After 拉过来: "开饭的钟点过了。今天没有人报。" The tester was sorry to have done it.

Faults, m5:
1. 二号绞索 is on no badge and no card. As soon as the player buys a second tug he cannot tell which one the mission is about (the tester nursed the wrong one).
2. The hint "亮圈里要落石头" comes at 0:24 and is gone at 0:30, before the first circle is on the screen.
3. The hint says nothing of an end: no count of stones until "三十颗，过半了" at 3:12.
4. Stars are on the map with their numbers, but cannot be pulled, and nothing says so; a tug dragged to one just stands there.
5. The ring of the call to the ship was labelled "下一阵" (overlay used the timer's text for every ring).
6. 386/500 on the plate and all buttons grey: buying is checked against `used`, not the number shown. 1200 energy could not be spent. The toast says to pull stars.
Faults, m6:
1. The flagship could not leave an enemy in sight (fixed since, to be replayed).
2. The Seventh Boats start with 后撤, meet somebody at about 0:14 and fly home through the enemy. When 丁未 says "他们远" they are beside the flagship.
3. Rest arrives, says "顺路", and is dead within 15 s; nobody says a word.
4. Marit's boat was lost at about 3:15; at 4:14 she sits on the flagship with a peeling face and speaks.
5. The hold runs to 0:00 and nothing happens, because the flagship is not at the lamp; the hint comes 5 s later. It belongs at the start of the hold.

# m7 停火
Won first time, 7:36, one squad of Largo's lost and one half hit. Lent squads could not be dragged (bug, fixed since); from 1:44 on it was patched in the page.
- **First understanding**: 1:16, "别家的队，今天也听你的。拖开。" Pulling your enemy's ships out from under a stone, 3 s of light away, and Plumb's own squad out from under Plumb's own stone, is the best idea in the game so far.
- **First loss**: Largo's mote, 5:02.
- **Over 20 s with nothing to decide**: 0:18 to 0:58, not a word, nothing moves (shorter now, the list comes at 0:36). **5:04 to 6:11: 67 s of complete stillness** after "二十二。完了。" The tester thought the mission had hung. About 20 s would be as strong.
- **Covered**: boats, lancers and flagship under the radio plate and the strip; "守住自己的星 0:48" lies over a badge and a star.
- **Is it HIS order?** Yes, beyond doubt. m6: "挂上了。他们会照做的。" m7: "停火令 2300 号到。七号艇队 2298 号开的火。" "照您挂的令。" "它们。很听话。" It hits like nothing else. No explaining needed.
- **But it is scripted, whatever the player does**: the winch is taken away at 6:15 in every case (`kill lwinch`, m7.js `ours`). Seven is on the strip and obeys. 全队 dragged at 0:36 took it off its place at once (checked: 7680,8192 -> 6655,5489 before the cease-fire had even been sent). The attentive player who changes the order, and everybody who uses 全队 to dodge a stone, is then blamed for a shot that nobody fired. Seven has to be outside 全队 and outside orders in this mission, with an answer: "他们远。话到那儿要一百多天。"
- **The player's order to Largo is sometimes swallowed**: 3 s after each stone the script sends la, lb, lc back to their places. An order that arrives just before is overwritten; the bulk was ordered away 10 s ahead and never moved.
- The goal has a count (22) that is drawn nowhere. That three hits lose the mission is said nowhere.
- The epilogue says "二十二颗，一个人也没砸着" after a squad was destroyed by one.
- **The next one tonight?** Yes, though one wants to sit still for a minute first.

# m8 末班
Won first time, 2:55. The Outpost's ship and Rest were on (flags `ship`, `rest_free`).
- **First understanding**: 0:19, "长按自己的一颗星，甩出去". The plate under the finger ("往外拖，甩出 8 / 收入 −2/秒") makes it safe to try. First loss: 0:35, a lancer, with the first throw.
- **Nothing to decide over 20 s**: none while throwing; 1:55 to 2:54 is a hold in which the raids never got near the core.
- **Beats**: "食堂在哪边？" "左边。" / "那颗星。以前。是我的。" "我也是。" / the three cards 969, "扔出去的，他们都伸手接了。我们也接了。", "今天，1000。" The tester stopped and put the hands down. "末班电报就剩一格。发哪句？" is the best choice in the game.
- **Unclear**: "甩出 8" takes 3 off the sum. A squad vanishes with every throw and nobody says why until "少了两队" at 1:21. Energy goes to 2700 with nothing on sale: the number has no use here.
- **Does not fit**: 鲁塔 says "969。请守住" while the big number shows 967; the card afterwards says 969, the screen ended on 961.
- **Covered**: the big number and its line lie over squads; the two-line plate at 1:08 lies over the core, which is the thing to press.
- **Next one tonight?** Yes, with a bad feeling. Exactly right.

# m9 一切正常 and the ending
10:01 of play. Core never in danger; the tester bought 8 squads and pulled 5 stars.
- **First understanding**: 0:01, "杯里的水平了。开始。" and one goal. First loss: about 4:15, a picket.
- **Nothing to decide**: 1:44 to 7:20 is mostly watching: a wave every 19 s that dies on the wall, one line every 80 s, energy up to 7700 and the cap full at 1:50. The lines are superb; the hands are idle for five minutes.
- **The order slot** (甩 / 放假 / 松手): clear, no pressure, and the choice hurts. "放假" gets "是。几天？" and black 1.6 s later. It could not be better.
- **Black screen**: 2.0 s. Right. One thinks the phone has died, and then the heading comes.
- **The outpost log**: understood at once, without knowing physics: the same "一切正常", longer and redder every time. "放快三十八倍，是丁未。一切正常。" is the summit.
- **Too fast** (without a touch): "念了三十八分钟。" 3.0 s, "放快三十八倍，是丁未。一切正常。" 3.0 s, "3222 号的没有来。" 3.0 s, "里头要是有人以为自己走了，他也还在里头。" 3.7 s and then it is gone for good. The last one is the hardest sentence of all: 7 s. The other three want 4.5 s.
- **The record**: eight times 胜, then 无记录. The hand-drawn line under it says "tap". The signed page: 3221 ± 50, signed by the player in m3. It hits. The footnote about 1.14 and 11.4 pulls the eye away from 3221 at the one moment it matters.
- **After it** (ship called): "丁未问我们几点吃饭。我回了。" "去的那五个，没有信。" Then 0.00 and "十二人，都在。" for 13.5 s, of which the last 4 are an empty grey plate: it is a lid closing, but it reads as a card that failed to load.
- **The title afterwards**: no lamp. Seen, and right.
- **"按住一队，它就往回撤。"** comes in m8 at 2:08 and in m9 at 1:56: a beginner's hint in the middle of the last two missions. Off from m7 on.
- Whole ending from black to title: 2:00. Not a second too long.

## Checked again after the hidden-tab report (14:40)
Chrome stops a hidden tab, so every "nothing happened" was checked. The times in these notes are game ticks, not wall clock, and a stopped tab adds no ticks. m7 5:04 to 6:11 is in the script (`SEEN - 12` = 6:11). m9 was played again with a clock from a Web Worker (game 20.2 s, wall 20.17 s): the lines came at the same seconds (0:59, 1:09, 2:38, 4:01, 5:21, 6:41, 7:21). The log lines of the ending last what outside.js says (`wait: 3`). All of it stands.

## The other ending (甩, ship not called)
- "3239 号，夜里十一点零一分。走了。两家都走了。" stands for **1.6 s** before the black: two lines, nobody can read them. It is the moment of victory. "走了。两家都走了。" alone would do it.
- The last choice, 让它们撞 / 错开: a player who remembers "申请点灯，老大老二都量好了" gets a shock. Who does not, sees two balls and guesses; one word of the lamp in the question would help.
- 让它们撞: a small lamp, "灯，1.00。十七人，都在。", and then three dots begin to move towards it. The best last picture imaginable. Do not touch it.
- m9 cannot be lost: a player who only bought ships and never gave an order held it for ten minutes (at 6 x speed).

# Replay of the fixes (commit 670f1571, 14:25 to 14:45)
| | seen |
|---|---|
| m6 | The flagship leaves at once. The Seventh Boats stay at their post. `deal_yes` from m3 brings 铅坠's line about the east star. Played to 1:40. |
| m7 | The card of the Seventh Boats says 328s, 全队 leaves them where they are, an order to them gets "一百天走到。再九十七天，咱们才看得见。" The shot is now a real one ("2265 号到 … 2261 号开的火"). Hits are named and the third is announced. 8 s of silence instead of 67. Watched at 6 x with squads that could not die, so not a fair play. |
| m1 | Won first time, 4:02. The wheel opens at a drag of 50 px. |
| m2 | Numbers top right are there, the berth has its ring. Then played without a hand at 6 x and lost at about 2:50; "旗舰挨打了" comes in time. |
| m3 | Signature, bargain and "差的那颗，我写在东边" work. Not played to the end. Pulling a star an enemy holds: changed in squads.js (goes, drives him off, pulls), not seen by touch. |
| m4 | Won first time, 3:57 (part of it at 6 x). It ends with its own card, not with the end of the game. |

Still open there:
1. **m2, the berth**: the ring lies 16 px from the badge of the flagship, and an order under 24 px is thrown away without a word (`input.js` refresh, `dist(a.pt, a.p0) < 24`). Dragging the badge into the ring, as told, does nothing; it worked from the ship itself.
2. m1, 1:10: the camera goes to the escorts and stays there; the player's own squads and the next tug are then under the strip on the left.
3. m1: the top petal of the wheel (迎战, the one that is wanted) lies under "有颗星正被拖走" when the squad is near the upper edge.
4. m4: when the camera goes to 余, its core comes to lie under the buy buttons.
5. The first line of m1's hint, "那颗星", shows no star until the hand appears 14 s later.

# m7 and m9 played fairly (27 Dec, 15:40 to 17:00, commits aac2f23c and 50a4526)
How: on this machine, plain map, 740 x 360, zh, real touch events. The MacBook stopped answering. The machine was at load 19, so the game clock ran at half pace to keep the frames smooth; the clock stood still while the tester looked, and each look then cost 0.6 to 1 s of game before the hand moved. No fast forward, no protected squads. Looks were 3 to 12 s apart, so a person sees a stone earlier than the tester did.

| | m7 | m9 |
|---|---|---|
| Result | lost 3:28 (three hit), then won 7:39 with nobody hit | held to 6:40; then sent everybody away on purpose, lost 7:35; from 6:40 again, held to the end |
| Tense? | Yes. One order every 10 s | Yes, from 0:20. Worst at 2:15 to 2:45 (hooks on the core, the flagship lost) and 4:00. From 5:30 a player who kept buying is comfortable |
| Lines while fighting | Readable | Readable: one or two lines, 3 to 8 s, one at a time |

**m7, is the shot understood and fair?** Yes. Taken back at 0:17: "发给七号艇队了。一百天走到。再九十七天，咱们才看得见。" Two small arcs then crawl behind the ring of the cease-fire for five minutes. "2261 号开的火。" "您改的那道，2271 号到的。" "照您挂的令。" The player has watched himself being late.

Open, m7 and m6:
1. m6: 全队 takes the Seventh Boats along. They stand beside the lamp when 丁未 says "他们远，回话要一百天".
2. m7: Plumb's squads fly away from the finger (sling), Largo's follow it. The hint says "拖开" for both.
3. m7: an order dropped on the small map opens no wheel, so the old standing order went out again, and it counted as "您改的那道".
4. m7: an own badge dragged onto the strip cancels the order without a word. It cost Marit.
5. m7: the card of the Seventh Boats still says 328s when they stand next to the flagship.

Open, m9:
1. **The last picture is wrong.** The ending fades out over the last frame of the battle: for about a second and a half the lamp burns again, with core and ships, before the title without a lamp (`campaign.js` ending, `.cm-out.fade`; the canvas is never cleared). Seen on the plain map by finishing m9 at 0:04; not looked at in 3D.
2. When the power is full, the plate with energy and power and all buy buttons vanish in the middle of the fight. It looks like a fault. The number that explains it goes with them.
3. The flagship was lost at about 2:42 and nobody said a word.
4. 从 6:40 再打 replays every order up to 6:40, also one given a fraction of a second before: the blunder that lost the match was still on its way.

**从 6:40 再打**: comes back paused, 10 squads, 1146 energy, core whole, view as before. Nothing is said twice except the line of 6:41, which belongs there. Fair: the tester won from it.

The five points: later start works; no beginner's hint in m7, m8 (first 38 s) or m9; the footnote is gone from the signed page at the end; the lid closes in about 1 s and reads as a lid; the throw plate says 甩出 3, and the sum falls by 3. "走了。两家都走了。" stands 2.99 s. The hard sentence of the log now stands 8.6 s, the others 4.5 s.
