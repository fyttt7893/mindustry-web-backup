#!/usr/bin/env python3
"""W25-V2b: precise Java-shot localization (camera + zoom) vs the world grid.

For each V2 Java baseline: brute-force camera (dx,dy +/-10 tiles @0.25 around
the matchf prior) AND zoom (44..50 px/tile @0.25), maximizing the fraction of
screen-water pixels that land on grid-water tiles. Writes v2b-loc.json.
"""
import json
import numpy as np
from PIL import Image
from scipy import ndimage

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
    # drop fog: near-black AND low blue-red diff (matchf rule)
    fog = (sub.max(axis=2) < 30) & (b < 20)
    w = w & ~fog
    m = w[::4, ::4]
    ys, xs = np.where(m)
    return 190 + xs * 4 + 2, 50 + ys * 4 + 2

out = {}
for f, prior in PRIOR.items():
    scr_x, scr_y = screen_water(f)
    best = None
    for s in np.arange(44.0, 50.01, 0.25):
        z = s / 8.0
        for dx in np.arange(-10, 10.01, 0.25):
            for dy in np.arange(-10, 10.01, 0.25):
                cx, cy = prior[0] + dx, prior[1] + dy
                wx = cx + (scr_x - 640) / z / 8.0
                wy = cy - (scr_y - 400) / z / 8.0
                ix = np.floor(wx).astype(int); iy = np.floor(wy).astype(int)
                ok = (ix >= 0) & (ix < 256) & (iy >= 0) & (iy < 256)
                if ok.sum() < 100:
                    continue
                hit = G[iy[ok], ix[ok]].sum() / ok.sum()
                if best is None or hit > best[0]:
                    best = (hit, float(cx), float(cy), float(s))
    out[f] = dict(hit=round(best[0], 4), cam=[round(best[1], 2), round(best[2], 2)], px_per_tile=best[3])
    print(f, out[f])
json.dump(out, open(V + 'v2b-loc.json', 'w'), indent=1)
