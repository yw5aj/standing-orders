# Greybox: is it fun? (28 Dec 08:55; stop by 29 Dec 09:00; three rounds at most)
Question: a phone RTS where several places are alive at once, commanded by light-speed orders to units that are as smart as possible without an LLM. Is that StarCraft 1's pleasure? Grey shapes only. No art, no story, no second people (one people against itself), no balancing, no sound.

What makes StarCraft 1 fun, and so what is measured:
| pleasure | pass |
|---|---|
| always more places than you can watch | after 3:00, in at least half of the minutes there is fighting or raiding in 2+ places more than one screen apart |
| splitting is right | a bot that splits beats a bot that keeps one body, equal skill otherwise, in 60+ of 100. FIRST TEST. If it fails, change the shape of the game, nothing else matters |
| every second a choice between economy, army, attack | idle money under 15 % of income so far, at every minute; three different openings each win 35 to 65 % against each other |
| a small force used well beats a large one | a raid of 3 on haulers earns more than it costs in at least half of the tries when unanswered, less when answered; an ambush or a narrow place lets 1 stop 2 |
| not seeing, guessing, scouting, bluffing | the bot that scouts beats the same bot that does not |
| comeback, and a real end | leader changes in at least 40 % of matches; the leader at half time still wins 65 to 78 %; every match has a winner; not decided before 4:00 in most, length 8 to 12 min |
| I lost because of ME, again! | outsiders, see below |
| phone | at most 30 touches a minute for the good bot; everything by thumb at 915x412 |

First shape (change it freely if a test says so):
- Field about 3 screens wide, 2 high at play zoom. Light across it 10 to 12 s. Two homes, six star fields: a near one each, two at the sides, two rich ones in the open. Money comes ONLY from haulers working a field; they can be raided and flee by themselves; a field needs a cheap post to be worked.
- Production at home and slowly at posts. No army cap before late, no idle money.
- Four kinds with clear uses: quick raider, line ship, long gun (needs somebody in front), eye (scout, hides).
- Player handles 5 to 6 groups, each with one sentence of standing orders (hold; raid haulers; follow and flee when outnumbered N:1; ambush; escort; join the other when called). The units carry it out as cleverly as code can: focus, retreat, kite, regroup.
- Dust clouds that hide, narrow lanes between them. Wins by killing the home; from about 9:00 something physical ends it (e.g. both homes are torn, the weaker first).
- What the player sees is old light; news from far places arrives as a mark at the screen edge with its age.

Then outsiders: three agents that know nothing play one match by touch and answer: "You played for an evening and stopped. What is the most likely reason?" and "Do you want another match now, 0 to 10?" The builder does not choose or brief them; the coordinator does.
Judging: numbers cannot prove fun. They can only prove it is NOT there. Report failures first.

# CORRECTION 08:56 (wins over the table's second row)
Splitting head-on loses in StarCraft 1 too, and must lose here. What wins is a MAIN BODY PLUS SIDE ACTIONS: the body stands opposite and threatens, small parties kill haulers, take or deny fields; whoever goes home to help opens his front. First test, three bots of equal skill:
- BODY+SIDE beats ONE BODY in 60+ of 100;
- EVEN SPLIT (army halved and fighting head-on) loses to ONE BODY, clearly;
- and see why BODY+SIDE wins: by the rival's lost income and by pulling his body out of place, not by some bug or by a stupid opponent. ONE BODY may answer raids by sending the body or a part.
What makes it possible in StarCraft: money lies in several places and haulers are fragile; DEFENCE IS CHEAPER THAN ATTACK (siege tanks, lurkers, high ground: a few hold a place against many for a while, so the body can leave home); walking takes time; a body is in one place only. Build these four, above all the second. But a defence must not make everybody sit: measure turtling as well (a bot that only sits and defends must lose).

# COACHES 08:58 (the owner asked for LLM-coached bots from the first day; numbers from uncoached bots are not evidence)
The builder writes the sim, a common body of skills (focus, retreat, scouting) and plain first bots, and hands back as soon as these run and nothing is grossly broken. His own numbers are only a smoke test. Then two separate coaches, one who wants only ONE BODY to win, one who wants only BODY+SIDE to win, improve their bots against each other from watched matches; only the matches after that count for the first test, on fresh seeds.

# CHECKED BY AN OUTSIDER 09:00 (wins over everything above where they differ)
1. Size: at least 6 x 4 screens at play zoom, a small map in the corner. A body needs 60 to 90 s from home to home, raiders half of that. Light across stays 10 to 12 s.
2. The PLAYER must matter. Units shoot, dodge and keep themselves alive as cleverly as code can; the player alone decides where, when, how much to risk, when to leave. Tests: same units, better decisions win 80+ of 100; the good bot held to 10 touches a minute clearly loses to itself at 30.
3. A PUNISHER bot: strikes when much of the rival's army is away. It must beat over-raiding; measured raiding must beat passive ONE BODY. Raiding is a judgement, not simply the right answer (BODY+SIDE near 100 of 100 is a failure too).
4. One tech choice that delays the army. Greedy beats safe, safe beats rush, rush beats greedy, each 60 to 70 % blind; scouting pulls that towards 50. No automatic spending.
5. Raid of 3 on haulers: unanswered pays in 90 %; answered at once about even; answered late in between. The speed of the answer decides.
6. No clock that kills the weaker. Near fields run dry about 5:00 and drive both into the open. An end by nature only as a last net, late, rarely reached; report how often. A comeback counts only if it can be traced to a raid, an ambush or a bad attack. Early wins by a rush are allowed.
7. Defence is cheaper than attack through ONE thing with a weakness: the long gun must deploy (3 to 4 s), cannot hit what stands next to it, needs an eye for its full range; caught moving it loses to equal cost.
8. Outsiders play five matches each. After every loss: "What was your mistake, what will you change?" Pass if the answers are specific, differ, and the change shows in the next match.
Still wanted by the owner: every match has a winner; the phone; light delay; no LLM in the units.
