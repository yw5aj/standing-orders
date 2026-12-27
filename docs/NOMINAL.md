# 一切正常 / ALL NOMINAL — master spec (27 Dec 11:20). This file wins over every older doc.
Read docs/world/source.md (chosen draft) and docs/world/r1_*.md, r2_*.md (what five judges demanded). Player: a PhD engineer who loves StarCraft 1, 三体, 流浪地球; plays on a Pixel in Chrome, landscape, offline. Four principles: AAA standard; don't save tokens; many subagents; play it until you are satisfied yourself.

## The one law
A black hole needs mass, not density. Everything that falls in adds to the sum; past the sum the door closes, **from the exact centre, outward, at the speed of light, and nobody inside feels anything**. Nothing in the game may announce it.
**The lever of the whole game: the more dead stars you pull in, the stronger you are, and the earlier the door closes for everybody.** Every step is reasonable; no villain, no misunderstanding.

## World
A hundred trillion years on. All stars are dead: white dwarfs gone cold, neutron stars, black dwarfs, brown dwarfs. Mankind collides two brown dwarfs and lights ONE red dwarf, the only lamp in the galaxy: 四十瓦 / Forty Watts. Three civilisations, each one light year away from it, see it light up at the same moment (that is why they set out at the same moment: asking "are you coming too?" takes two years; those who wait have no place). They let go and fall towards it, 8.9 years, each dragging tens of billions of dead stars. Only one of them can stand there. One open invention: 绞索 / the winch, which exchanges momentum between two dead stars (one falls in, the other is flung out).
Honest simplifications are listed in an in-game appendix (rotation, collisions, uneven masses). 

## Factions (ids fixed: man, slow, fall)
- `man` 人类 / Mankind. Orders arrive late, so every order can carry ONE standing order (预令: 若见敌：迎战 / 后撤 / 坚守 / 合围). Few, flexible, can ignite: collide two dead stars = a lamp: light shows a region, and shows you.
- `slow` 迟 / The Slow. One mind on thirty billion white dwarfs. One order at a time, for everybody inside a circle you draw; all act at the same instant, after the light has crossed the circle. The smaller its body, the faster it thinks. A part cut off begins to think for itself: a fourth party, afraid to be taken back.
- `fall` 垂 / The Falling. Live at neutron stars on what drops. No orders at all, only trajectories: pull a sling, see the curved path in the gravity of dead stars, let go; it cannot be changed or jammed. Skill: several launches that arrive together.
Three hands on the glass, three different games. They must not feel like reskins.

## A match (skirmish, about 10 minutes; 1 v 1, and all three at once)
- The front is a piece of the falling field. It really shrinks: everything drifts slowly inward to the lamp, order delay across the map falls from about 10 s to about 5 s. Near your flagship orders are quick; far squads get them late (light rings, reuse).
- Dead stars lie on the field. Hold one and WINCH it in: income, bigger army cap, stronger core; its mass counts for everybody. The winch can also FLING one out: costs you, delays the door.
- 总数 / the sum: each side sees only what light has brought it, so the shown sum and the expected day are an estimate with an honest band (enemy pulls appear late). No alarm, no red, no sound at the moment it closes.
- Win: break a rival's hold on its core star and it is flung out: gone, mass and all (which delays the door). Win before the door closes: 胜. Door first: the match goes on as if nothing had happened for about 45 s (or until someone "wins"), then the record reads **无记录 / NO RECORD** for all, and the outpost's view is shown: slower, redder, silence. After every match a chart: who pulled how much, when, and when the door closed.
- So rush, economy and restraint form the triangle. Test hard: turtling, mutual restraint, spite (losing side pulls everything in: allowed, must be readable and stoppable by flinging or by finishing him).
- StarCraft virtues: scouting matters, army composition matters, small-group skill matters, comebacks happen, no waiting without a decision in the first minute.

## Campaign: nine missions, one clock
One clock from first to last: 0.6 days per second of play near the end; the whole fall is 3247 days, the door closes on day 3221, 26 days = the last 43 s. In the last mission the delay to the front fills what is left: **one order**. The player is never told. HUD shows two numbers side by side from mission 2: 单程 / one way (falls) and 还来得及问答 / questions left (falls faster, reaches 0).
Every mission 4 to 7 loses something that cannot come back (cut the Slow: the cut-off half asks not to be returned; call in the outpost's winch ship and the outpost will have no lamp to light; take the lamp and lose answers; a true cease-fire that cannot catch the shots already in flight). The outpost writes every day from mission 1; the daily report "一切正常" opens every mission.
Ending: outside view. Reports get slower and redder, stretch, and stop. Record table shows eight missions; the ninth: 无记录. Letters inward still arrive: "这边都好。你们那边亮吗？" Then the last choice of the outpost: light a lamp or not.
Names (owner is tired of 小满-type names; do not invent others of that kind): 丁未 Ding Wei, 27, the reporter who says "一切正常"; 骆英 Luo Ying, captain of the outpost, 17 people, one light year out; 冯克难 Feng Kenan, old chief of the winch; Marit Solheim, pilot; Hal Brannigan, quartermaster who keeps the sum. The player is 你. The Slow and the Falling each get one voice with a name the writer finds.
Tone: cold, exact, few words, people with jobs, some dry humour; no slogans, no prophecy, no lecture, nobody explains the theme. Written natively in both languages. Not any known work: no dark forest, no devices from 三体.

## Look and sound
Scale and cold: black, a sky with NO stars except embers; dead stars as dim ember/iron/blue-white bodies with real curvature of light around the heavy ones; one small warm red lamp in the middle of everything; the falling field like snow towards it. Blue-shift creeping in the sky as they fall. The hologram glass HUD stays (css/space.css), recoloured per faction. Emptiness, then in mission 9 a sky full of tens of billions of dead stars. Phone budget as before: no shadow maps, quality tiers, context loss handled.
Sound: near silence, one low held tone that has been sinking since mission 1 (gravitational redshift as music: the whole score slowly goes flat outside, stays in tune inside).

## Engineering
Branch `nominal`, worktree /home/claude/nominal. Reuse whatever helps (deterministic integer sim, light rings, bots reading only view(), renderer base, glass UI, audio kit, offline worker, harness, fonts tool), throw away whatever hinders. Files by owner; nobody commits but the lead. Two CPU cores shared: one browser at a time per agent, tests kept short. Contracts between owners go to docs/CONTRACT.md. The old game stays live on main until this one is better in every respect.

## Lead's decisions on docs/world/design_review.md (27 Dec 11:25)
The review is adopted as the design of a match; its numbers are starting points. Section 10: (1) 松手离开 / Let go: yes, as described. (2) Until the campaign is finished, a skirmish without a record shows only 无记录 and the chart, never the outpost's view. (3) Hidden offset of the base sum and stale stars: yes. (4) Light warning of falling launches: yes, never remove it. The three things to save first: the squad at a star cannot leave; the sum shown as a band; the landing ruler of the Falling. Order of work: 1v1 first, three-way second. Where the review and CONTRACT.md differ, the rules lead decides and updates the contract. Old hands' entrance on the title: 我打过星际 / I've played StarCraft-like games -> worded without a trademark: 老手入口 / I know this genre.
