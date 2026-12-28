# chances of passing the confirmation rule, by simulation. 9 bot pairings a pair; best v best 108, the other eight 36 = 396 a pair
import numpy as np
from math import sqrt
r=np.random.default_rng(2); n=np.array([108]+[36]*8); Z=1.2816
def wil(w,n): p=w/n; d=1+Z*Z/n; c=(p+Z*Z/2/n)/d; h=Z*np.sqrt(p*(1-p)/n+Z*Z/4/n/n)/d; return c-h,c+h
def sim(mean,cellsd,N=20000,best=None):
    p=np.empty((N,3,9)); p[:]=50+np.array(mean)[None,:,None]-50+cellsd*r.standard_normal((N,3,9)); 
    if best is not None: p[:,:,0]=np.array(best)
    p=np.clip(p,3,97)/100; w=r.binomial(n,p); q=w/n; lo,hi=wil(w[:,:,0],n[0]); a=q.mean(2); se=np.sqrt((q*(1-q)/n).sum(2))/9
    A=((a-Z*se>.4)&(a+Z*se<.6)).all(1); Bp=((q[:,:,0]>=.4)&(q[:,:,0]<=.6)).all(1); Bi=((lo>.4)&(hi<.6)).all(1); l,h=wil(w,n); C=((l<=.7)&(h>=.3)).all((1,2)); Cp=((q>=.3)&(q<=.7)).all((1,2)); return [round(float(x.mean()),2) for x in(A,Bi,Bp,C,Cp,A&Bp&C)]
print('average interval | best interval | best point | no cell surely out | every cell point in 30-70 | A and Bp and C')
for m,s,b in(((50,50,50),0,None),((50,50,50),5,(50,50,50)),((50,50,50),8,(50,50,50)),((53,47,50),5,(54,46,50)),((55,50,45),5,(56,50,44)),((60,50,50),0,(60,50,50)),((50,50,50),5,(62,50,50))): print(m,s,b,sim(m,s,best=b))
print('screening: one main effect +-%.1f (80 %%), 384 a pair, high minus low'%(1.2816*100/sqrt(384)))
