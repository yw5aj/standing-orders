# CONTRACT v2 (27 Dec 11:30): js/sim for renderer, UI, bots, story, audio (owner: rules lead)
Built on docs/world/design_review.md. **v2 differs from v1 in: stars are not owned, they are pulled by a squad that stays; units (4 per faction); the core falls to hooks, not to guns; the Falling throw their squads; names of some fields.** Fields may be added, never renamed without a message. All sim state is integer and deterministic. All numbers are in `js/sim/data.js`: import, do not copy.

## 1. Units and frame
- **256 units = 1 cell. Origin (0,0) = the lamp, the middle of the field.** x right, y down, signed. 20 ticks = 1 s.
- The field is a **circle**, radius `view.field.r`: 48 cells at the start, 24 after twelve minutes. Everything on it (squads, stars, cores, targets) drifts inward with it, smoothly, by itself. No terrain, no path finding, no grid. Whoever stands within 9 cells of the lamp (LAMP.near) is seen by everybody.
- Light: `LIGHT` = 123 units per tick (9.6 cells/s): rim to rim 10 s at the start, 5 s late.
- `view.day` in tenths of a day; 0.6 days per second.
- Mass: small star 2, middle 4, heavy 8. The whole front starts at about 40 (1 v 1) or 80 (three-way).

## 2. API (`js/sim/index.js`)
```
createGame({seed, map, players:[{faction, controller, team}], options, mission, carry}) -> game     2 or 3 players
step(game, [{p, type, ...}])      view(game, p)      canDo(game, p, cmd) -> {ok, reason?, eta?, cost?}      hash(game)
trace(view, {squad, vx, vy, ticks}) -> {path:[{x,y,t}...every 5 ticks], x, y, ticks}      where a throw goes; pure, uses only the view
aim(view, {squad, x, y, speed}) -> {vx, vy, ticks} | null       solves a throw that lands on x,y; speed in units per tick, THROW.min..THROW.max
willDelay(r, far) -> ticks (far = distance from view.eye to the centre of the circle)            shipsOf(squad) -> [{i, x, y}]  (where to draw the n ships of a squad; cosmetic)
pullInfo(view, starId) -> {cost, now, perSec, cap, ticks, sooner}     for the long press: +now, +perSec, door sooner by `sooner` ticks
SKIRMISH_MAPS, getMap(id)         js/sim/data.js: UNITS, ROSTER, ACTS, THEN, STAR, CORE, DOOR, THROW ...
```
p = 0, 1, (2). **Owner 3 = STRAY**, the part of the Slow that thinks for itself. Owner -1 = nobody. Factions `man` | `slow` | `fall`.
Call `view()` after every step or you lose events. view objects are fresh. `SKIRMISH_MAPS` = ids, `getMap(id).seats` = 2 or 3.

Tools: `node tools/match.mjs man man normal greed 7` prints a match, `node tools/runs.mjs man,man normal,rush 40` runs many, tools/players.mjs = test players (view only).

## 3. Commands ({p, type, ...}); illegal ones come back as event `rejected {cmd, reason}`
Everybody
- `buy {unit}` (energy taken at once, up to 5 in the queue), `cancel {i}` (money back). **Reserve**: while the army is full `buy` is still taken and paid (canDo answers `reserve:true`), up to three squads wait (`ECON.reserve`; `me.reserve` = [{unit, cost}], `me.reserveMax`). They weigh nothing on the cap and nobody else sees anything of them. The first of them that finds room goes into the queue and is built in the ordinary time from then on; room through a loss is there when the light of the loss has come to the mind and its word to the core. `cancel {i, reserve:true}` gives the whole price back. `cap` is refused only when the reserve is full too; the flagship never waits. Where parts of the Slow that were cut off or left behind fill the army and fewer than two squads still obey, there is always room to build those two: without them no part could ever be taken back.
- `winch {star, squad?}` pull a star in. The squad (else the nearest free one that can) goes there and must **stay within 4 cells** until it is in; it holds its ground meanwhile. Costs 10 x mass when the order leaves (comes back as `reward`, why 'back', if it comes to nothing), gives 20 x mass on arrival, then income and cap for good. Heavy stars carry old ropes (`roped`): half the way is done and they cost nothing. Two at a time, three from 12 pulled mass on, four from 28 (me.lines.max). While it pulls a squad takes 25 % less damage. The Slow can send a squad within 20 cells of the star (WINCH.reach), the Falling pull where they have landed.
- `fling {star, x, y}` throw out a star already pulled in (me.pulled), 12 s, along the line from your core through x,y; it hits what it meets and is gone; one at a time per side. `unfling {star}` stops it, half the price is lost.
- `pledge {star, road}` once a match (`PLEDGE` in data.js; option `pledge`, off in missions): from 12 pulled mass on, one own star of mass 4 or more. It keeps its room and grip, pays no energy any more, can never be thrown out (`fling` answers `pledged`), stays in a last stand (event stand {kept: star}), and is torn off last: then the road is lost for good. The order travels from the eye to the core. Roads, two per people, one of them once a match: `double` (man) a move may carry `then2`, a second standing order that takes over when the first is done: back when it has got away, ignore on arrival, fight, hold and surround when half of what the squad had is gone. `twin` (Slow) two thoughts at once, circles of 6 cells at most (`me.will2`, `unwill {i:1}` drops the second), nobody in both. `again` (Falling) one more throw right after a landing, every 20 s for each squad. `dark` (man) pickets that have not fired for 5 s are seen within 5 cells only, or under a lamp; further away they are absent from the others' view and nobody shoots at them (fx bit dark 512). `long` (Slow) threads half as long again; the others see only those of ordinary length. `shell` (Falling) `launch {.., shell:true}` throws an empty hull, 15 energy, one every 8 s (`me.pledge.shellAt`), the squad stays where it is; to everybody else it is a squad field by field until it lands, only its owner has `shell:true` in view.squads; it sees nothing, does nothing, takes no room. Event `shell {squad, unit, owner}` when it comes down. view: `me.pledge` {star, road ('' = none or lost), next (star the order is on its way for), roads, used, from, mass}, `me.pulled[].pledged`, `stars[].pledged` (everybody's, by light). Events `pledge {star, owner, mass}` bright, `road {star, road}` to the owner alone: the others see that somebody has pledged, not what for.
- `leave {on}` let go, 松手离开: from 5:00 on, takes 20 s; stands still while a hook is on.

`man`
- `move {squad | squads:[ids], x, y, then?:'fight'|'back'|'hold'|'surround'|'ignore'}`; `then` = standing order 预令, default: the last one of that squad. **An order to go beats the standing order**: whoever is in contact when it arrives does not count as met. With hold or back nobody counts until the squad has got clear of them all; with fight or surround those it is led away from are left alone, those it is led towards are fought. **surround**: 25 % more damage only while a second own squad (not the flagship) has the same foe in reach from a direction 90 degrees or more away; no price, no waiting time. A group sent with it parts by itself: `sidesOf([{id,x,y}], x, y) -> {id: -1|1}` says who goes round which side. `retreat {squad}` (to the flagship, or home), `ability {squad}` (frigate `screen`), `flag {squad|null}` (go aboard another squad: 3 s + the way of the light), `ignite {x, y}` (two small stars of me.pulled become a lamp there, 60 s).
`slow`
- `will {x, y, r, act:'go'|'strike'|'close'|'hold', tx, ty}` one circle, one act for everybody inside; happens when light has come from view.eye and crossed the circle: `willDelay(r, far)`. `go` keeps the shape of the body, drawn together, but nobody ends up further than 4 cells (`MIND.body`) from tx,ty. `unwill {}` drops it. go = march, fighting on the way; strike = all fire one blow at tx,ty in the same tick; close = draw together at tx,ty, armoured, no fire. **hold = stay behind (留下)**: the squads in the circle become a part of their own on purpose (owner 3): they guard that place against everybody but the Slow, obey nobody, still take room in the army, and can be taken back after 60 s at the earliest (two squads within 6 cells for 5 s). go and close leave squads on a rope alone, unless the circle holds nobody else.
Man also: `recall {squad | squads}` take back the last order. It is an order like any other: a ring (kind 'recall') that arrives after the one it takes back. A squad still marching or pulling stops and holds; the price of a pull comes back only if the rope had not begun; one already fighting, hooked on, holding or gone home is `late`. Event `recalled {squad, late, x, y}` by light.
Everybody, once a match: `stand {}` the last stand, open when your core shows 70 % grip or less (me.canStand). All your pulled stars are let go (their mass leaves the sum), all hooks are torn off, besiegers within 7 cells are hit, a squad stands up for every 4 of that mass (1 to 6, `me.standN` says how many), and all your squads strike 40 % harder for 25 s (fx bit stand 128). Event `stand {owner, n, mass}`, bright. **The order travels** from the eye to the core like any other (canDo tells `eta`); until then `me.stand` = {n, at (tick)} for its owner at once, else null. When its light arrives, for him and for the others, `view.stands` has [{owner, n, mass, at, until}] (at = when it happened, until = end of the 25 s of harder blows).
**Only with three seats** (`THREE` in data.js; option `three`, off in missions; two seats know nothing of it).
- *One too many*: while nobody has fallen, all grips thin by their own table: 100 % until 3:00, 50 % at 5:00, 20 % at 7:00. At 3:00 everybody gets the event `oneTooMany {from, steps:[[tick, percent]..]}` (not somebody who already knows that one has fallen), and `view.tight` = {on, steps} stands from the start until he learns of the first fall, then null. A core goes back to `CORE.thin` when the light of the first fall reaches that core, never before; its limit leaps up, the share it holds stays, and no star is torn off by it. It follows the clock alone and has nothing to do with the sum or the door.
- (Two seats, not switched on yet: `TWO` in data.js {on, start, every, step, floor}, or for one match options.loosen = {start, every, step, floor}. All grips loosen evenly by `step` percent every `every` ticks from `start` down to `floor`, instead of `CORE.thin`; everybody keeps the share he holds. Then `view.tight` = {on, steps} stands from the start, and the event `loosening {from, steps}` comes once.)
- *What two waste, the third picks up*: when a player destroys another's squad, the third is paid 60 % of its price, a Falling third 120 %. Not for strays, not for one's own squads, not when a core falls. Event `reward {why:'drop', amount, unit, x, y}` to him alone, by light, and the money comes with it; x, y is where the squad died.
**Refit.** The army cap counts living ships only (cost x n / max). A hurt squad within 8 cells of its own core gets new ships by itself for money: 6 % of a full squad a second at half price, a third as fast while a foe is within 10 cells of the core, new ships only while there is room (`REPAIR` in data.js; fx bit refit 256). Not in missions without buying.
**Chores that go by themselves** (AUTO in data.js). `care {squad?, on}` (on by default): below 30 % health a squad goes home and comes back at 90 % (the Falling throw themselves home, with a stop if it is beyond their reach; event `standing`, then:'care'). A hurt squad that is sent somewhere by hand goes there; care waits until it is well. `rally {x, y}` (null = off): new and mended squads go there by themselves, those of the Falling are thrown there. The frigate raises its screen by itself below 60 % under fire; `ability` is for raising it earlier. `escort {on}` (man): the flagship keeps 8 cells behind the army until you move it yourself.  view: me.rally, me.escort, me.care, squads[].care. New squads take free places on an arc in front of the core, 2 to 3 cells apart.
`fall`
- `flag {squad|null}` an anchor that has come down becomes the ear: `view.eye` and all light are measured from there (3 s + the way of the light, as for man; lost with the anchor). `view.me.ear` {squad, x, y, movingUntil, to, silentUntil}.
- `launch {squad | squads:[ids], x, y}` (a place, no vx): the way there is found by itself (js/sim/relay.js, numbers in `RELAY`). Within the reach it is one throw. Beyond it the squad is thrown to a stop, and from there on to the target as soon as a hand could give that order: it has been seen to land, it has rested, the order then travels by light. No quicker and no cheaper than by hand; to everybody else it is two ordinary throws. The stop is chosen from what its owner knows: 3 cells clear of stars, 4 of a place where one will land, shy of known foes, foreign cores and the lamp. A group waits for its last one (3 s longer than reckoned, 45 s at most after the order) and lands together; whoever dies or turns for home is not waited for. A new launch, winch or throwing out ends the rest; `launch` to another place replaces it, also in the air; `recall {squad | squads}` takes back what has not been sent. canDo answers `relay:true` where a stop is needed.
  Before the order: `relay(view, {squad | squads, x, y})` -> [{squad, stop:{x,y}|null, land1, land2 (0 = one throw), path1, path2}] or null; ticks, paths as from trace(); about 1 ms. After it: `view.me.relays` = [{squad, x, y, stop|null, leg 1|2, on (that throw is under way), land1, land2}], for the owner alone. When the last of the group has been seen to land: event `relayIn {squads, n, of, spread (ticks between first and last), x, y}`, to him alone.
- `launch {squad, vx, vy, ticks}` throw a landed squad (vx, vy in units per tick x 16). Nothing can change it. It lands after `ticks`, hits everything within 2.5 cells, then fights whatever is near by itself. A throw lasts 2.5 to 12 s, reaches at most 52 cells (`THROW.reach`; aim gives null beyond it) and a squad rests 5 s after landing. Slow starts are allowed for hops up to 3 s, never on the spot (`tooFar` with `near:true` = too near). Whatever aim() returns may be thrown. Squads creep 1 cell/s by themselves, to a star within 6 cells, to a hook place, to what they fight; nobody can order them to walk. An order to throw also has to travel to a far squad at light speed (`eta`).

`rejected` may also come late, by light, from a squad that found its star taken. Everything is decided from what you know, not from the truth.

### The way of every order
No order does anything anywhere before light from the mind (`view.eye`) can have been there. The list is `COMMANDS` in js/sim/commands.js; a test goes through all of it and compares with a match without the order. canDo tells the way as `eta`. `me.sent` = [{type, at, unit?, star?, on?, x?, y?}] are the orders to one's own core that are still on their way. Orders of a mission act at once.

| order | goes to |
|---|---|
| `buy` | the core. Money and room answer at once; `me.queue` / `me.reserve` show it with `sent` (ticks until it arrives), building starts there |
| `cancel` | the core. The entry shows `back`; the whole price comes home with the light once it has been stopped, `rejected` if it was built before |
| `leave` | the core. The 20 s begin there. `me.leave` = {on, at (arrival), out}, `me.leaveAt` = out; the same whether the door has closed or not |
| `fling` | the core for a star that circles it (`me.pulled[].fling` counts from now to the throw), else the squad beside the star |
| `unfling` | the core; too late if the star has gone |
| `stand` | the core; `me.stand` |
| `pledge` | the core; `me.pledge.next` |
| `rally` | the core |
| `ignite` | the core, and from there the two stars fly to the place: 3 s, or as long as light needs. Event `lampOn` when it burns, `starBurnt {star, owner}` when they leave: they are gone from the ring and pay no more, their mass stays in the sum |
| `winch` | the squad |
| `move` | the squad |
| `retreat` | the squad |
| `recall` | the squad; what is left of a throw with a stop has not been sent and goes at once |
| `ability` | the squad |
| `launch` | the squad; a shell is thrown from beside it |
| `care` | the squads; the core for those still to be built |
| `flag` | the mind itself goes: 3 s and the way of the light |
| `escort` | acts where the mind is, in the squad that carries the flag, on what is seen from there |
| `will` | the circle: light from the mind to its far side, or across it |
| `unwill` | the mind is free at once; whoever the word does not reach before the moment acts all the same (event `unwilled {late}` to the owner) |
| `ceasefire` | missions only, never by hand |
| `answer` | missions only |

Reasons: money, cap, queue, notYours, noTarget, noSquad, thinking, tooFar, cooldown, busy, lines, early, off, dead, faction, light (lamp needs two small stars).

**Arrivals** (12:30). Dead stars keep falling in all match long (`ARRIVE` in data.js; js/sim/arrive.js): one opening star of mass 6 is seen from 0:05 and lands half way between the homes at 0:30 (`ARRIVE.open`); then the first lands at 1:10 and one every 40 s, heavier each time; one that is equally far from both cores, or a pair of halves. Each crosses the rim 30 s before it lands and is seen by all, by light. Half of its mass counts from the landing on, whoever takes it; the other half when it is pulled in. It costs nothing to pull and brings no money but **squads at once**, room or not (`pullInfo().crew`), of the kind that hauled it (`pullInfo().unit`, null while no squad is at it). `fling {star, x, y}` also works on a star that lies on the field: the squad at it throws it out along that line in less time, and its mass is gone from the sum. The shown day of the door already counts the half masses still to come. Option `arrivals` (off in missions unless set). New event `starFell {star, mass}`; record.pulls has kind 'fell'. The field starts with 16 stars (1 v 1), not 26.

## 4. view(p)
What light has brought to p's eye. **Every squad and star, your own too, is shown as it was `age` ticks ago.** Draw it there. Places move every tick: they lie between the last two ticks whose light has arrived, never early, at most one tick late; hp, prog and grip are those of the last tick that has arrived. The eye of the Slow is the middle of its body and wanders there at half the speed of light at most.
```
tick, day, field:{r, r0, light}, eye:{x, y, squad|null}
me: {id, faction, money, income (per s), power (value of living squads), cap, queue:[{unit, ticksLeft}], pulled:[{id, kind, mass, fling: ticksLeft|0}], lines:{used, max}, sooner (ticks: how much earlier the door is because of you),
     flag:{squad|null, x, y, movingUntil, to} (man), will:{x, y, r, act, tx, ty, t0, t1, n}|null, thinkUntil (slow), lampAt (tick when ignite is ready), leaveAt (tick|0), out}
players: [{faction, team, out, left, pulled:[ids known], mass}]
squads: [{id, owner, unit, n, max, hp, hpMax, x, y, face (0..31), state:'idle'|'move'|'fight'|'hold'|'back'|'winch'|'hook'|'fly', age, visible (false = ghost where last seen), fx,
     own only: order:{type, x, y, then, star}|null, then, pending, cd, cdMax, star, flag, tag, cutIn (slow: ticks until it thinks for itself, 0 = safe), eta (ticks for an order from you)}]      fx bits UNIT_FX {screen 1, armour 2, slowed 4, pincer 8, thinking 16, lit 32, sync 64}
stars: [{id, kind:'iron'|'white'|'neutron', mass, x, y, r, state:'falling'|'free'|'winched'|'core'|'fling'|'gone' (falling: on its way in, with land = tick of landing, tx, ty = place; not to be pulled before), by (whose rope, -1), prog, progMax, age, stale (true = not looked at for 15 s), roped, sent (your order is on its way), slot (state 'core': its place in the ring round the core; x, y move with it: draw it there)}]
cores: [{id, owner, x, y, grip, gripMax, r, hooks:[{squad, owner, prog, progMax, on}], age, out, leaveAt}]
flying: [{id (squad), owner, unit, n, x, y, vx, vy, age, own only: ticksLeft, path, tx, ty}]     squads of the Falling in flight, everybody's, in sight or not, as soon as their light arrives (where they land is not told); and flung stars (unit:'star')
links: [{a, b, x0, y0, x1, y1, weak}]     threads of the Slow
zones: [{id, kind:'lamp'|'burst'|'thought', x, y, r, t0, t1, owner}]
orders: [{id, squad, x0, y0, x1, y1, t0, t1, r, kind, then}]    own light rings in flight
sight: [{x, y, r}]
rings: [{id, x, y, r, max, t0, t1}]     free circles of light (missions)
sum: {mass, lo, hi, etaLo, etaHi, at, stale}      eta in ticks from now, 0 = "any time". at = best guess (tick)
oneWay (ticks, lamp to rim), asks (questions and answers that still fit before the END of the fall, 43 s after the guessed door; computed from this player's own guess, never from the true door)
canLeave, clock, still (for trace and aim), events, mission, result
```
A squad of yours whose death light has not told you yet still stands in view and still takes orders (they arrive nowhere). Same for a star that somebody has already pulled in.
**Nothing in view() tells that the door has closed.** No event, no field, no change of rhythm. UI, audio, renderer: no reaction to etaLo = 0 beyond the word.
`result` is per player: null until the light of the last fall has reached him (its owner knows at once; the same view brings coreOut and gameOver). The match goes on for whoever has not seen it, and the record is closed at the tick of the fall. `result` (only when over): `{winner (-1 = nobody), reason:'flung'|'left'|'tipped'|'draw'|'mission' ('noRecord' only with option `tips:false`), tipper (who brought in the last star, only with 'tipped', or -1), shutAt (tick of the closing, 0 = it had not closed), closedFor (ticks from the closing to the end), apparent (= winner), record}`.
**Who wins a skirmish** (option `tips`, off in missions). A home flung out, or a rival who lets go, is a win for the other, before the closing and after it. If more than one home still stands 43 s after the closing, whoever finished the last pull before it has lost ('tipped'): a finished rope, also on a star that fell in or was torn off; not a landing by itself, not salvage. **Throwing a star out** (any star, also one from the field, also in a last stand) hands the role back to the player before; a star torn off by hooks does not. With three seats the last pull among those still standing counts; of the others the one whose home is hurt least wins (whole percents of grip), then the lighter one, else a draw. **'draw' (平局)**: nobody ever pulled, nobody is left to hand the role to, or the last pulls of two players were closer in time than light needs between their homes.
`view.lastStar` = {owner, star, mass, tick} | null: who, as far as this player's light tells him, holds that role now. It goes on after the closing exactly as before.
`record = {doorTick|null, endTick, base, sum:[[tick, mass]...], mass:[[tick, m0, m1, m2]...], power:[[tick, p0, p1, p2]...], pulls:[{tick, p, star, mass, kind:'in'|'out'|'gone'|'torn', sooner (ticks)}], outs:[{tick, p, how:'flung'|'left'}], firstShot, flings, hooks, ranks:['won'|'flung'|'left'|'tipped'|'lost'|'draw'|'noRecord'...]}`. Only in the result is the closing told (`shutAt`, `doorTick`).

## 5. Events (after light): {tick (when it happened), type, x, y, ...}
shot {squad, target, owner, x1, y1, unit}, death {unit, owner}, squadLost {squad, unit, owner}, trained {squad, unit}, winchStart {star, owner}, winchStop {star, owner, why}, starIn {star, owner, mass}, flingStart {star, owner, tx, ty}, starOut {star, owner, mass, torn (1 = torn off where nobody can pull: gone for good)}, starTorn {star, owner, mass} (torn off a core at 75, 50, 25 % grip; it lies free in front of it), flingStop, starHit {star, squad|core}, reward {amount, why:'winch'|'out'|'back'}, hookOn {core, owner, squad}, hookOff {core, squad}, gripLow {core} (own, at half and quarter), leaveStart, leaveStop, coreOut {owner, by, how}, lampOn {owner}, lampOff, screen {squad}, fed {squad, hp} (the Falling: a landing beside a star or at home mends), launch {squad, unit, owner, vx, vy}, land {squad, unit, owner, dmg, together (1, 2, 3)}, willStart {r, act, t1}, willDone {act, n, sync}, strike {squad, x1, y1}, linkWeak {squad, ticksLeft}, cutOff {squad, owner, unit, left (true = on purpose)}, tookBack {squad}, apartLost {squad, unit} (a part cut off has died: its room is free), truce {owner, on}, orderSent {id, squad, kind, then, tx, ty, eta}, orderHere {id, squad, kind}, standing {squad, then, target} (to whoever commands the squad alone), flagMoving, flagSet, flagLost, seen {squad, unit, owner}, rejected, gameOver, missionEvent, ask, goalDone.

## 6. Units: fast beats far beats heavy beats fast, 25 % each. About 100 energy a squad
| | fast | heavy | far | special |
|---|---|---|---|---|
| man | `picket` | `frigate` (screen: 6 s of 60 % less damage, also against landings) | `lancer` | `tug` (pulls 1.6 x, mends, hardly armed) |
| slow | `mote` | `bulk` (slows what is near) | `spine` | `root` (thread 14 cells instead of 8, mends) |
| fall | `shard` | `stone` | `needle` | `anchor` (after landing it holds what is near in place) |

Man also has one `flagship`. Core: grip 1300 + 10 x mass, home repair and home damage grow with mass; any squad that stands within 5 cells for 10 s hangs a hook, 10 grip per s each, 3 at most; 3 s under fire cuts it. Where the besiegers within 10 cells are three times what defends the core for 6 s, it slips (cores[].slip): hooks pull three times as hard and cannot be cut. From 6:00 to 10:00 every grip shrinks to half.

## 7. Missions (live)
The full grammar is the comment at the top of js/sim/mission.js. Everything of docs/world/story_needs.md "Rules" is in: `ring` + `ringPast` (`view.rings:[{id,x,y,r,max,t0,t1}]`), api functions, tagged stars (`start.bare:true` + `start.stars:[{kind,x,y,tag,p}]`), tags instead of ids in `order` and `command`, free scripted pulls, `ceasefire` per player, `lend:{tag,p}` / p:-1, `throw:{p,unit,x0,y0,x,y,ticks,land,known}`, `standing`, `keep`, `start.campaign` (tenths of a day; day, oneWay and asks then come from fall.js and there is no sum and no door), `win` with `why` (`result.why`).
`view.mission` = {id, goals, flags, tags, stars, timers, ask, deny, rain:[{id,name,key,x,y,r,p,ticksLeft}] (announced stones)}. Own or lent squads carry `lent`. In a campaign mission `view.sum` is null. `createGame({mission, carry:{flags}})`: the flags of earlier missions; a mission's own keepFlags are never given back to it, its start.flags win. No last stand in missions unless `options.stand:true`. With `options.winch:false` a star torn off is lost and told as starOut, at most one a tick. start.players[p].grip in percent. `remove` lets a squad go out of sight with its light, without an event.
Timed order of mission 9: `if:{day:32216.05}, do:{ring:{id:'last', ticks:600}}`, then `if:{ring:'last'}` when it has reached the rim.

## 8. Physics (`js/sim/fall.js`, owner: physicist)
Used for the campaign, the letters and the record; the match uses its square-root law in integers. In missions view.oneWay and view.asks may come from it (start.clock).

## 9. Where the rules differ from the design review, and why
- Stars never run out: with 26 at the start 90 % were pulled in by about 3:12 and the door stopped being a question (docs/world/fun.md).
- Third and fourth rope at 12 and 28 mass, more grip, home repair and home damage per mass, 25 % less damage while pulling: greed never won against a normal player before (0 of 12). A star must be felt in a fight.
- Hooks tear a star off at 75, 50 and 25 % grip: raids pay before the kill, trophies can be lost, the sum falls again.
- Two heavy stars beside the lamp, half pulled and free: people meet in the first minute. Everybody within 9 cells of the lamp is seen by all.
- The Slow starts 14 cells out and may send a squad 20 cells to a star, or it never reached the middle. Its thought also waits for the light from the middle of its body.
- The Falling are fed by landing beside a star or at home: they cannot walk home to mend, and with equal numbers they lost 40 of 40 to man.
- Hidden offset 3 (three-way 4) instead of 4 and 6: the band was wider than wanted.
- The end of a lost match: nobody liked the last minute (fun.md). The core slips when nobody defends it, and the loser has one last stand.
- `surround` had become 25 % for nothing: now it needs two real directions. The Falling hopped on the spot every second: throws are longer, rarer and heavier, and they creep the last steps.
