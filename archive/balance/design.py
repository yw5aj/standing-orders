# Screening: nine knobs, 2^(9-4) resolution IV in 32 settings, one of which is setting 400 exactly. Best bot against best bot. PLAYS NOTHING.
import json,itertools,numpy as np
B=json.load(open('/home/claude/league/setting_tide.json')); s4=dict(B['settings'][0]); kn=dict(B['knobs'])
kn.update(hullF=dict(at=[f'UNITS.{u}.hp' for u in('shard','stone','needle','anchor')],mode='mul'),slip=dict(at=['SLIP.times'],mode='raw'),flingV=dict(at=['FLING.speed'],mode='raw'),flingD=dict(at=['FLING.dmg'],mode='raw'))
# first = setting 400, second = the other level
K=dict(rateF=(84,75),blast=(1.03,.82),hullF=(1.,.9),hullS=(.88,1.),rateM=(140,126),slope=(.57,.75),slip=(3,2),flingV=(77,51),flingD=(55,40))
n=list(K); S=[]
for i,(a,b,c,d,e) in enumerate(itertools.product((-1,1),repeat=5)):
    v=[a,b,c,d,e,b*c*d*e,a*c*d*e,a*b*d*e,a*b*c*e]
    # turned so that the corner (-1,-1,-1,-1,-1) is setting 400 in every knob: there the products are +1
    v=v[:5]+[-x for x in v[5:]]; t=dict(s4,**{k:K[k][0 if x<0 else 1] for k,x in zip(n,v)}); im,cm=(15,8) if t['slope']==.57 else (19,11)
    t.update(id=500+i,incB=400+26*(25-im),incM=im,capB=500+26*(15-cm),capM=cm,shift=12*(((a*b>0))*2+(c*d>0))); t['_v']=v; S.append(t)
X=np.array([t.pop('_v') for t in S]); assert (X.T@X==32*np.eye(9)).all(); assert all(abs((X[:,i]*X[:,j]*X[:,k]).sum())==0 for i,j,k in itertools.combinations(range(9),3))
z=S[0]; assert all(z[k]==s4[k] for k in s4 if k not in('id','shift')),[(k,z[k],s4[k]) for k in s4 if z.get(k)!=s4[k]]
json.dump(dict(knobs=kn,factors={k:list(v) for k,v in K.items()},settings=S),open('design_L1.json','w'),indent=0); print(len(S),'settings; 400 is',z['id'],'shifts',sorted({t['shift'] for t in S}))
