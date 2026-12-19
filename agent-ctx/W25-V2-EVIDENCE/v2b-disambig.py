#!/usr/bin/env python3
"""W25-V2b: disambiguate Java camera candidates by live JS re-shoots.

For each Java baseline shot, for each grid-localization candidate:
  - pan the LIVE JS camera to the candidate world position at zoom=ppt/8,
  - screenshot to /tmp/w25/v2/cand-<n>.png,
  - extract the same camera-centred 10x10-tile rect from the Java shot
    (candidate cam+zoom) and the JS shot (cam+zoom), fine-align +/-1.5 tiles,
  - record mean |RGB diff|.
The candidate with the minimum diff is the true Java camera; its JS shot is
kept as js-<name>.png (overwrites the earlier position-mismatched shots).
Writes v2b-disambig.json.
"""
import json
import subprocess
import numpy as np
from PIL import Image
from scipy import ndimage

V = '/tmp/w25/v2/'
AB = ['agent-browser', '--session', 'W25-V2']


def ev(js):
    r = subprocess.run(AB + ['eval', js], capture_output=True, text=True, timeout=60)
    return r.stdout.strip().splitlines()[-1] if r.stdout else ''


def shot(path):
    subprocess.run(AB + ['screenshot', V + path], capture_output=True, timeout=60)


def water_of(rgb):
    b = rgb[:, :, 2] - rgb[:, :, 0]
    return (b > 25) & (rgb[:, :, 2] > 60)


def sample(img, cam, px_per_tile, is_java, half_extent, out_n):
    a = np.asarray(Image.open(V + img).convert('RGB')).astype(np.float32)
    z = px_per_tile / 8.0
    xs = np.linspace(-half_extent, half_extent, out_n)
    sx = 640 + xs * z
    sy = (400 if is_java else 288.5) - xs[::-1] * z
    jj = np.clip(np.round(sx).astype(int), 0, a.shape[1] - 1)
    ii = np.clip(np.round(sy).astype(int), 0, a.shape[0] - 1)
    return a[np.ix_(ii, jj)]


cands = json.load(open(V + 'v2b-loc2.json'))
N = 480        # 10 tiles at 48 px/tile
RECT = 5.0 * 8.0
res = {}
for jf, lst in cands.items():
    name = jf.replace('java-', '').replace('.png', '')
    rows = []
    best = None
    for k, c in enumerate(lst):
        cam, ppt = c['cam'], c['ppt']
        zoom = ppt / 8.0
        ev("(() => { try { __game.renderer.targetscale = %g; __game.control.panCamera(%g, %g); return 'ok'; } catch(e){ return 'ERR '+e.message; } })()" % (zoom, cam[0] * 8, cam[1] * 8))
        # wait for zoom to settle
        for _ in range(20):
            z = ev("Math.round(__game.renderer.camerascale*100)/100")
            if abs(float(z) - zoom) < 0.01:
                break
            import time; time.sleep(0.3)
        cf = 'cand-%s-%d.png' % (name, k)
        shot(cf)
        J = sample(jf, cam, ppt, True, RECT, N)
        S = sample(cf, cam, ppt, False, RECT, N)
        # fine alignment +/-1.5 tiles: slide S over a bigger crop of S
        bigS = sample(cf, cam, ppt, False, RECT + 1.5 * 8, N + 144)
        pad = 72
        bestlocal = None
        for dx in np.arange(-1.5, 1.51, 0.125):
            for dy in np.arange(-1.5, 1.51, 0.125):
                y0 = pad - int(round(dy * 48)); x0 = pad + int(round(dx * 48))
                win = bigS[y0:y0 + N, x0:x0 + N]
                if win.shape[:2] != (N, N):
                    continue
                d = float(np.abs(win - J).mean())
                if bestlocal is None or d < bestlocal[0]:
                    bestlocal = (d, float(dx), float(dy))
        d, dx, dy = bestlocal
        rows.append(dict(hit=c['hit'], cam=cam, ppt=ppt, meandiff=round(d, 2), off=[dx, dy], shot=cf))
        print('%s cand%d %s ppt=%g -> diff=%.2f off=%s' % (name, k, cam, ppt, d, [dx, dy]))
    best = min(rows, key=lambda r: r['meandiff'])
    # keep best as the final js shot for this baseline
    import shutil
    shutil.copy(V + best['shot'], V + 'js-%s.png' % name)
    res[jf] = dict(chosen=best, all=rows)
    print('=> %s chosen %s ppt=%g diff=%.2f (anchor-free, camera-centred)' % (name, best['cam'], best['ppt'], best['meandiff']))
json.dump(res, open(V + 'v2b-disambig.json', 'w'), indent=1)
