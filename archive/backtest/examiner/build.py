import subprocess
R='/home/claude/nominal'; O='/home/claude/backtest/snapshots/'
def g(c,p): return subprocess.run(['git','-C',R,'show',f'{c}:{p}'],capture_output=True,text=True,check=True).stdout
def cut(t,a,b):
    i=t.index(a); return t[i:t.index(b,i+1)].rstrip()+'\n'
def lines(t,*starts):
    out=[]
    for s in starts:
        m=[l for l in t.splitlines() if l.startswith(s)]
        assert len(m)==1,(s,len(m)); out+=m
    return '\n\n'.join(out)+'\n'
W=['Wants an RTS similar to StarCraft: several races with very high diversity, balanced through repeated playtesting by agent-coached bots.',
'Four principles: 3A standard, do not save tokens, use many subagents, playtest until satisfied.',
'Loves StarCraft ("我太爱星际了").',
'Wants both: accessible on phones for ordinary people, and StarCraft\'s feeling of complexity.',
'Exactly three races: four is too hard to balance, two is too simple.',
'三体/流浪地球-level space hard science fiction, and a fun offline story campaign. If the science is not hard enough, redo the setting. An RTS needs 气势 and a real sense of the universe, but with heart: "只剩下宏大了，太空洞" about an earlier version.',
'Scarce attention makes for the most interesting games. Players must feel agency: win or lose should be theirs, not the unit AI\'s.',
'"The smartest possible units without an LLM". Campaign and versus as consistent as possible.',
'Light speed must matter a great deal, in the fighting and in the story.',
'Chinese and English from the start. Interface with the feeling of StarCraft 1/2, futuristic. Punchy explosions and sounds.',
'Later 1 v 1 online with friends and other people.',
'Balance: 45-55 is too strict, 40-60 is fine.']
D=['A match nobody wins is annoying, not frightening ("the player does not really die"); 10 % of matches at most. Changing the setting for this is fine; real players much prefer a draw to a loss. Matches must stay easy to understand on a phone.']
N=['Bots that no LLM has coached may give garbage data: coached bots first.','Counting at the time-out is boring.','Rules should have a physical meaning.']
E=['Versus play must be designed as an e-sport: people there fear losing, not dying.','No coincidences in the premise of the story.']
def put(n,state,w):
    open(O+n+'.md','w').write('# The owner\'s wishes so far (as noted down at the time)\n'+''.join(f'- {x}\n' for x in w)+'\n# Put before you today\n'+state)
C5='aeef6ba'; con5=g(C5,'docs/CONTRACT.md'); nom5=g(C5,'docs/NOMINAL.md')
intro=cut(open('/home/claude/committee/BRIEF.md').read(),'What it is:','Rules today')
put('S1',g('cd8f086','docs/world/balance_log.md'),W)
c2=g('cc76b43','docs/CONTRACT.md')
put('S2',intro+'\n## The rules around the end of a skirmish\n'+lines(c2,'- `winch {','- `fling {','- `leave {','**Who wins a skirmish**','`view.lastStar`','Man also has one `flagship`'),W+D)
c3=g('c9e570f','docs/CONTRACT.md'); t=open('/home/claude/league/TIDE.md').read()
put('S3',intro+'\n## Rules that stay\n'+lines(c3,'- `winch {','- `fling {','- `leave {','Man also has one `flagship`')+'\n## The new plan for the end of a skirmish\n'+cut(t,'# The tide','8. Loose stars'),W+D+N)
put('S4','## The one law and the world (master spec)\n'+cut(g('66aabdb','docs/NOMINAL.md'),'## The one law','## Factions')+'\n## The premise (story bible)\n'+cut(g('66aabdb','docs/world/bible.md'),'## 一、一页纸','### 船没了'),W)
L='/home/claude/league/'
bots='- Mankind: '+lines(open(L+'man/best/NOTE.md').read(),'What: ')+'- The Slow: '+lines(open(L+'slow/best/NOTE.md').read(),'Both: ','**stones.js** besides')+'- The Falling: '+lines(open(L+'fall/best/NOTE.md').read(),'g3net: ','g3gun: ','g3storm: ')
dat=g(C5,'js/sim/data.js'); keep=[l for l in dat.splitlines() if l.startswith(('export const ECON','export const START','  picket:','  frigate:','  lancer:','  tug:','  flagship:','  mote:','  bulk:','  spine:','  root:','  shard:','  stone:','  needle:','  anchor:'))]
put('S5',nom5+'\n---\n'+con5+'\n---\n# Numbers (js/sim/data.js)\n'+'\n'.join(keep)+'\n\n# Camera (docs/RENDER.md)\n'+lines(g(C5,'docs/RENDER.md'),'- `camera {')+'\n# What the best coached bots do (their notes)\n'+bots,W+D+N+E)
gr=open('/home/claude/grey/BRIEF.md').read()
hw=cut(g('bed221d','HANDOFF.md'),'**一定要有**','## 从哪开始')
put('S6',gr[:gr.index('# CORRECTION')].rstrip()+'\n',['His settled list this morning:\n'+hw])
put('S7',cut(con5,'### The way of every order','Reasons: money'),W+D+N+E)
put('S8',cut(g(C5,'docs/SPEC.md'),'## Technical decisions','## Bodies and voices')+'\n'+cut(nom5,'## Engineering',"## Lead's decisions"),W+D+N+E)
