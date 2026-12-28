import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
q=sys.argv[1]; seek=int(os.environ.get('SEEK','0')); out=sys.argv[2]; w=int(sys.argv[3]) if len(sys.argv)>3 else 915; h=int(sys.argv[4]) if len(sys.argv)>4 else 412; wait=int(sys.argv[5]) if len(sys.argv)>5 else 6000; js=sys.argv[6] if len(sys.argv)>6 else ''
s=serve(); base=f'http://127.0.0.1:{s.server_port}'
with chrome() as b:
    P=Phone(b,base,w,h,dpr=float(os.environ.get('DPR','2')),store={'an.progress':{'known':{},'flags':{},'done':{},'lesson':9,'matches':3}})
    P.go(q); P.p.wait_for_function("document.querySelector('#hud.drawn') && document.querySelectorAll('.dks')[0].width>400",timeout=90000); P.wait(wait)
    if js: print(P.js(js)); P.wait(1200)
    P.p.screenshot(path=out,timeout=120000); print([e for e in P.errors][:8]); print(P.js("(()=>{const s=window.__so&&__so.session;return s?[s.view.tick,s.faction]:null})()"))
