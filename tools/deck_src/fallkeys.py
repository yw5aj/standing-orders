import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
s=serve(); base=f'http://127.0.0.1:{s.server_port}'; A='window.__so.app'
with chrome() as b:
  for l,w,h,o in (('zh-CN',915,412,'new_fall_keys'),('en-US',740,360,'new_fall_keys_en')):
    P=Phone(b,base,w,h,dpr=2,lang=l,store={'an.progress':{'known':{},'flags':{},'done':{},'lesson':9,'matches':3}})
    P.go('?skirmish=fall,slow,1&seed=7&skin=deck&fake=audio'); P.p.wait_for_function("document.querySelector('#hud.drawn') && document.querySelectorAll('.dks')[0].width>400",timeout=120000)
    # 摆拍：只把两个键的“不在”去掉，不改对局
    P.js(f"()=>{{const h={A}.hud,o=h.slot;h.slot=(e,on)=>o.call(h,e,e===h.e.shell||e===h.e.ear?true:on);{A}.input.select({A}.session.mine().slice(1,2).map(q=>q.id));h.touch()}}"); P.wait(2500); P.p.screenshot(path=f'/tmp/deck/{o}.png',timeout=120000); print(P.errors[:4]); P.close()
