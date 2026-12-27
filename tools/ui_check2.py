# python3 tools/ui_check2.py  - portrait, first run into a mission (stubbed), hotkeys, language switch in a match, offline and update safety on a built copy.
import sys, os, json, shutil, tempfile, subprocess; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui_harness import *
bad = []; n = 0
def ok(c, what):
    global n; n += 1
    if not c: bad.append(what)
    print(('ok   ' if c else 'FAIL ') + what, flush=True)
seen = {'so.progress': {'started': True, 'done': {}, 'learned': {}, 'matches': 1, 'setup': {'me': 'ebb', 'foe': 'wane', 'level': 1}, 'choices': {}}, 'so.settings': {'hints': False, 'music': 0, 'sfx': 0}}
LOG = "window.__so.app.session.log.map(x=>x[1])"; PLAY = 'window.__so&&window.__so.app.session&&window.__so.app.hud'
STORY = """export const missions=[{id:'m1',map:'narrows',simple:true,title:'story.m1.title',line:'story.m1.line',players:[{faction:'ebb',controller:'human'},{faction:'wane',controller:'bot',passive:true}],options:{tech:false,units5:false,strike:false,endgame:false},
start:{squads:[{p:0,unit:'warden',stance:'hold',x:15*256,y:24*256},{p:0,unit:'caller',stance:'hold',x:14*256,y:29*256},{p:1,unit:'hulk',stance:'hold',x:22*256,y:27*256,n:3}]},goals:[{id:'g',key:'story.m1.goal',if:{wiped:1}}],win:{wiped:1},triggers:[{id:'a',if:{at:20},do:{say:'story.m1.hello',who:'min'}}]},{id:'m2',map:'narrows',title:'story.m2.title',line:'story.m2.line',players:[{faction:'ebb',controller:'human'},{faction:'wane',controller:'bot'}]}];
export const i18n={zh:{story:{who:{min:'闵沅'},m1:{title:'开闸',line:'逆着火河上去，夺下闸门。',goal:'清掉前队',hello:'他们下来了。先打这一队。'},m2:{title:'一捧海',line:'换你守堰。'}}},en:{story:{who:{min:'Yuan'},m1:{title:'Open the Gate',line:'Go up the river and take the gate.',goal:'Clear the vanguard',hello:'They are coming down. Take this squad first.'},m2:{title:'A Palmful of Sea',line:'Now you hold the dam.'}}}};"""
sv = serve(); base = f'http://127.0.0.1:{sv.server_port}'
clean = lambda P: [e for e in P.errors if 'GPU stall' not in e and '404' not in e and 'not available' not in e]
with chrome() as b:
    # portrait: the stage turns itself, touches still land
    P = Phone(b, base, 412, 915, store=seen); P.go('?skirmish=ebb,wane,1&seed=5&fake=render', PLAY); P.wait(200); P.shot('portrait'); a = P.box('.row:not(.none) .sq'); s = lambda x, y: (412 - y, x)
    P.drag([(a[0], a[1]), s(520, 200)]); P.wait(150); c = P.js(LOG)[-1]; ok(c['type'] == 'move' and c['path'][-1]['x'] > 4500, 'portrait: drag works on the turned stage ' + json.dumps(c['path'])); P.js("document.querySelector('#rot button').click()"); P.wait(100); ok(P.js("document.querySelector('#rot').hidden"), 'rotate hint can be put away'); P.close()
    # first run
    for lang in ['zh-CN', 'en-US']:
        P = Phone(b, base, lang=lang); P.p.route('**/js/story/index.js', lambda r: r.fulfill(body=STORY, content_type='text/javascript')); P.go(''); P.wait(600); ok(P.js("window.__so.app.screens.cur") == 'title', 'first run shows the title'); P.tap_el('.menu .hot'); P.p.wait_for_function(PLAY); P.wait(1000); P.p.wait_for_function("!document.querySelector('.radio').hidden||!document.querySelector('.hint').hidden", timeout=20000); seenhint = bool(P.p.wait_for_function("!document.querySelector('.hint').hidden", timeout=20000)); P.shot('first_' + lang[:2]); ok(P.js("window.__so.app.session.cfg.mission.id") == 'm1', 'its first button opens mission 1'); ok(seenhint, 'first hint shows once the radio is quiet')
        vis = P.js("[...document.querySelectorAll('#hud button')].filter(b=>b.offsetWidth&&getComputedStyle(b).visibility!=='hidden').map(b=>b.className)"); print('  visible buttons:', len(vis), vis)
        for _ in range(3): # drag at the enemy until it is gone
            P.js("(()=>{const a=window.__so.app,f=a.session&&a.session.view.squads.find(q=>q.owner===1);if(f)a.camTo(f)})()"); P.wait(400); f = P.js("(()=>{const a=window.__so.app,f=a.session&&a.session.view.squads.find(q=>q.owner===1);return f&&a.r.worldToScreen(f.x,f.y)})()")
            if not f: break
            for i in [1, 2]:
                r = P.box(f'.row:nth-child({i}) .sq'); P.drag([(r[0], r[1]), (f['x'], f['y'])], shot='first_drag_' + lang[:2] if i == 1 else None); P.wait(100)
            P.js("(()=>{const s=window.__so.app.session;if(!s)return;const t=s.view.tick+500;while(s.view.tick<t&&!s.over())s.tick()})()"); P.wait(300)
            if P.js('!window.__so.app.session||window.__so.app.session.over()'): break
        P.p.wait_for_function("window.__so.app.screens.cur==='result'", timeout=30000); P.wait(300); P.shot('first_result_' + lang[:2]); ok(P.js("!!window.__so.progress.done.m1"), 'mission 1 won by dragging, next one is offered'); P.js("window.__so.app.screens.show('campaign')"); P.wait(200); P.shot('campaign_' + lang[:2]); P.js("window.__so.app.toTitle()"); P.wait(200); P.shot('title_story_' + lang[:2]); print('  ', clean(P)[:5]); P.close()
    # desktop keys, live language switch
    P = Phone(b, base, 1366, 768, 'en-US', touch=False, dpr=1, store=seen); P.go('?skirmish=wane,chord,1&seed=5&fake=render', PLAY); P.wait(500); K = P.p.keyboard
    K.press('1'); P.p.mouse.click(700, 400, button='right'); P.wait(100); ok(P.js(LOG)[-1]['type'] == 'move', 'key 1 + right click = attack-move'); K.press('x'); P.wait(100); ok(P.js(LOG)[-1]['type'] == 'retreat', 'X = retreat'); K.press('7'); P.wait(80); ok(P.js(LOG)[-1].get('lane') == 'expand', '7 = expand'); K.press('Space'); P.wait(200); ok(P.js('window.__so.app.session.slow'), 'Space = slow'); K.press('Space'); K.press('b'); P.wait(100); ok(P.js('window.__so.app.hud.drawerOpen'), 'B = drawer'); K.press('b'); K.press('c'); P.p.mouse.click(700, 300); P.wait(100); ok(P.js(LOG)[-1]['type'] == 'scout', 'C + click = scout'); K.press('Escape'); P.wait(100); ok(P.js('window.__so.app.session.paused'), 'Esc = pause')
    t = P.js('window.__so.app.session.view.tick'); P.js("window.__so.app.setLang('zh')"); P.p.click('.pan .go'); P.wait(300); ok(P.js("document.querySelector('.retreat .lb').textContent") == '撤退' and P.js('window.__so.app.session.view.tick') >= t, 'language switches inside a match'); print('  ', clean(P)[:5]); P.close()
    # offline + update on a built copy
    d = tempfile.mkdtemp(); 
    for x in ['index.html', 'sw.js', 'manifest.webmanifest', 'css', 'icons', 'js', 'vendor', 'tools']: (shutil.copytree if os.path.isdir(ROOT + '/' + x) else shutil.copy)(ROOT + '/' + x, d + '/' + x)
    build = lambda: subprocess.run(['node', d + '/tools/build-sw.mjs'], capture_output=True, text=True, check=True).stdout.strip(); print('  ', build()); s2 = serve(d); B2 = f'http://127.0.0.1:{s2.server_port}'
    P = Phone(b, B2, store=seen); P.go('?sw&title'); P.p.wait_for_function("navigator.serviceWorker.ready.then(()=>navigator.serviceWorker.controller&&true)", timeout=60000); P.p.wait_for_function('window.__so.app.offlineReady', timeout=20000); v1 = P.js("import('./js/ui/version.js').then(m=>m.VERSION)"); P.shot('offline_ready')
    port = s2.server_port; s2.shutdown(); s2.server_close(); P.errors.clear(); P.go('?sw&skirmish=ebb,wane,1', PLAY); P.wait(1500); P.shot('offline_play'); ok(P.js('window.__so.app.session.view.tick') > 3 and P.js('window.__so.status.render') == 'real', 'server gone: reload and play a match from the cache')
    # a half-finished deploy: one file changed, list not matching
    s2 = serve(d, port); open(d + '/js/ui/theme.js', 'a').write('\n// changed\n'); build(); open(d + '/js/ui/geom.js', 'a').write('\n// half deployed\n'); P.go('?sw&title'); P.js("navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>0)"); P.wait(4000); ok(P.js("import('./js/ui/version.js').then(m=>m.VERSION)") == v1 and not P.js('!!window.__so.app.updateReady'), 'half-finished deploy is refused, old release stays whole')
    v2 = build().split()[0]; P.js("navigator.serviceWorker.getRegistration().then(r=>r.update())"); P.p.wait_for_function('window.__so.app.updateReady', timeout=30000); P.wait(200); P.shot('update'); ok(P.js("import('./js/ui/version.js').then(m=>m.VERSION)") == v1, 'new release waits, page still runs the old one'); P.tap_el('.foot .u'); P.wait(3000); P.p.wait_for_function('window.__so&&window.__soUp', timeout=30000); ok(P.js("import('./js/ui/version.js').then(m=>m.VERSION)") == v2, 'one tap moves to the new release'); ok(P.js("caches.keys().then(k=>k.length)") == 1, 'old cache is gone'); P.close(); s2.shutdown(); shutil.rmtree(d)
print(f'{n - len(bad)}/{n} passed'); [print('FAIL', x) for x in bad]; sys.exit(bool(bad))
