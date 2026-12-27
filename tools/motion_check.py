# python3 tools/motion_check.py [scene,scene] [-v]      scenes: man slow fall star camera (all by default)
# Motion is judged in motion. The real game runs on a fixed 60 Hz clock for 120 frames in a row; every ship, star, throw, rope and thread the
# renderer REALLY draws is followed on the screen (after the camera, in CSS px), and its frame-to-frame steps are measured. No pixels are drawn, so it is quick.
# FAIL: stop-go (stands, then jumps), tremble (steps back and forth), leap (one step far beyond its neighbours), snap (turns more than 9 degrees in one frame).
# Exit code 1 on any FAIL. -v prints the raw steps of the worst track of each scene. The gate is described in tools/art_check.md.
import sys, os, json; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('NOWAIT', '1') # it draws no pixels: no need to wait for other browsers
from ui_harness import *
A = [a for a in sys.argv[1:] if a[0] != '-']; want = A[0].split(',') if A else ['man', 'slow', 'fall', 'star', 'camera']; verbose = '-v' in sys.argv; SO = 'window.__so.app'; N = 120
STORE = {'an.settings': {'lang': 'zh', 'quality': 'low', 'music': 0, 'sfx': 0, 'hints': False}, 'an.progress': {'done': {}, 'known': {}, 'flags': {}, 'lesson': 9, 'matches': 9, 'setup': {'me': 'man', 'foes': ['slow'], 'level': 1}}}
CLOCK = """(()=>{let q=[],id=1,now=0,own=false;const raf=window.requestAnimationFrame.bind(window),pn=performance.now.bind(performance);
 window.requestAnimationFrame=f=>own?(q.push(f),id++):raf(f);performance.now=()=>own?now:pn();
 window.__take=()=>{now=pn();own=true};window.__step=(ms=1000/60)=>{now+=ms;const L=q;q=[];for(const f of L)f(now)};window.__now=()=>now})()"""
HOOK = """()=>{const a=window.__so.app,st=a.r.debug.st,bt=a.r.debug.battle,M=window.__M={on:false,f:0,tr:new Map()};let seen;
 const put=(k,x,y,z,yaw)=>{if(!M.on)return;const n=(seen.get(k)||0);seen.set(k,n+1);const key=n?k+'~'+n:k,p=bt.cam.toScreen(x,y,z);let T=M.tr.get(key);if(!T)M.tr.set(key,T=[]);T.push([M.f,p.x,p.y,yaw===undefined?null:yaw])};
 const id=s=>Math.round((s||0)*1e6);
 const body=st.body.bind(st);st.body=(k,x,y,z,r,o={})=>{put('star:'+k+':'+id(o.seed),x,y,z);return body(k,x,y,z,r,o)};
 const ship=st.ship.bind(st);st.ship=(k,x,y,z,s,yaw,o={})=>{put('ship:'+k.replace('~','')+':'+id(o.seed),x,y,z,k.includes('core')?undefined:yaw);return ship(k,x,y,z,s,yaw,o)};
 const mote=st.mote.bind(st);st.mote=(x,y,z,r,c,k,spin,seed,g)=>{put('mote:'+id(seed),x,y,z);return mote(x,y,z,r,c,k,spin,seed,g)};
 const rope=st.rope.bind(st);st.rope=(p,q,...r)=>{put('rope a',...p);put('rope b',...q);return rope(p,q,...r)};
 const thread=st.thread.bind(st);st.thread=(p,q,...r)=>{const n=r[4]===undefined?'':':'+r[4];put('thread'+n+'a',...p);put('thread'+n+'b',...q);return thread(p,q,...r)};
 const mark=st.marks.d.bind(st.marks);st.marks.d=(k,x,z,r,...o)=>{if(k===2)put('light ring',x+r,0,z);return mark(k,x,z,r,...o)};
 const begin=st.begin.bind(st);st.begin=t=>{seen=new Map();begin(t)};
 st.end=()=>{st.runParts()};bt.badges.draw=()=>{};a.r.debug.st.pipe.render=()=>{};
 window.__rec=(n,each)=>{M.tr.clear();M.on=true;const cam=[];for(let i=0;i<n;i++){M.f=i;if(each)each(i);__step();const c=a.r.camera;cam.push([c.x,c.y])}M.on=false;const g=a.overlay.badges.map(b=>1).length;return {tr:[...M.tr].filter(([k,t])=>t.length>40),cam,ppc:a.r.worldToScreen(256,0).x-a.r.worldToScreen(0,0).x,badges:g}};
 window.__run=n=>{for(let i=0;i<n;i++)__step()}}"""
UP = 'window.__so&&window.__so.app.session&&window.__so.app.hud&&window.__so.app.overlay&&window.__so.app.r&&window.__so.app.r.debug'
med = lambda L: sorted(L)[len(L) // 2] if L else 0
def judge(T, turn=9):
    """T: [[frame, x, y, yaw]]. Returns {kind: worst} of what an eye would see."""
    P = [(a, b) for a, b in zip(T, T[1:]) if b[0] == a[0] + 1]; S = [(b[1] - a[1], b[2] - a[2]) for a, b in P]; L = [math.hypot(*s) for s in S]; bad = {}; n = len(L)
    if n < 30: return bad
    stop = jump = back = 0; still = [False] * n
    for i in range(n):
        W = L[max(0, i - 9):i + 10]; m = sum(W) / len(W)
        if m > 0.12:
            if L[i] < 0.30 * m: stop += 1; still[i] = True
            if L[i] > 1.9 * m and L[i] > 0.35: jump += 1
        if L[i] > max(3.5, 5 * m) : bad['leap'] = max(bad.get('leap', 0), round(L[i], 1))
        if i and L[i] > 0.12 and L[i - 1] > 0.12 and S[i][0] * S[i - 1][0] + S[i][1] * S[i - 1][1] < -0.5 * L[i] * L[i - 1]: back += 1
    halts = sum(1 for i in range(1, n) if still[i] and not still[i - 1]) # it must repeat: a fleet that arrives and stops is no fault
    if stop > 3 and halts > 2: bad['stop-go'] = f'{halts} halts, {jump} jumps'
    if back > 3: bad['tremble'] = back
    if P[0][0][3] is not None:
        D = [abs((b[3] - a[3] + math.pi) % (2 * math.pi) - math.pi) * 180 / math.pi for a, b in P]
        if max(D) > turn: bad['snap'] = f'{max(D):.0f} deg'
    return bad
def report(name, R, still_ok=True):
    fails = 0; tot = {}; worst = None
    for k, T in R['tr']:
        kind = k.split(':')[0].split('~')[0] + (':' + k.split(':')[1] if k.startswith(('ship', 'star')) else ''); L = [math.hypot(b[1] - a[1], b[2] - a[2]) for a, b in zip(T, T[1:]) if b[0] == a[0] + 1]; q = tot.setdefault(kind, dict(n=0, bad={}, step=[], spread=[])); q['n'] += 1; q['step'].append(med(L)); b = judge(T)
        if med(L) > .12: v = med(L); q['spread'].append(med([abs(x - v) for x in L]) / v)
        for z, w in b.items(): q['bad'].setdefault(z, []).append((k, w))
        if b and (worst is None or len(b) > len(worst[2])): worst = (k, T, b)
    for kind, q in sorted(tot.items()):
        line = f"  {kind:<20}{q['n']:>3} tracks  step {med(q['step']):.2f} px/frame (max {max(q['step']):.2f})"
        if q['bad']: fails += 1; print('FAIL' + line, ' | '.join(f"{z} x{len(w)} ({w[0][1]})" for z, w in q['bad'].items()))
        else: print('ok  ' + line)
    if verbose and worst: print('     worst', worst[0], worst[2], ' '.join(f'{math.hypot(b[1]-a[1], b[2]-a[2]):.2f}' for a, b in list(zip(worst[1], worst[1][1:]))[:60]))
    return fails
import math
sv = serve(); base = f'http://127.0.0.1:{sv.server_port}'; fails = 0
def game(b, me, foe):
    P = Phone(b, base, 915, 412, dpr=1, store=STORE); P.p.set_default_timeout(120000); P.p.add_init_script(CLOCK)
    if os.environ.get('MOTION_PATCH'): exec(open(os.environ['MOTION_PATCH']).read(), {'P': P})
    P.p.goto(f'{base}/?skirmish={me},{foe},1&seed=5&fake=audio'); P.p.wait_for_function(UP, timeout=120000); P.js("()=>__take()"); P.wait(80); P.js(HOOK); return P
def look(at): return f"const at=({at});a.r.camera.jumpTo(at.x,at.y);"
with chrome() as b:
    for name in want:
        me, foe = {'man': ('man', 'slow'), 'slow': ('slow', 'fall'), 'fall': ('fall', 'man'), 'star': ('man', 'slow'), 'camera': ('man', 'slow')}[name]; P = game(b, me, foe); print(name)
        if name == 'man': # the whole fleet, flagship and all, under way; a turn in the middle; then a far squad while the eye moves the other way
            P.js(f"()=>{{const a={SO},s=a.session;__run(30);const c=s.core();s.issue({{type:'move',squads:s.mine().map(q=>q.id),x:Math.round(c.x*.55),y:900}});__run(260);{look('s.mine().find(q=>q.unit!=="flagship")')}__run(10)}}"); fails += report(name, P.js(f"()=>__rec({N})"))
            print('man, turning and apart'); P.js(f"()=>{{const a={SO},s=a.session,f=s.mine().find(q=>q.unit==='flagship'),o=s.mine().filter(q=>q!==f);s.issue({{type:'move',squad:f.id,x:f.x-2500,y:f.y-1500}});o.forEach((q,i)=>s.issue({{type:'move',squad:q.id,x:q.x+4000,y:q.y+(i?2600:-2600)}}));__run(70);{look('s.mine().find(q=>q.unit!=="flagship")')}__run(6)}}"); fails += report(name, P.js(f"()=>__rec({N})"))
        if name == 'slow':
            P.js(f"()=>{{const a={SO},s=a.session;__run(30);const L=s.mine(),x=Math.round(L.reduce((n,q)=>n+q.x,0)/L.length),y=Math.round(L.reduce((n,q)=>n+q.y,0)/L.length);s.issue({{type:'will',x,y,r:3000,act:'go',tx:x+5000,ty:y+700}});__run(200);{look('s.mine()[0]')}__run(10)}}"); fails += report(name, P.js(f"()=>__rec({N})"))
        if name == 'fall':
            P.js(f"()=>{{const a={SO},s=a.session;__run(140);let ok=null;for(const q of s.mine()){{const g=s.aim({{squad:q.id,x:Math.round(q.x*.72),y:Math.round(q.y*.72+1200),speed:75}});if(g){{ok=s.issue({{type:'launch',squad:q.id,vx:g.vx,vy:g.vy,ticks:g.ticks}});if(ok.ok)break}}}}for(let i=0;i<400&&!s.view.flying.some(f=>f.owner===s.me);i++)__step();__run(20);{look('s.view.flying.find(f=>f.owner===s.me)||s.core()')}}}"); R = P.js(f"()=>__rec({N})"); fly = [k for k, T in R['tr'] if k.startswith('ship') and med([math.hypot(y[1]-x[1], y[2]-x[2]) for x, y in zip(T, T[1:])]) > .5]
            if not fly: print('FAIL  nothing in flight'); fails += 1
            fails += report(name, R)
        if name == 'star':
            ok = P.js(f"()=>{{const a={SO},s=a.session;for(let i=0;i<1500;i++){{s.tick();const o=s.view.stars.find(o=>o.state==='falling'&&Math.hypot(o.tx-o.x,o.ty-o.y)<5200);if(o){{a.r.camera.jumpTo((o.x+o.tx)/2,(o.y+o.ty)/2);__run(4);return true}}}}return false}}")
            if not ok: print('FAIL  no star came'); fails += 1
            else: fails += report(name, P.js(f"()=>__rec({N})"))
        if name == 'camera': # a finger drags at a steady 4 px a frame, then lets go: the picture must follow one to one and end without a jerk
            P.js('()=>__run(30)'); R = P.js("""()=>{const a=window.__so.app,el=document.querySelector('[data-g=map]')||document.getElementById('stage');const ev=(t,x)=>el.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'touch',isPrimary:true,clientX:x,clientY:215,bubbles:true,cancelable:true,buttons:1}));
              return __rec(120,i=>{if(i===5)ev('pointerdown',620);if(i>5&&i<65)ev('pointermove',620-(i-5)*4);if(i===65)ev('pointerup',620-59*4)})}""")
            C = [math.hypot(b[0] - a[0], b[1] - a[1]) / 256 * R['ppc'] for a, b in zip(R['cam'], R['cam'][1:])]; D = C[12:60]; E = C[66:]; m = med(D)
            if m < 1: print('FAIL  the camera does not follow the finger', [round(x, 1) for x in C[4:30]]); fails += 1
            else:
                bad = [x for x in D if abs(x - m) > .25 * m]; up = [round(y, 2) for x, y in zip(E, E[1:]) if y > x + .15]; print(('FAIL' if bad or up else 'ok  ') + f'  drag {m:.2f} px/frame, {len(bad)} uneven; after letting go {" ".join(f"{x:.1f}" for x in E[:12])}' + (f' speeds up again {up}' if up else '')); fails += bool(bad or up)
        for e in [x for x in P.errors if 'Driver' not in x and '404' not in x][:3]: print('     page:', e[:200])
        P.close()
print('MOTION', 'FAIL' if fails else 'OK', fails); sys.exit(1 if fails else 0)
