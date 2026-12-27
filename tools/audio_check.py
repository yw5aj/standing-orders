"""Render every sound of the game to WAV in headless Chrome and measure it.
  python3 tools/audio_check.py render [substring]   render buffers to OUT
  python3 tools/audio_check.py trim                 write js/audio/levels.js from the measured loudness
  python3 tools/audio_check.py report               all measurements on the rendered buffers
  python3 tools/audio_check.py live                 run the real engine through scripted matches, then measure the output
"""
import sys, os, json, base64, threading, http.server, functools
import numpy as np
from scipy import signal
from scipy.io import wavfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('SO_AUDIO_OUT', '/tmp/audio_out'); os.makedirs(OUT, exist_ok=True)

# target loudness (LUFS, loudest 400 ms) for one play at centre
TARGET = {'ui.': -31, 'ui.back': -29.5, 'ui.open': -28.5, 'ui.close': -29.5, 'ui.deny': -29, 'ui.confirm': -29.5, 'ack.': -27, 'light.sent': -30, 'light.here': -33, 'flag.lift': -28, 'flag.set': -25, 'flag.lost': -20, 'firewave': -18, 'starflash': -15, 'slingLand': -24, 'endgame': -20,
  'shot.': -29, 'hit': -31.5, 'death': -28, 'squadLost': -22, 'coreHit': -21, 'linkLost': -24, 'linkBack': -25, 'shaken': -26, 'rout': -23, 'minersAttacked': -23, 'minersKilled': -23, 'claimed': -24, 'techDone': -24, 'seenTech': -26, 'gate': -23, 'burned': -22, 'sacrifice': -21, 'sling': -24, 'overload': -23, 'lineCut': -22, 'retreat': -24.5,
  'vortexOmen': -23, 'vortex': -18, 'cast.': -24, 'cast.ebb': -23, 'tideWarning': -21, 'tideFlood': -22, 'tideEbb': -23, 'strikeCalled': -23, 'pulse.': -27.5, 'pulse.heard': -25, 'strikeWarning': -17, 'strikeLand': -8.5, 'mission': -29, 'shot.ebb.siege': -24.5, 'shot.wane.siege': -25, 'shot.chord.siege': -25, 'shot.ebb.heavy': -26.5, 'shot.wane.heavy': -27, 'shot.chord.heavy': -27}
# music stems, integrated loudness
STEM = {'bed': -30, 'theme': -24.5, 'flood': -30, 'held': -31, 'horns': -31.5, 'strings': -32, 'radio': -35, 'hands': -29, 'tension': -27, 'battle': -22, 'last': -27, 'piece': -24, 'march': -25, 'reef': -27, 'swell': -26, 'drive': -24}
PIECE = {'win': -20, 'lose': -22, 'after': -27, 'dawn': -20, 'until': -23, 'asleep': -23, 'threat': -21, 'please': -24, 'refused': -25, 'question': -24, 'today': -24, 'homeA': -24, 'homeB': -21}

def target(key):
    kind, name = key.split('/', 1); name = name.split('~')[0]
    if kind == 'p': return PIECE[name]
    if kind != 's': return STEM[name.split('/')[-1]]
    return TARGET.get(name, next((v for k, v in TARGET.items() if k.endswith('.') and name.startswith(k)), None))

def kweight(x, sr):
    # BS.1770 weighting, computed for any rate
    def shelf(f0, G, Q):
        K = np.tan(np.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416; a0 = 1 + K / Q + K * K
        return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    b, a = shelf(1681.974450955533, 3.999843853973347, 0.7071752369554196); y = signal.lfilter(b, a, x, axis=0)
    K = np.tan(np.pi * 38.13547087602444 / sr); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K
    return signal.lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=0)
def blocks(x, sr, win=0.4, hop=0.1):
    y = kweight(x if x.ndim > 1 else np.stack([x, x], 1), sr); n = int(win * sr); h = int(hop * sr)
    if len(y) < n: y = np.pad(y, ((0, n - len(y)), (0, 0)))
    c = np.cumsum(np.vstack([np.zeros((1, y.shape[1])), y ** 2]), 0); i = np.arange(0, len(y) - n + 1, h)
    return ((c[i + n] - c[i]) / n).sum(1)
lu = lambda p: -0.691 + 10 * np.log10(np.maximum(p, 1e-12))
def loud_max(x, sr): return float(lu(blocks(x, sr)).max())
def loud_int(x, sr):
    b = blocks(x, sr); g = b[lu(b) > -70]
    if not len(g): return -99.0
    g = g[lu(g) > lu(g.mean()) - 10]; return float(lu(g.mean()))
def phone(x, sr):
    """small speaker in landscape: 24 dB/oct below 380 Hz, resonance near 1 kHz, falling above 7 kHz"""
    y = signal.sosfilt(signal.butter(4, 380, 'high', fs=sr, output='sos'), x, axis=0)
    return signal.sosfilt(signal.butter(1, min(7000, sr * .45), 'low', fs=sr, output='sos'), y, axis=0)
def centroid(x, sr):
    m = x.mean(1) if x.ndim > 1 else x; f, p = signal.welch(m, sr, nperseg=min(4096, len(m))); return float((f * p).sum() / max(p.sum(), 1e-20)), float(p[f > 4000].sum() / max(p.sum(), 1e-20))
db = lambda v: 20 * np.log10(max(v, 1e-9))

def path(key): return os.path.join(OUT, key.replace('/', '__') + '.wav')
def load(key):
    sr, x = wavfile.read(path(key)); return sr, x.astype(np.float64)
def trims():
    t = open(os.path.join(ROOT, 'js/audio/levels.js')).read(); return json.loads(t[t.index('{', t.index('TRIM')):t.rindex('}') + 1])

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
class Page:
    def __enter__(self):
        from playwright.sync_api import sync_playwright
        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.pw = sync_playwright().start(); self.b = self.pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-sandbox'])
        self.p = self.b.new_page(); self.errors = []; self.p.on('console', lambda m: self.errors.append(m.text) if m.type in ('error', 'warning') else None); self.p.on('pageerror', lambda e: self.errors.append(str(e)))
        self.p.goto(f'http://127.0.0.1:{self.srv.server_port}/tools/audio_demo.html'); self.p.wait_for_function('window.SO'); self.p.evaluate(HELP); return self
    def __exit__(self, *a): self.b.close(); self.pw.stop(); self.srv.shutdown()
    def save(self, key, r):
        x = np.frombuffer(base64.b64decode(r['d']), np.float32).reshape(-1, r['ch']); wavfile.write(path(key), r['sr'], x if r['ch'] > 1 else x[:, 0]); return x
HELP = """window.pack=b=>{const n=b.length,c=b.numberOfChannels,o=new Float32Array(n*c);for(let k=0;k<c;k++){const d=b.getChannelData(k);for(let i=0;i<n;i++)o[i*c+k]=d[i]}
 const u=new Uint8Array(o.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return {d:btoa(s),ch:c,sr:b.sampleRate}};0"""
def cmd_render(sub=''):
    import subprocess; subprocess.run(['node', os.path.join(ROOT, 'tools/audio_render.mjs'), OUT, sub], check=True)
def keys(): return sorted(f[:-4].replace('__', '/') for f in os.listdir(OUT) if f.endswith('.wav') and f[1:3] == '__')
def cmd_trim():
    t = {}
    for k in keys():
        sr, x = load(k); t[k] = round(target(k) - (loud_max(x, sr) if k[0] == 's' else loud_int(x, sr)), 1)
    open(os.path.join(ROOT, 'js/audio/levels.js'), 'w').write('// Written by tools/audio_check.py: dB that brings each finished buffer to its target loudness. Do not edit by hand.\nexport const TRIM = ' + json.dumps(t, indent=0).replace('\n"', '\n  "') + ';\n')
    print(len(t), 'trims, range', min(t.values()), max(t.values()))
def cmd_report():
    T = trims(); print(f"{'key':26}{'sec':>6}{'trim':>7}{'peak':>7}{'loud':>7}{'phone':>7}{'loss':>6}{'centr':>7}{'>4k%':>6}  start/end")
    for k in keys():
        sr, x = load(k); g = 10 ** (T.get(k, 0) / 20); x = x * g; f = loud_max if k[0] == 's' else loud_int; L = f(x, sr); P = f(phone(x, sr), sr); c, hi = centroid(x, sr)
        m = x if x.ndim > 1 else x[:, None]
        seam = ''
        if k[0] == 'm': # is the jump over the loop point larger than ordinary sample-to-sample movement near it, and does level continue
            d = np.abs(np.diff(m, axis=0)); j = np.abs(m[0] - m[-1]).max(); near = np.quantile(np.vstack([d[:4800], d[-4800:]]), 0.999); w = int(.25 * sr); e = db(np.sqrt((m[:w] ** 2).mean())) - db(np.sqrt((m[-w:] ** 2).mean())); seam = f'seam jump/usual {j/near:4.2f}, level step {e:+.1f} dB'
        else: seam = f'{db(np.abs(m[:8]).max()):.0f}/{db(np.abs(m[-32:]).max()):.0f} dB'
        print(f"{k:26}{len(m)/sr:6.1f}{T.get(k,0):7.1f}{db(np.abs(m).max()):7.1f}{L:7.1f}{P:7.1f}{P-L:6.1f}{c:7.0f}{hi*100:6.1f}  {seam}")
    motif()

# --- is the motif really there, and do notes collide?
DEG = [0, 7, 5, 2]; HAL = [(-.5, .5), (0, 1), (1, 2), (3, 4)]
def stemmix(fac, state, tide='flood', lost=0, last=False, skip=()):
    import subprocess
    m = json.loads(subprocess.check_output(['node', '-e', f"import('{ROOT}/js/audio/index.js').then(a=>console.log(JSON.stringify(a.mix({{faction:'{fac}',state:'{state}',tide:'{tide}',lost:{lost},last:{str(last).lower()}}}))))"]))
    T = trims(); out = {}
    for n, lv in m.items():
        if lv is None or n in skip: continue
        k = f'm/{fac}/{n}'; sr, x = load(k); x = signal.resample_poly(x, 24000 // 1000, sr // 1000, axis=0) if sr != 24000 else x; sr = 24000; out[n] = x * 10 ** ((lv + T.get(k, 0)) / 20)
    L = max(len(v) for v in out.values()); return sr, {n: np.tile(v, (int(np.ceil(L / len(v))), 1))[:L] for n, v in out.items()}
def band(x, sr, f, t0, t1, w=0.03):
    s = x[int(max(0, t0) * sr):int(t1 * sr)].mean(1); n = len(s)
    if n < 200: return 1e-12
    X = np.abs(np.fft.rfft(s * np.hanning(n), max(n, 8192))) ** 2; fr = np.fft.rfftfreq(max(n, 8192), 1 / sr); return X[(fr > f * (1 - w)) & (fr < f * (1 + w))].sum() / n
def motif():
    print('\nMOTIF: each note against everything else in the mix, in the third-octave around it (dB, + = above), through the phone filter')
    for fac, bpm, root in [('ebb', 60, 74), ('wane', 72, 62), ('chord', 96, 74)]:
        for state in ('calm', 'tension', 'battle'):
            sr, st = stemmix(fac, state); lead = 'battle' if state == 'battle' else 'theme'; sc, off, rt = (1, 0, 62) if state == 'battle' and fac == 'chord' else (.5, 4, 62) if state == 'battle' else (1, 0, root); spb = 60 / bpm; row = []
            A = phone(st[lead], sr); B = phone(sum(v for n, v in st.items() if n != lead) , sr); tot = A + B; tl = len(A) / sr
            for d, (b, l) in zip(DEG, HAL):
                t = ((off + b * sc) * spb) % tl; e = t + max(.12, l * sc * spb * .8); best = -99
                for h in (1, 2): # phones may only give the octave
                    f = 440 * 2 ** ((rt + d - 69) / 12) * h; a, r = band(A, sr, f, t, e), band(B, sr, f, t, e, .12); best = max(best, 10 * np.log10(a / max(r, 1e-12)))
                row.append(best)
            # share of moments where the motif note is the strongest pitch of the full mix between 250 and 2000 Hz
            print(f'  {fac:6}{state:8}', ' '.join(f'{v:6.1f}' for v in row), f'  melody layer vs rest {loud_int(A,sr)-loud_int(B,sr):+.1f} LU')
    print('\nIs the theme note the strongest pitch class of the whole mix (250-1300 Hz, phone filter)? sixteen notes, four phrases')
    T4 = {'ebb': [[0,7,5,2],[0,8,7,3],[0,10,7,5],[0,12,7,2]], 'wane': [[0,7,5,2],[0,8,7,3],[0,10,7,5],[0,12,7,2]], 'chord': [[0,7,5,2],[0,9,7,3],[0,10,7,5],[0,12,7,2]]}
    for fac, bpm in (('ebb', 60), ('wane', 72), ('chord', 96)):
        for state in ('calm', 'tension'):
            sr, st = stemmix(fac, state); X = phone(sum(st.values()), sr); spb = 60 / bpm; tl = len(X) / sr; first = second = 0; miss = []
            for q, tr in enumerate(T4[fac]):
                for d, (b, l) in zip(tr, HAL):
                    t = ((q * 8 + b) * spb) % tl; pc = [sum(band(X, sr, 440 * 2 ** ((m - 69) / 12), t + .02, t + max(.15, min(1.2, l * spb * .8)), .028) for m in range(59, 89) if m % 12 == c) for c in range(12)]
                    o = list(np.argsort(pc)[::-1]); r = o.index((2 + d) % 12); first += r == 0; second += r <= 1
                    if r > 1: miss.append(f'phrase {q+1} degree {d} rank {r+1}')
            print(f'  {fac:6}{state:8} strongest {first}/16, in the top two {second}/16', '; '.join(miss))
def cmd_collide():
    import subprocess
    r = json.loads(subprocess.check_output(['node', '-e', f"import('{ROOT}/js/audio/score.js').then(s=>console.log(JSON.stringify({{sets:s.SETS,pieces:s.PIECES}})))"]))
    P = {'glass', 'voice', 'bow', 'brass', 'beep', 'pad', 'horn', 'pluck', 'felt', 'bell', 'drop', 'pulse'}
    groups = {('title',): r['sets']['title']['stems'], ('city',): r['sets']['city']['stems'], ('approach',): r['sets']['approach']['stems'], **{(n,): {'p': d} for n, d in r['pieces'].items()}, ('swell asleep',): {k: v for k, v in r['sets']['ebb']['stems'].items() if k == 'held'}}
    for f in ('ebb', 'wane', 'chord'):
        S = r['sets'][f]['stems']
        for name, drop in (('calm', ('battle', 'last', 'tension')), ('tension', ('battle', 'last')), ('battle', ('last', 'theme')), ('last', ())): groups[(f, name)] = {k: v for k, v in S.items() if k not in drop and k != 'held'}
    for g, stems in groups.items():
        L = max(s['beats'] for s in stems.values()); N = []
        for sn, s in stems.items():
            for rep in range(int(L // s['beats'])):
                for n in s['notes']:
                    if n['i'] in P:
                        d = n['d'] if n['i'] in ('glass', 'voice', 'bow', 'brass', 'beep', 'pad', 'horn') else max(n['d'], 1.0); N.append(((n['t'] + rep * s['beats']) % L, d, n['m'], sn, n['i'], n['v']))
        bad = {}
        for i, a in enumerate(N):
            for b in N[i + 1:]:
                iv = abs(a[2] - b[2]); ov = min(a[0] + a[1], b[0] + b[1]) - max(a[0], b[0])
                if iv in (1, 13) and ov >= 0.45: bad.setdefault((a[3], b[3]), []).append((round(max(a[0], b[0]), 2), a[2], b[2], round(ov, 1)))
        print(' '.join(g), sum(map(len, bad.values())), 'semitone/minor-ninth overlaps'); [print('   ', k, v[:7]) for k, v in bad.items()]

def cmd_mask():
    print('How far each effect rises above a full battle (phone filter, best third-octave, 100 ms frames, music dip included); 6 dB or more is safely heard')
    T = trims(); fc = [400 * 2 ** (i / 3) for i in range(13)]
    def bands(x, sr):
        x = phone(x, sr); m = x.mean(1) if x.ndim > 1 else x; f, t, S = signal.spectrogram(m, sr, nperseg=int(.1 * sr), noverlap=int(.05 * sr), nfft=8192); return np.array([10 * np.log10(S[(f > c * .89) & (f < c * 1.12)].sum(0) + 1e-14) for c in fc])
    dips = {'linkLost': 5, 'linkBack': 2, 'rout': 3, 'minersAttacked': 4, 'minersKilled': 3, 'squadLost': 4, 'vortexOmen': 3, 'vortex': 5, 'tideWarning': 5, 'tideFlood': 3, 'tideEbb': 3, 'strikeCalled': 4, 'strikeWarning': 8, 'strikeLand': 16, 'coreHit': 4}
    M = {}
    for f in ('ebb', 'wane', 'chord'): sr, st = stemmix(f, 'battle', 'flood', 0); m = np.quantile(bands(sum(st.values()) * .75 ** 2, sr), .75, axis=1); M[f] = np.maximum(m, m.max() - 22) # a band where the music is silent is not a free win: ordinary room noise sits there
    for k in keys():
        if k[0] != 's' or ('~' in k and not k.endswith('~0')): continue
        sr, x = load(k); B = bands(x * 10 ** (T[k] / 20) * .81, sr); n = k[2:]; print(f"  {n:20}", ' '.join(f"{f} {np.max(np.max(B, 1) - M[f] + dips.get(n, 0)):5.1f}" for f in M))

def cmd_decoy():
    """Does the full mix spell the motif, or would any tune score as well? Pitch-class match of 1-5-4-2 in its own rhythm at the first statement,
    against all 24 orders of its notes in all 12 keys (288 candidates). Rank 1 = the motif is the best reading."""
    import itertools
    print('\nDECOY: rank of the true motif among 288 (24 orders x 12 keys), full mix, phone filter; margin over the best wrong candidate')
    def spell(sr, X, spb, off, sc):
        tl = len(X) / sr; E = []
        for b, l in HAL:
            t = (off + b * sc) * spb; t %= tl; e = t + max(.12, min(1.2, l * sc * spb * .85)); was = max(0, t - .16)
            now = np.array([sum(band(X, sr, 440 * 2 ** ((m - 69) / 12), t + .015, e, .028) for m in range(59, 89) if m % 12 == c) for c in range(12)]); E.append(np.log10(now / now.sum() + 1e-3))
        E = np.array(E); sco = {}
        for q in itertools.permutations(DEG):
            for k in range(12): sco[(q, k)] = sum(E[i][(k + d) % 12] for i, d in enumerate(q))
        o = sorted(sco, key=sco.get, reverse=True); true = (tuple(DEG), 2); r = o.index(true) + 1; other = sco[o[1] if r == 1 else o[0]]; return r, sco[true] - other, o[0]
    for fac, bpm in (('ebb', 60), ('wane', 72), ('chord', 96)):
        for state in ('calm', 'tension', 'battle', 'last'):
            sr, st = stemmix(fac, 'battle' if state == 'last' else state, last=state == 'last'); X = phone(sum(st.values()), sr); b = state in ('battle', 'last'); r, m, top = spell(sr, X, 60 / bpm, 4 if b and fac != 'chord' else 0, .5 if b and fac != 'chord' else 1)
            print(f'  {fac:6}{state:8} rank {r}  margin {m:+.2f}', '' if r == 1 else f'best {top}')
    for k, off, sp in (('m/title/piece', 4, 1), ('m/city/piece', 1, 60/66), ('m/approach/march', 1, 60/88), ('p/win', 1, 60/66), ('p/lose', 1.5, 1), ('p/after', 5, 1), ('p/question', .6, 1), ('p/today', .6, 1), ('p/refused', .6, 60/72), ('p/homeB', 2, 1)): sr, x = load(k); r, m, top = spell(sr, phone(x, sr), sp, off, 1); print(f'  {k:14} rank {r}  margin {m:+.2f}', '' if r == 1 else f'best {top}')
def cmd_home():
    """The rule of the score: 2 then 1 (home) happens once, in homeB. Looks at every instrument line of every piece, and at the effects' last pitch."""
    import subprocess
    r = json.loads(subprocess.check_output(['node', '-e', f"import('{ROOT}/js/audio/score.js').then(s=>console.log(JSON.stringify({{sets:s.SETS,pieces:s.PIECES}})))"])); found = {}
    P = [(f'{a}/{b}', d) for a, v in r['sets'].items() for b, d in v['stems'].items()] + list(r['pieces'].items())
    for name, d in P:
        for ins in {n['i'] for n in d['notes']} & {'felt', 'brass', 'voice', 'bow', 'pluck', 'glass', 'horn', 'beep', 'bell'}:
            N = [n for n in d['notes'] if n['i'] == ins and n['v'] > .3]
            if d.get('loop', True): N = N + [dict(n, t=n['t'] + d['beats']) for n in N if n['t'] < 4]
            for a in N:
                if a['m'] % 12 != 4 or a['d'] < 1.2: continue      # a held 2 ...
                for b in N:                                        # ... then 1 in the same line, that stays
                    if b['m'] % 12 == 2 and abs(b['m'] - a['m']) <= 14 and b['d'] >= 1.5 and -.3 < b['t'] - (a['t'] + a['d']) < 2.6: found.setdefault(name, set()).add((ins, round(a['t'], 1), round(b['t'], 1)))
        if any(n['m'] % 12 == 6 and n['i'] not in ('air', 'tick', 'tom', 'creak') for n in d['notes']): found.setdefault(name + ' (F sharp)', set())
    for k, v in found.items(): print(' ', k, sorted(v)[:6])
def cmd_apart():
    """Can the factions be told apart by ear-like features alone? 24 log bands x 4 time slices after the phone filter, level removed; nearest neighbour, never its own variant family."""
    def feat(k):
        sr, x = load(k); x = phone(x, sr); m = x.mean(1) if x.ndim > 1 else x; m = m[:int(.45 * sr)]; m = np.pad(m, (0, int(.45 * sr) - len(m))); f, t, S = signal.spectrogram(m, sr, nperseg=512, noverlap=256, nfft=2048)
        ed = np.geomspace(300, 7000, 25); F = np.array([[S[(f >= a) & (f < b)][:, (t >= u) & (t < u + .1125)].sum() for u in np.arange(4) * .1125] for a, b in zip(ed, ed[1:])]); F = 10 * np.log10(F / F.max() + 1e-4); return (F - F.mean()).ravel()
    for fam in ('shot', 'ack'):
        K = [k for k in keys() if k.startswith(f's/{fam}.')]; F = {k: feat(k) for k in K}; ok = 0; bad = []
        for k in K:
            n = min((j for j in K if j.split('~')[0] != k.split('~')[0]), key=lambda j: np.linalg.norm(F[j] - F[k])); a, b = k.split('.')[1], n.split('.')[1]; ok += a == b; a != b and bad.append(f'{k[2:]} ~ {n[2:]}')
        D = lambda f, g: np.mean([np.linalg.norm(F[a] - F[b]) for a in K for b in K if a.split('.')[1] == f and b.split('.')[1] == g and a != b]); print(f'{fam}: nearest other sound is of the same faction {ok}/{len(K)}', bad); print('   mean distance', ', '.join(f'{f}-{g} {D(f,g):.0f}' for f, g in (('ebb','ebb'),('wane','wane'),('chord','chord'),('ebb','wane'),('ebb','chord'),('wane','chord'))))

STORYJS = """async ({fac,mission,secs,lines,ev=[],win,cards=[],title,phase='flood',mood=0})=>{ const sr=24000,c=new OfflineAudioContext(2,sr*secs,sr),log=[],trace=[],a=SO.createAudio({context:c,log}); a.unlock(); a.scene('silence'); const V=(t)=>({tick:t,me:{id:0,faction:fac},players:[{faction:fac},{faction:'chord'}],squads:[],tide:{phase},mission:{id:mission}});
 a.setMood({intensity:0,faction:fac,tide:phase}); a.onEvents([],V(0),{x:12288,y:6912,zoom:1}); while(a.ready.waiting) await new Promise(r=>setTimeout(r,20));
 let over=false,last=''; for(let k=1;k<secs*10;k++) c.suspend(k/10).then(()=>{ const s=k/10; for(const l of lines) if(Math.abs(l[0]-s)<.04) a.onEvents([{type:'missionEvent',key:'story.'+mission+'.'+l[1],who:'x'}],V(k*2),null); for(const l of ev) if(Math.abs(l[0]-s)<.04){ if(l[1].type==='tideTurn')phase=l[1].phase; a.onEvents([l[1]],V(k*2),null);} for(const l of cards) if(Math.abs(l[0]-s)<.04) a.cue('story.'+mission+'.'+l[1]); if(win&&Math.abs(win-s)<.04){ over=true; a.onEvents([{type:'gameOver',winner:0}],V(k*2),null); a.scene('win'); } if(title&&Math.abs(title-s)<.04) a.scene('title'); if(!over){ a.setMood({intensity:mood,tide:phase,faction:fac}); if(k%2===0) a.onEvents([],V(k*2+1),null);} else a.update(); const r=a.ready,q=(r.set||'-')+':'+Object.entries(r.stems).filter(z=>z[1]!==null).map(z=>z[0]).join('+')+(r.hushed?'(hushed)':'')+(r.pieces.length?' ['+r.pieces+']':''); if(q!==last){trace.push(s+' '+q);last=q} c.resume(); });
 const o=pack(await c.startRendering()); o.log=log;o.trace=trace;return o }"""
STORY = {
 'm1': dict(fac='wane', mission='m1', secs=60, lines=[[8, 'open'], [32, 'until']], ev=[[32, {'type': 'wave'}]], win=36.5),
 'm3': dict(fac='ebb', mission='m3', secs=50, lines=[[14.5, 'asleep1'], [44, 'alone']], ev=[[14, {'type': 'tideTurn', 'phase': 'ebb'}], [37, {'type': 'tideTurn', 'phase': 'flood'}]]),
 'm5': dict(fac='wane', mission='m5', secs=62, mood=.5, lines=[[2, 'old'], [16, 'old3'], [25, 'please'], [30, 'flash'], [44, 'quiet']]),
 'm6': dict(fac='wane', mission='m6', secs=60, lines=[[4, 'morning'], [46, 'line2'], [50, 'pass'], [54, 'fire']]),
 'm8': dict(fac='chord', mission='m8', secs=60, mood=.4, lines=[[12, 'shut'], [16, 'learn'], [23.5, 'when2'], [33, 'tCarry']]),
 'm9': dict(fac='wane', mission='m9', secs=190, mood=.8, lines=[[25, 'part'], [40, 'sails'], [55, 'way'], [75, 'stop'], [79, 'who'], [90, 'until'], [96, 'today'], [100, 'copy'], [104, 'letGo']], win=108.5, cards=[[111, 'close1'], [118, 'close2'], [125, 'close3'], [132, 'close4'], [140, 'close5']], title=150),
 'm9 untouched cards': dict(fac='wane', mission='m9', secs=95, lines=[], win=4)}
LIVE = """async ({fac,secs,script})=>{ const sr=48000, c=new OfflineAudioContext(2,sr*secs,sr), log=[]; const a=SO.createAudio({context:c,log,pace:0}); a.unlock(); a.scene('match',{faction:fac}); a.onEvents([],{tick:0,me:{id:0},players:[{faction:fac},{faction:{ebb:'wane',wane:'chord',chord:'ebb'}[fac]}],tide:{phase:'flood'},squads:[]},{x:12288,y:6912,zoom:1}); while(a.ready.waiting) await new Promise(r=>setTimeout(r,20));
 a.scene('match',{faction:fac}); const cam={x:12288,y:6912,zoom:1}; let r=1; const rnd=()=>(r=(r*16807)%2147483647)/2147483647; const U={ebb:['warden','slinger','ferry','caller','leviathan'],wane:['hulk','thrower','tinder','stripper','furnace'],chord:['piler','arbalest','glider','mender','bell']};
 const foe={ebb:'wane',wane:'chord',chord:'ebb'}[fac]; const trace=[]; let tide='flood';
 for(let k=0;k<secs*20;k++) c.suspend(Math.max(k/20,0.001)).then(()=>{ const s=k/20, ev=[]; let mood=0; for(const x of script){ if(x.at!==undefined&&Math.abs(x.at-s)<0.024) ev.push(x.e); if(x.from<=s&&s<x.to){ mood=Math.max(mood,x.mood||0); if(x.fire) for(let q=0;q<x.fire;q++) if(rnd()<0.6){ const f=rnd()<.5?fac:foe; ev.push({type:'shot',unit:900+(rnd()*99|0),kind:U[f][rnd()*5|0],owner:f===fac?0:1,x:cam.x+(rnd()-.5)*9000,y:cam.y+(rnd()-.5)*4000}); if(rnd()<.6)ev.push({type:'hit',x:cam.x+(rnd()-.5)*9000,y:cam.y}); if(rnd()<.05)ev.push({type:'death',unit:7,squad:3,kind:U[f][0],owner:1,x:cam.x,y:cam.y}); } } if(x.tick0!==undefined&&!x.done&&s>=x.when){} }
   for(const e of ev) if(e.type==='tideTurn') tide=e.phase; const base=(script.find(x=>x.base!==undefined)||{base:0}).base;
   a.onEvents(ev,{tick:base+k,me:{faction:fac},players:[{faction:fac},{faction:foe}],squads:[0,1,2].map(i=>({id:i,owner:0,unit:U[fac][i],x:cam.x-2000+i*2000,y:cam.y,linked:true,order:s<6+i*3?null:{type:i===1&&s>15?'retreat':'move',path:[{x:9000+(s/9|0)*500,y:7000}]}})),tide:{phase:tide}},cam); a.setMood({intensity:mood,tide,faction:fac}); if(k%20===0) trace.push([s,a.ready.state,Object.entries(a.ready.stems).filter(z=>z[1]!==null).map(z=>z[0]).join('+'),a.ready.voices]); c.resume(); });
 const b=await c.startRendering(); const o=pack(b); o.log=log; o.trace=trace; return o }"""
def cmd_live(only=''):
    S = {
     'ebb': ([{'from': 20, 'to': 40, 'mood': .4}, {'from': 40, 'to': 75, 'mood': .9, 'fire': 4}, {'at': 12, 'e': {'type': 'linkLost', 'owner': 0}}, {'at': 17, 'e': {'type': 'linkBack', 'owner': 0}}, {'at': 25, 'e': {'type': 'tideWarning'}}, {'at': 30, 'e': {'type': 'tideTurn', 'phase': 'ebb'}},
       {'at': 34, 'e': {'type': 'minersAttacked', 'owner': 0, 'x': 2000, 'y': 6000}}, {'at': 45, 'e': {'type': 'abilityCast', 'ability': 'vortex', 'p': 0, 'x': 12288, 'y': 6912}}, {'at': 48, 'e': {'type': 'strikeCalled', 'at': 68 * 20}}, {'at': 55, 'e': {'type': 'linkLost', 'owner': 0}}, {'at': 45+1.5, 'e': {'type': 'zoneLand', 'kind': 'vortex', 'owner': 0, 'x': 12288, 'y': 6912}}, {'at': 21, 'e': {'type': 'wavering', 'squad': 1, 'x': 12288, 'y': 6912}}, {'at': 58, 'e': {'type': 'rout', 'owner': 0, 'x': 14000, 'y': 6900}}, {'at': 68, 'e': {'type': 'strikeLand', 'owner': 0, 'x': 13000, 'y': 6912}}, {'at': 72, 'e': {'type': 'squadLost', 'owner': 0, 'x': 12000, 'y': 6000}}], 100),
     'wane': ([{'base': 8300 - 600}, {'from': 0, 'to': 60, 'mood': .9, 'fire': 5}, {'at': 10, 'e': {'type': 'burned', 'owner': 0, 'x': 12000, 'y': 7000}}, {'at': 20, 'e': {'type': 'strikeWarning', 'owner': 1, 'at': 7700 + 23 * 20, 'x': 12000, 'y': 7000}}, {'at': 23, 'e': {'type': 'strikeLand', 'owner': 1, 'x': 12000, 'y': 7000}}, {'at': 40, 'e': {'type': 'linkLost', 'owner': 0}}], 80),
     'chord': ([{'from': 25, 'to': 45, 'mood': .4}, {'from': 45, 'to': 60, 'mood': .9, 'fire': 3}, {'at': 30, 'e': {'type': 'linkLost', 'owner': 0}}, {'at': 33, 'e': {'type': 'linkBack', 'owner': 0}}, {'at': 38, 'e': {'type': 'claimed', 'owner': 0, 'x': 13000, 'y': 7000}}, {'at': 41, 'e': {'type': 'sling', 'squad': 0, 'owner': 0, 'x': 12000, 'y': 7000}}, {'at': 44, 'e': {'type': 'slingLand', 'squad': 0, 'owner': 0, 'x': 14000, 'y': 7000}}, {'at': 50, 'e': {'type': 'lineCut', 'owner': 0, 'x': 13000, 'y': 7000}}], 80)}
    with Page() as pg:
        for fac, (script, secs) in S.items():
            if only not in fac: continue
            r = pg.p.evaluate(LIVE, {'fac': fac, 'secs': secs, 'script': script}); pg.save('live/' + fac, r); json.dump({'log': r['log'], 'trace': r['trace']}, open(f'{OUT}/live_{fac}.json', 'w')); live_report(fac)
        print('\n'.join(pg.errors))
MATCH = """async ({facs,secs,t0})=>{ const S=await import('/js/sim/index.js'), D=await import('/js/sim/data.js'), g=S.createGame({seed:7,map:'ford',players:facs.map((f,i)=>({faction:f,controller:'human',team:i})),options:{units:'stance',link:true,fear:true}}), F=[], count={};
 for(let t=0;t<(t0+secs)*20;t++){ const cmds=[]; if(t%200===5) for(const p of [0,1]){ const v=S.view(g,p), mine=v.squads.filter(s=>s.owner===p), wells=v.structures.filter(s=>s.kind==='well'&&s.owner!==p), e=v.squads.find(q=>q.owner!==p);
   mine.forEach((s,i)=>{ const T=i%2&&wells.length?wells[i%wells.length]:{x:48*256,y:27*256}; if(t%800<600) cmds.push({p,type:'move',squad:s.id,path:[{x:T.x+(t%7)*40,y:T.y}],mode:'attack'}); else if(!i) cmds.push({p,type:'retreat',squad:s.id}); if(e) cmds.push({p,type:'ability',squad:s.id,x:e.x,y:e.y}); });
   for(const w of wells.slice(0,3)) cmds.push({p,type:'claim',well:w.id}); cmds.push({p,type:'buy',unit:D.ROSTER[facs[p]][(t/200|0)%5]}); if(t>3700) cmds.push({p,type:'strike',x:48*256,y:27*256}); if(t%1000===5) cmds.push({p,type:'faction',slot:(t/1000|0)%2,x:0,y:0,squad:mine[0]?.id,target:mine[1]?.id}); }
  S.step(g,cmds); const v=S.view(g,0); if(t>=t0*20){ const ev=v.events.filter(e=>e.type!=='rejected'); ev.forEach(e=>count[e.type]=(count[e.type]||0)+1); F.push({ev,v:{tick:v.tick,me:v.me,tide:v.tide,players:v.players,squads:v.squads.map(({id,owner,unit,x,y,linked,order,state})=>({id,owner,unit,x,y,linked,order,state}))}}); } if(v.result) break; }
 const sr=24000,c=new OfflineAudioContext(2,sr*secs,sr),log=[],a=SO.createAudio({context:c,log,pace:0}); a.unlock(); a.scene('match',{faction:facs[0]}); a.onEvents([],{...F[0].v,tick:F[0].v.tick-1},{x:12288,y:6912,zoom:1}); while(a.ready.waiting) await new Promise(r=>setTimeout(r,20)); const cam={x:12288,y:6912,zoom:1},trace=[];
 F.forEach((f,k)=>{ if(k/20<secs) c.suspend(Math.max(k/20,.001)).then(()=>{ const m=f.v.squads.find(s=>s.owner===0); if(m){cam.x+=(m.x-cam.x)*.1;cam.y+=(m.y-cam.y)*.1} a.onEvents(f.ev,f.v,cam); if(k%20===0){ a.setMood({intensity:Math.min(1,f.v.squads.filter(s=>s.owner===0&&s.state==='fight').length*.45),tide:f.v.tide.phase,faction:facs[0]}); trace.push([k/20,a.ready.state,Object.entries(a.ready.stems).filter(z=>z[1]!==null).map(z=>z[0]).join('+'),a.ready.voices]); } c.resume(); }) });
 const o=pack(await c.startRendering()); o.log=log; o.trace=trace; o.count=count; return o }"""
def cmd_match(secs='300', t0='0'):
    """the real sim, two scripted players, heard from player 0"""
    with Page() as pg:
        for facs in (['ebb', 'wane'], ['wane', 'chord'], ['chord', 'ebb']):
            r = pg.p.evaluate(MATCH, {'facs': facs, 'secs': int(secs), 't0': int(t0)}); k = 'match/' + facs[0]; x = pg.save(k, r); sr = r['sr']; B = lu(blocks(x, sr)); n = {}
            for t, name, g, p in r['log']: q = name if name.startswith('shot.') is False else '.'.join(name.split('.')[:2]); n[q] = n.get(q, 0) + 1
            st = [t[1] for t in r['trace']]; print(f"\nMATCH {facs[0]} v {facs[1]}: peak {db(np.abs(x).max()):.1f} dBFS, over 0.9: {(np.abs(x)>.9).sum()}, integrated {loud_int(x,sr):.1f} LUFS, voices up to {max(t[3] for t in r['trace'])}, calm/tension/battle {[round(st.count(q)/len(st)*100) for q in ('calm','tension','battle')]} %, mood changes {sum(a!=b for a,b in zip(st, st[1:]))}")
            print('  sim events', r['count']); print('  heard     ', dict(sorted(n.items()))); L = [t[0] for t in r['log'] if t[1].startswith('ack.')]; print('  answers per minute', round(len(L) / int(secs) * 60, 1), ' LUFS each 10 s:', ' '.join(f'{B[i:i+100].max():.0f}' for i in range(0, len(B), 100)))
        print('\n'.join(pg.errors[:20]))
def cmd_story():
    """plays each mission's moments through the real engine: what sounds when"""
    with Page() as pg:
        for name, script in STORY.items():
            r = pg.p.evaluate(STORYJS, script); x = pg.save('story/' + name, r); sr = r['sr']; B = lu(blocks(x, sr)); print(f"\n{name}: peak {db(np.abs(x).max()):.1f}; LUFS per s", ' '.join(f'{max(B[i:i+10].max(), -99):.0f}' for i in range(0, len(B), 10)))
            print('   ', '; '.join(f'{t} {n}' for t, n, g, p in r['log'])); print('   ', r['trace'])
        print('\n'.join(pg.errors))
def cmd_phone(rate='4'):
    """real AudioContext and Workers in the page, main thread slowed. Worker time is not slowed by Chrome, so CPU ms are given to multiply."""
    with Page() as pg:
        cdp = pg.p.context.new_cdp_session(pg.p); cdp.send('Emulation.setCPUThrottlingRate', {'rate': float(rate)})
        r = pg.p.evaluate('''async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out={},long=[],t0=performance.now(),el=t=>Math.round(performance.now()-t);new PerformanceObserver(l=>l.getEntries().forEach(e=>long.push([Math.round(e.duration),Math.round(e.startTime-t0)]))).observe({entryTypes:['longtask']});
          const a=SO.createAudio(),u=performance.now();a.unlock();out.unlockCall=el(u);const until=async k=>{while(!a.bank.has(k)&&el(t0)<90000)await w(10)};
          await until('s/ui.tap');out.ui=el(t0);await until('m/title/piece');out.title=el(t0);while(a.ready.waiting)await w(10);out.titleAll=el(t0);out.titleCpu=a.ready.cpu;
          for(const [f,m] of [['ebb',null],['wane',null],['chord',null],['wane','m9']]){const c0=a.ready.cpu,t=performance.now(),q={};let k=0;const V=()=>({tick:k++,me:{id:0,faction:f},players:[{faction:f},{faction:f==='wane'?'chord':'wane'}],squads:[],tide:{phase:'flood'},mission:m?{id:m}:null});a.scene('silence');a.setMood({intensity:0,faction:f});a.onEvents([],V(),{x:0,y:0,zoom:1});const s=m?'approach':f;await until(`m/${s}/${m?'march':'bed'}`);q.first=el(t);const all=Object.keys(SO.score.SETS[s].stems);for(const n of all)await until(`m/${s}/${n}`);q.set=el(t);while(a.ready.waiting)await w(10);q.all=el(t);q.cpu=a.ready.cpu-c0;let mb=0;for(const b of a.bank.values())mb+=b.length*b.numberOfChannels*4/1048576;q.MB=Math.round(mb);out[m||f]=q;}
          out.workers=a.ready.workers;out.ctx=a.ready.set;a.dispose();await w(200);out.long=long.sort((x,y)=>y[0]-x[0]).slice(0,6);return out}''')
        print(json.dumps(r)); print('\n'.join(pg.errors))
def live_report(fac):
    sr, x = load('live/' + fac); J = json.load(open(f'{OUT}/live_{fac}.json')); B = lu(blocks(x, sr)); m = np.abs(x).max()
    print(f'\nLIVE {fac}: peak {db(m):.1f} dBFS, samples over 0.9: {(np.abs(x)>.9).sum()}, integrated {loud_int(x,sr):.1f} LUFS, most voices {max(t[3] for t in J["trace"])}')
    prev = None
    for s, st, stems, v in J['trace']:
        if (st, stems) != prev: print(f'  {s:5.0f}s {st:8} {stems}'); prev = (st, stems)
    print('  LUFS each 2 s:', ' '.join(f'{B[i:i+20].max():.0f}' for i in range(0, len(B), 20)))
    P = lu(blocks(phone(x, sr), sr))
    for t, n, g, p in J['log']:
        if n.split('.')[0] in ('shot', 'hit', 'death'): continue
        i = int(t * 10); before = np.median(P[max(0, i - 25):max(1, i - 4)]); print(f'  {t:6.2f} {n:16} gain {g:.2f} | phone loudness before {before:6.1f}, during {P[i:i+8].max():6.1f}')
if __name__ == '__main__': globals()['cmd_' + sys.argv[1]](*sys.argv[2:])
