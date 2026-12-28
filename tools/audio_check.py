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
ROOT = os.environ.get('SO_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('SO_AUDIO_OUT', '/tmp/audio_out'); os.makedirs(OUT, exist_ok=True)

# target loudness (LUFS, loudest 400 ms) for one play at centre
TARGET = {'ui.': -31, 'ui.back': -29.5, 'ui.open': -28.5, 'ui.close': -29.5, 'ui.deny': -29, 'ui.confirm': -29.5, 'ack.': -27.5, 'ack.slow': -25, 'light.sent': -27.5, 'light.here': -26.5, 'light.run': -38, 'standing': -25.5, 'seen': -29,
  'shot.': -25, 'shot.man.heavy': -22.5, 'shot.slow.heavy': -22.5, 'shot.fall.heavy': -22.5, 'winch.': -24.5, 'winch.stop': -26, 'star.in': -20, 'star.fling': -19, 'star.out': -25, 'lamp.on': -15, 'lamp.off': -25, 'screen': -19.5,
  'sling.release': -23, 'slow.think': -28, 'slow.act': -18, 'slow.weak': -27, 'slow.back': -25, 'hook.on': -20, 'hook.off': -21, 'grip.low': -17, 'leave.start': -24, 'flag.lift': -28, 'flag.set': -25, 'flag.lost': -15, 'trained': -26, 'tide.start': -27, 'tide.beat': -20, 'tide.strain': -21, 'tide.bound': -24, 'tide.click': -29, 'tide.low': -20, 'tide.torn': -14, 'tide.run': -18, 'goal': -25, 'radio': -30, 'air': -36,
  # destruction, in order of size
  'hit': -26, 'hull': -20.5, 'death': -18.5, 'star.fell': -18, 'death.heavy': -15, 'sling.land': -14.5, 'star.hit': -14.5, 'squadLost': -13.5, 'sling.two': -12.5, 'slow.cut': -13, 'star.torn': -11.5, 'sling.many': -10.5, 'core.stand': -10.5, 'core.out': -8.5}
# music stems, integrated loudness. A match is a hum with things happening in it: the full mix stays near -26 in a fight, near -33 in peace.
STEM = {'bed': -35, 'theme': -30, 'theme2': -32, 'kettle': -38, 'tension': -32, 'battle': -27.5, 'lead': -27.5, 'fury': -29, 'piece': -28, 'tone': -39}
PIECE = {'win': -23, 'lose': -25, 'after': -31, 'report': -26, 'letter': -27, 'lamp': -23, 'crossings': -28, 'm1': -26, 'm2': -28, 'm3': -26, 'm4': -26, 'm5': -25, 'm6': -22, 'm7': -26, 'm8': -26}

def target(key):
    kind, name = key.split('/', 1); name = name.split('~')[0]
    if kind == 'p': return PIECE[name]
    if kind != 's': return STEM[name.split('/')[-1]]
    return TARGET.get(name, next((v for k, v in sorted(TARGET.items(), key=lambda q: -len(q[0])) if (k.endswith('.') or k.startswith('ack')) and name.startswith(k)), None))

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
def cmd_bang(sub=''):
    """per event, mean of its variants: peak, loudest 400 ms, crest (peak over the rms of the loudest 50 ms after it), share between 200 and 900 Hz, phone loudness; all at the level the engine gives it (sfx 0.8)"""
    T = trims(); fam = {}
    for k in keys():
        if k[:2] == 's/' and sub in k: fam.setdefault(k[2:].split('~')[0], []).append(k)
    for n, K in sorted(fam.items(), key=lambda q: target(q[1][0])):
        R = []
        for k in K:
            sr, x = load(k); x = x * 10 ** (T[k] / 20) * .64 * 2; m = x if x.ndim > 1 else np.stack([x, x], 1); w = int(.05 * sr); e = np.sqrt(np.convolve((m ** 2).mean(1), np.ones(w) / w, 'valid')).max(); mono = m.mean(1); f, p = signal.welch(mono, sr, nperseg=min(2048, len(mono))); ph = phone(m, sr)
            R.append([db(np.abs(m).max()), loud_max(m, sr), db(np.abs(m).max() / e), 100 * p[(f > 200) & (f < 900)].sum() / p.sum(), 100 * p[f < 120].sum() / p.sum(), loud_max(ph, sr), db(np.abs(ph).max()), len(m) / sr])
        r = np.mean(R, 0); print(f'{n:14} x{len(K)} peak {r[0]:6.1f} dBFS  loud {r[1]:6.1f} LUFS  crest {r[2]:5.1f} dB  200-900 Hz {r[3]:3.0f} %  <120 Hz {r[4]:3.0f} %  phone {r[5]:6.1f} LUFS, peak {r[6]:6.1f}  {r[7]:.1f} s')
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

def stemmix(fac, state, p=0, last=False):
    import subprocess
    m = json.loads(subprocess.check_output(['node', '-e', f"import('{ROOT}/js/audio/index.js').then(a=>console.log(JSON.stringify(a.mix({{faction:'{fac}',state:'{state}',pass:{p},last:{str(last).lower()}}}))))"]))
    T = trims(); out = {}
    for n, lv in m.items():
        k = 'm/' + n if '/' in n else f'm/{fac}/{n}'; sr, x = load(k); x = signal.resample_poly(x, 24000 // 1000, sr // 1000, axis=0) if sr != 24000 else x; sr = 24000; out[n] = x * 10 ** ((lv + T.get(k, 0)) / 20)
    L = min(sr * 110, max(len(v) for v in out.values()) * 2); return sr, {n: np.tile(v, (int(np.ceil(L / len(v))), 1))[:L] for n, v in out.items()}
def band(x, sr, f, t0, t1, w=0.03):
    s = x[int(max(0, t0) * sr):int(t1 * sr)].mean(1); n = len(s)
    if n < 200: return 1e-12
    X = np.abs(np.fft.rfft(s * np.hanning(n), max(n, 8192))) ** 2; fr = np.fft.rfftfreq(max(n, 8192), 1 / sr); return X[(fr > f * (1 - w)) & (fr < f * (1 + w))].sum() / n
MIXES = [(f, st, p) for f in ('man', 'slow', 'fall') for st in ('calm', 'tension', 'battle', 'fury') for p in (0,)]
def cmd_mix():
    """loudness, dynamics and phone loss of every state of every faction (tone included), and how far the leading line stands above the rest"""
    T = trims(); sr0, tn = load('m/tone/tone'); tn = signal.resample_poly(tn, 2, 1, axis=0) * 10 ** (T['m/tone/tone'] / 20) * .8
    for f, st, p in MIXES:
        sr, S = stemmix(f, st, p); X = sum(S.values()); X = X + np.tile(tn, (len(X) // len(tn) + 1, 1))[:len(X)]; B = lu(blocks(X, sr)); lead = next((n for n in ('lead', 'theme', 'fury') if n in S), None)
        P = loud_int(phone(X, sr), sr); L = loud_int(X, sr); d = loud_int(phone(S[lead], sr), sr) - loud_int(phone(X - S[lead], sr), sr)
        print(f'{f:5}{st:8} {L:6.1f} LUFS, phone {P:6.1f}, softest/loudest 0.4 s {np.quantile(B,.05):6.1f}/{B.max():6.1f}, peak {db(np.abs(X).max()):6.1f} dBFS, {lead} over the rest on a phone {d:+.1f}  ', '+'.join(S))
def cmd_sung():
    """is the melody the strongest pitch class at its own notes, on a phone, in the whole mix?"""
    import subprocess
    r = json.loads(subprocess.check_output(['node', '-e', f"import('{ROOT}/js/audio/score.js').then(s=>console.log(JSON.stringify(s.SETS)))"]))
    for f, st, ln in (('man', 'calm', 'theme'), ('man', 'tension', 'theme'), ('man', 'battle', 'lead'), ('man', 'fury', 'lead'), ('slow', 'calm', 'theme'), ('slow', 'battle', 'theme'), ('fall', 'calm', 'theme')):
        sr, S = stemmix(f, st); X = phone(sum(S.values()), sr); spb = 60 / r[f]['bpm']; hit = top = n = 0
        N = [q for q in r[f]['stems'][ln]['notes'] if q['i'] in ('reed', 'glass', 'arc') and q['v'] > .45]
        for q in N:
            m = q['o'].get('top', q['m']) if q['i'] == 'arc' else q['m']; u = 0.0
            if q['i'] == 'arc': a = np.sqrt(max(0, m - q['m'])); u = a / (a + np.sqrt(max(1e-6, m - q['o']['end'])))
            t = (q['t'] + u * q['d']) * spb + (.03 if not u else -.15); e = t + min(.9, max(.12, q['d'] * spb * .7 * (1 if not u else .1))); pc = [sum(band(X, sr, 440 * 2 ** ((k - 69) / 12), t, e, .028) for k in range(60, 92) if k % 12 == c) for c in range(12)]; o = list(np.argsort(pc)[::-1]).index(m % 12); n += 1; hit += o == 0; top += o <= 1
        print(f'  {f:5}{st:8}{ln:7} strongest {hit}/{n}, in the top two {top}/{n}')
def cmd_pulse():
    """is there a beat? strongest repeat of the onset curve between 0.25 and 2 s, 0..1"""
    for k in [k for k in keys() if k.startswith('m/') and k.split('/')[1] in ('man', 'slow', 'fall') and k.split('/')[2] in ('tension', 'battle', 'fury')]:
        sr, x = load(k); m = x.mean(1); _, t, S = signal.spectrogram(m, sr, nperseg=512, noverlap=352); o = np.maximum(0, np.diff(np.log(S + 1e-9), axis=1)).sum(0); o -= o.mean(); a = np.correlate(o, o, 'full')[len(o) - 1:]; a /= a[0]; h = t[1] - t[0]; r = a[int(.25 / h):int(2.2 / h)]; q = [i for i in range(5, len(r) - 5) if r[i] == r[i - 5:i + 6].max()]; b = max(q, key=lambda i: r[i], default=None); print(f'  {k:18}', 'no repeat at all' if b is None or r[b] <= 0 else f'{r[b]:.2f} at {.25 + b * h:.2f} s')
def cmd_collide():
    import subprocess
    r = json.loads(subprocess.check_output(['node', '-e', f"import('{ROOT}/js/audio/score.js').then(s=>console.log(JSON.stringify({{sets:s.SETS,pieces:s.PIECES}})))"]))
    P = {'glass', 'voice', 'reed', 'whistle', 'pad', 'ice', 'drone', 'stone'}; S = r['sets']
    groups = {('title',): S['title']['stems'], **{(n,): {'p': d} for n, d in r['pieces'].items()}, **{(f, n): {k: v for k, v in S[f]['stems'].items() if k in l} for f in ('man', 'slow', 'fall') for n, l in (('calm', ('bed', 'theme')), ('calm 2', ('bed', 'theme2')), ('battle', ('bed', 'battle', 'fury', 'lead', 'theme' if f != 'man' else '')))}}
    for g, stems in groups.items():
        L = max(s['beats'] for s in stems.values()); N = []
        for sn, s in stems.items():
            for rep in range(int(L // s['beats'])):
                for n in s['notes']:
                    if n['i'] in P:
                        d = n['d'] if n['i'] not in ('ice', 'stone') else 1.0; N.append(((n['t'] + rep * s['beats']) % L, d, n['m'], sn, n['i'], n['v']))
        bad = {}
        for i, a in enumerate(N):
            for b in N[i + 1:]:
                iv = abs(a[2] - b[2]); ov = min(a[0] + a[1], b[0] + b[1]) - max(a[0], b[0])
                if iv in (1, 13) and ov >= 0.45: bad.setdefault((a[3], b[3]), []).append((round(max(a[0], b[0]), 2), a[2], b[2], round(ov, 1)))
        print(' '.join(g), sum(map(len, bad.values())), 'semitone/minor-ninth overlaps'); [print('   ', k, v[:7]) for k, v in bad.items()]

def cmd_mask():
    print('How far each effect rises above the fullest battle (phone filter, best third-octave, 100 ms frames, music dip included); 6 dB or more is safely heard')
    T = trims(); fc = [400 * 2 ** (i / 3) for i in range(13)]
    def bands(x, sr):
        x = phone(x, sr); m = x.mean(1) if x.ndim > 1 else x; f, t, S = signal.spectrogram(m, sr, nperseg=int(.1 * sr), noverlap=int(.05 * sr), nfft=8192); return np.array([10 * np.log10(S[(f > c * .89) & (f < c * 1.12)].sum(0) + 1e-14) for c in fc])
    M = {}
    for f in ('man', 'slow', 'fall'): sr, st = stemmix(f, 'fury'); m = np.quantile(bands(sum(st.values()) * .75 ** 2, sr), .75, axis=1); M[f] = np.maximum(m, m.max() - 22) # a band where the music is silent is not a free win: ordinary room noise sits there
    for k in keys():
        if k[0] != 's' or ('~' in k and not k.endswith('~0')): continue
        sr, x = load(k); B = bands(x * 10 ** (T[k] / 20) * .81, sr); v = [np.max(np.max(B, 1) - M[f]) for f in M]; print(f"  {'LOW ' if min(v) < 6 else '    '}{k[2:]:20}", ' '.join(f'{f} {q:5.1f}' for f, q in zip(M, v)))
    print('Room left for speech or a radio line (1-3 kHz, phone filter, LUFS of the music there):', {f: {st: round(loud_int(signal.sosfilt(signal.butter(4, [1000, 3000], 'band', fs=24000, output='sos'), sum(stemmix(f, st)[1].values()), axis=0), 24000), 1) for st in ('calm', 'battle', 'fury')} for f in M})
def cmd_apart():
    """Can the factions be told apart by ear-like features alone? 24 log bands x 4 time slices after the phone filter, level removed; nearest neighbour, never its own variant family."""
    def feat(k):
        sr, x = load(k); x = phone(x, sr); m = x.mean(1) if x.ndim > 1 else x; m = m[:int(.45 * sr)]; m = np.pad(m, (0, int(.45 * sr) - len(m))); f, t, S = signal.spectrogram(m, sr, nperseg=512, noverlap=256, nfft=2048)
        ed = np.geomspace(300, 7000, 25); F = np.array([[S[(f >= a) & (f < b)][:, (t >= u) & (t < u + .1125)].sum() for u in np.arange(4) * .1125] for a, b in zip(ed, ed[1:])]); F = 10 * np.log10(F / F.max() + 1e-4); return (F - F.mean()).ravel()
    for fam in ('shot', 'ack'):
        K = [k for k in keys() if k.startswith(f's/{fam}.')]; F = {k: feat(k) for k in K}; ok = 0; bad = []
        for k in K:
            n = min((j for j in K if j.split('~')[0] != k.split('~')[0]), key=lambda j: np.linalg.norm(F[j] - F[k])); a, b = k.split('.')[1], n.split('.')[1]; ok += a == b; a != b and bad.append(f'{k[2:]} ~ {n[2:]}')
        D = lambda f, g: np.mean([np.linalg.norm(F[a] - F[b]) for a in K for b in K if a.split('.')[1] == f and b.split('.')[1] == g and a != b]); print(f'{fam}: nearest other sound is of the same faction {ok}/{len(K)}', bad); print('   mean distance', ', '.join(f'{f}-{g} {D(f,g):.0f}' for f, g in (('man','man'),('slow','slow'),('fall','fall'),('man','slow'),('man','fall'),('slow','fall'))))

LIVE = """async ({fac,secs,script,mission=null,scene=null,sr=24000})=>{ const c=new OfflineAudioContext(2,sr*secs,sr),log=[],trace=[],a=SO.createAudio({context:c,log,random:()=>.5}),cam={x:0,y:0,zoom:1,halfW:5000}; a.unlock(); a.scene('silence');
 const U={man:['picket','frigate','lancer'],slow:['mote','bulk','spine'],fall:['shard','stone','needle']},foe={man:'slow',slow:'fall',fall:'man'}[fac]; let r=1; const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
 const V=t=>({tick:t,me:{id:0,faction:fac},players:[{faction:fac},{faction:foe}],mission:mission?{id:mission}:null,squads:[0,1,2].map(i=>({id:i,owner:0,unit:U[fac][i],x:i*2000-2000,y:0,order:t<120+i*60?null:{type:'move',x:(t/180|0)*50,y:0}}))});
 for(const f of [fac]) a.prepare(f); if(mission) for(const n of [mission,'report','after']) a.ready; const all=[a.prepare(fac)]; await Promise.all(all); while(a.ready.waiting) await new Promise(r=>setTimeout(r,20));
 for(let k=0;k<secs*20;k++) c.suspend(Math.max(k/20,.001)).then(async()=>{ const s=k/20; if(k===0){ if(scene) a[scene[0]](...scene.slice(1)); else a.scene('match',{faction:fac,mission}); while(a.ready.waiting) await new Promise(r=>setTimeout(r,10)); }
  if(!scene){ const ev=[]; let mood=0; for(const x of script){ if(x.at!==undefined&&Math.abs(x.at-s)<.024) ev.push(x.e); if(x.from<=s&&s<x.to){ mood=Math.max(mood,x.mood||0); for(let q=0;q<(x.fire||0);q++) if(rnd()<.35){ const f=rnd()<.5?fac:foe,X=(x.fronts>1&&rnd()<.5?1:-1)*3800,p={x:X+rnd()*1500,y:rnd()*1500}; ev.push({type:'shot',unit:U[f][rnd()*3|0],owner:f===fac?0:1,...p,x1:X,y1:0,target:rnd()<.1?1:99}); if(rnd()<.04) ev.push({type:'death',owner:1,...p}); } } }
   a.setMood({intensity:mood,faction:fac}); a.onEvents(ev,V(k),cam); } else if(k%4===0) a.update();
  if(k%20===0){ const q=a.ready; trace.push([s,q.state,Object.entries(q.stems).filter(z=>z[1]!==null).map(z=>z[0]).join('+')+(q.hushed?' (hushed)':'')+(q.pieces.length?' ['+q.pieces+']':''),q.voices]); } c.resume(); });
 const o=pack(await c.startRendering()); o.log=log; o.trace=trace; return o }"""
def ev(at, type, **k): return {'at': at, 'e': {'type': type, 'owner': 0, 'x': 1000, 'y': 0, **k}}
def fights(secs): # a ten-minute match in small: quiet, a skirmish, quiet, a battle, two fronts, a lull, the end
    L = [(.09, .14, .4, 0, 1), (.2, .32, .9, 2, 1), (.42, .5, .45, 1, 1), (.54, .7, .9, 3, 1), (.7, .82, 1, 5, 2), (.9, 1, .9, 3, 1)]; return [{'from': a * secs, 'to': b * secs, 'mood': m, 'fire': f, 'fronts': n} for a, b, m, f, n in L]
def cmd_live(only='', secs='150'):
    """a match through the real engine, for each people. secs=600 is a whole one."""
    secs = int(secs); u = secs / 150
    with Page() as pg:
        for fac in ('man', 'slow', 'fall'):
            if only not in fac: continue
            own = {'man': [ev(100 * u, 'standing'), ev(128 * u, 'lampOn')], 'slow': [ev(84 * u, 'willStart', t1=99999), ev(86 * u, 'willDone'), ev(128 * u, 'cutOff')], 'fall': [ev(80 * u, 'launch'), ev(86 * u, 'land', together=3), ev(128 * u, 'land')]}[fac]
            script = fights(secs) + own + [ev(10 * u, 'winchStart'), ev(18 * u, 'orderSent', eta=80), ev(18 * u + 4, 'orderHere', x=3000), ev(25 * u, 'starIn'), ev(75 * u, 'flingStart'), ev(90 * u, 'starOut'), ev(95 * u, 'squadLost'), ev(110 * u, 'hookOn'), ev(114 * u, 'gripLow'), ev(145 * u, 'coreOut', owner=1)]
            r = pg.p.evaluate(LIVE, {'fac': fac, 'secs': secs, 'script': script}); pg.save('live/' + fac, r); json.dump({'log': r['log'], 'trace': r['trace']}, open(f'{OUT}/live_{fac}.json', 'w')); live_report(fac)
        print('\n'.join(pg.errors))
def cmd_story(only=''):
    with Page() as pg:
        for m in ['m1', 'm3', 'm9']:
            if only and only != m: continue
            r = pg.p.evaluate(LIVE, {'fac': 'man', 'secs': 50, 'script': [{'from': 35, 'to': 50, 'mood': .9}], 'mission': m}); pg.save('live/' + m, r); json.dump({'log': r['log'], 'trace': r['trace']}, open(f'{OUT}/live_{m}.json', 'w')); live_report(m)
        if not only or only == 'end': r = pg.p.evaluate(LIVE, {'fac': 'man', 'secs': 95, 'script': [], 'scene': ['outside']}); pg.save('live/end', r); json.dump({'log': r['log'], 'trace': r['trace']}, open(f'{OUT}/live_end.json', 'w')); live_report('end')
        print('\n'.join(pg.errors))
def cmd_phone(rate='4'):
    """real AudioContext and Workers in the page, main thread slowed. Worker time is not slowed by Chrome, so CPU ms are given to multiply."""
    with Page() as pg:
        cdp = pg.p.context.new_cdp_session(pg.p); cdp.send('Emulation.setCPUThrottlingRate', {'rate': float(rate)})
        r = pg.p.evaluate('''async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out={},long=[],t0=performance.now(),el=t=>Math.round(performance.now()-t);new PerformanceObserver(l=>l.getEntries().forEach(e=>long.push([Math.round(e.duration),Math.round(e.startTime-t0)]))).observe({entryTypes:['longtask']});
          const a=SO.createAudio(),u=performance.now();a.unlock();out.unlockCall=el(u);const until=async k=>{while(!a.bank.has(k)&&el(t0)<90000)await w(10)};
          await until('s/ui.tap');out.ui=el(t0);await until('m/title/piece');out.title=el(t0);while(a.ready.waiting)await w(10);out.titleAll=el(t0);out.titleCpu=a.ready.cpu;
          for(const [f,m] of [['man',null],['slow',null],['fall',null],['man','m5'],['man','m9']]){const c0=a.ready.cpu,t=performance.now(),q={};let k=0;const V=()=>({tick:k++,me:{id:0,faction:f},players:[{faction:f},{faction:f==='man'?'slow':'man'}],squads:[],mission:m?{id:m}:null});a.scene('silence');a.setMood({intensity:0,faction:f});a.onEvents([],V(),{x:0,y:0,zoom:1});await until(`m/${f}/bed`);q.first=el(t);while(a.ready.waiting)await w(10);q.all=el(t);q.cpu=a.ready.cpu-c0;let mb=0;for(const b of a.bank.values())mb+=b.length*b.numberOfChannels*4/1048576;q.MB=Math.round(mb);out[m||f]=q;}
          out.workers=a.ready.workers;a.dispose();await w(200);out.long=long.sort((x,y)=>y[0]-x[0]).slice(0,6);return out}''')
        print(json.dumps(r)); print('\n'.join(pg.errors))
MATCHJS = """async ({frames,fac,secs,sr=24000})=>{ const c=new OfflineAudioContext(2,sr*secs,sr),log=[],felt=[],F=JSON.parse(frames),a=SO.createAudio({context:c,log,random:()=>.5,vibrate:p=>felt.push([+c.currentTime.toFixed(2),p])}); let most=0; const cam={x:F[0].v.squads[0]?.x||0,y:F[0].v.squads[0]?.y||0,zoom:1,halfW:4600}; a.unlock(); a.setVolume({music:.6,sfx:.8}); a.scene('silence'); await Promise.all([a.prepare(fac)]); a.scene('match',{faction:fac}); a.onEvents([],{...F[0].v,tick:0},cam); while(a.ready.waiting) await new Promise(r=>setTimeout(r,20)); const states={};
 F.forEach((f,k)=>{ if(k/20<secs) c.suspend(Math.max(k/20,.001)).then(async()=>{ const w=f.v.squads.filter(s=>s.owner===0),m=w.find(s=>s.state==='fight')||w[0]; if(m&&k%10===0){cam.x+=(m.x-cam.x)*.4;cam.y+=(m.y-cam.y)*.4} if(k%20===0)a.setMood({intensity:Math.min(1,w.filter(s=>s.state==='fight').length*.3),faction:fac}); a.onEvents(f.e,f.v,cam); most=Math.max(most,a.ready.voices); if(k%20===0)states[a.ready.state]=(states[a.ready.state]||0)+1; if(k%40===0) await new Promise(r=>setTimeout(r,0)); c.resume(); }) });
 const o=pack(await c.startRendering()); o.log=log; o.felt=felt; o.states=states; o.most=most; return o }"""
def cmd_match(file, tag='after', secs='600'):
    """a match the bots really played (tools/audio_frames.mjs writes FILE), heard from player 0 at the game's own default volumes"""
    J = json.load(open(file)); fac = J['fac']; secs = min(int(secs), len(J['frames']) // 20)
    with Page() as pg:
        r = pg.p.evaluate(MATCHJS, {'frames': json.dumps(J['frames']), 'fac': fac, 'secs': secs}); x = pg.save(f'match/{tag}_{fac}', r); sr = r['sr']; B = lu(blocks(x, sr)); P = lu(blocks(phone(x, sr), sr)); n = {}
        for t, name, g, p in r['log']: q = '.'.join(name.split('.')[:2]); n[q] = n.get(q, 0) + 1
        print(f"MATCH {tag} {fac}: {secs} s, peak {db(np.abs(x).max()):.1f} dBFS, samples over 0.95: {(np.abs(x) > .95).sum()}, integrated {loud_int(x, sr):.1f} LUFS; quiet (10 %) {np.quantile(B[50:], .1):.1f}, middle {np.quantile(B[50:], .5):.1f}, loud (99 %) {np.quantile(B, .99):.1f}, loudest {B.max():.1f}; phone {np.quantile(P[50:], .1):.1f} / {np.quantile(P, .99):.1f} / {P.max():.1f}; voices up to {r['most']}")
        print('  states', r['states'], ' played', dict(sorted(n.items()))); print('  felt', len(r['felt']), r['felt'][:12]); print('\n'.join(pg.errors[:8]))
        by = {}
        for t, name, g, p in r['log']:
            if name.split('.')[0] in ('death', 'squadLost', 'sling', 'core', 'star') or name == 'slow.cut': i = min(int(t * 10), len(B) - 8); by.setdefault(name, []).append(B[i:i + 7].max() - np.median(B[max(0, i - 25):max(1, i - 4)]))
        print('  rise above the 2.5 s before, LU:', {k: (len(v), round(float(np.mean(v)), 1)) for k, v in by.items()})
def live_report(fac):
    sr, x = load('live/' + fac); J = json.load(open(f'{OUT}/live_{fac}.json')); B = lu(blocks(x, sr)); m = np.abs(x).max()
    print(f'\nLIVE {fac}: peak {db(m):.1f} dBFS, samples over 0.9: {(np.abs(x)>.9).sum()}, integrated {loud_int(x,sr):.1f} LUFS, most voices {max(t[3] for t in J["trace"])}')
    prev = None
    for s, st, stems, v in J['trace']:
        if (st, stems) != prev: print(f'  {s:5.0f}s {st:8} {stems}'); prev = (st, stems)
    print('  LUFS each 2 s:', ' '.join(f'{B[i:i+20].max():.0f}' for i in range(0, len(B), 20)))
    P = lu(blocks(phone(x, sr), sr))
    for t, n, g, p in J['log']:
        if n.split('.')[0] in ('shot', 'hit', 'hull'): continue
        i = int(t * 10); before = np.median(P[max(0, i - 25):max(1, i - 4)]); print(f'  {t:6.2f} {n:16} gain {g:.2f} | phone loudness before {before:6.1f}, during {P[i:i+8].max():6.1f}')
if __name__ == '__main__': globals()['cmd_' + sys.argv[1]](*sys.argv[2:])
