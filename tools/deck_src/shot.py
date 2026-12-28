import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools')
from ui_harness import chrome
with chrome() as b:
    c=b.new_context(viewport={'width':1830,'height':824}); p=c.new_page(); p.on('console',lambda m:print(m.text)); p.on('pageerror',lambda e:print('ERR',e)); a=sys.argv[1:]
    for u,o in zip(a[::2],a[1::2]):
        p.goto('about:blank'); p.goto('file://'+u); p.wait_for_timeout(500); p.evaluate('document.fonts.ready.then(()=>1)'); p.wait_for_timeout(500); p.screenshot(path=o)
