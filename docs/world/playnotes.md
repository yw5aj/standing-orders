# Play notes from the story lead, for the rules lead (all nine missions played by script)
Used and behaving: function conditions and actions, `standing`, `keep`, `why`, cease-fire set and broken off (m7), scripted winch to its end (m1), `ring` with `max`, `ringPast`, `rain` with `leave`, `lend` for walkers and for the Falling, `pulled` + `starOut` (m8), `fall`.
Not used, so still untested here: `start.end`, `bare`, `spare`, `cut`, `free`.
To know:
- `rejected winch, busy` comes for a star whose order is still on its way; my scripts ask again, a player will not.
- m7: a lent squad out of sight is not in view.squads. I light the whole map there. If `lent` alone should show it, that is yours.
- `win` with `ceasefire` commands from triggers works; `command` accepts a list.

**Fixed since (checked 12:1x), was a block in mission 3:** `commands.js` `guardFor` and `usedBy` walk `for (const id in K)` and pass the text id to `squadOf(g, id)`, whose Map has numbers for keys. So `known()` is always null there and `winch` without a `squad` answers `noSquad`. `+id` in both loops cures it. My scripts name the squad themselves for now.

## Mission 1 with real touches (12:0x), plain map renderer
Plays from the first card to 胜 in 4:19 **with one fix that is not in the tree** (js/ui/input.js is the UI lead's). Without it nothing can be ordered to a star in missions 1, 2 and 4 to 8, where `winch` is denied: a squad dragged onto a star asks for `winch`, gets `off`, and the order is dropped. In `refresh()`, just before `const T = a.foe || a.core || a.star;`:
`if (a.star && (s.view.mission && s.view.mission.deny || []).includes('winch')) { a.world = { x: a.star.x, y: a.star.y }; a.star = null; }`
Also seen: `mission.hide` / denied `buy` still show money, army and the four build plates; radio plates cover the "若见敌" label of the wheel; with the full renderer in software the browser is too slow to judge timed gestures.
