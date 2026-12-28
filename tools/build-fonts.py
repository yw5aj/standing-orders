"""Cuts the typefaces down to the characters the game uses. Rerun after any new text (tests/fonts.test.mjs fails if one is missing).
   npm i @fontpkg/glow-sans-sc @fontsource/chakra-petch   (both fonts SIL OFL 1.1)   then   python3 tools/build-fonts.py <node_modules>
   Glow Sans SC (未来荧黑) for Chinese, Chakra Petch for figures and Latin. docs/world/art_direction.md says which weight goes where."""
import sys, glob, os, json
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); nm = sys.argv[1]; out = root + '/css/fonts'; os.makedirs(out, exist_ok=True)
txt = ''.join(open(f, encoding='utf8').read() for f in sorted(glob.glob(root + '/js/i18n/*.js') + glob.glob(root + '/js/story/*.js') + glob.glob(root + '/js/ui/**/*.js', recursive=True)) + [root + '/index.html', root + '/tools/extra-chars.txt'])
cjk = sorted({c for c in txt if ord(c) > 0x7e} | set('，。、：；？！“”‘’（）《》…—·'))
def cut(src, dst, chars, keep):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = keep; o.hinting = False; o.notdef_outline = True; o.name_IDs = [0, 1, 2, 13, 14]
    f = subset.load_font(src, o); have = set(f.getBestCmap()); s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f); subset.save_font(f, dst, o)
    return {c for c in chars if ord(c) in have}
def even(path, wide):
    """Figures of one width, so a running number never shakes. The typeface has no such feature of its own."""
    f = TTFont(path); c = f.getBestCmap(); gs = f.getGlyphSet()
    for d in '0123456789':
        n = c[ord(d)]; adv = f['hmtx'][n][0]; p = TTGlyphPen(gs); gs[n].draw(TransformPen(p, (1, 0, 0, 1, round((wide - adv) / 2), 0))); g = p.glyph(); g.recalcBounds(f['glyf']); f['glyf'][n] = g; f['hmtx'][n] = (wide, g.xMin)
    if 'GPOS' in f: del f['GPOS'] # no kerning between figures
    f.flavor = 'woff2'; f.save(path)
def nohyphen(path):
    """U+2011, the hyphen that never breaks a line, looks like the common one; the typeface has no glyph for it."""
    f = TTFont(path)
    for t in f['cmap'].tables:
        if t.isUnicode() and 0x2d in t.cmap: t.cmap[0x2011] = t.cmap[0x2d]
    f.flavor = 'woff2'; f.save(path)
got = set()
for w, n in ((200, 'ExtraLight'), (300, 'Light'), (400, 'Regular'), (500, 'Medium')):
    p = f'{out}/cn-{w}.woff2'; got = cut(f'{nm}/@fontpkg/glow-sans-sc/GlowSansSC-Normal-{n}.otf', p, cjk, ['*']); print(w, len(cjk), 'missing', ''.join(sorted(set(cjk) - got)), os.path.getsize(p) // 1024, 'kB')
got |= set('×▪\u2011')  # × is in the Latin typeface, the small square is drawn by the system
lat = [chr(c) for c in list(range(0x20, 0x7f)) + list(range(0xa0, 0x100))] + list('–—−‘’“”…•×')
for w in (300, 400, 500): cut(f'{nm}/@fontsource/chakra-petch/files/chakra-petch-latin-{w}-normal.woff2', f'{out}/la-{w}.woff2', lat, ['*'])
cut(f'{nm}/@fontsource/chakra-petch/files/chakra-petch-latin-500-normal.woff2', f'{out}/nu-500.woff2', lat, ['*']); even(f'{out}/nu-500.woff2', 596)
cut(f'{nm}/@fontpkg/glow-sans-sc/GlowSansSC-Normal-Regular.otf', f'{out}/pp-400.woff2', lat, ['kern'])  # Latin and printed figures on paper: nothing technical there
for n in ('la-300', 'la-400', 'la-500', 'nu-500', 'pp-400'): nohyphen(f'{out}/{n}.woff2')
f = TTFont(f'{out}/nu-500.woff2'); print('digits', {f['hmtx'][f.getBestCmap()[ord(c)]][0] for c in '0123456789'})
json.dump(''.join(sorted(got)), open(out + '/chars.json', 'w'), ensure_ascii=False)
