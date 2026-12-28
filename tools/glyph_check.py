# python3 tools/glyph_check.py [font.woff2 ...]   有没有字丢了笔画。拿未来荧黑极细体（css/fonts/cn-200）当样子，逐字比：样子里两个相邻的空格，在我们的字里连成一个，中间那一笔就是丢了。
# 换字体、改 tools/build-datum.py、加了新字以后必跑；有缺笔退出码为 1，并把对照图写到 /tmp/glyph_check.png（蓝的是样子）。它查不出笔画粘连和难看，那要人看。
import sys, os, io
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/css/fonts/'; F = sys.argv[1:] or [D + 'datum-text.woff2', D + 'datum-heavy.woff2']; S = 420
def load(p): f = TTFont(p); f.flavor = None; b = io.BytesIO(); f.save(b); return b.getvalue(), set(f.getBestCmap())
def pic(font, c):
    im = Image.new('L', (S + 80, S + 80)); ImageDraw.Draw(im).text((40, 20), c, font=font, fill=255); m = np.array(im) > 127; ys, xs = np.nonzero(m)
    if not len(ys) or np.ptp(ys) < 150 or np.ptp(xs) < 150: return None # 一、二 have no boxes
    return cv2.copyMakeBorder(cv2.resize(m[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.uint8) * 255, (400, 400), interpolation=cv2.INTER_AREA), 6, 6, 6, 6, cv2.BORDER_CONSTANT, value=0) > 90
def holes(m): n, l, s, _ = cv2.connectedComponentsWithStats((~m).astype(np.uint8), connectivity=4); return l, [(i, s[i]) for i in range(1, n) if i != l[0, 0] and s[i][4] > 260]
def lost(a, b):
    if a is None or b is None: return False
    la, ha = holes(a); lb, hb = holes(b); ok = {i for i, _ in hb}; G = {}
    for i, s in ha:
        v = lb[cv2.erode((la == i).astype(np.uint8), np.ones((9, 9))) > 0]; w = v[v > 0]
        if v.size < 40 or w.size < .35 * v.size: continue
        k, n = np.unique(w, return_counts=True); j = k[n.argmax()]
        if j in ok: G.setdefault(j, []).append(s)
    over = lambda s, t, o, d: min(s[o] + s[d], t[o] + t[d]) - max(s[o], t[o]) > .6 * min(s[d], t[d])
    return any(over(L[x], L[y], 1, 3) or over(L[x], L[y], 0, 2) for L in G.values() for x in range(len(L)) for y in range(x))
ref, have = load(D + 'cn-200.woff2'); R = ImageFont.truetype(io.BytesIO(ref), S); bad = {}
for p in F:
    data, cm = load(p); font = ImageFont.truetype(io.BytesIO(data), S); L = [chr(c) for c in sorted(cm & have) if 0x3400 <= c < 0xa000]; B = [c for c in L if lost(pic(R, c), pic(font, c))]; print(f'{os.path.basename(p)}: {len(L)} 字，缺笔 {len(B)}  {"".join(B)}'); bad.update({c: data for c in B})
if bad:
    im = Image.new('RGB', (11 * 160, (len(bad) + 10) // 11 * 96), '#0a0c10'); d = ImageDraw.Draw(im); r = ImageFont.truetype(io.BytesIO(ref), 70)
    for i, (c, data) in enumerate(bad.items()): x, y = i % 11 * 160, i // 11 * 96; d.text((x + 4, y), c, font=r, fill='#7fa8e0'); d.text((x + 80, y), c, font=ImageFont.truetype(io.BytesIO(data), 70), fill='#f4dcbb')
    im.save('/tmp/glyph_check.png')
sys.exit(bool(bad))
