import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
want=sys.argv[1].split(','); w=int(os.environ.get('W','915')); h=int(os.environ.get('H','412')); lang=os.environ.get('LG','zh-CN'); tag=os.environ.get('TAG','')
s=serve(); base=f'http://127.0.0.1:{s.server_port}'; A='window.__so.app'
with chrome() as b:
    P=Phone(b,base,w,h,dpr=float(os.environ.get('DPR','2')),lang=lang,store={'an.progress':{'known':{},'flags':{},'done':{f'm{i}':1 for i in range(1,5)},'lesson':9,'matches':3}})
    P.go('?skin=deck&fake=audio',wait="window.__so && window.__so.app && document.querySelector('.scr')"); P.wait(int(os.environ.get('WAIT','9000')))
    for n in want:
        if n!='title': P.js(f"()=>{{{A}.screens.show('{n}')}}"); P.wait(1500)
        P.p.screenshot(path=f'/tmp/deck/menu_{n}{tag}.png',timeout=120000)
    print(P.errors[:5])
