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
OUT = os.environ.get('SO_AUDIO_OUT', '/tmp/so_audio'); os.makedirs(OUT, exist_ok=True)

# target loudness (LUFS, loudest 400 ms) for one play at centre
TARGET = {'ui.': -31, 'ui.deny': -29, 'shot.': -29, 'shot.ebb.ranged': -27.5, 'shot.ebb.fast': -27.5, 'shot.ebb.caster': -27.5, 'hit': -33, 'death': -28, 'squadLost': -22, 'coreHit': -21, 'linkLost': -24, 'linkBack': -25, 'shaken': -26, 'rout': -23, 'minersAttacked': -23,
  'minersKilled': -23, 'claimed': -25, 'techDone': -25, 'seenTech': -26, 'gate': -23, 'burned': -22, 'sacrifice': -21, 'sling': -24, 'overload': -23, 'lineCut': -22, 'retreat': -26, 'vortexOmen': -23, 'vortex': -18,
  'cast.': -24, 'tideWarning': -21, 'tideFlood': -23, 'tideEbb': -23, 'strikeCalled': -23, 'pulse.': -29.5, 'pulse.heard': -25, 'strikeWarning': -17, 'strikeLand': -8.5, 'mission': -28,
  'shot.ebb.siege': -24, 'shot.wane.siege': -25, 'shot.chord.siege': -25, 'shot.ebb.heavy': -25.5, 'shot.wane.heavy': -27, 'shot.chord.heavy': -27}
# music stems, integrated loudness
STEM = {'bed': -30, 'theme': -24.5, 'flood': -31, 'ebbing': -35, 'organ': -31, 'strings': -32, 'piano': -31, 'hands': -29, 'tension': -27, 'battle': -22, 'last': -27, 'piece': -23, 'win': -20, 'lose': -22}

def target(key):
    kind, name = key.split('/', 1); name = name.split('~')[0]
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
KEYS = """()=>[...Object.entries(SO.score.SETS).flatMap(([s,v])=>Object.keys(v.stems).map(n=>`m/${s}/${n}`)),...Object.keys(SO.score.PIECES).map(n=>'p/'+n),...Object.keys(SO.effects.EFFECTS).map(n=>'s/'+n)]"""
RENDER = """async k=>{const [a,b,c]=k.split('/');const t=performance.now();SO.kit.stats.worst=0;const r=a==='m'?await SO.kit.renderPiece(SO.score.SETS[b].stems[c]):a==='p'?await SO.kit.renderPiece(SO.score.PIECES[b]):await SO.kit.renderEffect(SO.effects.EFFECTS[b]);
 const o=pack(r);o.ms=performance.now()-t;o.worst=SO.kit.stats.worst;o.where=SO.kit.stats.where;return o}"""

def cmd_render(sub=''):
    with Page() as pg:
        tot = 0; worst = (0, '')
        for k in pg.p.evaluate(KEYS):
            if sub not in k: continue
            r = pg.p.evaluate(RENDER, k); pg.save(k, r); tot += r['ms']; worst = max(worst, (r['worst'], k + ' ' + r['where']))
        print(f'render time {tot/1000:.1f} s, longest main-thread stretch {worst[0]:.1f} ms in {worst[1]}'); print('\n'.join(pg.errors))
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
        k = f'm/{fac}/{n}'; sr, x = load(k); out[n] = x * 10 ** ((lv + T.get(k, 0)) / 20)
    L = max(len(v) for v in out.values()); return sr, {n: np.tile(v, (int(np.ceil(L / len(v))), 1))[:L] for n, v in out.items()}
def band(x, sr, f, t0, t1, w=0.03):
    s = x[int(max(0, t0) * sr):int(t1 * sr)].mean(1); n = len(s)
    if n < 200: return 1e-12
    X = np.abs(np.fft.rfft(s * np.hanning(n), max(n, 8192))) ** 2; fr = np.fft.rfftfreq(max(n, 8192), 1 / sr); return X[(fr > f * (1 - w)) & (fr < f * (1 + w))].sum() / n
def motif():
    print('\nMOTIF: each note against everything else in the mix, in the third-octave around it (dB, + = above), through the phone filter')
    for fac, bpm, root in [('ebb', 60, 74), ('wane', 72, 62), ('chord', 96, 74)]:
        for state in ('calm', 'tension', 'battle'):
            sr, st = stemmix(fac, state); lead = 'battle' if state == 'battle' else 'theme'; sc, off, rt = (.5, 4, 62) if state == 'battle' else (1, 0, root); spb = 60 / bpm; row = []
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
    P = {'glass', 'voice', 'bow', 'reed', 'pad', 'horn', 'pluck', 'felt', 'bell', 'drop', 'pulse'}
    groups = {('title',): r['sets']['title']['stems'], ('win',): {'p': r['pieces']['win']}, ('lose',): {'p': r['pieces']['lose']}}
    for f in ('ebb', 'wane', 'chord'):
        S = r['sets'][f]['stems']
        for name, drop in (('calm', ('battle', 'last', 'tension')), ('tension', ('battle', 'last')), ('battle', ('last', 'theme')), ('last', ())): groups[(f, name)] = {k: v for k, v in S.items() if k not in drop}
    for g, stems in groups.items():
        L = max(s['beats'] for s in stems.values()); N = []
        for sn, s in stems.items():
            for rep in range(L // s['beats']):
                for n in s['notes']:
                    if n['i'] in P:
                        d = n['d'] if n['i'] in ('glass', 'voice', 'bow', 'reed', 'pad', 'horn') else max(n['d'], 1.0); N.append(((n['t'] + rep * s['beats']) % L, d, n['m'], sn, n['i'], n['v']))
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
    for f in ('ebb', 'wane', 'chord'): sr, st = stemmix(f, 'battle', 'flood', 0); M[f] = np.quantile(bands(sum(st.values()) * .75 ** 2, sr), .75, axis=1)
    for k in keys():
        if k[0] != 's' or ('~' in k and not k.endswith('~0')): continue
        sr, x = load(k); B = bands(x * 10 ** (T[k] / 20) * .81, sr); n = k[2:]; print(f"  {n:20}", ' '.join(f"{f} {np.max(np.max(B, 1) - M[f] + dips.get(n, 0)):5.1f}" for f in M))

LIVE = """async ({fac,secs,script})=>{ const sr=48000, c=new OfflineAudioContext(2,sr*secs,sr), log=[]; const a=SO.createAudio({context:c,log,pace:0}); a.unlock(); await a.prepareEffects(); await a.prepare(fac);
 a.scene('match',{faction:fac}); const cam={x:12288,y:6912,zoom:1}; let r=1; const rnd=()=>(r=(r*16807)%2147483647)/2147483647; const U={ebb:['warden','slinger','ferry','caller','leviathan'],wane:['hulk','thrower','tinder','stripper','furnace'],chord:['piler','arbalest','glider','mender','bell']};
 const foe={ebb:'wane',wane:'chord',chord:'ebb'}[fac]; const trace=[]; let tide='flood';
 for(let k=0;k<secs*20;k++) c.suspend(Math.max(k/20,0.001)).then(()=>{ const s=k/20, ev=[]; let mood=0; for(const x of script){ if(x.at!==undefined&&Math.abs(x.at-s)<0.024) ev.push(x.e); if(x.from<=s&&s<x.to){ mood=Math.max(mood,x.mood||0); if(x.fire) for(let q=0;q<x.fire;q++) if(rnd()<0.6){ const f=rnd()<.5?fac:foe; ev.push({type:'shot',unit:U[f][rnd()*5|0],x:cam.x+(rnd()-.5)*9000,y:cam.y+(rnd()-.5)*4000}); if(rnd()<.6)ev.push({type:'hit',x:cam.x+(rnd()-.5)*9000,y:cam.y}); if(rnd()<.05)ev.push({type:'death',x:cam.x,y:cam.y}); } } if(x.tick0!==undefined&&!x.done&&s>=x.when){} }
   for(const e of ev) if(e.type==='tideTurn') tide=e.phase; const base=(script.find(x=>x.base!==undefined)||{base:0}).base;
   a.onEvents(ev,{tick:base+k,me:{index:0},tide:{phase:tide}},cam); a.setMood({intensity:mood,tide,faction:fac}); if(k%20===0) trace.push([s,a.ready.state,Object.entries(a.ready.stems).filter(z=>z[1]!==null).map(z=>z[0]).join('+'),a.ready.voices]); c.resume(); });
 const b=await c.startRendering(); const o=pack(b); o.log=log; o.trace=trace; return o }"""
def cmd_live(only=''):
    S = {
     'ebb': ([{'from': 20, 'to': 40, 'mood': .4}, {'from': 40, 'to': 75, 'mood': .9, 'fire': 4}, {'at': 12, 'e': {'type': 'linkLost', 'owner': 0}}, {'at': 17, 'e': {'type': 'linkBack', 'owner': 0}}, {'at': 25, 'e': {'type': 'tideWarning'}}, {'at': 30, 'e': {'type': 'tideTurn', 'phase': 'ebb'}},
       {'at': 34, 'e': {'type': 'minersAttacked', 'owner': 0, 'x': 2000, 'y': 6000}}, {'at': 45, 'e': {'type': 'abilityCast', 'ability': 'vortex', 'p': 0, 'x': 12288, 'y': 6912}}, {'at': 48, 'e': {'type': 'strikeCalled', 'p': 0, 'at': 68 * 20}}, {'at': 55, 'e': {'type': 'linkLost', 'owner': 0}}, {'at': 58, 'e': {'type': 'rout', 'owner': 0, 'x': 14000, 'y': 6900}}, {'at': 68, 'e': {'type': 'strikeLand', 'p': 0, 'x': 13000, 'y': 6912}}, {'at': 72, 'e': {'type': 'squadLost', 'owner': 0, 'x': 12000, 'y': 6000}}], 100),
     'wane': ([{'base': 8300 - 600}, {'from': 0, 'to': 60, 'mood': .9, 'fire': 5}, {'at': 10, 'e': {'type': 'burned', 'owner': 0, 'x': 12000, 'y': 7000}}, {'at': 20, 'e': {'type': 'strikeWarning', 'p': 1, 'x': 12000, 'y': 7000}}, {'at': 23, 'e': {'type': 'strikeLand', 'p': 1, 'x': 12000, 'y': 7000}}, {'at': 40, 'e': {'type': 'linkLost', 'owner': 0}}], 80),
     'chord': ([{'from': 25, 'to': 45, 'mood': .4}, {'from': 45, 'to': 60, 'mood': .9, 'fire': 3}, {'at': 30, 'e': {'type': 'linkLost', 'owner': 0}}, {'at': 33, 'e': {'type': 'linkBack', 'owner': 0}}, {'at': 38, 'e': {'type': 'claimed', 'owner': 0, 'x': 13000, 'y': 7000}}, {'at': 50, 'e': {'type': 'lineCut', 'owner': 0, 'x': 13000, 'y': 7000}}], 80)}
    with Page() as pg:
        for fac, (script, secs) in S.items():
            if only not in fac: continue
            r = pg.p.evaluate(LIVE, {'fac': fac, 'secs': secs, 'script': script}); pg.save('live/' + fac, r); json.dump({'log': r['log'], 'trace': r['trace']}, open(f'{OUT}/live_{fac}.json', 'w')); live_report(fac)
        print('\n'.join(pg.errors))
def cmd_phone(rate='4'):
    """real AudioContext, main thread slowed: does it start, keep to the 50 ms promise, and stay quiet about errors"""
    with Page() as pg:
        cdp = pg.p.context.new_cdp_session(pg.p); cdp.send('Emulation.setCPUThrottlingRate', {'rate': float(rate)})
        r = pg.p.evaluate('''async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out={},t0=performance.now(),long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>long.push(Math.round(e.duration)))).observe({entryTypes:['longtask']});
          const a=SO.createAudio();a.unlock();const until=async(k)=>{while(!a.bank.has(k)&&performance.now()-t0<150000)await w(50);return Math.round(performance.now()-t0)};
          out.ui=await until('s/ui.tap');out.title=await until('m/title/piece');await w(1500);out.titleState=a.ready;const t1=performance.now();a.scene('match',{faction:'ebb'});let tick=0;const cam={x:12288,y:6912,zoom:1};const iv=setInterval(()=>{a.onEvents(tick%3?[]:[{type:'shot',unit:'slinger',x:12000,y:7000}],{tick:tick++,me:{index:0},tide:{phase:'flood'}},cam);a.setMood({intensity:.9,faction:'ebb'})},50);
          await until('m/ebb/bed');out.bed=Math.round(performance.now()-t1);await until('m/ebb/last');out.allFaction=Math.round(performance.now()-t1);while(a.ready.waiting)await w(100);out.everything=Math.round(performance.now()-t1);await w(3000);out.match=a.ready;a.prepare('wane');a.prepare('chord');await w(200);a.onEvents([{type:'gameOver',winner:0}],{tick:tick++,me:{index:0}},cam);await w(4000);clearInterval(iv);out.end=a.ready;a.suspend();a.resume();a.scene('title');await w(500);out.back=a.ready;a.dispose();out.long=long.sort((x,y)=>y-x).slice(0,8);let mb=0;for(const b of a.bank.values())mb+=b.length*b.numberOfChannels*4/1e6;return out}''')
        print(json.dumps(r, indent=1)); print('\n'.join(pg.errors))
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
