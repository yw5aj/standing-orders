# python3 tools/art_shots.py [out_dir] [--only name,name] [--lang zh|en] [--size 915x412] [--real] [--skin deck|glass]
# 审美关用：一只无头 Chrome 走完每一屏，存单张，再拼两张大图：sheet.png（看细节）和 small.png（每屏四分之一大，看第一眼）。规矩见 tools/art_check.md。
# --only moments：每一关最忙和最重要的一刻（m9_busy、m9_key 这样单点也行），要几分钟，发布前必拍，用主人的屏幕：--size 863x419 --real。
# --real：最后抽查三维画面（没有显卡的机器上很慢）。没有它时用二维底图，只审界面。别人的浏览器在跑时用 NOWAIT=1 不排队。
import sys, os, re, json, subprocess; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui_harness import *
from PIL import Image, ImageDraw, ImageFont
A = sys.argv[1:]; opt = lambda k, d=None: A[A.index(k) + 1] if k in A else d
out = A[0] if A and A[0][0] != '-' else '/tmp/art/now'; lang = opt('--lang', 'zh'); w, hh = map(int, opt('--size', '915x412').split('x')); only = set((opt('--only') or '').split(',')) - {''}; real = '--real' in A; os.makedirs(out, exist_ok=True); os.environ['SHOTS'] = out
FAKE = ('&fake=audio' if real else '&fake=render,audio') + (f"&skin={opt('--skin')}" if opt('--skin') else ''); SO = 'window.__so.app'; done = []; failed = []
def store(**p): return {'an.settings': {'lang': lang, 'quality': 'low', 'music': 0, 'sfx': 0, 'hints': False}, 'an.progress': {'done': {}, 'known': {}, 'flags': {}, 'lesson': 9, 'matches': 9, 'setup': {'me': 'man', 'foes': ['slow'], 'level': 1}, **p}}
def want(*names): return not only or any(n in only for n in names)
def take(P, name, ms=250):
    if only and name not in only: return
    P.wait(ms); P.shot(name); done.append(name); print('·', name, flush=True)
def group(f):
    """One group failing (somebody is editing) must not cost the others."""
    try: f()
    except Exception as e: failed.append(f'{f.__name__}: {str(e).splitlines()[0][:160]}'); print('FAIL', failed[-1], flush=True)
UP = 'window.__so&&window.__so.app.session&&window.__so.app.hud&&window.__so.app.overlay&&window.__so.app.overlay.badges.length'
RES = """k=>{const p=[[1,0,0,0],[2000,4,2,8],[4200,8,8,8],[6000,12,20,16],[9000,16,36,20],[10400,16,36,20]],a=window.__so.app,C=['#ffd9a0','#7df0d0','#a79bff'],no=k==='noRecord';a.end();
a.screens.show('result',{result:{winner:no?-1:k==='win'?0:1,reason:no?'noRecord':k==='left'?'left':'flung',apparent:0,record:{doorTick:no?9800:0,endTick:10660,mass:p,outs:[{tick:10300,p:1,how:'flung'}],pulls:[{tick:1200,p:0,star:1,mass:4,kind:'in',sooner:420},{tick:3300,p:1,star:2,mass:8,kind:'in',sooner:640},{tick:8000,p:1,star:3,mass:8,kind:'in',sooner:150}]}},me:0,players:[{faction:'man'},{faction:'slow'},{faction:'fall'}],colours:C,ticks:10660,won:k==='win',left:k==='left',lesson:k==='win'?0:undefined})}"""
# the most important moment of each mission: [trigger, seconds after it] or 'ask' = the question is open
KEY = {'m1': ('off', 2), 'm2': ('all1h', 7), 'm3': ('fell~', 1.5), 'm4': ('ask', 1.5), 'm5': ('berth~', 1), 'm6': ('hold0', 20), 'm7': ('shot', 1), 'm8': ('under', 2), 'm9': ('ask', 6)}
PLAY = """async([id,tick,on,plus])=>{window.process||={argv:[]};const {PLANS}=await import('/tests/story_play.mjs'),a=window.__so.app,s=a.session,adv=s.advance;s.advance=()=>1;const plan=PLANS[id](...(on==='ask'?[null]:[]));let t0=0,at=null;const look=s.onTick;s.onTick=(v,p)=>{for(const e of v.events||[])if(e.type==='missionEvent'&&e.x!==undefined)at=e;look&&look(v,p)};
for(let n=0;n<14000&&!s.over();n++){const v=s.view,M=v.mission||{};if(tick?v.tick>=tick:t0&&v.tick>=t0+plus*20)break;if(!tick&&!t0&&(on==='ask'?M.ask:s.game.mission.fired[on]))t0=v.tick;for(const c of (t0&&on==='ask'?[]:plan(v,v.tick/20,s.game)||[]))if(s.can(c).ok)s.queue.push({...c,p:s.me});s.tick()}
a.radioQ=a.radioQ.slice(-1);a.radioUp=0;const f=s.mine().filter(q=>q.state==='fight'),q=tick?f[0]:null;if(q)a.camTo(q);else if(at&&!tick&&id!=='m8')a.camTo(at);else a.homeView(s);setTimeout(()=>{s.advance=adv},50);return Math.round(s.view.tick/20)}"""
sv = serve(); base = f'http://127.0.0.1:{sv.server_port}'
def main(b):
    @group
    def menus():
        if not want('boot', 'title', 'title_first', 'title_update', 'title_dark', 'setup', 'setup3', 'campaign', 'options', 'options2', 'appendix', 'win', 'lose', 'left', 'noRecord'): return
        P = Phone(b, base, w, hh, lang='zh-CN' if lang == 'zh' else 'en-US', store=store(done={'m1': 1, 'm2': 1, 'm3': 1}))
        if want('boot'): P.p.route('**/js/ui/main.js', lambda r: (time.sleep(3), r.continue_())); P.p.goto(base + '/?title' + FAKE, wait_until='commit'); P.wait(1900); P.shot('boot'); done.append('boot')
        P.go('?title&unlock' + FAKE); take(P, 'title', 900)
        P.js(f"()=>{{{SO}.updateReady=true;{SO}.screens.show('title')}}"); take(P, 'title_update'); P.js(f"()=>{{{SO}.updateReady=false;window.__so.progress.lesson=0;window.__so.progress.done={{}};{SO}.screens.show('title')}}"); take(P, 'title_first')
        P.js(f"()=>{{const g=window.__so.progress;g.lesson=9;g.done={{m1:1,m2:1,m3:1}};g.flags.lampOut=1;{SO}.screens.show('title')}}"); take(P, 'title_dark'); P.js("()=>{delete window.__so.progress.flags.lampOut}")
        for s in ('setup', 'campaign', 'options', 'appendix'):
            P.js(f"()=>{SO}.screens.show('{s}','title')"); s == 'campaign' and P.p.wait_for_function("(()=>{const c=document.querySelector('#screen canvas.steel');return !c||c.width!==300})()", timeout=30000); take(P, s)
            if s == 'options': P.js("()=>{const l=document.querySelector('.list');l.scrollTop=9999}"); take(P, 'options2')
        P.js(f"()=>{{const S=window.__so.progress.setup;S.foes=['fall','man'];S.me='slow';{SO}.screens.show('setup')}}"); take(P, 'setup3')
        for k in ('win', 'lose', 'left', 'noRecord'): P.js(RES, k); take(P, k, 350)
        P.close()
    @group
    def matches():
        for f, foes in (('man', 'slow'), ('slow', 'fall,man'), ('fall', 'man')):
            if not want(f, f + '_hand', 'pause', 'quit'): continue
            P = Phone(b, base, w, hh, store=store()); P.go(f'?skirmish={f},{foes},1&seed=5' + FAKE, UP); P.js(f"()=>{{const a={SO},s=a.session;for(let i=0;i<1500&&!s.over();i++)s.tick();a.input.send({{type:'buy',unit:s.roster()[0]}});a.input.send({{type:'buy',unit:s.roster()[1]}});a.input.select(s.mine().slice(1,2).map(q=>q.id));a.homeView(s)}}"); take(P, f, 1500 if real else 500)
            if want(f + '_hand'):
                P.js(f"()=>{{const a={SO};a.session.advance=()=>1;if(a.session.faction==='slow')a.input.ringAll()}}"); q = P.js(f"()=>{{const a={SO};const q=a.overlay.badges.find(b=>a.session.own(b.q)&&b.q.unit!=='flagship'&&b.q.unit!=='anchor');return q&&[q.x,q.y]}}")
                if f == 'slow': c = P.js(f"()=>{{const a={SO},c=a.input.ringAt();return c&&a.r.worldToScreen(c.x,c.y)}}"); q = c and [c['x'], c['y']]
                if q: P.drag([(q[0], q[1]), (q[0] + (-86 if f == 'fall' else 110), q[1] - 30)], hold=True); P.wait(900 if f == 'man' else 200); P.shot(f + '_hand'); done.append(f + '_hand'); P.cancel()
            if f == 'man':
                P.js(f"()=>{SO}.togglePause(true)"); take(P, 'pause'); P.js(f"()=>{SO}.screens.show('quit')"); take(P, 'quit')
            P.close()
    @group
    def melee():
        """Everybody at one place: do the emblems still leave the ships free?"""
        if not want('melee'): return
        P = Phone(b, base, w, hh, store=store()); P.go('?skirmish=man,slow,3&seed=5' + FAKE, UP)
        n = P.js(f"""()=>{{const a={SO},s=a.session,near=()=>{{const M=s.mine();return s.view.squads.filter(q=>!s.own(q)&&M.some(m=>Math.hypot(m.x-q.x,m.y-q.y)<1500)).length}};let n=0;for(let i=0;i<7000&&!s.over();i++){{s.tick();if(i%200===0)for(const u of s.roster())s.issue({{type:'buy',unit:u}});if(i>1500&&i%300===0){{const c=s.view.cores.find(c=>c.owner!==s.me&&!c.out);s.issue({{type:'move',squads:s.mine().filter(q=>q.unit!=='flagship').map(q=>q.id),x:Math.round(c.x*.75),y:Math.round(c.y*.75)}})}}n=near();if(n>=5&&s.mine().filter(q=>q.state==='fight').length>=2)break}}const f=s.mine().find(q=>q.state==='fight')||s.mine()[0];f&&a.camTo(f);return n}}"""); print('  foes near:', n); take(P, 'melee', 1500 if real else 500); P.close()
    @group
    def teaching():
        for i in (0, 1, 2):
            if not want(f'lesson{i}'): continue
            P = Phone(b, base, w, hh, store=store(lesson=i)); P.go(f'?lesson={i}' + FAKE, UP); take(P, f'lesson{i}', 2600); P.close()
    @group
    def mission():
        for m in (2, 5):
            if not want(f'mission{m}'): continue
            P = Phone(b, base, w, hh, store=store()); P.go(f'?mission=m{m}&unlock&nocards' + FAKE, UP); take(P, f'mission{m}', 5200); P.close()
    @group
    def moments():
        """Of every mission its busiest second (found by tools/moments.mjs) and its most important one: m9_busy, m9_key ... The missions play themselves up to there, by the scripts of tests/story_play.mjs."""
        ids = [f'm{i}' for i in (9, 8, 7, 1, 2, 3, 4, 5, 6)]; todo = [(i, k) for i in ids for k in ('busy', 'key') if (f'{i}_{k}' in only or 'moments' in only)]
        if not todo: return # only when asked for by name: they take minutes
        busy = json.loads(subprocess.run(['node', ROOT + '/tools/moments.mjs', *sorted({i for i, k in todo if k == 'busy'})], capture_output=True, text=True, check=True).stdout) if any(k == 'busy' for _, k in todo) else {}
        for i, k in todo:
            P = Phone(b, base, w, hh, store=store(flags={'signed': 1, 'seen': 1})); P.p.set_default_timeout(240000); P.go(f'?mission={i}&unlock&nocards&seed=3' + FAKE, UP)
            r = P.js(PLAY, [i, busy[i]['busy'] if k == 'busy' else None, *(KEY[i] if k == 'key' else (None, 0))]); print(f'  {i} {k}: second {r}'); only.add(f'{i}_{k}'); take(P, f'{i}_{k}', 1500 if real else 600); P.close()
    @group
    def cards():
        kinds = 'report say pic letter table timetable ledger ledger_sign ledger_last row ask epilogue record case plates log'.split()
        if not want(*kinds): return
        P = Phone(b, base, w, hh, store=store()); P.go('tools/campaign.html?lang=' + lang, 'window.ready'); seen = set()
        P.js("()=>{T.progress.flags.signed=1}")
        L = P.js("T.M.flatMap((m,i)=>(m.open||[]).map((c,k)=>({i,k,kind:typeof c==='string'?'say':c.kind||(c.ask?'ask':['lamp','fall','outpost'].includes(c.scene)?'pic':'say'),text:(typeof c==='string'?c:c.text)||'',page:c.page})))")
        for c in L:
            k = c['kind']
            if k in seen or (k == 'letter' and c['i'] < 1): continue
            seen.add(k); P.js("([i,k])=>{const c=T.M[i].open[k];T.S.show('cards',{cards:[typeof c==='string'?{text:c}:{...c,if:undefined,ifNot:undefined},{text:'story.m1.open1'}],m:T.M[i],then(){}})}", [c['i'], c['k']]); take(P, k, 2300 if k in ('report', 'table') else 1500)
        show = lambda j, n, ms=1500: (P.js(j), take(P, n, ms))
        k = next((i for i, c in enumerate(P.js("T.M[0].open.map(c=>c.text?T.story.i18n.zh.story.m1[c.text.split('.').pop()]||'':'')")) if '底下一行小字' in c), None)
        if k is not None: show(f"()=>T.S.show('cards',{{cards:[T.M[0].open[{k}]],m:T.M[0],then(){{}}}})", 'timetable')
        show("()=>{T.progress.flags={};delete T.progress.sign;T.S.show('cards',{cards:[{kind:'ledger',page:'m3',sign:true}],m:T.M[2],then(){}})}", 'ledger_sign', 700)
        show("()=>{T.progress.flags.signed=1;T.S.show('cards',{cards:[{kind:'ledger',page:'m9'}],m:T.M[8],then(){}})}", 'ledger_last', 700)
        show("()=>T.S.show('epilogue',{won:true,mission:T.M[3]})", 'epilogue', 1700); show("()=>T.S.show('recordScreen',{then(){}})", 'record', 900)
        if want('log'): P.js("()=>{T.progress.flags={signed:1,tg_leave:1};T.S.show('ending',{then(){}})}"); P.wait(2600); [(P.tap(300, 100), P.wait(1600)) for _ in range(2)]; take(P, 'log')
        if want('plates'): P.js("""()=>{T.S.show(null);T.root.style.background='none';const H=document.getElementById('hud'),n=T.H.numbers(),q=T.H.question(()=>{}),c=T.M[8].triggers.find(x=>x.id==='slot').do.find(x=>x.ask).ask,V={asks:2,mission:{ask:c,flags:{}}};H.hidden=false;H.dataset.f='man';n.el.hidden=false;n.update(V,38);q.update(V);const r=T.h('div.radio');r.append(T.C.letterStrip(T.story.i18n[document.documentElement.lang==='en'?'en':'zh'].story.m9.bright));H.append(T.h('div.top',null,n.el),r,T.h('div.foot',null,q.el),T.h('div',{style:'position:absolute;right:20px;top:100px'},T.H.stub()))}"""); take(P, 'plates', 400)
        P.close()
    @group
    def upright():
        if not want('upright'): return
        P = Phone(b, base, hh, w, store=store()); P.go('?title' + FAKE); P.wait(700); P.shot('upright'); im = Image.open(f'{out}/upright.png'); im.rotate(90, expand=True).save(f'{out}/upright.png'); done.append('upright'); P.close()
def sheet(cols, cw, name, label):
    ims = [(n, Image.open(f'{out}/{n}.png').convert('RGB')) for n in done]; ch = round(cw * hh / w); lh = 18 if label else 0; g = 10; rows = -(-len(ims) // cols); S = Image.new('RGB', (cols * (cw + g) + g, rows * (ch + lh + g) + g), '#26282d'); d = ImageDraw.Draw(S)
    for i, (n, im) in enumerate(ims):
        x, y = g + i % cols * (cw + g), g + i // cols * (ch + lh + g); S.paste(im.resize((cw, ch), Image.LANCZOS), (x, y + lh)); label and d.text((x, y + 2), n, fill='#c8ccd4')
    S.save(f'{out}/{name}.png')
if __name__ == '__main__':
    with chrome() as b: main(b)
    if done: sheet(3, w * 7 // 10, 'sheet', True); sheet(6, w // 4, 'small', False)
    print(f'{len(done)} 屏 -> {out}/sheet.png, {out}/small.png'); [print('FAIL', x) for x in failed]; sys.exit(bool(failed))
