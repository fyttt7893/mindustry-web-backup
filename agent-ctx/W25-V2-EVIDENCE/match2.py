from PIL import Image
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

grid=np.load('watergrid.npy')
G=(grid>0).astype(np.float32)
GS=(grid==1).astype(np.float32)   # shallow

def load(f):
    a=np.asarray(Image.open(f).convert('RGB')).astype(int)
    g=a[50:750,190:1090]
    b=g[:,:,2]-g[:,:,0]
    water=(b>25)&(g[:,:,2]>60)
    shallow=(b>65)&(g[:,:,2]>110)
    fog=(g.max(axis=2)<30)&((g[:,:,2]-g[:,:,0])<20)
    sl=slice(130,570); sc=slice(130,770)
    return water[sl,sc], shallow[sl,sc], fog[sl,sc]

def resize_bool(m, wt, ht):
    h,w=m.shape
    ys=np.linspace(0,h,ht+1).round().astype(int); xs=np.linspace(0,w,wt+1).round().astype(int)
    out=np.zeros((ht,wt),np.float32)
    for i in range(ht):
        for j in range(wt):
            out[i,j]=m[ys[i]:ys[i+1],xs[j]:xs[j+1]].mean()
    return out

def topmax(score, n=6, r=10):
    s=score.copy(); out=[]
    for _ in range(n):
        idx=np.unravel_index(np.argmax(s),s.shape)
        out.append((float(s[idx]),int(idx[1]),int(idx[0])))
        y0=max(0,idx[0]-r); y1=idx[0]+r+1; x0=max(0,idx[1]-r); x1=idx[1]+r+1
        s[y0:y1,x0:x1]=0
    return out

def match(f, slist):
    water,shallow,fog=load(f)
    Hc,Wc=water.shape
    results={}
    for s in slist:
        wt=int(round(Wc/s)); ht=int(round(Hc/s))
        if wt<9 or ht<9: continue
        tw=resize_bool(water,wt,ht)>=0.5
        ts=resize_bool(shallow,wt,ht)>=0.5
        tf=resize_bool(fog,wt,ht)>=0.5
        tA=tw&~tf; nA=tA.sum()
        tS=(ts&~tf); nS=tS.sum()
        wins=sliding_window_view(G,(ht,wt)); S=(wins>0).astype(np.float32)
        winsS=sliding_window_view(GS,(ht,wt)); SS=(winsS>0).astype(np.float32)
        inter=(S*tA).sum(axis=(2,3)); union=S.sum(axis=(2,3))+nA-inter
        iou_w=inter/(union+1e-6)
        interS=(SS*tS).sum(axis=(2,3)); unionS=SS.sum(axis=(2,3))+nS-interS
        iou_s=interS/(unionS+1e-6)
        comb=0.6*iou_w+0.4*iou_s
        results[s]=(comb,iou_w,iou_s)
    return results
