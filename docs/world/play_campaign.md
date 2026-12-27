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
