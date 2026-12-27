# js/render for the UI (owner: graphics lead)
Same shape as before: `createRenderer(canvas, {quality:'auto'|'low'|'med'|'high'})` ->
- `frame({view, prevView, alpha, dt, real, preview, badges=true, quiet, colors})`: dt = seconds of game time since the last frame (0 while paused), `real` = seconds of wall clock (for the automatic quality; dt if missing), colors = {owner: '#rrggbb'} if you want other team colours. view and prevView straight from js/sim.
- `camera {x, y, zoom, minZoom, maxZoom, panBy(dx,dy px), jumpTo(x,y)}`: sim units, (0,0) = the lamp. 22 rows of cells fill the height at zoom 1; about 0.28 shows the whole field.
- `screenToWorld(sx,sy)`, `worldToScreen(x,y,up?) -> {x,y,on,inside}` (never mirrored), `badgeAt(squadId) -> {x,y}` centre of its badge in CSS px, `labels()` -> [{key, value, x, y, ...}]: grip (core, owner, 0..1), landIn (squad, s), cutIn (squad, s), lightIn (s). The renderer prints no text.
- `portrait(unit, faction, px)` -> canvas (cached). `setGame()` before a new match. `setQuality(q)`. `resize(w?,h?)`. `stats()`. A lost WebGL context comes back by itself; `lost` says so.
- `title(dt, {skip})` instead of frame() while the title is up; `titleReset()`. The left third stays dark and quiet for name and menu; the ring sits at 63 %, 57 %.
- `cinema(name, t, opts)` instead of frame(): t in seconds, true while it runs; afterwards it holds the last picture. `cinemaLength[name]`. Names: see the end of this file.

Drawn from view() without being asked: stars, ropes and winch progress, homes with grip ring and hooks, squads with badges (own = filled round, foe = hollow diamond; health bar has one notch per ship; dot = order on its way; second ring = flagship), throws with their path and landing place, order rings, the circle of the Slow (view.me.will), threads (weak = flickering), lamps, field edge, all events of section 5.

`preview`, all optional, world coordinates:
```
select: id | [ids]          ring, range (range:false to hide), dashed line to its order
lines:  [{pts:[{x,y}..], matchup:-1|0|1|null, dim, hex}]            an order being drawn
path:   {pts:[{x,y}..] (trace().path), ok, r, together}             a throw being aimed, landing circle
will:   {x, y, r, act, tx, ty, ok}                                  the circle being drawn
light:  {x?, y?, tx, ty, secs}                                      ring this order would need, from view.eye if x,y are missing
aim:    {x, y, r, ok, from, range, hex}     star: id     target: {x,y,r,matchup}     ping: {x,y,t0 (tick)}
```
Nothing here reacts to the door. The lamp's colour follows view.day in one smooth curve.
Look without the interface: tools/match.html?f=man,slow&live=1 and tools/look.html?s=title.
