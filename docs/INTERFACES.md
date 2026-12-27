# Interfaces. Owners may add fields, never rename without telling the lead.
Coordinates: integers, 256 units = 1 cell. Map about 96 x 54 cells, origin top-left, x right, y down. Times in ticks (20 per s).

## js/sim/index.js (owner: sim)
```
createGame({seed, map, players:[{faction, controller:'human'|'bot', team}], options:{units:'plain'|'stance'|'auto', link:true, fear:true}, mission}) -> game
step(game, commandsForThisTick)          // commands: [{p, type, ...}]; invalid ones are ignored and reported in events
hash(game) -> uint32
view(game, playerIndex) -> what that player may legally know (used by HUD, renderer AND bots; bots must not read game directly)
canDo(game, p, command) -> {ok, reason}  // reason is an i18n key suffix
```
Commands: move{squad, path:[{x,y}...], mode:'attack'|'move'|'burn'}, retreat{squad}, stance{squad, stance:'hold'|'skirmish'|'preserve'}, focusFire{squad,target}, ability{squad, x, y}, faction{slot:0|1, x, y, squad, target}, strike{x,y}, load{squad, transport}, land{transport,x,y}, pickup{transport,squad}, tideOrder{squad, order}, priority{lane:'army'|'expand'|'tech'}, buy{unit}, upgrade{squad}, disband{squad}, claim{well}, tech{fork, choice}, buildRelay{x,y}, cutLine{line}, scout{x,y}, steady{squad}, ceasefire{on}, all commands accept squad:'all' where sensible.
view: {tick, me:{faction, money, income, cap, power, lanes, focusless..., abilities:[{id, ready, cd, charges}], strike, tech, core}, tide:{phase:'flood'|'ebb', ticksLeft, next}, squads:[{id, owner, unit, level, n, max, hp, hpMax, x, y, linked, lostTicks, lastSeen:{x,y,tick}, uncertainty, stance, state, morale:'ok'|'shaken'|'rout', reason, order, cd, cargo}], units:[{id, squad, owner, type, x, y, hp, face, state, fx}], structures:[{id, kind:'core'|'well'|'relay'|'gate'|'tech'|'node'|'building', owner, x, y, hp, hpMax, low, state, miners, timers}], lines:[...], links:[{x,y,r,owner}], zones:[{kind, x, y, r, t0, t1}], heat:[...], fog:Uint8Array, events:[...], result}
Events: {tick, type, ...} e.g. shot, hit, death, squadLost, minersKilled, minersAttacked, linkLost, linkBack, abilityCast, tideWarning, tideTurn, strikeCalled, strikeWarning, strikeLand, claimed, techDone, seenTech, burned, rout, gate, coreHit, gameOver, missionEvent, rejected.
js/sim/data.js: all numbers (units, factions, economy). js/sim/maps.js: maps {w,h,terrain(cells: 0 low,1 high,2 cliff,3 deep), wells, gates, centre, starts, relays}.

## js/bot/index.js (owner: bot)
createBot({faction, level:1|2|3, style, seed, apm}) -> {think(view) -> commands[]}. Deterministic, called each tick, obeys apm and 300 ms delay.

## js/render/index.js (owner: render)
createRenderer(canvas, {quality}) -> {setGame(mapInfo), frame({view, prevView, alpha, dt, preview, camera}), screenToWorld(sx,sy)->{x,y}, worldToScreen(x,y), camera:{x,y,zoom, panBy, jumpTo}, resize(), dispose(), portrait(unitType, faction)->canvas}. preview = drag line, arrow, ability circle, link circles, matchup colour.

## js/ui/ (owner: ui)
main.js boots; screens: title, skirmish setup, campaign, options (language, units mode, link/fear, quality, sound, left-handed), HUD, pause, result with one turning point. input.js turns touches/mouse/keys into commands. i18n.js: t(key, vars), setLang, dictionaries in js/i18n/{zh,en}.js, one namespace per owner.

## js/audio/index.js (owner: audio)
createAudio() -> {unlock(), onEvents(events, view, camera), setMood({intensity, tide, faction}), ui(name), setVolume({music,sfx}), suspend(), resume()}. All synthesised.

## js/story/ (owner: story)
missions.js: {id, map, players, start, win(gameView), triggers[]}; deterministic triggers run inside the sim via game.mission; radio lines are i18n keys.

# Sim details (published by the sim owner; the shapes below are what js/sim really returns)
Unit ids. ebb: warden (礁卫 heavy), slinger (梭手 ranged), ferry (渡贝 fast+transport), caller (唤流者 special, vortex), leviathan (堤兽 siege). wane: hulk (殉炉者 heavy), thrower (投炭手 ranged), tinder (火绒 fast), stripper (拆骨匠 special), furnace (炉车 siege). chord: piler (桩兵 heavy), arbalest (线弩 ranged), glider (滑梭 fast), mender (修络师 special), bell (响钟车 siege). Plus type `scout` in view.units.
Exports of js/sim/index.js: createGame, step, hash, view, canDo, getMap(id), MAPS (ids). All numbers: js/sim/data.js (UNITS, ROSTER, ABILITIES[UNITS[x].ability], FACTION_ABILITIES[faction][slot], TECH.forks[faction][fork], STRIKE...). `aim` there says how to aim: self | point | none | structure | squad | node.
Player index p = 0 or 1. Ids: squads, units, structures and lines are numbers, stable for life. Events are only those of the last step: call view() after every step (or collect events). view() objects are fresh; fog is shared and must not be written.
Extra commands: slowmo{on} (view.me.slow; the UI runs the sim clock at 0.3x while it is true; the sim drains and refills view.me.focus), cancel{lane} (drop the queue of a lane), faction{slot, squad, target, x, y, choice} (wane burnDown: target = structure id, choice 'cash'|'troops'; sacrifice: squad dies, target = squad id that frenzies; chord sling: squad + target = structure id; overload: target = structure id), pickup{transport, well} (take the miners away), tideOrder{squad, order:{type:'move'|'retreat'|'stance'|'ability'|'land'..., ...}} (order null clears), steady costs focus.
Spending: each lane has its own purse. buy/upgrade use army, claim/buildRelay use expand, tech uses tech. A command that is legal but not yet affordable is queued (max 3 per lane) and runs when the purse is full enough; canDo then says {ok:true, queued:true}.
Terrain: 0 low, 1 high, 2 cliff (nobody), 3 deep (hover units only; crossing it drained is slow).

## Sim: as built (27 Dec, second pass)
Exports also: SKIRMISH_MAPS. createGame accepts players:[{faction, squads:[unit ids]}] (own starting squads) and mission (below); options also take strike, tech, endgame, units5 (false = no buying).
Orders. `move` takes `claim: wellId`: a standing order to dig in on arrival, link or no link. Use it whenever a squad is sent to a free well: no neutral well lies inside the starting circles, so a later `claim` is refused with noLink. `tech.choice` is an id or the index 0|1. Order given out of link = courier; canDo then says ok or courierBusy.
view.me: id, money, income (per s), cap, power, priority, purse/lanes {army,expand,tech}, queue [{lane,type,...}], training [{unit,ticksLeft}], rebuild (Chord: {rate, list}) , reserve (Wane, ticks), focus, slow, ceasefire, wellsConn, rescued, abilities [{id,ready,cd,cdMax,charges}], strike {ready,cd,cdMax,open,pending:[{x,y,r,at}]}, scout {state:'home'|'out'|'dead',cd,x,y}, tech [{id,done,state,ticksLeft}|null], core.
view: also players [{faction,team,ceasefire}], end {at,hurry,on,drain}, mission {id,goals,flags}, scout. result carries stats, alive and log (only after the end). tide.live = false when no Ebb plays (tide is scenery then).
squads: own ones add power, leaving (ticks spent outside, lost at 30), shaking, focus, tideOrder, cdMax, aboard, inTransport, miners, landCast, rooted, rage, courier {x0,y0,x,y,t0,t1}. Out of link x, y, hp, n are those of the last report; its units are listed only where other eyes see them. Foes add visible (false = ghost, up to 10 s old).
units: moving, state 'shoot' while firing, fx = bits {slowed 1, stunned 2, shield 4, rage 8, burst 16, fast 32, rooted 64} (UNIT_FX in js/sim/view.js).
structures: kinds core, well, relay, gate, centre, tech. state ok|building|stopped|burnt|overload; prog/progMax; timers {stop,burn,over,immune}; claim {owner,prog,max} on gates; main (0|1|-1), no (index in map.wells), r, linked, rate, tech, seen. Foreign ones are as last seen.
lines: {id, owner, a, b, x0,y0,x1,y1, cut (down now), saw (0..60, being cut)}; of a foreign line only the stretch in sight. zones: t0 cast, at = takes effect, t1 = over; a foreign strike appears 3 s before landing.
More events: unloaded, dropped, boarded, courierSent/Here/Lost, report, wavering, rallied, structLost, structHit, relayDone, wellBack, minersAway, minersSafe, zoneLand, sling, slingLand, slingCut, lineCut {how:'self'|'enemy'}, lineBack, overload, queued, queueRun, trained, upgraded, scoutLost, salvaged, sacrifice, fallBack, ceasefire, tideOrder, endgameSoon, endgame, goalDone. strikeLand.kills is 0 where the player cannot see.
Missions run inside the sim (full grammar at the top of js/sim/mission.js): {id, map, players, options, start:{tide:{phase,ticksLeft}, players:[{money,charges,capPlus}], squads:[{p,unit,level,x,y,n,hpPct,stance,tag,order,aboard,linked}], wells:[{i,p,miners}], gates, relays, tech}, goals:[{id,key,if}], triggers:[{id,if,do,delay,repeat}], win, lose}. if: at, flag, fired, tide, money, rescued, wiped, dead, well, gate, fewer, area, event, any/all/not. do: say {key via `say`, who, ms, x, y, look}, spawn, order, command, flag, money, tide, well, gate, goal, win. Functions of a read-only api are allowed; they must be pure and integer. start replaces the standard set-up; start.standard = true keeps it.
Tools: tools/match.mjs playMatch(), tools/scriptbot.mjs (test script, not the game's bot), tools/lab.mjs (duels), tools/bench.mjs.
