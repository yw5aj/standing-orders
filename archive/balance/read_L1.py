import json,numpy as np,collections,csv,sys
from math import sqrt
D=json.load(open('design_L1.json')); S={s['id']:s for s in D['settings']}; F=D['factors']; K=list(F); R=[json.loads(l) for l in open('runs_L1.jsonl')]; bad=[r for r in R if 'crash' in r]; R=[r for r in R if 'crash' not in r]
pr=lambda r:' v '.join(x.split(':')[0] for x in r['pair'].split(' v ')); P=['man v slow','man v fall','slow v fall']; cod={s:np.array([-1. if S[s][k]==F[k][0] else 1. for k in K]) for s in S}
print(len(R),'matches, crashes',len(bad),bad[:1])
def half(r):
    t=max(1,min(8,round(r['tick']/2400))); a,b=r['course'][0][t-1],r['course'][1][t-1]
    if a[0] is None or b[0] is None or r['w'] is None: return None
    l=a[0]+10*a[1]-b[0]-10*b[1]; return None if l==0 else int((l>0)==(r['w']==1))
W={'man v fall':dict(rateF=3,blast=3,hullF=3,rateM=-3),'man v slow':dict(hullS=-3,rateM=-2),'slow v fall':dict(rateF=3,blast=3,hullF=3,hullS=3)}
ACT={'man v slow':['hullS','rateM','slope','slip','flingV','flingD'],'man v fall':['rateF','blast','hullF','rateM','slope','slip','flingV','flingD'],'slow v fall':['rateF','blast','hullF','hullS','slope','slip','flingV','flingD']}
def fit(Q,y,m,sd=8.,names=None):
    one=len({pr(r) for r in Q})==1; on=np.array([float(not one or k in ACT[pr(Q[0])]) for k in K]); X=[np.ones(len(Q))]+list((np.array([cod[r['s']]/2 for r in Q])*on).T); s0=[3.]+[sd/25]*9; mu=[0.]+[m.get(k,0)/25 for k in K]
    def oh(f,s):
        for v in sorted({f(r) for r in Q}): X.append(np.array([float(f(r)==v) for r in Q])); s0.append(s); mu.append(0.)
    oh(lambda r:r['map'],.4); oh(lambda r:r['side'],.2); oh(lambda r:r['s'],.2); oh(lambda r:r['seed'],.5)
    if len({pr(r) for r in Q})>1: oh(pr,.5)
    X=np.array(X).T; s0=np.array(s0); mu=np.array(mu); b=mu.copy(); y=np.array(y,float)
    for _ in range(60):
        p=1/(1+np.exp(-X@b)); H=(X.T*(p*(1-p)))@X+np.diag(1/s0**2); d=np.linalg.solve(H,X.T@(y-p)-(b-mu)/s0**2); b+=d
        if abs(d).max()<1e-8: break
    V=np.linalg.inv(H); return b,V
rows=[]; tab={}
for name,Q,y in [(p,[r for r in R if pr(r)==p and r['w'] is not None],None) for p in P]+[('leader at half',[r for r in R if half(r) is not None],1)]:
    y=[half(r) for r in Q] if y else [r['w'] for r in Q]; b,V=fit(Q,y,W.get(name,{}) ,8. if name in P else 6.); A=np.array(y,float); C=np.array([cod[r['s']] for r in Q]); q=100*A.mean(); s500=[v for v,r in zip(y,Q) if r['s']==500]
    print(f'\n{name}: mean over all settings {q:.0f} % of {len(Q)} (+-{128*sqrt(q/100*(1-q/100)/len(Q)):.0f}); setting 400 itself {sum(s500)}/{len(s500)}'); f=4*(q/100)*(1-q/100)*25
    for i,k in enumerate(K):
        if name in P and k not in ACT[name]: continue
        raw=100*(A[C[:,i]>0].mean()-A[C[:,i]<0].mean()); se=100*sqrt(q/100*(1-q/100)*4/len(Q)); e,s=f*b[1+i],f*sqrt(V[1+i,1+i]); tab[k,name]=(raw,se,e,s); print(f'  {k:7s} {F[k][0]}>{F[k][1]}: raw {raw:+5.1f} (se {se:.1f}{" *" if abs(raw)>1.645*se else ""})  fitted {e:+5.1f} 80% {e-1.28*s:+.0f}..{e+1.28*s:+.0f}')
        rows.append(dict(knob=k,setting400=F[k][0],other=F[k][1],outcome=name,raw=round(raw,1),se=round(se,1),fitted=round(e,1),lo80=round(e-1.28*s,1),hi80=round(e+1.28*s,1)))
    z=np.array([1.]+list(-np.ones(9)/2)); 
    if name in P: o=b[0]+z[1:]@b[1:10]; so=sqrt(z@V[:10,:10]@z); print('  fitted at setting 400: %.0f (%.0f..%.0f)'%tuple(100/(1+np.exp(-(o+x*so))) for x in(0,-1.28,1.28)))
csv.DictWriter(open('effects_L1.csv','w'),rows[0].keys()).writeheader(); csv.DictWriter(open('effects_L1.csv','a'),rows[0].keys()).writerows(rows)
print('\nmaps',{p:{m:'%d/%d'%(sum(r['w']==1 for r in R if pr(r)==p and r['map']==m and r['w'] is not None),sum(1 for r in R if pr(r)==p and r['map']==m and r['w'] is not None)) for m in('pair','ring','bridge')} for p in P})
for p in P: Q=[r for r in R if pr(r)==p]; t=sorted(r['tick']/1200 for r in Q); print(p,'draws',sum(r['w'] is None for r in Q),'ends',dict(collections.Counter(r['by'] for r in Q)),'minutes median %.1f, 10-90 %% %.1f-%.1f, over before 3:00: %d, still going at 6:30: %d'%(t[len(t)//2],t[len(t)//10],t[9*len(t)//10],sum(x<3 for x in t),sum(x>6.5 for x in t)))
def idle(key,fac,flt=lambda r:1):
    v=[r[key][j] for r in R if r.get(key) and flt(r) for j,f in enumerate(pr(r).split(' v ')) if f==fac]; return '%d (10-90 %%: %d-%d, n %d)'%(np.median(v),np.quantile(v,.1),np.quantile(v,.9),len(v)) if v else '-'
for f in('man','slow','fall'): print('idle energy',f,'| 4:00',idle('i4',f),'| 5:00',idle('idle',f),'| 7:00',idle('i7',f),'| at setting 400: 4:00',idle('i4',f,lambda r:r['s']==500),'7:00',idle('i7',f,lambda r:r['s']==500))
