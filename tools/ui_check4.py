# python3 tools/ui_check4.py [zh|en]  - every real mission: list, all cards, first minutes of play with its radio; at 915x412 (zh) and 800x360 (en). Also the words of the old world.
import sys, os, re; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util
from ui_harness import *
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ui_check3.py')).read(); HIT = src.split('HIT = """')[1].split('"""')[0]; TICK = "n=>{const s=window.__so.app.session;for(let i=0;i<n&&s&&!s.over();i++)s.tick()}"
bad = []; n = 0
def ok(c, what):
    global n; n += 1
    if not c: bad.append(what); print('FAIL ' + what, flush=True)
FIT = """()=>{const r=document.querySelector('.cards .box').getBoundingClientRect(),c=document.querySelector('.cards .cap').getBoundingClientRect();return r.top>Math.max(44,c.height?c.bottom+4:0)}"""
CLIP = """()=>[...document.querySelectorAll('.goals div,.radio,.mis b,.mis p,.menu button')].filter(e=>e.offsetWidth&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+3)).map(e=>e.className+':'+e.textContent.slice(0,50))"""
st = lambda k: {'so.progress': {'started': True, 'done': {f'm{i}': 1 for i in range(1, 9)}, 'learned': {}, 'matches': 9, 'setup': {'me': 'ebb', 'foe': 'wane', 'level': 1}, 'choices': {}}, 'so.settings': {'hints': True, 'music': 0, 'sfx': 0}}
sv = serve(); base = f'http://127.0.0.1:{sv.server_port}'
with chrome() as b:
    for (w, h, lang) in [(915, 412, 'zh-CN'), (800, 360, 'en-US')]:
        L = lang[:2]
        if len(sys.argv) > 1 and sys.argv[1] != L: continue
        P = Phone(b, base, w, h, lang=lang, store=st(0)); P.go('?title&fake=render'); P.wait(300); N = P.js('window.__so.app.missions().length'); ok(N == 9, f'nine missions, found {N}'); print('missions', N)
        P.js("window.__so.app.screens.show('campaign')"); P.wait(300); P.shot(f'm_{L}_list'); ok(not P.js(CLIP), f'{L} list {P.js(CLIP)}'); ok(P.js("(()=>{const l=document.querySelector('.list');return l.scrollHeight<=l.clientHeight+2})()"), f'{L} nine missions fit without scrolling')
        for i in range(N):
            m = P.js('i=>window.__so.app.missions()[i].id', i)
            for kind in ['open', 'close']:
                k = P.js("([i,k])=>{const a=window.__so.app,m=a.missions()[i],c=a.cardsOf(m,k);window.cardsN=c.length;if(c.length)a.screens.show('cards',{cards:c,m,then(){}});return c.length}", [i, kind]); ok(k >= 1, f'{L} {m} has {kind} cards')
                for j in range(k):
                    P.wait(90); ok(P.js(FIT), f"{L} {m} {kind}{j + 1} fits: {P.js('document.querySelector(`.say`).textContent')[:60]}")
                    if j == 0: P.wait(700); P.shot(f'm_{L}_{m}_{kind}')
                    P.wait(270); P.tap(w / 2, h / 3)
            P.js("i=>{const a=window.__so.app,m=a.missions()[i];a.start({mission:m,level:1,carry:{}})}", i); P.p.wait_for_function("id=>window.__so.app.session&&window.__so.app.session.cfg.mission.id===id&&window.__so.app.hud", arg=m, timeout=60000); hits = set()
            for step in range(9):
                P.js(TICK, 60 if step < 3 else 160); P.js("()=>{const a=window.__so.app;a.radioUntil=1;}"); P.wait(260); hits |= set(P.js(HIT)); c = P.js(CLIP); ok(not c, f'{L} {m} clipped {c}')
                if step in (1, 6): P.shot(f'm_{L}_{m}_play{step}')
                if P.js('!window.__so.app.session||window.__so.app.session.over()'): break
            if m in ('m6',): ok(P.js("!document.querySelector('.res').offsetWidth||document.querySelector('.res').style.visibility==='hidden'"), f'{L} {m} peace: no money'); P.js('()=>window.__so.app.alerts.cur') and ok(False, f'{L} {m} peace: no alerts')
            if P.js('window.__so.app.session&&window.__so.app.session.view.tide.live===false'): ok(P.js("getComputedStyle(document.querySelector('.tt')).display==='none'"), f'{L} {m} no tide clock')
            ok(not hits, f'{L} {m} radio over controls {hits}')
        for i in range(N): # result heading: the mission's own line, and none after the last
            P.js("i=>{const a=window.__so.app,m=a.missions()[i];a.audio=null;a.start({mission:m,level:1,carry:{}})}", i); P.p.wait_for_function("i=>window.__so.app.session&&window.__so.app.session.cfg.mission===window.__so.app.missions()[i]&&!window.__so.app.starting", arg=i, timeout=60000)
            P.js("()=>{const a=window.__so.app,s=a.session;window.cues=[];a.audio=new Proxy({},{get:(_,n)=>n==='cue'?k=>window.cues.push(k):()=>{}});s.view.result={winner:s.me};a.finish()}"); P.wait(150); ok(P.js("window.cues.length") == 1, f'{L} card {i + 1} cues the audio'); P.wait(200); P.tap_el('.skip'); P.wait(300); cur = P.js("window.__so.app.screens.cur"); P.js("()=>{window.__so.app.audio=null}")
            if i == N - 1: ok(cur == 'title', f'{L} after the last mission: the title, {cur}')
            else: hd = P.js("document.querySelector('.epi h1').textContent"); ok(cur == 'result' and hd == P.js("i=>{const a=window.__so.app;return a.mText(a.missions()[i],'won')}", i), f'{L} result {i + 1}: {hd}'); i in (0, 5, 6) and P.shot(f'm_{L}_res{i + 1}'); c = P.js("()=>[...document.querySelectorAll('.epi h1,.epi button')].filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().bottom>innerHeight).map(e=>e.textContent)"); ok(not c, f'{L} result {i + 1} fits {c}')
        miss = P.js("import('./js/ui/i18n.js').then(m=>[...m.missing])"); ok(not miss, f'{L} missing text {miss}'); e = [x for x in P.errors if x.startswith('PAGE') or '[so]' in x and 'not available' not in x]; ok(not e, f'{L} errors {e[:3]}')
        old = P.js("""l=>import('./js/ui/i18n.js').then(m=>[...m.dict[l]].filter(([k,v])=>l==='zh'?/[潮冰]|矿|中继|天击|[^薪]水(?!平|手)/.test(' '+v)&&!/^(story|faction|unitd?|abilityd?|techd?)\\./.test(k):/\\b(ice|icy|water|tide|miners?|wells?)\\b/i.test(v)&&!/^(story|faction|unitd?|abilityd?|techd?)\\./.test(k)).map(x=>x.join('=')))""", L); ok(not old, f'{L} words of the old world {old}'); P.close()
print(f'{n - len(bad)}/{n} passed'); [print('FAIL', x) for x in bad]; sys.exit(bool(bad))
