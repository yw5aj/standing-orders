from fontTools.ttLib import TTFont
for n in ('text','heavy'):
    f=TTFont(f'/home/claude/nominal/css/fonts/datum-{n}.woff2'); g=f['glyf'][f.getBestCmap()[ord('。')]]; h=f['glyf'][f.getBestCmap()[ord('一')]]
    print(n,f['name'].getDebugName(1),len(f.getBestCmap()),'。points',len(g.coordinates),'bar',h.yMax-h.yMin,'cmap',f['cmap'].tables[0].format)
