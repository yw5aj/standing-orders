# How the bots play badly (from the bots lead, 28 Dec 00:40)
[M] = measured or seen in a replay, [C] = follows from the code, not measured.

All
1. [C] They march only from 6:10 on, and only when they believe they are 1.3 times as strong (`settle()` in mind.js). An all-in at 2 to 5 minutes meets nobody who reads it. After that they march until the ratio falls under 0.75.
2. [M] They underrate the enemy: only what was seen counts, old news at 60 %. In one replay the Slow marched at 6:40 against more than their own strength and lost half the army. Hide the army and they walk into it.
3. [C] Level 4 has 40 orders a minute, about one every 1.5 s. Anything that takes one order per squad comes in drops. One order for many squads (group throw, the circle of the Slow, move with `squads`) is worth far more.
4. [M] The last star decides few matches, except man v Falling (20 %). Bots neither pull in the last 50 s nor look for a way to pass the role on. Sitting still from the start does not pay (9:49 and 20:31), nor does pulling out of spite (26:34).
Man
5. [M] Against the Falling strong (51 to 70 % at the numbers tried), against the Slow weak (37 to 50 %). First thing to find: an answer to the Slow. The threads are their strength (longer threads cost man 14 points), so look at cutting them.
6. [C] The screen goes up by rule, not in time with a landing. Even with no protection against landings at all, man lost only about 7 (+-6) points to the Falling: as the bots use it, the screen hardly matters there.
Slow
7. [M] Weak against the Falling (41 to 44 %). They used to stand at home with everything as soon as one squad landed nearby, and still do whenever they are not marching: one cheap squad near their home holds the whole army.
8. [C] One big body, one thought at a time. The second thought and the guard left behind are hardly used, and the body walks in steps of 10 cells, easy to see coming.
Falling
9. [M] Until tonight they came down one by one. The group throw is used only for the march after 6:10; earlier blows are at most 4 squads. A group throw onto the home at 2 to 4 minutes is untested.
10. [C] What has landed at the enemy home stays and hangs on; nobody follows up for 10 s. Empty shells are thrown only with that road.
Test on the frozen copy, not on the live tree: /tmp/bal2/v/Z7 with setting 400 of /tmp/bal2/exp/design_confirm.json (command in /tmp/bal2/exp/play.sh). The numbers in js/sim/data.js of the tree are older and were never played with these bots.
Three seats: nothing here was tested there.
