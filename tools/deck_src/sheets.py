EXPO=0.9; random.seed(4)
SZ={'flagship':.80,'picket':1.25,'frigate':1.12,'lancer':.98,'tug':1.12}
ROT={'flagship':(-58,0,20),'picket':(-38,0,30),'frigate':(-60,0,-38),'lancer':(-66,0,18),'tug':(-68,0,28)}
def sun(az,el,col,e,ang=12):
    d=bpy.data.lights.new('s','SUN'); d.color=col; d.energy=e; d.angle=math.radians(ang); o=link(bpy.data.objects.new('s',d)); v=Vector((math.cos(math.radians(az))*math.cos(math.radians(el)),math.sin(math.radians(az))*math.cos(math.radians(el)),math.sin(math.radians(el)))); o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
AZ=[172,120,60,8][LIGHT]   # 灯在屏上的方向：左、左上、右上、右
def lightup(k=1,f=1):
    sun(AZ,4.5,(1,.47,.20),9*k,6); sun(98,40,(.76,.86,1),2.0*f,14)
    area(W/2,-H*.9-260,700,W/100*1.6,(.74,.84,1),W/2000*820*f,to=(W/2,H/2),sy=3)
def catcher():
    bpy.ops.mesh.primitive_plane_add(size=60,location=(W/200,H/200,0)); o=bpy.context.object; o.is_shadow_catcher=True
RECT={}
def part(n,x,y,w,h,m=14): RECT[n]=[x-w/2-m,y-h/2-m,w+2*m,h+2*m]
def bolts(ps,z=46):
    for x,y in ps: bolt(x,y,z)
def key(x,y,w,hh,mat,z=66,on=False):
    plate(rr(x,y,w,hh,12),2,z,mat,5)
if SCR=='man' and SHEET=='strip':
    plate(box(-60,8,W+60,H+60),-30,6,'base',3)
    cut=[box(a-2,30,a+2,H+60) for a in (570,1430)]; plate(box(-60,32,W+60,H+60).difference(unary_union(cut)),6,46,'deck',3)
    plate(box(-60,8,W+60,36),0,74,'lip',10); plate(box(-60,37,W+60,42),20,49,'och',1)
    for i in range(-2,48): plate(rr(1000+(i-23)*44+22,21,16,14,3),60,82,'lip',3.5)
    pass
    plate(unary_union([Polygon([(x0+i*13,96),(x0+i*13+7,96),(x0+i*13-3,140),(x0+i*13-10,140)]) for x0 in (640,1270) for i in range(8)]),44,46.6,'dark',.5)
    bolts([(a+s,y) for a in (570,1430) for s in (-16,16) for y in (62,200,340)]); lightup()
if SCR=='man' and SHEET=='parts':
    catcher()
    def frame(n,x,y,w,h,mat,z,floor='dark',hot=False,rim=8):
        plate(rr(x,y,w-4,h-4,9),1,8,floor,1); plate(rr(x,y,w,h,11).difference(rr(x,y,w-2*rim,h-2*rim,8)),2,z,mat,3)
        if hot: plate(rr(x,y,w-7,h-7,9).difference(rr(x,y,w-12,h-12,8)),z-3,z+3,'hot',.5)
        part(n,x,y,w,h)
    frame('berth',80,62,96,84,'key',50); frame('berth_sel',220,62,96,84,'key',60,hot=True)
    frame('cover',360,62,96,84,'key',44); plate(rr(360,62,74,62,7),10,38,'deck',3); plate(rr(360,62,40,7,2),36,43,'lip',1.5)
    frame('well',540,62,180,100,'lip',50,rim=9)
    for i,(n,m,z,on) in enumerate([('key','key',62,0),('key_down','key',26,0),('key_on','key',62,1),('och','och',62,0),('och_down','och',26,0),('och_on','och',62,1)]):
        x=100+i*168; y=191; plate(rr(x,y,136,106,14),0,7,'dark',1); key(x,y,126,96,'key',z); part(n,x,y,136,106)
        if m=='och':
            st=unary_union([Polygon([(x+38+j*11,y-60),(x+43+j*11,y-60),(x+27+j*11,y+60),(x+22+j*11,y+60)]) for j in range(2)]).intersection(rr(x,y,112,82,9)); plate(st,z-1,z+.8,'stripe',.2)
        if on: plate(rr(x,y,116,86,9).difference(rr(x,y,111,81,8)),z-2,z+3,'hot',.5)
    # 灯座、导缆器、螺栓
    for n,x,on in (('lamp_on',700,1),('lamp_off',750,0)):
        plate(Point(x,50).buffer(13).difference(Point(x,50).buffer(9.4)),2,24,'key',3); ball(x,50,6,9.2,'hot' if on else 'dead',.8); part(n,x,50,26,26,10)
    x,y=860,70; plate(rr(x,y,76,50,10),2,50,'key',5); [tube([(x+s*15,y-30,58),(x+s*15,y+26,58)],11,'clamp') for s in(-1,1)]; bolts([(x+a,y+b) for a in(-31,31) for b in(-16,16)],50); part('fairlead',x,y,80,64)
    # 右上铸件：圆心 (1290,130)；左边的梁另用九宫
    cx,cy=1290,130; c=Point(cx,cy); q=Polygon([(cx-190,-60),(cx-190,66),(cx-126,66),(cx-92,150),(cx-26,cy+116),(W+80,cy+134),(W+80,-60)]).buffer(6,join_style=1).buffer(-3,join_style=1); hole=c.buffer(96,quad_segs=40)
    slab(q.difference(hole),2,42,'deck',4); e=q.difference(q.buffer(-13,join_style=1)); slab(e.difference(box(cx-200,-80,cx-172,50)).difference(c.buffer(100)).buffer(-.5).buffer(.5),26,62,'lip',5)
    plate(c.buffer(108,quad_segs=40).difference(c.buffer(94,quad_segs=40)),36,80,'key',5); plate(c.buffer(94.5,quad_segs=40).difference(c.buffer(92,quad_segs=40)),36,72,'bolt',.8); plate(c.buffer(100),0,2,'dark',1)
    for i in range(36):
        a=i*math.pi/18; bpy.ops.mesh.primitive_cube_add(size=1,location=(X(cx+math.cos(a)*101),Y(cy+math.sin(a)*101),.80),rotation=(0,0,-a)); o=bpy.context.object; o.scale=(.07 if i%3==0 else .04,.014,.012); o.data.materials.append(M['warm' if i%9==0 else 'bolt'])
    bolts([(cx-104,86),(cx-50,cy+92),(cx+120,cy+112)],42); RECT['corner']=[cx-190,0,W-(cx-190),cy+150]; RECT['corner_c']=[cx,cy,92,0]
    # 梁：贴着屏幕上沿的一段，九宫横拉
    b=box(860,300,1040,400); plate(Polygon([(880,280),(880,340),(902,366),(1100,366),(1100,280)]),2,42,'deck',4); plate(Polygon([(880,280),(880,340),(902,366),(1100,366),(1100,352),(908,352),(894,335),(894,280)]),26,62,'lip',5); RECT['beam']=[866,300,190,84]
    # 左上喇叭
    g=Polygon([(-40,260),(118,260),(118,372),(96,400),(-40,400)]); plate(g.difference(Point(50,342).buffer(31)),2,42,'deck',4); plate(g.difference(g.buffer(-9,join_style=2)),26,60,'lip',4)
    k=Point(50,342); plate(k.buffer(38).difference(k.buffer(29)),26,60,'key',4); plate(k.buffer(30),0,3,'dark',1); [plate(k.buffer(29).intersection(rr(50,342+i*9,58,4.6,1)),14,30,'lip',1) for i in range(-3,4)]; bolts([(102,372-46),(102,354)],42); RECT['voice']=[0,304,134,112]
    # 动作：都是绳和铁的一个动作
    def pin(a,b,z=2): plate(Point(a,b).buffer(8),z,z+26,'lip',2); plate(Point(a,b).buffer(4.5),z+22,z+29,'bolt',1)
    row=470; gx=lambda i:70+i*110
    def ic(n,i,r=0): RECT['i_'+n]=[gx(i)-52,row+r*110-46,104,92]; return gx(i),row+r*110
    def bent(pts,z=12,r=5,p=16): cable([(a,b,z) for a,b in pts],r,4,p)
    x,y=ic('fling',0); pin(x-40,y+24); bent([(x-40+72*t,y+24-46*t**2.1) for t in [i/20 for i in range(21)]]); ball(x+34,y-20,18,16,'key'); tube([(x+34+17*math.cos(a),y-20+7*math.sin(a),20+14*math.cos(a*.5)) for a in [i*math.pi/16 for i in range(33)]],2,'hot')
    x,y=ic('leave',1); pin(x-40,y-22); pin(x+40,y-22); bent([(x-40+80*t,y-22+48*(1-(2*t-1)**2)**.8) for t in [i/40 for i in range(41)]])
    x,y=ic('letgo',2); tube([(x+18,y-40,18),(x+18,y+2,18)]+[(x-2+20*math.cos(t),y+2+20*math.sin(t),18) for t in [math.radians(v) for v in range(9,205,9)]],6.5,'key'); ball(x-20,y-6,18,7,'hot'); bent([(x-44,y-30),(x-37,y-2),(x-41,y+30)])
    x,y=ic('all',3); [ship('picket',x+a,y+b,26+c,40,(-20,0,14)) for a,b,c in((16,-24,0),(16,24,0),(-14,0,14))]
    x,y=ic('recall',4); plate(Point(x-20,y).buffer(20),2,20,'key',3); [tube([(x-20+13*math.cos(a),y+13*math.sin(a),22+k*7) for a in [i*math.pi/14 for i in range(29)]],4,'wire') for k in range(2)]; plate(Point(x-20,y).buffer(7),20,42,'clamp',2); bent([(x-20,y-14),(x+14,y-14),(x+30,y-6),(x+34,y+6),(x+26,y+16),(x+10,y+18)],24,4.5); plate(Polygon([(x+16,y+6),(x-2,y+18),(x+16,y+30)]),18,32,'hot',2)
    x,y=ic('board',5); tube([(x-22,y-34,16),(x-22,y+34,16)],4.5,'clamp'); plate(Polygon([(x-18,y-32),(x+34,y-26),(x+24,y-10),(x+34,y+6),(x-18,y+2)]),10,20,'flag',2); ball(x-22,y-36,16,6,'hot')
    x,y=ic('ignite',6); plate(rr(x,y+24,26,18,4),2,26,'clamp',3); plate(rr(x,y+34,18,8,2),2,20,'lip',2); ball(x,y-6,18,21,'hot'); [tube([(x+math.cos(a)*29,y-6+math.sin(a)*29,14),(x+math.cos(a)*37,y-6+math.sin(a)*37,14)],2.6,'warm') for a in [math.radians(v) for v in (180,225,270,315,0)]]
    x,y=ic('screen',7)
    for r,m in ((42,'key'),(28,'key')):
        w=Point(x-22,y).buffer(r,quad_segs=30).difference(Point(x-22,y).buffer(r-9,quad_segs=30)).intersection(Polygon([(x-22,y),(x+60,y-62),(x+60,y+62)])); plate(w,4,28,m,2.5)
    plate(Point(x-24,y).buffer(8),2,24,'hot',2)
    x,y=ic('stand',8); tube([(x+20*math.cos(t),y+4+20*math.sin(t),18) for t in [i*math.pi/20 for i in range(41)]],6.5,'key'); plate(rr(x,y+16,44,30,5),6,34,'clamp',4); plate(Point(x,y+14).buffer(5),32,37,'hot',1); bent([(x,y-40),(x,y-18)],18,5)
    x,y=ic('closex',9); [tube([(x-20,y-20*s,16),(x+20,y+20*s,16)],6,'key') for s in(1,-1)]
    x,y=ic('pause',10); [plate(rr(x+s*11,y,9,34,2),4,14,'hot',1) for s in(-1,1)]
    # 散件：资源＝一颗拴着的死星；兵力＝系缆桩；完成；去
    for i in range(11): spot(gx(i)-26,row-34,130,(1,.90,.78),2.4,.12); spot(gx(i)+30,row+20,90,(.6,.78,1),.8,.12)
    cable([(520,600,20),(1060,600,20)],9,5,45); RECT['rope']=[610,586,360,28]
    x,y=ic('money',0,1); ball(x,y,20,22,'key'); tube([(x+31*math.cos(a),y+12*math.sin(a),20+20*math.sin(a+.6)) for a in [i*math.pi/20 for i in range(41)]],3,'hot',True)
    x,y=ic('power',1,1); ship('picket',x,y,40,44,ROT['picket'])
    x,y=ic('go',2,1); plate(Polygon([(x-26,y-9),(x+4,y-9),(x+4,y-26),(x+32,y),(x+4,y+26),(x+4,y+9),(x-26,y+9)]),4,24,'hot',3)
    x,y=ic('check',3,1); plate(LineString([(x-24,y+2),(x-6,y+20),(x+26,y-20)]).buffer(7,cap_style=2,join_style=2),4,22,'hot',2)
    lightup()
if SCR=='man' and SHEET=='units':
    for i,k in enumerate(['flagship','picket','frigate','lancer','tug']):
        x=110+i*200; y=120; ship(k,x+{'flagship':6,'lancer':-6}.get(k,0),y,80,76*SZ[k],ROT[k]); RECT['u_'+k]=[x-95,y-70,190,140]; spot(x-60,y-70,300,(1,.86,.70),16,.3); spot(x+70,y+40,200,(.5,.72,1),5,.3)
    lightup(.35)

# ================================================= 迟与垂：同样的零件名，别的造物
def wob(x,y,w,h,seed,a=.10,n=56):
    R=random.Random(seed); p=[(R.uniform(.4,1)*a/(k**.7),k,R.uniform(0,6.28)) for k in (2,3,4,5)]
    o=[]
    for i in range(n):
        t=i*2*math.pi/n; r=1+sum(q*math.cos(k*t+f) for q,k,f in p); c,s=math.cos(t),math.sin(t); e=(abs(c)**2.8+abs(s)**2.8)**(-1/2.8); o.append((x+w/2*.93*r*c*e,y+h/2*.93*r*s*e))
    q=Polygon(o).buffer(0); b=q.bounds; from shapely.affinity import scale as sc; q=sc(q,w/(b[2]-b[0]),h/(b[3]-b[1])); b=q.bounds; return translate(q,x-(b[0]+b[2])/2,y-(b[1]+b[3])/2)
def tear(x,y,L,r,a,k=1.5,n=64):  # 水滴：头在 a 的反方向，尾巴指向 a（度，屏上 y 向下）
    a=math.radians(a); o=[]
    for i in range(n):
        t=i*2*math.pi/n; u=math.cos(t); v=math.sin(t)*((1-u)/2)**(k/2)*1.45; px,py=u*L,v*r; o.append((x+px*math.cos(a)-py*math.sin(a),y+px*math.sin(a)+py*math.cos(a)))
    return Polygon(o).buffer(0).buffer(1.2)
def tailpts(n=60):
    o=[]; a=math.radians(-78)
    for i in range(n):
        u=-1+2*i/(n-1); v=math.sqrt(max(0,1-u*u))*((1-u)/2)**1.25*1.45*33; px,py=u*72,46*((u+1)/2)**2.2; o.append((px*math.cos(a)-py*math.sin(a),px*math.sin(a)+py*math.cos(a),max(1,v)))
    return o
def fitto(q,x,y,w,h):
    from shapely.affinity import scale as sc
    b=q.bounds; q=sc(q,w/(b[2]-b[0]),h/(b[3]-b[1])); b=q.bounds; return translate(q,x-(b[0]+b[2])/2,y-(b[1]+b[3])/2)
def rim(q,r,mat,z,jit=0,seed=1):
    R=random.Random(seed); pts=[(a,b,z+jit*math.sin(i*.6+seed)) for i,(a,b) in enumerate(list(q.exterior.segmentize(5).coords)[:-1])]; o=tube(pts,r,mat,True)
    if jit:
        for i,p in enumerate(o.data.splines[0].points): p.radius=.75+.5*(.5+.5*math.sin(i*.21+seed*2))*(.5+.5*math.sin(i*.083+seed))+.15
    return o
def shapeof(n,x,y,w,h):
    if SCR=='slow': return wob(x,y,w,h,sum(map(ord,n))%97+3,.035 if n[:4]=='well' else .07 if n in('key','och') else .16)
    d={'stone':lambda:tear(0,0,36,31,-48,1.7),'needle':lambda:tear(0,0,44,17,-32,1.5).union(Point(-14,9).buffer(17)),'shard':lambda:unary_union([tear(-14,10,24,17,-60,1.2),tear(14,12,22,15,-100,1.2),tear(3,-10,24,15,-20,1.2)]).buffer(5).buffer(-4),'anchor':lambda:unary_union([Point(a,b).buffer(r+5) for a,b,r in tailpts(60)]).buffer(5).buffer(-5)}
    if n in d: return fitto(d[n](),x,y,w,h)
    if w/h>1.4:
        o=[]
        for i in range(80):
            t=i*2*math.pi/80; c,q=math.cos(t),math.sin(t); e=(abs(c)**3.2+abs(q)**3.2)**(-1/3.2); u=c*e; o.append((u*60,q*e*30*(1-.26*((u+1)/2)**2)+3*math.sin(u*2.2)))
        return fitto(Polygon(o),x,y,w,h)
    return fitto(tear(0,0,34,31,-35,.7),x,y,w,h)
def net(poly,seed,rmin,rmax,mat='grown',dense=None,t=(2.0,4.6)):
    from shapely.ops import voronoi_diagram
    from shapely.geometry import MultiPoint
    R=random.Random(seed); x0,y0,x1,y1=poly.bounds; pts=[]; miss=0
    while miss<2600:
        p=(R.uniform(x0-20,x1+20),R.uniform(y0-20,y1+20)); f=dense(*p) if dense else .5+.5*math.sin(p[0]*.011+seed)*math.cos(p[1]*.017+seed*2); r=rmin+(rmax-rmin)*max(0,min(1,f))**1.4
        if all(math.dist(p,q)>min(r,qr)*.5+r*.5 for *q,qr in pts): pts.append((*p,r)); miss=0
        else: miss+=1
    out=[]
    for c in voronoi_diagram(MultiPoint([p[:2] for p in pts]),envelope=box(x0-60,y0-60,x1+60,y1+60)).geoms:
        q=c.intersection(poly)
        for g in getattr(q,'geoms',[q]):
            if g.is_empty or g.area<90 or g.geom_type!='Polygon': continue
            w=min(4.2,1.6+math.sqrt(g.area)*.025); s=g.buffer(-w*1.7).buffer(w*.9)
            for u in getattr(s,'geoms',[s]):
                if u.is_empty or u.area<40: continue
                plate(u,3,14+R.random()*16,'jelly',min(9,2+math.sqrt(u.area)*.07)); r=rim(u.buffer(w*.75),w*R.uniform(.8,1.1),mat,26,3,R.random()*9)
    return pts
def lumpy(pts,r,mat,seed,a=.35):
    o=tube(pts,r,mat)
    for i,p in enumerate(o.data.splines[0].points): p.radius=1+a*math.sin(i*.31+seed)+a*.6*math.sin(i*.117+seed*3)
    return o
def wavy(x0,y0,x1,y1,f,mat,st=7):
    nx,ny=int((x1-x0)/st)+1,int((y1-y0)/st)+1; vs=[(X(x0+(x1-x0)*i/(nx-1)),Y(y0+(y1-y0)*j/(ny-1)),f(x0+(x1-x0)*i/(nx-1),y0+(y1-y0)*j/(ny-1))/100) for j in range(ny) for i in range(nx)]; fs=[(j*nx+i,(j+1)*nx+i,(j+1)*nx+i+1,j*nx+i+1) for j in range(ny-1) for i in range(nx-1)]
    me=bpy.data.meshes.new('w'); me.from_pydata(vs,[],fs); me.materials.append(M[mat]); me.polygons.foreach_set('use_smooth',[True]*len(fs)); link(bpy.data.objects.new('w',me))
def rock():
    m,n,l,b=nodes('rock'); g=n.new('ShaderNodeTexVoronoi'); g.feature='DISTANCE_TO_EDGE'; g.inputs['Scale'].default_value=1.9; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Normal'],g.inputs['Vector']); r=n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.0; r.inputs['From Max'].default_value=.05; r.inputs['To Min'].default_value=1.1; r.inputs['To Max'].default_value=0; l.new(g.outputs['Distance'],r.inputs['Value']); b.inputs['Base Color'].default_value=(.055,.062,.060,1); b.inputs['Roughness'].default_value=.6; b.inputs['Emission Color'].default_value=(.10,1,.58,1); l.new(r.outputs[0],b.inputs['Emission Strength']); return m
if SCR=='slow': M['rock']=rock()
if SCR=='slow' and SHEET=='strip':
    plate(box(-60,16,W+60,H+60),-30,2,'base',3)
    net(box(-60,22,W+60,H+50),5,24,104,dense=lambda x,y:.5+.62*math.sin(x*.0093+1)*math.cos(y*.012+x*.003))
    for k in range(4): lumpy([(x,20+(7-k)*math.sin(x*.0157*(1+k*.37)+k*2.1)+3*math.sin(x*.05+k),34+12*math.cos(x*.0157*(1+k*.37)+k*2.1)) for x in range(-60,W+61,9)],8.5-k*1.7,'grown',k*1.7)
    lightup(.8,.9)
if SCR=='fall' and SHEET=='strip':
    plate(box(-60,20,W+60,H+60),-30,2,'base',3)
    wavy(-60,14,W+60,H+50,lambda x,y:20+4.5*math.sin(y*.050+1.5*math.sin(x*.0052)+.7*math.sin(x*.0131+1))+2.5*math.sin(y*.113+2.2*math.sin(x*.0041+2))-26*math.exp(-((y-52)/13)**2),'liquid')
    o=tube([(x,24+3*math.sin(x*.009),26) for x in range(-60,W+61,8)],15,'liquid')
    for i,p in enumerate(o.data.splines[0].points): p.radius=.82+.30*math.sin(i*.049+.6)+.12*math.sin(i*.13)
    v=tube([(x,52+4*math.sin(x*.009+.8),25) for x in range(-60,W+61,8)],1.5,'violet')
    for i,p in enumerate(v.data.splines[0].points): p.radius=max(0,math.sin(i*.033+.4))**1.6*1.2
    lightup(.9,1.0)
if SCR in('slow','fall') and SHEET=='parts':
    catcher(); SL=SCR=='slow'; ring='grown' if SL else 'liquid'; lit='green' if SL else 'violet'
    US=['mote','bulk','spine','root'] if SL else ['shard','stone','needle','anchor']
    def frame(n,sh,x,y,w,h,hot=False):
        q=shapeof(sh,x,y,w-10,h-10); plate(q.buffer(2),1,6,'dark',1)
        if SL: rim(q,3.3,ring,20,4,3); rim(q.buffer(-1),1.6,ring,27,6,8); hot and rim(q.buffer(-3),1.7,lit,30)
        else: o=rim(q,5.4,ring,18); hot and rim(q.buffer(-4.5),1.7,lit,24)
        part(n,x,y,w,h)
    for i,u in enumerate(US): frame('berth_'+u,u,64+i*122,62,96,84); frame('berth_sel_'+u,u,64+(i+4)*122,62,96,84,True)
    frame('berth','any',1052,62,96,84); part('berth_sel',1052,62,96,84)
    frame('well','well9' if SL else 'well',560,300,200,92)
    def btn(n,x,y,down,on,sh='key'):
        w,h=140,96; q=shapeof(sh,x,y,w-12,h-12); plate(q.buffer(3),0,5,'dark',1); from shapely.affinity import scale as sc, rotate
        b=q.buffer(-6).buffer(-14).buffer(14)
        if down: b=sc(b,.93,.88) if SL else sc(b,1.05,.80)
        plate(b,3,20 if down else 40,'jelly' if SL else 'liquid',10 if SL else 11)
        if SL: rim(sc(q,.96,.93) if down else q,3.3,ring,20,4,5); rim(b,1.4,ring,20 if down else 38,3,2); on and rim(b.buffer(-3),2.0,lit,42)
        else: rim(q,4,ring,14); on and rim(b.buffer(2),1.7,lit,30)
        part(n,x,y,w,h)
    for i,(n,dn,on) in enumerate([('key',0,0),('key_down',1,0),('key_on',0,1)]): btn(n,90+i*172,191,dn,on)
    for i,(n,dn,on) in enumerate([('och',0,0),('och_down',1,0),('och_on',0,1)]): btn(n,90+(i+3)*172,191,dn,on,'och')
    for n,x,on in (('lamp_on',1100,1),('lamp_off',1150,0)): rim(Point(x,170).buffer(11),2.6,ring,8); ball(x,170,6,8.4,lit if on else 'dead',.8); part(n,x,170,26,26,10)
    x,y=66,310
    if SL: [lumpy([(x+math.cos(a)*r,y+math.sin(a*1.0)*r*.7,20+8*math.sin(a*3+k)) for a in [i*2*math.pi/40 for i in range(41)]],6-k,ring,k) for k,r in enumerate((24,15,30))]
    else: plate(fitto(tear(0,0,30,24,-90,.8),x,y,60,56),2,40,'liquid',16); rim(Point(x,y+6).buffer(13),2,lit,40)
    part('fairlead',x,y,80,64)
    cx,cy=1290,130; c=Point(cx,cy); hole=c.buffer(96,quad_segs=40)
    if SL:
        reg=Polygon([(cx-150,-40),(cx-140,50),(cx-118,cy+30),(cx-70,cy+100),(cx,cy+126),(cx+90,cy+118),(W+60,cy+140),(W+60,-40)]).difference(c.buffer(104)); net(reg,11,18,60); plate(c.buffer(108),0,2,'dark',1); [rim(c.buffer(101+k*3),4.6-k*1.1,ring,30+k*7,5,k*3+1) for k in range(3)]
    else:
        reg=unary_union([c.buffer(112,quad_segs=50),Polygon([(cx-60,-40),(cx-96,cy-40),(cx,cy),(cx+60,cy+110),(W+60,cy+60),(W+60,-40)])]).buffer(26).buffer(-26); plate(reg.difference(hole),2,44,'liquid',9); plate(c.buffer(100),0,2,'dark',1); o=rim(c.buffer(100),8,ring,34)
        for i,p in enumerate(o.data.splines[0].points): p.radius=.7+.6*(.5+.5*math.cos(i*2*math.pi/len(o.data.splines[0].points)-2.3))
        v=rim(c.buffer(95),1.4,lit,38)
        for i,p in enumerate(v.data.splines[0].points): p.radius=max(0,math.cos(i*2*math.pi/len(v.data.splines[0].points)-2.3))
    RECT['corner']=[cx-190,0,W-(cx-190),cy+150]; RECT['corner_c']=[cx,cy,92,0]
    if SL:
        reg=wob(990,320,216,104,21,.08).union(box(880,270,1100,330)); net(reg.intersection(box(872,296,1100,380)),17,14,46)
    else:
        q=Polygon([(868+44*(1-math.sin(t))+0,372-86*(1-math.cos(t))) for t in [i*math.pi/60 for i in range(31)]]+[(1130,376),(1130,200),(868,200)]).buffer(-3).buffer(3); plate(q,2,44,'liquid',9); v=tube([(912-30*math.sin(t)+0,362-60*(1-math.cos(t)),46) for t in [i*math.pi/60 for i in range(28)]],1.4,'violet')
    RECT['beam']=[866,300,190,84]
    row=470; gx=lambda i:70+i*110
    def ic(n,i): RECT['i_'+n]=[gx(i)-52,row-46,104,92]; return gx(i),row
    acts=['go','strike','close','hold','cancel','whole','stand','pause'] if SL else ['throw','leave','stand','pause','closex']
    for i,n in enumerate(acts):
        x,y=ic(n,i); nd=lambda a,b,r=8,m=ring:ball(x+a,y+b,18,r,m); ln=lambda p,m=ring,r=3.2:tube([(x+a,y+b,18) for a,b in p],r,m)
        if n=='pause': [plate(shapeof('any' if SL else 'stone',x+s*12,y,12,40),4,16,lit,3) for s in(-1,1)]
        elif n in('cancel','closex'): ln([(-20,-20),(-4,-2),(20,20)],lit); ln([(20,-20),(2,3),(-20,20)],lit)
        elif n=='go': [nd(a,b,7) for a,b in((-30,-14),(-34,12),(-12,0))]; ln([(-34,12),(-12,0),(-30,-14)]); ln([(-12,0),(10,0),(34,0)],lit,3.6); nd(34,0,10,lit)
        elif n=='strike': [(ln([(-34,b),(26,0)],lit,2.4),nd(-34,b,8)) for b in(-26,0,26)]; nd(28,0,11,lit)
        elif n=='close': [(ln([(a,b),(a*.35,b*.35)]),nd(a,b,7)) for a,b in((-34,-24),(34,-24),(-34,24),(34,24))]; nd(0,0,12,lit)
        elif n=='hold': rim(wob(x,y,70,60,5,.1),4.5,ring,18,3,2); nd(0,0,12,lit)
        elif n=='whole': pts=[(-26,-16),(4,-26),(30,-6),(18,22),(-16,20)]; [ln([pts[a],pts[b]]) for a,b in((0,1),(1,2),(2,3),(3,4),(4,0),(0,3),(1,4))]; [nd(a,b,8,lit if k==1 else ring) for k,(a,b) in enumerate(pts)]
        elif n=='throw': plate(tear(x,y,38,18,-150),4,34,'liquid',12); rim(tear(x,y,38,18,-150),1.6,lit,24)
        elif n=='leave': plate(tear(x,y,34,18,80),4,34,'liquid',12); rim(tear(x,y,34,18,80),1.6,lit,24)
        elif n=='stand': rim(Point(x,y).buffer(26),5,ring,18,2 if SL else 0,4); rim(Point(x,y).buffer(14),3,lit,20); nd(0,0,6,lit)
    x,y=300,560
    if SL: reg=box(x-150,y-62,x+150,y+62).difference(rr(x,y+4,232,56,12,1)); net(wob(x,y,300,118,5,.10).difference(rr(x,y+4,232,56,12,1)),23,13,40)
    else:
        R=random.Random(4)
        for i in range(9): a=x-128+i*32+R.uniform(-7,7); L=R.uniform(14,34); q=tear(a,y+36+L*.5,L,R.uniform(8,13),-90,1.3); plate(q,4,34,'liquid',7); rim(q,1.1,lit,26)
        o=rim(rr(x,y+4,250,72,30,1),7,ring,30); 
        for i,p in enumerate(o.data.splines[0].points): p.radius=.7+.5*math.sin(i*.23)**2
    RECT['creep']=[x-150,y-62,300,136]
    x,y=ic('money',9); ball(x,y,20,22,'key'); tube([(x+31*math.cos(a),y+12*math.sin(a),20+20*math.sin(a+.6)) for a in [i*math.pi/20 for i in range(41)]],3,lit,True)
    x,y=ic('power',10)
    if SL: [ball(x+a,y+b,18,r,'rock') for a,b,r in((-18,8,12),(8,-10,15),(22,16,8))]; tube([(x-18,y+8,18),(x+8,y-10,18),(x+22,y+16,18)],2,lit)
    else: plate(tear(x,y,34,20,-40),4,36,'liquid',13); rim(tear(x,y,34,20,-40),1.6,lit,24)
    lightup(.8 if SL else .9,1.0)
if SCR=='slow' and SHEET=='units':
    GL=lambda x,y,a,b,r=2.4:tube([(x+a[0],y+a[1],90),(x+b[0],y+b[1],90)],r,'green')
    def B(x,y,a,b,r): o=ball(x+a,y+b,90,1,'rock'); o.scale=(r,r,r); o.rotation_euler=(a,b,r)
    x,y=110,120; P=[(-52,14,13),(-26,-26,17),(-14,24,12),(10,-6,19),(34,30,14),(46,-24,12),(66,8,10)]; [B(x,y,*p) for p in P]; [GL(x,y,P[a],P[b],1.8) for a,b in((0,1),(1,3),(3,5),(3,2),(3,4),(5,6))]; RECT['u_mote']=[x-95,y-70,190,140]
    x=310; [B(x,y,*p) for p in((-30,6,42),(42,-8,32))]; GL(x,y,(-30,6),(42,-8),5); RECT['u_bulk']=[x-95,y-70,190,140]
    x=510; P=[(-60,22,15),(-34,8,19),(-6,-4,15)]; [B(x,y,*p) for p in P]; [GL(x,y,P[a],P[a+1],3) for a in(0,1)]; GL(x,y,(-6,-4),(88,-46),3.4); GL(x,y,(-34,8),(34,-38),1.6); RECT['u_spine']=[x-95,y-70,190,140]
    x=710; B(x,y,0,0,36); [(GL(x,y,(math.cos(a)*30,math.sin(a)*30),(math.cos(a)*r,math.sin(a)*r*.8),2.4),B(x,y,math.cos(a)*r,math.sin(a)*r*.8,6)) for a,r in((.3,78),(1.1,72),(2.0,74),(2.9,84),(3.8,70),(4.6,76),(5.5,82))]; RECT['u_root']=[x-95,y-70,190,140]
    for x in(110,310,510,710): spot(x-60,y-70,320,(1,.82,.66),26,.3); spot(x+70,y+40,220,(.5,.9,1),6,.3)
    lightup(.35)
if SCR=='fall' and SHEET=='units':
    m,n_,l_,b_=nodes('blood'); M['blood']=m; b_.inputs['Base Color'].default_value=(.014,.010,.026,1); b_.inputs['Metallic'].default_value=.55; b_.inputs['Roughness'].default_value=.17; b_.inputs['Coat Weight'].default_value=.7; lw=n_.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value=.38; pw=n_.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=2.6; l_.new(lw.outputs['Facing'],pw.inputs[0]); mu=n_.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=2.6; l_.new(pw.outputs[0],mu.inputs[0]); b_.inputs['Emission Color'].default_value=(.52,.44,1,1); l_.new(mu.outputs[0],b_.inputs['Emission Strength'])
    def lathe(cx,cy,L,r,a,k=1.4,bend=0):
        n,mm=36,28; vs=[];fs=[]; a=math.radians(a)
        for i in range(n+1):
            u=math.cos(math.pi*i/n); v=math.sin(math.pi*i/n)*((1-u)/2)**(k/2)*1.45*r
            for j in range(mm): t=j*2*math.pi/mm; px,py,pz=u*L,v*math.cos(t)+bend*((u+1)/2)**2.2,v*math.sin(t); vs.append((X(cx+px*math.cos(a)-py*math.sin(a)),Y(cy+px*math.sin(a)+py*math.cos(a)),.9+pz/100))
        for i in range(n):
            for j in range(mm): fs.append((i*mm+j,i*mm+(j+1)%mm,(i+1)*mm+(j+1)%mm,(i+1)*mm+j))
        me=bpy.data.meshes.new('d'); me.from_pydata(vs,[],fs); me.materials.append(M['blood']); me.polygons.foreach_set('use_smooth',[True]*len(fs)); link(bpy.data.objects.new('d',me)); h=(cx-math.cos(a)*L*.4,cy-math.sin(a)*L*.4)
    y=120
    for i,(u,D) in enumerate([('shard',[(-38,18,34,13,-30),(-6,-22,30,12,-60),(4,20,32,13,-20),(38,-8,28,11,-45),(44,34,24,10,-15)]),('stone',[(0,0,64,56,-48)]),('needle',[(0,0,92,15,-24)]),('anchor',[])]):
        x=110+i*200
        for a,b,L,r,g in D: lathe(x+a,y+b,L,r,g,1.7 if u=='stone' else 1.5)
        if u=='anchor': lathe(x-2,y+4,72,33,-78,2.5,46)
        RECT['u_'+u]=[x-95,y-70,190,140]; area(x-150,y-20,200,.9,(1,.36,.10),150,to=(x,y),sy=2.2); area(x+150,y+30,170,.5,(.62,.56,1),70,to=(x,y),sy=2.0)
    lightup(.25,.5)
if SHEET=='wheel':
    lit={'man':'hot','slow':'green','fall':'violet'}[SCR]; body={'man':'key','slow':'grown','fall':'liquid'}[SCR]
    def rope(P,z=18,r=5.5):
        P=[*LineString(P).segmentize(4).coords]
        if SCR=='man': cable([(a,b,z) for a,b in P],r,4,16)
        elif SCR=='slow': [lumpy([(a+2.6*math.sin(i*.35+j*2.1),b+2.6*math.cos(i*.31+j*2.1),z+3*math.sin(i*.35+j*2.1)) for i,(a,b) in enumerate(P)],r*.5,'grown',j) for j in range(3)]
        else:
            o=tube([(a,b,z) for a,b in P],r,'liquid')
            for i,p in enumerate(o.data.splines[0].points): p.radius=1.25-.8*i/len(P)
            v=tube([(a,b,z+r) for a,b in P],1.2,'violet')
    def at(n,i): RECT['i_'+n]=[70+i*140-58,75-54,116,108]; return 70+i*140,75
    def tip(x,y,a,s=17): # 尖
        c,q=math.cos(a),math.sin(a); p=[(s,0),(-s*.7,-s*.8),(-s*.25,0),(-s*.7,s*.8)]; plate(Polygon([(x+u*c-v*q,y+u*q+v*c) for u,v in p]),12,28,lit,2)
    x,y=at('fight',0); rope([(x-46,y+30),(x+12,y-8)]); tip(x+28,y-18,math.atan2(-38,58),23)            # 绷直，带尖
    x,y=at('back',1); rope([(x+44,y+20),(x+40,y-14),(x+14,y-28),(x-14,y-16),(x-22,y+6)]); tip(x-26,y+20,math.radians(100),19)     # 收回来
    x,y=at('hold',2); ball(x,y,14,17,lit,.7); rope([(x+30*math.cos(t),y+26*math.sin(t)) for t in [i*math.pi/24 for i in range(49)]]); rope([(x+37*math.cos(t),y+33*math.sin(t)) for t in [math.pi*.5+i*math.pi/24 for i in range(30)]],10)   # 绕在桩上
    x,y=at('surround',3); ball(x,y,16,14,'dead' if SCR=='man' else body); [rope([(x+40*math.cos(t),y+32*math.sin(t)) for t in [math.radians(a0+q) for q in range(0,82,6)]]) or tip(x+40*math.cos(math.radians(a0+96)),y+32*math.sin(math.radians(a0+96)),math.radians(a0+96)+math.pi/2,13) for a0 in (-60,120)]   # 两头包过来
    for i in range(4): spot(70+i*140-30,30,150,(1,.90,.78),3,.12); spot(70+i*140+34,110,110,(.6,.78,1),1.2,.12)
    lightup(.7,1.0)
def letters(t,font,x,y,px,tr=0,wide=1):
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import RecordingPen
    f=TTFont(font); gs=f.getGlyphSet(); cm=f.getBestCmap(); out=[]; w=0
    for ch in t:
        rp=RecordingPen(); gs[cm[ord(ch)]].draw(rp); cur=[]; rings=[]
        for op,a in rp.value:
            if op=='moveTo': cur=[a[0]]
            elif op=='lineTo': cur.append(a[0])
            elif op=='closePath': rings.append(cur)
        po=sorted([Polygon([(x+u*px/1000*wide,y-v*px/1000) for u,v in r]).buffer(0) for r in rings],key=lambda p:-p.area); acc=Polygon()
        for p in po: acc=acc.symmetric_difference(p)
        e=px*.036; acc=acc.buffer(-e,join_style=2,mitre_limit=2).buffer(e,join_style=2,mitre_limit=2)
        # 铁皮不能悬空：每个封闭的心都用两道桥拴住
        for g in list(getattr(acc,'geoms',[acc])) if ch<'\u3400' else []:
            for r in g.interiors:
                x0,y0,x1,y1=r.bounds; c=(x0+x1)/2; h=px*.026; acc=acc.difference(box(c-h/2,y0-px*.128,c+h/2,y0+2)).difference(box(c-h/2,y1-2,c+h/2,y1+px*.128))
        out.append(acc); x+=gs[cm[ord(ch)]].width*px/1000*wide+tr
    return unary_union(out),x
if SHEET.startswith('title') or SHEET=='board': M['deck']=steel('deckfine',(.040,.045,.051),wear=.36,sc=2.6)
if SHEET.startswith('title'):
    F='/home/claude/nominal/css/fonts/'; zh=SHEET.endswith('zh')
    tt,xe=letters('一切正常',F+'loushu-cut.woff2',50,226,170,2,.98) if zh else letters('ALL NOMINAL',F+'loushu-cut.woff2',58,200,104,3)
    B=Polygon([(-60,-60),(856,-60),(880,-30),(858,318),(828,350),(-60,350)])
    plate(B.buffer(4),-30,4,'base',2); body=B.difference(tt); slab(body,30,104,'deck',4)
    rim=B.difference(B.buffer(-15,join_style=2)); plate(rim,96,132,'lip',5); plate(B.buffer(-20,join_style=2).difference(B.buffer(-23,join_style=2)).difference(box(-80,-80,900,-30)),100,107,'och',1)
    bolts([(826,30),(826,170),(806,322),(520,326),(260,326),(24,326)],105)
    from shapely.geometry import mapping
    RECT['letters']=[[list(map(list,p.exterior.coords))]+[list(map(list,r.coords)) for r in p.interiors] for p in getattr(tt,'geoms',[tt])]
    lightup(.75,.9)
if SHEET=='board':
    catcher(); q=rr(450,280,840,500,22); plate(q,2,40,'deck',3); plate(q.difference(rr(450,280,808,468,14)),30,70,'lip',6); plate(rr(450,280,800,460,11).difference(rr(450,280,794,454,9)),38,42.5,'och',.5)
    bolts([(66+a*768,66+b*428) for a in(0,1) for b in(0,1)],40); RECT['board']=[30,30,840,500]; lightup(.7,.9)
if SHEET=='extra':
    m,n_,l_,b_=nodes('blood'); M['blood']=m; b_.inputs['Base Color'].default_value=(.014,.010,.026,1); b_.inputs['Metallic'].default_value=.55; b_.inputs['Roughness'].default_value=.17; b_.inputs['Coat Weight'].default_value=.7; lw=n_.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value=.38; pw=n_.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=2.6; l_.new(lw.outputs['Facing'],pw.inputs[0]); mu=n_.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=2.6; l_.new(pw.outputs[0],mu.inputs[0]); b_.inputs['Emission Color'].default_value=(.52,.44,1,1); l_.new(mu.outputs[0],b_.inputs['Emission Strength'])
    def skin(f,nu,nv,mat,th,tilt,at,scale=1):  # 有厚度的皮：f(u,v)->(x,y,z) 屏上像素
        from mathutils import Matrix
        vs=[f(a/(nu-1),b/(nv-1)) for a in range(nu) for b in range(nv)]; fs=[(a*nv+b,a*nv+b+1,(a+1)*nv+b+1,(a+1)*nv+b) for a in range(nu-1) for b in range(nv-1)]
        me=bpy.data.meshes.new('k'); me.from_pydata([(x/100,-y/100,z/100) for x,y,z in vs],[],fs); me.materials.append(M[mat]); me.polygons.foreach_set('use_smooth',[True]*len(fs)); o=link(bpy.data.objects.new('k',me)); o.location=(X(at[0]),Y(at[1]),.55)
        o.rotation_euler=[math.radians(v) for v in tilt]; md=o.modifiers.new('s','SOLIDIFY'); md.thickness=th/100; md.offset=0; bv=o.modifiers.new('b','BEVEL'); bv.width=th/260; bv.segments=3; return o
    pr=lambda u:(math.cos(math.pi*u)*48,math.sin(math.pi*u)*((1-math.cos(math.pi*u))/2)**.7*1.45*33)
    # 空壳：剖开的半枚，凹面朝人，里头什么也没有
    def husk(u,v):
        px,r=pr(.012+.976*u); t=math.pi*(1.0+v); return (px,r*math.cos(t),r*math.sin(t))
    skin(husk,44,30,'blood',5,(14,0,40),(72,77)); RECT['i_shell']=[14,21,116,108]
    # 移耳：仰着的碗，正中悬一滴，像在听
    def bowl(u,v):
        a=u*math.radians(78); t=v*2*math.pi; return (38*math.sin(a)*math.cos(t),38*math.sin(a)*math.sin(t),-34*math.cos(a)+14)
    skin(bowl,20,56,'blood',5,(-38,24,0),(214,80)); o=ball(220,66,66,10,'violet'); RECT['i_ear']=[160,21,116,108]
    for cx in (75,218): area(cx-120,10,240,.8,(1,.40,.13),120,to=(cx,78),sy=1.6); area(cx+110,120,200,.6,(.62,.56,1),55,to=(cx,78),sy=1.6); spot(cx,40,320,(.8,.85,1),7,.4)
    lightup(.3,.6)
json.dump(RECT,open(f'/tmp/deck/out/{SCR}_{SHEET}_{LIGHT}.json','w'))
