# Debrief, coach of the Falling (setting 400, two seats, after generation 2)

**Worst to face.** Man's trap once the dive has failed: we won 50 of 50 matches that ended before 2:00, and only 19 of 50 of the later ones. We come out of a failed dive with no stars. Part of that is selection (the harder matches last longer). Of the Slow I have met no coached bot; a plain one that merely stays at home already holds us to 33 of 60.

**What of mine nobody can beat.** I do not believe there is one. The dive looks like it (90 of 100 against ordinary Slow, 69 of 100 against trap), but nobody has answered it yet, and staying at home for a minute is an answer against the Slow side of it.
The one I trust more is the net: 44 of 60 against trap, without surprise. He must stand at a rope to pull, we see it, one order brings four squads down together. Its answer should be three guards, spread out; not played yet.

**Wins but is dull.**
- The dive: over at 0:52 (Slow) or 1:10 (man), 8 orders in the match I watched. Exciting once, then no stars, no door, no game. The loser learns nothing in his first minute.
- The last two minutes of long matches: both sides throw out star after star so as not to hold the last pull. 5 of 48 ended with nobody winning. It is bookkeeping, and hard to follow for a watcher.
- Sitting at home: dull, and it loses as well (9 of 24 against man).

**One thing I would change, if I did not care who wins.** The tripled, uncuttable hooks (`SLIP`) should not work in the first two minutes. Early raids would still tear off a star and hurt, but a core could not fall before anybody has played. As a single number: `SLIP.times` 3 to 2. Neither is tested. Check with 100 matches of gen2 against trap and against the Slow, and see whether the net stays where it is; if early wins stay above 60 %, the cause is the hooks themselves, not the slip.
Runner-up: a field star thrown out should not pay for one's own pulls, only stars from one's own ring. That would end the throwing contest.

**For people, not bots.** Two traps I fell into: `care` sends a squad home while your own order is on its way, and it ends up on the rim; and a group order is refused whole if one squad is busy. A player will call both a bug.

**How far to trust this.** The dive and gen2 were checked on 100 fresh seeds each, net on 60. The dropped ways had 24 tries each. "Guess" and "should" mean not played.
