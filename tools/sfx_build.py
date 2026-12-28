"""Cuts the battle sounds from real recordings. Nothing in here makes a tone: every layer is a piece of a recording, moved in time and pitch.
The one exception is 'air', a few milliseconds of plain noise in front of a blow, which microphones round off.
  python3 tools/sfx_build.py SOURCES [name]     SOURCES = folder with gov/, guns/, duck/ and wm/ (docs/credits.md says where each file comes from)
Writes assets/sfx/<event>-<n>.ogg (mono Opus) and js/audio/samples.js (the list with lengths), and .wav copies to $SFX_WAV if set."""
import sys, os, subprocess, json, functools, glob
import numpy as np
from scipy import signal
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/snd2/lib'; ONLY = sys.argv[2] if len(sys.argv) > 2 else ''; SR = 48000; HI = 96000 # sources are read at 96 kHz: slowed to half, they still reach 24 kHz
ROOT = os.environ.get('SFX_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/assets/sfx'; WAV = os.environ.get('SFX_WAV')
sos = lambda kind, f, n=2, sr=SR: signal.butter(n, f, kind, fs=sr, output='sos')
@functools.lru_cache(None)
def rd(p):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{p}', '-ac', '1', '-ar', str(HI), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(b, np.float32).astype(float); return x - x.mean()
@functools.lru_cache(None)
def smooth(p): return signal.sosfilt(sos('low', 22000, 6, HI), rd(p)) # for layers played faster than half speed
def hit(p, t): # the exact start of the blow near t: where it first passes a sixth of its peak
    x = rd(p); a = 0 if t is None else max(0, int((t - .12) * HI)); b = len(x) if t is None else min(len(x), int((t + .3) * HI)); s = np.abs(x[a:b]); return a + int(np.argmax(s > s.max() / 6))
USED = set()
AFAR = lambda p: p.startswith('gov/') and 'snowplow' not in p or p in FAR # recorded from far away: never louder than a hint, or the hills blur everything
def layer(p, t=None, sec=1., st=0., db=0., at=0., hp=0, lp=0, a=.4, dec=0., pre=1.5, fade=.35, loose=False):
    """source, second of the blow in it (None: its loudest), seconds, semitones, dB, ms; a = attack ms, dec = extra decay in dB a second (negative: the tail is held up), loose = start exactly at t"""
    if p.startswith('duck/bang/') and st <= -5 and sec > .85: dec -= 9 # the bangs are the body: their short tail is held up
    if AFAR(p): db = min(db, -20)
    USED.add(p); x = rd(p) if st <= -12 else smooth(p); i = int(t * HI) if loose else max(0, hit(p, t) - int(pre / 1000 * HI)); k = HI / SR * 2 ** (st / 12); src = np.arange(int(sec * SR)) * k + i; src = src[src < len(x) - 2]; j = src.astype(int); r = src - j; y = x[j] * (1 - r) + x[j + 1] * r
    if hp: y = signal.sosfilt(sos('high', hp), y)
    if lp: y = signal.sosfilt(sos('low', lp), y)
    m = len(y); u = np.arange(m) / SR; y = y / (np.abs(y).max() or 1) * 10 ** (-dec * u / 20); q = max(1, int(a / 1000 * SR)); y[:q] *= np.linspace(0, 1, q); f = max(1, int(m * fade)); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    return at, y / (np.abs(y).max() or 1) * 10 ** (db / 20)
def air(i, db=-4, at=0, ms=4): # noise, not a tone: the first few thousandths of a second
    n = int(.03 * SR); y = np.random.default_rng(900 + i).standard_normal(n) * np.exp(-np.arange(n) / SR / (ms / 1000)); y = signal.sosfilt(sos('high', 2500), y); return at, y / np.abs(y).max() * 10 ** (db / 20)
def bus(layers, sec, dark=0, drive=1.3, mid=.5, beats=(0,), mud=-2.5, front=1.):
    """Three buses. 'w' the blow itself, 's' the sub, 'd' the pieces. All together in the first tenth of a second; after the last beat the blow gets out of the way:
    it dies fast, loses its low middle and ducks under every piece, the sub ends on time, and the pieces, dry and close, carry the rest. mud=0: leave it alone (signals, weapons)."""
    n = int(sec * SR); B = dict(w=np.zeros(n), s=np.zeros(n), d=np.zeros(n))
    for o, y, *k in layers: o = int((o + dark) / 1000 * SR); m = min(len(y), n - o); B[k[0] if k else 'w'][o:o + m] += y[:max(0, m)]
    W, S, D = B['w'], B['s'], B['d']; u = np.arange(n) / SR; T = (max(beats) + dark) / 1000; late = np.clip((u - T - .12) / .22, 0, 1) if mud else np.zeros(n)
    if mud:
        W = W * (1 - .5 * late) + signal.sosfiltfilt(sos('high', 430, 1), W) * .5 * late; D = D * (1 - late) + signal.sosfiltfilt(sos('high', 520, 1), D) * late
        W *= 10 ** (-(26 / (.6 * (sec - T))) * (u - T - .2).clip(0) / 20); e = np.maximum.reduceat(np.abs(D), np.arange(0, n, 96)); g = 0; f = []
        for v in e: g = max(v, g * .965); f.append(g) # 2 ms steps, released over some 60 ms
        f = np.interp(np.arange(n), np.arange(len(f)) * 96, f); W *= 1 - .5 * late * np.clip(f / (np.quantile(f[f > 0], .9) if f.any() else 1), 0, 1)
        S *= 1 + .7 * late; end = T + .55 * (sec - T); S *= np.cos(np.clip((u - end + .25) / .25, 0, 1) * np.pi / 2) ** 2
    x = signal.sosfilt(sos('high', 32), W + S + D)
    if mid: b = signal.sosfilt(sos('band', [220, 1100]), W + S + D) * (1 - late); b /= np.abs(b).max() or 1; x = x / np.abs(x).max() + mid * np.tanh(2.5 * b) / np.tanh(2.5) * .5 # weight for a phone: the same recording's own middle, driven; only while the blow lasts
    env = np.ones(n)
    for h in beats: h = (h + dark) / 1000; env += front * np.where(u >= h, np.exp(-(u - h).clip(0) / .05), 0)
    x *= env; x /= np.abs(x).max() or 1; x = np.tanh(drive * x) / np.tanh(drive); f = int(min(.5, sec * .3) * SR); x[-f:] *= np.linspace(1, 0, f) ** 1.5; x[:int(dark / 1000 * SR)] = 0; return x * .89
pick = lambda L, i: L[i % len(L)]

G = lambda d, n: f'guns/{d}/{n}P.wav'; D1, D3, M = 'duck/bang/', 'duck/break/bfh1_', 'wm/'
FAR = [G('1917', 'B_16'), G('Tikka', 'W_24'), G('CD', 'H_16'), G('Arisaka', 'E_18'), G('Mosin Nagant', 'M_26'), G('Marlin 336', 'I_17'), G('Model 12', 'K_17'), G('AK-47', 'C_31'), G('SKS', 'U_19')] # rifles and shotguns in the open: a crack, a boom, a second and a half of valley
NEAR = [G('Mossberg', 'N_30'), G('Nova', 'O_21'), G('Model 12', 'K_22'), G('AK-47', 'C_28'), G('PPSh', 'P_30'), G('Model 1894', 'L_23'), G('Arisaka', 'E_25'), G('Carl Gustav M45', 'G_31'), G('SKS', 'U_14'), G('AR-15', 'D_32')] # the same guns, close
DEEP = [G('1917', 'B_24'), G('Tikka', 'W_29'), G('Arisaka', 'E_25')]
BANG = [D1 + n + '.ogg' for n in ('bang_07', 'bang_04', 'bang_01', 'fw_01', 'bang_09', 'bang_06', 'fw_03', 'bang_02', 'cannon_01', 'cannon_04')]; CRK = [D1 + n + '.ogg' for n in ('cannon_03', 'shot_02', 'cannon_05', 'shot_03', 'bang_06', 'shot_01')]
SHEET = [M + 'Putting_down_thin_metal_object.ogg'] + [D3 + n + '.ogg' for n in ('metal_falling_01', 'metal_falling_02', 'misc_01', 'metal_hit_06')]; SLAM, LATCH, LIFT = D3 + 'metal_hit_03.ogg', D3 + 'metal_hit_05.ogg', D3 + 'metal_falling_05.ogg'; MET = [D3 + n + '.ogg' for n in ('metal_falling_01', 'metal_hit_02', 'metal_falling_02', 'metal_hit_04', 'hit_12', 'metal_hit_06', 'misc_01', 'metal_falling_03')] + [D3 + 'metal_falling_01.ogg', D3 + 'metal_hit_04.ogg', D3 + 'metal_hit_01.ogg', SLAM]
BRK = [D3 + n + '.ogg' for n in ('breaking_02', 'breaking_03', 'misc_07', 'falling_04', 'breaking_01', 'misc_02', 'hit_01', 'misc_06')]; ROCK = [D3 + n + '.ogg' for n in ('rock_breaking_01', 'rock_falling_03', 'rock_falling_01', 'rock_falling_09', 'rock_falling_02', 'rock_breaking_02')]
GLA = [D3 + n + '.ogg' for n in ('glass_breaking_01', 'breaking_01', 'glass_breaking_03', 'misc_06', 'falling_01')] # breaking, not ringing
CALV, SHORE, SLIDE, YOSE, THUN, NOAA, YELL = 'gov/nps-glacier-calving.mp3', 'gov/nps-ice-beach.mp3', 'gov/nps-rockslide-dena.mp3', 'gov/nps-rockslide-yose.mp3', 'gov/nps-thunder.mp3', 'gov/noaa-sharp-thunder.mp3', 'gov/nps-thunder-yell.mp3'
CAL = [160.35, 157.9, 214.45, 132.7]
crack = lambda i, db=0, at=0, st=0: layer(pick(NEAR, i), None, .11, st, db + 3, at, hp=900, dec=30, a=.05, pre=.6)
snap = lambda i, db=0, at=0, st=0: layer(pick(CRK, i), None, .14, st, db + 3, at, hp=900, dec=40, a=.05)
def boom(i, sec, st, db=0, at=0, dec=0, L=None, **o): return layer(pick(L or NEAR, i), None, sec, st, db, at + 5, a=3, dec=dec - (20 if sec > 1 else 0), **o) # the body stands just behind the crack
def floor(i, sec, db, at=0): return layer(pick(DEEP + NEAR[:3], i), None, sec, -14, db - 1, at + 14, lp=130, a=22, dec=-14 if sec > 1 else 0) + ('s',) # comes in under the crack, not in front of it
def valley(i, sec, db, at=0, st=-9, hold=11): p = pick(FAR, i); return layer(p, hit(p, None) / HI + .05, sec, st, db + 2.5, at + 40, a=35, dec=-hold, hp=130, loose=True) # what the hills answer, held up
def roll(i, sec, db, at=0, st=-3): return layer(SLIDE, pick([13.9, 51.0, 61.6, 14.8, 4.4], i), sec, st, db, at, hp=70, a=60, loose=True)
CHIP = [(D3 + n + '.ogg', None) for n in ('metal_hit_01', 'metal_hit_05', 'metal_falling_05', 'hit_09', 'hit_05', 'rock_falling_08', 'rock_falling_06', 'glass_hit_01', 'hit_11')] + [(M + 'Putting_down_thin_metal_object.ogg', None), (M + 'Cutlery_on_table.ogg', 2.09), (M + 'Cutlery_on_table.ogg', 4.22)]
def pieces(seed, L, n, t0, t1, db, st=(-7, 2), hp=300, slow=1.5): # one by one: each has its own moment, and they thin out. Every one is short, with a bright chip on its front
    r = np.random.default_rng(seed); o = []; t = t0; gap = (t1 - t0) / n
    for k in range(n):
        d = db + 4 - 8 * k / n - float(r.uniform(0, 5)); o.append(layer(L[int(r.integers(len(L)))], None, .26, float(r.uniform(*st)), d, t, hp=max(hp, 420), a=.3, dec=34) + ('d',)); c, w = CHIP[int(r.integers(len(CHIP)))]
        o.append(layer(c, w, .1, float(r.uniform(-4, 3)), d + float(r.uniform(-4, 2)), t + float(r.uniform(0, 45)), hp=2000, a=.1, dec=50) + ('d',)); t += gap * float(r.uniform(.4, 1.6)) * (.6 + .8 * k / n * slow / 1.5)
    return o
def tear(seed, t0, ms, db, st=-9, L=SHEET + BRK[:6], n=11): # a plate gives way rivet by rivet: many short real rips, faster and then slower
    r = np.random.default_rng(seed); o = []
    for k in range(n): u = k / (n - 1); o.append(layer(L[int(r.integers(len(L)))], None, .24, st + float(r.uniform(-2.5, 2.5)) - 4 * u, db - 5 * abs(u - .3) - float(r.uniform(0, 2)), t0 + ms * (u ** 1.25) + float(r.uniform(0, 18)), hp=180 if t0 < 100 and u < .5 else 380, a=1, dec=30) + ('d',))
    return o
V = {}
def event(name, n):
    def deco(f): V[name] = (n, f); return f
    return deco

@event('hit', 6)
def _(i): return bus([air(i, -8), snap(i, -3), layer(pick(MET, i + 1), None, .22, -5, 0, 0, hp=170), layer(pick(BANG, i), None, .2, -2, -2, 2, dec=40)], .28)
@event('hull', 5)
def _(i): return bus([air(i, -7), snap(i + 1, -3), layer(pick([MET[1], MET[3], SLAM, MET[10], MET[4]], i), None, .8, -8, 0, 0), layer(pick(BANG, i), None, .6, -6, 0, 3, dec=10), *tear(i, 60, 380, -9, -8, n=6)], 1.1, mud=-3)
@event('death', 5)
def _(i): return bus([valley(i + 2, 1.35, -3, st=-6), air(i, -3), crack(i, 0), snap(i, -3), boom(i, 1.3, -6, 0, dec=3), layer(pick(BANG, i + 1), None, 1, -5, 0, 4, dec=2), floor(i, .9, -5), *tear(20 + i, 50, 330, -8, -5, n=7), *pieces(i, MET + ROCK, 9, 200, 1050, -8)], 1.5)
@event('death.heavy', 5)
def _(i): return bus([valley(i + 2, 2.1, -2, 150), air(i, -2), crack(i + 2, 1), snap(i + 1, -3), boom(i + 1, 2.1, -9, 0, dec=-2), layer(pick(BANG, i + 3), None, 1.4, -8, -1, 4), floor(i + 1, 1.6, 0), crack(i + 5, -2, 150), boom(i + 4, 1.8, -8, 0, 150, dec=-1), layer(pick(BANG, i + 6), None, 1.2, -7, -2, 152), *tear(40 + i, 190, 620, -6, -9), roll(i, 1.7, -13, 200), *pieces(30 + i, MET + ROCK + BRK, 13, 380, 1900, -8)], 2.4, 60, beats=(0, 150))
@event('squadLost', 5)
def _(i): return bus([valley(i + 3, 2.7, -1, 130), air(i, -2), crack(i + 1, 2), snap(i, -2), boom(i + 5, 2.6, -10, 0, dec=-4), layer(pick(BANG, i + 2), None, 1.6, -9, 0, 4), floor(i, 2, 1), air(i + 9, -5, 130), crack(i + 6, 0, 130), boom(i + 1, 2.4, -8, 1, 130, dec=-3), layer(pick(BANG, i + 5), None, 1.4, -8, -1, 133), *tear(60 + i, 210, 850, -5, -10, n=14), layer(NOAA, .6 + i * .9, 2.2, -4, -10, 180, a=60, loose=True), *pieces(50 + i, MET + BRK + ROCK, 17, 430, 2500, -7)], 3, 60, beats=(0, 130))
@event('sling.land', 5)
def _(i): return bus([valley(i + 4, 1.7, -2), air(i, -4), crack(i + 3, -1), layer(pick(ROCK, i), None, .7, -9, 0, 0), boom(i + 2, 1.7, -10, 0, dec=0), layer(pick(BANG, i + 4), None, 1.2, -9, 0, 3), floor(i + 2, 1.4, 1), roll(i + 1, 1.5, -10, 90), *pieces(70 + i, ROCK, 11, 160, 1350, -7, (-9, 0))], 1.9, drive=1.5)
@event('sling.two', 5)
def _(i): return bus([valley(i + 5, 2.1, -2, 90, -11), air(i, -5), crack(i, -2), layer(pick(ROCK, i), None, .7, -8, -2, 0), boom(i, 1.4, -8, -2, dec=4), crack(i + 4, 1, 90), layer(pick(ROCK, i + 2), None, .9, -12, 0, 90), boom(i + 3, 2.2, -11, 1, 90, dec=-2), layer(pick(BANG, i + 1), None, 1.6, -10, 0, 92), floor(i + 1, 1.9, 2, 90), roll(i, 2, -9, 170), *pieces(90 + i, ROCK + MET[:4], 14, 280, 1950, -6, (-9, 0))], 2.4, 60, drive=1.5, beats=(0, 90))
@event('sling.many', 4)
def _(i): return bus([valley(i + 1, 3.4, 1, 150, -12), valley(i + 6, 3.2, -2, 150, -8), air(i, -5), crack(i, -2), boom(i, 1.2, -7, -3, dec=6), crack(i + 3, -1, 70), boom(i + 2, 1.4, -9, -2, 70, dec=3), layer(pick(ROCK, i + 1), None, .8, -9, -2, 70), air(i + 7, -1, 150), crack(i + 6, 3, 150), snap(i + 2, 0, 150), boom(i + 4, 3.3, -13, 2, 150, dec=-5), layer(pick(BANG, i), None, 2, -13, 1, 153), layer(pick(ROCK, i), None, 1, -14, 1, 150), floor(i, 3, 4, 150), roll(i, 3.1, -5, 230), roll(i + 2, 3, -8, 500, -8), layer(THUN, 14, 3, -2, -8, 260, a=150, loose=True), *tear(110 + i, 260, 900, -8, -13), *pieces(100 + i, ROCK + MET, 22, 420, 3300, -5, (-11, 0))], 3.8, 80, drive=1.7, beats=(0, 70, 150))
@event('star.hit', 4)
def _(i): return bus([valley(i + 3, 2, -2), air(i, -4), crack(i + 5, 0), layer(pick(ROCK, i + 2), None, .9, -11, 0, 0), layer(pick(MET, i), None, .8, -10, -4, 5), boom(i + 7, 2, -10, 0, dec=0), layer(pick(BANG, i + 2), None, 1.4, -9, 0, 3), floor(i + 1, 1.7, 1), roll(i, 1.8, -10, 120), *pieces(130 + i, ROCK + MET, 12, 200, 1700, -7, (-9, 0))], 2.2, drive=1.5)
@event('star.fell', 3)
def _(i): return bus([boom(i + 1, 2.3, -14, 0, dec=0, lp=2500), layer(CALV, pick(CAL, i), 2.2, -2, 0, 0, a=8), floor(i, 2, 0), roll(i, 2, -8, 80, -7), *pieces(140 + i, ROCK, 8, 220, 1900, -13, (-12, -4))], 2.6, front=.8)
@event('slow.cut', 5)
def _(i): return bus([valley(i + 3, 2.3, -4, 240, -6), layer(pick(GLA, i), None, .5, -8, -3, 0, hp=250), layer(pick(NEAR, i), None, .12, 0, -8, 0, hp=1500), layer(pick(GLA, i + 2), None, .5, -10, -3, 70, hp=250), layer(pick(ROCK, 5), None, .4, -5, -3, 70), layer(pick(GLA, i + 3), None, .5, -12, -2, 130, hp=250), layer(pick(GLA, i + 1), None, .6, -14, -1, 180, hp=200), air(i, -1, 240), crack(i, 1, 240), boom(i + 2, 2, -9, 0, 240, dec=0), layer(CALV, pick(CAL, i), 2.2, 0, 1, 240, hp=60, a=4), layer(pick(GLA, i + 4), None, .9, -12, 0, 240), floor(i, 1.4, -2, 240), *pieces(150 + i, GLA + [ROCK[5]], 20, 330, 2450, -5, (-12, -2), 400)], 2.8, beats=(240,))
@event('star.torn', 4)
def _(i): return bus([valley(i + 5, 2.9, -2, 190, -11), air(i, -3), crack(i + 2, 1), layer(pick(MET, i + 8), None, 1, -12, 0, 3), boom(i + 2, 2.8, -12, 0, dec=-4), floor(i, 2.4, 2), crack(i + 7, -1, 190), boom(i + 8, 2.6, -10, 1, 190, dec=-3), layer(pick(BANG, i + 4), None, 1.8, -11, 0, 193), *tear(170 + i, 130, 1500, -3, -13, n=22), *tear(180 + i, 700, 1100, -7, -7, n=12), roll(i + 1, 2.6, -8, 260, -6), *pieces(160 + i, MET + BRK, 17, 600, 2900, -7)], 3.3, 70, drive=1.6, beats=(0, 190))
@event('core.stand', 3)
def _(i): return bus([valley(i + 2, 3.2, 0, 0, -11), air(i, -2), crack(i + 4, 2), snap(i, 0), boom(i + 4, 3.3, -12, 1, dec=-5), layer(pick(BANG, i + 6), None, 2, -12, 0, 4), floor(i, 3, 3), boom(i + 7, 2, -7, -3, 50, dec=0), layer(YOSE, .2 + 2.4 * i, 3.2, -4, -5, 120, a=160, loose=True), layer(NOAA, .5 + 2 * i, 3, -6, -6, 60, a=60, loose=True), *pieces(190 + i, ROCK + MET, 12, 400, 2900, -9)], 3.6, 80, drive=1.6)
@event('core.out', 4)
def _(i): return bus([valley(i + 4, 6, 0, 340, -13, 8), valley(i + 1, 5.4, -1, 820, -10, 8), air(i, 0), crack(i, 4), snap(i, 1), crack(i + 5, 2, 7, -5), boom(i, 4, -13, 1, dec=-5), layer(pick(BANG, i), None, 2, -13, 1, 4), floor(i, 4, 2), layer(pick(MET, i + 8), None, 1.2, -13, -1, 3), air(i + 5, -3, 340), crack(i + 3, 0, 340), boom(i + 2, 4.6, -12, 2, 340, dec=-5), layer(pick(BANG, i + 5), None, 2.2, -13, 1, 343), floor(i + 2, 4, 1, 340), crack(i + 8, -3, 820), boom(i + 7, 4.8, -12, 4, 820, dec=-5), layer(pick(BANG, i + 3), None, 2, -12, 2, 823), floor(i + 1, 4, 0, 820), *tear(200 + i, 230, 1700, -4, -13, n=24), *tear(210 + i, 1500, 1800, -9, -8, n=16), roll(i, 5.4, -4, 600, -5), layer(NOAA, 1 + i, 5.6, -5, -6, 500, a=200, loose=True), layer(YOSE, .2, 4, -7, -8, 1600, a=500, loose=True), *pieces(220 + i, ROCK + MET + BRK, 40, 900, 5900, -6, (-10, 1))], 6.8, 80, drive=1.8, beats=(0, 340, 820))
# --- weapons
def man(i, st, sec, big): return bus([air(i, -6), layer(pick(NEAR, i), None, .3, st, 0, 0, a=.05, pre=.6), boom(i + 3, sec, st - 4, 0 if big else -4, dec=14), layer(pick(BANG, i), None, sec * .8, st - 3, -2, 2, dec=14), *([floor(i, sec, -3)] if big else []), layer(pick([LATCH, D3 + 'metal_hit_04.ogg', SLAM, LIFT], i), None, .25, -1, -13, 90 if big else 60, hp=400)], sec + .1, mud=0)
def ice(i, st, sec, big): return bus([air(i, -9), layer(pick(GLA, i), None, sec, st - 8, 0, 0, hp=250, dec=8), layer(pick(GLA, i + 2), None, sec * .8, st - 11, -2, 25, hp=250, dec=8), layer(pick(NEAR, i), None, .1, 0, -7, 0, hp=1200), layer(pick(BRK, i), None, sec * .8, st - 7, -3, 0, dec=10), layer(pick(BANG, i + 1), None, sec * .8, st - 2, -1 if big else -3, 2, dec=14)], sec + .1, mud=0)
def rock(i, st, sec, big): return bus([air(i, -9), layer(pick(ROCK, i), None, sec, st - 6, 0, 0, dec=10), snap(i, -8), layer(pick(BANG, i + 4), None, sec * .8, st - 2, 0 if big else -2, 2, dec=20), layer(pick(ROCK, i + 3), None, .35, st - 1, -9, 70, hp=400), *([floor(i, sec, -3)] if big else [])], sec + .1, mud=0)
for cls, st, sec, big in (('fast', 2, .28, 0), ('heavy', -6, .65, 1), ('far', -2, .5, 1), ('special', 0, .34, 0)):
    V[f'shot.man.{cls}'] = (4, lambda i, st=st, sec=sec, big=big: man(i, st, sec, big)); V[f'shot.slow.{cls}'] = (4, lambda i, st=st, sec=sec, big=big: ice(i, st - 1, sec, big)); V[f'shot.fall.{cls}'] = (4, lambda i, st=st, sec=sec, big=big: rock(i, st, sec, big))
@event('screen', 3)
def _(i): return bus([layer(pick(SHEET, i), None, .6, -9, 0), snap(i, -9), layer(pick(SHEET, i + 1), None, .6, -12, 0, 90), layer(pick(MET, i + 8), None, .7, -7, -1, 90), layer(LATCH, None, .5, -5, -5, 92)], 1, mud=-2)
# --- the rest of what breaks, pulls and throws
@event('slow.act', 3)
def _(i): return bus([valley(i, 1.7, -6), air(i, -6), layer(CALV, pick(CAL, i + 1), 1.9, -3, 0, 0, a=2), layer(pick(GLA, i), None, .9, -13, 0, 0), layer(ROCK[5], None, .6, -10, -2, 0), crack(i + 3, -5), boom(i + 6, 1.6, -11, -1), floor(i, 1.4, -1), *pieces(230 + i, GLA, 9, 150, 1500, -9, (-13, -4), 400)], 2)
@event('sling.release', 3)
def _(i): return bus([boom(i, 1.1, -11, 0, dec=4, lp=5000), layer(pick(BANG, i + 3), None, .9, -12, 0, 0, a=4), floor(i, 1, -1), layer(pick(MET, i + 9), None, .5, -10, -7, 10), roll(i, 1, -12, 70)], 1.3, front=.9)
@event('star.in', 3)
def _(i): return bus([layer(pick(MET, i + 8), None, 1, -14, 0, 0), layer(pick(ROCK, i), None, .9, -14, 0, 3), boom(i + 5, 2, -14, -1, lp=3500), floor(i, 2, 1), *tear(240 + i, 160, 900, -11, -13, n=9), roll(i, 1.8, -11, 100, -8)], 2.4, front=.9)
@event('star.fling', 3)
def _(i): return bus([valley(i, 2.6, -3, 60), *tear(250 + i, 0, 90, -5, -7, n=4), air(i, -4, 60), crack(i + 1, 0, 60), boom(i + 9, 2.8, -12, 0, 60, dec=-3), floor(i, 2.2, 1, 60), layer(pick(MET, i + 10), None, .9, -11, -1, 62), layer(YELL, 132.3 + i * .8, 2.6, -2, -7, 200, a=100, loose=True), *pieces(260 + i, BRK + MET, 9, 350, 2400, -11)], 3, beats=(60,))
@event('hook.on', 3)
def _(i): return bus([snap(i, -7), layer(pick(MET, i + 8), None, .8, -8, 0), layer(pick(MET, i + 9), None, .8, -12, 0, 95), layer(pick(BANG, i), None, .5, -9, -4, 95, dec=14), *tear(270 + i, 180, 950, -8, -10, n=9)], 1.6, mud=-2)
@event('hook.off', 3)
def _(i): return bus([snap(i + 2, -4), layer(pick(MET, i), None, .8, -5, 0), *tear(280 + i, 30, 260, -6, -5, n=5), layer(pick(SHEET, i + 3), None, .5, -8, -4, 60)], 1, mud=-2)
@event('grip.low', 3)
def _(i): return bus([*tear(290 + i, 0, 1900, -2, -14, n=20), layer(pick(MET, i + 8), None, 1, -14, 0, 90), boom(i + 1, 2.2, -14, -2, 90, lp=3000), floor(i, 2.2, 1, 90), roll(i, 2.2, -10, 300, -8), *pieces(300 + i, ROCK + MET, 10, 600, 2600, -10)], 2.9, drive=1.5, beats=(90,))
@event('winch.start', 2)
def _(i): return bus([*[layer(LATCH, None, .4, -3 - k, -4 - k, t) for k, t in enumerate((0, 260, 470, 640, 780))], *tear(310 + i, 300, 2300, -7, -12, n=18), layer('gov/nps-snowplow.mp3', .5 + 2 * i, 2.8, 2, -8, 150, hp=70, a=350, loose=True)], 3, mud=0, front=.6)
@event('winch.stop', 2)
def _(i): return bus([layer(pick(MET, i + 10), None, .7, -9, 0), layer(LATCH, None, .4, -6, -3, 60), layer(pick(BANG, i), None, .4, -6, -5, 0, dec=20)], 1, mud=0)
@event('flag.lost', 2)
def _(i): return bus([valley(i + 1, 2.7, -2), air(i, -2), crack(i, 2), boom(i + 3, 2.8, -10, 0, dec=-4), layer(pick(BANG, i + 1), None, 1.6, -9, 0, 4), floor(i, 2.2, 1), layer(pick(MET, i + 8), None, 1, -9, -1, 5), *tear(320 + i, 150, 1100, -4, -9, n=15), *pieces(330 + i, MET + BRK, 15, 350, 2600, -7)], 3, 60)
@event('lamp.on', 2)
def _(i): return bus([crack(i + 5, -2, 500), boom(i + 6, 3.8, -14, 0, 500, dec=-5), layer(pick(BANG, i), None, 2, -13, 0, 503), floor(i, 3.4, 3, 500), layer(YOSE, .3 + 2 * i, 4, -8, -9, 700, a=500, loose=True), layer(NOAA, 1 + i, 3.6, -8, -7, 560, a=200, loose=True)], 4.8, beats=(500,))

# --- signals and answers: struck things, tuned by playing them slower. The report's four notes stay: E A leaves, G D arrives.
b1, b2, b3, g1, pot = 'hive', 'bronze', 'bronze low', 'glass', 'pot'; BELL = {b1: (M + 'Bienenkorbglocke.1133.Hz.ogg', 1.0, 3105, 2), b2: (M + 'Striking_a_bell_15cm_large.ogg', .67, 3528, 2), b3: (M + 'Striking_a_bell_15cm_large.ogg', 15.46, 2244, 2), g1: (M + 'Binging_glass.ogg', 25.43, 1081, 1), pot: (M + 'Metal_pot_and_lid_percu.ogg', 5.71, 831, 1)} # file, second, Hz, octave
NOTE = dict(D5=587.3, E5=659.3, G5=784, A5=880, D6=1174.7, E6=1318.5, A4=440, D4=293.7, G4=392, D3=146.8, A3=220)
def struck(p, note, sec, db=0, at=0, dec=0, **o): f, t, hz, up = BELL[p]; return layer(f, t, sec, 12 * np.log2(NOTE[note] * up / hz), db, at, dec=dec, **o) # bells an octave up: near their own speed they stay bells
def clink(i, st, db, at=0, sec=.5): return layer(M + 'Binging_glass.ogg', pick([25.43, 27.15, 21.72, 30.75, 14.73], i), sec, st + 12 * np.log2(1174.7 / 1081), db, at, hp=350) # one glass, five blows; st = 0 is D6
tick = lambda i, db=0, at=0, st=0: layer(*pick([(M + 'Dipswitch_on_off.ogg', .17), (M + 'Dipswitch_on_off.ogg', 2.33), (M + 'Clickick_switch.ogg', .07), (D3 + 'hit_09.ogg', None)], i), .12, st, db, at, hp=500)
soft = dict(mid=0, mud=0, front=0, drive=1.05)
two = lambda i, a, b, sec, gap=140: bus([tick(i, -8), tick(i + 1, -10, gap), struck(b1, a, .7, -2, 0, 10), struck(b2, a, .5, -5), struck(b1, b, sec, 0, gap, 3), struck(b2, b, .7, -4, gap)], sec + .2, **soft)
V['light.sent'] = (2, lambda i: two(i, 'E5', 'A5', .8)); V['light.here'] = (2, lambda i: bus([tick(i, -9), struck(b1, 'G5', .7, -2, 0, 10), struck(b2, 'G5', .5, -5), struck(b1, 'D5', 1, 0, 140, 2), struck(b2, 'D5', .8, -4, 140), struck(pot, 'D4', .5, -6, 140)], 1.2, **soft))
V['light.run'] = (2, lambda i: bus([struck(g1, 'A5', .3, 0), struck(b2, 'A5', .25, -4)], .3, **soft))
V['standing'] = (2, lambda i: bus([tick(i + 1, -3), struck(pot, 'G5', .3, 0), struck(b2, 'G5', .4, -5), struck(pot, 'D5', .4, 1, 140), struck(b2, 'D5', .6, -3, 140), tick(i + 2, -6, 145)], .8, **soft))
V['seen'] = (2, lambda i: bus([struck(b3, 'E6', 1.1, 0, 0, 2), struck(b1, 'A4', 1.1, -6, 60)], 1.2, **soft))
V['radio'] = (3, lambda i: bus([tick(i, 0), tick(i + 1, -7, 55), layer(pick(BRK, i), None, .1, 2, -16, 25, hp=1200)], .25, **soft))
V['trained'] = (3, lambda i: bus([layer((LIFT, LATCH, SLAM)[i], None, .6, -4, 0), layer(pick(MET, i + 9), None, .5, -7, -4, 120), tick(i, -6, 240)], .8, mud=0, front=.4))
V['star.out'] = (2, lambda i: bus([boom(i + 3, 2, -12, 0, lp=2200, dec=0), layer(THUN, 14 + i, 2, -4, -4, 60, a=80, loose=True), layer(pick(MET, i + 8), None, .8, -14, -7)], 2.2, front=.3))
V['slow.think'] = (3, lambda i: bus([clink(k + i, {'A4': -17, 'E5': -10, 'D5': -12, 'A5': -5, 'G5': -7, 'D6': 0}[n], -4 + k * .6, t) for k, (n, t) in enumerate(zip(('A4', 'E5', 'D5', 'A5', 'G5', 'D6'), (0, 210 + 20 * i, 380, 560 + 15 * i, 720, 890)))] + [layer(pick(GLA, i), None, .5, -10, -16, 900, hp=900)], 1.8, **soft))
V['slow.weak'] = (2, lambda i: bus([struck(b3, 'A5', .9, 0), layer(M + 'Striking_a_bell_15cm_large.ogg', 15.46, .8, 12 * np.log2(1850 / 2244), -3), layer(pick(GLA, i), None, .4, -7, -6, 0, hp=600), layer(ROCK[5], None, .3, -6, -8, 180)], 1.1, **soft))
V['slow.back'] = (2, lambda i: bus([struck(p, n, 1.9, -k * 1.5, 14 * k) for k, (p, n) in enumerate(((b1, 'D5'), (b3, 'A5'), (b1, 'E6'), (b1, 'D4')))] + [layer(CALV, pick(CAL, i + 3), 1, 0, -9, 0)], 2.2, **soft))
for kind, n in (('go', ('D5', 'A5')), ('back', ('A5', 'D5')), ('here', ('A5', 'D6'))):
    # man: two knocks on a hull and a latch; the Slow: its glasses, all at once; the Falling: two stones, the second higher or lower
    V[f'ack.man.{kind}'] = (3, lambda i, n=n, kind=kind: bus([tick(i, -2), struck(pot, n[0], .25, 0, 0), layer(pick(MET, i + 1), None, .2, -4 if kind == 'back' else -7, -5, 0, hp=300, dec=20), struck(pot, n[1], .4, 1, 130 + 8 * i), tick(i + 1, -4, 134 + 8 * i), layer(pick(MET, i + 3), None, .25, -7 if kind == 'back' else -4, -5, 130 + 8 * i, hp=300, dec=16)], .6, **soft))
    V[f'ack.slow.{kind}'] = (3, lambda i, n=n, kind=kind: bus([clink(i, {'go': -7, 'back': -11, 'here': -5}[kind], 0), clink(i + 1, {'go': -10, 'back': -14, 'here': -8}[kind], -1, 3), struck(b2, n[1], .7, -5, 0), struck(b1, n[0], .7, -8, 4), layer(pick(GLA, i), None, .25, -6, -9, 0, hp=600)], .9, **soft))
    V[f'ack.fall.{kind}'] = (3, lambda i, kind=kind: bus([layer(pick([ROCK[4], ROCK[2], ROCK[0]], i), None, .22, {'go': -7, 'back': -2, 'here': -4}[kind], 0), layer(pick(BANG, i), None, .15, {'go': 2, 'back': 6, 'here': 5}[kind], -5, 0, dec=60), layer(pick([ROCK[2], ROCK[0], ROCK[4]], i), None, .4, {'go': -2, 'back': -8, 'here': 0}[kind], 1, 150 + 10 * i), layer(pick(BANG, i + 2), None, .2, {'go': 6, 'back': 0, 'here': 8}[kind], -4, 150 + 10 * i, dec=50)], .6, mid=.3, mud=0, front=.4))

# --- the tide: a home pulled apart. Strain, not blows: slowed steel, stone and rope, and a breath of plain noise for what runs out of it. 'tide.torn' is no explosion
def wind(seed, sec, f0, f1, db, at=0, up=.3, peak=1): # shaped noise, its colour moving from f0 to f1 Hz; up = share of the time it takes to come
    n = int(sec * SR); u = np.linspace(0, 1, n); y = np.random.default_rng(700 + seed).standard_normal(n); lo, hi = (signal.sosfilt(sos('band', [f * .6, min(20000, f * 1.9)], 1), y) for f in (f0, f1)); y = lo / lo.std() * (1 - u) + hi / hi.std() * u
    r = np.random.default_rng(800 + seed).uniform(.45, 1, 12 + int(sec * 9)); y *= np.interp(u, np.linspace(0, 1, len(r)), r) * np.minimum(1, u / up) ** 1.5 * np.cos(np.clip((u - up) / (1 - up), 0, 1) * np.pi / 2) ** 1.6; return at, y / np.abs(y).max() * 10 ** (db / 20)
STEEL = [D3 + n + '.ogg' for n in ('metal_falling_02', 'metal_falling_01', 'misc_02', 'falling_04')]
def groan(i, sec, st, db, at=0, a=250): return layer(pick(STEEL, i), None, sec, st, db, at, hp=110, lp=3200, a=a, dec=-6, fade=.5) # steel under load, many times slower than it was
grains = lambda seed, n, t0, t1, db, st=(-6, 3): [(o, y * .8, k) for o, y, k in pieces(seed, [D3 + q + '.ogg' for q in ('rock_falling_06', 'rock_falling_08', 'hit_09', 'metal_hit_01')], n, t0, t1, db, st, 900)]
calm = dict(mid=.15, mud=0, front=0, drive=1.1)
V['tide.start'] = (1, lambda i: bus([groan(0, 2.6, -17, -5, 0, 1100), groan(1, 2.8, -20, 0, 900, 1300), wind(1, 4, 900, 3200, -13, 300, .6), wind(2, 3.6, 1500, 5200, -18, 700, .6), *grains(1, 16, 1100, 4100, -17)], 4.6, **calm))
V['tide.beat'] = (3, lambda i: bus([layer(D3 + pick(['hit_02', 'hit_07', 'hit_06'], i) + '.ogg', None, .42, -3, 0, 0, lp=2200, a=5, dec=10), layer(pick(MET, i + 1), None, .3, -8, -5, 6, hp=350, lp=1800, a=8, dec=26), layer(pick(BANG, i), None, .4, -14, -2, 4, lp=420, a=14, dec=8), wind(10 + i, .4, 700, 400, -20, 0, .15)], .5, **{**calm, 'mid': .6}))
V['tide.strain'] = (3, lambda i: bus([groan(i, 1.5, pick([-13, -16, -12, -15], i), 0, 0, 380), layer(pick(MET, i + 1), None, .4, -9, -12, 520 + 90 * i, hp=300, a=20, dec=14), *grains(20 + i, 5, 500, 1500, -15)], 1.8, **calm))
V['tide.bound'] = (3, lambda i: bus([*[layer(LATCH if k % 2 else D3 + 'metal_hit_01.ogg', None, .12, -5 + k * 1.1 + i * .7, -11 + k * 1.2, t, hp=350, a=.5, dec=30) for k, t in enumerate((0, 140, 255, 345, 415, 470))], layer(pick([MET[1], MET[3], MET[5]], i), None, .4, -5, 0, 535, a=1, dec=14), groan(i, .42, -8, -9, 90, 120), layer(pick(MET, i + 1), None, .25, -9, -11, 760, a=6, dec=20)], 1.05, **{**calm, 'front': .2, 'beats': (535,)}))
V['tide.click'] = (3, lambda i: bus([layer(LATCH if i % 2 else D3 + 'metal_hit_01.ogg', None, .11, -4 + i, 0, 0, hp=350, a=.4, dec=30), layer(pick(MET, i + 1), None, .12, -7, -8, 4, hp=250, a=1, dec=40)], .14, **calm)) # one tooth of the ratchet; the engine turns it
V['tide.low'] = (2, lambda i: bus([groan(i + 2, 1.7, -10, -4, 0, 120), *[layer(pick(GLA + [ROCK[1]], i + k), None, .3, -9 + k, -3 - k * 1.5, t, hp=500, a=.6, dec=22) for k, t in enumerate((0, 210 + 40 * i, 330, 640, 720 + 60 * i))], *grains(40 + i, 7, 250, 1500, -12)], 1.9, **calm))
V['tide.torn'] = (2, lambda i: bus([*[(o, y) for o, y, *_ in tear(340 + i, 0, 420, 0, -8, SHEET + BRK[:6], 15)], layer(pick(GLA, i), None, .6, -9, -3, 0, hp=250, a=1), layer(pick(MET, i + 8), None, .8, -13, -4, 5, a=6, dec=8), floor(i, 1.1, -5), groan(i, 2.2, -21, -6, 160, 200), wind(30 + i, 3.6, 3800, 700, -10, 30, .1), *grains(50 + i, 26, 250, 3500, -9, (-10, 1))], 4.4, 450, mid=.3, mud=0, front=.5, drive=1.3))
V['tide.run'] = (2, lambda i: bus([wind(40 + i, 3.7, 5200, 800, 0, 20, .16), wind(50 + i, 3.2, 2200, 420, -4, 60, .22), *grains(60 + i, 34, 60, 3300, -3, (-9, 2))], 4.3, 450, mid=0, mud=0, front=0, drive=1.1))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); L = {}
    if not ONLY: [os.remove(f) for f in glob.glob(OUT + '/*.ogg')]
    for name, (n, f) in V.items():
        for i in range(n):
            q = f'{name}-{i}'
            if ONLY and ONLY not in q: continue
            x = f(i); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libopus', '-b:a', '60k', '-vbr', 'on', '-application', 'audio', f'{OUT}/{q}.ogg'], input=x.astype(np.float32).tobytes(), check=True)
            if WAV: from scipy.io import wavfile; wavfile.write(f'{WAV}/s__{name}~{i}.wav', SR, x.astype(np.float32))
        if not ONLY: L[name] = [n, round(len(x) / SR, 2)]
    if not ONLY: open(ROOT + '/js/audio/samples.js', 'w').write('// Written by tools/sfx_build.py: event -> [variants, seconds]. Cut from real recordings; sources and licences in docs/credits.md.\nexport const SAMPLES = ' + json.dumps(L).replace('], ', '],\n  ').replace('{', '{\n  ').replace('}', '\n}') + ';\n'); json.dump(sorted(USED), open(SRC + '/used.json', 'w'), indent=0)
    S = [os.path.getsize(f) for f in glob.glob(OUT + '/*.ogg')]; print(len(S), 'files', sum(S) // 1024, 'kB', '' if ONLY else f"{sum(v[0] * v[1] for v in L.values()):.0f} s")
