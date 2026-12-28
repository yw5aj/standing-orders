import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools')
from ui_harness import chrome
import numpy as np
from PIL import Image
I='file:///home/claude/nominal/css/skin/menu/key_on.webp'
V={'eps':'EPS','eps x.3':'EPS','eps y.3':'EPS','eps w.3':'EPS'}
with chrome() as b:
  for d in (1.5,2,2.625,3):
    p=b.new_context(viewport={'width':915,'height':412},device_scale_factor=d).new_page(); s=round(15*d)/d
    h=''.join(f'<div style="position:absolute;left:{round(20*d)/d+(.3 if i==1 else 0)}px;top:{round((10+i*60)*d)/d+(.3 if i==2 else 0)}px;width:{round(200*d)/d+(.3 if i==3 else 0)}px;height:{round(48*d)/d}px;box-sizing:border-box;border:12px solid transparent;border-image:url({I}) 38 fill/{v.replace("EPS",str((round(15*d)+.006)/d)+"px")}"></div>' for i,v in enumerate(V.values()))
    open('/tmp/deck/seam.html','w').write('<body style="margin:0;background:#000">'+h); p.goto('file:///tmp/deck/seam.html'); p.wait_for_timeout(300); p.screenshot(path='/tmp/deck/seam.png'); a=np.asarray(Image.open('/tmp/deck/seam.png').convert('L'),float)
    for i,k in enumerate(V):
        y=round((10+i*60+24)*d); r=a[y-3:y+3,round(28*d):round(212*d)].mean(0); j=np.abs(np.diff(r,2)).max(); x=round(120*d); q=a[round((10+i*60)*d)+round(7*d):round((10+i*60+41)*d),x-3:x+3].mean(1); print(d,k,'across',round(j,1),'down',round(np.abs(np.diff(q,2)).max(),1))
