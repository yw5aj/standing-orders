import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools')
from ui_harness import chrome
with chrome() as b:
    p=b.new_context(viewport={'width':915,'height':400},device_scale_factor=2).new_page(); p.goto('file:///tmp/deck/cmp.html'); p.wait_for_timeout(900); print(p.evaluate("[...document.fonts].map(f=>f.family+':'+f.status)")); p.screenshot(path='/tmp/deck/cmp.png')
