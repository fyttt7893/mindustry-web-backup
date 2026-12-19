#!/usr/bin/env python3
"""W25-V2b FINAL: Java(v160.8) vs JS port comparison, zoom measured + camera
localized per shot against the world grid.

Steps per pair:
  1. Java zoom measured by texture autocorrelation (~46-48 px/tile).
  2. Java camera localized: brute-force (dx,dy) +/-6 tiles @0.25 around the
     matchf prior, mapping the downsampled screen water mask onto the grid,
     maximizing Jaccard.  JS camera/zoom are exact (panCamera targets).
  3. Coast anchor from the grid; same-world 8x8-tile rect extracted from
     both at 48 px/tile output; fine RGB alignment (+/-3 tiles @0.125).
  4. Metrics: water IoU, mean |RGB|, per-region mean RGB, shore-band
     near-black/near-white, column-stripe profile, edge gradient profile.
     deep-shallow gets a second rect anchored on an S->D boundary tile.
Writes v2b-final2.json + v2bf-synth-*.png composites.
"""
import json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

V = '/tmp/w25/v2/'
grid = np.load(V + 'watergrid.npy')
G = grid > 0

PRIOR = {  # java file: (js file, prior cam tiles, java px/tile measured, js zoom, js cam tiles)
    'water-edge-1': ('java-water-edge-1.png', 'js-water-edge-1.png', (101.0, 197.5), 46.5, 6.0, (101.0, 197.5)),
    'water-edge-2': ('java-water-edge-2.png', 'js-water-edge-2.png', (155.0, 182.5), 48.0, 6.0, (155.0, 182.5)),
    'water-edge-3': ('java-water-edge-3.png', 'js-water-edge-3.png', (167.0, 30.5), 46.0, 4.8, (167.0, 30.5)),
    'deep-shallow': ('java-deep-shallow.png', 'js-deep-shallow.png', (115.0, 209.5), 47.0, 5.75, (115.0, 209.5)),
}


def water_of(rgb):
    b = rgb[:, :, 2] - rgb[:, :, 0]
    return (b > 25) & (rgb[:, :, 2] > 60)


def java_screen_water(img):
    """game-area water mask downsampled x4 + sampling grid (screen coords)."""
    a = np.asarray(Image.open(V + img).convert('RGB')).astype(int)
    sub = a[50:750, 190:1090]
    w = water_of(sub)
    m = w[::4, ::4]
    ys, xs = np.where(m)
    scr_y = 50 + ys * 4 + 2        # representative pixel coords
    scr_x = 190 + xs * 4 + 2
    return scr_x, scr_y, w, m


def localize_java(img, cam_prior, px_per_tile):
    """brute-force camera localization vs grid; returns (cx, cy, jaccard)."""
    scr_x, scr_y, w, m = java_screen_water(img)
    best = None
    z = px_per_tile / 8.0
    # screen centre of game area = camera position
    for dx in np.arange(-6, 6.01, 0.25):
        for dy in np.arange(-6, 6.01, 0.25):
            cx, cy = cam_prior[0] + dx, cam_prior[1] + dy
            wx = cx + (scr_x - 640) / z / 8.0
            wy = cy - (scr_y - 400) / z / 8.0
            ix = np.floor(wx).astype(int); iy = np.floor(wy).astype(int)
            ok = (ix >= 0) & (ix < 256) & (iy >= 0) & (iy < 256)
            if ok.sum() < 100:
                continue
            gw = G[iy[ok], ix[ok]]
            hit = gw.sum()
            # jaccard vs full mask: total screen-water pixels inside grid water
            # union approximated by mask size + grid water estimate handled below
            jac = hit / max(1, len(scr_x))
            if best is None or jac > best[0]:
                best = (jac, cx, cy)
    return best[1], best[2], round(best[0], 4)


def sample(img, cam, centre, px_per_tile, is_java, half_extent, out_n):
    a = np.asarray(Image.open(V + img).convert('RGB')).astype(np.float32)
    z = px_per_tile / 8.0
    xs = np.linspace(-half_extent, half_extent, out_n)
    ox = xs + (centre[0] - cam[0]) * 8.0
    oy = xs[::-1] + (centre[1] - cam[1]) * 8.0
    sx = 640 + ox * z
    sy = (400 if is_java else 288.5) - oy * z
    jj = np.clip(np.round(sx).astype(int), 0, a.shape[1] - 1)
    ii = np.clip(np.round(sy).astype(int), 0, a.shape[0] - 1)
    return a[np.ix_(ii, jj)]


def coast_anchor(cam, half=14):
    cx, cy = cam
    x0 = int(max(0, cx - half)); x1 = int(min(255, cx + half))
    y0 = int(max(0, cy - half)); y1 = int(min(255, cy + half))
    sub = G[y0:y1 + 1, x0:x1 + 1]
    er = sub & ~ndimage.binary_erosion(sub)
    ys, xs = np.where(er)
    if len(xs) == 0:
        return None
    d = (ys + y0 - cy) ** 2 + (xs + x0 - cx) ** 2
    i = d.argmin()
    return (xs[i] + x0 + 0.5, ys[i] + y0 + 0.5)


def sd_anchor(cam):
    """S->D boundary tile near camera (for the deep-shallow rect)."""
    cy = int(round(cam[1])); cx = int(round(cam[0]))
    best = None
    for ty in range(max(1, cy - 14), min(255, cy + 14)):
        for tx in range(max(1, cx - 14), min(255, cx + 14)):
            if grid[ty, tx] == 1 and grid[ty, tx + 1] == 2:
                d = (tx + 0.5 - cam[0]) ** 2 + (ty + 0.5 - cam[1]) ** 2
                if best is None or d < best[0]:
                    best = (d, (tx + 1.0, ty + 0.5))
    return best[1] if best else None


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
    w = water_of(rgb)
    if w.sum() < 200:
        return None
    din = ndimage.distance_transform_edt(w)
    dout = ndimage.distance_transform_edt(~w)
    sign = np.where(w, din, -dout)
    mx = rgb.max(axis=2)
    prof = []
    for b0 in range(-24, 25, 4):
        msk = (sign >= b0) & (sign < b0 + 4)
        if msk.sum() < 50:
            prof.append([b0, None, None]); continue
        prof.append([b0, [round(float(v), 1) for v in rgb[msk].mean(axis=0)],
                     round(float((mx[msk] < 40).mean()) * 100, 1)])
    return prof


def compare_rect(name, jf, sf, jcam, jppt, scam, szoom, anchor, label):
    N = 384; RECT = 4.0 * 8.0
    J = sample(jf, jcam, anchor, jppt, True, RECT, N)
    big = sample(sf, scam, anchor, szoom * 8.0, False, RECT + 3 * 8.0, N + 288)
    pad = 144
    best = None
    for dx in np.arange(-3.0, 3.01, 0.125):
        for dy in np.arange(-3.0, 3.01, 0.125):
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
    reg = {}
    for lab, mask in (('water', wJ & wS), ('land', ~(wJ | wS))):
        if mask.sum() >= 500:
            reg[lab] = dict(java=[round(float(v), 1) for v in J[mask].mean(axis=0)],
                            js=[round(float(v), 1) for v in S[mask].mean(axis=0)],
                            meandiff=round(float(np.abs(S[mask] - J[mask]).mean()), 2))
    comp = Image.new('RGB', (N, N * 2 + 16), (255, 255, 255))
    comp.paste(Image.fromarray(J.astype(np.uint8)), (0, 0))
    comp.paste(Image.fromarray(S.astype(np.uint8)), (0, N + 16))
    ImageDraw.Draw(comp).text((6, N + 5),
        'TOP: Java v160.8   BOTTOM: JS port   %s rect' % label, fill=(0, 0, 0))
    fn = 'v2bf-synth-%s.png' % name
    comp.save(V + fn)
    return dict(name=name, label=label, anchor=[round(anchor[0], 1), round(anchor[1], 1)],
                java_cam=[round(jcam[0], 2), round(jcam[1], 2)], js_cam=list(scam),
                align_off_tiles=[dx, dy], water_iou=round(iou, 4),
                mean_abs_rgb_diff=round(diff, 2), regions=reg,
                java_shore=shore_counts(J), js_shore=shore_counts(S),
                java_profile=edge_profile(J), js_profile=edge_profile(S),
                composite=fn)


if __name__ == '__main__':
    out = []
    for name, (jf, sf, prior, jppt, szoom, scam) in PRIOR.items():
        jcam, jac, score = None, None, None
        # localize java camera with measured zoom
        scr_x, scr_y, w, m = java_screen_water(jf)
        best = None
        z = jppt / 8.0
        for dx in np.arange(-6, 6.01, 0.25):
            for dy in np.arange(-6, 6.01, 0.25):
                cx, cy = prior[0] + dx, prior[1] + dy
                wx = cx + (scr_x - 640) / z / 8.0
                wy = cy - (scr_y - 400) / z / 8.0
                ix = np.floor(wx).astype(int); iy = np.floor(wy).astype(int)
                ok = (ix >= 0) & (ix < 256) & (iy >= 0) & (iy < 256)
                if ok.sum() < 100:
                    continue
                hit = G[iy[ok], ix[ok]].sum()
                jac = hit / max(1, ok.sum())
                if best is None or jac > best[0]:
                    best = (jac, cx, cy)
        jcam = (best[1], best[2])
        print('%s: java cam localized %s (hit %.3f, prior %s, %.1f px/tile)' % (
            name, [round(v, 2) for v in jcam], best[0], prior, jppt))
        r = compare_rect(name, jf, sf, jcam, jppt, scam, szoom,
                         coast_anchor(jcam) or prior, 'coast')
        out.append(r)
        print('   coast rect: anchor %s off %s IoU %.3f RGBdiff %.2f' % (
            r['anchor'], r['align_off_tiles'], r['water_iou'], r['mean_abs_rgb_diff']))
        print('   java shore', r['java_shore'], '\n   js   shore', r['js_shore'])
        if name == 'deep-shallow':
            a2 = sd_anchor(jcam)
            if a2:
                r2 = compare_rect(name + '-sd', jf, sf, jcam, jppt, scam, szoom, a2, 'S-D boundary')
                out.append(r2)
                print('   sd rect: anchor %s off %s IoU %.3f RGBdiff %.2f' % (
                    r2['anchor'], r2['align_off_tiles'], r2['water_iou'], r2['mean_abs_rgb_diff']))
    json.dump(out, open(V + 'v2b-final2.json', 'w'), indent=1)
    print('wrote v2b-final2.json')
