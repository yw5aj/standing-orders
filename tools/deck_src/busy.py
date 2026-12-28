import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
f,foe,out=sys.argv[1:4]; w=int(sys.argv[4]) if len(sys.argv)>4 else 915; h=int(sys.argv[5]) if len(sys.argv)>5 else 412; lang=os.environ.get('LG','zh-CN'); n=os.environ.get('N','1500')
s=serve(); base=f'http://127.0.0.1:{s.server_port}'; A='window.__so.app'
with chrome() as b:
    P=Phone(b,base,w,h,dpr=float(os.environ.get('DPR','2')),lang=lang,store={'an.progress':{'known':{k:1 for k in ('move','buy','winch','sum','wait','fling','drag','box','plan')},'flags':{},'done':{},'lesson':9,'matches':3}})
    P.go(f'?skirmish={f},{foe},1&seed=7&skin=deck&fake=audio'); P.p.wait_for_function("document.querySelector('#hud.drawn') && document.querySelectorAll('.dks')[0].width>400",timeout=120000)
    P.js(f"()=>{{const s={A}.session;for(let i=0;i<{n};i++){{if(i%60===0){{s.issue({{type:'buy',unit:s.roster()[(i/60)%4|0]}});const o=s.view.stars.find(o=>o.state==='free');o&&s.issue({{type:'winch',star:o.id}})}}s.tick()}}const m=s.mine();{A}.input.select(m.slice(1,2).map(q=>q.id));{A}.homeView(s)}}")
    P.wait(2500); P.p.screenshot(path=out,timeout=120000); print(P.errors[:4])
