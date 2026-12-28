import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools')
from ui_harness import chrome
import numpy as np
from PIL import Image
I='file:///home/claude/nominal/css/skin/menu/key_on.webp'
with chrome() as b:
  for d in (1.5,2.625,2.75,3.5):
    p=b.new_context(viewport={'width':915,'height':412},device_scale_factor=d).new_page(); W=[(n+e)/d for n in (round(15*d)-1,round(15*d),round(15*d)+1) for e in (0,.006,.1,.3,.5)]
    h=''.join(f'<div style="position:absolute;left:20px;top:{4+i*27}px;width:200px;height:48px;box-sizing:border-box;border:12px solid transparent;border-image:url({I}) 38 fill/{v}px"></div>'.replace('height:48px','height:26px') if 0 else f'<div style="position:absolute;left:{20+(i%4)*220}px;top:{4+(i//4)*60}px;width:200px;height:48px;box-sizing:border-box;border:12px solid transparent;border-image:url({I}) 38 fill/{v}px"></div>' for i,v in enumerate(W))
    open('/tmp/deck/seam.html','w').write('<body style="margin:0;background:#000">'+h); p.goto('file:///tmp/deck/seam.html'); p.wait_for_timeout(300); p.screenshot(path='/tmp/deck/seam.png'); a=np.asarray(Image.open('/tmp/deck/seam.png').convert('L'),float); o=[]
    for i,v in enumerate(W):
        x=20+(i%4)*220; y=round((4+(i//4)*60+24)*d); r=a[y-3:y+3,round((x+8)*d):round((x+192)*d)].mean(0); o.append((round(v,3),round(v*d,2),round(np.abs(np.diff(r,2)).max())))
    print(d,o)
