# 先看这里：主人定下来的（28 Dec 2026，他的原话整理）
**一定要有**
1. 光速导致的信息差
2. 部队本地是"没有 LLM 的最聪明"
3. 手机上可以玩
4. 硬科幻，很硬（规则要有物理意义，不靠巧合）
5. 必须得有胜负。竞技和战役不同：比赛怕输不怕死；关卡里情节才重要
6. 平衡用 LLM 教练带机器人，加数据分析师来调，大概四六开以内就行；不能太早分出胜负
7. 地图得大一点，同时多处战争，像星际 1
8. 美学有未来感，参考星际 1、2

**可选**
- 情节设定进展不小，但有必要可以推倒重来
- 平衡性参考现有电竞游戏

**他更早说过、一直没变的**（不在上面这张单子里，开工前跟他对一下）：正好三族，差别要非常大；中英双语；玩家要觉得输赢是自己的，不是兵的 AI 的；声音和爆炸要有劲；离线战役；以后能联机。

## 从哪开始（建议，未经他确认）
1. 先做丑的：灰方块，一族打自己，大地图，三处争夺。不画画，不写剧情，不调平衡。
2. 只回答一个问题：同时顾几处，手机上好玩吗，打完想不想再来一局？**主人不试玩，他的时间最稀缺，不要排他当测试员。** 替他把关的是：
   - 硬指标：会玩的机器人是不是真的分兵，同一时刻有几处在打，领先换几次手，一分钟要点几下
   - 几个没参与制作的"老玩家"各打一整局，不给说明，只说最大的失望，并跟星际比；说不出"想再来一局"就回去改形状
   - 能找到真人就看真人：打完自己又开一局的有多少
   - agent 说好玩不等于人觉得好玩，报告里要照实写
   过了这一关，才给他看一段一分钟的录像和一句结论。
3. 再把三族放进去，看是不是三种玩法。
4. 再请教练和数据分析师调平衡。
5. 最后才是画面、声音、剧情（大多可以从这里搬）。
这一次的顺序正好反了，所以白花了很多。每一步都要有一个人只问：这个游戏对不对，不许只问零件对不对。

---

# 一切正常 / All Nominal: state on 28 Dec 2026, paused by the owner
**Why paused.** Many tokens, little progress on what matters. The owner found every big problem himself (dead endings, story logic inside an e-sport, uncoached bots, battles too small). The reviewers were only ever asked whether parts were right, never whether the game was. Whoever goes on: ask that first.

## What the game still lacks (the owner's words)
- **Grandeur and complexity.** The whole map fits on one screen, homes 1.5 screens apart, about 100 ships at the peak, and all three coaches found only one way of playing: one clump. Model: StarCraft 1, several places alive at once, more than one screen holds. Prettier pictures alone do not answer it.
- Direction agreed on, NOT built: field about twice as large, three star fields worth holding, army about double, far fronts living by orders given beforehand (standing orders, light delay: built, but the field was too small to need them). First test: do good bots split up, in how many places is there fighting at once, can a thumb follow. Only then balance.
- Do not balance before the shape is right.

## What stands
- Branch `nominal`, tests green at the last commit. Nothing of it is published: the live page still has the old game 《天还亮着》.
- Campaign of 9 missions, story final (zh, en); art, sound, fonts, interface done for the small field.
- New end of a skirmish, the tide (`TIDE.on`, still 0): homes are torn apart, the first to break loses; no draws in many hundred bot matches. Also off: `ROOM.step` (60 = energy buys army room). Bind comes with the tide.
- `archive/league`: coached bots (best4, room = with the room line), briefs, debriefs. `archive/balance`: method, designs, data. tools/experiment.mjs plays any two bot files. tree5 = js/sim of this branch.
- Balance, small field, coached bots, 96 a pair, different settings, not confirmed: man v slow 58, man v fall 51, slow v fall 54.

## To publish the small version as it is (about half a day)
Balance numbers and the two switches on, missions 7 to 9 retuned, levels measured, fresh playtest, phone never tested, sound of the tide never heard by a person. Then `node tools/build-sw.mjs`, main.

## 盲测（28 Dec 08:55）：agent 看得出大毛病，只要有人问
四个不知情的 agent，各约十秒。两个看"规则不变、只多画小船"的前后对比图：4 分对 4.5 分；"不该是下一步，还是一坨，没有第二处战场"。两个只拿到事实清单：都说一坨对一坨是大问题（"整局只有一个决定" 55 %；"把一坨拆开"排第二，第一是找 10 到 15 个真人）。
局限：事实清单是在主人点破以后写的，里面有"兵抱成一团"这条，等于给了线索；只有四个；没人真的玩过。
做法：每定一个大方向之前，先花几分钟问三个不知情的 agent：玩一晚就不玩了，最可能因为什么？

## 规矩
- 主人明确说过的做法（例如第一天就说的 LLM 教练），要改、要推迟，**先问他**。上次改了没说，几千局成了垃圾数据。
- 任何及格线和规则，发出去之前先让一个不知情、懂星际的 agent 挑错。上次写出过"分兵必须打赢抱团"，星际里根本不成立。

## 更正（28 Dec 09:15）：上面的"盲测"不盲
派出去的 agent 开工时会自带主人最近的几句话和记忆目录。所以"四个不知情的 agent 十秒就看出来"不能当证据：他们可能看过主人说的"地图要大、多处战争"。
后来的回测（/home/claude/backtest，6 个时刻，10 份卷子）：3/6 说中，但干净的只有 1 个；两份没毛病的对照卷子也各被挑了三条大毛病。结论：是流程还是智能，判断不了。
以后要真正不知情的人，得开一个全新的、没有记忆的会话。还要让他能说"没有大问题"，不要规定必须挑三条。

## 主人的最后判断（28 Dec 09:03，项目停止）
"模型智能不够，记不住我说的关键点，没法在正确的时刻 connect the dots，同时又会 self-defend。"
灰方块只搭了地基（archive/grey），没有任何结果。单子在 archive/grey/BRIEF.md，以最后一节为准。
