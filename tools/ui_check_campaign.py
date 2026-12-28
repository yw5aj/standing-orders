# python3 tools/ui_check_campaign.py [part ...]  - the campaign's screens, on a page of their own, with real touches. Parts: cards sign record end choice hud. Pictures in $SHOTS.
import sys, os; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui_harness import *
bad = []; n = 0; want = sys.argv[1:] or ['cards', 'sign', 'record', 'end', 'choice', 'hud']
def ok(c, what):
    global n; n += 1
    if not c: bad.append(what)
    print(('ok   ' if c else 'FAIL ') + what, flush=True)
FIT = "()=>{const W=innerWidth,H=innerHeight;return [...document.querySelectorAll('#screen p,#screen b,#screen span,#screen h1,#screen i,#screen button,.cm-sheet,#hud *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&!e.closest('[hidden],.cm-log')&&(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)}).map(e=>e.className+':'+e.textContent.slice(0,20))}"
sv = serve(); base = f'http://127.0.0.1:{sv.server_port}'
with chrome() as b:
    for lang, w, hh in [('zh', 740, 360), ('en', 740, 360), ('zh', 915, 412)]:
        g = f'{lang}{w}'; P = Phone(b, base, w, hh, dpr=1.5); P.go('tools/campaign.html?lang=' + lang, 'window.ready'); P.wait(200)
        if 'cards' in want and not (lang == 'en' and w > 800):
            for m in (1, 3, 6, 8, 9):
                P.js(f"()=>{{T.done=0;T.progress.flags={{signed:{int(m > 3)}}};T.S.show('cards',{{cards:T.M[{m - 1}].open,m:T.M[{m - 1}],then:()=>T.done=1}})}}"); k = P.js(f'T.M[{m - 1}].open.filter(c=>!c.if).length')
                for i in range(k):
                    P.wait(1500 if i == 0 or 'table' in str(P.js("document.querySelector('.cm-box').className")) else 700); kind = P.js("document.querySelector('.cm-box').className.split(' ')[1]")
                    if i == 0: P.wait(1500)
                    P.shot(f'{g}_m{m}_{i}_{kind}'); f = P.js(FIT); ok(not f, f'{g} m{m} card {i} {kind} fits {f}')
                    if i < k - 1: P.tap(w * .5, hh - 14)
        if 'sign' in want and w == 740:
            P.js("()=>{T.done=0;T.progress.flags={};delete T.progress.sign;T.S.show('cards',{cards:[{kind:'ledger',page:'m3',sign:true}],m:T.M[2],then:()=>T.done=1})}"); P.wait(500); P.tap(w * .5, hh * .5); P.wait(400); P.tap(w - 58, hh - 28); P.wait(400); ok(P.js("T.done===0&&!!document.querySelector('.cm-sign')"), 'no way past the page without a signature')
            x, y, _, _ = P.box('.cm-sign'); P.t('touchStart', [(x, y)]); P.wait(500); P.t('touchMove', [(x + 4, y + 12)]); P.t('touchEnd', []); P.wait(200); d = P.js("document.querySelector('.sg').getAttribute('d').length"); P.shot(g + '_sign_half'); P.wait(300); ok(d > 20 and d == P.js("document.querySelector('.sg').getAttribute('d').length"), 'lifted: the line waits where it stopped'); P.t('touchStart', [(x, y)]); P.wait(2200); P.t('touchEnd', []); P.wait(300); P.shot(g + '_signed'); ok(P.js('T.progress.flags.signed===1&&T.progress.sign.length===41'), 'signed'); P.wait(1500); ok(P.js('T.done===1'), 'and goes on by itself')
            line = P.js("(()=>{T.S.show('cards',{cards:[{kind:'ledger',page:'m9'}],m:T.M[8],then(){}});return document.querySelector('.sg').getAttribute('d')})()"); ok(len(line) > 200, 'the same line on the last page'); P.wait(500); P.shot(g + '_m9_page'); P.tap(w * .62, hh * .5); P.wait(600); P.shot(g + '_zoom'); ok(P.js("!!document.querySelector('.zoom')"), 'a tap brings the page closer'); P.tap(w * .6, hh * .5); P.wait(500); ok(P.js("!document.querySelector('.zoom')"), 'a second one puts it back')
            P.js("()=>{T.done=0;T.S.show('cards',{cards:[{text:'story.m1.open1'},{text:'story.m1.open3',scene:'outpost'}],m:T.M[0],then:()=>T.done=1})}"); P.wait(500); P.drag([(500, 180), (360, 184)]); P.wait(500); ok(P.js("document.querySelectorAll('.dots .on').length") == 2, 'swipe on'); P.drag([(300, 180), (460, 184)]); P.wait(500); ok(P.js("document.querySelectorAll('.dots .on').length") == 1, 'swipe back')
        if 'record' in want:
            P.js("()=>{T.progress.flags.signed=1;T.S.show('epilogue',{won:true,mission:T.M[3]})}"); P.wait(1700); P.shot(g + '_epi4'); f = P.js(FIT); ok(not f, f'{g} epilogue fits {f}'); P.js("T.S.show('epilogue',{won:false,mission:T.M[4]})"); P.wait(500); P.shot(g + '_epi_lost')
            P.js("()=>{T.done=0;T.S.show('recordScreen',{then:()=>T.done=1})}"); P.wait(900); P.shot(g + '_record'); P.tap_el('.cm-none'); P.wait(500); P.shot(g + '_record_page'); ok(P.js("!!document.querySelector('.cm-over .cm-svg')&&!T.done"), 'the two words open the signed page'); P.tap(w * .5, hh * .5); P.wait(500); ok(P.js("!document.querySelector('.cm-over')&&!T.done"), 'and it closes'); P.tap(20, 20); P.wait(100); ok(P.js('T.done===1'), 'anywhere else goes on')
        if 'end' in want and w == 740:
            P.js("()=>{T.done=0;T.log.length=0;T.progress.flags={signed:1,tg_leave:1};T.C.cut(T.S,()=>T.done=1)}"); ok(P.js("T.log.slice(0,2).map(q=>q[0]).join()==='suspend,scene'&&!!document.querySelector('.cm-black')"), 'black and silent in the same call'); P.wait(1900); P.shot(g + '_black'); P.wait(2300); P.shot(g + '_log1'); ok(P.js("T.log.some(q=>q[0]==='outside'&&q[1].length===4)"), 'the sound gets the four days')
            for i, ms in enumerate((3000, 3000, 6000)): P.tap(300, 100); P.wait(ms); P.shot(f'{g}_log{i + 2}')
            P.wait(3000); P.tap(300, 100); P.wait(300); P.tap(300, 100); P.wait(300); P.tap(300, 100); P.wait(1500); P.shot(g + '_lift'); P.wait(1600); P.shot(g + '_lifted')
            for i in range(9):
                if P.js("!!document.querySelector('.rec')"): break
                P.tap(300, 100); P.wait(500)
            P.wait(1800); P.shot(g + '_endrecord'); ok(P.js("!!document.querySelector('.rec')&&T.log.some(q=>q[0]==='cue'&&q[1]==='crossings')"), 'nine rows')
        if 'choice' in want and w == 740:
            for how in ('meet', 'pass', 'ship'):
                P.js(f"()=>{{T.done=0;T.progress.flags={{signed:1,{'ship:1' if how == 'ship' else 'x:1'}}};const o=T.story.outside,i=o.findIndex(q=>q.log==='story.outside.l12');T.app.m={{...T.app.m,story:{{...T.story,outside:o.slice(i)}}}};T.S.show('ending',{{then:()=>T.done=1}})}}")
                if how == 'ship':
                    P.wait(1000); P.tap(300, 100); P.wait(1000); P.tap(300, 100); P.wait(3200); P.shot(g + '_ship'); P.tap(300, 100); P.wait(400); P.tap(300, 100); P.wait(200)
                else:
                    P.wait(700); P.tap(300, 100); P.p.wait_for_selector('.cm-slipb', timeout=15000); P.wait(1500); P.shot(f'{g}_{how}_ask'); P.tap_el('.cm-slipb' + ('' if how == 'meet' else ':last-child'))
                    for ms in ((3400, 5200, 9600, 7000) if how == 'meet' else (4000, 8000)): P.wait(ms); P.shot(f'{g}_{how}_{ms}')
                    P.tap(300, 100)
                P.p.wait_for_function('T.done===1', timeout=20000); ok(P.js('T.C.lampOut()'), f'{g} {how}: ends, and the lamp is gone'); P.js("()=>{const c=T.h('canvas.bg');T.root.replaceChildren(c);T.C.darkTitle(c)}"); P.wait(400); P.shot(g + '_title') if how == 'meet' else None
        if 'hud' in want and w == 740:
            P.js("""()=>{T.root.replaceChildren();T.root.style.background='none';const H=document.getElementById('hud'),n=T.H.numbers(),q=T.H.question(id=>{V.mission.flags.order=id;V.mission.flags[id]=1;V.mission.ask=null;q.update(V)}),c=T.M[8].triggers.find(x=>x.id==='slot').do.find(x=>x.ask).ask;window.V={asks:2,mission:{ask:c,flags:{}}};window.q=q;H.hidden=false;H.dataset.f='man';n.el.hidden=false;n.update(V,38);q.update(V);const r=T.h('div.radio');r.append(T.C.letterStrip(T.story.i18n[document.documentElement.lang==='en'?'en':'zh'].story.m9.bright));H.append(T.h('div.top',null,n.el),r,T.h('div.foot',null,q.el),T.h('div',{style:'position:absolute;right:20px;top:100px'},T.H.stub()))}"""); P.wait(400); P.shot(g + '_hud'); f = P.js(FIT); ok(not f, f'{g} plates fit {f}'); P.tap_el('.cm-q button:last-child'); P.wait(400); P.shot(g + '_hud_set'); ok(P.js("!!V.mission.flags.o_letgo&&!!document.querySelector('.cm-q.given')"), 'the order lies in its place'); P.js('()=>{V.mission.flags.sent=1;q.update(V)}'); P.wait(1200); ok(P.js("document.querySelector('.cm-q').hidden"), 'sent: the plate goes')
        e = [x for x in P.errors if 'WebGL' not in x and '404' not in x]; ok(not e, f'{g} no errors {e[:3]}'); P.close()
print(f'{n - len(bad)}/{n} passed'); [print('FAIL', x) for x in bad]; sys.exit(bool(bad))
