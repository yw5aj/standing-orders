import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
w=int(os.environ.get('W','915')); h=int(os.environ.get('H','412')); lang=os.environ.get('LG','zh-CN'); tag=os.environ.get('TAG','')
s=serve(); base=f'http://127.0.0.1:{s.server_port}'; A='window.__so.app'
with chrome() as b:
    P=Phone(b,base,w,h,dpr=float(os.environ.get('DPR','2')),lang=lang,store={'an.progress':{'known':{},'flags':{},'done':{f'm{i}':1 for i in range(1,9)},'lesson':9,'matches':3}})
    P.go('?skin=deck&fake=audio,render',wait="window.__so && window.__so.app && document.querySelector('.scr')"); P.wait(1200)
    def shot(n): P.p.screenshot(path=f'/tmp/deck/st_{n}{tag}.png')
    P.js(f"()=>{A}.screens.show('campaign')"); P.wait(900); shot('map')
    P.js(f"()=>{{const a={A};a.screens.show('epilogue',{{mission:a.missions()[3],won:true,flags:{{}},ticks:9000}})}}"); P.wait(2200); shot('epi')
    P.js(f"()=>{{{A}.screens.show('outside',{{then(){{}}}})}}"); P.wait(2500); shot('log')
    P.js(f"()=>{{{A}.startMission({A}.missions()[2])}}"); P.wait(3000)
    for n in ('rep','let','say','tab','led'): shot(n); P.js("()=>{const n=document.querySelector('.cm-nx .next,.cm-go');n&&n.click()}"); P.wait(2500)
    print(P.errors[:5])
