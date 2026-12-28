# 线框全息：只留折角的边，前后分层的亮度
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
def wire(name,w,h,yaw,pitch,fit,out,col=(150,205,255)):
    d=json.load(open(f'/tmp/deck/{name}.json')); P=np.array(d['p']).reshape(-1,3,3); E={}
    for t in P:
        n=np.cross(t[1]-t[0],t[2]-t[0]); n=n/(np.linalg.norm(n)+1e-9)
        for a,b in((0,1),(1,2),(2,0)):
            k=tuple(sorted((tuple(np.round(t[a],3)),tuple(np.round(t[b],3))))); E.setdefault(k,[]).append(n)
    ed=[k for k,v in E.items() if len(v)==1 or min(np.dot(v[0],x) for x in v)<.9]
    A=np.array(ed); L=np.linalg.norm(A[:,0]-A[:,1],axis=1); A=A[L>.055]
    c,s=math.cos(yaw),math.sin(yaw); R=np.array([[c,0,s],[0,1,0],[-s,0,c]]); c,s=math.cos(pitch),math.sin(pitch); R=np.array([[1,0,0],[0,c,-s],[0,s,c]])@R
    Q=A@R.T; xy=Q[...,:2]; mn,mx=xy.reshape(-1,2).min(0),xy.reshape(-1,2).max(0); k=min(w*fit/(mx-mn)[0],h*fit/(mx-mn)[1]); ce=(mn+mx)/2; z=Q[...,2].mean(1); z=(z-z.min())/(z.max()-z.min())
    SS=3; im=Image.new('L',(w*SS,h*SS)); acc=np.zeros((h*SS,w*SS),np.float32)
    for lo in np.linspace(0,1,7)[:-1]:
        lay=Image.new('L',(w*SS,h*SS)); dr=ImageDraw.Draw(lay)
        for e,q in zip(xy,z):
            if lo<=q<=lo+1/6: p=[(w*SS/2+(v[0]-ce[0])*k*SS,h*SS/2-(v[1]-ce[1])*k*SS) for v in e]; dr.line([p[0],p[1]],fill=255,width=4)
        acc+=np.asarray(lay,np.float32)/255*(.30+.70*lo**1.5)
    a=Image.fromarray((np.clip(acc,0,1)*255).astype('uint8')).resize((w,h),1); g=a.filter(ImageFilter.GaussianBlur(5)); al=np.clip(np.asarray(a,np.float32)*1.15+np.asarray(g,np.float32)*.9,0,255)
    o=np.zeros((h,w,4),'uint8'); o[...,:3]=col; o[...,3]=al; Image.fromarray(o).save(out)

for n,y,p in (('flagship',-.55,.42),('picket',-.6,.5),('frigate',-.75,.42),('lancer',-.5,.4),('tug',-.7,.4)): wire(n,320,220,y,p,.95,f'/tmp/deck/out/holo_man_{n}.png',(170,215,255))
