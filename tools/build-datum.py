"""机刻体 / Datum: the Chinese letters of the machine. Rerun after any new text, one command:
     python3 tools/build-datum.py 'NotoSansSC[wght].ttf'      (pip install fonttools brotli shapely scikit-image)
The skeletons are the middle lines of the strokes of Noto Sans SC in its thinnest weight (github.com/google/fonts, ofl/notosanssc, SIL OFL 1.1; licence: css/fonts/OFL-datum.txt), so every
character has the simplified standard form. Everything one sees is cut anew: strokes of one width, square ends, curves broken into straight pieces, a bar that turns down has its corner
taken off at 45 degrees; crowded characters take a finer cutter. Any other open typeface with the same strokes will do as the skeleton."""
import sys, math, os, json, glob
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union
from PIL import Image, ImageDraw
from skimage.morphology import skeletonize
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = root + '/css/fonts'
txt = ''.join(open(f, encoding='utf8').read() for f in sorted(glob.glob(root + '/js/i18n/*.js') + glob.glob(root + '/js/story/*.js') + glob.glob(root + '/js/ui/**/*.js', recursive=True)) + [root + '/index.html', root + '/tools/extra-chars.txt'])
HAN = sorted({c for c in txt if '\u3400' <= c <= '\u9fff'}); WIDE = 1.10; PX = 2.5 # font units in a pixel of the picture the middle lines are taken from
dist = math.dist
def mid(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def turn(a, b, c):
    u, v = (b[0] - a[0], b[1] - a[1]), (c[0] - b[0], c[1] - b[1]); return abs(math.degrees(math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])))
def outline(gs, name):
    rp = DecomposingRecordingPen(gs); gs[name].draw(rp); L = []; cur = []
    for op, a in rp.value:
        if op == 'moveTo': cur = [a[0]]
        elif op == 'lineTo': cur.append(a[0])
        elif op == 'qCurveTo':
            p0 = cur[-1]
            for k in range(len(a) - 1):
                q = a[k]; e = a[k + 1] if k == len(a) - 2 else mid(a[k], a[k + 1], .5)
                for t in range(1, 7): t /= 6; cur.append(mid(mid(p0, q, t), mid(q, e, t), t))
                p0 = e
        elif op == 'closePath' and len(cur) > 2: L.append(cur)
    return L
def area(q): return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(q, q[1:] + q[:1])) / 2
def middle(region):
    """The middle lines of one piece of ink, as paths; at a crossing the straightest pair goes on as one stroke."""
    x0, y0, x1, y1 = region.bounds; x0 -= 10; y0 -= 10; W, H = int((x1 - x0) / PX) + 5, int((y1 - y0) / PX) + 5; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); f = lambda r: [((x - x0) / PX, (y - y0) / PX) for x, y in r.coords]
    d.polygon(f(region.exterior), fill=1); [d.polygon(f(r), fill=0) for r in region.interiors]; S = skeletonize(np.asarray(im) > 0); P = {(x, y) for y, x in zip(*np.nonzero(S))}
    def nb(p):
        a = [(p[0] + i, p[1] + j) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)) if (p[0] + i, p[1] + j) in P]; return a + [(p[0] + i, p[1] + j) for i, j in ((1, 1), (1, -1), (-1, 1), (-1, -1)) if (p[0] + i, p[1] + j) in P and (p[0] + i, p[1]) not in P and (p[0], p[1] + j) not in P]
    N = {p: nb(p) for p in P}; node = {p for p in P if len(N[p]) != 2}; E = []; seen = set()
    for n in node or set(list(P)[:1]):
        for q in N[n]:
            if (n, q) in seen: continue
            path = [n, q]
            while path[-1] not in node and path[-1] != n:
                nx = [r for r in N[path[-1]] if r != path[-2]]
                if not nx: break
                path.append(nx[0])
            seen.add((n, q)); seen.add((path[-1], path[-2])); E.append(path)
    if not E: return []
    U = [[(x0 + x * PX, y0 + y * PX) for x, y in p] for p in E]; ln = lambda q: sum(map(dist, q, q[1:])); deg = lambda p: sum((dist(p, q[0]) < 9) + (dist(p, q[-1]) < 9) for q in U)
    U = [q for q in U if ln(q) > 26 or (deg(q[0]) < 2 and deg(q[-1]) < 2) or (dist(q[0], q[-1]) < 1 and ln(q) > 26)] # hairs at the corners
    while True: # join
        best = None
        for i in range(len(U)):
            for j in range(i + 1, len(U)):
                for a in (0, 1):
                    for b in (0, 1):
                        p, q = U[i] if a else U[i][::-1], U[j] if not b else U[j][::-1]
                        if dist(p[-1], q[0]) > 16 or dist(U[i][0], U[i][-1]) < 9 or dist(U[j][0], U[j][-1]) < 9: continue
                        k = 14; s = turn(p[max(0, len(p) - 1 - k)], p[-1], p[-1]) if False else turn(p[max(0, len(p) - k)], mid(p[-1], q[0], .5), q[min(len(q) - 1, k - 1)]); others = sum((dist(p[-1], r[0]) < 14) + (dist(p[-1], r[-1]) < 14) for m, r in enumerate(U) if m not in (i, j)) + (0)
                        if (s < 32 or not others) and (best is None or s < best[0]): best = (s, i, j, p + q)
        if not best: return U
        U = [q for k, q in enumerate(U) if k not in best[1:3]] + [best[3]]
def straighten(q, z=1):
    """Few straight pieces instead of a curve; what is nearly level or upright becomes so."""
    shut = dist(q[0], q[-1]) < 9
    if shut: # a box: begin at its upper left corner
        i = min(range(len(q)), key=lambda i: q[i][0] - q[i][1]); q = q[i:] + q[1:i + 1]; m = max(range(len(q)), key=lambda i: dist(q[0], q[i])); r = [*LineString(q[:m + 1]).simplify(13 * z).coords][:-1] + [*LineString(q[m:]).simplify(13 * z).coords]; r[-1] = r[0]
    else: L = LineString(q); r = [*L.simplify(z * (13 if L.length > 260 else 11 if L.length > 120 else 9)).coords]
    r = [list(p) for p in r]
    for _ in range(2):
        for a, b in zip(r, r[1:]):
            dx, dy = abs(a[0] - b[0]), abs(a[1] - b[1])
            if dy < dx * .07 + 2 and dx > 30: a[1] = b[1] = (a[1] + b[1]) / 2
            elif dx < dy * .06 + 2 and dy > 30: a[0] = b[0] = (a[0] + b[0]) / 2
        if shut: r[-1] = r[0]
    return [tuple(p) for p in r], shut
def cutcorner(q, k):
    r = [q[0]]
    for a, b, c in zip(q, q[1:], q[2:]):
        u, v = dist(a, b), dist(b, c)
        if b[0] - a[0] > u * .9 and b[1] - c[1] > v * .72 and 55 < turn(a, b, c) < 125 and u > k * 1.3 and v > k * 1.3: r += [mid(b, a, k / u), mid(b, c, k / v)]
        else: r.append(b)
    return r + [q[-1]]
def ink(paths, W, cut=34):
    sh = []
    for q, shut in paths:
        q = cutcorner(q, W * .45 + cut)
        if shut: q = q + [mid(q[0], q[1], .5)]
        if not shut: e = W * .24; q = [mid(q[0], q[1], -e / max(dist(q[0], q[1]), 1))] + list(q[1:-1]) + [mid(q[-1], q[-2], -e / max(dist(q[-1], q[-2]), 1))]
        sh.append(LineString(q).buffer(W / 2, cap_style='flat', join_style='mitre', mitre_limit=2.2).buffer(0))
    return unary_union(sh)
def count(u, least): # pieces of ink and windows in it: a fat cutter must leave as many as a fine one
    g = list(getattr(u, 'geoms', [u])); return len(g), sum(Polygon(r).area > least for p in g for r in p.interiors)
def dot(x, y, s): return box(x - s / 2, y - s / 2, x + s / 2, y + s / 2)
def punct(c, w):
    ln = lambda *q: LineString(q).buffer(w / 2, cap_style='flat', join_style='mitre', mitre_limit=2.5); s = w * 1.45; ring = box(88, -32, 312, 192); two = lambda f, d: unary_union([f(0), f(d)])
    return {'，': (lambda: unary_union([dot(170, 30, s), ln((170 + s * .2, 30), (170 + s * .2, -28), (130, -96))]), 600), '。': (lambda: ring.difference(ring.buffer(-w * .72, join_style='mitre')), 640), '、': (lambda: ln((100, 120), (250, -40)), 580), '：': (lambda: unary_union([dot(250, 530, s), dot(250, 70, s)]), 540), '；': (lambda: unary_union([dot(250, 530, s), dot(250, 70, s), ln((250 + s * .2, 70), (250 + s * .2, 0), (200, -80))]), 540),
      '·': (lambda: dot(230, 360, s), 460), '—': (lambda: ln((0, 360), (1100, 360)), 1100), '…': (lambda: unary_union([dot(x, 330, s) for x in (180, 550, 920)]), 1100), '！': (lambda: unary_union([ln((220, 760), (220, 230)), dot(220, 50, s)]), 440), '？': (lambda: unary_union([ln((80, 720), (330, 720), (430, 620), (430, 480), (262, 350), (262, 220)), dot(262, 50, s)]), 520),
      '“': (lambda: two(lambda d: ln((210 + d, 800), (150 + d, 640)), 170), 500), '”': (lambda: two(lambda d: ln((170 + d, 800), (110 + d, 640)), 170), 500), '‘': (lambda: ln((210, 800), (150, 640)), 320), '’': (lambda: ln((170, 800), (110, 640)), 320),
      '（': (lambda: ln((400, 840), (270, 650), (270, 90), (400, -100)), 500), '）': (lambda: ln((100, 840), (230, 650), (230, 90), (100, -100)), 500), '《': (lambda: two(lambda d: ln((280 + d, 690), (110 + d, 370), (280 + d, 50)), 190), 580), '》': (lambda: two(lambda d: ln((110 + d, 690), (280 + d, 370), (110 + d, 50)), 190), 580)}[c]
MARKS = '，。、：；·—…！？“”‘’（）《》'
FINER = dict.fromkeys('惯密牵阅嘴爆露赢影熟配哼温漏慢最', .88) | {'零': .66, '燃': .76, '管': .86, '藏': .93} # strokes that lie closer than the count of them tells
def font(name, w0, room, SK, cut=34):
    order = ['.notdef']; gl = {'.notdef': TTGlyphPen(None).glyph()}; mt = {'.notdef': (500, 0)}; cm = {}; used = {}
    for c in HAN + list(MARKS):
        if c in MARKS: f, adv = punct(c, w0 * .92); u = f()
        else:
            S = SK[c]; adv = round(1000 * WIDE); n = sum(LineString(q).length for q, _ in S); W = min(w0, room / n) # as much ink as the square bears ...
            W = max(W, w0 * .72) * FINER.get(c, 1); want = count(ink(S, 40, cut), 1500)[1]
            for _ in range(8): # ... and no window ever filled up
                u = ink(S, W, cut)
                if count(u, 500)[1] >= want: break
                W *= .97
            used[c] = round(W / w0, 2)
        pen = TTGlyphPen(None); u = u.simplify(.8)
        for poly in getattr(u, 'geoms', [u]):
            for j, ring in enumerate([poly.exterior, *poly.interiors]):
                pts = [(round(x), round(y)) for x, y in list(ring.coords)[:-1]]
                if len(pts) < 3 or (j and abs(area(pts)) < 260): continue
                if (area(pts) > 0) == (j == 0): pts.reverse()
                pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        n = 'u%04X' % ord(c); g = pen.glyph(); gl[n] = g; g.recalcBounds(None); mt[n] = (adv, g.xMin); order.append(n); cm[ord(c)] = n
    fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cm); fb.setupGlyf(gl); fb.setupHorizontalMetrics(mt); fb.setupHorizontalHeader(ascent=880, descent=-120); fb.setupOS2(sTypoAscender=880, sTypoDescender=-120, usWinAscent=1000, usWinDescent=300)
    fb.setupNameTable({'familyName': 'Datum ' + name, 'styleName': 'Regular', 'copyright': 'Skeletons derived from Noto Sans SC (c) 2014-2021 Adobe. Strokes and marks cut for All Nominal.', 'licenseDescription': 'SIL Open Font License 1.1', 'licenseInfoURL': 'https://scripts.sil.org/OFL'}); fb.setupPost(); fb.font.flavor = 'woff2'; p = f'{out}/datum-{name.lower()}.woff2'; fb.save(p); print(p, len(cm), os.path.getsize(p) // 1024, 'kB; finest', sorted(used.items(), key=lambda q: q[1])[:10]); return cm
f = TTFont(sys.argv[1]); f = instantiateVariableFont(f, {'wght': 100}) if 'fvar' in f else f; gs = f.getGlyphSet(); have = f.getBestCmap(); SK = {}; ST = {}
for c in HAN:
    L = outline(gs, have[ord(c)]); outer = [Polygon(q).buffer(0) for q in L if area(q) < 0]; holes = [Polygon(q).buffer(0) for q in L if area(q) > 0]; S = []; Z = []
    for o in outer:
        for h in holes:
            if o.buffer(1).contains(h): o = o.difference(h) # a window belongs to the outline all around it, not to a stroke that runs across it
        for g in getattr(o, 'geoms', [o]): M = middle(g); S += [straighten(q) for q in M]; Z += [straighten(q, 1.5) for q in M]
    SK[c], ST[c] = ([([(x * WIDE, y) for x, y in q], s) for q, s in T if len(q) > 1] for T in (S, Z))
cm = font('Heavy', 112, 610000, SK); font('Text', 100, 580000, ST, 52) # for sentences: a little lighter, the bends harder and the corners cut deeper, so that it still shows at 13 px
json.dump(''.join(map(chr, sorted(cm))), open(out + '/datum.json', 'w'), ensure_ascii=False)
