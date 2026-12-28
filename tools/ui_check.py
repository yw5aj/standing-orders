# python3 tools/ui_check.py [hands] [life] [door] [plates] [fit]   real touch in headless Chrome on the real rules and the plain map. Screenshots go to $SHOTS (default /tmp/uishots).
# hands: every gesture of the three peoples does what it says, and jittering or slipping fingers give no order nobody meant.
# door:  a match whose door closes and the same match whose door never does: HUD, canvases and plates must be equal, pixel for pixel.
# life:  a match and the ending survive a call, the lock and a killed page; back means one step out.
# plates: all nine missions on 740x360 in both languages at three moments: nothing on anything else.
# fit:   both languages on 740x360, 915x412 and 1366x640: no text cut off, no two buttons on each other, nothing under 44 px, no missing text.
import sys, os, json, math, random, time; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui_harness import *
os.makedirs(os.environ.get('SHOTS', '/tmp/uiq/s'), exist_ok=True); want = [a for a in sys.argv[1:] if a[0] != '-'] or ['hands', 'life', 'update', 'door', 'plates', 'fit']; bad = []; n = 0
def ok(c, what):
    global n; n += 1
    if not c: bad.append(what)
    print(('ok   ' if c else 'FAIL ') + what, flush=True)
def store(lang='zh', **p): return {'an.settings': {'lang': lang, 'quality': 'low', 'music': 0, 'sfx': 0, 'hints': False}, 'an.progress': {'done': {}, 'known': {}, 'flags': {}, 'lesson': 2, 'matches': 9, 'setup': {'me': 'man', 'foes': ['slow'], 'level': 1}, **p}}
UP = 'window.__so&&window.__so.app.session&&window.__so.app.hud&&window.__so.app.overlay&&window.__so.app.overlay.badges.length'
def match(P, q, still=False): P.go(q + '&fake=render,audio', UP); still and P.js('()=>{const s=window.__so.app.session;for(let i=0;i<8;i++)s.tick();s.advance=()=>1}'); P.js("()=>{const s=window.__so.app.session,o=s.issue.bind(s);s.bots=[];window.CMD=[];s.issue=c=>{const r=o(c);CMD.push([c,r.ok,r.reason]);return r}}")
def cmds(P): r = P.js('CMD.filter(c=>c[1]).map(c=>c[0])'); P.js('CMD.length=0'); return r
def wheel(P): P.p.wait_for_function('window.__so.app.input.aim&&window.__so.app.input.aim.wheel', timeout=8000); P.wait(60)
def home(P): P.js('()=>{const a=window.__so.app;a.homeView(a.session)}'); P.wait(150)
def mine(P, no='flagship'): return P.js("no=>{const a=window.__so.app;return a.overlay.badges.filter(b=>a.session.own(b.q)&&b.q.unit!==no).map(b=>({id:b.q.id,x:b.bx,y:b.by,gx:b.x,gy:b.y,u:b.q.unit}))}", no)
def stars(P): return P.js("()=>{const a=window.__so.app;return a.session.view.stars.filter(o=>o.state==='free').map(o=>({id:o.id,m:o.mass,...a.r.worldToScreen(o.x,o.y)})).filter(p=>p.x>130&&p.x<a.W-200&&p.y>80&&p.y<a.H-60)}")
def empty(P, away=70): return P.js("d=>{const a=window.__so.app,B=[...a.overlay.badges.flatMap(b=>[{x:b.x,y:b.y},{x:b.bx,y:b.by}]),...a.session.view.stars.map(o=>a.r.worldToScreen(o.x,o.y)),...a.session.view.cores.map(o=>a.r.worldToScreen(o.x,o.y))];for(let i=0;i<4000;i++){const x=200+(i*137)%(a.W-430),y=100+(i*71)%(a.H-190);if(B.every(b=>Math.hypot(b.x-x,b.y-y)>d))return [x,y]}return null}", away)

def hands(b, base):
    P = Phone(b, base, store=store()); match(P, '?skirmish=man,slow,1&seed=7', True); P.wait(400); vis = P.js("()=>{const a=window.__so.app,s=a.session,c=s.core(),d=o=>Math.hypot(o.x-c.x,o.y-c.y);return s.view.stars.slice().sort((x,y)=>d(x)-d(y)).slice(0,3).map(o=>a.r.worldToScreen(o.x,o.y)).every(p=>p.x>110&&p.x<a.W-185&&p.y>70&&p.y<a.H-10)}"); ok(vis, 'man: the three nearest stars lie free of every plate at the start')
    m = mine(P); e = empty(P); q = m[0]; P.drag([(q['x'], q['y']), e]); P.wait(80); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == 'move' and 'then' not in c[0], f'drag a squad: one order, standing order unchanged {c}')
    P.drag([(q['x'], q['y']), e], hold=True); wheel(P); w = P.js('!!window.__so.app.input.aim.wheel'); P.shot('wheel'); P.t('touchEnd', []); P.wait(80); c = cmds(P); ok(w and len(c) == 1 and 'then' not in c[0], 'pause opens the wheel; let go in the middle: as before')
    P.drag([(q['x'], q['y']), e], hold=True); wheel(P); P.t('touchMove', [(e[0] + 15, e[1] - 6)]); P.wait(90); P.t('touchEnd', []); P.wait(60); c = cmds(P); ok(len(c) == 1 and 'then' not in c[0], 'a slip of 16 px chooses nothing')
    P.drag([(q['x'], q['y']), e], hold=True); wheel(P); [(P.t('touchMove', [(e[0], e[1] + 10 * i)]), P.wait(30)) for i in range(1, 7)]; P.wait(120); P.t('touchEnd', []); P.wait(60); c = cmds(P); ok(len(c) == 1 and c[0].get('then') == 'back', f'slide down 60 px: fall back {c}')
    P.drag([(q['x'], q['y']), e, (q['x'] + 4, q['y'] + 3)]); P.wait(60); ok(not cmds(P) and not P.js("document.querySelector('.toast').hidden"), 'dragged back onto the squad: nothing, and it says so'); P.drag([(q['x'], q['y']), (60, 200)]); P.wait(80); c = cmds(P); ok(len(c) == 1, f'dragged to the left edge: an order like any other {c}'); home(P)
    P.t('touchStart', [(q['x'], q['y'])]); [P.t('touchMove', [(q['x'] + 12 * i, q['y'])]) for i in range(1, 6)]; P.t('touchStart', [(q['x'] + 60, q['y']), (500, 300)]); P.t('touchEnd', []); P.wait(60); ok(not cmds(P), 'a second finger calls it off')
    P.tap_el('.all'); P.wait(80); m = mine(P); P.drag([(m[1]['x'], m[1]['y']), e]); P.wait(80); c = cmds(P); ok(len(c) == 1 and len(c[0]['squads']) == len(m), f'all, then drag any of them: everybody goes ({len(m)})'); a = P.box('.all'); P.js('()=>window.__so.app.input.select([])'); P.drag([(a[0], a[1]), e]); P.wait(80); c = cmds(P); ok(len(c) == 1 and len(c[0]['squads']) == len(m), 'the button itself can be dragged')
    mm = P.box('.mini'); P.drag([(m[0]['x'], m[0]['y']), (mm[0] + 20, mm[1])]); P.wait(80); c = cmds(P); ok(len(c) == 1 and c[0]['x'] > 2000, f"dropped on the small map: goes there {c[0]['x'] if c else c}")
    mm = P.box('.mini'); q = mine(P)[0]; P.drag([(q['x'], q['y']), (mm[0] - 12, mm[1] + 8)], hold=True); wheel(P); w = P.js('(()=>{const w=window.__so.app.input.aim.wheel;return [w.x,w.y,!!w.mini]})()'); P.shot('wheel_mini'); [(P.t('touchMove', [(mm[0] - 12 + (w[0] - mm[0] + 12) * i / 6, mm[1] + 8 + (w[1] + 64 - mm[1] - 8) * i / 6)]), P.wait(30)) for i in range(1, 7)]; P.wait(120); P.t('touchEnd', []); P.wait(80); c = cmds(P); ok(w[2] and len(c) == 1 and c[0].get('then') == 'back' and abs(c[0]['x']) < 6000, f'small map: pause, slide to the wheel beside it, let go: there, with that standing order {c}')
    # stars another one pulls, ropes let go, stars still falling
    for st, by, want in (('winched', 1, 'winch'), ('winched', 0, 'winch'), ('falling', -1, 'move')):
        P.js('()=>{const a=window.__so.app;a.input.select([]);a.homeView(a.session)}'); P.wait(120); q = mine(P)[0]; s = stars(P)[0]; P.js("([id,st,by])=>{const s=window.__so.app.session,o=s.star(id);o.state=st;o.by=by;if(st==='falling'){o.tx=o.x;o.ty=o.y;o.land=s.view.tick+100}}", [s['id'], st, by]); P.drag([(q['x'], q['y']), (s['x'], s['y'])], hold=True); P.wait(100); P.shot(f'star_{st}_{by}'); P.t('touchEnd', []); P.wait(80); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == want, f'dropped on a star, {st} by {by}: {want} {c}')
        if st == 'falling': P.js("id=>{const a=window.__so.app;a.session.star(id).state='free';a.input.tick()}", s['id']); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == 'winch', f'and pulled once it lies there {c}')
        else: P.js("([id])=>{const s=window.__so.app.session,o=s.star(id);o.state='free';o.by=-1}", [s['id']])
    P.js("()=>{const a=window.__so.app;a.homeView(a.session)}"); P.wait(200); q = mine(P)[0]; cam = P.js('[window.__so.app.r.camera.x,window.__so.app.r.camera.y]'); P.drag([(q['x'], q['y']), (450, P.js('window.__so.app.overlay.floor(450)') - 10)]); P.wait(80); c = cmds(P); ok(len(c) == 1 and P.js('[window.__so.app.r.camera.x,window.__so.app.r.camera.y]') == cam, 'an order let go at the very edge at once: the view has not run away under it')
    P.js("()=>{const a=window.__so.app,s=a.session,f=s.view.cores.find(c=>c.owner!==s.me),w=a.r.screenToWorld(300,a.overlay.floor(300)-12);f.x=w.x;f.y=w.y}"); P.wait(100); q = mine(P)[0]; t = P.js("()=>{const a=window.__so.app,s=a.session,f=s.view.cores.find(c=>c.owner!==s.me),p=a.r.worldToScreen(f.x,f.y);return [p.x,p.y,f.x,f.y]}"); P.drag([(q['x'], q['y']), (t[0], t[1])], hold=True); P.wait(1300); P.js('window.__so.app.input.aim&&(window.__so.app.input.aim.wheel=null)'); P.wait(60); P.t('touchEnd', []); P.wait(80); c = cmds(P); ok(len(c) == 1 and abs(c[0]['x'] - t[2]) < 40 and abs(c[0]['y'] - t[3]) < 40, f'dropped on a core at the edge after a second of rest: that core, {t[2:]} {c}')
    P.js('()=>window.__so.app.input.select([])'); a0 = P.box('.ab[data-k=screen]'); P.tap_el('.sq:nth-child(2)'); P.wait(120); a1 = P.box('.ab[data-k=screen]'); ok(a0 == a1, 'the buttons keep their places'); P.js('()=>window.__so.app.input.select([])')
    s = stars(P)[0]; P.tap(s['x'], s['y'], 330); P.wait(60); ok(not cmds(P), 'star held too short: nothing'); P.js('()=>window.__so.app.hud.closeCard()'); s = [k for k in stars(P) if k['id'] == s['id']][0]; P.t('touchStart', [(s['x'], s['y'])]); P.wait(760); P.shot('lever'); P.t('touchMove', [(s['x'] + 65, s['y'])]); P.wait(80); P.t('touchEnd', []); P.wait(60); ok(not cmds(P), 'held, then slid aside: nothing')
    P.js('()=>window.__so.app.hud.closeCard()'); s = [k for k in stars(P) if k['id'] == s['id']][0]; P.tap(s['x'], s['y'], 900); P.wait(80); al = P.js('CMD.slice()'); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == 'winch' and c[0]['star'] == s['id'], f'held to the end: pulled {c or al}')
    # the finger is taken away (a call, the lock, another app): nothing stays in the hand, and the next touch means only itself
    for how in ("a.togglePause(true)", "a.session.paused=true", "dispatchEvent(new Event('blur'))", None):
        q = mine(P)[0]; st = stars(P)[0]; P.drag([(q['x'], q['y']), (st['x'], st['y'])], hold=True); P.wait(120); had = P.js('!!window.__so.app.input.aim')
        P.js("()=>{const a=window.__so.app;%s}" % how) if how else P.cancel()
        P.t('touchEnd', []) if how else None; P.js("()=>{const a=window.__so.app;a.togglePause(false);a.session.paused=false}"); P.wait(200); ok(had and P.js("()=>{const a=window.__so.app;return !a.input.aim&&!a.input.main&&!a.hud.root.classList.contains('aiming')}") and not cmds(P), f'finger taken away by {how or "touchcancel"}: the hand is empty, no order')
    e = empty(P); x0 = P.js('window.__so.app.r.camera.x'); P.drag([e, (e[0] - 90, e[1])]); P.wait(60); ok(not cmds(P) and P.js('window.__so.app.r.camera.x') > x0, 'empty space only moves the view'); P.drag([e, (e[0] + 90, e[1])]); P.wait(300)
    z = P.js('window.__so.app.r.camera.zoom'); P.t('touchStart', [(400, 200)]); P.t('touchStart', [(400, 200), (500, 200)]); [(P.t('touchMove', [(400 - 5 * i, 200), (500 + 5 * i, 200)]), P.wait(10)) for i in range(1, 9)]; P.t('touchEnd', []); P.wait(60); ok(P.js('window.__so.app.r.camera.zoom') > z * 1.3 and not cmds(P), 'pinch'); P.js('()=>{const a=window.__so.app;a.homeView(a.session)}'); P.wait(100)
    P.js("()=>{const s=window.__so.app.session,m=s.mine().filter(q=>q.unit!=='flagship'),b=m[0];for(let i=0;i<4;i++)s.view.squads.push({...b,id:900+i});for(const q of m){q.x=b.x;q.y=b.y}}"); P.wait(200); five = P.js("()=>{const o=window.__so.app.overlay;const B=o.badges.filter(b=>!b.off);return [B.filter(b=>!b.lead).map(b=>({x:b.bx,y:b.by,n:b.n||1,u:b.q.unit})),B.length]}"); ok(five[1] >= 5 and max(k['n'] for k in five[0]) >= 4 and all(math.hypot(a['x'] - b['x'], a['y'] - b['y']) >= 27 for i, a in enumerate(five[0]) for b in five[0][:i]), f'{five[1]} squads on one spot: one emblem for each kind, and they stand apart {five[0]}'); P.shot('spread'); P.js("()=>{const s=window.__so.app.session;s.view.squads=s.view.squads.filter(q=>q.id<900)}"); P.wait(100)
    random.seed(4); wrong = 0; miss = 0; T = 60
    for i in range(T): # small drags of the view and taps with an unsteady finger, all over the field
        e = empty(P, 58); j = lambda: random.uniform(-8, 8); k = random.random(); x, y = e[0] + j(), e[1] + j(); (P.tap(x, y, 60) if k < .4 else P.drag([(x, y), (x + 30 + j(), y + j())], steps=3, ms=4)); wrong += len(cmds(P))
    ok(wrong <= T * .03, f'{T} unsteady touches on empty space: {wrong} orders nobody meant')
    home(P); m = mine(P)
    for i in range(20): home(P) if i % 5 == 0 else 0; q = random.choice(mine(P)); e = empty(P); P.drag([(q['x'] + random.uniform(-9, 9), q['y'] + random.uniform(-9, 9)), e], steps=5, ms=6); P.wait(30); c = cmds(P); miss += not (len(c) == 1 and c[0]['type'] == 'move')
    ok(miss <= 1, f'20 drags of a squad, 9 px beside it: {miss} lost'); m = P.js("CMD.length"); P.tap_el('.cell[data-u=picket]'); P.wait(60); c = cmds(P); ok(len(c) <= 1, f'buying {c}'); ok(not P.errors, f'no errors {P.errors[:3]}'); P.close()
    # a mission that has no winch: a squad dropped on a star simply goes there, a star held does nothing, plates for what is forbidden are away
    P = Phone(b, base, store=store()); match(P, '?mission=m1&nocards&unlock', True); P.wait(400); r = P.js("()=>{const a=window.__so.app,s=a.session,q=s.mine().find(q=>q.unit==='picket'),o=s.view.stars[0];a.r.camera.zoom=.3;a.r.camera.update();a.camTo({x:0,y:0});return [q.x,q.y,o.x,o.y,o.id]}"); P.wait(200); w = lambda x, y: P.js("([x,y])=>{const p=window.__so.app.r.worldToScreen(x,y);return [p.x,p.y]}", [x, y]); q, o = w(r[0], r[1]), w(r[2], r[3]); P.drag([(q[0], q[1] - 30), o]); P.wait(100); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == 'move' and abs(c[0]['x'] - r[2]) < 300, f'no winch in m1: dropped on a star = goes there {c}'); P.tap(o[0], o[1], 900); P.wait(80); ok(not cmds(P), 'and holding the star asks for nothing'); ok(P.js("()=>['.buy','.res','.riv','.sum'].every(k=>{const e=document.querySelector(k);return !e||e.offsetWidth===0||getComputedStyle(e).visibility==='hidden'})"), 'money, building, rivals and the sum are not shown'); ok(not [e for e in P.errors if 'requestFullscreen' not in e], f'no errors {P.errors[:3]}'); P.close()
    # mission 7: squads of the other two peoples, lent for a day
    P = Phone(b, base, 740, 360, store=store()); match(P, '?mission=m7&nocards&unlock&seed=3', True); P.wait(200); P.js("()=>{const a=window.__so.app;while(a.session.view.tick<420)a.session.tick();a.radioQ=[];a.jump=()=>{}}")
    for tag, want in (('la', 'move'), ('lb', 'move'), ('fa', 'launch')):
        P.js("t=>{const a=window.__so.app,s=a.session,q=s.squad(s.view.mission.tags[t]);a.camTo(q)}", tag); P.wait(150); q = P.js("t=>{const a=window.__so.app,s=a.session,b=a.overlay.badges.find(b=>b.q.id===s.view.mission.tags[t]);return b&&[b.bx,b.by,b.q.id]}", tag); P.drag([(q[0], q[1]), (q[0] - 90, q[1] + 30)], hold=True); P.wait(120); P.shot('lent_' + tag); P.t('touchEnd', []); P.wait(80); al = P.js('CMD.slice(-2)'); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == want and (c[0].get('squads') or [c[0].get('squad')]) == [q[2]], f'm7: the lent squad {tag} is dragged: {want} {c or al}'); want == 'launch' and ok(c and c[0]['vx'] < 0, 'and it flies the way the finger went, not the other')
    P.wait(300); ok(P.js("()=>{const a=window.__so.app,s=a.session;s.tick();return a.hud.order.every(i=>s.squad(i).owner===s.me)&&s.squad(s.view.mission.tags.la).owner===2}") and not P.errors, f'they stay out of the strip, no errors {P.errors[:3]}'); P.close()
    # mission 2: the berth's ring lies beside the flagship's emblem
    P = Phone(b, base, 740, 360, store=store()); match(P, '?mission=m2&nocards&unlock&seed=3', True); P.wait(200); r = P.js("()=>{const a=window.__so.app,s=a.session,q=s.squad(s.view.mission.tags.flag);a.radioQ=[];const b=a.overlay.badges.find(b=>b.q.id===q.id),w=a.r.screenToWorld(b.bx+14,b.by+8);s.view.mission.rings=[{id:'berth',x:w.x,y:w.y,r:300,max:640,t0:0,t1:99}];return [b.bx,b.by,w.x,w.y]}"); P.drag([(r[0], r[1]), (r[0] + 14, r[1] + 8)], steps=1); P.wait(80); c = cmds(P); ok(len(c) == 1 and abs(c[0]['x'] - r[2]) < 30 and abs(c[0]['y'] - r[3]) < 30, f'16 px into a marked ring: an order, to its middle {c}')
    P.drag([(r[0], r[1]), (r[0] + 80, r[1] + 40), (r[0] + 6, r[1] + 5)]); P.wait(80); ok(not cmds(P), 'away and back onto the squad: nothing'); P.close()
    # standing right beside the place: a drag of 30 px in every direction, on the smallest screen, still opens the wheel, and what was picked is shown back
    P = Phone(b, base, 740, 360, store=store()); match(P, '?skirmish=man,slow,1&seed=7', True); P.wait(300); lost = []; seen = []
    for i in range(8):
        home(P); q = mine(P)[1]; an = i * math.pi / 4; to = (q['x'] + 30 * math.cos(an), q['y'] + 30 * math.sin(an)); P.js("()=>{const s=window.__so.app.session;if(!s._st)s._st=s.view.stars;s.view.stars=[]}"); P.drag([(q['x'], q['y']), to], hold=True, steps=2)
        try: wheel(P)
        except Exception: lost.append(('no wheel', i * 45)); P.cancel(); cmds(P); continue
        pet, dx, dy = [('fight', 0, -1), ('surround', 1, 0), ('back', 0, 1), ('hold', -1, 0)][i % 4]; [(P.t('touchMove', [(to[0] + dx * 11 * k, to[1] + dy * 11 * k)]), P.wait(25)) for k in range(1, 6)]; P.wait(110); i == 1 and P.shot('wheel30'); P.t('touchEnd', []); P.wait(80); c = cmds(P)
        if not (len(c) == 1 and c[0].get('then') == pet): lost.append((i * 45, pet, c))
        seen.append(P.js("()=>window.__so.app.overlay.words.length>0||!window.__so.app.hud.e.toast.hidden"))
    ok(not lost, f'30 px in eight directions on 740x360: the picked standing order goes out every time {lost}'); ok(seen and all(seen), 'and the pick is shown back at the squad'); P.close()
    # the slow
    P = Phone(b, base, store=store()); match(P, '?skirmish=slow,man,1&seed=7', True); P.wait(400); m = mine(P); q = m[0]; P.drag([(q['x'], q['y']), (q['x'] + 120, q['y'] + 10)], hold=True); P.wait(120); P.shot('circle'); P.t('touchEnd', []); P.wait(80); ok(P.js('!!window.__so.app.input.ring') and not cmds(P), 'slow: a drag draws the circle, no order yet'); e = empty(P)
    r = P.js("()=>{const a=window.__so.app;const c=a.input.ringAt();return a.r.worldToScreen(c.x,c.y)}"); P.drag([(r['x'], r['y']), e], hold=True); P.wait(100); P.shot('will'); P.t('touchEnd', []); P.wait(100); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == 'will' and c[0]['act'] == 'go' and c[0]['r'] > 256, f'drag it: the thought {c}'); ok(P.js('!window.__so.app.input.ring'), 'and the hand is empty again')
    P.js('()=>{for(let i=0;i<3;i++)window.__so.app.session.tick()}'); P.wait(200); w = P.js("()=>{const a=window.__so.app,w=a.session.view.me.will;return w&&a.r.worldToScreen(w.x,w.y)}"); 
    if w: P.tap(w['x'], w['y']); P.wait(80); c = cmds(P); ok([k['type'] for k in c] == ['unwill'], f'tap the middle of it: never mind {c}')
    P.js('()=>{for(let i=0;i<3;i++)window.__so.app.session.tick()}'); P.tap_el('.all'); P.wait(100); ok(P.js('!!window.__so.app.input.ring'), 'the button: a circle around all of it'); P.tap_el('.act[data-a=hold]'); P.wait(120); ok(not cmds(P), 'stay behind: the first tap only says what it means'); P.tap_el('.act[data-a=hold]'); P.wait(80); ok(not cmds(P), 'never the whole army: two squads must stay to fetch the rest'); P.tap_el('.act[data-a=hold]'); P.wait(80); P.js("()=>{const a=window.__so.app.input,o=a.ringAt(),d=a.s.mine().map(q=>Math.hypot(q.x-o.x,q.y-o.y)).sort((x,y)=>x-y);a.ring.r=(d[0]+d[1])/2}"); P.tap_el('.act[data-a=hold]'); P.wait(80); c = cmds(P); ok(len(c) == 1 and c[0]['act'] == 'hold', f'the second does it {c}'); ok(not P.errors, f'no errors {P.errors[:3]}'); P.close()
    # the falling
    P = Phone(b, base, store=store()); match(P, '?skirmish=fall,man,1&seed=7', True); P.wait(400); m = mine(P, 'anchor')
    def pull(q, dx, dy, shot=None): P.drag([(q['x'], q['y']), (q['x'] + dx, q['y'] + dy)], hold=True, steps=6); P.wait(160); a = P.js("(()=>{const a=window.__so.app.input.aim;return a&&{met:a.met,n:a.n,end:a.end,bad:a.bad,at:a.at}})()"); shot and P.shot(shot); P.t('touchEnd', []); P.wait(80); return a
    a = pull(m[0], -15, 3); ok(not cmds(P), 'fall: a pull of 15 px throws nothing'); q = m[0]; P.drag([(q['x'], q['y']), (q['x'] - 60, q['y']), (q['x'] - 6, q['y'])]); P.wait(60); ok(not cmds(P), 'pulled, then back: nothing')
    a = pull(m[0], -88, 0); c = cmds(P); ok(len(c) == 1 and c[0]['type'] == 'launch' and c[0]['vx'] > 0, f'pull left: flies right {c}'); d = P.js("([x,y])=>{const a=window.__so.app;const p=a.r.worldToScreen(x,y);return [p.x,p.y]}", [a['end']['x'], a['end']['y']]); m2 = [k for k in mine(P, 'anchor') if k['id'] != m[0]['id']]
    if m2: k = P.js('window.__so.app.r.worldToScreen(0,0).x-window.__so.app.r.worldToScreen(-256,0).x'); L = P.js("([id,x,y])=>{const a=window.__so.app,q=a.session.squad(id),s=a.input.scale(q);return [(x-q.x)*s.x/4.2,(y-q.y)*s.y/4.2]}", [m2[0]['id'], a['end']['x'], a['end']['y']]); g = math.hypot(*L); u = (g + 20) / g; b2 = pull(m2[0], -L[0] * u, -L[1] * u, 'together'); c = cmds(P); ok(len(c) == 1 and b2['met'], f"second throw to the same place joins the mark: {b2['met']}, {b2['at'] - a['at']} ticks apart")
    P.wait(300); P.shot('ruler'); ok(not P.errors, f'no errors {P.errors[:3]}'); P.close()
    # the Falling: taps gather squads, a tap on the rival's home on the small map throws them all there
    P = Phone(b, base, store=store()); match(P, '?skirmish=fall,man,1&seed=5'); P.wait(500); T = "()=>{const a=window.__so.app,b=a.overlay.badges.find(b=>a.session.own(b.q)&&!a.input.sel.includes(b.q.id)&&!b.lead&&!b.off);return b&&[b.bx,b.by]}"
    for _ in range(3): q = P.js(T); q and P.tap(*q); P.wait(150)
    n = P.js('window.__so.app.input.sel.length'); mm = P.js("()=>{const a=window.__so.app;return a.teach.mini(a.session.view.cores.find(c=>c.owner!==0))}"); P.tap(mm['x'], mm['y']); P.wait(500); c = cmds(P); ok(n == 3 and len(c) == 1 and c[0]['type'] == 'launch' and len(c[0].get('squads', [])) == 3 and 'vx' not in c[0], f'three gathered by taps, one tap on the rival on the small map: one order for all {c}'); ok(P.js('window.__so.app.session.view.me.relays.length') == 3, 'by a stop, both arcs known'); ok(not P.errors, f'no errors {P.errors[:3]}'); P.close()

FREEZE = """()=>{const a=window.__so.app;a.frame=()=>{};window.CLK=1e6;performance.now=()=>window.CLK;Math.random=()=>.5;a.follow=null;const s=a.session;a.homeView(s);a.toast=()=>{};window.STEP=n=>{for(let i=0;i<n&&!s.over();i++){s.tick();window.CLK+=50}a.input.frame(16);a.r.frame({view:s.view,prevView:s.prev,alpha:1,colors:a.colors,me:s.me,dt:.05});a.overlay.frame({alpha:1,now:window.CLK});a.hud.miniT=a.hud.bandT=0;a.hud.touch();a.hud.update(window.CLK)};const flat=e=>e.nodeType===3?JSON.stringify(e.data):e.nodeType!==1?'':'<'+e.tagName+' '+[...e.attributes].map(x=>x.name+'='+JSON.stringify(x.value)).sort().join(' ')+'>'+[...e.childNodes].map(flat).join('')+'</>';window.SEE=()=>[flat(document.getElementById('hud')),...[...document.querySelectorAll('canvas')].map(c=>c.classList.contains('dks')&&c.style.opacity==='0'?'unseen':c.toDataURL())]}"""

def update(b, base):
    # a real Chrome with a profile on disk, two builds of this very tree, and an unfinished match between them. The browser is closed for every "restart"
    import tempfile, shutil, subprocess, threading
    D = tempfile.mkdtemp(prefix='nominal-upd-'); ig = shutil.ignore_patterns('.git', 'node_modules', 'lab', 'shots', 'docs', '__pycache__')
    for v in ('v1', 'v2'): shutil.copytree(ROOT, f'{D}/{v}', ignore=ig)
    open(f'{D}/v2/css/app.css', 'a').write('\n/* next */\n')
    for v in ('v1', 'v2'): subprocess.run(['node', 'tools/build-sw.mjs'], cwd=f'{D}/{v}', check=True, capture_output=True)
    ver = {v: open(f'{D}/{v}/js/ui/version.js').read().split("'")[1] for v in ('v1', 'v2')}; at = {'d': f'{D}/v1'}
    class R(H):
        def translate_path(self, q): self.directory = at['d']; return super().translate_path(q)
    sv = S(('127.0.0.1', 0), R); threading.Thread(target=sv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{sv.server_port}/?sw'; A = 'window.__so.app'; prof = f'{D}/profile'
    SEE = "async()=>({v:(await import('./js/ui/version.js')).VERSION,cur:window.__so.app.screens.cur,playing:!!window.__so.app.session,tick:window.__so.app.session?window.__so.app.session.view.tick:0,ready:!!window.__so.app.updateReady,kept:!!localStorage.getItem('an.match'),caches:(await caches.keys()).filter(k=>k.startsWith('so-')).sort()})"
    def visit(fn, q='', offline=False):
        c = b.browser_type.launch_persistent_context(prof, executable_path='/usr/bin/google-chrome', headless=True, viewport={'width': 740, 'height': 360}, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        try:
            c.add_init_script("if(!localStorage.getItem('an.settings'))localStorage.setItem('an.settings',JSON.stringify({lang:'zh',quality:'low',music:0,sfx:0,hints:false}))"); g = c.pages[0]; c.set_offline(offline); g.goto(url + q); g.wait_for_function(f"window.__so&&{A}&&({A}.session||{A}.screens.cur)", timeout=120000); return fn(g)
        finally: c.close()
    def until(g, f, sec=60):
        t = time.time(); r = None
        while time.time() - t < sec:
            try: r = g.evaluate(SEE)
            except Exception: r = r # it is changing over
            if r and f(r): return r
            g.wait_for_timeout(500)
        return r
    try:
        old = '/home/claude/standing-orders' # the game that stood here before: opened, closed, opened again
        if os.path.isdir(old):
            at['d'] = old; c = b.browser_type.launch_persistent_context(prof, executable_path='/usr/bin/google-chrome', headless=True); g = c.new_page(); g.goto(url); g.wait_for_function("navigator.serviceWorker.controller", timeout=90000); g.close(); c.pages[0].wait_for_timeout(2000); at['d'] = f'{D}/v1'
            g = c.new_page(); g.goto(url); g.wait_for_timeout(8000); was = g.title(); g.close(); c.pages[0].wait_for_timeout(60000); g = c.new_page(); g.goto(url); g.wait_for_timeout(3000); now = g.title(); c.close(); ok('Orders' in was and 'Nominal' in now or '一切正常' in now, f'from the old game to this one without a tap: {was} -> {now}')
        r = visit(lambda g: until(g, lambda r: r['caches'] == ['so-' + ver['v1']] and g.evaluate('!!navigator.serviceWorker.controller'))); ok(r['v'] == ver['v1'], f'first release installed {r}')
        def play(g):
            g.wait_for_function(f"{A}.session&&{A}.session.view.tick>60", timeout=120000); at['d'] = f'{D}/v2'; g.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())"); return until(g, lambda r: r['ready'], 90)
        r = visit(play, '&skirmish=man,slow,1'); ok(r['ready'] and r['v'] == ver['v1'] and r['playing'], f'the next release comes down during a match: nothing changes {r}')
        for i in range(3): r = visit(lambda g: (g.wait_for_timeout(4000), g.evaluate(SEE))[1], offline=i == 1); ok(r['v'] == ver['v1'] and r['kept'] and r['playing'] and r['tick'] > 60, f'start {i + 1} after it{", offline" if i == 1 else ""}: the old release, the same match {r}')
        def title(g): g.wait_for_timeout(6000); g.screenshot(path=os.environ.get('SHOTS', '/tmp/uiq/s') + '/update_held.png'); return {**g.evaluate(SEE), 'foot': g.evaluate("document.querySelector('.foot').textContent"), 'fit': g.evaluate(FIT)}
        r = visit(title, '&title'); ok(r['v'] == ver['v1'] and r['cur'] == 'title' and r['kept'] and r['ready'] and '更新' in r['foot'] and not r['fit'], f'title: resume and the line about the new version, no change by itself {r}')
        def once(g): g.wait_for_timeout(4000); g.evaluate("document.querySelector('.foot .u').click()"); g.wait_for_timeout(2500); return {**g.evaluate(SEE), 'foot': g.evaluate("document.querySelector('.foot').textContent")}
        r = visit(once, '&title'); ok(r['v'] == ver['v1'] and r['kept'] and '没了' in r['foot'], f'one tap only says what it costs {r}'); shutil.copytree(prof, prof + '2', ignore_dangling_symlinks=True, ignore=shutil.ignore_patterns('Singleton*'))
        r = visit(lambda g: (g.wait_for_function(f"{A}.session", timeout=60000), g.evaluate(f"{A}.toTitle()"), until(g, lambda r: r['v'] == ver['v2'] and r['cur'] == 'title'))[2]); ok(r['v'] == ver['v2'] and not r['kept'] and r['caches'] == ['so-' + ver['v2']], f'match given up: the new release at once, the old one cleared away {r}')
        prof = prof + '2'
        def twice(g): g.wait_for_timeout(4000); [(g.evaluate("document.querySelector('.foot .u').click()"), g.wait_for_timeout(300)) for _ in 'ab']; return until(g, lambda r: r['v'] == ver['v2'])
        r = visit(twice, '&title'); ok(r['v'] == ver['v2'] and not r['kept'], f'two taps: changed, the match is gone as he was told {r}')
    finally: sv.shutdown(); shutil.rmtree(D, ignore_errors=True)

def door(b, base):
    for me, foe in (('man', 'slow'), ('slow', 'fall,man'), ('fall', 'man')):
        A, B = [Phone(b, base, store=store(), dpr=1) for _ in 'ab']
        # the browser may shrink the same picture a hair differently in two pages (it keeps half sizes as it likes); drawn from a canvas copy it is always the same
        for P in (A, B): P.p.add_init_script("{const D=CanvasRenderingContext2D.prototype.drawImage,M=new Map();CanvasRenderingContext2D.prototype.drawImage=function(i,...a){if(i instanceof HTMLImageElement&&i.complete&&i.naturalWidth){let c=M.get(i);if(!c){c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;D.call(c.getContext('2d',{willReadFrequently:true}),i,0,0);M.set(i,c)}i=c}return D.call(this,i,...a)}}")
        for P in (A, B): match(P, f'?skirmish={me},{foe},1&seed=11'); P.js('()=>{const a=window.__so.app;cancelAnimationFrame(a.raf)}')
        # both start again from the same first tick, with the same clock; in B the door never closes. Nobody may win early: the hooks are blunt in both
        for P in (A, B): P.js("async()=>{const a=window.__so.app;await a.start({...a.cfg,seed:11})}"); P.js(FREEZE); P.js("()=>{const g=window.__so.app.session.game;for(const c of g.cores){let v=c.grip;Object.defineProperty(c,'grip',{get:()=>v,set:x=>{v=Math.max(x,400)},enumerable:true,configurable:true})}}")
        # the deck: both paint it anew with everything loaded and the light held still, so that what is left to differ is only what a player could see
        if os.environ.get('SKIN') == 'deck': # every people's pictures are fetched when first needed: ask for them all, and go on when the last has come
            for P in (A, B): P.js("()=>{const d=window.__so.app.hud.dk,g=document.createElement('canvas').getContext('2d');for(const [faction,unit] of [['man','picket'],['slow','mote'],['fall','shard']])d.badge(g,0,0,{unit,faction},34);STEP(1)}"); P.p.wait_for_function("(()=>{const d=window.__so.app.hud.dk,g=document.createElement('canvas').getContext('2d');return [['man','picket'],['slow','mote'],['fall','shard']].every(([faction,unit])=>d.badge(g,0,0,{unit,faction},34))})()", timeout=60000); P.p.wait_for_load_state('networkidle'); P.wait(2500); P.p.wait_for_load_state('networkidle')
        for P in (A, B): P.js("()=>{const a=window.__so.app;if(a.hud.dk){const L=a.hud.L;a.hud.dk.light({x:L.W/2-100,y:L.H-L.hc/2-173.205});a.hud.dk.light=()=>{};a.hud.root.classList.remove('drawn');a.hud.dk.clear();a.hud.place()}}"); os.environ.get('SKIN') == 'deck' and (P.p.wait_for_function("document.getElementById('hud').classList.contains('drawn')&&document.querySelector('.dks').width>1", timeout=60000), P.p.wait_for_load_state('networkidle'), P.wait(1500))
        for _ in range(20): # pictures may still be on their way into one of the two pages: begin when both show the same first second of the match
            for P in (A, B): P.js('STEP(1)')
            if A.js('SEE()') == B.js('SEE()'): break
            A.wait(1000)
        B.js("()=>{Object.defineProperty(window.__so.app.session.game,'shutAt',{get:()=>0,set(){},enumerable:true,configurable:true})}"); diff = []; shut = None; seen = 0
        for k in range(400):
            fine = k > 0 and A.js('window.__so.app.session.view.sum.etaLo') < 1200; step = 20 if fine else 200
            for P in (A, B): P.js(f'STEP({step})')
            t = A.js('window.__so.app.session.view.tick'); shut = shut or (A.js('window.__so.app.session.game.shutAt') or None)
            if A.js('window.__so.app.session.over()'): break
            x, y = A.js('SEE()'), B.js('SEE()'); seen += 1
            if x != y: diff.append((t, [i for i, (p, q) in enumerate(zip(x, y)) if p != q]))
            if shut and t < shut + 40: A.shot('door_' + me)
        ok(shut and seen > 40 and not diff, f'{me}: {seen} pictures compared, door closed at tick {shut}, over at {t}; different: {len(diff)} {diff[:4]} {diff[-2:]}'); A.close(); B.close()

FIT = """()=>{const out=[],R=e=>e.getBoundingClientRect(),vis=e=>{const r=R(e);return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('.off')};const st=document.getElementById('stage');
 for(const e of st.querySelectorAll('button,p,b,h1,h3,span,i,.lab,td,th,.teach,.toast')){if(!vis(e)||!e.textContent.trim()||e.closest('.dots'))continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim());if(!own)continue;const r=R(e);if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')out.push('cut: '+e.textContent.slice(0,30));const b=e.closest('button')||e.parentElement,q=R(b);if(b.tagName==='BUTTON'&&(r.left<q.left-1||r.right>q.right+1||r.bottom>q.bottom+2||r.top<q.top-2))out.push('out of button: '+e.textContent.slice(0,30)+' '+Math.round(r.right-q.right));if((r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1)&&!e.closest('.list'))out.push('off screen: '+e.textContent.slice(0,30));}
 const B=[...st.querySelectorAll('button,.mini')].filter(e=>vis(e)&&!e.closest('[hidden]')&&!(st.querySelector('.over')&&e.closest('#hud')));for(const e of B){if(e.matches('.cm-stub'))continue;/* half a pencil: nothing depends on it */const r=R(e),k=e.matches('.rv')?8:e.matches('.qi')?10:0;if(r.width+k<43.5||r.height+k<43.5)out.push('small: '+(e.className||e.textContent).slice(0,20)+' '+Math.round(r.width)+'x'+Math.round(r.height));}
 for(let i=0;i<B.length;i++)for(let j=0;j<i;j++){const a=R(B[i]),b=R(B[j]);if(B[i].contains(B[j])||B[j].contains(B[i])||B[i].closest('.list')&&!B[j].closest('.list'))continue;const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>3&&h>3)out.push('overlap: '+B[i].className+' / '+B[j].className);}
 const T=st.querySelectorAll('.sum,.res,.mapbox,.radio:not([hidden]),.teach:not([hidden]),.strip,.all,.buy,.queue,.big,.goals,.cm-num,.cm-q:not([hidden]),.tms:not([hidden]),.cm-big');for(let i=0;i<T.length;i++)for(let j=0;j<i;j++){const a=R(T[i]),b=R(T[j]);if(!a.width||!b.width||T[i].matches('.away')||T[j].matches('.away')||T[i].matches('.big')||T[j].matches('.big'))continue;const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>(T[i].matches('.teach')||T[j].matches('.teach')?14:2)&&h>2)out.push('plates: '+T[i].className+' / '+T[j].className);}
 /* the campaign map: no name and no number on another, none out of the picture, none cut */ {const N=[...st.querySelectorAll('.mis')].flatMap(m=>[...m.querySelectorAll('b,.num')]).concat([...st.querySelectorAll('.scr h1')].filter(()=>st.querySelector('.mis'))).filter(e=>vis(e)&&e.textContent.trim()),Q=N.map(e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()});N.forEach((e,i)=>{const a=Q[i],n=e.textContent.trim().slice(0,20);if(a.left<-1||a.right>innerWidth+1||a.top<-1||a.bottom>innerHeight+1)if(!e.closest('.list'))out.push('map, off screen: '+n);for(let j=0;j<i;j++){const b=Q[j];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)out.push('map: '+n+' / '+N[j].textContent.trim().slice(0,20))}})}
 return [...new Set(out)]}"""
HIDE = "on=>{Object.defineProperty(document,'hidden',{get:()=>on,configurable:true});Object.defineProperty(document,'visibilityState',{get:()=>on?'hidden':'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"
def life(b, base):
    A = 'window.__so.app'
    # A resume
    P=Phone(b,base,740,360,store=store(lesson=9)); P.p.add_init_script("window.WL=0;try{Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{window.WL++;const l=new EventTarget();l.release=async()=>{if(l.x)return;l.x=1;window.WL--;l.dispatchEvent(new Event('release'))};addEventListener('visibilitychange',()=>{});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!l.x){l.x=1;window.WL--;l.dispatchEvent(new Event('release'))}});return l}}})}catch(e){}")
    P.go('?skirmish=man,slow,1&seed=5&fake=render,audio', UP); P.wait(300); ok(P.js('WL')==1,'wake lock during a match')
    P.js(f"()=>{{const s={A}.session;for(let i=0;i<900;i++){{if(i%90===10){{s.issue({{type:'buy',unit:'picket'}});const o=s.view.stars.find(o=>o.state==='free');s.issue({{type:'winch',star:o.id}});s.issue({{type:'move',squads:[s.mine()[1].id],x:i*3,y:-i}})}}s.tick()}}}}")
    P.js(HIDE,True); P.wait(100); a=P.js(f"[{A}.session.view.tick,{A}.session.sum(),{A}.session.paused,WL]"); ok(a[2] and a[3]==0,f'hidden: paused, lock gone {a}'); P.js(HIDE,False); P.wait(100); ok(P.js('WL')==0,'paused: no lock'); P.shot('paused')
    P.go('?fake=render,audio',UP); P.wait(300); c=P.js(f"[{A}.session.view.tick,{A}.session.sum(),{A}.session.paused,{A}.screens.cur,{A}.session.log.length]"); ok(c[:2]==a[:2] and c[2] and c[3]=='pause',f'reload: same match, paused {c}'); P.shot('rejoined')
    P.tap_el('.pan .go'); P.wait(400); ok(P.js(f"!{A}.session.paused&&{A}.session.view.tick>{a[0]}&&WL===1"),'goes on, lock on')
    P.p.go_back(wait_until='commit') if False else P.js('history.back()'); P.wait(300); ok(P.js(f"{A}.session.paused&&{A}.screens.cur==='pause'"),'back: pause menu')
    P.tap_el('.pan .go'); P.wait(200); P.js('history.back()'); P.wait(300); ok(P.js(f"{A}.session.paused"),'back again: pause menu again')
    P.go('?fake=render,audio&title'); P.wait(300); P.shot('title_rejoin'); ok(P.js("document.querySelector('.menu .hot span').textContent")=='接着打','title offers it')
    P.js("()=>{const K=JSON.parse(localStorage['an.match']);K.sum='x';localStorage['an.match']=JSON.stringify(K)}"); P.go('?fake=render,audio'); P.p.wait_for_function(f"{A}.screens.cur==='title'", timeout=120000); P.wait(300); ok(P.js(f"{A}.screens.cur==='title'&&!document.getElementById('fatal').hidden&&!localStorage['an.match']"),'a broken one is said and dropped'); P.shot('lost'); P.tap(300,200); P.wait(100)
    P.tap_el('.ttl .menu button:last-child'); P.wait(200); ok(P.js(f"{A}.screens.cur")=='options','options'); P.js('history.back()'); P.wait(300); ok(P.js(f"{A}.screens.cur")=='title','back from options: title'); print(P.errors[:4]); P.close()
    # B the ending
    P=Phone(b,base,740,360,store=store(done={f'm{i}':1 for i in range(1,10)},flags={'signed':1,'rest_free':1})); P.go('?fake=render,audio'); P.wait(300); P.shot('title_owed'); ok(P.js(f"{A}.endingOwed()"),'owed'); P.tap_el('.menu .hot'); P.wait(300); P.shot('cut'); t0=time.time()
    P.js(HIDE,True); P.wait(3000); ok(P.js(f"{A}.screens.cur")!='ending','hidden: the black waits'); P.js(HIDE,False); P.p.wait_for_function(f"{A}.screens.cur==='ending'",timeout=5000); P.wait(2600); k=P.js("document.querySelectorAll('.cm-log p').length"); P.js(HIDE,True); P.wait(12000); k2=P.js("document.querySelectorAll('.cm-log p').length"); ok(k==k2 and k>0,f'12 s hidden: no line passes {k} {k2}'); P.js(HIDE,False); P.wait(500); P.shot('ending')
    P.go('?fake=render,audio'); P.wait(300); ok(P.js(f"{A}.endingOwed()"),'killed in the middle: still owed'); P.js(f"{A}.screens.show('campaign')"); P.wait(100); P.shot('campaign_owed'); P.js("(()=>{[...document.querySelectorAll('.mis')][8].click();const g=document.querySelector('.brief .go');g&&g.click()})()"); P.p.wait_for_function(f"{A}.screens.cur==='ending'", timeout=60000); ok(P.js(f"{A}.screens.cur")=='ending','row 9 opens it')
    for i in range(200):
        if P.js("!!document.querySelector('.cm-last button')"): break
        if P.js("!!document.querySelector('.cm-go')"): P.shot('record'); P.tap_el('.cm-go')
        else: P.tap(30,100)
        P.wait(400)
    print('taps',i)
    P.shot('last'); P.js("document.querySelectorAll('.cm-last button')[1].click()"); P.js("()=>{window.SEEN=[];const f=()=>{const g=document.getElementById('gl');window.SEEN.push(getComputedStyle(g).visibility);requestAnimationFrame(f)};f()}"); 
    for i in range(60):
        if P.js(f"{A}.screens.cur")=='title': break
        P.tap(30,100); P.wait(800)
    ok(P.js(f"{A}.screens.cur==='title'&&!!window.__so.progress.flags.lampOut&&!{A}.endingOwed()"),'seen to the end'); P.wait(1500); ok(P.js("window.SEEN.length>20&&window.SEEN.every(v=>v==='hidden')"), 'from the last choice to the dark title the battle and its lamp are never seen again'); P.shot('title_dark')
    P.js(f"{A}.startMission({A}.missions()[0])"); P.wait(300); ok(P.js("Object.keys(window.__so.progress.done).length>0&&!!window.__so.progress.flags.lampOut"),'the first mission opened again after the ending: nothing is put away yet'); ok(P.js(f"{A}.back(),{A}.screens.cur")=='campaign','back from cards');
    P.go('?mission=m1&nocards&unlock&fake=render,audio', UP); P.js(f"()=>{{const s={A}.session;s.advance=()=>1;s.view={{...s.view,result:{{winner:0,reason:'mission',why:'',record:{{}}}}}}}}"); P.js(HIDE, True); P.wait(300); r = P.js("()=>{const p=JSON.parse(localStorage.getItem('an.progress'));return [Object.keys(p.done).join(),!!p.flags.lampOut,!!p.flags.rest_free,!!window.__so.app.session,localStorage.getItem('an.match')]}"); ok(r == ['m1', False, False, False, None], f'won, and gone out of sight before the summary: it is written down at once, and the new campaign is clean {r}'); ok(P.js(f"{A}.unlocked(8)&&!{A}.endingOwed()"), 'nothing locked'); P.js(HIDE, False); print(P.errors[:4]); P.close()

def plates(b, base):
    A = 'window.__so.app'
    for lang in ('zh', 'en'):
        P = Phone(b, base, 740, 360, store=store(lang))
        for m in range(1, 10):
            match(P, f'?mission=m{m}&nocards&unlock&seed=3'); P.js(f"()=>{{const a={A};cancelAnimationFrame(a.raf);a.raf=1;a.jump=()=>{{}}}}"); seen = []
            for upto in (500, 1300, 2600):
                P.js(f"n=>{{const a={A},s=a.session;while(s.view.tick<n&&!s.over())s.tick();const q=s.mine().find(q=>q.unit==='frigate')||s.mine()[1]||s.mine()[0];if(q){{a.input.select([q.id]);s.issue({{type:'move',squads:[q.id],x:q.x+3000,y:q.y}})}}s.tick();for(let i=0;i<3&&s.issue({{type:'buy',unit:s.roster()[0]}}).ok;i++)s.tick();const L=a.radioQ.filter(x=>!x.cap).sort((x,y)=>y.text.length-x.text.length)[0],C=a.radioQ.filter(x=>x.cap).sort((x,y)=>y.text.length-x.text.length)[0];a.hud.teach(null);a.hud.radio(null,null);if(L&&n%1000)a.hud.radio(L.who,L.text,L.letter);else if(C)a.hud.teach(C.text);a.radioQ=[];s.issue=()=>({{ok:true}});a.hud.touch();a.input.frame(16);a.r.frame({{view:s.view,prevView:s.prev,alpha:1,colors:a.colors,me:s.me,dt:.05}});a.overlay.frame({{alpha:1,now:performance.now()}});a.hud.update(performance.now())}}", upto)
                P.wait(80); r = P.js(FIT); P.shot(f'{lang}_m{m}_{upto}'); seen += [f'{upto} {x}' for x in r]
            ok(not seen, f'{lang} m{m}: {seen[:6]}')
        miss = P.js("import('/js/ui/i18n.js').then(m=>[...m.missing])"); ok(not miss, f'{lang} missions: every text exists {miss[:6]}'); ok(not P.errors, f'{lang}: no errors {P.errors[:3]}'); P.close()

def fit(b, base):
    for lang in ('zh', 'en'):
        for w, h in ((740, 360), (915, 412), (1366, 640)):
            P = Phone(b, base, w, h, store=store(lang)); P.go('?title&fake=render,audio'); P.wait(300); A = 'window.__so.app'; tag = f'{lang}_{w}'
            def look(k): P.wait(120); r = P.js(FIT); P.shot(f'{tag}_{k}'); ok(not r, f'{tag} {k}: {r[:5]}')
            look('title')
            for s in ('setup', 'campaign', 'options', 'appendix'): P.js(f"()=>{A}.screens.show('{s}','title')"); look(s)
            P.js(f"()=>{A}.screens.show('appendix','title')"); P.wait(200); r = P.js("()=>{const L=document.querySelector('.apx');L.scrollTop=1e6;const p=L.lastElementChild,q=document.createRange();q.selectNodeContents(p);const a=q.getBoundingClientRect(),b=L.getBoundingClientRect();return [L.children.length,Math.round(b.bottom-a.bottom)]}"); ok(r[0] == 7 and r[1] >= 38, f'{tag} appendix: seven parts, the last line comes clear of the fading edge {r}')
            P.js("()=>{const S=window.__so.progress.setup;S.foes=['fall','man'];S.me='slow';window.__so.app.screens.show('setup')}"); look('three')
            for f, foes in (('man', 'slow'), ('slow', 'fall,man'), ('fall', 'man')):
                match(P, f'?skirmish={f},{foes},1&seed=7'); P.js(f"()=>{{const a={A},s=a.session;for(let i=0;i<700;i++)s.tick();a.input.send({{type:'buy',unit:s.roster()[0]}});a.input.select(s.mine().slice(1,2).map(q=>q.id));a.hud.teach(a.hud.root.ownerDocument.defaultView.T||'{'拖过去，停住，选一条。' if lang == 'zh' else 'Three squads, beside their core.'}');if(s.faction==='slow')a.input.ringAll()}}"); P.wait(300); look(f)
            P.js(f"()=>{{const a={A};a.togglePause(true)}}"); look('pause'); P.js("()=>{const p=[[1,0,0,0],[2000,4,2,8],[6000,12,20,16],[9000,16,36,20],[10400,16,36,20]],a=window.__so.app,s=a.session;a.end();window.R={result:{winner:-1,reason:'noRecord',apparent:0,record:{doorTick:9800,endTick:10660,mass:p,outs:[{tick:10300,p:1,how:'flung'}],pulls:[{tick:1200,p:0,star:1,mass:4,kind:'in',sooner:420},{tick:3300,p:1,star:2,mass:8,kind:'in',sooner:640},{tick:8000,p:1,star:3,mass:8,kind:'in',sooner:150}]}},me:0,players:[{faction:'fall'},{faction:'man'},{faction:'slow'}],colours:a.colors.concat('#7df0d0').slice(0,3),ticks:10660};a.screens.show('result',R)}"); look('result'); [(P.js("([w,x])=>{R.result={...R.result,winner:w,reason:x,tipper:x==='tipped'?1-w:-1,closedFor:860};R.won=w===0;window.__so.app.screens.show('result',R)}", [w, x]), look(f'{x}{w}')) for w, x in ((0, 'tipped'), (1, 'tipped'), (-1, 'draw'))]; P.js("()=>{R.result.closedFor=0;R.result.reason='flung';R.result.winner=0;R.won=true;R.lesson=1;window.__so.app.screens.show('result',R)}"); look('win')
            miss = P.js("import('/js/ui/i18n.js').then(m=>[...m.missing])"); ok(not miss, f'{tag}: every text exists {miss[:6]}'); ok(not P.errors, f'{tag}: no errors {P.errors[:3]}'); P.close()
sv = serve(); base = f'http://127.0.0.1:{sv.server_port}'
with chrome() as b:
    for w in want: globals()[w](b, base)
print(f'{n - len(bad)}/{n} passed'); [print('FAIL', x) for x in bad]; sys.exit(bool(bad))
