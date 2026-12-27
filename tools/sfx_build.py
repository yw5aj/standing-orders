"""Cuts the destruction sounds from real recordings. Nothing in here makes a tone: every layer is a piece of a recording, moved in time and pitch.
  python3 tools/sfx_build.py SOURCES [name]     SOURCES = folder with usc/ and oga/x/ (see docs/credits.md for where each file comes from)
Writes assets/sfx/<event>-<n>.ogg (mono Opus) and js/audio/samples.js (the list with lengths), and .wav copies to $SFX_WAV if set.
A layer: (source, second of the hit in it, seconds to keep, semitones, level in dB, at ms, options). Options: hp, lp (Hz), a (attack ms), dec (extra decay, dB a second), pre (ms kept before the hit)."""
import sys, os, subprocess, json, functools
import numpy as np
from scipy import signal
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/snd'; ONLY = sys.argv[2] if len(sys.argv) > 2 else ''; SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/assets/sfx'; WAV = os.environ.get('SFX_WAV')
U = lambda a, b: f'usc/{a}__{b}.flac'
E = lambda n: U('SSE-EXPLOSIONS', f'EXPLReal_{n}_CS_USC'); R = lambda n: U('Red-Explosions', n); G = lambda n: U('Red-Guns_Artillery', n); M = lambda n: U('SSE-METAL', n + '_CS_USC')
# --- real explosions: (file, second of the blow)
BIG = [(R('R09_48_Huge_Explosion_with_Wood_and_Sand_Debris'), 1.16), (E('Single_heavy_explosions_1'), .05), (R('R28_38_Eleven_Large_Explosions'), 8.78), (E('Large_explosion_with_debris'), .05), (R('R30_07_Big_Explosions_Some_Debris'), 4.20), (R('R28_38_Eleven_Large_Explosions'), 2.19), (R('R09_53_Huge_Explosion'), .15), (R('R30_06_Big_Crisp_Explosions'), 24.70), (E('Explosion_good'), .09), (R('R28_38_Eleven_Large_Explosions'), 22.05)]
MID = [(E('Dynamite_explosion'), .05), (R('R29_59_Three_Large_Explosions_or_Shells'), .14), (E('Heavy_explosions_2_takes'), .13), (R('R29_59_Three_Large_Explosions_or_Shells'), 1.85), (E('Heavy_sharp_explosion_with_reverb'), .05), (R('R30_07_Big_Explosions_Some_Debris'), 6.41), (E('Single_explosion_medium_with_reverb'), .07), (R('R30_06_Big_Crisp_Explosions'), 3.15), (R('R29_59_Three_Large_Explosions_or_Shells'), 4.51), (E('Heavy_explosions_2_takes'), 5.21)]
LONG = [(R('R09_52_Huge_Explosion_with_Long_Decay'), .40), (R('R11_55_Large_Blasts'), 1.0), (R('R30_07_Big_Explosions_Some_Debris'), 40.12), (R('R11_54_Thunderous_Blasts'), 8.01), (R('R29_33_Large_Explosion_with_Metal_and_Glass_Debris'), 1.83)]
GUN = [(G('R12_07_Artillery_Single_Shots'), .58), (G('R12_07_Artillery_Single_Shots'), 3.10), (G('R12_07_Artillery_Single_Shots'), 5.89), (G('R12_07_Artillery_Single_Shots'), 8.84), (G('R12_37_75mm_Gun_Firing'), 6.18), (G('R12_36_155mm_Howitzer_Fires'), 4.05)]
B = 'oga/x/25-CC0-bang-sfx/'; CRACK = [(B + n + '.ogg', None) for n in ('cannon_03', 'shot_02', 'bang_06', 'cannon_05', 'shot_03', 'bang_04', 'cannon_01', 'bang_01', 'bang_02', 'cannon_04')]
THUD = [(B + n + '.ogg', None) for n in ('bang_07', 'bang_08', 'fw_05', 'bang_10', 'cannon_02', 'fw_01', 'fw_03', 'fw_06')]
# --- metal, stone, ice, glass
GIRD = M('METLMvmt_GIRDERS_Steel_girders_wrench_and_tear_creaking_metal'); FOLEY = M('METLImpt_Metal_foley_for_car_crash_much_crunching'); CRUSH = M('METLMisc_CAR_CRUSHER_Car_body_crushed_by_machine_leaks_and_moans')
HARD = M('METLCrsh_Large_hard_metal_crash_optical'); HEAVY = M('METLCrsh_Heavy_metal_objets_crashing_on_stone_floor'); FALLS = M('METLImpt_Metal_objects_hitting_and_fall'); SWEET = M('METLImpt_Car_crash_metal_sweetener'); MOVE = M('METLMvmt_Moving_large_metal_objects_around_in_building')
STONE = U('SSE-ROCKS', 'ROCKCrsh_Heavy_stone_falling_onto_stone_CS_USC'); ROCKS = U('SSE-NATURAL_DISASTER', 'NATDAval_Rocks_falling_CS_USC'); SLIDE = U('SSE-NATURAL_DISASTER', 'NATDAval_Landslide_CS_USC'); BOULD = U('SSE-NATURAL_DISASTER', 'NATDAval_Boulders_crashing_down_mountain_two_speeds_CS_USC')
ICE1 = U('SSE-ICE', 'ICECrsh_Dropping_large_piece_of_ice_onto_cement_CS_USC'); ICE2 = U('SSE-ICE', 'ICECrsh_Cement_slab_falling_onto_ice_ice_crash_CS_USC'); PANE = U('SSE-GLASS', 'GLASCrsh_Large_pane_of_glass_breaks_dull_sweetener_CS_USC'); GLASS = U('SSE-GLASS', 'GLASBrk_Small_medium_glass_breaking_many_takes_CS_USC'); BUILD = U('SSE-DESTRUCTION', 'DESTRClpse_Wooden_building_collapses_quickly_CS_USC'); LONGC = U('Red-Crashes', 'R29_02_Long_Constant_Crash_of_Destruction')
WM = 'oga/x/100-CC0-wood-metal-SFX/'; SHEET = [WM + f'metal_sheet_0{n}.ogg' for n in (1, 2, 3, 4, 5, 6)]; SLAM = WM + 'metal_slam_01.ogg'; CLOSE = WM + 'metal_close_01.ogg'
def real(p): # names were shortened by the fetcher; find the one that starts so
    q = os.path.join(SRC, p)
    if os.path.exists(q): return q
    d, b = os.path.split(q); b = b.replace('_CS_USC.flac', '').replace('.flac', '').replace('.ogg', '')
    import glob
    c = [f for f in glob.glob(d + '/**/*', recursive=True) if os.path.basename(f).startswith(b)]
    if not c:
        c = [f for f in glob.glob(d + '/*') if os.path.basename(f).startswith(b[:46])]
    assert c, 'missing source ' + p
    return c[0]
@functools.lru_cache(None)
def rd(p):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', real(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(b, np.float32).astype(float); return x - x.mean()
def hit(p, t): # the exact start of the blow near t: where it first passes a sixth of its peak
    x = rd(p); a = 0 if t is None else max(0, int((t - .12) * SR)); b = len(x) if t is None else min(len(x), int((t + .3) * SR)); s = np.abs(x[a:b]); return a + int(np.argmax(s > s.max() / 6))
USED = {}
def layer(p, t, sec, st=0, db=0, at=0, hp=0, lp=0, a=.4, dec=0, pre=2, fade=.35, loose=False):
    x = rd(p); USED.setdefault(p, 0); USED[p] += 1; i = int(t * SR) if loose else max(0, hit(p, t) - int(pre / 1000 * SR)); k = 2 ** (st / 12); n = int(sec * SR); src = np.arange(n) * k + i; src = src[src < len(x) - 1]; y = np.interp(src, np.arange(len(x)), x) if k != 1 else x[src.astype(int)].copy()
    if hp: y = signal.sosfilt(signal.butter(2, hp, 'high', fs=SR, output='sos'), y)
    if lp: y = signal.sosfilt(signal.butter(2, min(lp, SR * .45), 'low', fs=SR, output='sos'), y)
    m = len(y); u = np.arange(m) / SR; y = y / (np.abs(y).max() or 1)
    if dec: y *= 10 ** (-dec * u / 20)
    q = max(1, int(a / 1000 * SR)); y[:q] *= np.linspace(0, 1, q); f = max(1, int(m * fade)); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    return int(at / 1000 * SR), y * 10 ** (db / 20)
def bus(layers, sec, dark=0, drive=1.6, mid=.8, beats=None):
    """sum; weight for a phone (the 180-1000 Hz of the same recording, driven hard, laid under it); then one soft ceiling over everything"""
    beats = [b + dark for b in (beats or [0])]; drive = 1 + (drive - 1) * .6; n = int(sec * SR); x = np.zeros(n)
    for o, y in layers: o += int(dark / 1000 * SR); m = min(len(y), n - o); x[o:o + m] += y[:m]
    x += .9 * signal.sosfilt(signal.butter(1, 1500, 'high', fs=SR, output='sos'), x) # film of the sixties is dull above 2 kHz; lift what is there
    u = np.arange(n) / SR; env = np.ones(n)
    for h in beats: env += 1.5 * np.where(u >= h / 1000, np.exp(-(u - h / 1000).clip(0) / .055), 0) # each blow stands in front of its own roar
    x *= env
    if mid: b = signal.sosfilt(signal.butter(2, [180, 1000], 'band', fs=SR, output='sos'), x); b /= np.abs(b).max() or 1; x = x / np.abs(x).max() + mid * np.tanh(3 * b) / np.tanh(3) * .6
    x = signal.sosfilt(signal.butter(2, 32, 'high', fs=SR, output='sos'), x); x /= np.abs(x).max() or 1; x = np.tanh(drive * x) / np.tanh(drive); f = int(min(.5, sec * .3) * SR); x[-f:] *= np.linspace(1, 0, f) ** 1.5; x[:int(dark / 1000 * SR)] = 0; return x * .89
pick = lambda L, i: L[i % len(L)]
def D(i, p, seq): return [layer(*(pick(s[0], i + s[1]) if isinstance(s[0], list) else (s[0], s[1])), *s[2:6], **(s[6] if len(s) > 6 else {})) for s in seq]
V = {}
def event(name, n):
    def deco(f): V[name] = (n, f); return f
    return deco
FO = [.1, .9, 3.4, 4.5, 9.0, 16.1]; GO = [5.7, 8.5, 10.1, 12.3, 16.8, 21.4, 23.0]; FA = [1.4, 2.6, 3.1, 3.8, 4.9]; ST = [.2, 2.6, 6.7]; RO = [6.4, 10.2, 16.8, 19.3, 40.6, 43.1]; GL = [.4, 3.3, 6.4, 8.9, 11.2, 17.4, 19.8, 23.1]; IC = [(ICE1, .4), (ICE2, .02), (ICE2, 1.4), (PANE, 4.7), (PANE, .02), (ICE1, .4)]
crack = lambda i, db=0, at=0, st=0, sec=.16: layer(*pick(CRACK, i), sec, st + 1, db + 4, at, hp=350, dec=60, a=.1)
def boom(L, i, sec, st, db, at=0, dec=0, **o): return layer(*pick(L, i), sec, st, db, at, dec=dec, a=1, **o)
def tear(i, sec, st, db, at): return layer(GIRD, pick(GO, i), sec, st, db, at, hp=160, a=15, dec=6)
def bits(i, sec, st, db, at): return [layer(FALLS, pick(FA, i), sec, st, db, at, hp=250, a=4), layer(FOLEY, pick(FO, i + 1), sec, st - 2, db - 2, at + 60, hp=200, a=6)]

@event('hit', 6)
def _(i): return bus([layer(pick(SHEET, i), None, .2, -7, 0, hp=180), crack(i + 1, -5, 0, -3, .08), layer(*pick(THUD, i), .2, -2, -3, dec=40)], .28, drive=2)
@event('hull', 5)
def _(i): return bus([layer(HARD, .1, .7, -7 - i % 3, -1), boom(THUD, i, .5, -7, 0, dec=20), crack(i, -4, 0, -4), layer(FOLEY, pick(FO, i), .8, -9, -7, 40, a=5)], 1.1, drive=2)
@event('death', 5)
def _(i): return bus([crack(i, 1), boom(MID, i, 1.2, 0, 0, dec=14), boom(MID, i + 3, .8, -7, -3, dec=10, lp=260), layer(FOLEY, pick(FO, i), .8, -3, -9, 30, hp=250, a=4), *bits(i, .8, -2, -15, 220)], 1.5, drive=2.2)
@event('death.heavy', 5)
def _(i): return bus([crack(i + 2, 2, 0, -2), boom(BIG, i, 1.9, -2, 0, dec=9), boom(BIG, i + 4, 1.4, -12, -2, dec=6, lp=220), boom(MID, i + 5, 1.3, -3, -1, 150, dec=10), crack(i + 5, -3, 150, -4), layer(FOLEY, pick(FO, i + 2), 1, -7, -8, 40, a=4), tear(i, 1.1, -5, -13, 200), *bits(i + 1, 1.2, -5, -14, 380)], 2.4, 60, 2.4, beats=[0, 150])
@event('squadLost', 5)
def _(i): return bus([crack(i + 1, 3, 0, -1), boom(BIG, i + 5, 2.4, -3, 0, dec=6), boom(MID, i + 1, 1.6, 0, 0, 130, dec=8), crack(i + 6, -1, 130), boom(BIG, i + 2, 1.8, -12, -1, 0, dec=5, lp=220), layer(HARD, .1, .9, -9, -6, 135), tear(i + 2, 1.5, -7, -11, 260), *bits(i, 1.6, -4, -12, 420), layer(BUILD, 3.2, 1.6, -5, -13, 500, a=8)], 3, 60, 2.5, beats=[0, 130])
@event('sling.land', 5)
def _(i): return bus([crack(i + 3, 1, 0, -5), boom(MID, i + 4, 1.4, -5, 0, dec=11), layer(STONE, pick(ST, i), 1.2, -7, 1), boom(BIG, i, 1.2, -12, -2, dec=8, lp=240), layer(ROCKS, pick(RO, i), 1.2, -3, -9, 160, a=10)], 1.9, drive=2.3)
@event('sling.two', 5)
def _(i): return bus([crack(i, 0, 0, -4), boom(MID, i, 1.2, -4, -2, dec=12), layer(STONE, pick(ST, i), 1.1, -6, -1), crack(i + 4, 2, 90, -5), boom(BIG, i + 3, 1.8, -5, 0, 90, dec=7), layer(STONE, pick(ST, i + 1), 1.2, -10, 0, 90), boom(BIG, i + 6, 1.5, -12, -1, 90, dec=6, lp=220), layer(ROCKS, pick(RO, i + 1), 1.5, -4, -8, 260, a=12)], 2.4, 60, 2.5, beats=[0, 90])
@event('sling.many', 4)
def _(i): return bus([crack(i, 0, 0, -3), boom(MID, i + 2, 1, -3, -4, dec=14), crack(i + 3, 0, 70, -5), boom(MID, i + 6, 1.2, -5, -3, 70, dec=12), crack(i + 6, 3, 150, -7), boom(BIG, i + 1, 2.8, -7, 0, 150, dec=4), boom(LONG, i, 3, -12, 1, 150, dec=4, lp=260), layer(STONE, pick(ST, i), 1.4, -12, -1, 152), layer(SLIDE, .7 + i * 5, 2.8, -5, -7, 260, a=40, loose=True), layer(BOULD, pick([7.1, 11.8, 21.3, 27.8], i), 2.6, -5, -5, 420, a=20), layer(FOLEY, pick(FO, i), 1.2, -10, -9, 200, a=5)], 3.8, 80, 2.8, beats=[0, 70, 150])
@event('star.hit', 4)
def _(i): return bus([crack(i + 5, 1, 0, -6), boom(BIG, i + 7, 1.8, -5, 0, dec=8), layer(STONE, pick(ST, i + 2), 1.3, -9, 1), layer(HARD, .1, .8, -10, -5, 10), layer(ROCKS, pick(RO, i + 2), 1.4, -4, -8, 200, a=10)], 2.2, drive=2.4)
@event('star.fell', 3)
def _(i): return bus([boom(LONG, i + 1, 2.2, -10, 0, dec=7, lp=900), layer(STONE, pick(ST, i), 1.5, -12, 0), layer(BOULD, pick([.5, 7.1, 21.3], i), 2, -8, -7, 90, a=15)], 2.6, drive=1.9)
@event('slow.cut', 5)
def _(i): return bus([layer(GLASS, pick(GL, i), .5, -5, -5, 0, hp=300), layer(*pick(IC, i), .6, -2, -3, 70, hp=200), layer(GLASS, pick(GL, i + 3), .5, -8, -3, 130, hp=250), layer(*pick(IC, i + 1), .7, -5, -2, 180), crack(i, 1, 240, -2), layer(*pick(IC, i + 2), 1.6, -9, 1, 240), boom(MID, i + 2, 1.6, -5, -1, 240, dec=9), layer(PANE, 5.1, 2, -7, -6, 300, a=5), layer(GLASS, pick(GL, i + 5), 1.4, -10, -10, 520, a=5)], 2.8, drive=2.2, beats=[240])
@event('star.torn', 4)
def _(i): return bus([crack(i + 2, 2, 0, -6), boom(BIG, i + 2, 2.4, -6, 0, dec=5), layer(HARD, .1, 1, -11, 0, 4), boom(BIG, i + 8, 2, -9, -1, 190, dec=5), crack(i + 7, -2, 190, -5), layer(GIRD, pick(GO, i + 1), 2.3, -8, -4, 120, hp=110, a=15), layer(CRUSH, 4 + 5 * i, 2.4, -3, -9, 250, a=60, loose=True), layer(BOULD, pick([11.8, 27.8, 7.1, 21.3], i), 2.2, -6, -7, 500, a=20)], 3.3, 70, 2.6, beats=[0, 190])
@event('core.stand', 3)
def _(i): return bus([crack(i + 4, 2, 0, -4), boom(BIG, i + 4, 3, -5, 0, dec=4), boom(LONG, i + 1, 3.2, -8, 1, 30, dec=4), boom(MID, i + 7, 1.6, 0, -4, 60, dec=8), layer(SLIDE, 5 + 6 * i, 3, -2, -8, 150, a=120, loose=True)], 3.6, 80, 2.5)
@event('core.out', 4)
def _(i): return bus([crack(i, 4, 0, -4), crack(i + 5, 2, 6, -9), boom(BIG, i, 4, -5, 1, dec=2), boom(BIG, i + 5, 3.4, -12, 1, dec=3, lp=260), layer(HARD, .1, 1.2, -9, -2, 3), crack(i + 3, 0, 340, -6), boom(BIG, i + 2, 4, -4, 1, 340, dec=2), boom(LONG, i, 6, -7, 1, 340, dec=2), crack(i + 8, -4, 820, -8), boom(BIG, i + 7, 4, -9, 0, 820, dec=2), layer(GIRD, pick(GO, i), 3, -9, -4, 260, hp=110, a=20), layer(LONGC, 4 + 8 * i, 4.6, -5, -8, 600, a=200, loose=True), layer(SLIDE, 1 + 6 * i, 5, -7, -9, 1200, a=400, loose=True), *bits(i, 1.6, -7, -11, 900)], 6.8, 80, 3, beats=[0, 340, 820])
# --- weapons
def man(i, st, sec, big): return bus([crack(i, 0, 0, st), layer(*pick(GUN, i), sec, st, 0 if big else -3, dec=16), layer(*pick(THUD, i), sec * .7, st - 3, -3, dec=20), layer(CLOSE if i % 2 else SLAM, None, .3, -2 - i, -11, 60, a=2)], sec + .1, drive=2)
def ice(i, st, sec, thump): return bus([layer(*pick(IC, i), sec, st, 0, dec=14), layer(GLASS, pick(GL, i), sec * .6, st - 4, -5, 4, hp=250, dec=20), layer(*pick(THUD, i + 2), sec * .6, st - 3, thump, dec=30)], sec + .1, drive=1.8)
def rock(i, st, sec, big): return bus([layer(STONE, pick(ST, i), sec, st, 0, dec=14), crack(i + 2, -6, 0, st - 2, .1), layer(*pick(THUD, i + 4), sec * .7, st - 2, -1 if big else -5, dec=24)], sec + .1, drive=2)
for cls, st, sec, big in (('fast', 2, .28, 0), ('heavy', -6, .65, 1), ('far', -2, .5, 1), ('special', 0, .34, 0)):
    V[f'shot.man.{cls}'] = (4, lambda i, st=st, sec=sec, big=big: man(i, st, sec, big)); V[f'shot.slow.{cls}'] = (4, lambda i, st=st, sec=sec, big=big: ice(i, st - 1, sec, -2 if big else -6)); V[f'shot.fall.{cls}'] = (4, lambda i, st=st, sec=sec, big=big: rock(i, st, sec, big))
@event('screen', 3)
def _(i): return bus([layer(pick(SHEET, i), None, .5, -9, 0), layer(pick(SHEET, i + 2), None, .5, -12, 0, 90), layer(HARD, .1, .7, -4 - i, -4, 90), layer(CLOSE, None, .8, -5, -5, 92)], 1, drive=2)
# --- the rest of what breaks, pulls and throws
@event('slow.act', 3)
def _(i): return bus([layer(*pick(IC, i), 1.6, -7, 0), layer(*pick(IC, i + 1), 1.4, -12, 0), crack(i + 3, -4, 0, -3), boom(MID, i + 6, 1.4, -9, -1, dec=10), layer(PANE, 5.1, 1.6, -9, -9, 90, a=5)], 2, drive=2.1)
@event('sling.release', 3)
def _(i): return bus([boom(THUD, i, .9, -9, 0, dec=8), layer(*pick(GUN, i + 1), 1, -5, -2, dec=10), layer(CRUSH, 9 + 4 * i, 1, 0, -10, 40, a=60, loose=True)], 1.3, drive=1.9)
@event('star.in', 3)
def _(i): return bus([layer(HEAVY, pick([.02, 2.2, 3.9], i), 1.3, -10, 0), boom(LONG, i + 2, 2, -10, 0, dec=9, lp=700), layer(STONE, pick(ST, i + 1), 1.4, -12, 0), layer(GIRD, pick(GO, i + 4), 1.2, -9, -11, 180, a=30)], 2.4, drive=2)
@event('star.fling', 3)
def _(i): return bus([layer(GIRD, pick(GO, i + 2), .8, -5, -3, 0, a=10), crack(i + 1, 1, 60, -6), boom(BIG, i + 9, 2.6, -7, 0, 60, dec=5), layer(HARD, .1, .9, -9, -2, 62), layer(SLIDE, 8 + 5 * i, 2.4, -3, -9, 250, a=80, loose=True)], 3, drive=2.2)
@event('hook.on', 3)
def _(i): return bus([layer(HARD, .1, .7, -5, 0), layer(HARD, .1, .7, -9, 0, 95), layer(GIRD, pick(GO, i), 1.3, -5, -5, 130, a=8)], 1.6, drive=2)
@event('hook.off', 3)
def _(i): return bus([layer(SWEET, pick([.5, 2.1, 2.7], i), .8, -3, 0), layer(pick(SHEET, i + 3), None, .4, -7, -3, 60)], 1, drive=2)
@event('grip.low', 3)
def _(i): return bus([layer(GIRD, pick(GO, i + 3), 2.6, -10, 0, 0, a=8), layer(CRUSH, 12 + 3 * i, 2.4, -7, -4, 60, a=80, loose=True), layer(HARD, .1, .8, -12, 0, 90), boom(BIG, i + 1, 1.8, -12, -3, 90, dec=8, lp=400), layer(ROCKS, pick(RO, i), 1.2, -5, -11, 500, a=10)], 2.9, drive=2.3)
@event('winch.start', 2)
def _(i): return bus([layer(CLOSE, None, .4, -3, -5), layer(CLOSE, None, .4, -5, -6, 260), layer(CLOSE, None, .4, -6, -7, 600), layer(GIRD, pick(GO, i + 1), 2.6, -7, -1, 180, hp=120, a=60), layer(CRUSH, 7 + 6 * i, 2.6, -2, -6, 150, a=300, loose=True)], 3, drive=1.7)
@event('winch.stop', 2)
def _(i): return bus([layer(HEAVY, pick([.02, 3.9], i), .7, -7, 0, dec=20), layer(*pick(THUD, i), .4, -4, -3, dec=20)], 1, drive=1.9)
@event('flag.lost', 2)
def _(i): return bus([crack(i, 2, 0, -3), boom(BIG, i + 3, 2.6, -4, 0, dec=5), layer(HARD, .1, .9, -7, 0, 5), tear(i + 3, 1.8, -6, -7, 180), *bits(i + 2, 1.5, -4, -9, 350)], 3, 60, 2.5)
@event('lamp.on', 2)
def _(i): return bus([crack(i + 5, 0, 500, -7), boom(BIG, i + 6, 3.4, -7, 0, 500, dec=3), boom(LONG, i, 3.4, -10, 0, 500, dec=4, lp=500), layer(SLIDE, 12 + 4 * i, 4, -6, -9, 700, a=500, loose=True)], 4.8, drive=2.1)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); L = {}; total = 0
    for name, (n, f) in V.items():
        for i in range(n):
            q = f'{name}-{i}'
            if ONLY and ONLY not in q: continue
            x = f(i); p = f'{OUT}/{q}.ogg'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libopus', '-b:a', '72k', '-vbr', 'on', '-application', 'audio', p], input=x.astype(np.float32).tobytes(), check=True)
            if WAV: from scipy.io import wavfile; wavfile.write(f'{WAV}/s__{name}~{i}.wav', SR, x.astype(np.float32))
        L[name] = [n, round(len(x) / SR, 2)] if not ONLY or ONLY in name else None
    if not ONLY: open(ROOT + '/js/audio/samples.js', 'w').write('// Written by tools/sfx_build.py: event -> [variants, seconds]. Cut from real recordings; sources and licences in docs/credits.md.\nexport const SAMPLES = ' + json.dumps(L).replace('], ', '],\n  ').replace('{', '{\n  ').replace('}', '\n}') + ';\n'); json.dump(USED, open('/tmp/snd/used.json', 'w'), indent=0)
    S = [os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)]; print(len(S), 'files', sum(S) // 1024, 'kB', round(sum(n * len(f(0)) / SR for n, f in V.values())) if not ONLY else '', 'seconds')
