# 把渲染出来的大图裁边、羽化、拼成图集。python3 pack.py man
import json,sys,os,glob
import numpy as np
from PIL import Image
R=sys.argv[1]; OUT='/home/claude/nominal/css/skin/deck/'; os.makedirs(OUT,exist_ok=True); PX=1.25
GR=json.load(open('grade.json')).get(R,{}) if os.path.exists('grade.json') else {}
def load(p):
    im=Image.open(p).convert('RGBA'); n=np.asarray(im,np.float32).copy(); x=np.clip(n[...,:3]/255,0,1)**GR.get('g',1.10)*GR.get('m',1.12); x=np.clip(x,0,1); t=np.array(GR.get('tint',[1,1,1]),np.float32); hot=np.clip((x.max(2)-.62)/.25,0,1)[...,None]; x=x*(t*(1-hot)+hot); n[...,:3]=np.clip(x*255,0,255); return n
def crop(n,r,fe=0,sides='ltrb'):
    x,y,w,h=[v*PX for v in r]; H,W=n.shape[:2]; X0,Y0=round(x),round(y); w,h=round(w),round(h); o=np.zeros((h,w,4),np.float32); a0,b0=max(0,Y0),max(0,X0); a1,b1=min(H,Y0+h),min(W,X0+w); o[a0-Y0:a1-Y0,b0-X0:b1-X0]=n[a0:a1,b0:b1]
    if fe:
        f=fe*PX; yy,xx=np.mgrid[0:h,0:w]; B=np.full((h,w),1e6); d=np.minimum.reduce([B]+[{'l':xx,'r':w-1-xx,'t':yy,'b':h-1-yy}[c] for c in sides])+.5; o[...,3]*=np.clip(d/f,0,1)**1.7
    return o
def cutout(a,ins,c): # 削角以外不留方形暗底，只留一圈贴着外形的软影
    from PIL import ImageDraw,ImageFilter
    H,W=a.shape[:2]; i=ins*PX; c=c*PX; m=Image.new('L',(W*4,H*4)); q=[(i+c,i),(W-i-c,i),(W-i,i+c),(W-i,H-i-c),(W-i-c,H-i),(i+c,H-i),(i,H-i-c),(i,i+c)]; ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in q],fill=255); m=m.resize((W,H),1); M=np.asarray(m,np.float32)/255
    sh=np.asarray(m.filter(ImageFilter.GaussianBlur(5)),np.float32)/255; sh=np.roll(sh,3,0)*.62; e=np.clip(np.minimum.reduce([np.mgrid[0:H,0:W][1],W-1-np.mgrid[0:H,0:W][1],np.mgrid[0:H,0:W][0],H-1-np.mgrid[0:H,0:W][0]])/7,0,1); sh*=e
    o=np.zeros_like(a); al=M*a[...,3]/255; A=al+sh*(1-al); o[...,:3]=a[...,:3]*(al/np.maximum(A,1e-4))[...,None]; o[...,3]=A*255; return o
def pack(items,W=1400):
    A={}; x=y=rh=0
    for k,a in sorted(items.items(),key=lambda q:-q[1].shape[0]):
        h,w=a.shape[:2]
        if x+w>W: x=0; y+=rh+2; rh=0
        A[k]=(x,y,w,h); x+=w+2; rh=max(rh,h)
    im=np.zeros((y+rh,W,4),np.float32)
    for k,(X,Y,w,h) in A.items(): im[Y:Y+h,X:X+w]=items[k]
    return A,Image.fromarray(im.clip(0,255).astype('uint8'))
def put(im,name,**k): im.save('/tmp/deck/_pack.webp',**k); import shutil; shutil.copy('/tmp/deck/_pack.webp',OUT+'.'+name); os.replace(OUT+'.'+name,OUT+name)
man={'px':2*PX,'lights':[]}; RJ=lambda L:json.load(open(f'out/{R}_parts_{L}.json')); rects=RJ(1); cc=rects.pop('corner_c',None)
noF={'corner','beam','voice'}
for L in range(4):
    if not (os.path.exists(f'out/{R}_strip_{L}.png') and os.path.exists(f'out/{R}_parts_{L}.png')): continue
    s=load(f'out/{R}_strip_{L}.png'); put(Image.fromarray(s.astype('uint8')),f'{R}-strip-{L}.webp',quality=GR.get('q',78),method=6)
    n=load(f'out/{R}_parts_{L}.png'); it={k:crop(n,r,12,{'corner':'lb','beam':'lb','voice':'rb'}.get(k,'ltrb')) for k,r in RJ(L).items() if not k.startswith('i_') and k!='corner_c'}
    for k in it:
        if k[:3] in('key','och') and rects['key'][1]>130 and L==1: it[k][-13:,:,3]=0
    if R=='man':
        for k in it:
            if k[:3] in('key','och'): it[k]=cutout(it[k],19,12)
            elif k[:5]=='berth' or k=='well': it[k]=cutout(it[k],14,11)
    if 'rope' in it:
        o=crop(n,RJ(L)['rope']); a=np.clip((o[...,3]/255-.62)/.34,0,1); o[...,3]=255*a*a*(3-2*a); it['rope']=o
    if R!='man' and 'corner' in it: q=it['corner']; q[int(110*PX):,:int(66*PX),3]=0; q[int(66*PX):int(110*PX),:int(30*PX),3]=0
    A,im=pack(it); put(im,f'{R}-parts-{L}.webp',quality=84,method=6); man['parts']=A; man['lights'].append(L); man['strip']=[s.shape[1],s.shape[0]]
if cc: r=rects['corner']; man['corner']=[(cc[0]-r[0])*PX,(cc[1]-r[1])*PX,cc[2]*PX]
def trim(o):  # noqa
    a=o[...,3]>14; ys,xs=np.where(a); 
    return o[ys.min():ys.max()+1,xs.min():xs.max()+1] if len(ys) else o[:2,:2]
it={}
n=load(f'out/{R}_parts_1.png')
for k,r in rects.items():
    if k.startswith('i_'):
        o=crop(n,r,3); a=np.clip((o[...,3]/255-.84)/.15,0,1); o[...,3]=255*a*a*(3-2*a); c=np.clip(o[...,:3]/255,0,1); o[...,:3]=255*(1-(1-c)**GR.get('i',1.6)); it[k[2:]]=trim(o)
if os.path.exists(f'out/{R}_units_1.png'):
    n=load(f'out/{R}_units_1.png'); u=np.clip(n[...,:3]/255,0,1); n[...,:3]=255*np.clip(1-(1-u)**GR.get('u',1.55),0,1); b_=np.clip((n[...,:3].max(2)/255-.72)/.25,0,1)[...,None]; ut=np.array(GR.get('ut',[1,1,1]),np.float32); n[...,:3]*=ut*(1-b_)+b_; ur=json.load(open(f'out/{R}_units_1.json'))
    for k,r in ur.items(): it[k[2:]]=trim(crop(n,r))
it={k:v for k,v in it.items() if min(v.shape[:2])>8}
if os.path.exists(f'out/{R}_extra_1.png'):
    n=load(f'out/{R}_extra_1.png')
    for k,r in json.load(open(f'out/{R}_extra_1.json')).items():
        o=crop(n,r,3); a=np.clip((o[...,3]/255-.84)/.15,0,1); o[...,3]=255*a*a*(3-2*a); c=np.clip(o[...,:3]/255,0,1); o[...,:3]=255*(1-(1-c)**(.62 if k=='i_shell' else 1.0)); it[k[2:]]=trim(o)
if os.path.exists(f'out/{R}_wheel_1.png'):
    n=load(f'out/{R}_wheel_1.png')
    for k,r in json.load(open(f'out/{R}_wheel_1.json')).items():
        o=crop(n,r,3); a=np.clip((o[...,3]/255-.84)/.15,0,1); o[...,3]=255*a*a*(3-2*a); c=np.clip(o[...,:3]/255,0,1); o[...,:3]=255*(1-(1-c)**GR.get('i',1.6)); it['w_'+k[2:]]=trim(o)
for f in glob.glob(f'out/holo_{R}_*.png'): it['h_'+os.path.basename(f)[len(f'holo_{R}_'):-4]]=trim(np.asarray(Image.open(f).convert('RGBA'),np.float32))
A,im=pack(it); put(im,f'{R}-things.webp',quality=86,method=6); man['things']=A
open(OUT+f'.{R}.json','w').write(json.dumps(man,separators=(',',':'))); os.replace(OUT+f'.{R}.json',OUT+f'{R}.json'); print(R,man['lights'],sum(os.path.getsize(f) for f in glob.glob(OUT+R+'*'))//1024,'kB',im.size)
