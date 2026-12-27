# Standing Orders / 天还亮着 — build spec (lead's decisions; overrides the other docs where they differ)
Read order: this file, command.md (smart units, link, fear, stances), rules.md (sections 7 and 8 win over earlier sections), story.md.

## Product
Phone-first (landscape, Pixel/Chrome, 6 in) sci-fi RTS, single player vs bots, fully offline after first load, zh/en from day one. Same rules in campaign and skirmish: missions may change only map, starting forces, win condition. No LLM or network at runtime. Desktop uses the same rules plus hotkeys.
Quality bar: AAA feel. Four principles: 3A standard, don't save tokens, many subagents, playtest until satisfied (focus: balance).
Player's scarce resource is attention. Units are smart at HOW; the player decides WHY, WHEN TO LEAVE, WHAT TO TRADE. Units never cast abilities by themselves.

## WORLD CHANGED 27 Dec 02:40 — read docs/story.md first. This section wins over everything below.
The ice moon is gone. Battles happen in open space over a river of fire between a red giant and a white dwarf. The owner's words: "no 气势, no sense of the universe" (old version) and "only big, too hollow" (next version). He wants both scale and heart.
**Theme map (rules stay, look changes).** Deep terrain = the river of fire (sails and light craft cross it, others may not); cliffs = dam towers, wreck fields; high ground = the crest near the balance point; wells = plasma taps with visible tugs instead of miners; relays = beacons; tide = the giant swells and shrinks, the river widens and brightens at flood, darkens at ebb; vortex = magnetic eddy that pulls ships in; orbital strike = a flare called from the star, still 20 s. Water → 火 / plasma as currency name "光料 / Lumen".
**One unit = a warship kilometres long, a walking tower, a sail wider than a city.** Scale must be readable: tiny lit windows, tugs, escorts, a planet or star edge filling part of the screen, ships as small dark shapes against fire. Quiet black space around, light always comes from the giant (red, one side) and the dwarf (white-blue, other side).
**Light rule (new, on by default; option light: true|false).** You are somewhere: your flag flies on the core, or on one of your squads ("坐镇 / fly your flag here"). An order reaches a squad after distance/20 cells per second (max about 5 s), shown at once as an arrow plus a ring of light spreading from the flag; the squad acts when the ring touches it. The flag squad acts at once and carries a small link circle. Moving the flag: takes 3 s aboard a squad; if that squad dies the flag returns to the core and no orders go out for 8 s. Taps always get instant feedback. A later order never overtakes an earlier one. Out of link = old rules (last order, stance, courier).
**Title:** zh 《天还亮着》, en "Standing Orders".
**Deadline: the owner plays on his phone at about 08:00 PST and flies to China that evening with only the phone, two weeks. Playable, offline and stable beats complete.** Publishable state at every handover.

## Factions: exactly three, owner's decision (ids are fixed; display names live in i18n only)
- `ebb` 朔 / Ebb: time. Tide 45 s up, 45 s down. Link radius x1.5 at flood, x0.5 at ebb. Tide order: one stored order per squad, fires at the next turn of tide even without link. Faction abilities: early tide (5 s warning, 3 per match), fall back.
- `wane` 望 / Wane: stock. Starts rich, burns wells/buildings for cash or troops, never gets it back. Smallest link; being out of link costs no morale. "Burn" attack out of link: faster, no new orders until arrival, no rout. Burning buildings look like a squad's heat on enemy sensors for 30 s. Faction abilities: burn structure into troops; sacrifice one squad to frenzy another.
- `chord` 弦 / Chord: space. Wells and nodes joined by lines; shared morale in the net; free rebuild through ONE queue (2 + 1.5 x connected wells power/s); accidental cut = -25 morale and 3 s regroup, deliberate cut = none and a short burst. Faction abilities: sling (one squad along lines to any node in 3 s, visible, interceptable), overload node.
Five unit types each: a heavy, a ranged, a fast, a caster/special, a siege (see rules.md section 4; faction renames above apply). Triangle: fast > ranged > heavy > fast, +-25%.
Signature play that must feel great: Ebb transport drops a caster on enemy miners, vortex on landing, one tap to leave.

## Orbital strike (all factions, skirmish and campaign)
Mothership is 3 million km away: 10 s out, 10 s back. Player picks a spot; the strike lands exactly 20 s later. Telegraphed to the enemy only for the last 3 s. Long cooldown (120 s from 3:00). It rewards predicting where the enemy will be. Never add lag to the player's taps anywhere.

## Economy
One currency. 9 wells: 1 main each, 7 neutral (4 low, 3 high), 2 tide gates + centre point (endgame rules in rules.md s.7). Visible miners at each held well; kill them = well stops 60 s and the raider steals 60; same well immune 60 s.
Income is split by a three-way priority: army / expand / tech; the chosen one gets 70 %, the others 15 % each. Max 5 squads, start with 2; power cap 300 at 0:00, +150 per min, max 1200 (wane starts at 500 cap); squads have levels 1 to 3.
Two tech forks (~2:00, ~4:30), pick one of two; tech is a visible building, destroyable, rebuildable.
Match target 8 to 10 min. Core destroyed = win.

## Attention tools
Slow motion (0.3x) costs a regenerating "focus" bar. Pause exists for real life, orders are disabled while paused. One alert at a time; tap jumps there.
Test switch in options: units = plain / stance-driven (default) / full auto. Link+fear can also be toggled for the A/B/C playtest in command.md s.10.

## Technical decisions
- Plain ES modules, no build step, no runtime CDN. three.js vendored in vendor/. GitHub Pages from main, root folder; all URLs relative. Service worker with a versioned cache.
- Rendering: three.js, fixed tilted camera, no rotation, instanced low-poly procedural art, no external assets. NO SHADOW MAPS (they crash the owner's Pixel 10 GPU driver); fake with blobs. Handle webglcontextlost. Target 60 fps mid, floor 30; auto-lower pixel ratio.
- Sim: 20 steps/s, integer only (1/256 cell), no Math.random/Date/float trig, seeded RNG, iteration by id, state hash. Runs in Node with no DOM. Render interpolates and must never write sim state.
- Text only through i18n keys; zh and en written natively; English can be 1.8x longer, layouts must cope.
- Tests: node --test in tests/. Balance runs in worker_threads, 2 cores available. Browser checks: one headless Chromium at a time, close it when done, never kill processes you did not start.

## Bodies and voices (three factions are all human, three thousand years apart; at first sight the player should doubt it)
- Ebb: low, broad, sealed, no faces, crawling ice gear, moves in pulses like breathing; acknowledges by knocking through ice.
- Wane: the only ones shaped like us, upright, patched from ship plates, visibly losing parts; clipped worn radio tones.
- Chord: long-limbed, weightless-born, hanging from lines, hardly touching the ground, moving in linked groups; plucked chords from several units at once.
Silhouette, gait and rhythm carry this, not colour. Voices have no words. (Whether the story hides that they are human is the owner's call, still open.)

## Working rules for every agent
Work already on disk is yours to continue: read it first, a last write may be partial. Publish usable pieces early. Do not commit; the lead commits. 2 CPUs, no GPU: one headless Chrome at a time (/usr/bin/google-chrome through Python playwright, flags --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist), close it when done. Never kill processes you did not start. Final reply under 300 words with measured facts and honest weak points.
