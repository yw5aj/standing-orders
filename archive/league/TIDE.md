# The tide (28 Dec 02:40): the full order in one place
「越落越近，两家都在被扯松；谁的家先散，谁输。」 Replaces in skirmish: the last-pull rule, its cancelling, the end 43 s after the closing. Campaign untouched. LAST.pay is not needed any more. SLIP.from and slip by the shown sum stay as switches, off.
TIDE.on default 0 = bit-identical.
1. From TIDE.from (first 6:30) every home loses the same absolute AMOUNT of grip a second, a table in data.js rising smoothly; an untouched ordinary home (about 1500) goes at about 9:00, nothing lasts beyond 9:40. Repair stops when the tide starts; replaces CORE.thin (no double count). Hooks add to it. Grip 0 = 'torn', that side has lost. 'flung' stays its own reason.
2. More mass brings the tide forward for both: each home feels the summed mass whose LIGHT has reached it. Never the hidden base, never the closing. Test: no change of rhythm before / after the closing; the hidden base changes nothing visible. One star of 8 brings both tears forward by 5 to 8 s late in the match.
3. The match goes on past the closing until a home is gone. The closing decides nothing; stored as shutAt for the end card.
4. Same tick on both homes' own clocks: draw. record.apart = ticks between the tears.
5. Letting go = giving up (loss), possible until the tear. Last stand: only grip lost to HOOKS may open it, not to the tide. Throwing out stars costs their grip as now.
6. view.tide = {on, from, perSec, mine, his, old}: mine = ticks until my home tears as it feels now, his = the rival's from his grip as last seen by light, old = age of that. lastStar disappears when the tide is on. The closing estimate need not be shown.
7. Three seats: same tide; torn = out, last standing wins; oneTooMany off.
8. Loose stars (switch of its own, TIDE.settle seconds, first 75, 0 = off): a star just pulled in gives no grip until it is bound, and while the tide runs the home tears faster by TIDE.loose percent per loose mass (first 2). Money and room at once. Seen by the rival by light. Per star `boundAt`. Stars from the start are bound. The long press says "holds X s longer / tears Y s sooner" for now.
9. Bots, small: from 6:30 compare tear times; who tears first attacks the other home or takes a falling star that still binds in time; the leader guards. No pull that cannot bind in time.
Tests for each point, contract, league/tree2 by adding only.
Then ordinary bots, setting 400: 60 a pair with the tide; settle 0/60/90 at 40 a pair. Report length, reasons, draws, half-time leader wins, pulls begun after 6:30, and how often a side that never leaves home after 6:30 wins.
Drop it if: sitting wins over 40 %, half-time leader over 78 %, draws over 2 %.
In a match people fear losing, not dying: a pull is a fast-forward for both, the leader wants it, the trailing side stops it.

Physicist (02:36): point 8 holds. 10 % more mass sinking in swells the home and costs about 38 % density until the ROPE carries the energy off; it never heals by itself. So "bound" = the rope has wound tight. 45-60 s is a good first value for settle (use 60). Tearing is by each home's own clock since the common release: agreed by all.
Players: 「刚拉来的星会把家撑松，容易被扯散；等绞索收紧了，家才更结实。」
Appendix: 「潮汐是真的，拉星会把家撑松也是真的。中间聚着一团，是我们设的；收紧要多久，是我们定的；收紧靠绞索，绞索是编的。」

End cards (02:47). Two kinds of victory, equal for rating, told apart in the record (`record.shutAt` null or a tick; count both in the tables):
 - before the closing: 「胜。灯是你的。」/「门没有关。」 True because the loser's stars leave with him and the sum drops: check that a flung or torn home really takes its mass off the sum at once, so that the closing cannot come afterwards.
 - after it: 「胜。」/「门在 7:42 已关。外面没有人会知道。」
Only the result tells it, never play.

Judged as an e-sport (owner, 02:48), these decide, not the physics and not the story: (1) skill: level 3 beats level 1 in 90 % or more; (2) several ways win (early attack, stealing, economy, late): none dominates, none is dead; (3) every pull has a price; (4) the one behind at half time still wins about 30 %, by risk, not as a gift; (5) a watcher sees who is winning. The two end cards are decoration only.
