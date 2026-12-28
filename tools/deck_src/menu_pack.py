# 菜单用的件：标题钢板（烘进火）、九宫边框件、钢板。写进 css/skin/menu/
import json, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT='/home/claude/nominal/css/skin/menu/'; os.makedirs(OUT,exist_ok=True); PX=1.25
def save(a,n,q=84):
    im=a if isinstance(a,Image.Image) else Image.fromarray(np.clip(a,0,255).astype('uint8')); im.save('/tmp/deck/_m.webp',quality=q,method=6); d=open('/tmp/deck/_m.webp','rb').read(); open(OUT+'.'+n,'wb').write(d); os.replace(OUT+'.'+n,OUT+n); print(n,im.size,len(d)//1024,'kB')
def grade(p): n=np.asarray(Image.open(p).convert('RGBA'),np.float32).copy(); x=np.clip(n[...,:3]/255,0,1)**1.10*1.12*np.array([.95,.985,1.03]); n[...,:3]=np.clip(x*255,0,255); return n
def octo(a,c): # 削角以外全透明：贴在钢上不露黑角
    H,W=a.shape[:2]; m=Image.new('L',(W*4,H*4)); q=[(c,0),(W-c,0),(W,c),(W,H-c),(W-c,H),(c,H),(0,H-c),(0,c)]; ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in q],fill=255); a[...,3]*=np.asarray(m.resize((W,H),1),np.float32)/255; return a
for l in ('zh','en'):
    n=grade(f'out/man_title_{l}.png'); H,W=n.shape[:2]; m=Image.new('L',(W*2,H*2)); d=ImageDraw.Draw(m)
    for poly in json.load(open(f'out/man_title_{l}_2.json'))['letters']:
        d.polygon([(x*PX*2,y*PX*2) for x,y in poly[0]],fill=255); [d.polygon([(x*PX*2,y*PX*2) for x,y in r],fill=0) for r in poly[1:]]
    m=m.resize((W,H),1); M=np.asarray(m,np.float32)/255; xx=np.linspace(0,1,W)[None,:].repeat(H,0); u=np.clip((xx-.05)/.80,0,1)
    st=np.array([[168,44,8],[242,98,26],[255,134,48],[255,172,88],[255,206,146]],np.float32); f=np.stack([np.interp(u,[0,.3,.62,.86,1],st[:,c]) for c in range(3)],-1)
    rng=np.random.default_rng(4); nz=np.asarray(Image.fromarray((rng.random((7,20))*255).astype('uint8')).resize((W,H),3),np.float32)/255; f*=(.80+.34*nz)[...,None]
    sh=np.roll(np.roll(1-M,10,0),-4,1); sh=np.asarray(Image.fromarray((sh*255).astype('uint8')).filter(ImageFilter.GaussianBlur(4)),np.float32)/255; f=f*(1-np.clip(sh*1.25,0,.94))[...,None]+np.array([30,6,0])*np.clip(sh,0,1)[...,None]
    g=sum(np.asarray(Image.fromarray((np.clip(f,0,255)*M[...,None]).astype('uint8')).resize((W//4,H//4),1).filter(ImageFilter.GaussianBlur(r)).resize((W,H),3),np.float32)*k for r,k in ((2.2,.30),(9,.42)))
    a=n[...,3:]/255; n[...,:3]=np.clip(n[...,:3]*(1-M[...,None])+f*M[...,None]+g*(1-M[...,None])*a,0,255); save(n,f'title-{l}.webp',86)
n=grade('out/man_parts_1.png'); R=json.load(open('out/man_parts_1.json'))
def cut(k,ins=0): x,y,w,h=R[k]; x+=14-ins; y+=14-ins; w-=28-2*ins; h-=28-2*ins; X,Y=round(x*PX),round(y*PX); return n[Y:Y+round(h*PX),X:X+round(w*PX)].copy()
for k in ('key','key_down','key_on','well'): a=cut(k,-5 if k[0]=='k' else 0); hot=np.clip((a[...,:3].max(2)-170)/50,0,1)[...,None] if k=='key_on' else 0; a[...,:3]*=(np.array([.60,.70,.80])*(1-hot)+hot) if k[0]=='k' else 1; save(octo(a,16 if k[0]=='k' else 13.5),k+'.webp',88)
b=grade('out/man_board.png'); x,y,w,h=[round(v*PX) for v in json.load(open('out/man_board_2.json'))['board']]; save(octo(b[y:y+h,x:x+w].copy(),27),'board.webp',80)

A='/home/claude/nominal/css/skin/deck/'
for r,b,u in (('man','berth','flagship'),('slow','berth_root','root'),('fall','berth_stone','stone')):
    m=json.load(open(A+r+'.json')); P=Image.open(A+f'{r}-parts-1.webp').convert('RGBA'); T=Image.open(A+f'{r}-things.webp').convert('RGBA'); x,y,w,h=m['parts'][b]; a=P.crop((x,y,x+w,y+h)); x,y,w,h=m['things'][u]; t=T.crop((x,y,x+w,y+h)); q=min((a.width-52)/w,(a.height-52)/h)*(1.12 if r=='man' else 1.0); t=t.resize((round(w*q),round(h*q)),1)
    yy,xx=np.mgrid[0:a.height,0:a.width]; R=np.hypot((xx-a.width/2)/(a.width*.34),(yy-a.height/2)/(a.height*.32)); G=np.zeros((a.height,a.width,4),np.float32); G[...,:3]={'man':(255,150,80),'slow':(60,220,150),'fall':(140,110,255)}[r]; G[...,3]=np.clip(1-R,0,1)*70; a.alpha_composite(Image.fromarray(G.astype('uint8'))); a.alpha_composite(t,((a.width-t.width)//2,(a.height-t.height)//2)); f=np.asarray(a.crop((17,17,a.width-17,a.height-17)),np.float32).copy(); al=f[...,3:]/255; f[...,3:]=255*np.clip((al-.55)/.4,0,1) if r!='man' else f[...,3:]; save(octo(f,13) if r=='man' else f,f'fac-{r}.webp',90)
