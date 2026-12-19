#!/usr/bin/env python3
"""W25-V2b final aligned comparison: Java v160.8 baseline vs JS port.

Per pair (same world coast rect, anchor from the JS world grid):
  - fine alignment: RGB-diff objective, 0.125-tile steps, +/-4 tiles
  - metrics: water IoU, mean |RGB| diff, per-region (water/land) mean RGB,
    shore-band near-black/near-white counts, vertical-stripe detection
    (column-wise near-black profile peaks in the land band), edge gradient
    profile (mean RGB binned by distance to water edge, land-24..water+24 px)
  - composite v2b2-synth-<name>.png (top Java, bottom JS)
Writes v2b-final.json.  Run after v2b-match2.py (same sampling helpers).
"""
import json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
import importlib.util

spec = importlib.util.spec_from_file_location('m2', '/tmp/w25/v2/v2b-match2.py')
m2 = importlib.util.module_from_spec(spec); spec.loader.exec_module(m2)
sample, water_of, shore_counts, edge_profile = m2.sample, m2.water_of, m2.shore_counts, m2.edge_profile

V = '/tmp/w25/v2/'
N = 384                     # 8x8 tiles at 48 px/tile
RECT = 4.0 * 8.0
PAIRS = {
    'water-edge-1': ('java-water-edge-1.png', 'js-water-edge-1.png', (101.0, 197.5), 51.25, 6.0, (101.5, 199.5)),
    'water-edge-2': ('java-water-edge-2.png', 'js-water-edge-2.png', (155.0, 182.5), 51.25, 6.0, (154.5, 184.5)),
    'water-edge-3': ('java-water-edge-3.png', 'js-water-edge-3.png', (167.0, 30.5), 38.44, 4.8, (161.5, 31.5)),
    'deep-shallow': ('java-deep-shallow.png', 'js-deep-shallow.png', (115.0, 209.5), 38.44, 5.75, (113.5, 210.5)),
}


def regions(rgb):
    w = water_of(rgb)
    return w, ~w


def run(name):
    jf, sf, cam, jppt, jsz, anchor = PAIRS[name]
    J = sample(jf, cam, anchor, jppt, True, RECT, N)
    big = sample(sf, cam, anchor, jsz * 8.0, False, RECT + 4 * 8.0, N + 384)
    pad = 192
    best = None
    for dx in np.arange(-4.0, 4.01, 0.125):
        for dy in np.arange(-4.0, 4.01, 0.125):
            y0 = pad - int(round(dy * 48)); x0 = pad + int(round(dx * 48))
            win = big[y0:y0 + N, x0:x0 + N]
            if win.shape[:2] != (N, N):
                continue
            diff = float(np.abs(win - J).mean())
            if best is None or diff < best[0]:
                best = (diff, float(dx), float(dy), win)
    diff, dx, dy, S = best
    wJ, wS = water_of(J), water_of(S)
    iou = float((wJ & wS).sum()) / max(1, (wJ | wS).sum())
    # per-region mean RGB + mean abs diff per region
    reg = {}
    for label, mask in (('water', wJ & wS), ('land', ~(wJ | wS))):
        if mask.sum() < 500:
            continue
        reg[label] = dict(java=[round(float(v), 1) for v in J[mask].mean(axis=0)],
                           js=[round(float(v), 1) for v in S[mask].mean(axis=0)],
                           meandiff=round(float(np.abs(S[mask] - J[mask]).mean()), 2))
    # vertical stripe detection: column-wise near-black in land band
    def stripes(rgb):
        w = water_of(rgb)
        d = ndimage.distance_transform_edt(~w)
        land = (~w) & (d > 3) & (d <= 24)
        nb = (rgb.max(axis=2) < 40)
        colprof = (land & nb).sum(axis=0)
        top = np.argsort(colprof)[-6:][::-1]
        return dict(land_band=int(land.sum()), nearblack=int((land & nb).sum()),
                    top_cols=[(int(c), int(colprof[c])) for c in top if colprof[c] > 0])
    comp = Image.new('RGB', (N, N * 2 + 16), (255, 255, 255))
    comp.paste(Image.fromarray(J.astype(np.uint8)), (0, 0))
    comp.paste(Image.fromarray(S.astype(np.uint8)), (0, N + 16))
    ImageDraw.Draw(comp).text(
        (6, N + 5), 'TOP: Java v160.8   BOTTOM: JS port  (same 8x8-tile coast rect)', fill=(0, 0, 0))
    comp.save(V + 'v2b2-synth-%s.png' % name)
    return dict(name=name, java=jf, js=sf, anchor=list(anchor), cam=list(cam),
                align_off_tiles=[dx, dy], water_iou=round(iou, 4),
                mean_abs_rgb_diff=round(diff, 2), regions=reg,
                java_shore=shore_counts(J), js_shore=shore_counts(S),
                java_stripes=stripes(J), js_stripes=stripes(S),
                java_profile=edge_profile(J), js_profile=edge_profile(S),
                composite='v2b2-synth-%s.png' % name)


if __name__ == '__main__':
    res = [run(n) for n in PAIRS]
    json.dump(res, open(V + 'v2b-final.json', 'w'), indent=1)
    for r in res:
        print('%s  IoU=%.3f RGBdiff=%.2f off=%s' % (r['name'], r['water_iou'],
              r['mean_abs_rgb_diff'], r['align_off_tiles']))
        print('  regions:', json.dumps(r['regions']))
        print('  java shore', r['java_shore'], ' js shore', r['js_shore'])
        print('  java stripes', r['java_stripes'])
        print('  js   stripes', r['js_stripes'])
