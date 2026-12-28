import sys,os; os.environ['NOWAIT']='1'; sys.path.insert(0,'/home/claude/nominal/tools'); sys.dont_write_bytecode=True
from ui_harness import *
s=serve(); base=f'http://127.0.0.1:{s.server_port}'
with chrome() as b:
    P=Phone(b,base,915,412,dpr=2,lang='en-US',store={'an.progress':{'known':{},'flags':{},'done':{},'lesson':9,'matches':3}}); P.go('?skirmish=fall,slow,1&seed=7&fake=audio,render'); P.wait(2500)
    print(P.js("[...document.querySelectorAll('.cell')].map(c=>{const l=c.querySelector('.lb'),a=c.getBoundingClientRect(),q=l.getBoundingClientRect(),s=getComputedStyle(l);return [l.textContent,a.left,a.right,q.left,q.right,s.letterSpacing,s.width,s.fontSize,s.fontFamily.slice(0,20)]})"))
