"""Cuts the two typefaces down to the characters the game uses. Rerun after any new text (tests/fonts.test.mjs fails if one is missing).
   npm i @fontsource/noto-sans-sc @fontsource/oxanium   (both SIL OFL 1.1)   then   python3 tools/build-fonts.py <node_modules>"""
import sys, glob, os, json
from fontTools import subset
from fontTools.ttLib import TTFont
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); nm = sys.argv[1] + '/@fontsource/'
txt = ''.join(open(f, encoding='utf8').read() for f in sorted(glob.glob(root + '/js/i18n/*.js') + glob.glob(root + '/js/story/*.js') + glob.glob(root + '/js/ui/**/*.js', recursive=True)) + [root + '/js/demos.js', root + '/index.html'])
cjk = sorted({c for c in txt if ord(c) > 0x7e} | set('，。、：；？！“”‘’（）《》…—·'))
out = root + '/css/fonts'; os.makedirs(out, exist_ok=True)
def cut(src, dst, chars, keep):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = keep; o.hinting = False; o.notdef_outline = True; o.name_IDs = [0, 1, 2, 13, 14]
    f = subset.load_font(src, o); have = set(f.getBestCmap()); s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f); subset.save_font(f, dst, o)
    return {c for c in chars if ord(c) in have}
got = set()
for w in (200, 300, 500, 700): got = cut(f'{nm}noto-sans-sc/files/noto-sans-sc-chinese-simplified-{w}-normal.woff2', f'{out}/sc-{w}.woff2', cjk, ['*']); print(w, len(cjk), 'missing', ''.join(sorted(set(cjk) - got)), os.path.getsize(f'{out}/sc-{w}.woff2') // 1024, 'kB')
P = list('·‘’“”…—')
for w in (200, 300, 500, 700): print('punctuation', ''.join(sorted(cut(f'{nm}noto-sans-sc/files/noto-sans-sc-latin-{w}-normal.woff2', f'{out}/sp-{w}.woff2', P, ['*']))))
got |= set(P) | set('×▪')  # × is in Oxanium, the small square is drawn by the system
lat = [chr(c) for c in list(range(0x20, 0x7f)) + list(range(0xa0, 0x100))] + list('–—‘’“”…•×')
for w in (300, 500, 700): cut(f'{nm}oxanium/files/oxanium-latin-{w}-normal.woff2', f'{out}/ox-{w}.woff2', lat, ['*'])
f = TTFont(f'{out}/ox-500.woff2'); print('digits', {f['hmtx'][f.getBestCmap()[ord(c)]][0] for c in '0123456789'}, 'tnum', 'GSUB' in f and {r.FeatureTag for r in f['GSUB'].table.FeatureList.FeatureRecord})
json.dump(''.join(sorted(got)), open(out + '/chars.json', 'w'), ensure_ascii=False)
