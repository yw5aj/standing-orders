# 镂书 Loushu：思源黑体可变字体（Noto Sans SC，OFL 1.1）按笔画拆开，加宽、削角，笔画相碰处留“桥”，像从钢板上凿穿的字；拉丁字母和数字是自己画的。
# Rerun after any new text. The source is Noto Sans SC [wght] from github.com/google/fonts (ofl/notosanssc), SIL OFL 1.1; the licence is css/fonts/OFL-loushu.txt.
# pip install fonttools brotli shapely   then   python3 tools/build-loushu.py 'NotoSansSC[wght].ttf'
# Any other open typeface will do as the skeleton (ttf or otf, one weight or many): give its path instead. Optional: weights and widths, e.g. 620,500 1.13,1.08.
import sys, math, os, json, glob
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon, LineString, Point, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.affinity import scale
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC, OUTDIR = sys.argv[1], root + '/css/fonts'
HAN = sorted({c for f in sorted(glob.glob(root + '/js/i18n/*.js') + glob.glob(root + '/js/story/*.js') + glob.glob(root + '/js/ui/**/*.js', recursive=True)) + [root + '/index.html', root + '/tools/extra-chars.txt'] for c in open(f, encoding='utf8').read() if '\u3400' <= c <= '\u9fff'}); CHARS = '·×−‑' # Cut has the Chinese letters too, for 22 px and up; below that build-datum.py's letters stand
D=-180
def arc(cx,cy,rx,ry,a,b,n=36,e=5.0): # 超椭圆：硬而宽
    o=[]
    for i in range(n+1):
        t=math.radians(a+(b-a)*i/n); c,s=math.cos(t),math.sin(t); k=(abs(c)**e+abs(s)**e)**(-1/e); o.append((cx+rx*c*k,cy+ry*s*k))
    return o
def latin():
    g={}; A=arc
    def d(ch,adv,*st): g[ch]=(adv,st)
    N=640; W=230; C=320 # 数字等宽
    d('0',N,A(C,358,W,358,91.6,268.4),A(C,358,W,358,-88.4,88.4)); d('1',N,[(170,600),(330,716),(330,0)])
    d('2',N,[(95,716),(400,716)]+A(400,546,145,170,90,-90)+[(95,376),(95,0)],[(95,0),(550,0)])
    d('3',N,[(95,716),(400,716)]+A(400,541,145,175,90,-90)+[(180,366)],[(400,366)]+A(400,183,150,183,90,-90)+[(90,0)])
    d('4',N,[(150,716),(95,190),(570,190)],[(430,470),(430,0)]); d('5',N,[(535,716),(105,716),(105,420),(390,420)]+A(390,210,158,210,90,-90)+[(90,0)])
    d('6',N,[(520,716),(300,716)]+A(300,506,210,210,90,180)+[(90,215)]+A(C,215,W,215,180,360)+A(C,215,W,205,0,90)+[(90,420)]); d('7',N,[(85,716),(550,716),(250,0)])
    d('8',N,A(C,545,205,171,0,360),A(C,187,W,187,90,450)); d('9',N,[(120,0),(340,0)]+A(340,210,210,210,-90,0)+[(550,501)]+A(C,501,W,215,0,270)+[(550,286)])
    d('A',740,[(60,0),(330,716),(410,716),(680,0)],[(170,200),(570,200)]); d('B',690,[(100,0),(100,716),(430,716)]+A(430,543,150,173,90,-90)+[(100,370)],[(430,370)]+A(430,185,160,185,90,-90)+[(100,0)])
    d('C',720,[(635,716),(360,716)]+A(360,456,265,260,90,180)+[(95,260)]+A(360,260,265,260,180,270)+[(635,0)]); d('D',760,[(100,0),(100,716),(380,716)]+A(380,456,285,260,90,0)+[(665,260)]+A(380,260,285,260,0,-90)+[(100,0)])
    d('E',640,[(570,716),(100,716),(100,0),(575,0)],[(100,366),(500,366)]); d('F',610,[(560,716),(100,716),(100,0)],[(100,350),(490,350)])
    d('G',770,[(660,716),(360,716)]+A(360,456,265,260,90,180)+[(95,260)]+A(360,260,265,260,180,270)+[(670,0),(670,350),(420,350)]); d('H',780,[(100,0),(100,716)],[(680,0),(680,716)],[(100,366),(680,366)])
    d('I',280,[(140,0),(140,716)]); d('J',600,[(500,716),(500,220)]+A(290,220,210,220,0,-90)+[(80,0)]); d('K',690,[(100,0),(100,716)],[(610,716),(250,366),(630,0)],[(100,366),(250,366)])
    d('L',590,[(100,716),(100,0),(550,0)]); d('M',900,[(100,0),(100,716),(200,716),(450,200),(700,716),(800,716),(800,0)]); d('N',780,[(100,0),(100,716),(190,716),(590,0),(680,0),(680,716)])
    d('O',790,A(395,358,295,358,0,360)); d('P',660,[(100,0),(100,716),(400,716)]+A(400,516,185,200,90,-90)+[(100,316)]); d('Q',790,A(395,358,295,358,0,360),[(440,190),(730,-70)])
    d('R',700,[(100,0),(100,716),(420,716)]+A(420,526,180,190,90,-90)+[(100,336)],[(380,336),(625,0)]); d('S',680,[(585,716),(300,716)]+A(300,543,205,173,90,270)+[(400,370)]+A(400,185,190,185,90,-90)+[(90,0)])
    d('T',670,[(35,716),(635,716)],[(335,716),(335,0)]); d('U',770,[(95,716),(95,250)]+A(385,250,290,250,180,360)+[(675,716)]); d('V',720,[(50,716),(320,0),(400,0),(670,716)])
    d('W',1040,[(50,716),(220,0),(300,0),(520,560),(740,0),(820,0),(990,716)]); d('X',700,[(60,716),(640,0)],[(640,716),(60,0)]); d('Y',690,[(40,716),(345,330),(650,716)],[(345,330),(345,0)]); d('Z',660,[(75,716),(590,716),(75,0),(600,0)])
    X=500
    d('a',640,[(130,X),(545,X),(545,0)],[(545,290),(260,290)]+A(260,145,170,145,90,270)+[(545,0)]); d('b',650,[(95,716),(95,0),(330,0)]+A(330,250,235,250,-90,90)+[(95,X)]); d('c',580,[(520,X),(320,X)]+A(320,250,230,250,90,270)+[(520,0)])
    d('d',650,[(555,716),(555,0),(320,0)]+A(320,250,235,250,270,90)+[(555,X)]); d('e',640,[(95,250),(555,250),(555,300)]+A(325,300,230,200,0,180)+[(95,200)]+A(325,200,230,200,180,270)+[(540,0)])
    d('f',420,[(400,716),(320,716)]+A(320,576,160,140,90,180)+[(160,0)],[(30,X),(390,X)]); d('g',650,[(555,0),(320,0)]+A(320,250,235,250,270,90)+[(555,X),(555,-40)]+A(400,-40,155,150,0,-90)+[(130,-190)])
    d('h',640,[(95,716),(95,0)],[(95,X),(340,X)]+A(340,300,205,200,90,0)+[(545,0)]); d('i',230,[(115,X),(115,0)],['dot',115,690]); d('j',240,[(125,X),(125,-60)]+A(-10,-60,135,130,0,-90),['dot',125,690]); d('k',580,[(95,716),(95,0)],[(500,X),(210,250),(520,0)],[(95,250),(210,250)])
    d('l',230,[(115,716),(115,0)]); d('m',960,[(95,X),(95,0)],[(95,X),(690,X)]+A(690,300,175,200,90,0)+[(865,0)],[(480,X),(480,0)]); d('n',640,[(95,0),(95,X),(340,X)]+A(340,300,205,200,90,0)+[(545,0)])
    d('o',650,A(325,250,230,250,0,360)); d('p',650,[(95,-190),(95,X),(330,X)]+A(330,250,235,250,90,-90)+[(95,0)]); d('q',650,[(555,-190),(555,X),(320,X)]+A(320,250,235,250,90,270)+[(555,0)]); d('r',440,[(95,0),(95,X),(410,X)])
    d('s',570,[(495,X),(250,X)]+A(250,382,165,118,90,270)+[(330,264)]+A(330,132,160,132,90,-90)+[(75,0)]); d('t',430,[(160,680),(160,150)]+A(310,150,150,150,180,270)+[(400,0)],[(30,X),(395,X)]); d('u',640,[(95,X),(95,200)]+A(300,200,205,200,180,270)+[(545,0),(545,X)])
    d('v',590,[(45,X),(255,0),(335,0),(545,X)]); d('w',860,[(45,X),(180,0),(255,0),(430,400),(605,0),(680,0),(815,X)]); d('x',570,[(55,X),(515,0)],[(515,X),(55,0)]); d('y',590,[(45,X),(295,0)],[(545,X),(240,-190),(130,-190)]); d('z',550,[(65,X),(480,X),(65,0),(490,0)])
    d('+',N,[(100,330),(540,330)],[(320,550),(320,110)]); d('-',420,[(70,330),(350,330)]); d('–',N,[(70,345),(570,345)]); d('/',460,[(380,760),(80,-60)])
    d('.',230,['dot',115,40]); d(',',230,[(130,60),(80,-110)]); d(':',280,['dot',140,480],['dot',140,95]); d("'",200,[(100,716),(100,560)]); d('·',300,['dot',150,358]); d(' ',290)
    d('!',240,[(120,716),(120,220)],['dot',120,45]); d('?',560,[(80,716),(310,716)]+A(310,560,170,156,90,-90)+[(260,404),(260,210)],['dot',260,45]); d('(',300,[(230,790)]+A(290,358,190,400,130,230)+[(230,-75)]); d(')',300,[(70,790)]+A(10,358,190,400,50,-50)+[(70,-75)])
    d('%',860,A(230,540,140,176,0,360),A(630,176,140,176,0,360),[(660,716),(200,0)]); d('=',N,[(100,430),(540,430)],[(100,230),(540,230)]); d('&',760,[(650,0),(180,500)]+A(300,580,130,136,180,0)+[(430,540),(130,300)]+A(300,190,205,190,180,300)+[(640,360)]); d(';',280,['dot',140,480],[(150,60),(100,-110)])
    d('"',360,[(110,716),(110,540)],[(250,716),(250,540)]); d('_',560,[(40,-60),(520,-60)]); d('*',480,[(240,716),(240,420)],[(110,640),(370,500)],[(370,640),(110,500)]); d('#',760,[(260,716),(200,0)],[(560,716),(500,0)],[(70,490),(700,490)],[(60,220),(690,220)]); d('<',560,[(470,600),(110,358),(470,116)]); d('>',560,[(90,600),(450,358),(90,116)]); d('×',560,[(110,530),(450,190)],[(450,530),(110,190)])
    g['−']=g['-'] ; g['‑']=g['-']; g['\u2019']=g["'"]; g['\u2018']=g["'"]
    return g
def fit(y,ch,k):
    if y<0: return y+(k/2 if y<-60 else 0)
    if ch.islower(): return k/2+y*(500-k)/500 if y<=500 else 500-k/2+(y-500)
    return k/2+y*(716-k)/716
def width(polys):
    w=sorted(2*p.area/p.length for p in polys if p.area>0); return w[len(w)//2] if w else 40
def bridge(polys, gap):
    w=width(polys); L=[p.area/w for p in polys]; out=list(polys)
    for i in range(len(polys)):
        for j in range(i+1,len(polys)):
            x=polys[i].intersection(polys[j])
            if polys[i].distance(polys[j])>3 : continue
            lose=i if L[i]<L[j] else j; win=i+j-lose
            r=out[lose].difference(polys[win].buffer(gap,cap_style=2,join_style=2)); ps=[p for p in getattr(r,'geoms',[r]) if p.area>.55*w*w]
            if ps: out[lose]=unary_union(ps)
    return out
def slits(p,gap,w): # 笔画已经连成一片的字体：每个封闭的空心，上边开一道桥
    for g in list(getattr(p,'geoms',[p])):
        for r in g.interiors:
            x0,y0,x1,y1=r.bounds; q=p.difference(box((x0+x1)/2-gap/2,y1-2,(x0+x1)/2+gap/2,y1+w*1.6)); p=q if not q.is_empty else p
    return p
def bars(p,w): # 一笔里又长又直的几段：成对的平行边，返回中轴
    R=[list(r.simplify(5).coords) for r in [p.exterior,*p.interiors]] if p.geom_type=='Polygon' else [list(r.simplify(5).coords) for g in p.geoms for r in [g.exterior,*g.interiors]]; E=[(a,b) for q in R for a,b in zip(q,q[1:]) if math.dist(a,b)>150]; out=[]
    for i,(a,b) in enumerate(E):
        L=math.dist(a,b); u=((b[0]-a[0])/L,(b[1]-a[1])/L)
        for c,d in E[i+1:]:
            M=math.dist(c,d); v=((d[0]-c[0])/M,(d[1]-c[1])/M)
            if u[0]*v[0]+u[1]*v[1]>-.985: continue
            h=(c[0]-a[0])*-u[1]+(c[1]-a[1])*u[0]
            if not .55*w<abs(h)<1.6*w: continue
            s0,s1=sorted(((c[0]-a[0])*u[0]+(c[1]-a[1])*u[1],(d[0]-a[0])*u[0]+(d[1]-a[1])*u[1])); s0,s1=max(0,s0),min(L,s1)
            if s1-s0>190: out.append((s1-s0,[(a[0]+u[0]*t-u[1]*h/2,a[1]+u[1]*t+u[0]*h/2) for t in (s0,s1)],u,abs(h)))
    return out
def punch(polys,gap,w): # 断口：每字至多三处，只断长直的笔，离别的笔越远越好；交叉处、密的部件一概不断
    if len(polys)<2: return polys
    C=[]; U=unary_union([q.buffer(0) for q in polys]); W=[Polygon(r) for g in getattr(U,'geoms',[U]) for r in g.interiors]; shut=lambda x,y: any(q.contains(Point(x,y)) for q in W)
    for i,p in enumerate(polys):
        rest=unary_union([q for j,q in enumerate(polys) if j!=i]) if len(polys)>1 else None
        for L,(a,b),u,h in bars(p,w):
            for k in range(9):
                t=.14+.09*k; x,y=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t; e=min(t,1-t)*L; n=1e3 if rest is None else rest.distance(LineString([(x-u[1]*h/2,y+u[0]*h/2),(x+u[1]*h/2,y-u[0]*h/2)])); free=min(n,e); m=LineString([(x-u[1]*h*.45,y+u[0]*h*.45),(x+u[1]*h*.45,y-u[0]*h*.45)])
                if free>=max(62,w*.72) and p.buffer(1).contains(m) and not (shut(x-u[1]*h*.9,y+u[0]*h*.9) and shut(x+u[1]*h*.9,y-u[0]*h*.9)): C.append((min(free,170)+L*.12,i,(x,y),u,h))
    C.sort(key=lambda c:-c[0]); got=[]; most=3 if len(polys)>=9 else 2 if len(polys)>3 else 1
    for c in C:
        if len(got)>=most: break
        if any(math.dist(c[2],g[2])<330 or (c[1]==g[1] and len(polys)>1) for g in got): continue
        got.append(c)
    out=list(polys)
    for _,i,(x,y),u,h in got: out[i]=out[i].difference(LineString([(x-u[1]*h*1.1,y+u[0]*h*1.1),(x+u[1]*h*1.1,y-u[0]*h*1.1)]).buffer(gap/2,cap_style=2))
    return out
def chamfer(p,w): # 削角
    r=w*.30; q=p.buffer(-r,join_style=2,mitre_limit=3).buffer(r,join_style=3); return q if not q.is_empty and q.area>.9*p.area else p
def draw(shape):
    pen=TTGlyphPen(None)
    for p in getattr(shape,'geoms',[shape]):
        if p.is_empty or p.area<60: continue
        p=orient(p.simplify(1),-1)
        for ring in [p.exterior,*p.interiors]:
            c=list(ring.coords)[:-1]
            if len(c)<3: continue
            pen.moveTo((round(c[0][0]),round(c[0][1]))); [pen.lineTo((round(x),round(y))) for x,y in c[1:]]; pen.closePath()
    return pen.glyph()
def contours(gs,name):
    rp=DecomposingRecordingPen(gs); gs[name].draw(rp); res=[]; cur=[]; EM=1000/UPM
    for op,a in rp.value:
        if op=='moveTo': cur=[a[0]]
        elif op=='lineTo': cur.append(a[0])
        elif op=='curveTo':
            p0=cur[-1]; c1,c2,e=a
            for t in range(1,9): t/=8; cur.append(tuple((1-t)**3*p0[i]+3*t*(1-t)**2*c1[i]+3*t*t*(1-t)*c2[i]+t**3*e[i] for i in (0,1)))
        elif op=='qCurveTo':
            pts=list(a); p0=cur[-1]
            for k in range(len(pts)-1):
                c=pts[k]; e=pts[k+1] if k==len(pts)-2 else ((pts[k][0]+pts[k+1][0])/2,(pts[k][1]+pts[k+1][1])/2)
                for t in range(1,7): t/=6; cur.append(((1-t)**2*p0[0]+2*t*(1-t)*c[0]+t*t*e[0],(1-t)**2*p0[1]+2*t*(1-t)*c[1]+t*t*e[1]))
                p0=e
        elif op in('closePath','endPath'):
            if len(cur)>2: res.append([(x*EM,y*EM) for x,y in cur])
    return res
def signed(c): return sum(x1*y2-x2*y1 for (x1,y1),(x2,y2) in zip(c,c[1:]+c[:1]))/2
def make(style, wght, gap, latsw, wide, chars=''):
    f=TTFont(SRC); f=instantiateVariableFont(f,{'wght':wght}) if 'fvar' in f else f; cmap=f.getBestCmap(); gs=f.getGlyphSet(); L=latin(); global UPM; UPM=f['head'].unitsPerEm; TT='glyf' in f
    glyphs={'.notdef':TTGlyphPen(None).glyph()}; adv={'.notdef':(1000,0)}; cm={}
    for ch in sorted(set(CHARS)|set(L)|set(chars)):
        if ord(ch)<32 or ord(ch)==127: continue
        nm='u%04X'%ord(ch)
        if ch in L:
            a,st=L[ch]; polys=[]; k=latsw
            for s in st:
                if s and s[0]=='dot': polys.append(box(s[1]-k*.62,s[2]-k*.62,s[1]+k*.62,s[2]+k*.62)); continue
                # 笔画整个落在字高以内
                s=[(x,fit(y,ch,k)) for x,y in s]
                polys.append(LineString(s).buffer(k/2,cap_style=2,join_style=2,mitre_limit=2))
            w=k
        else:
            if ord(ch) not in cmap: print('missing',ch); continue
            cs=contours(gs,cmap[ord(ch)]); a=f['hmtx'][cmap[ord(ch)]][0]*1000/UPM; sg=1 if TT else -1
            outer=[Polygon(c).buffer(0) for c in cs if signed(c)*sg<0]; holes=[Polygon(c).buffer(0) for c in cs if signed(c)*sg>0]; polys=[]
            for o in outer:
                for h in holes:
                    if o.buffer(1).contains(h): o=o.difference(h) # 空心要整个落在这一笔的外框里，横穿的那一笔不算
                polys.append(o)
            if ch in '，。、：；？！（）“”': a*= .8
            polys=[scale(p,wide,1,origin=(0,0)) for p in polys]; a*=wide; w=width(polys)
        han='\u3400'<=ch<='\u9fff'
        if gap and not han: polys=[slits(p,gap,w) for p in bridge(polys,gap)]
        polys=[chamfer(p,w) for p in polys]
        if gap and han: polys=punch(polys,gap,w)
        glyphs[nm]=draw(unary_union([p.buffer(0) for p in polys])) if polys else TTGlyphPen(None).glyph(); adv[nm]=(round(a),0); cm[ord(ch)]=nm
    fb=FontBuilder(1000,isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cm); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({k:(v[0],getattr(fb.font['glyf'][k],'xMin',0) or 0) for k,v in adv.items()}); fb.setupHorizontalHeader(ascent=880,descent=-120)
    fam='Loushu '+style
    fb.setupNameTable({'familyName':fam,'styleName':'Regular','psName':fam.replace(' ','')+'-Regular','copyright':'Derived from Noto Sans SC (c) 2014-2021 Adobe. Latin and figures drawn for All Nominal.','licenseDescription':'SIL Open Font License 1.1','licenseInfoURL':'https://scripts.sil.org/OFL'})
    fb.setupOS2(sTypoAscender=880,sTypoDescender=-120,usWinAscent=1000,usWinDescent=300); fb.setupPost()
    p=f'{OUTDIR}/loushu-{style.lower()}.woff2'; fb.font.flavor='woff2'; fb.save(p); print(p,len(glyphs),os.path.getsize(p)//1024,'kB'); return cm
WG=[float(v) for v in (sys.argv[2] if len(sys.argv)>2 else '620,500').split(',')]; WD=[float(v) for v in (sys.argv[3] if len(sys.argv)>3 else '1.13,1.08').split(',')]
make('Cut',WG[0],20,104,WD[0],HAN); cm=make('Text',WG[1],0,96,WD[1])
json.dump(''.join(sorted(map(chr,cm))),open(os.devnull,'w'),ensure_ascii=False)
