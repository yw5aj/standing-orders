# js/render for the UI (owner: graphics lead)
Same shape as before: `createRenderer(canvas, {quality:'auto'|'low'|'med'|'high'})` ->
- `frame({view, prevView, alpha, dt, real, preview, badges=true, quiet, colors})`: dt = seconds of game time since the last frame (0 while paused), `real` = seconds of wall clock (for the automatic quality; dt if missing), colors = {owner: '#rrggbb'} if you want other team colours. view and prevView straight from js/sim.
- `camera {x, y, zoom, minZoom, maxZoom, panBy(dx,dy px), jumpTo(x,y)}`: sim units, (0,0) = the lamp. 22 rows of cells fill the height at zoom 1; about 0.28 shows the whole field.
- `screenToWorld(sx,sy)`, `worldToScreen(x,y,up?) -> {x,y,on,inside}` (never mirrored), `badgeAt(squadId) -> {x,y}` centre of its badge in CSS px, `squadBox(squadId) -> {x, top, bottom, left, right}` where its ships really are on the screen (null if out of sight): put a badge's lower edge at top - 10, `labels()` -> [{key, value, x, y, ...}]: grip (core, owner, 0..1), landIn (squad, s), cutIn (squad, s), lightIn (s). The renderer prints no text.
- `portrait(unit, faction, px)` -> canvas (cached). `setGame()` before a new match. `setQuality(q)`. `resize(w?,h?)`. `stats()`. A lost WebGL context comes back by itself; `lost` says so.
- `title(dt, {skip})` instead of frame() while the title is up; `titleReset()`. The left third stays dark and quiet for name and menu; the ring sits at 63 %, 57 %.
- `cinema(name, t, opts)` instead of frame(): t in seconds, true while it runs; afterwards it holds the last picture. `cinemaLength[name]`. Names: see the end of this file.

Drawn from view() without being asked: stars, ropes and winch progress, homes with grip ring and hooks, squads with badges (own = filled round, foe = hollow diamond; health bar has one notch per ship; dot = order on its way; second ring = flagship), throws with their path and landing place, order rings, the circle of the Slow (view.me.will), threads (weak = flickering), lamps, field edge, all events of section 5.

`preview`, all optional, world coordinates:
```
select: id | [ids]          ring in the squad's own colour, dashed line to its order
drag: bool                  an order is being dragged: only then the dashed range ring is drawn
wheel: bool                 the wheel is open: all marker and light rings sink to 15 %
lines:  [{pts:[{x,y}..], matchup:-1|0|1|null, dim, hex}]            an order being drawn
path:   {pts:[{x,y}..] (trace().path), ok, r, together}             a throw being aimed, landing circle
will:   {x, y, r, act, tx, ty, ok}                                  the circle being drawn
light:  {x?, y?, tx, ty, secs}                                      ring this order would need, from view.eye if x,y are missing
aim:    {x, y, r, ok, from, range, hex}     star: id     target: {x,y,r,matchup}     ping: {x,y,t0 (tick)}
```
Nothing here reacts to the door. The lamp's colour follows view.day in one smooth curve.
Look without the interface: tools/match.html?f=man,slow&live=1 and tools/look.html?s=title.

## Rings: at most two at one place
Home: grip dial + light ring at half (while letting go: grip dial + countdown). Pulled-in stars: none. Squad: one ring, selection .42 in its own colour, or the flagship's; a foe: its dashed ring. Star: free .4 of the light, full only when pulled, flung or `preview.star`, then + dial. Mass 4 is drawn 1.35 x as wide as mass 2.

## Several squads in one place
Squads of Mankind and of the Falling that lie on top of each other are drawn beside each other (at most 6 cells off, clear of homes and stars; those at work on a star stay). Only the picture: the rules and `view()` keep their places. `squadAt(id)` gives where a squad is drawn, in the units of view(), or null; `squadBox(id)` follows the ships. Use one of them to pick a squad by finger.

## The tide (`js/render/tide.js`)
Only while `view.tide.on`. Read: `cores[]` (grip, gripMax, age, owner, place), `tide.on, from, settle`, `stars[].boundAt`. Never the sum, never the closing. Stress = 1 - grip/gripMax, the same scale for both homes and all peoples: long along the line to the middle (1.1 to 2 times), narrow across, thin in the waist, open at both ends; streams, cracks (black gaps, dull ember deep inside from about half; the green seams of the Slow go out) and the beat (2.4 s to 0.55 s) grow with it. A rival's home is as old as its light.
A loose star hangs up to 1.6 times as far out on a slack rope and swings; bound, the rope winds tight and it comes to rest within a second. `starAt(id)` gives where a home's star is drawn (units of view(), or null): use it for marks and for the finger. `beat(owner)` counts the beats of a home that the tide is pulling (undefined before); a beat falls on every whole number.
`coreOut {how: 'torn'}`, ms: 0-450 breath held, the waist closes; 450 it parts, one flash without needles; 450-4200 a string of lumps and a stream run out each way along the fall, the gap between them stays black. One faint line of light runs outward, seen only from 10 cells on. The ships of that home go dark and drift, they do not explode. 'flung' and 'left' look as before. After the result the rules may stand still; the picture runs on with `dt`.
`tools/match.html?tide=1` plays it.

## The dial round a star
Line = work done, dots = still to do; it never looks closed before it is. Own colour, a bright head and a tail: somebody is pulling now. Grey, no head, no tail: that much is done and nobody is pulling (a star let go, or a heavy one that comes half pulled). No dial: untouched. A rival's star whose crew this eye cannot see stays drawn as pulled.
The Slow in a crowd: less glow so bodies can be counted, one dashed ring for foes standing together, hurt squads shine and think more dimly.

## In flight, and out
A star still falling in: a dim body with a grey trail, no ring; the interface's clock circle is the bright thing. A home flung out (`coreOut`): two rings of light in the loser's colour run over the field and pass the eye, and the place on the screen, about a second after it is told; gone after 7 s.

## Deaths, hits, landings (`js/render/blasts.js`)
Everything comes from the view's `events` (`death squadLost land starHit starTorn stand cutOff coreOut shot`); the picture never holds the rules up. Beats in ms after the event, shared with audio:

| event | dark | hit | then |
|---|---|---|---|
| shot arrives | | 0 | |
| death, light ship | | 0 | debris 60-500 |
| death, heavy ship | 0-60 | 60 | second 210, debris to 1100 |
| squadLost | 0-60 | 60 | second 190, pieces to 900 |
| land, 1 / 2 / 3 together | - / 60 / 80 | 0 / 60, 150 / 80, 150, 230 | the last is the big one |
| cutOff | | snaps 0 70 130 180 | burst 240 |
| starTorn | 0-70 | 70 | second 260, grinding to 1800 |
| coreOut | 0-80 | 80 | second 420, third 900, debris to 4000 |
| stand | 0-80 | 80 | wave 80-900 |

At most 3 full flashes in any second; more are drawn at 22 %. `frame({calm: true})` draws flashes at a quarter to a third, with no dark beat, camera kick or shove; left out, it follows the system's reduced-motion setting. `tools/blast.html` plays each one by a tap. Motion is checked by `python3 tools/motion_check.py` (exit 0).

How each people dies: Mankind bursts and leaves hull (nose, stern, wall, rib) that turns for three seconds; the Slow never burst, their threads part, light after light goes out and dark balls drift; the Falling keep going the way they were going. One small ship is half a squad's end or less.

A star with `pledged` stands in a slowly turning triangle and is barred to its home by a double line, for every eye that may see it; event `pledge` welds it shut. `fx & 256` (refit): welding sparks. `fx & 512`: lights out, a bare hull lit only by the lamp. An empty hull of the Falling is drawn exactly like a real squad in flight; only a `shell: true` in the owner's own `squads` marks it, and event `shell` splits a thin skin without a blast. Event `reward` with `why: 'drop'`: up to three small scraps in the player's own colour drift from x, y to that player's own core, fewer when many come at once; nothing else is drawn there.

## `setInset({left, top, right, bottom})` and `lampDir()`
CSS px that the interface covers. `camera.x, camera.y` then lies in the middle of what is left; `worldToScreen`, `screenToWorld`, `squadBox`, `badgeAt`, `labels()` follow; zoom and angle stay. Title, films and portraits do not move. `lampDir()` gives `{x, y, k}`: where the lamp is in the picture last drawn (CSS px, also outside it) and how much of its light reaches the middle, 0..1; the same object each time, free to read every frame.

## Films: `cinema(name, t, opts)`
| name | length | what |
|---|---|---|
| `opening` | 21 s | two brown dwarfs meet (touch at 6.2), the lamp (full at 9.4), its light runs out and reaches man, the Slow and the Falling at the same instant (about 12.7); two seconds later all three let go |
| `outside` | 17 s, then holds | the field from the outpost: slower, redder, dimmer, gone; the ring of bent light only when everything is dark. `opts.k` 0..1 sets how far it has got, to follow the log lines |
| `lamp` | 24 s, then holds | last choice, taken: touch at 4.2, the ring round the unseen from 6.4, pull back, three far patches begin to move together at 17.7 |
| `dark` | 15 s, then holds | last choice, not taken: they pass each other. `opts.ship: true`: only one is left |
| `rim` | 12 s | the three rims, as a film of its own |
`title(dt, {lamp:false})`: the title after the campaign, without the lamp. All start from black except `rim`; none ends in white. Sound times: as in the table.

## Mission 1, `rimFalls`
Staged inside frame(), no call needed. With the radio event of `story.m1.still` (at the latest with the flag) the eye draws back for 2.6 s until it holds all three rims; at the flag all three begin to fall in the same second. While it runs `labels()` holds `{key:'scene', name:'rim', value 0..1}`: fade the HUD by value, keep the radio line, take no touches on the field. Badges go by themselves.
`view.rings` (stop order, cease-fire) are drawn as large rings of light.

In a skirmish the sky's colour follows match time only (docs/world/leaks.md 3); in missions view.day.
