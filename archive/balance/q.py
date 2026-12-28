import json,sys,collections,numpy as np
from math import sqrt
def rd(f): return [json.loads(l) for l in open(f)]
def eff(d,f,ks):
    S={s['id']:s for s in json.load(open(d))['settings']}; R=[r for r in rd(f) if r['w'] is not None]; y=np.array([r['w'] for r in R],float); q=y.mean(); se=100*sqrt(4*q*(1-q)/len(y)); print(f,'mean %.0f n %d se of an effect %.0f'%(100*q,len(y),se))
    for k in ks:
        lv=sorted({S[r['s']][k] for r in R}); a=np.array([S[r['s']][k]==lv[0] for r in R]); print('  %s %s -> %s: %+.0f'%(k,lv[1],lv[0],100*(y[a].mean()-y[~a].mean())))
    g=collections.defaultdict(list); [g[r['ba'][5:],r['bb'][5:]].append(r['w']) for r in R]; print('  ',{' v '.join(k):'%d/%d'%(sum(v),len(v)) for k,v in g.items()})
    g=collections.defaultdict(list); [g[r['s']].append(r['w']) for r in R]; print('  ',{k:'%d/%d'%(sum(v),len(v)) for k,v in sorted(g.items())})
if __name__=='__main__':
    eff('design_L2bF.json','runs_L2bF.jsonl',['rateF','blast','land','costF']); eff('design_L2bS.json','runs_L2bS.jsonl',['rateF','blast','share','costF']); eff('design_L2bM.json','runs_L2bM.jsonl',['hullS'])
