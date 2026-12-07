"""Proposes a specimen mask for a photo on a plain background (flood fill from the border), and draws masks as overlays.

  python3 hillclimb/masks/propose.py propose PHOTOS_DIR REF THRESHOLD [MIN_FRACTION] > hillclimb/masks/ref-NN.json
  python3 hillclimb/masks/propose.py overlay PHOTOS_DIR REF MASK.json OUT.png

REF is the number (1 for ref-01.png). THRESHOLD is the CIELAB distance from the median border colour (12 works on the black
and white backdrops); pieces under MIN_FRACTION of the image (default 0.01) are dropped (coins, dust). The output is
{"ref", "method", "polygons"} in 0..1 image fractions; polygons of a photo with a hand, shadow or gradient backdrop are
drawn by hand instead (see hillclimb/README.md). Needs numpy and Pillow.
"""
import sys, json
import numpy as np
from PIL import Image, ImageDraw
from collections import deque
from numpy.lib.stride_tricks import sliding_window_view as sw
P = None


def lab(rgb):
    c = rgb / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.072175], [0.0193339, 0.119192, 0.9503041]])
    xyz = c @ M.T / np.array([0.95047, 1, 1.08883])
    f = np.where(xyz > 216 / 24389, np.cbrt(xyz), (24389 / 27 * xyz + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def flood_bg(L, thr):
    h, w, _ = L.shape
    border = np.concatenate([L[0], L[-1], L[:, 0], L[:, -1]])
    bg = np.median(border, 0)
    d = np.linalg.norm(L - bg, axis=-1) < thr
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if d[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if d[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and d[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    return ~seen


def components(m):
    h, w = m.shape
    lab_ = np.zeros((h, w), int)
    n = 0
    out = []
    for y in range(h):
        for x in range(w):
            if m[y, x] and not lab_[y, x]:
                n += 1
                q = deque([(y, x)])
                lab_[y, x] = n
                pts = 0
                while q:
                    cy, cx = q.popleft()
                    pts += 1
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not lab_[ny, nx]:
                            lab_[ny, nx] = n; q.append((ny, nx))
                out.append(pts)
    return lab_, out


def er(a, k):
    p = np.pad(a, k, constant_values=False)
    return sw(p, (2 * k + 1, 2 * k + 1)).all((-1, -2))


def di(a, k):
    p = np.pad(a, k, constant_values=False)
    return sw(p, (2 * k + 1, 2 * k + 1)).any((-1, -2))


def trace(m):
    h, w = m.shape
    pad = np.pad(m, 1)
    ys, xs = np.nonzero(pad)
    start = (ys.min(), xs[ys == ys.min()].min())
    dirs = [(0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1)]
    pts = [start]
    cur = start
    d = 6
    while True:
        for i in range(8):
            k = (d + i) % 8
            ny, nx = cur[0] + dirs[k][0], cur[1] + dirs[k][1]
            if pad[ny, nx]:
                break
        else:
            break
        d = (k + 5) % 8
        cur = (ny, nx)
        if cur == start and len(pts) > 2:
            break
        pts.append(cur)
        if len(pts) > 100000:
            break
    return [(x - 1, y - 1) for y, x in pts]


def rdp(pts, eps):
    pts = np.array(pts, float)

    def rec(a, b):
        if b <= a + 1:
            return [a]
        p, q = pts[a], pts[b]
        v = q - p
        n = np.hypot(*v) + 1e-9
        dd = np.abs(v[0] * (pts[a + 1:b, 1] - p[1]) - v[1] * (pts[a + 1:b, 0] - p[0])) / n
        i = dd.argmax()
        if dd[i] > eps:
            return rec(a, a + 1 + i) + rec(a + 1 + i, b)
        return [a]
    idx = rec(0, len(pts) - 1) + [len(pts) - 1]
    return pts[idx]


def propose(ref, thr, minfrac=0.01, k=2, eps=2.0):
    im = Image.open(f'{P}/ref-{ref:02d}.png').convert('RGB')
    s = min(1, 500 / max(im.size))
    sm = im.resize((int(im.width * s), int(im.height * s)))
    L = lab(np.asarray(sm, float))
    fg = flood_bg(L, thr)
    fg = di(er(fg, k), k)
    fg = er(di(fg, k), k)
    lab_, cnt = components(fg)
    h, w = fg.shape
    polys = []
    for i, c in enumerate(cnt, 1):
        if c >= minfrac * h * w:
            pts = trace(lab_ == i)
            r = rdp(pts, eps)
            polys.append([[round(x / w, 4), round(y / h, 4)] for x, y in r])
    return polys




def overlay(ref, masks, out, maxside=900):
    im = Image.open(f'{P}/ref-{ref:02d}.png').convert('RGB')
    s = min(1, maxside / max(im.size))
    im = im.resize((int(im.width * s), int(im.height * s)))
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for poly in masks.get('polygons', []):
        d.polygon([(x * im.width, y * im.height) for x, y in poly], fill=(255, 0, 255, 70), outline=(255, 255, 0, 255))
    for poly in masks.get('exclude', []):
        d.polygon([(x * im.width, y * im.height) for x, y in poly], fill=(0, 255, 255, 110), outline=(0, 255, 0, 255))
    Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB').save(out)




if __name__ == '__main__':
    cmd, P = sys.argv[1], sys.argv[2]
    ref = int(sys.argv[3])
    if cmd == 'propose':
        thr = float(sys.argv[4])
        mf = float(sys.argv[5]) if len(sys.argv) > 5 else 0.01
        print(json.dumps({'ref': f'ref-{ref:02d}', 'method': f'flood fill from the border, colour distance {thr:g}, proposed by propose.py and checked by eye', 'polygons': propose(ref, thr, mf)}, separators=(',', ':')))
    elif cmd == 'overlay':
        overlay(ref, json.load(open(sys.argv[4])), sys.argv[5])
    else:
        sys.exit(__doc__)
