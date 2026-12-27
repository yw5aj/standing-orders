# CONTRACT: js/sim for renderer, UI, bots, story, audio (owner: rules lead)
Fields may be added, never renamed without a message to the lead. All sim state is integer and deterministic. Numbers live in `js/sim/data.js` (import them, do not copy them).

## 1. Units and frame
- **256 units = 1 cell. Origin (0,0) = the lamp, the middle of the field.** x right, y down, signed. 20 ticks = 1 s.
- The field is a **circle**, radius `view.field.r` (units): about 40 cells at the start, about 20 after ten minutes. Nothing leaves it except what is flung out. Everything on it (squads, stars, cores, order targets, zones) drifts inward with it, smoothly, by itself. There is no terrain, no path finding, no map grid.
- Light: `LIGHT` = 102 units per tick (8 cells/s). Rim to rim 10 s at the start, 5 s late.
- Day: `view.day` (tenths of a day) = the clock of the world. 0.6 days per second.
- Mass: in thousandths of `billion suns`: 100000 = one hundred billion suns. One dead star on the field is the lead star of a string of about a billion; the string comes with it.

## 2. API (`js/sim/index.js`)
```
createGame({seed, map, players:[{faction, controller, team}], options, mission, carry}) -> game     2 or 3 players
step(game, [{p, type, ...}])      view(game, p)      canDo(game, p, cmd) -> {ok, reason?, eta?, cost?}      hash(game)
trace(view, {from, unit, vx, vy}) -> {path:[{x,y,t}], hit:{kind:'star'|'core'|'squad'|'end', id, x, y}, ticks}    preview of a sling, pure, uses only the view
willDelay(r) -> ticks             shipsOf(squad) -> [{i, x, y}]  (where to draw the n ships of a squad; cosmetic)
SKIRMISH_MAPS, getMap(id)         UNITS, ROSTER, ACTS, THEN ... from data.js
```
p = 0, 1, (2). **Owner 3 = STRAY**, the part of the Slow that thinks for itself. Owner -1 = nobody. `players[p].faction`: `man` | `slow` | `fall`.
Call `view()` after every step or you lose events (they are those of the last step, already delayed by light). view objects are fresh; keep and change them freely.
options (defaults): `{light:true, door:true, winch:true, buy:true}`. createGame ids: maps `three` (3 seats), `pair`, `ladder`, `eye` (2 seats); `SKIRMISH_MAPS[n].seats`.

## 3. Commands ({p, type, ...}); illegal ones come back as event `rejected {cmd, reason}`
Everybody
- `buy {unit}` queue a unit (energy is taken when it starts; up to 5 in the queue). `cancel {i}`.
- `winch {star}` pull in a star you hold: it travels to your core and stays there for good. `unwinch {star}` let go of the rope.
- `fling {star, x, y}` throw a star you hold, or one already pulled in (its id stays valid, see me.pulled), along the line towards x,y. It crosses the field, hurts what it hits, leaves, and is gone.
- `ceasefire {on}`, `answer {id}` (missions).

`man`
- `move {squad | squads:[ids], x, y, path?:[{x,y}..], mode:'attack'|'move', then:'fight'|'back'|'hold'|'surround'}` THE order. `then` is the standing order 预令: what they do **by themselves, at once** when they see an enemy. Default fight.
- `retreat {squad}`, `focusFire {squad, target}`, `ability {squad, x, y, target}`: picket `flare` (point), frigate `screen` (self), tug `ignite` (target = a brown dwarf you hold; the nearest other brown one you hold within 14 cells goes into it).
- `flag {squad|null}` go aboard another squad (3 s): orders leave from there, and you see from there.

`slow`
- `will {x, y, r, act, tx, ty}` one circle, one act for everybody inside it: `go` (march to tx,ty keeping formation, fight on the way), `strike` (all charged bodies fire at tx,ty at the same instant), `close` (draw together at tx,ty, armoured, no fire), `hold`. Acts when light has crossed the circle: `willDelay(r)`. One thought at a time (reason `thinking`); `will {act:'forget'}` drops it.

`fall`
- `launch {from, unit, vx, vy}` from = your core id or a star you hold. vx, vy in units per tick x 16; speed limits `SLING.min..max` (|v|). Cannot be changed afterwards. Units are bought by launching (no `buy`): cost and reload of that sling. canDo answers cost and wait.

Reasons: money, cap, queue, notYours, noTarget, reload, thinking, tooFar, cooldown, busy, off, dead, lines, only (faction), empty, ceasefire.

## 4. view(p)
What light has brought to p's eye. **Every squad, star and core, your own too, is shown as it was `age` ticks ago.** Draw it there; far things are old.
```
tick, day, field:{r, r0, light}, eye:{x, y, squad|null}
me: {id, faction, money, income (per s), power, cap (squads), used, queue:[{unit, ticksLeft|null}], pulled:[{id, kind, mass}], lines:{used, max},
     flag:{squad|null, x, y, movingUntil, to} (man), will:{x, y, r, act, tx, ty, t0, t1}|null (slow), slings:[{id, x, y, readyAt}] (fall), ceasefire, out}
players: [{faction, team, out (as far as you know), ceasefire, pulled (stars you know of), mass}]
squads: [{id, owner, unit, n, max, hp, hpMax, x, y, face (0..31), state:'idle'|'move'|'fight'|'hold'|'back'|'winch'|'wait', age, seen: tick, visible (false = ghost: last seen, now out of sight),
     own only: order:{type, x, y, mode, then}|null, pending (orders on their way), cd, cdMax, charge (0..100, slow), flag, tag;  fx bits UNIT_FX {screen 1, armour 2, slowed 4, crossfire 8, thinking 16, lit 32}}]
stars: [{id, kind:'white'|'iron'|'brown'|'neutron', mass, x, y, r, owner, state:'free'|'held'|'winched'|'flung'|'lamp'|'core', by (who winches), claim:{owner, prog, max}|null, age, visible}]     state 'core' = pulled in, sits at its owner's core
cores: [{id, owner, x, y, hp, hpMax, r, range, stars, age, out}]        hp = the hold on the core star
shots: [{id, owner, kind (a fall unit or 'star'|'bolt'), x, y, vx, vy, own: path? , t0}]     things in flight that you see
links: [{a, b, x0, y0, x1, y1, weak}]     the threads of the Slow (own, or seen): cut them
zones: [{id, kind:'flare'|'lamp'|'burst'|'strike'|'thought', x, y, r, t0, t1, owner}]
orders: [{id, squad, x0, y0, x1, y1, t0, t1, r, kind, then}]    own light rings in flight, as today
sight: [{x, y, r}]    circles you see into now
sum: {mass, lo, hi, limit}      best guess and honest band
door: {at, lo, hi (ticks), day, dayLo, dayHi (tenths), maybe}      expected; may lie in the past. maybe = by your own numbers it could have happened already (never goes back to false)
oneWay (ticks, lamp to rim), asks (questions and answers that still fit before door.at)
events, mission, result
```
**Nothing in view() tells that the door has closed.** No event, no field, no change of rhythm. UI, audio, renderer: do not guess it from `door.at` and do not react to it.
`result` (only when over): `{winner (-1 = nobody), reason:'flung'|'noRecord'|'mission'|'resign', apparent (who looked like the winner in the 43 s after), record}`.
`record = {doorTick|null, endTick, sum:[[tick, mass]...], pulls:[{tick, p, star, mass, kind:'in'|'out'|'gone'}], power:[[tick, p0, p1, p2]...], outs:[{tick,p}]}` = the after-match chart. Only here `doorTick` is told.

## 5. Events (after light): {tick (when it happened), type, x, y, ...}
shot {squad, target, x1, y1, kind}, hit {x, y, dmg, target, cross}, death {unit, owner, x, y}, squadLost {squad, unit, owner}, trained {squad, unit}, starHeld {star, owner, from}, starLost, winchStart {star, owner}, winchStop {star, why}, starIn {star, owner, mass}, flingStart {star, owner, x, y}, starOut {star, owner, mass}, starHit {star, x, y}, coreHit {core, owner, hp, dmg}, coreOut {owner, by}, ignite {x, y}, lampOn {star, x, y}, flare, screen, launch {id, unit, owner, x, y}, impact {unit, x, y, r, kills, together (how many arrived together)}, land {squad, unit}, willStart {x, y, r, act, t1}, willDone {act, n}, strike {x0, y0, x1, y1}, linkWeak {squads}, cutOff {squads, n} (a part began to think for itself), tookBack {squad}, orderSent {squad, eta}, orderHere {squad}, standing {squad, then, target} (a standing order went off), flagMoving, flagSet, flagLost, seen {squad, unit, owner} (first sight), rejected, gameOver, missionEvent, ask, goalDone.

## 6. Factions and units (numbers in data.js)
- man: `flagship` (the one you start on), `picket` (fast eyes, flare), `frigate` (line, screen stops stones), `lancer` (long reach, weak when close), `breaker` (against cores and heavy bodies), `tug` (unarmed: winches faster, repairs, ignites).
- slow: `node` (body, short beam), `spine` (long volley), `root` (long thread, heals, holds), `bulk` (heavy, slows what is near, against cores).
- fall, what a sling throws: `stone` (blow at one place), `shard` (cloud against light and many), `needle` (against heavy and cores), `brood` (lands as a squad that fights whatever is near), `thorn` (a mine that waits), `seed` (takes the star it hits: a new sling). `brood` and `thorn` are squads after landing, nobody can give them an order.
- Holding a star: any squad (not picket, thorn) alone within 2 cells for 4 s; nobody has to stay.
- Two shooters more than 100 degrees apart = crossfire, +35 % for everybody. Blows of the Falling within 1 s on one target grow.

## 7. Missions
Grammar at the top of js/sim/mission.js: `{id, map, players, options, start:{squads, stars, cores, money, sum, day, clock, flags}, goals, triggers:[{id, if, do, delay, repeat, times, until}], win, lose, hero}`; conditions at, flag, fired, since, any/all/not, dead, wiped, area, hp, star, pulled, sum, core, out, money, event, timer, asks, oneWay; actions say, ask, flag, goal, timer, spawn, order, command, remove, give, hurt, heal, kill, ai, star, money, sum, day, clock, field, door, reveal, wave of shots `shots`, win. `view.mission` as today: {id, goals, flags, tags, timers, ask}.

## 8. Physics (`js/sim/fall.js`, owner: physicist)
`doorDay(mass)`, `fieldScale`, redshift and delay of the outpost's letters. The match uses only integers from tables built once.
