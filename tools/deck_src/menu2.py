import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
w=int(os.environ.get('W','915')); h=int(os.environ.get('H','412')); lang=os.environ.get('LG','zh-CN'); tag=os.environ.get('TAG','')
s=serve(); base=f'http://127.0.0.1:{s.server_port}'; A='window.__so.app'
REC="{result:{winner:0,reason:'last',record:{endTick:9000,doorTick:0,mass:[[0,4,4],[1500,8,6],[3200,14,10],[5200,22,16],[7000,30,18],[9000,36,0]],outs:[],pulls:[{kind:'in',sooner:900,tick:1500,p:0,mass:4},{kind:'in',sooner:1300,tick:3200,p:1,mass:6},{kind:'in',sooner:1700,tick:5200,p:0,mass:8}]}},me:0,players:[{faction:'man'},{faction:'slow'}],colours:['#ffd9a0','#7df0d0'],ticks:9000,won:true}"
with chrome() as b:
    P=Phone(b,base,w,h,dpr=float(os.environ.get('DPR','2')),lang=lang,store={'an.progress':{'known':{},'flags':{},'done':{f'm{i}':1 for i in range(1,5)},'lesson':9,'matches':3}})
    P.go('?skin=deck&fake=audio,render',wait="window.__so && window.__so.app && document.querySelector('.scr')"); P.wait(1500)
    P.js(f"()=>{{{A}.screens.show('result',{REC})}}"); P.wait(1200); P.p.screenshot(path=f'/tmp/deck/menu_result{tag}.png')
    P.js(f"()=>{{{A}.screens.show('appendix')}}"); P.wait(500); P.p.screenshot(path=f'/tmp/deck/menu_apx{tag}.png')
    P.js(f"()=>{{{A}.startMission({A}.missions()[2])}}"); P.wait(3500)
    for i in range(5): P.p.screenshot(path=f'/tmp/deck/menu_card{i}{tag}.png'); P.js("()=>{const n=document.querySelector('.cm-nx .next,.cm-go');n&&n.click()}"); P.wait(2600)
    print(P.errors[:5])
