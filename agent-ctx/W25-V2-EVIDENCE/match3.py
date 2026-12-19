from PIL import Image
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

grid=np.load('/tmp/w25/v2/watergrid.npy')
G=(grid>0).astype(np.float32)
GS=(grid==1).astype(np.float32)

def load(f):
    a=np.asarray(Image.open('/tmp/w25/v2/'+f).convert('RGB')).astype(int)
    g=a[50:750,190:1090]
    b=g[:,:,2]-g[:,:,0]
    water=(b>25)&(g[:,:,2]>60)
    shallow=(b>65)&(g[:,:,2]>110)
    fog=(g.max(axis=2)<30)&((g[:,:,2]-g[:,:,0])<20)
    w=water[130:570,130:770][::-1]; s=shallow[130:570,130:770][::-1]; f=fog[130:570,130:770][::-1]
    return w,s,f

def resize_bool(m, wt, ht):
    h,w=m.shape
    ys=np.linspace(0,h,ht+1).round().astype(int); xs=np.linspace(0,w,wt+1).round().astype(int)
    out=np.zeros((ht,wt),np.float32)
    for i in range(ht):
        for j in range(wt):
            out[i,j]=m[ys[i]:ys[i+1],xs[j]:xs[j+1]].mean()
    return out

def scores(f, s):
    water,shallow,fog=load(f)
    Hc,Wc=water.shape
    wt=int(round(Wc/s)); ht=int(round(Hc/s))
    if wt<9 or ht<9 or wt>230 or ht>230: return None
    tw=resize_bool(water,wt,ht)>=0.5
    ts=resize_bool(shallow,wt,ht)>=0.5
    tf=resize_bool(fog,wt,ht)>=0.5
    tA=tw&~tf; nA=float(tA.sum())
    tS=ts&~tf; nS=float(tS.sum())
    S=(sliding_window_view(G,(ht,wt))>0).astype(np.float32)
    SS=(sliding_window_view(GS,(ht,wt))>0).astype(np.float32)
    inter=(S*tA).sum(axis=(2,3)); union=S.sum(axis=(2,3))+nA-inter
    iou_w=inter/(union+1e-6)
    interS=(SS*tS).sum(axis=(2,3)); unionS=SS.sum(axis=(2,3))+nS-interS
    iou_s=interS/(unionS+1e-6)
    comb=0.6*iou_w+0.4*iou_s
    return comb,iou_w,iou_s,wt,ht

def best(f, slist, topn=3, rad=10):
    water,_,_=load(f); Hc,Wc=water.shape
    rows=[]
    for s in slist:
        r=scores(f,s)
        if r is None: continue
        comb,iw,iss,wt,ht=r
        sc=comb.copy()
        for _ in range(topn):
            idx=np.unravel_index(np.argmax(sc),sc.shape)
            rows.append((float(comb[idx]),float(iw[idx]),float(iss[idx]),float(s),int(idx[1]),int(idx[0]),wt,ht))
            y0=max(0,idx[0]-rad); y1=idx[0]+rad+1; x0=max(0,idx[1]-rad); x1=idx[1]+rad+1
            sc[y0:y1,x0:x1]=-1
    return sorted(rows,reverse=True)

if __name__=='__main__':
    import json,sys
    shots=['java-water-edge-1.png','java-water-edge-2.png','java-water-edge-3.png','java-deep-shallow.png']
    slist=np.arange(42.0,54.01,0.5)
    out={}
    for f in shots:
        rows=best(f,slist,topn=3)
        print('==',f)
        for r in rows[:5]:
            print('   comb %.3f (w %.3f sh %.3f) s=%.1f TLtile (%d,%d) win %dx%d'%r)
        out[f]=rows[:5]
    json.dump({f:[[round(x,4) if isinstance(x,float) else x for x in r] for r in rows[:5]] for f,rows in out.items()},open('/tmp/w25/v2/match3.json','w'),indent=1)
