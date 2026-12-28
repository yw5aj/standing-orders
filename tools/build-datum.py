"""机刻体 / Datum: the Chinese letters of the machine. Rerun after any new text:
     python3 tools/build-datum.py                                  (pip install fonttools brotli shapely)
A character that has no skeleton yet needs the source once more:
     python3 tools/build-datum.py dump_newest_only.txt 'NotoSansSC[wght].ttf'
   dump_newest_only.txt is in https://glyphwiki.org/dump.tar.gz; the skeletons in use are kept in tools/datum-skeletons.json.
Skeletons: stroke data of the GlyphWiki project, free to use, change and pass on, also commercially (css/fonts/LICENSE-GlyphWiki.txt). GlyphWiki draws the Japanese form
first, so of all its variants the one nearest to the simplified standard form is taken (measured against Noto Sans SC, which is only looked at, nothing of it is in the
result), and those in FIX by hand. The strokes are all drawn here: one width, square ends, curves broken into straight pieces, corners cut at 45 degrees."""
import sys, math, os, json, glob, re
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from shapely.affinity import affine_transform
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = root + '/css/fonts'; STORE = root + '/tools/datum-skeletons.json'
txt = ''.join(open(f, encoding='utf8').read() for f in sorted(glob.glob(root + '/js/i18n/*.js') + glob.glob(root + '/js/story/*.js') + glob.glob(root + '/js/ui/**/*.js', recursive=True)) + [root + '/index.html'])
HAN = sorted({c for c in txt if '\u3400' <= c <= '\u9fff'}); WIDE, BASE = 1.1, 170
# name of a GlyphWiki glyph, or strokes in its own notation, for characters whose variants are all wrong
FIX = json.load(open(root + '/tools/datum-fix.json', encoding='utf8')) if os.path.exists(root + '/tools/datum-fix.json') else {}
def nums(s):
    r = []
    for x in s.split(':'):
        try: r.append(int(float(x)))
        except ValueError: r.append(x)
    return r
def st(dp, sp, p, lo, hi):
    if p < sp + 100: a, b, c, d = lo, sp + 100, lo, dp + 100
    else: a, b, c, d = sp + 100, hi, dp + 100, hi
    return p if b == a else (p - a) / (b - a) * (d - c) + c
def strokes(G, name, depth=0, data=None):
    d = data or G.get(name) or G.get(name.split('@')[0])
    if not d or depth > 9: return []
    r = []
    for s in d.split('$'):
        n = nums(s)
        if n[0] == 99:
            sub = strokes(G, str(n[7]), depth + 1); sx, sy = n[1], n[2]; x1, y1, x2, y2 = n[3:7]; sx2 = n[9] if len(n) > 9 and isinstance(n[9], int) else 0; sy2 = n[10] if len(n) > 10 and isinstance(n[10], int) else 0
            if sub and (sx or sy):
                if sx > 100: sx -= 200
                else: sx2 = sy2 = 0
                X = [p[0] for q in sub for p in q[3]]; Y = [p[1] for q in sub for p in q[3]]; bx = min(X), max(X); by = min(Y), max(Y); sub = [(t, a, b, [(st(sx, sx2, x, *bx), st(sy, sy2, y, *by)) for x, y in P]) for t, a, b, P in sub]
            r += [(t, a, b, [(x1 + x * (x2 - x1) / 200, y1 + y * (y2 - y1) / 200) for x, y in P]) for t, a, b, P in sub]
        elif n[0] in (1, 2, 3, 4, 6, 7):
            c = [x if isinstance(x, (int, float)) else 0 for x in n[3:]]; k = {1: 2, 2: 3, 3: 3, 4: 3, 6: 4, 7: 4}[n[0]]; P = [(c[i], c[i + 1]) for i in range(0, min(len(c) - 1, k * 2), 2)]
            if len(P) == k: r.append((n[0], n[1] if isinstance(n[1], int) else 0, n[2] if isinstance(n[2], int) else 0, P))
    return r
def mid(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def toward(a, b, d): L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; return mid(a, b, min(d / L, .5))
def facet(a, c, b):
    L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; dev = abs((b[0] - a[0]) * (a[1] - c[1]) - (a[0] - c[0]) * (b[1] - a[1])) / L
    if L < 40 or dev < L * .10: return [a, b]
    return [a, mid(a, c, .72), mid(c, b, .42), b] if dev > L * .32 else [a, mid(mid(a, c, .8), mid(c, b, .2), .5), b]
def line(s):
    t, a, b, P = s; b %= 100
    if t == 1:
        (x1, y1), (x2, y2) = P
        if abs(y2 - y1) < 8 and abs(x2 - x1) > 20: y1 = y2 = (y1 + y2) / 2
        if abs(x2 - x1) < 6 and abs(y2 - y1) > 20: x1 = x2 = (x1 + x2) / 2
        r = [(x1, y1), (x2, y2)]
        if b == 4: k = min(11, abs(y2 - y1) * .3); r = [(x1, y1), (x2, y2 - k), (x2 - k, y2), (x2 - k - 12, y2)]
        return r, True
    if t in (2, 6):
        r = facet(P[0], P[1] if t == 2 else mid(P[1], P[2], .5), P[-1])
        if b == 4: r += [(r[-1][0] - 16, r[-1][1] - 2)]
        if b == 5: r += [(r[-1][0], r[-1][1] - 20)]
        return r, False
    if t == 7: r = facet(*P[1:]); return [P[0]] + r, False
    k = 15 if t == 3 else 26; r = [P[0], toward(P[1], P[0], k), toward(P[1], P[2], k), P[2]]
    if b == 5: r += [(r[-1][0], r[-1][1] - 24)]
    return r, t == 3
def corners(S, k):
    """A bar that turns down at its right end: one stroke with its corner cut, as a milling head leaves it."""
    S = [(list(q), sq) for q, sq in S]; used = set()
    for i, (h, sq) in enumerate(S):
        if len(h) != 2 or abs(h[0][1] - h[1][1]) > 1: continue
        if h[0][0] > h[1][0]: h.reverse()
        for j, (v, sv) in enumerate(S):
            if j == i or j in used or i in used or abs(v[0][0] - h[1][0]) > 5 or abs(v[0][1] - h[1][1]) > 5 or v[1][1] <= v[0][1] + k or h[1][0] - h[0][0] < k * 1.6 or abs(v[1][0] - v[0][0]) > abs(v[1][1] - v[0][1]): continue
            x, y = h[1]; d = toward((x, y), v[1], k * 1.0); d = mid((x, y), v[1], min(.6, k / math.hypot(v[1][0] - x, v[1][1] - y))); S[i] = ([h[0], (x - k, y), d] + v[1:], sq); S[j] = ([], False); used |= {i, j}
    return [s for s in S if s[0]]
def shape(S, W):
    sh = []
    for q, sq in S:
        q = [p for i, p in enumerate(q) if i == 0 or p != q[i - 1]]
        if len(q) > 1: sh.append(LineString(q).buffer(W / 2, cap_style='square' if sq else 'flat', join_style='mitre', mitre_limit=2.5))
    return unary_union([q.buffer(0) for q in sh])
def tight(u, g): return u.buffer(g / 2, join_style='mitre').buffer(-g / 2, join_style='mitre').buffer(0).difference(u.buffer(.05).buffer(0)).area
def even(S):
    """The same room for every full character, and its ink in the middle of it."""
    X = [p[0] for q, _ in S for p in q]; Y = [p[1] for q, _ in S for p in q]; w, h = max(X) - min(X), max(Y) - min(Y); kx = 184 / w if w > 150 else 1; ky = 172 / h if h > 150 else 1; cx, cy = (max(X) + min(X)) / 2, (max(Y) + min(Y)) / 2; y0 = 100 if h > 150 else cy
    return [([(110 + (x - cx) * kx, y0 + (y - cy) * ky) for x, y in q], sq) for q, sq in S]
def bones(st_): return [([(a * WIDE, b) for a, b in x], sq) for x, sq in map(line, st_)]
PUNCT = {'，': ('M', [(40, 150), (40, 164), (26, 184)], 100), '。': ('B', (22, 142, 54, 174), 104), '：': ('D', [(48, 80), (48, 154)], 96), '、': ('M', [(24, 146), (52, 174)], 90), '·': ('D', [(50, 100)], 100), '—': ('M', [(0, 100), (220, 100)], 220), '…': ('D', [(36, 108), (110, 108), (184, 108)], 220), '！': ('E', [(48, 28), (48, 118)], 96), '？': ('Q', None, 116),
  '“': ('2', [(48, 26), (34, 56)], 100), '”': ('2', [(34, 26), (20, 56)], 100), '‘': ('M', [(48, 26), (34, 56)], 64), '’': ('M', [(34, 26), (20, 56)], 64), '（': ('M', [(88, 14), (58, 54), (58, 146), (88, 186)], 104), '）': ('M', [(16, 14), (46, 54), (46, 146), (16, 186)], 104), '；': ('S', None, 96), '《': ('M2', [(66, 40), (30, 100), (66, 160)], 116), '》': ('M2', [(50, 40), (86, 100), (50, 160)], 116)}
def punct(c, w):
    k, P, adv = PUNCT[c]; ln = lambda q: LineString(q).buffer(w / 2, cap_style='flat', join_style='mitre', mitre_limit=2.5); dot = lambda p, r=1.18: Polygon([(p[0] - w * r / 2, p[1] - w * r / 2), (p[0] + w * r / 2, p[1] - w * r / 2), (p[0] + w * r / 2, p[1] + w * r / 2), (p[0] - w * r / 2, p[1] + w * r / 2)])
    if k == 'M': return ln(P), adv
    if k == 'B': x0, y0, x1, y1 = P; v = w * .74; return LineString([(x0 + 9, y0), (x1, y0), (x1, y1 - 9), (x1 - 9, y1), (x0, y1), (x0, y0 + 9), (x0 + 9, y0), (x1, y0)]).buffer(v / 2, cap_style='flat', join_style='mitre'), adv
    if k == 'D': return unary_union([dot(p) for p in P]), adv
    if k == 'E': return unary_union([ln(P), dot((48, 160))]), adv
    if k == 'Q': return unary_union([ln([(20, 36), (72, 36), (92, 54), (92, 84), (58, 104), (58, 126)]), dot((58, 160))]), adv
    if k == 'S': return unary_union([dot((48, 80)), ln([(46, 146), (46, 160), (32, 182)])]), adv
    if k == '2': return unary_union([ln(P), ln([(x + 32, y) for x, y in P])]), adv
    return unary_union([ln(P), ln([(x + (34 if c == '》' else 34) - 17, y) for x, y in P])]), adv
def choose(dump, noto):
    """For every character the variant that looks most like the simplified standard."""
    import numpy as np; from fontTools.ttLib import TTFont; from fontTools.varLib.instancer import instantiateVariableFont; from fontTools.pens.recordingPen import DecomposingRecordingPen; from PIL import Image, ImageDraw; from scipy.ndimage import distance_transform_edt as edt
    G = {}
    for l in open(dump, encoding='utf8'):
        p = l.split('|')
        if len(p) == 3: G[p[0].strip()] = p[2].strip()
    V = {}; pat = re.compile(r'^u([0-9a-f]{4})(?:-.+)?$')
    for k in G:
        m = pat.match(k)
        if m and re.match(r'^u[0-9a-f]{4}(-(g|jv|t|k|h|j|v|kp|u|var|itaiji|i)[-0-9a-z]*)?$', k): V.setdefault(chr(int(m[1], 16)), []).append(k)
    f = instantiateVariableFont(TTFont(noto), {'wght': 100}); gs = f.getGlyphSet(); cm = f.getBestCmap(); N = 72
    def grid(lines):
        X = [p[0] for q in lines for p in q]; Y = [p[1] for q in lines for p in q]; w, h = max(X) - min(X), max(Y) - min(Y); sx = (N - 8) / max(w, h * .5, 1); sy = (N - 8) / max(h, w * .5, 1); im = Image.new('L', (N, N)); d = ImageDraw.Draw(im); cx, cy = (max(X) + min(X)) / 2, (max(Y) + min(Y)) / 2
        for q in lines: d.line([(N / 2 + (x - cx) * sx, N / 2 + (y - cy) * sy) for x, y in q], fill=255, width=1)
        return np.asarray(im) > 0
    def std(c):
        rp = DecomposingRecordingPen(gs); gs[cm[ord(c)]].draw(rp); L = []; cur = []
        for op, a in rp.value:
            if op == 'moveTo': cur = [a[0]]
            elif op == 'lineTo': cur.append(a[0])
            elif op == 'qCurveTo':
                p0 = cur[-1]
                for k in range(len(a) - 1):
                    q = a[k]; e = a[k + 1] if k == len(a) - 2 else mid(a[k], a[k + 1], .5)
                    for t in (.25, .5, .75, 1): cur.append(mid(mid(p0, q, t), mid(q, e, t), t))
                    p0 = e
            elif op == 'closePath': L.append([(x, -y) for x, y in cur + cur[:1]])
        return grid(L)
    keep = {}; score = {}
    for c in HAN:
        a = std(c); da = edt(~a); best = None
        for k in ([FIX[c]] if c in FIX else V.get(c, [])):
            S = strokes(G, k, data=k if '$' in k or k[0].isdigit() else None)
            if not S: continue
            b = grid([q for q, _ in bones(S)]); db = edt(~b); s = (np.minimum(da[b], 12) ** 1.5).mean() + (np.minimum(db[a], 12) ** 1.5).mean() - (.25 if re.match(r'^u[0-9a-f]{4}-g', k) else 0)
            if best is None or s < best[0]: best = (s, k, S)
        if best is None: print('no skeleton', c); continue
        keep[c] = {'from': best[1], 's': [[t, a_, b_, [[round(x, 1), round(y, 1)] for x, y in P]] for t, a_, b_, P in best[2]]}; score[c] = round(float(best[0]), 2)
    open(STORE, 'w', encoding='utf8').write('{\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) + ':' + json.dumps(v, ensure_ascii=False, separators=(',', ':')) for c, v in sorted(keep.items())) + '\n}\n'); return score
def font(name, w0, SK):
    order = ['.notdef']; gl = {'.notdef': TTGlyphPen(None).glyph()}; mt = {'.notdef': (500, 0)}; cm = {}; used = {}
    for c in HAN + sorted(PUNCT):
        if c in PUNCT: u, adv = punct(c, w0 * .92)
        elif c in SK:
            S = even(bones([(t, a, b, [tuple(p) for p in P]) for t, a, b, P in SK[c]['s']])); W = w0; adv = 220
            while True: # crowded characters take a finer cutter: wherever two strokes run side by side, daylight stays between them
                u = shape(corners(S, W * .5 + 7), W)
                if W <= w0 * .56 or tight(u, 8.5) < 90: break
                W -= .75
            used[c] = round(W / w0, 2)
        else: continue
        pen = TTGlyphPen(None); u = u.simplify(.15)
        for poly in getattr(u, 'geoms', [u]):
            for j, ring in enumerate([poly.exterior, *poly.interiors]):
                if j and Polygon(ring).area < 25: continue
                pts = [(round(x * 5), round((BASE - y) * 5)) for x, y in list(ring.coords)[:-1]]; a = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]))
                if (a > 0) == (j == 0): pts.reverse()
                pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        n = 'u%04X' % ord(c); g = pen.glyph(); gl[n] = g; g.recalcBounds(None); mt[n] = (round(adv * 5), g.xMin); order.append(n); cm[ord(c)] = n
    fb = FontBuilder(1100, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cm); fb.setupGlyf(gl); fb.setupHorizontalMetrics(mt); fb.setupHorizontalHeader(ascent=940, descent=-160); fb.setupOS2(sTypoAscender=940, sTypoDescender=-160, usWinAscent=1000, usWinDescent=260)
    fb.setupNameTable({'familyName': 'Datum ' + name, 'styleName': 'Regular', 'copyright': 'Stroke data: Copyright 2009 GlyphWiki Project, free to use, modify and redistribute. Stroke forms drawn for All Nominal.'}); fb.setupPost(); fb.font.flavor = 'woff2'; p = f'{out}/datum-{name.lower()}.woff2'; fb.save(p); print(p, len(cm), os.path.getsize(p) // 1024, 'kB; finest', sorted(used.items(), key=lambda q: q[1])[:12]); return cm
if __name__ == '__main__':
    if len(sys.argv) > 2: SC = choose(sys.argv[1], sys.argv[2]); json.dump(sorted(SC.items(), key=lambda q: -q[1]), open('/tmp/datum-score.json', 'w'), ensure_ascii=False)
    SK = json.load(open(STORE, encoding='utf8')); miss = [c for c in HAN if c not in SK]
    if miss: print('no skeleton yet, run again with the dump:', ''.join(miss)); sys.exit(1)
    cm = font('Heavy', 27, SK); font('Text', 19.5, SK); json.dump(''.join(map(chr, sorted(cm))), open(out + '/datum.json', 'w'), ensure_ascii=False)
