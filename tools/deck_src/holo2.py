import math
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
S=3
def save(n,lines):
    im=Image.new('L',(320*S,220*S)); d=ImageDraw.Draw(im)
    for p,a in lines: d.line([(x*S,y*S) for x,y in p],fill=int(255*a),width=4)
    a=im.resize((320,220),1); g=a.filter(ImageFilter.GaussianBlur(5)); al=np.clip(np.asarray(a,np.float32)*1.15+np.asarray(g,np.float32)*.9,0,255); o=np.zeros((220,320,4),'uint8'); o[...,:3]=(170,215,255); o[...,3]=al; Image.fromarray(o).save(f'out/holo_{n}.png')
def ball(x,y,r):
    L=[]; T=[i*2*math.pi/40 for i in range(41)]
    L.append(([(x+r*math.cos(t),y+r*math.sin(t)) for t in T],1))
    for k in (-.6,-.2,.25,.65): L.append(([(x+r*math.sqrt(1-k*k)*math.cos(t),y+r*k*.9+r*math.sqrt(1-k*k)*.28*math.sin(t)) for t in T],.55))
    for k in (.35,.75): L.append(([(x+r*k*math.cos(t),y+r*math.sin(t)) for t in T],.45))
    return L
def drop(cx,cy,L0,r,a,k):
    a=math.radians(a); f=lambda px,py:(cx+px*math.cos(a)-py*math.sin(a),cy+px*math.sin(a)+py*math.cos(a)); pr=lambda t:(math.cos(t)*L0,math.sin(t)*((1-math.cos(t))/2)**(k/2)*1.45*r); L=[]
    for m in (1,.55,.12,-.35,-.75,-1): L.append(([f(pr(i*math.pi/30)[0],pr(i*math.pi/30)[1]*m) for i in range(31)],1 if abs(m)==1 else .5))
    for t in (.7,1.2,1.7,2.2,2.6): px,py=pr(t); L.append(([f(px+py*.28*math.cos(s),py*math.sin(s)) for s in [i*math.pi/12 for i in range(25)]],.55))
    return L
def bl(P,ln): return sum([ball(*p) for p in P],[])+[(q,1) for q in ln]
P=[(70,130,22),(115,70,28),(135,150,20),(175,100,32),(215,155,24),(240,60,20),(275,115,17)]; save('slow_mote',bl(P,[[P[a][:2],P[b][:2]] for a,b in((0,1),(1,3),(3,5),(3,2),(3,4),(5,6))]))
save('slow_bulk',bl([(110,120,70),(230,100,52)],[[(110,120),(230,100)]]))
save('slow_spine',bl([(55,160,24),(100,135,30),(148,112,24)],[[(148,112),(305,40)],[(100,135),(215,55)]]))
R=[(160+math.cos(a)*r,110+math.sin(a)*r*.72) for a,r in((.3,135),(1.1,125),(2.0,125),(2.9,140),(3.8,120),(4.6,130),(5.5,138))]; save('slow_root',bl([(160,110,58)]+[(x,y,8) for x,y in R],[[(160,110),q] for q in R]))
D={'shard':[(90,140,56,20,-30),(150,65,50,19,-60),(165,145,54,21,-20),(230,90,46,18,-45),(245,165,40,16,-15)],'stone':[(160,110,95,84,-35)],'needle':[(160,110,150,24,-24)],'anchor':[(160,80,62,66,90),(165,140,78,28,78)]}
for k,v in D.items(): save('fall_'+k,sum([drop(*q,.9 if k=='stone' else 1.5) for q in v],[]))
