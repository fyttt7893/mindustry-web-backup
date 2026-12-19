from PIL import Image
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

grid=np.load('/tmp/w25/v2/watergrid.npy')
G=(grid>0).astype(np.float32)     # any water
GS=(grid==1).astype(np.float32)   # shallow only

def load(f):
    a=np.asarray(Image.open('/tmp/w25/v2/'+f).convert('RGB')).astype(int)
    g=a[50:750,190:1090]                      # game area 900x700
    b=g[:,:,2]-g[:,:,0]
    water=(b>25)&(g[:,:,2]>60)
    shallow=(b>65)&(g[:,:,2]>110)
    fog=(g.max(axis=2)<30)&((g[:,:,2]-g[:,:,0])<20)
    # central crop avoiding HUD: rows 130..570, cols 130..745  (615x440)
    w=water[130:570,130:745][::-1]            # vertical flip: screen->world orientation
    s=shallow[130:570,130:745][::-1]
    f=fog[130:570,130:745][::-1]
    return w,s,f

def resize_bool(m, wt, ht):
    h,w=m.shape
    ys=np.linspace(0,h,ht+1).round().astype(int); xs=np.linspace(0,w,wt+1).round().astype(int)
    out=np.zeros((ht,wt),np.float32)
    for i in range(ht):
        for j in range(wt):
            out[i,j]=m[ys[i]:ys[i+1],xs[j]:xs[j+1]].mean()
    return out

def scores_at(f, s):
    water,shallow,fog=load(f)
    Hc,Wc=water.shape
    wt=int(round(Wc/s)); ht=int(round(Hc/s))
    if wt<9 or ht<9 or wt>220 or ht>220: return None
    tw=resize_bool(water,wt,ht)>=0.5
    ts=resize_bool(shallow,wt,ht)>=0.5
    tf=resize_bool(fog,wt,ht)>=0.5
    tA=tw&~tf; tS=ts&~tf
    nA=int(tA.sum()); nS=int(tS.sum())
    S=(sliding_window_view(G,(ht,wt))>0).astype(np.float32)
    SS=(sliding_window_view(GS,(ht,wt))>0).astype(np.float32)
    inter=(S*tA).sum(axis=(2,3)); union=S.sum(axis=(2,3))+nA-inter
    iou_w=inter/(union+1e-6)
    interS=(SS*tS).sum(axis=(2,3)); unionS=SS.sum(axis=(2,3))+nS-interS
    iou_s=interS/(unionS+1e-6)
    comb=0.6*iou_w+0.4*iou_s
    return comb,iou_w,iou_s,wt,ht

def best(f, slist, topn=3, rad=12):
    rows=[]
    for s in slist:
        r=scores_at(f,s)
        if r is None: continue
        comb,iw,iss,wt,ht=r
        sc=comb.copy()
        for _ in range(topn):
            idx=np.unravel_index(np.argmax(sc),sc.shape)
            rows.append(dict(comb=float(comb[idx]), iw=float(iw[idx]), ish=float(iss[idx]),
                             s=float(s), x=int(idx[1]), y=int(idx[0]), wt=wt, ht=ht))
            y0=max(0,idx[0]-rad); y1=idx[0]+rad+1; x0=max(0,idx[1]-rad); x1=idx[1]+rad+1
            sc[y0:y1,x0:x1]=-1
    return sorted(rows,key=lambda r:-r['comb'])

def report(f, rows, n=4):
    print('==',f)
    for r in rows[:n]:
        print('   comb=%.3f  iouW=%.3f  iouSh=%.3f  s=%.2f  TLtile=(%d,%d)  win=%dx%d'%(
            r['comb'],r['iw'],r['ish'],r['s'],r['x'],r['y'],r['wt'],r['ht']))
