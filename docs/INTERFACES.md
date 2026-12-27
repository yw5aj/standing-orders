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
