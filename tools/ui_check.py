# python3 tools/ui_check.py [fake|real]  - plays every control with real touch events and checks what reached the sim. Pictures go to $SHOTS or /tmp/uishots.
import sys, os, json; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui_harness import *
mode = sys.argv[1] if len(sys.argv) > 1 else 'fake'; Q = '&fake=sim,bot,story' if mode == 'fake' else ''
bad = []; n = 0
def ok(c, what):
    global n; n += 1
    if not c: bad.append(what)
    print(('ok   ' if c else 'FAIL ') + what, flush=True)
prog = lambda **k: {'so.progress': {'started': True, 'done': {}, 'learned': {}, 'matches': 1, 'setup': {'me': k.get('me', 'ebb'), 'foe': k.get('foe', 'wane'), 'level': 1}, 'choices': {}}, 'so.settings': {'hints': k.get('hints', False), 'music': 0, 'sfx': 0, 'lefty': k.get('lefty', False)}}
LOG = "window.__so.app.session.log.map(x=>x[1])"
SMALL = """()=>{const out=[];for(const b of document.querySelectorAll('#hud button,#screen button,#hud .mini')){const r=b.getBoundingClientRect(),c=getComputedStyle(b);if(!r.width||c.visibility==='hidden')continue;
 if(r.width<43.5||r.height<43.5)out.push(b.className+' '+Math.round(r.width)+'x'+Math.round(r.height));
 const W=innerWidth,H=innerHeight;if(r.left<31||r.right>W-31)if(!b.closest('.list'))out.push('edge '+b.className+' '+Math.round(r.left)+'..'+Math.round(r.right));if(r.bottom>H+1||r.top<-1)if(!b.closest('.list'))out.push('off '+b.className);}
 return out}"""
CLIP = """()=>{const out=[];for(const e of document.querySelectorAll('#hud .lb,#hud b,#hud .desc,#hud .what,#hud .cost,#hud .tag,#screen button,#screen p,#screen h1')){if(!e.offsetWidth||getComputedStyle(e).visibility==='hidden')continue;if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&e.clientWidth)out.push((e.className||e.tagName)+': '+e.textContent.slice(0,40)+' '+e.scrollWidth+'>'+e.clientWidth);}
 return out}"""
OVER = """()=>{const q=[...document.querySelectorAll('.res,.time,.pausebtn,.mini,.sq,.st,.plus,.ab,.retreat,.lane,.slow,.buildb,.tideb,.flagb,.sixbox')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!=='hidden').map(e=>[e.className,e.getBoundingClientRect()]);const o=[];for(let i=0;i<q.length;i++)for(let j=0;j<i;j++){const a=q[i][1],b=q[j][1];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)o.push(q[i][0]+' x '+q[j][0])}return o}"""
sv = serve(); base = f'http://127.0.0.1:{sv.server_port}'
with chrome() as b:
    # ---- gestures on the reference phone
    P = Phone(b, base, store=prog()); P.go('?skirmish=ebb,wane,1&seed=5' + (Q + ',render' if Q else '&fake=render'), 'window.__so&&window.__so.app.session&&window.__so.app.hud'); P.wait(2500)
    print(P.js('window.__so.status')); last = lambda: (P.js(LOG) or [None])[-1]; count = lambda: len(P.js(LOG)); sq = lambda: P.box('.row:not(.none) .sq')
    P.js("(()=>{const a=window.__so.app,o=a.end.bind(a);a.end=()=>{console.error('END '+new Error().stack);o()}})()"); a = sq(); P.drag([(a[0], a[1]), (520, 210)]); P.wait(120); c = last(); ok(c and c['type'] == 'move' and c['mode'] == 'attack' and len(c['path']) == 1, 'straight drag = one-leg attack ' + json.dumps(c)[:120])
    ok(P.box('.undo')[2] > 40, 'undo is offered'); u = P.box('.undo'); P.tap(u[0], u[1]); P.wait(150); ok(not P.js("window.__so.app.session.undo"), 'undo within a second')
    P.wait(300); P.drag([(a[0], a[1]), (260, 330), (420, 350), (560, 190)], shot='curve'); P.wait(120); c = last(); ok(c['type'] == 'move' and len(c['path']) >= 3, 'curved drag = flank with way points ' + str(len(c.get('path', []))))
    k = count(); P.drag([(a[0], a[1]), (300, 200), (a[0] + 4, a[1] + 60)]); P.wait(80); ok(count() == k, 'dropping back on the column cancels')
    P.drag([(a[0], a[1]), (400, 200)], hold=True); P.cancel(); P.wait(80); ok(count() == k and not P.js('!!window.__so.app.input.aim'), 'touchcancel sends nothing and clears the arrow')
    P.t('touchStart', [(a[0], a[1])]); P.t('touchMove', [(400, 200)]); P.t('touchStart', [(400, 200), (600, 250)]); P.t('touchMove', [(420, 220), (610, 260)]); P.t('touchEnd', []); P.wait(80); ok(count() == k, 'a second finger while aiming calls it off')
    P.tap(a[0], a[1]); P.wait(80); P.tap(480, 230); P.wait(100); ok(last()['type'] == 'move' and count() == k + 1, 'tap emblem, tap ground = move')
    m = P.box('.mini'); P.drag([(a[0], a[1]), (400, 150), (m[0], m[1])], shot='tomini'); P.wait(100); e = last(); ok(e['type'] == 'move' and abs(e['path'][-1]['x'] - 48 * 256) < 3 * 256, 'drag to the minimap sends the squad to that place')
    k = count(); P.tap_el('.retreat'); P.wait(100); ok(last()['type'] == 'retreat', 'retreat button')
    P.tap_el('.row:not(.none) .st'); P.wait(100); ok(last()['type'] == 'stance', 'stance chip')
    P.js('for(let i=0;i<3;i++)document.querySelectorAll(".lane")[1].dataset.x=1'); P.tap(*P.box('.lane:nth-child(2)')[:2]); P.wait(100); ok(last()['type'] == 'priority' and last()['lane'] == 'expand', 'income switch is one tap')
    x0 = P.js('window.__so.app.r.camera.x'); P.drag([(600, 200), (400, 200)]); P.wait(80); ok(P.js('window.__so.app.r.camera.x') > x0 + 200, 'dragging the ground pans')
    z0 = P.js('window.__so.app.r.camera.zoom'); P.t('touchStart', [(400, 200)]); P.t('touchStart', [(400, 200), (500, 200)]); [P.t('touchMove', [(400 - i * 8, 200), (500 + i * 8, 200)]) for i in range(1, 8)]; P.t('touchEnd', []); P.wait(80); ok(P.js('window.__so.app.r.camera.zoom') > z0 * 1.2, 'pinch zooms')
    P.js('window.__so.app.r.camera.zoom=1'); 
    f = P.box('[data-slot=scout]'); k = count(); P.drag([(f[0], f[1]), (500, 200), (f[0], f[1])]); P.wait(80); ok(count() == k, 'ability dropped back on the pad cancels'); P.drag([(f[0], f[1]), (500, 200)]); P.wait(80); ok(last()['type'] == 'scout', 'ability dragged out fires where it is let go')
    P.tap_el('.slow'); P.wait(400); ok(P.js('window.__so.app.session.slow'), 'slow motion'); P.tap_el('.slow'); P.wait(200)
    P.tap_el('.pausebtn'); P.wait(200); P.shot('pause'); t0 = P.js('window.__so.app.session.view.tick'); P.wait(500); ok(P.js('window.__so.app.session.view.tick') == t0 and P.js("window.__so.app.session.issue({type:'priority',lane:'army'}).reason") == 'paused', 'pause stops time and orders'); P.tap_el('.pan .go'); P.wait(300); ok(P.js('!window.__so.app.session.paused'), 'resume')
    P.js("(()=>{const s=window.__so.app.session;if(s.data.fake)s.game.st.slice(0,2).forEach(c=>c.hp=1e9);while(s.view.tick<3700&&!s.over())s.tick()})()"); P.wait(500)
    f = P.box('[data-slot=strike]'); P.drag([(f[0], f[1]), (520, 200)], hold=True); P.wait(250); P.shot('strike_aim'); P.t('touchEnd', []); P.wait(200); ok(last()['type'] == 'strike', 'strike'); P.wait(2500); P.shot('strike_count'); ok(P.js("window.__so.app.session.view.me.strike&&true"), 'strike state')
    print('\n'.join(e for e in P.errors if 'GPU stall' not in e and '404' not in e and 'not available' not in e)); ok(not [e for e in P.errors if e.startswith('PAGE') or '[so] frame' in e], 'no script errors'); P.close()
    # ---- layouts
    for (w, h) in [(915, 412), (800, 360), (740, 360), (1366, 768)]:
        for lang in ['zh-CN', 'en-US']:
            L = lang[:2]; P = Phone(b, base, w, h, lang, touch=w < 1000, dpr=1.5 if w < 1000 else 1, store=prog(me='ebb')); tag = f'{w}_{L}_'
            P.go('?title' + Q); P.wait(300); P.shot(tag + 'title')
            for scr, arg in [('setup', ''), ('options', "'title'"), ('campaign', '')]:
                P.js(f"window.__so.app.screens.show('{scr}',{arg or 'undefined'})"); P.wait(150); P.shot(tag + scr); r = P.js(SMALL) + P.js(CLIP); ok(not r, f'{tag}{scr} {r}')
            P.js("window.__so.app.startSkirmish()"); P.p.wait_for_function('window.__so.app.session&&window.__so.app.hud'); P.wait(2000); (P.tap_el if w < 1000 else P.p.click)('.row:not(.none) .sq'); P.wait(300); P.shot(tag + 'hud'); r = P.js(SMALL) + P.js(CLIP) + P.js(OVER); ok(not r, f'{tag}hud {r}')
            P.js("window.__so.app.hud.toggleDrawer(true,'squads')"); P.wait(250); P.shot(tag + 'drawer'); r = P.js(SMALL) + P.js(CLIP); ok(not r, f'{tag}drawer {r}')
            P.js("window.__so.app.hud.toggleDrawer(true,'tech')"); P.wait(250); P.shot(tag + 'tech'); r = P.js(SMALL) + P.js(CLIP); ok(not r, f'{tag}tech {r}')
            P.js("window.__so.app.hud.toggleDrawer(false)"); P.js("(()=>{const a=window.__so.app;a.rec.events.push({tick:900,key:'minersKilledBy',side:1,w:1.2});const s=a.session;while(s.view.tick<2400&&!s.over())s.tick();s.view.result={winner:s.me};a.finish()})()"); P.wait(400); P.shot(tag + 'result'); r = P.js(SMALL) + P.js(CLIP); ok(not r, f'{tag}result {r}'); m = P.js("import('./js/ui/i18n.js').then(m=>[...m.missing])"); ok(not [x for x in m if ':unit' not in x or mode != 'fake'], f'{tag}no missing text {m}'); P.close()
print(f'{n - len(bad)}/{n} passed'); [print('FAIL', x) for x in bad]; sys.exit(bool(bad))
