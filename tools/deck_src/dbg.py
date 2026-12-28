import sys; src=open('/home/claude/nominal/tools/build-datum.py').read().split("\nf = TTFont(sys.argv[1])")[0].replace('__file__',"'/home/claude/nominal/tools/x.py'"); exec(src)
f=instantiateVariableFont(TTFont('/tmp/deck/noto.ttf'),{'wght':100}); gs=f.getGlyphSet(); have=f.getBestCmap()
for c in '单里重':
    L=outline(gs,have[ord(c)]); print(c,[round(area(q)) for q in L])
    outer=[Polygon(q).buffer(0) for q in L if area(q)<0]; holes=[Polygon(q).buffer(0) for q in L if area(q)>0]
    for o in outer:
        for h in holes:
            if o.contains(h.representative_point()): o=o.difference(h)
        for g in getattr(o,'geoms',[o]):
            for q in middle(g): print('  raw',[tuple(map(round,p)) for p in (q[0],q[len(q)//2],q[-1])],round(LineString(q).length),'->',[tuple(map(round,p)) for p in straighten(q)[0]])
