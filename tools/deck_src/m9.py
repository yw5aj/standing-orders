import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
out=sys.argv[1]; m=os.environ.get('M','m9'); w=int(os.environ.get('W','915')); h=int(os.environ.get('H','412')); lang=os.environ.get('LG','zh-CN'); ask=os.environ.get('ASK','1')=='1'; n=int(os.environ.get('N','10400'))
s=serve(); base=f'http://127.0.0.1:{s.server_port}'; A='window.__so.app'
with chrome() as b:
    P=Phone(b,base,w,h,dpr=float(os.environ.get('DPR','2')),lang=lang,store={'an.progress':{'known':{},'flags':{'ship':0},'done':{f'm{i}':1 for i in range(1,9)},'lesson':9,'matches':3}})
    P.go(f'?mission={m}&nocards&unlock&seed=3&skin=deck&fake=audio'); P.p.wait_for_function("document.querySelector('#hud.drawn') && document.querySelectorAll('.dks')[0].width>400",timeout=150000)
    print(P.js(f"()=>{{const s={A}.session,g=s.game;for(let i=0;i<{n}&&!({str(ask).lower()}&&s.view.mission.ask);i++){{for(const c of g.cores)if(c.p===0)c.grip=c.max;if(i%300===0)for(const u of ['frigate','picket','lancer'])s.issue({{type:'buy',unit:u}});s.tick()}}{A}.radioQ=[];{A}.homeView(s);return [s.view.tick,!!s.view.mission.ask]}}"))
    P.wait(1500); P.js(f"()=>{A}.hud.radio('丁未','第 3221 天。单程 18。一切正常。')") if os.environ.get('SAY') else None; P.wait(900); P.p.screenshot(path=out,timeout=120000); print(P.errors[:4])
