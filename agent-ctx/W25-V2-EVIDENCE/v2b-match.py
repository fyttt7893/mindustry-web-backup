#!/usr/bin/env python3
"""W25-V2b: aligned same-world-rect Java(v160.8) vs JS port comparison.

For each of the 4 V2 baselines:
  - Java camera centre (world tile) + px/tile from V2's matchfinal.json
    (template match of the Java water mask against the JS world grid).
  - JS shots captured by V2b at the same world centres (zoom 6.0/4.8/5.75).
Extract the SAME 9x9-tile world rect from both images at 48 px/tile, with a
+/-2 tile (0.25-tile step) alignment search on the JS side (camera-centre
uncertainty), then report:
   - mean |RGB diff| over the rect
   - water-mask IoU over the rect
   - shore-band near-black/near-white counts inside the SAME rect for both
     sides (true apples-to-apples black-wedge comparison)
and write side-by-side composites v2b-synth-<name>.png (top Java / bottom JS).
"""
import json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

V = '/tmp/w25/v2/'
TILE = 8.0
N = 432                     # output px  (48 px/tile, 9 tiles)
RECT = 4.5 * TILE           # half-extent in world units
JSZOOM = {'java-water-edge-1.png': 6.0, 'java-water-edge-2.png': 6.0,
          'java-water-edge-3.png': 4.8, 'java-deep-shallow.png': 5.75}
JS_FILE = {'java-water-edge-1.png': 'js-water-edge-1.png',
           'java-water-edge-2.png': 'js-water-edge-2.png',
           'java-water-edge-3.png': 'js-water-edge-3.png',
           'java-deep-shallow.png': 'js-deep-shallow.png'}

# Java camera centre tiles + px/tile, from matchfinal.json best windows
CAM = {'java-water-edge-1.png': ((101.0, 197.5), 51.25),
       'java-water-edge-2.png': ((155.0, 182.5), 51.25),
       'java-water-edge-3.png': ((167.0, 30.5), 38.44),
       'java-deep-shallow.png': ((115.0, 209.5), 38.44)}


def sample(img, cam_tiles, px_per_tile, is_java, half_extent, out_n):
    """Vectorised nearest-neighbour world-rect extraction. row0 = max wy."""
    a = np.asarray(Image.open(V + img).convert('RGB')).astype(np.float32)
    cx, cy = cam_tiles
    z = px_per_tile / TILE                       # px per world unit
    H = out_n
    xs = np.linspace(-half_extent, half_extent, H)
    wx = xs                                       # columns
    wy = xs[::-1]                                 # row0 = top = max y
    if is_java:
        sx = 640 + wx * z                         # col coords (wx = offset)
        sy = 400 - wy * z                         # row coords (wy = offset)
    else:
        sx = 640 + wx * z
        sy = 288.5 - wy * z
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


def run(java_file):
    cam, ppt = CAM[java_file]
    js_file, jsz = JS_FILE[java_file], JSZOOM[java_file]
    J = sample(java_file, cam, ppt, True, RECT, N)
    # big JS extraction (extra 2 tiles each side) for sliding alignment
    big = sample(js_file, cam, jsz * TILE, False, RECT + 2 * TILE, N + 192)
    pad = (N + 192 - N) // 2                       # 96
    best = None
    for dx in np.arange(-2.0, 2.01, 0.25):
        for dy in np.arange(-2.0, 2.01, 0.25):
            px, py = int(round(dx * 48)), int(round(dy * 48))
            y0, x0 = pad - py, pad + px
            win = big[y0:y0 + N, x0:x0 + N]
            if win.shape[:2] != (N, N):
                continue
            diff = float(np.abs(win - J).mean())
            if best is None or diff < best[0]:
                best = (diff, (float(dx), float(dy)), win)
    diff, off, S = best
    wJ, wS = water_of(J), water_of(S)
    iou = float((wJ & wS).sum()) / max(1, (wJ | wS).sum())
    scJ, scS = shore_counts(J), shore_counts(S)
    comp = Image.new('RGB', (N, N * 2 + 16), (255, 255, 255))
    comp.paste(Image.fromarray(J.astype(np.uint8)), (0, 0))
    comp.paste(Image.fromarray(S.astype(np.uint8)), (0, N + 16))
    ImageDraw.Draw(comp).text(
        (6, N + 5), 'TOP: Java v160.8   BOTTOM: JS port  (same 9x9-tile world rect)',
        fill=(0, 0, 0))
    name = java_file.replace('java-', '').replace('.png', '')
    comp.save(V + 'v2b-synth-%s.png' % name)
    return dict(java=java_file, js=js_file, cam_tiles=cam, java_px_per_tile=ppt,
                js_zoom=jsz, align_off_tiles=list(off), mean_abs_rgb_diff=round(diff, 2),
                water_iou=round(iou, 4), java_shore=scJ, js_shore=scS,
                composite='v2b-synth-%s.png' % name)


if __name__ == '__main__':
    res = [run(f) for f in CAM]
    json.dump(res, open(V + 'v2b-match.json', 'w'), indent=1)
    for r in res:
        print('%s  cam=%s  align_off=%s' % (r['java'], r['cam_tiles'], r['align_off_tiles']))
        print('   meanRGBdiff=%.2f  waterIoU=%.3f' % (r['mean_abs_rgb_diff'], r['water_iou']))
        print('   Java shore:', r['java_shore'])
        print('   JS   shore:', r['js_shore'])
