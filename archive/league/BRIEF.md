# The league: one LLM coach per people (starts after the balance confirmation has passed)

Goal of round one: find what is broken before people do. Each coach owns one people (man, slow, fall) and wants only that this people wins.
- Input: a frozen copy of the tree (commit written here when it starts), docs/CONTRACT.md, the bots in js/bot, the experiment tool; replays as text (tools/transcript or a own log: orders, losses, mass, squads by minute). A bot sees only its view; no peeking at the true closing; no more than 40 orders a minute, so that a good thumb could do it.
- Work: watch ten lost matches, name why, write a new way of playing as a separate bot file in /home/claude/league/<people>/, play it against the OTHER two peoples' newest bots, keep it only if it wins clearly more (100 matches), repeat. Up to 5 generations or 60 minutes.
- Round robin at the end of each generation: all kept bots against all. The table goes to /home/claude/league/table.csv.
- Hunt list: early all-in, never fighting, starving the rival of stars, hiding the flagship, dark squads at the home, empty shells as bait, one unit only, leaving squads behind, the last star passed back and forth, first strike at 0:30.
- Report: the three strongest ways per people, how a person would do it by hand, what beats it. Alarm if something wins more than 65 % against everything after two generations of answers: that is a fault of the rules or numbers, with a proposal of one number to change.
- Coaches do not change rules or numbers. What survives goes into js/bot as openings and characters for the top level later, and into a library that every later balance run must face.

## Added 28 Dec 00:15 (these win over anything above)
- Play the CONFIRMED numbers, from the frozen copy named in the start message, through `tools/experiment.mjs`. Never the live tree.
- The box does 80-100 matches a minute for everybody together. First look at an idea: 40 matches. 100 only for what looks good.
- The best of many tries looks 5-8 points better than it is. Every bot you keep gets a last check on fresh seeds; only that number is reported. "Clearly better" = at least 60 of 100 on fresh seeds.
- Always say what it beats: the ordinary bots, or the other coaches' bots. The 65 % alarm counts only against the coached bots of the other two, after they had two rounds to answer.
- Also hunt: sitting still while the other side holds the last pull; pulling only early; throwing everything at the core together at 2 to 4 minutes.
- Three seats: a second round, not this one. Say so in the report.
- The bots are not language models while they play: a coach writes code between matches. Never describe it as more.

## 00:30: play now (wins over everything above)
The owner stopped all balance runs: the coaches have both cores, and there is no waiting phase. Everybody plays the numbers in /home/claude/league/setting.json (one setting, id 400, format of tools/experiment.mjs; apply it with `apply(knobs, setting)`). They are a known uneven point (ordinary bots: man v slow 37, man v fall 51, slow v fall 44); do not wait for better ones, judge a way of playing by how much it adds to those.
- At most one process each, at most 40 matches for a first look.
- Newest kept bot of each people: /home/claude/league/<people>/best/ with a NOTE.md (what it does, against whom, matches, wins). Copy the others' from there; never edit theirs.
- Rounds: answer the others' newest best. Up to 5 generations each, no clock. Two cores are shared, so think long and play little.
- Play like a good person: at most 40 orders a minute, a reaction no faster than 0.4 s, only what view() shows.

Read /home/claude/league/HINTS.md too: what the bots play badly, by people. Bots march only after 6:10 and underrate armies they cannot see: both worth punishing.

01:30: fall/best/gen2.js and net.js are in: answer them. The others may leave you a file ADVICE_<PEOPLE>_by_*.md in this directory: read it.

02:05: ALL COACHES: from your next generation on play in /home/claude/league/tree2 through its tools/experiment.mjs (`--pairs man=/path/a.mjs:slow=/path/b.js`, new --out after every edit of a bot). Two order faults are fixed there, two switches (SLIP.from, LAST.ring) stand off unless told otherwise.

# 03:12: ROUND TWO, WITH THE TIDE (wins over everything above)
Rule and reasons: TIDE.md. Contract: tree2/docs/CONTRACT.md ("tide"). Everybody plays tree2 through its tools/experiment.mjs with league/setting_tide.json (setting 400 + TIDE.on 1). No last pull any more, no throwing stars out to escape; loose stars for 60 s; about 6:30 to 9:20 every home is torn; who breaks first loses. Ordinary bots there: man v slow 43, man v fall 27, slow v fall 35 (60 each). The Falling are too strong; numbers are rebalanced after this round, so judge ways by what they ADD against the ordinary bot of your people.
Generation 3 for everybody: port your best, throw out what the tide made useless, find what it made possible (attack on a home full of loose stars; tearing first by hooks at 7:30; cutting ropes to slow the fall; pulling early and stopping in time).
Order: one process each. Hand back after the fresh-seed check with: table (wins of n) against the ordinary bots and the others' best on the same rule; three different ways that work, or say that only one does; what is dull; what looks like a fault.

# Generation 4 (short), on /home/claude/league/tree4
New since your last generation: orders and lights fixed further; the Slow's part left on hold within 8 cells of home now defends and is refitted; everybody can pay energy to wind a loose star tight (`bind {star}`, helper `bindIfWorth(view,{worth,keep})` in js/bot/mind.js); tearIn is fast. Numbers: league/setting_tide.json still. Up to 40 minutes: put the new orders into your best bot, answer the newest best of the other two (man/best/dark.mjs; slow/best/stones.js; fall/best/g3net.js), fresh-seed check of 40 each, hand back with the table and: median idle energy at 5:00.
Everything about "it sits idle": say what a person would want to buy at 4:00 that the game does not sell him.
CHANGED 06:45: generation 4 plays /home/claude/league/setting_5.json (first correction: Falling's rope 78 and hull 0.92, Slow's hull 1.0 and threads 8, base income 560) on tree4. Best against best before it: man v slow 79, man v fall 39, slow v fall 28: a plain order Falling > man > Slow, no circle. Man v slow is the worst pair and no number moves it clearly.
Final files go to <people>/best4/ (main.* and second.*), nothing else in there but what they import.
