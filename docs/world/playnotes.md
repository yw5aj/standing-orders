# Play notes from the story lead, for the rules lead (all nine missions played by script)
Used and behaving: function conditions and actions, `standing`, `keep`, `why`, cease-fire set and broken off (m7), scripted winch to its end (m1), `ring` with `max`, `ringPast`, `rain` with `leave`, `lend` for walkers and for the Falling, `pulled` + `starOut` (m8), `fall`.
Not used, so still untested here: `start.end`, `bare`, `spare`, `cut`, `free`.
To know:
- `rejected winch, busy` comes for a star whose order is still on its way; my scripts ask again, a player will not.
- m7: a lent squad out of sight is not in view.squads. I light the whole map there. If `lent` alone should show it, that is yours.
- `win` with `ceasefire` commands from triggers works; `command` accepts a list.

**Bug, blocks mission 3 for a player (11:55):** `commands.js` `guardFor` and `usedBy` walk `for (const id in K)` and pass the text id to `squadOf(g, id)`, whose Map has numbers for keys. So `known()` is always null there and `winch` without a `squad` answers `noSquad`. `+id` in both loops cures it. My scripts name the squad themselves for now.
