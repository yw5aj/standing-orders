import json,numpy as np,collections,sys,os
from math import sqrt
from scipy.stats import norm
KN=dict(hullS=(.93,.04),threads=(7.62,.225),hullF=(.94,.06),incB=(540,60),rateF=(78,5),rateM=(140,8),blast=(.92,.12),costF=(1.05,.05),land=(25,15),share=(17,12)); P=['man v slow','man v fall','slow v fall']
ACT={'man v slow':['hullS','threads','incB','rateM'],'man v fall':['hullF','incB','rateF','rateM','blast','costF','land'],'slow v fall':['hullS','threads','hullF','incB','rateF','blast','costF','share']}
CE={'man v slow':['mm','ms'],'man v fall':['mm','ms','sm','ss'],'slow v fall':['mm','sm']}; NS={'man v slow':[198,198],'man v fall':[108,96,96,96],'slow v fall':[198,198]}
# weak priors: points for one unit above (old direction, small), sd 8 points
MU={'man v slow':dict(hullS=-4,threads=-6,rateM=2),'man v fall':dict(hullF=-4,rateF=-5,rateM=2,blast=-3,costF=4,land=-2),'slow v fall':dict(hullS=6,threads=6,hullF=-3,rateF=-3,blast=-3,costF=3,share=-7)}
def load(files):
    S={};R=[]
    for d,o in files:
        if not os.path.exists(o): continue
        for s in json.load(open(d))['settings']: S[s['id']]=s
        for l in open(o):
            r=json.loads(l)
            if 'crash' in r: print('CRASH',r); continue
            r.setdefault('w',None); a,b=r['pair'].split(' v '); r['p']=a.split(':')[0]+' v '+b.split(':')[0]; r['c']=('m' if 'main' in a else 's')+('m' if 'main' in b else 's'); R.append(r) if r['c'] in CE[r['p']] else 0
    seen=set(); U=[]
    for r in R:
        k=(r['p'],r['c'],r['seed'],r['tick'],str(r['course']))
        if k not in seen: seen.add(k); U.append(r)
    for t in S.values(): t.setdefault('costF',1.); t.setdefault('land',40)
    return S,U
def vec(s,p): return np.array([(s.get(k,KN[k][0])-KN[k][0])/KN[k][1] for k in ACT[p]])
def fit(S,R,p,ex=.12):
    Q=[r for r in R if r['p']==p and r['w'] is not None]; X=[np.ones(len(Q))]+list(np.array([vec(S[r['s']],p) for r in Q]).T); sd=[2.]+[8/25]*len(ACT[p]); mu=[0.]+[MU[p].get(k,0)/25 for k in ACT[p]]
    def oh(f,s,lv=None):
        for v in lv or sorted({f(r) for r in Q}): X.append(np.array([float(f(r)==v) for r in Q])); sd.append(s); mu.append(0.)
    oh(lambda r:r['c'],.4,CE[p]); oh(lambda r:r['map'],.35); oh(lambda r:r['side'],.2); oh(lambda r:str([round(v,3) for v in vec(S[r['s']],p)]),ex); oh(lambda r:r['seed'],.35)
    X=np.array(X).T; sd=np.array(sd); mu=np.array(mu); y=np.array([r['w'] for r in Q],float); b=mu.copy()
    for _ in range(60):
        q=1/(1+np.exp(-X@b)); H=(X.T*(q*(1-q)))@X+np.diag(1/sd**2); d=np.linalg.solve(H,X.T@(y-q)-(b-mu)/sd**2); b+=d
        if abs(d).max()<1e-8: break
    return b,np.linalg.inv(H),len(Q)
def pred(F,s,p,rng=np.random.default_rng(0),n=1500,ex=.12): # draws of the four cells
    b,V,_=F[p]; D=rng.multivariate_normal(b,V,n); k=1+len(ACT[p]); e=D[:,0]+D[:,1:k]@vec(s,p)+D[:,k+len(CE[p]):k+len(CE[p])+3].mean(1)+D[:,k+len(CE[p])+3:k+len(CE[p])+5].mean(1)+ex*rng.standard_normal(n); return np.stack([100/(1+np.exp(-(e+D[:,k+j])/1.03)) for j in range(len(CE[p]))],1)
def half(r):
    t=max(1,min(8,round(r['tick']/2400))); a,b=r['course'][0][t-1],r['course'][1][t-1]
    if a[0] is None or b[0] is None or r['w'] is None: return None
    l=a[0]+10*a[1]-b[0]-10*b[1]; return None if l==0 else int((l>0)==(r['w']==1))
def chance(F,s): # to pass rules 1-3 of step 3
    ok=1; rng=np.random.default_rng(5); out={}
    for p in P:
        x=pred(F,s,p,rng); n=np.array(NS[p]); se=np.sqrt(np.clip(x*(100-x),400,2500)/n); q=x+se*rng.standard_normal(x.shape); a=q.mean(1); sa=np.sqrt((se**2).sum(1))/len(n); ok=ok*((a-1.28*sa>40)&(a+1.28*sa<60)&(abs(q[:,0]-50)<=10)&(q-1.28*se<70).all(1)&(q+1.28*se>30).all(1)); out[p]=x
    return ok.mean(),out
def show(F,s,t):
    c,o=chance(F,s); print(t,{k:s[k] for k in KN},'chance %.2f'%c); 
    for p in P: x=o[p]; print('    %-12s average %.0f (%.0f..%.0f) | %s'%(p,x.mean(),*np.quantile(x.mean(1),[.1,.9]),' '.join('%s %.0f (%.0f..%.0f)'%(c,x[:,j].mean(),*np.quantile(x[:,j],[.1,.9])) for j,c in enumerate(CE[p]))))
    return c
def table(S,R,ids=None):
    for s in ids or sorted({r['s'] for r in R}):
        print(s,{k:S[s][k] for k in KN}); 
        for p in P:
            o=[]
            for c in('mm','ms','sm','ss'): v=[r['w'] for r in R if r['s']==s and r['p']==p and r['c']==c and r['w'] is not None]; o.append(f'{c} {sum(v)}/{len(v)}')
            v=[r['w'] for r in R if r['s']==s and r['p']==p and r['w'] is not None]; print('    %-12s %3.0f  '%(p,100*np.mean(v)),' '.join(o))
def extra(R):
    H=[half(r) for r in R if half(r) is not None]; print('leader at half wins %.0f %% of %d; draws %d of %d; ends %s'%(100*np.mean(H),len(H),sum(r['w'] is None for r in R),len(R),dict(collections.Counter(r['by'] for r in R))))
    for f in('man','slow','fall'): print('  idle',f,{k:int(np.median([r[k][j] for r in R if r.get(k) for j,x in enumerate(r['p'].split(' v ')) if x==f])) for k in('i4','idle','i7')},end='')
    t=sorted(r['tick']/1200 for r in R); print('\n  length median %.1f, 10-90 %% %.1f-%.1f'%(t[len(t)//2],t[len(t)//10],t[9*len(t)//10]))
FILES=[(f'design_L2{x}.json',f'runs_L2{y}.jsonl') for x,y in(('a','a'),('bF','bF'),('bS','bS'),('bM','bM'),('c','cF'),('c','cS'),('cM','cM'),('d','dF'),('d','dS'),('dM','dM'))]
def main():
    S,R=load(FILES); F={p:fit(S,R,p) for p in P}
    for p in P: b,V,n=F[p]; print(p,n,', '.join('%s %+.0f±%.0f'%(k,25*b[1+i],32*sqrt(V[1+i,1+i])) for i,k in enumerate(ACT[p])))
    return S,R,F
def solve(F,base,free,box,cost=.6):
    from scipy.optimize import minimize
    def L(z):
        s=dict(base,**{k:box[k][0]+(box[k][1]-box[k][0])*float(np.clip(v,0,1)) for k,v in zip(free,z)}); c=0
        for p in P: b=F[p][0]; k=1+len(ACT[p]); e=b[0]+b[1:k]@vec(s,p); x=100/(1+np.exp(-(e+b[k:k+len(CE[p])]))); c+=(x.mean()-50)**2+.5*(x[0]-50)**2+.25*np.maximum(0,abs(x-50)-12).max()**2
        return c+cost*sum(((s[k]-base[k])/KN[k][1])**2 for k in free)
    q=min((minimize(L,z,method='L-BFGS-B',bounds=[(0,1)]*len(free)) for z in np.random.default_rng(3).uniform(.1,.9,(12,len(free)))),key=lambda q:q.fun); return dict(base,**{k:box[k][0]+(box[k][1]-box[k][0])*float(v) for k,v in zip(free,q.x)}),q.fun
def clean(s,i,shift=0):
    s=dict(s,id=i,shift=shift); 
    for k in('rateM','rateF','share','land'): s[k]=round(s[k])
    s['incB']=10*round(s['incB']/10); 
    for k in('hullS','hullF','blast','costF'): s[k]=round(s[k],2)
    s['threads']=round(s['threads'],1); q=s['threads']; s.update(link=round(256*q),root=round(256*(2*q-2)),cut=round(20*(8+4*(q-7)))); return s
if __name__=='__main__':
    S,R,F=main(); extra(R); 
    for i in(780,781): show(F,S[i],str(i))
    b=dict(S[780],blast=1.,share=30)
    for h in(.93,.95,.97):
        for rf in(70,74):
            for c in(1.05,1.1): show(F,dict(b,hullS=h,rateF=rf,costF=c),'>>')
