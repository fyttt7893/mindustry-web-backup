#!/usr/bin/env python3
"""W25-V2b: collect top localization candidates (camera+zoom) per Java shot."""
import json
import numpy as np
from PIL import Image

V = '/tmp/w25/v2/'
grid = np.load(V + 'watergrid.npy')
G = grid > 0
PRIOR = {'java-water-edge-1.png': (101.0, 197.5), 'java-water-edge-2.png': (155.0, 182.5),
         'java-water-edge-3.png': (167.0, 30.5), 'java-deep-shallow.png': (115.0, 209.5)}

def screen_water(img):
    a = np.asarray(Image.open(V + img).convert('RGB')).astype(int)
    sub = a[50:750, 190:1090]
    b = sub[:, :, 2] - sub[:, :, 0]
    w = (b > 25) & (sub[:, :, 2] > 60)
    fog = (sub.max(axis=2) < 30) & (b < 20)
    w = w & ~fog
    m = w[::4, ::4]
    ys, xs = np.where(m)
    return 190 + xs * 4 + 2, 50 + ys * 4 + 2

out = {}
for f, prior in PRIOR.items():
    scr_x, scr_y = screen_water(f)
    cands = []
    for s in [44.0, 46.0, 48.0, 50.0]:
        z = s / 8.0
        for dx in np.arange(-10, 10.01, 0.5):
            for dy in np.arange(-10, 10.01, 0.5):
                cx, cy = prior[0] + dx, prior[1] + dy
                wx = cx + (scr_x - 640) / z / 8.0
                wy = cy - (scr_y - 400) / z / 8.0
                ix = np.floor(wx).astype(int); iy = np.floor(wy).astype(int)
                ok = (ix >= 0) & (ix < 256) & (iy >= 0) & (iy < 256)
                if ok.sum() < 100:
                    continue
                hit = G[iy[ok], ix[ok]].sum() / ok.sum()
                cands.append((hit, float(cx), float(cy), s))
    cands.sort(reverse=True)
    picked = []
    for h, cx, cy, s in cands:
        if h < 0.6: continue
        if any(abs(cx-p[1]) + abs(cy-p[2]) < 3 for p in picked):
            continue
        picked.append((round(h,3), cx, cy, s))
        if len(picked) >= 6: break
    out[f] = [dict(hit=h, cam=[cx, cy], ppt=s) for h, cx, cy, s in picked]
    print(f, json.dumps(out[f]))
json.dump(out, open(V + 'v2b-loc2.json', 'w'), indent=1)
