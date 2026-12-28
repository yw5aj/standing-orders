import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
s=serve(); base=f'http://127.0.0.1:{s.server_port}'; A='window.__so.app'
with chrome() as b:
  for l in ('zh-CN','en-US'):
    for w,h in ((740,360),(915,412),(1366,768)):
      P=Phone(b,base,w,h,dpr=2,lang=l); P.go('?fake=audio,render',wait="window.__so && window.__so.app && document.querySelector('.scr')"); P.wait(500); o=[]
      for f in ("['slow']","['slow','fall']"):
        P.js(f"()=>{{window.__so.progress.setup.foes={f};{A}.screens.show('setup')}}"); P.wait(400); o.append(P.js("(()=>{const r=e=>{const q=document.querySelector(e).getBoundingClientRect();return [q.left,q.top,q.right,q.bottom].map(Math.round)};return [r('.rgt .go'),r('.set')[1]]})()"))
        if l=='zh-CN' and w==915: P.p.screenshot(path=f"/tmp/deck/new_setup{'' if 'fall' not in f else '_three'}.png")
      print(l,w,o); P.close()
