#!/usr/bin/env python3
"""W25-V2b black/white wedge quantification at the water-land boundary.

For each screenshot (JS-side water-edge shots captured 20:45-20:48 by V2b at the
same world camera centres as V2's Java v160.8 baselines, plus V2's originals):

  1. build a water mask with the same color rule as matchf.py (B-R > 25, B > 60);
  2. extract the water-land boundary (binary erosion edge);
  3. build the LANDWARD band = non-water pixels 3..24 px away from the boundary
     (the shore side where the pre-B2-fix black wedge lived, RGB ~(16,16,21)..(6,6,7));
  4. count near-black pixels (max channel < 40) and near-white (min channel > 215)
     inside that band;
  5. same counts on the WATERWARD band (<=24 px into water) as a control baseline.

Scan is restricted to the central world-view region so minimap / HUD / letterbox
never pollute the counts.  Java screenshots are the reference (v160.8 desktop,
no wedge bug); the JS port must match their counts.

Usage: python3 blackwedge.py  -> prints table + writes blackwedge.json.
"""
import json
import numpy as np
from PIL import Image
from scipy import ndimage

V = '/tmp/w25/v2/'

def roi(f):
    """central world-view scan region (rows, cols) per file family"""
    if f.startswith('java'):
        # java 1280x800: game area rows 50:750 cols 190:1090; centre only,
        # drops minimap (top-right) + hud margins
        return (slice(150, 650), slice(300, 900))
    # js 1280x577: full canvas; centre only, drops minimap/build-bar margins
    return (slice(90, 470), slice(280, 960))

def analyze(img):
    a = np.asarray(Image.open(V + img).convert('RGB')).astype(int)
    b = a[:, :, 2] - a[:, :, 0]
    w = (b > 25) & (a[:, :, 2] > 60)
    w_roi = w[roi(img)]
    if w_roi.sum() < 500:            # no meaningful water in central region
        return None
    # distance from water edge (0 inside water)
    dist_to_edge = ndimage.distance_transform_edt(~w_roi)
    land_band = (~w_roi) & (dist_to_edge > 3) & (dist_to_edge <= 24)
    water_band = w_roi & (dist_to_edge > 24)
    rgb = a[roi(img)]
    mx = rgb.max(axis=2); mn = rgb.min(axis=2)
    nb = mx < 40                      # near-black (pre-fix wedge color)
    nw = mn > 215                     # near-white
    r = dict(file=img,
             water_px_roi=int(w_roi.sum()),
             land_band_px=int(land_band.sum()),
             land_nearblack=int((land_band & nb).sum()),
             land_nearwhite=int((land_band & nw).sum()),
             water_band_px=int(water_band.sum()),
             water_nearblack=int((water_band & nb).sum()))
    r['land_nb_ratio'] = round(r['land_nearblack'] / max(1, r['land_band_px']) * 100, 2)
    return r

pairs = [
    ('java-water-edge-1.png', 'js-water-edge-1.png'),
    ('java-water-edge-2.png', 'js-water-edge-2.png'),
    ('java-water-edge-3.png', 'js-water-edge-3.png'),
    ('java-deep-shallow.png', 'js-deep-shallow.png'),
]

if __name__ == '__main__':
    out = []
    hdr = ('file', 'waterpx', 'bandpx', 'nearBLACK', 'nearWHITE', 'nb%', 'waterNB')
    print('%-24s %8s %7s %9s %9s %6s %8s' % hdr)
    for j, s in pairs:
        for f in (j, s):
            r = analyze(f)
            if r is None:
                print('%-24s  -- no water in central ROI --' % f)
                continue
            out.append(r)
            print('%-24s %8d %7d %9d %9d %6.2f %8d' % (
                f, r['water_px_roi'], r['land_band_px'], r['land_nearblack'],
                r['land_nearwhite'], r['land_nb_ratio'], r['water_nearblack']))
        print('-' * 80)
    # js-entered: V2's only in-game JS shot (camera not on a coast centre,
    # narrow water strip at right edge) - scanned for reference
    r = analyze('js-entered.png')
    if r:
        out.append(r)
        print('%-24s %8d %7d %9d %9d %6.2f %8d' % (
            'js-entered.png', r['water_px_roi'], r['land_band_px'],
            r['land_nearblack'], r['land_nearwhite'], r['land_nb_ratio'],
            r['water_nearblack']))
    json.dump(out, open(V + 'blackwedge.json', 'w'), indent=1)
    print('\nwrote', V + 'blackwedge.json')
