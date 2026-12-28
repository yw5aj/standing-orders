import bpy, json, math, sys, random
from mathutils import Vector, Euler
from shapely.geometry import Polygon, box, Point, LineString
from shapely.ops import unary_union
from shapely.affinity import translate, scale as sscale
sys.path.insert(0,'/tmp/deck')
import os
SHEET=sys.argv[1]; LIGHT=int(sys.argv[2]); PCT=int(sys.argv[3]); SMP=int(sys.argv[4]); OUT=sys.argv[5]; SCR=os.environ.get('RACE','man')
W,H=dict(strip=(2000,372),parts=(1500,640),units=(1000,240),wheel=(560,150),extra=(300,150),title=(920,400),board=(900,560)).get(SHEET.split('_')[0])
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
X=lambda x:x/100; Y=lambda y:(H-y)/100
def link(o): S.collection.objects.link(o); return o
# ---------------- 材质
def nodes(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; return m,n,l,n['Principled BSDF']
def steel(name, paint, metal=(.42,.43,.45), rough=.42, wear=.5, sc=1.0, pm=.35):
    m,n,l,b=nodes(name); tc=n.new('ShaderNodeNewGeometry')
    ns=n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=2.2*sc; ns.inputs['Detail'].default_value=9; ns.inputs['Roughness'].default_value=.68; l.new(tc.outputs['Position'],ns.inputs['Vector'])
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.4,105,1); mp.inputs['Rotation'].default_value=(0,0,.12); l.new(tc.outputs['Position'],mp.inputs['Vector'])
    st=n.new('ShaderNodeTexNoise'); st.inputs['Scale'].default_value=2.0; st.inputs['Detail'].default_value=5; l.new(mp.outputs[0],st.inputs['Vector'])
    # 棱上掉漆
    bv=n.new('ShaderNodeBevel'); bv.samples=4; bv.inputs['Radius'].default_value=.055; dot=n.new('ShaderNodeVectorMath'); dot.operation='DOT_PRODUCT'; l.new(bv.outputs[0],dot.inputs[0]); l.new(tc.outputs['Normal'],dot.inputs[1])
    r=n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.995; r.inputs['From Max'].default_value=.90; l.new(dot.outputs['Value'],r.inputs['Value'])
    a=n.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; l.new(ns.outputs['Fac'],a.inputs[0]); a.inputs[1].default_value=1.5; l.new(r.outputs[0],a.inputs[2])
    c=n.new('ShaderNodeMapRange'); c.inputs['From Min'].default_value=1.12-.3*wear; c.inputs['From Max'].default_value=1.22-.3*wear; l.new(a.outputs[0],c.inputs['Value'])
    s2=n.new('ShaderNodeMapRange'); s2.inputs['From Min'].default_value=.70; s2.inputs['From Max'].default_value=.80; l.new(st.outputs['Fac'],s2.inputs['Value']); mx0=n.new('ShaderNodeMath'); mx0.operation='MULTIPLY_ADD'; mx0.use_clamp=True; l.new(s2.outputs[0],mx0.inputs[0]); mx0.inputs[1].default_value=.35*wear; l.new(c.outputs[0],mx0.inputs[2])
    dirt=n.new('ShaderNodeMix'); dirt.data_type='RGBA'; dirt.inputs[6].default_value=(*[v*.45 for v in paint],1); dirt.inputs[7].default_value=(*[v*1.25 for v in paint],1); l.new(ns.outputs['Fac'],dirt.inputs[0])
    mix=n.new('ShaderNodeMix'); mix.data_type='RGBA'; l.new(dirt.outputs[2],mix.inputs[6]); mix.inputs[7].default_value=(*metal,1); l.new(mx0.outputs[0],mix.inputs[0]); l.new(mix.outputs[2],b.inputs['Base Color'])
    mm=n.new('ShaderNodeMapRange'); mm.inputs['To Min'].default_value=pm; mm.inputs['To Max'].default_value=1; l.new(mx0.outputs[0],mm.inputs['Value']); l.new(mm.outputs[0],b.inputs['Metallic'])
    rr=n.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value=rough-.12; rr.inputs['To Max'].default_value=rough+.22; l.new(ns.outputs['Fac'],rr.inputs['Value']); l.new(rr.outputs[0],b.inputs['Roughness'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.22; bp.inputs['Distance'].default_value=.03; ad=n.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; l.new(st.outputs['Fac'],ad.inputs[0]); ad.inputs[1].default_value=.30; l.new(ns.outputs['Fac'],ad.inputs[2]); l.new(ad.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    return m
def emit(name,col,k):
    m,n,l,b=nodes(name); b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=k; return m
def plain(name,col,metal,rough):
    m,n,l,b=nodes(name); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough; return m
WARM=(1,.47,.13); COLD=(.42,.68,1); RED=(1,.16,.05)
M=dict(deck=steel('deck',(.040,.045,.051),wear=.66), clamp=steel('clamp',(.10,.105,.11),(.46,.48,.50),rough=.34,wear=.6,pm=.8), stripe=steel('stripe',(.34,.17,.035),rough=.55,wear=1.0,pm=.05), lip=steel('lip',(.028,.031,.035),rough=.32,wear=.70,pm=.7), key=steel('key',(.100,.104,.109),rough=.38,wear=.45), och=steel('och',(.40,.17,.022),rough=.46,wear=.72,pm=.05), base=plain('base',(.012,.013,.015),.4,.6),
  brass=steel('brass',(.30,.17,.06),(.75,.48,.2),rough=.28,wear=.6,pm=.95), dark=plain('dark',(.004,.004,.005),.2,.35), bolt=plain('bolt',(.32,.32,.33),1,.34), wire=plain('wire',(.20,.19,.18),1,.32),
  warm=emit('warm',WARM,2.6), hot=emit('hot',(1,.50,.16),4.2), dimw=emit('dimw',WARM,1.0), cold=emit('cold',COLD,5), red=emit('red',RED,4), dead=plain('dead',(.05,.045,.04),0,.12), green=emit('green',(.12,1,.62),2.6))
def grown():
    m,n,l,b=nodes('grown'); b.inputs['Base Color'].default_value=(.01,.055,.04,1); b.inputs['Roughness'].default_value=.46; b.inputs['Coat Weight'].default_value=.12; b.inputs['Emission Color'].default_value=(.05,.9,.5,1); g=n.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value=3; r=n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.52; r.inputs['From Max'].default_value=.8; r.inputs['To Max'].default_value=2.2; ge=n.new('ShaderNodeNewGeometry'); l.new(ge.outputs['Position'],g.inputs['Vector']); l.new(g.outputs['Fac'],r.inputs['Value']); l.new(r.outputs[0],b.inputs['Emission Strength']); return m
def fire():
    m,n,l,b=nodes('fire'); b.inputs['Base Color'].default_value=(0,0,0,1); ge=n.new('ShaderNodeNewGeometry'); s=n.new('ShaderNodeSeparateXYZ'); l.new(ge.outputs['Position'],s.inputs[0]); g=n.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value=.9; l.new(ge.outputs['Position'],g.inputs['Vector']); r=n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=0; r.inputs['From Max'].default_value=8.6; r.inputs['To Min'].default_value=.9; r.inputs['To Max'].default_value=4; l.new(s.outputs[0],r.inputs['Value']); k=n.new('ShaderNodeMath'); k.operation='MULTIPLY'; l.new(r.outputs[0],k.inputs[0]); q=n.new('ShaderNodeMapRange'); q.inputs['From Min'].default_value=.3; q.inputs['From Max'].default_value=.7; q.inputs['To Min'].default_value=.55; q.inputs['To Max'].default_value=1.3; l.new(g.outputs['Fac'],q.inputs['Value']); l.new(q.outputs[0],k.inputs[1]); b.inputs['Emission Color'].default_value=(1,.19,.012,1); l.new(k.outputs[0],b.inputs['Emission Strength']); return m
M['flag']=steel('flag',(.62,.44,.20),rough=.5,wear=.5,pm=.1); M['jelly']=plain('jelly',(.005,.020,.018),0,.38); M['liquid']=plain('liquid',(.030,.024,.060),.75,.30); M['violet']=emit('violet',(.36,.25,1),.9); M['grown']=grown() if SCR!='slow' else (lambda m:(setattr([k for k in m.node_tree.nodes if k.type=='MAP_RANGE'][0].inputs['To Max'],'default_value',.85),m)[1])(grown()); M['fire']=fire()
# ---------------- 几何
def plate(poly,z0,z1,mat,bev=3,off=True):
    for p in getattr(poly,'geoms',[poly]):
        if p.is_empty: continue
        cu=bpy.data.curves.new('p','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; b=bev/100
        cu.extrude=max(.001,(z1-z0)/200-b); cu.bevel_depth=b; cu.bevel_resolution=3; cu.offset=-b if off else 0
        for ring in [p.exterior,*p.interiors]:
            c=list(ring.coords)[:-1]; sp=cu.splines.new('POLY'); sp.points.add(len(c)-1); sp.use_cyclic_u=True
            for q,(x,y) in zip(sp.points,c): q.co=(X(x),Y(y),0,1)
        cu.materials.append(M[mat]); o=link(bpy.data.objects.new('p',cu)); o.location.z=(z0+z1)/200
def slab(poly,z0,z1,mat,step=4,off=0):
    # 复杂的镂空板：三角剖分的实心网格，顶上一级小台阶当削边
    import mapbox_earcut as ec, numpy as np
    for zz0,zz1,pp in ((z0,z1-step,poly),(z1-step,z1,poly.buffer(-step*.8,join_style=2))):
        for p in getattr(pp,'geoms',[pp]):
            if p.area<4: continue
            p=p.simplify(.15); rings=[list(r.coords)[:-1] for r in [p.exterior,*p.interiors]]; V=np.array([q for r in rings for q in r],dtype=np.float64); ends=np.cumsum([len(r) for r in rings]).astype(np.uint32); T=ec.triangulate_float64(V,ends).reshape(-1,3); n=len(V)
            vs=[(X(a),Y(b),zz1/100) for a,b in V]+[(X(a),Y(b),zz0/100) for a,b in V]; fs=[tuple(map(int,q)) for q in T]; s=0
            for r in rings:
                m=len(r); fs+=[(s+i,s+(i+1)%m,n+s+(i+1)%m,n+s+i) for i in range(m)]; s+=m
            me=bpy.data.meshes.new('s'); me.from_pydata(vs,[],fs); me.validate(); import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); me.materials.append(M[mat]); link(bpy.data.objects.new('s',me))
def rr(x,y,w,h,r=8,kind=3): return box(x-w/2+r,y-h/2+r,x+w/2-r,y+h/2-r).buffer(r,join_style=kind,quad_segs=8)  # kind 3 = 切角 1 = 圆
def tube(pts,r,mat,cyc=False,smooth=True):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r/100; cu.bevel_resolution=6; cu.use_fill_caps=True; sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1); sp.use_cyclic_u=cyc; sp.use_smooth=smooth
    for q,p in zip(sp.points,pts): q.co=(X(p[0]),Y(p[1]),p[2]/100,1)
    cu.materials.append(M[mat]); return link(bpy.data.objects.new('t',cu))
def cable(pts,r,strands=5,pitch=26,taper=1):
    # 真的绞起来的钢缆
    L=[0]; 
    for a,b in zip(pts,pts[1:]): L.append(L[-1]+math.dist(a,b))
    n=max(8,int(L[-1]/3)); path=[]
    for i in range(n+1):
        s=L[-1]*i/n; k=max(j for j in range(len(L)) if L[j]<=s+1e-6); k=min(k,len(pts)-2); t=(s-L[k])/max(1e-6,L[k+1]-L[k]); path.append((s,[a+(b-a)*t for a,b in zip(pts[k],pts[k+1])],Vector([b-a for a,b in zip(pts[k],pts[k+1])]).normalized()))
    for q in range(strands):
        o=[]
        for s,p,d in path:
            u=d.cross(Vector((0,0,1))); u=u.normalized() if u.length>.01 else Vector((1,0,0)); w=d.cross(u); a=s/pitch*2*math.pi+q*2*math.pi/strands; v=(u*math.cos(a)+w*math.sin(a))*r*.62*(1+(taper-1)*s/L[-1]); o.append((p[0]+v.x,p[1]+v.y,p[2]+v.z))
        ob=tube(o,r*.48,'wire')
        for i,q2 in enumerate(ob.data.splines[0].points): q2.radius=1+(taper-1)*i/len(o)
def bolt(x,y,z,r=6):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=r/100,depth=.06,location=(X(x),Y(y),z/100+.02),rotation=(0,0,random.random())); o=bpy.context.object; o.data.materials.append(M['bolt']); md=o.modifiers.new('b','BEVEL'); md.width=.012; md.segments=2
def ball(x,y,z,r,mat,flat=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r/100,location=(X(x),Y(y),z/100)); o=bpy.context.object; o.scale.z=flat; o.data.materials.append(M[mat]); bpy.ops.object.shade_smooth(); return o
def area(x,y,z,size,col,e,to=None,sy=None):
    d=bpy.data.lights.new('a','AREA'); d.shape='RECTANGLE'; d.size=size; d.size_y=sy or size; d.color=col; d.energy=e; o=link(bpy.data.objects.new('a',d)); o.location=(X(x),Y(y),z/100); t=Vector((X(to[0]),Y(to[1]),0)) if to else Vector((X(x),Y(y),0)); o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler(); return o
def spot(x,y,z,col,e,r=.12):
    d=bpy.data.lights.new('pt','POINT'); d.color=col; d.energy=e; d.shadow_soft_size=r; o=link(bpy.data.objects.new('pt',d)); o.location=(X(x),Y(y),z/100); return o
SHIP={}
def ship(name,x,y,z,s,rot=(-62,0,24),mode='steel'):
    key=name+mode
    if key not in SHIP:
        d=json.load(open(f'/tmp/deck/{name}.json')); p,c,mt=d['p'],d['c'],d['m']; n=len(p)//3; me=bpy.data.meshes.new(key); me.from_pydata([(p[3*i],-p[3*i+2],p[3*i+1]) for i in range(n)],[],[(i,i+1,i+2) for i in range(0,n,3)])
        ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); ea=me.attributes.new('Em','FLOAT','POINT')
        for i in range(n):
            t=mt[4*i]; col=(1,.55,.16) if t>.5 else c[3*i:3*i+3]; ca.data[i].color=(*col,1); ea.data[i].value=mt[4*i+1]
        if 'shipsteel' not in M:
            m,nn,l,b=nodes('shipsteel'); a=nn.new('ShaderNodeAttribute'); a.attribute_name='Col'; e=nn.new('ShaderNodeAttribute'); e.attribute_name='Em'; g=nn.new('ShaderNodeMix'); g.data_type='RGBA'; g.blend_type='MULTIPLY'; g.inputs[0].default_value=1; g.inputs[7].default_value=(2.1,2.0,1.85,1); l.new(a.outputs['Color'],g.inputs[6]); l.new(g.outputs[2],b.inputs['Base Color']); b.inputs['Metallic'].default_value=.55; b.inputs['Roughness'].default_value=.38; l.new(a.outputs['Color'],b.inputs['Emission Color']); mu=nn.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=5; l.new(e.outputs['Fac'],mu.inputs[0]); l.new(mu.outputs[0],b.inputs['Emission Strength']); M['shipsteel']=m
        me.materials.append(M['shipsteel']); SHIP[key]=me
    o=link(bpy.data.objects.new(key,SHIP[key])); o.location=(X(x),Y(y),z/100); o.scale=(s/100,)*3
    from mathutils import Matrix
    # 三分之四俯角：先绕竖轴转，再朝镜头抬
    o.rotation_euler=(Matrix.Rotation(math.radians(rot[0]),3,'X')@Matrix.Rotation(math.radians(rot[2]),3,'Z')).to_euler() if True else rot
    return o
# ---------------- 台面
exec(open('/tmp/deck/sheets.py').read())
# ---------------- 渲染
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=W/100; cam=link(bpy.data.objects.new('c',cd)); cam.location=(W/200,H/200,20); S.camera=cam
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SMP; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.use_adaptive_sampling=True; S.render.film_transparent=True
S.render.resolution_x=W; S.render.resolution_y=H; S.render.resolution_percentage=PCT; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.45,.6,1); w.node_tree.nodes['Background'].inputs[1].default_value=.10
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast' if False else 'None'; S.view_settings.exposure=EXPO
B=os.environ.get('BORDER')
if B: a=[float(v) for v in B.split(',')]; S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=a[0]/W,a[1]/W,1-a[3]/H,1-a[2]/H
S.render.filepath=OUT; bpy.ops.render.render(write_still=True)
