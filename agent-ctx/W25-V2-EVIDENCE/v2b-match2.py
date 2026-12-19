#!/usr/bin/env python3
"""W25-V2b: coast-anchored Java(v160.8) vs JS comparison (v2 of the aligner).

Improvements over v2b-match.py:
  - rect is centred on a COAST anchor tile found in the world grid inside the
    camera view (so the water-land edge always crosses the middle of both
    crops, whatever the camera-centre error was);
  - alignment: slide JS crop +/-3 tiles (0.25 step), score by water-mask IoU
    (coarse, geometric), tie-break by RGB diff;
  - extra metric: mean RGB profile vs distance from the water edge
    (landward -24 .. waterward +24 px at 48 px/tile) for both sides -> the
    "edge transition 1:1" quantification;
  - shore-band near-black/near-white counts in the same rect (wedge check).
Writes v2b2-synth-<name>.png composites + v2b-match2.json.
"""
import json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

V = '/tmp/w25/v2/'
TILE = 8.0
N = 384                     # 8x8 tiles at 48 px/tile
RECT = 4.0 * TILE            # half extent (wu) -> 8x8 tiles
JSZOOM = {'1': 6.0, '2': 6.0, '3': 4.8, 'ds': 5.75}
PAIRS = {
    'water-edge-1': ('java-water-edge-1.png', 'js-water-edge-1.png', (101.0, 197.5), 51.25, 6.0),
    'water-edge-2': ('java-water-edge-2.png', 'js-water-edge-2.png', (155.0, 182.5), 51.25, 6.0),
    'water-edge-3': ('java-water-edge-3.png', 'js-water-edge-3.png', (167.0, 30.5), 38.44, 4.8),
    'deep-shallow': ('java-deep-shallow.png', 'js-deep-shallow.png', (115.0, 209.5), 38.44, 5.75),
}

grid = np.load(V + 'watergrid.npy')
G = grid > 0


def coast_anchor(cam, half_tiles):
    """find the water-land boundary tile closest to the camera centre"""
    cx, cy = cam
    x0 = int(max(0, cx - half_tiles)); x1 = int(min(255, cx + half_tiles))
    y0 = int(max(0, cy - half_tiles)); y1 = int(min(255, cy + half_tiles))
    sub = G[y0:y1 + 1, x0:x1 + 1]
    er = sub & ~ndimage.binary_erosion(sub)
    ys, xs = np.where(er)
    if len(xs) == 0:
        return None
    # closest boundary tile to centre in tile coords
    d = (ys + y0 - cy) ** 2 + (xs + x0 - cx) ** 2
    i = d.argmin()
    return (xs[i] + x0 + 0.5, ys[i] + y0 + 0.5)     # centre of that tile


def sample(img, cam, centre, px_per_tile, is_java, half_extent, out_n):
    """nearest-neighbour world-rect extraction. cam = (x, y) world tiles under
    the screen centre; centre = (x, y) world tiles of the RECT centre (the
    coast anchor); row0 = max wy (screen top)."""
    a = np.asarray(Image.open(V + img).convert('RGB')).astype(np.float32)
    z = px_per_tile / TILE
    xs = np.linspace(-half_extent, half_extent, out_n)
    ox = xs + (centre[0] - cam[0]) * TILE          # offset from camera, wu
    oy = xs[::-1] + (centre[1] - cam[1]) * TILE
    sx = 640 + ox * z
    sy = (400 if is_java else 288.5) - oy * z
    jj = np.clip(np.round(sx).astype(int), 0, a.shape[1] - 1)
    ii = np.clip(np.round(sy).astype(int), 0, a.shape[0] - 1)
    return a[np.ix_(ii, jj)]


def water_of(rgb):
    b = rgb[:, :, 2] - rgb[:, :, 0]
    return (b > 25) & (rgb[:, :, 2] > 60)


def shore_counts(rgb):
    w = water_of(rgb)
    if w.sum() < 200:
        return None
    d = ndimage.distance_transform_edt(~w)
    land = (~w) & (d > 3) & (d <= 24)
    mx = rgb.max(axis=2); mn = rgb.min(axis=2)
    return dict(water=int(w.sum()), land_band=int(land.sum()),
                nearblack=int((land & (mx < 40)).sum()),
                nearwhite=int((land & (mn > 215)).sum()))


def edge_profile(rgb):
    """mean RGB + near-black ratio binned by signed distance to water edge.
    negative = landward (px @48px/tile), positive = into the water."""
    w = water_of(rgb)
    if w.sum() < 200:
        return None
    dist_in = ndimage.distance_transform_edt(w)          # px into water
    dist_out = ndimage.distance_transform_edt(~w)        # px into land
    sign = np.where(w, dist_in, -dist_out)
    mx = rgb.max(axis=2)
    prof = []
    for b0 in range(-24, 25, 4):
        m = (sign >= b0) & (sign < b0 + 4)
        if m.sum() < 50:
            prof.append((b0, None, None))
            continue
        c = rgb[m].mean(axis=0)
        prof.append((b0, [round(float(v), 1) for v in c],
                     round(float((mx[m] < 40).mean()) * 100, 1)))
    return prof


def run(name):
    jf, sf, cam, jppt, jsz = PAIRS[name]
    half_view = 640 / jppt + 2                   # tiles half-width of java view + slack
    anchor = coast_anchor(cam, min(half_view, 8))
    if anchor is None:
        return dict(name=name, error='no coast in view')
    J = sample(jf, cam, anchor, jppt, True, RECT, N)
    big = sample(sf, cam, anchor, jsz * TILE, False, RECT + 3 * TILE, N + 288)
    pad = 144
    cands = []
    for dx in np.arange(-3.0, 3.01, 0.25):
        for dy in np.arange(-3.0, 3.01, 0.25):
            y0 = pad - int(round(dy * 48)); x0 = pad + int(round(dx * 48))
            win = big[y0:y0 + N, x0:x0 + N]
            if win.shape[:2] != (N, N):
                continue
            wJ, wS = water_of(J), water_of(win)
            inter = (wJ & wS).sum(); union = (wJ | wS).sum()
            iou = inter / max(1, union)
            cands.append((iou, float(np.abs(win - J).mean()), float(dx), float(dy), win))
    cands.sort(key=lambda t: -t[0])
    # among top-8 IoU take min RGB diff
    top = cands[:8]
    iou, diff, dx, dy, S = min(top, key=lambda t: t[1])
    wJ, wS = water_of(J), water_of(S)
    iou_final = float((wJ & wS).sum()) / max(1, (wJ | wS).sum())
    comp = Image.new('RGB', (N, N * 2 + 16), (255, 255, 255))
    comp.paste(Image.fromarray(J.astype(np.uint8)), (0, 0))
    comp.paste(Image.fromarray(S.astype(np.uint8)), (0, N + 16))
    ImageDraw.Draw(comp).text(
        (6, N + 5), 'TOP: Java v160.8   BOTTOM: JS port  (same 8x8-tile coast rect)',
        fill=(0, 0, 0))
    comp.save(V + 'v2b2-synth-%s.png' % name)
    return dict(name=name, java=jf, js=sf, coast_anchor=[round(anchor[0], 1), round(anchor[1], 1)],
                align_off_tiles=[dx, dy], water_iou=round(iou_final, 4),
                mean_abs_rgb_diff=round(diff, 2),
                java_shore=shore_counts(J), js_shore=shore_counts(S),
                java_profile=edge_profile(J), js_profile=edge_profile(S),
                composite='v2b2-synth-%s.png' % name)


if __name__ == '__main__':
    res = [run(n) for n in PAIRS]
    json.dump(res, open(V + 'v2b-match2.json', 'w'), indent=1)
    for r in res:
        if 'error' in r:
            print(r); continue
        print('%s anchor=%s off=%s IoU=%.3f RGBdiff=%.2f' % (
            r['name'], r['coast_anchor'], r['align_off_tiles'], r['water_iou'],
            r['mean_abs_rgb_diff']))
        print('  Java shore:', r['java_shore'])
        print('  JS   shore:', r['js_shore'])
