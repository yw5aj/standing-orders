# Real-touch browser checks for the UI. One headless Chrome, closed at the end. Usage: see tools/ui_check.py
import sys; sys.dont_write_bytecode = True
import http.server, socketserver, threading, functools, os, subprocess, time, sys
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
H.extensions_map = {**H.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json'}
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
def serve(root=ROOT, port=0):
    s = S(('127.0.0.1', port), functools.partial(H, directory=root)); threading.Thread(target=s.serve_forever, daemon=True).start(); return s
def wait_turn(limit=600):
    if os.environ.get('NOWAIT'): return # other people's browsers are running for long: share the machine
    t = time.time()
    while time.time() - t < limit:
        if not subprocess.run(['pgrep', '-f', 'google-chrome|chrome/chrome|chrome-headless'], capture_output=True).stdout: return
        time.sleep(3)
    print('another Chrome is still running; going ahead', file=sys.stderr)
@contextmanager
def chrome():
    wait_turn()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        try: yield b
        finally: b.close()
class Phone:
    def __init__(self, browser, base, w=915, h=412, lang='zh-CN', touch=True, dpr=1.5, store=None):
        self.ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=touch, is_mobile=touch, locale=lang)
        self.p = self.ctx.new_page(); self.base = base; self.errors = []; self.w, self.h = w, h
        self.p.on('console', lambda m: self.errors.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'requestFullscreen' not in m.text and 'GL Driver' not in m.text else None); self.p.on('pageerror', lambda e: self.errors.append('PAGE: ' + str(e)))
        self.cdp = self.ctx.new_cdp_session(self.p)
        if store: self.p.add_init_script('for(const [k,v] of Object.entries(%s)) if(!localStorage.getItem(k)) localStorage.setItem(k,JSON.stringify(v))' % __import__('json').dumps(store))
    def go(self, q='', wait='window.__so && window.__soUp'):
        self.p.goto(self.base + '/' + q + (('&' if '?' in q else '?') + 'skin=' + os.environ['SKIN'] if os.environ.get('SKIN') else '')); self.p.wait_for_function(wait, timeout=240000)
    def js(self, s, *a): return self.p.evaluate(s, *a)
    def t(self, kind, pts): self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    def tap(self, x, y, ms=40): self.t('touchStart', [(x, y)]); self.p.wait_for_timeout(ms); self.t('touchEnd', [])
    def drag(self, pts, hold=False, ms=12, steps=8, shot=None):
        self.t('touchStart', [pts[0]])
        for a, b in zip(pts, pts[1:]):
            for i in range(1, steps + 1): self.t('touchMove', [(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)]); self.p.wait_for_timeout(ms)
        if shot: self.p.wait_for_timeout(200); self.shot(shot)
        if not hold: self.t('touchEnd', [])
    def cancel(self): self.t('touchCancel', [])
    def box(self, sel):
        r = self.js('s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width,r.height]}', sel); return r
    def tap_el(self, sel): r = self.box(sel); assert r, sel; self.tap(r[0], r[1])
    def wait(self, ms): self.p.wait_for_timeout(ms)
    def shot(self, name): self.p.screenshot(path=os.environ.get('SHOTS', '/tmp/uiq/s') + '/' + name + '.png')
    def close(self): self.ctx.close()
