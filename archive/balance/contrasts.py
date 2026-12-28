import json,numpy as np,itertools
from math import sqrt
D=json.load(open('design_L1.json')); S={s['id']:s for s in D['settings']}; F=D['factors']; K=list(F); R=[json.loads(l) for l in open('runs_L1.jsonl')]
P={'man:best/dark v slow:best/stones':('man v slow',['hullS','rateM','slope','slip','flingV','flingD']),'man:best/dark v fall:best/g3net':('man v fall',['rateF','blast','hullF','rateM','slope','slip','flingV','flingD']),'slow:best/stones v fall:best/g3net':('slow v fall',['rateF','blast','hullF','hullS','slope','slip','flingV','flingD'])}
ids=sorted(S); C=np.array([[1 if S[i][k]!=F[k][0] else -1 for k in K] for i in ids]); base=C[:,:5]
def cols():
    for r in range(1,6):
        for c in itertools.combinations(range(5),r): yield c,np.prod(base[:,c],axis=1)
allz=[]
for p,(n,act) in P.items():
    y=np.array([np.mean([r['w'] for r in R if r['pair']==p and r['s']==i]) for i in ids]); q=y.mean(); se=100*sqrt(q*(1-q)*4/384); out=[]
    for c,v in cols():
        m=[k for j,k in enumerate(K) if abs((C[:,j]*v).sum())==32]; e=100*2*(y*v).mean()*(np.sign((C[:,K.index(m[0])]*v).sum()) if m else 1); out.append((e/se,m[0] if m else '',c))
    main={m:z for z,m,_ in out if m}; rest=[z for z,m,_ in out if not m]; nul=[z for z,m,_ in out if m and m not in act]; blk=[z for z,m,c in out if c in((0,1),(2,3),(0,1,2,3))]
    allz+= [z for z,m,c in out if (not m or m not in act) and c not in((0,1),(2,3),(0,1,2,3))]
    print(n,'mean %.1f se %.1f'%(100*q,se),'| idle knobs z',[round(float(z),1) for z in nul],'| 19 empty contrasts rms %.2f'%np.sqrt(np.mean([z*z for z,m,c in out if not m and c not in((0,1),(2,3),(0,1,2,3))])),'| seed blocks z',[round(float(z),1) for z in blk])
    print('   ',{k:'%+.0f (z %+.1f)'%(main[k]*se,main[k]) for k in act})
print('all empty contrasts: n',len(allz),'rms %.2f'%np.sqrt(np.mean(np.square(allz))))
