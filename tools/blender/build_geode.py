# Cycles ground truth for the web renderer: rebuilds an exported geode in Blender and path-traces it.
#
#   blender -b --factory-startup -P tools/blender/build_geode.py -- \
#       --export hillclimb/runs/export/parana-amethyst-seed1 --out hillclimb/runs/blender/parana-amethyst.png \
#       [--size 1280x720] [--samples 128] [--hero 1920x1080 --hero-samples 48] [--device auto|OPTIX|CUDA|CPU]
#       [--dispersion channels|closures|none] [--border x0,x1,y0,y1] [--blend path.blend] [--no-render]
#
# Output: <out>.png (Blender AgX, sRGB), <out>-webtm.png (presented like the web frame: its AgX, saturation and
# vignette, see web_tonemap.py), <out>.exr (scene linear), <out>.json (timings, device, settings), and with --blend a
# .blend plus its atlas EXRs in <blend>_assets/ to open and look around in.
#
# Input: the directory written by scripts/export-geode.mjs (manifest.json plus raw arrays). Everything is built in the
# web renderer's frame (cm from the grid centre, +Y up) under one root empty that turns it Z-up for Blender. 1 Blender
# unit = 1 cm, so volume densities are per cm like the absorption numbers in docs/research/rendering.md.
#
# What is built (docs/blender-reference.md has the reasoning):
#  - body: host rock, celadonite, agate and calcite as one closed mesh, surface nets on a Gaussian smoothed occupancy
#    of those cells, cut by the halves plane in the field (so the cut face is exact and flat). Its material is a
#    dielectric surface over a heterogeneous volume; the agate band colour, scattering and absorption come from the
#    exported timeline looked up at the trilinearly interpolated `born` (3D atlases baked from the grid). The web's
#    band colour is read as the colour a thick layer shows; the single-scattering albedo that gives it is found by
#    albedo inversion (medium()), so the volume is energy-consistent.
#  - calcite: every calcite crystal that owns cells (rhombohedron or scalenohedron, crystalShape.ts faces) as its exact
#    polyhedron, clipped by the cut like quartz: glass at calciteIor, Beer-Lambert calciteSigma, a volume scatter
#    from calciteMilk (all from the export's look). Their cells are not part of the body.
#  - quartz: every quartz crystal that owns cells, as its exact convex polyhedron (crystalShape.ts half-spaces plus the
#    cut plane), all of them united with the Manifold boolean so overlapping neighbours form one dielectric. Facets
#    buried in the wall are switched to transparent by the body field, which clips the crystals where they are embedded.
#    IOR per channel 1.5421 / 1.5460 / 1.5525: Blender 5.2 has no dispersion input on Glass or Principled, so the
#    default renders three passes, one IOR each, and keeps the matching channel of each. Beer-Lambert absorption per
#    cell from the crystal chemistry and the timeline iron at the zone's born time, as in the web renderer.
#  - the two halves opened like a book with the web transforms, the web camera, the studio environment (the web
#    renderer's envW softboxes baked into an equirectangular image), black background, AgX.
import argparse
import itertools
import json
import math
import os
import sys
import time

import bpy
import numpy as np

T0 = time.time()


def log(*a):
    print(f'[geode {time.time() - T0:7.1f}s]', *a, flush=True)


# ---------------------------------------------------------------------------------------------------------------- args
def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(prog='build_geode.py')
    p.add_argument('--export', required=True, help='export directory (manifest.json)')
    p.add_argument('--out', required=True, help='output PNG')
    p.add_argument('--size', default='1280x720')
    p.add_argument('--samples', type=int, default=512)
    p.add_argument('--hero', default='', help='also render this size (e.g. 1920x1080) next to --out')
    p.add_argument('--hero-samples', type=int, default=0)
    p.add_argument('--device', default='auto')
    p.add_argument('--blend', default='', help='save the scene (atlases go next to it)')
    p.add_argument('--no-render', action='store_true')
    p.add_argument('--border', default='', help='render only x0,x1,y0,y1 (fractions, y from the bottom), cropped')
    p.add_argument('--dispersion', default='channels', choices=['channels', 'closures', 'none'])
    p.add_argument('--threads', type=int, default=0)
    return p.parse_args(argv)


# ------------------------------------------------------------------------------------------------------------ the data
class Export:
    def __init__(self, d):
        self.dir = d
        with open(os.path.join(d, 'manifest.json')) as f:
            m = json.load(f)
        self.m = m
        n = m['grid']['n']
        self.n = n
        self.size_cm = m['grid']['sizeCm']
        self.cm = self.size_cm / n
        self.total_years = m['totalYears']
        a = m['arrays']
        cell = np.fromfile(os.path.join(d, a['cell']), '<u4').reshape(n, n, n).transpose(2, 1, 0)
        self.mat = (cell & 0xFF).astype(np.uint8)
        self.cid = (cell >> 8).astype(np.int64)
        self.born = np.fromfile(os.path.join(d, a['born']), '<f4').reshape(n, n, n).transpose(2, 1, 0)
        raw = np.fromfile(os.path.join(d, a['crystals']), '<f4').reshape(-1, 16)
        self.crf = raw
        self.cru = raw.view('<u4')
        S = m['timelineSamples']
        self.tl = np.fromfile(os.path.join(d, a['timeline']), '<f4').reshape(2, S, 4)
        self.look = m['look']
        self.cut = m['cut']
        self.halves = m['halves']
        self.cam = m['camera']


# --------------------------------------------------------------------------------------------------------- field tools
def blur(a, sigma):
    r = max(1, int(math.ceil(3 * sigma)))
    x = np.arange(-r, r + 1)
    w = np.exp(-x * x / (2 * sigma * sigma))
    w /= w.sum()
    out = a.astype(np.float32)
    for ax in range(3):
        pad = [(r, r) if i == ax else (0, 0) for i in range(3)]
        p = np.pad(out, pad, mode='edge')
        acc = np.zeros_like(out)
        for k, wk in enumerate(w):
            sl = [slice(None)] * 3
            sl[ax] = slice(k, k + out.shape[ax])
            acc += np.float32(wk) * p[tuple(sl)]
        out = acc
    return out


def dilate_fill(v, valid, iters=8):
    """Fills invalid cells with the mean of valid 6-neighbours, repeatedly (so trilinear lookups near a boundary
    see the boundary values instead of zero). v: (X,Y,Z) or (X,Y,Z,C)."""
    v = v.copy()
    valid = valid.copy()
    for _ in range(iters):
        if valid.all():
            break
        acc = np.zeros_like(v)
        cnt = np.zeros(valid.shape, np.float32)
        for ax in range(3):
            for s in (-1, 1):
                vv = np.roll(valid, s, axis=ax)
                acc += np.roll(v * (valid[..., None] if v.ndim == 4 else valid), s, axis=ax)
                cnt += vv
        new = (~valid) & (cnt > 0)
        if v.ndim == 4:
            v[new] = acc[new] / cnt[new][:, None]
        else:
            v[new] = acc[new] / cnt[new]
        valid |= new
    return v


AGATE_IOR = 1.53  # chalcedony 1.530 to 1.543 (research 1.3)


def _dipole_rd(alpha, eta=AGATE_IOR):
    """Diffuse reflectance of a semi-infinite isotropic medium with single-scattering albedo alpha behind a smooth
    boundary of relative index eta (Jensen et al. 2001 dipole)."""
    fdr = -1.440 / eta ** 2 + 0.710 / eta + 0.668 + 0.0636 * eta
    A = (1 + fdr) / (1 - fdr)
    s = np.sqrt(3 * (1 - alpha))
    return alpha / 2 * (1 + np.exp(-4 / 3 * A * s)) * np.exp(-s)


_ALPHA_GRID = 1 - np.geomspace(1e-6, 1, 4000)[::-1]  # dense near 1, where bright colours live
_RD_GRID = _dipole_rd(_ALPHA_GRID)


def inverse_albedo(A):
    """Single-scattering albedo whose thick layer, seen through a polished face of index 1.53, shows the colour A
    (internal reflection at the face included, so a band renders as bright as its look colour says)."""
    order = np.argsort(_RD_GRID)
    return np.interp(np.clip(A, 0.0, 0.995), _RD_GRID[order], _ALPHA_GRID[order])


def medium(alb, ss, sa):
    """The web's agate march treats `alb` as the colour a band shows, `ss` as scattering and `sa` as absorption per cm.
    As a physical medium: extinction ss + sa, single-scattering albedo chosen so that a thick layer shows `alb`
    (multiple scattering included). Returns (sigma_s, sigma_a) per channel, per cm."""
    a = inverse_albedo(np.asarray(alb, float))
    st = np.asarray(ss, float) + np.asarray(sa, float)
    return a * st, (1 - a) * st


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------------------------------------------- surface nets
def surface_nets(g, iso=0.5):
    """Surface nets on a scalar field sampled on an integer grid (inside where g > iso). Returns vertices in sample
    coordinates and quads with outward winding. The field must be below iso on its border (pad it)."""
    X, Y, Z = g.shape
    ins = g > iso
    corners = np.array([(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (0, 0, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1)])
    cs = [ins[dx:X - 1 + dx, dy:Y - 1 + dy, dz:Z - 1 + dz] for dx, dy, dz in corners]
    any_in = np.zeros_like(cs[0])
    all_in = np.ones_like(cs[0])
    for c in cs:
        any_in |= c
        all_in &= c
    active = any_in & ~all_in
    cube = np.argwhere(active)  # (V, 3)
    vid = np.full(active.shape, -1, np.int64)
    vid[tuple(cube.T)] = np.arange(len(cube))
    gv = np.stack([g[cube[:, 0] + dx, cube[:, 1] + dy, cube[:, 2] + dz] for dx, dy, dz in corners], 1)  # (V, 8)
    edges = [(0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)]
    acc = np.zeros((len(cube), 3))
    cnt = np.zeros(len(cube))
    for a, b in edges:
        fa, fb = gv[:, a], gv[:, b]
        x = (fa > iso) != (fb > iso)
        t = np.where(x, (iso - fa) / np.where(x, fb - fa, 1.0), 0.0)
        pos = corners[a][None, :] + t[:, None] * (corners[b] - corners[a])[None, :]
        acc += pos * x[:, None]
        cnt += x
    verts = cube + acc / np.maximum(cnt, 1)[:, None]
    quads = []
    for ax in range(3):
        b, c = (ax + 1) % 3, (ax + 2) % 3
        sl0 = [slice(None)] * 3
        sl1 = [slice(None)] * 3
        sl0[ax] = slice(0, -1)
        sl1[ax] = slice(1, None)
        e = ins[tuple(sl0)] != ins[tuple(sl1)]
        idx = np.argwhere(e)  # sample index of the lower end
        idx = idx[(idx[:, b] >= 1) & (idx[:, c] >= 1) & (idx[:, b] <= g.shape[b] - 2) & (idx[:, c] <= g.shape[c] - 2)]
        inside_low = ins[tuple(idx.T)]
        q = []
        for db, dc in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            ci = idx.copy()
            ci[:, b] += db
            ci[:, c] += dc
            q.append(vid[tuple(ci.T)])
        q = np.stack(q, 1)
        # winding gives normal +ax; flip where the inside is on the high side
        q[~inside_low] = q[~inside_low][:, ::-1]
        quads.append(q)
    quads = np.concatenate(quads)
    assert (quads >= 0).all(), 'surface nets: quad references an inactive cube'
    return verts, quads


# --------------------------------------------------------------------------------------------------- quartz polytopes
R_ANGLE = math.radians(51.79)


def quartz_faces():
    n, fam = [], []
    for i in range(6):
        a = i * math.pi / 3
        n.append([math.cos(a), math.sin(a), 0.0])
        fam.append(0)
        n.append([math.sin(R_ANGLE) * math.cos(a), math.sin(R_ANGLE) * math.sin(a), math.cos(R_ANGLE)])
        fam.append(1 if i % 2 == 0 else 2)
    n.append([0.0, 0.0, -1.0])
    fam.append(0)  # base, support = m
    return np.array(n), np.array(fam)


def quat_matrix(q):
    x, y, z, w = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ])


def convex_polytope(N, D):
    """Vertices and outward CCW faces of { p : N p <= D } (bounded)."""
    k = len(D)
    tri = np.array(list(itertools.combinations(range(k), 3)))
    A = N[tri]
    b = D[tri]
    det = np.linalg.det(A)
    ok = np.abs(det) > 1e-9
    if not ok.any():
        return None, None
    x = np.linalg.solve(A[ok], b[ok][..., None])[..., 0]
    scale = max(1.0, float(np.abs(D).max()))
    feas = (x @ N.T - D[None, :] <= 1e-7 * scale + 1e-9).all(1)
    pts = x[feas]
    if len(pts) < 4:
        return None, None
    # merge coincident points
    key = np.round(pts / (1e-6 * scale)).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    P = np.zeros((len(first), 3))
    np.add.at(P, inv, pts)
    P /= np.bincount(inv)[:, None]
    if len(P) < 4:
        return None, None
    faces = []
    for j in range(k):
        on = np.nonzero(np.abs(P @ N[j] - D[j]) < 1e-6 * scale + 1e-7)[0]
        if len(on) < 3:
            continue
        c = P[on].mean(0)
        nj = N[j] / np.linalg.norm(N[j])
        u = np.cross(nj, [1.0, 0, 0] if abs(nj[0]) < 0.9 else [0, 1.0, 0])
        u /= np.linalg.norm(u)
        v = np.cross(nj, u)
        ang = np.arctan2((P[on] - c) @ v, (P[on] - c) @ u)
        faces.append([int(i) for i in on[np.argsort(ang)]])
    if len(faces) < 4:
        return None, None
    return P, faces


CALCITE_A = 4.989
CALCITE_C = 17.062
CALCITE_SCALENO_CAP = 1.8  # crystalShape.ts; the cap support is stored per crystal in word 9, kept here for reference


def _mb_normal(h, k, l):
    g = np.array([h / CALCITE_A, (h + 2 * k) / (math.sqrt(3) * CALCITE_A), l / CALCITE_C])
    return g / np.linalg.norm(g)


def _orbit(n0):
    """Orbit of a normal under -3m (3-fold about c, mirror x -> -x, inversion), duplicates removed (crystalShape.ts orbit)."""
    out = []
    for inv in (1, -1):
        for mir in (1, -1):
            for r in range(3):
                a = r * 2 * math.pi / 3
                x, y, z = mir * n0[0], n0[1], n0[2]
                v = np.array([inv * (x * math.cos(a) - y * math.sin(a)), inv * (x * math.sin(a) + y * math.cos(a)), inv * z])
                if not any(np.linalg.norm(o - v) < 1e-6 for o in out):
                    out.append(v)
    return out


def calcite_faces(kind):
    """Normals and support family of the calcite shapes (crystalShape.ts calciteRhombFaces / calciteScalenoFaces):
    kind 1 rhombohedron e{10-14}, 6 faces, family 0; kind 2 scalenohedron v{21-34} (family 0) plus the truncating
    e{10-14} (family 1), 18 faces."""
    e = _orbit(_mb_normal(1, 0, 4))
    if kind == 1:
        return np.array(e), np.zeros(len(e), int)
    v = _orbit(_mb_normal(2, 1, 4))
    return np.array(v + e), np.array([0] * len(v) + [1] * len(e))


def crystal_planes(ex, i):
    """Half-spaces N p <= D of crystal i in centred cell coordinates (cell centres at integer + 0.5 - n/2).
    Quartz: sizes (m, r, z) words 8..10; calcite: rhombohedron (d), scalenohedron (d_v, d_e)."""
    kind = int(ex.cru[i, 3])
    sizes = ex.crf[i, 8:11]
    if kind == 0:
        Nl, fam = quartz_faces()
        d = np.where(fam == 0, sizes[0], np.where(fam == 1, sizes[1], sizes[2])).astype(np.float64)
    else:
        Nl, fam = calcite_faces(kind)
        d = np.where(fam == 0, sizes[0], sizes[1]).astype(np.float64)
    R = quat_matrix(ex.crf[i, 4:8].astype(np.float64))
    Nw = Nl @ R.T
    seed_c = ex.crf[i, 0:3].astype(np.float64) - ex.n / 2
    return Nw, d + Nw @ seed_c


def quartz_cell_fe(ex, q, cid, core):
    """Iron share (0..1 of 125 ppm) times sector and tip strength at the quartz cells q, the web's crystalSigma model
    (sceneShader.ts, issue 28): the crystal's iron record (word 14: front Fe at the surface, nucleation Fe deep inside,
    blended by the depth below the crystal surface), the facet family that bounds the point (r 1.5, m 1, z 0.45) and 0.8 to
    1.25 from the base to the tip along +c. Crystals without a record (word 14 = 0) keep their nucleation Fe everywhere.
    Before this the builder took the timeline Fe at each cell's born time (at least the nucleation Fe) with no sectors, which
    coloured the colourless bases of the amethyst points that the web leaves milky (issue 29)."""
    rec = ex.cru[cid, 14].astype(np.int64)
    has = rec != 0
    front = np.where(has, ((rec & 0xFFFF) - 1) / 65534.0, core)
    N, fam = quartz_faces()
    fam = np.where(np.arange(len(fam)) == len(fam) - 1, 3, fam)  # the base face (sector strength 1, support m)
    sizes = ex.crf[cid, 8:11].astype(np.float64)
    supp = np.where(fam[None] == 1, sizes[:, 1:2], np.where(fam[None] == 2, sizes[:, 2:3], sizes[:, 0:1]))
    ijk = np.argwhere(q)  # same order as boolean indexing with q
    pg = ijk.astype(np.float64) + 0.5
    qa = ex.crf[cid, 4:8].astype(np.float64)
    x, y, z, w = qa[:, 0], qa[:, 1], qa[:, 2], qa[:, 3]
    # rows of R^T (R = quat_matrix): local = R^T (p - seed)
    R = np.stack([
        np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1),
        np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1),
        np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1),
    ], 1)
    d = pg - ex.crf[cid, 0:3].astype(np.float64)
    loc = np.einsum('kji,kj->ki', R, d)
    g = loc @ N.T - supp
    best = np.argmax(g, 1)
    depth = np.maximum(-g.max(1), 0.0)
    age = smoothstep(0.0, 0.8 * np.maximum(sizes[:, 0], 0.5), depth)
    tip = np.clip(loc[:, 2] / (1.6 * np.maximum(sizes[:, 2], 0.5)), 0.0, 1.0)
    f = fam[best]
    sector = np.where(f == 1, 1.5, np.where(f == 2, 0.45, 1.0)) * (0.8 + 0.45 * tip)
    fe = front + (core - front) * age
    return fe, sector


def calcite_crystal_ids(ex):
    """Ids of calcite crystals (kind 1 or 2) that own calcite cells and have a valid polyhedron."""
    c = ex.mat == 6
    owned = np.bincount(ex.cid[c].ravel(), minlength=len(ex.crf))
    ids = []
    for i in np.nonzero(owned)[0]:
        if i == 0 or ex.cru[i, 3] == 0:
            continue
        N, D = crystal_planes(ex, i)
        P, faces = convex_polytope(N, D)
        if P is not None:
            ids.append(int(i))
    return np.array(ids, np.int64)


# ---------------------------------------------------------------------------------------------------------- the build
class Fields:
    """3D atlases (one z slice per tile, RGBA float) and the per-band tables."""

    def __init__(self, ex):
        self.ex = ex
        n = ex.n
        mat = ex.mat
        L = ex.look
        log('fields: smoothing occupancy')
        # calcite cells that belong to a calcite crystal drawn as its exact polyhedron are not part of the body
        self.calcite_ids = calcite_crystal_ids(ex)
        owned_cal = (mat == 6) & np.isin(ex.cid, self.calcite_ids)
        mat = np.where(owned_cal, 0, mat).astype(mat.dtype)
        log(f'fields: {len(self.calcite_ids)} calcite crystals leave the body ({int(owned_cal.sum())} cells)')
        body = np.isin(mat, [1, 2, 3, 4, 6])
        self.body_f = blur(body.astype(np.float32), 0.85)
        outside = blur((mat == 8).astype(np.float32), 1.0)
        # material weights normalised over the body solids
        wsum = blur(body.astype(np.float32), 0.7)
        w = {}
        for name, ids in (('ag', [3, 4]), ('opal', [4]), ('cel', [2]), ('cal', [6]), ('host', [1])):
            w[name] = blur(np.isin(mat, ids).astype(np.float32), 0.7)
        valid = wsum > 0.05
        W = np.stack([w['ag'], w['cel'], w['cal'], w['host'], w['opal']], -1) / np.maximum(wsum, 1e-6)[..., None]
        W = dilate_fill(W, valid, 10)
        W[~(valid | (W.sum(-1) > 0))] = [0, 0, 0, 1, 0]
        w_ag, w_cel, w_cal, w_host, w_opal = [W[..., k] for k in range(5)]
        opal_frac = np.clip(w_opal / np.maximum(w_ag, 1e-4), 0, 1)
        # born, normalised by the timeline length (solid cells 2..6 with a born time, as gatherMat in the web shader)
        bvalid = np.isin(mat, [2, 3, 4, 5, 6]) & (ex.born >= 0)
        born_n = np.where(bvalid, ex.born / ex.total_years, 0).astype(np.float32)
        born_n = dilate_fill(born_n, bvalid, 12)
        # non-agate volume coefficients per cm (agate comes from the band table in the shader)
        cela = np.array(L['celadonite'])
        host = np.array(L['host'])
        cal_alb = np.array([0.95 * math.exp(-0.02 * 0.7)] * 3)
        # web shadeCutFace: celadonite alb/ss/sa = cela/60/2, calcite 0.94/4/0.02, host rock an opaque backing
        cs, ca = medium(cela, 60.0, 2.0)
        ks, ka = medium(cal_alb, 4.0, 0.02)
        hs, ha = medium(host, 80.0, 4.0)
        s_other = w_cel[..., None] * cs + w_cal[..., None] * ks + w_host[..., None] * hs
        a_other = w_cel[..., None] * ca + w_cal[..., None] * ka + w_host[..., None] * ha
        # quartz absorption per cell: chemistry word at nucleation, iron of the zone from the timeline (web: crystalSigma)
        q = mat == 5
        cid = ex.cid[q]
        chem = ex.cru[cid, 12]
        fe = (chem & 255) / 255.0
        al = ((chem >> 8) & 255) / 255.0
        dose = (chem >> 24) / 255.0
        fe, sector = quartz_cell_fe(ex, q, cid, fe)
        # colour centres ramp in with iron as in the web's amethystFe (smoothstep from amethystFeLo to amethystFeHi);
        # exports made before the knobs existed get the web defaults
        lo = float(L.get('amethystFeLo', 0.07))
        hi = max(float(L.get('amethystFeHi', 0.17)), lo + 1e-4)
        t = np.clip((fe - lo) / (hi - lo), 0.0, 1.0)
        fe = fe * t * t * (3.0 - 2.0 * t)
        sig = (np.array(L['amethystSigma'])[None] * (fe * sector * dose * L['amethystGain'])[:, None]
               + np.array(L['smokySigma'])[None] * (al * dose * L['smokyGain'])[:, None])
        qs = np.zeros((n, n, n, 3), np.float32)
        qs[q] = sig
        qs = dilate_fill(qs, q, 4)
        self.quartz_sigma_stats = (float(sig.mean()) if len(sig) else 0.0, sig.mean(0).tolist() if len(sig) else [0, 0, 0])
        z = np.zeros((n, n, n), np.float32)
        self.atlas_src = {
            'A': np.stack([self.body_f, w_ag, opal_frac, outside], -1),
            'B': np.stack([born_n, w_host, w_cel, z], -1),
            'C': np.concatenate([qs, z[..., None]], -1),
            'D': np.concatenate([s_other, z[..., None]], -1),
            'E': np.concatenate([a_other, z[..., None]], -1),
        }
        self.bands = self.band_tables()

    def timeline_at(self, born):
        S = self.ex.tl.shape[1]
        x = np.clip(born / self.ex.total_years, 0, 1) * (S - 1)
        i0 = np.floor(x).astype(int)
        i1 = np.minimum(i0 + 1, S - 1)
        f = (x - i0)[:, None]
        tl = self.ex.tl
        return tl[0, i0] * (1 - f) + tl[0, i1] * f, tl[1, i0] * (1 - f) + tl[1, i1] * f

    def band_tables(self):
        """Per timeline column: albedo, scattering and absorption of agate grown then (web agateMedium)."""
        L = self.ex.look
        tl = self.ex.tl
        sil = tl[0, :, 1]
        vals = np.sort(sil[(sil > 0.5) & np.isfinite(sil)])
        lo_hi = (L.get('silicaClear', 240.0), L.get('silicaMilky', 520.0))  # web DEFAULT_SILICA_RANGE; the knobs were removed from look.ts
        if len(vals) >= 16:
            lo, hi = vals[int(len(vals) * 0.2)], vals[int(len(vals) * 0.92)]
            if hi - lo > 1:
                lo_hi = (lo + 0.15 * (hi - lo), lo + 0.85 * (hi - lo))
        self.silica_range = [float(lo_hi[0]), float(lo_hi[1])]
        milky = smoothstep(lo_hi[0], lo_hi[1], sil)[:, None]
        alb = np.array(L['bandClear'])[None] * (1 - milky) + np.array(L['bandMilky'])[None] * milky
        pig = tl[1, :, 2][:, None]
        rx = tl[1, :, 1][:, None]
        iron = np.array([0.24, 0.3, 0.1])[None] * (1 - smoothstep(0.2, 0.5, rx)) + np.array([0.78, 0.46, 0.08])[None] * smoothstep(0.2, 0.5, rx)
        s2 = smoothstep(0.55, 0.85, rx)
        iron = iron * (1 - s2) + np.array([0.62, 0.09, 0.04])[None] * s2
        k = np.clip(pig * 1.3, 0, 1)
        alb = alb * (1 - k) + iron * k
        dark = np.clip(tl[0, :, 3] / 50.0, 0, 1)[:, None]
        alb = alb * (1 - 0.85 * dark)
        ss = (1.6 + (20 - 1.6) * milky) * (1 - 0.6 * np.clip(pig, 0, 1)) + pig * 3 + dark * 8  # opal x1.4 in the shader
        sa = 0.08 + pig * (1 - iron) * 5 + dark * 4
        sig_s, sig_a = medium(alb, ss, sa)
        one = np.ones_like(ss)
        return (np.concatenate([sig_s, one], 1).astype(np.float32), np.concatenate([sig_a, one], 1).astype(np.float32))


def atlas_layout(n):
    tx = 16
    ty = (n + tx - 1) // tx
    return tx, ty, n * tx, n * ty


def make_atlas_image(name, vol, path_dir):
    """vol (n,n,n,4) indexed [x,y,z] -> float image, tile z at column z % 16, row z // 16; pixel (x, y) inside it."""
    n = vol.shape[0]
    tx, ty, W, H = atlas_layout(n)
    img = np.zeros((H, W, 4), np.float32)
    for z in range(n):
        cx, cy = (z % tx) * n, (z // tx) * n
        img[cy:cy + n, cx:cx + n] = vol[:, :, z].transpose(1, 0, 2)  # rows = y, cols = x
    return image_from_array(name, img, path_dir)


def image_from_array(name, arr, path_dir):
    H, W = arr.shape[:2]
    im = bpy.data.images.new(name, W, H, alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(np.ascontiguousarray(arr, np.float32).ravel())
    if path_dir:
        path = os.path.join(path_dir, name + '.exr')
        im.filepath_raw = path
        im.file_format = 'OPEN_EXR'
        im.save()
    im.pack() if not path_dir else None
    return im


# ------------------------------------------------------------------------------------------------------- node builder
class NB:
    def __init__(self, tree):
        self.t = tree
        self.nodes = tree.nodes
        self.links = tree.links
        self.k = 0

    def new(self, typ, **props):
        nd = self.nodes.new(typ)
        nd.location = (200 * (self.k % 12), -220 * (self.k // 12))
        self.k += 1
        for key, val in props.items():
            setattr(nd, key, val)
        return nd

    def put(self, src, dst):
        if isinstance(src, bpy.types.NodeSocket):
            self.links.new(src, dst)
        else:
            if isinstance(src, (int, float)):
                if hasattr(dst, 'default_value') and hasattr(dst.default_value, '__len__'):
                    dst.default_value = [float(src)] * len(dst.default_value)
                else:
                    dst.default_value = float(src)
            else:
                v = list(src)
                if len(dst.default_value) == 4 and len(v) == 3:
                    v.append(1.0)
                dst.default_value = v

    def math(self, op, a, b=0.0, c=None, clamp=False):
        nd = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.put(a, nd.inputs[0])
        self.put(b, nd.inputs[1])
        if c is not None:
            self.put(c, nd.inputs[2])
        return nd.outputs[0]

    def vmath(self, op, a, b=None, scale=None):
        nd = self.new('ShaderNodeVectorMath', operation=op)
        self.put(a, nd.inputs[0])
        if b is not None:
            self.put(b, nd.inputs[1])
        if scale is not None:
            self.put(scale, nd.inputs[3])
        return nd.outputs[1] if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else nd.outputs[0]

    def xyz(self, v):
        nd = self.new('ShaderNodeSeparateXYZ')
        self.put(v, nd.inputs[0])
        return nd.outputs[0], nd.outputs[1], nd.outputs[2]

    def comb(self, x, y, z):
        nd = self.new('ShaderNodeCombineXYZ')
        self.put(x, nd.inputs[0])
        self.put(y, nd.inputs[1])
        self.put(z, nd.inputs[2])
        return nd.outputs[0]

    def smooth(self, e0, e1, x):
        nd = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        self.put(x, nd.inputs['Value'])
        self.put(e0, nd.inputs['From Min'])
        self.put(e1, nd.inputs['From Max'])
        return nd.outputs['Result']

    def obj_coord(self):
        return self.new('ShaderNodeTexCoord').outputs['Object']


class Atlas:
    """Trilinear lookups into the slice atlases from a local position in cm."""

    def __init__(self, nb, ex, pos):
        self.nb = nb
        n = ex.n
        tx, ty, W, H = atlas_layout(n)
        c = nb.vmath('ADD', nb.vmath('SCALE', pos, scale=1.0 / ex.cm), [n / 2 - 0.5] * 3)
        c = nb.vmath('MAXIMUM', nb.vmath('MINIMUM', c, [n - 1.0] * 3), [0.0] * 3)
        cx, cy, cz = nb.xyz(c)
        z0 = nb.math('FLOOR', cz)
        z1 = nb.math('MINIMUM', nb.math('ADD', z0, 1.0), n - 1.0)
        self.f = nb.math('SUBTRACT', cz, z0)

        def uv(z):
            col = nb.math('FLOORED_MODULO', z, float(tx))
            row = nb.math('FLOOR', nb.math('DIVIDE', z, float(tx)))
            u = nb.math('DIVIDE', nb.math('ADD', nb.math('MULTIPLY', col, float(n)), nb.math('ADD', cx, 0.5)), float(W))
            v = nb.math('DIVIDE', nb.math('ADD', nb.math('MULTIPLY', row, float(n)), nb.math('ADD', cy, 0.5)), float(H))
            return nb.comb(u, v, 0.0)

        self.uv0 = uv(z0)
        self.uv1 = uv(z1)

    def sample(self, image):
        nb = self.nb
        out = []
        for uvv in (self.uv0, self.uv1):
            t = nb.new('ShaderNodeTexImage', image=image, interpolation='Linear', extension='EXTEND')
            nb.put(uvv, t.inputs['Vector'])
            out.append(t)
        rgb = nb.vmath('ADD', out[0].outputs['Color'], nb.vmath('SCALE', nb.vmath('SUBTRACT', out[1].outputs['Color'], out[0].outputs['Color']), scale=self.f))
        a = nb.math('MULTIPLY_ADD', nb.math('SUBTRACT', out[1].outputs['Alpha'], out[0].outputs['Alpha']), self.f, out[0].outputs['Alpha'])
        return rgb, a


def band_lookup(nb, img, born_n, S):
    u = nb.math('DIVIDE', nb.math('ADD', nb.math('MULTIPLY', nb.math('MINIMUM', nb.math('MAXIMUM', born_n, 0.0), 1.0), float(S - 1)), 0.5), float(S))
    t = nb.new('ShaderNodeTexImage', image=img, interpolation='Linear', extension='EXTEND')
    nb.put(nb.comb(u, 0.5, 0.0), t.inputs['Vector'])
    return t.outputs['Color'], t.outputs['Alpha']


def volume_from_coeffs(nb, sig_s, sig_a, anisotropy):
    """A volume with absorption and scattering coefficients per channel, per cm (Volume Coefficients node)."""
    v = nb.new('ShaderNodeVolumeCoefficients')
    nb.put(sig_a, v.inputs['Absorption Coefficients'])
    nb.put(sig_s, v.inputs['Scatter Coefficients'])
    nb.put(anisotropy, v.inputs['Anisotropy'])
    nb.put([0.0, 0.0, 0.0], v.inputs['Emission Coefficients'])
    return v.outputs[0]


def new_material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, NB(m.node_tree)


def body_material(ex, fields, imgs, band_imgs, plane):
    """Host rock, celadonite, agate, calcite: a dielectric surface over a banded volume; rock is opaque."""
    L = ex.look
    m, nb = new_material('geode_body')
    out = nb.new('ShaderNodeOutputMaterial')
    pos = nb.obj_coord()
    at = Atlas(nb, ex, pos)
    A, Aa = at.sample(imgs['A'])   # body field, agate weight, opal fraction | outside weight
    B, _ = at.sample(imgs['B'])    # born, host weight, celadonite weight
    D, _ = at.sample(imgs['D'])    # sigma_s of the other materials
    E, _ = at.sample(imgs['E'])    # sigma_a of the other materials
    _, w_ag, opal = nb.xyz(A)
    born_n, w_host, _ = nb.xyz(B)
    S = fields.bands[0].shape[0]
    band_s, _ = band_lookup(nb, band_imgs[0], born_n, S)   # sigma_s per cm of the band grown at that time
    band_ab, _ = band_lookup(nb, band_imgs[1], born_n, S)  # sigma_a per cm
    k_ag = nb.math('MULTIPLY', w_ag, nb.math('MULTIPLY_ADD', opal, 0.4, 1.0))  # opal-CT scatters 1.4x (web agateMedium)
    sig_s = nb.vmath('ADD', nb.vmath('SCALE', band_s, scale=k_ag), D)
    sig_a = nb.vmath('ADD', nb.vmath('SCALE', band_ab, scale=k_ag), E)
    # isotropic phase, so the albedo inversion of medium() holds (research 1.3 suggests g 0.3 to 0.6 for agate)
    nb.put(volume_from_coeffs(nb, sig_s, sig_a, 0.0), out.inputs['Volume'])

    # surface: which part of the surface is this
    cut_d = nb.math('ABSOLUTE', nb.math('SUBTRACT', nb.vmath('DOT_PRODUCT', pos, plane['normal']), plane['offset_cm'])) if plane else None
    on_cut = nb.math('LESS_THAN', cut_d, 0.35 * ex.cm) if plane else 0.0
    ext = nb.math('MULTIPLY', nb.smooth(0.25, 0.55, Aa), nb.math('SUBTRACT', 1.0, on_cut))   # exterior rind
    opaque = nb.math('MAXIMUM', nb.smooth(0.35, 0.7, w_host), ext)
    # host rock: speckled (web shadeCutFace), rind: two tones with rust (web exteriorAlbedo, simplified)
    nz = nb.new('ShaderNodeTexNoise')
    nb.put(pos, nz.inputs['Vector'])
    nb.put(4.0 / ex.cm * 0.125, nz.inputs['Scale'])
    nb.put(4.0, nz.inputs['Detail'])
    nz2 = nb.new('ShaderNodeTexNoise')
    nb.put(pos, nz2.inputs['Vector'])
    nb.put(3.0 / ex.cm * 0.125, nz2.inputs['Scale'])
    nb.put(2.0, nz2.inputs['Detail'])
    sp = nz.outputs['Fac']
    speck = nb.smooth(0.55, 0.8, nz2.outputs['Fac'])
    host_c = nb.vmath('SCALE', L['host'], scale=nb.math('MULTIPLY_ADD', sp, 0.9, 0.55))
    host_c = nb.vmath('SCALE', host_c, scale=nb.math('MULTIPLY_ADD', speck, -0.39, 1.0))
    nz3 = nb.new('ShaderNodeTexNoise')
    nb.put(pos, nz3.inputs['Vector'])
    nb.put(0.6, nz3.inputs['Scale'])
    tone = nb.smooth(0.3, 0.7, nz3.outputs['Fac'])
    rind = nb.vmath('ADD', L['exteriorA'], nb.vmath('SCALE', nb.vmath('SUBTRACT', L['exteriorB'], L['exteriorA']), scale=tone))
    op_col = nb.vmath('ADD', host_c, nb.vmath('SCALE', nb.vmath('SUBTRACT', rind, host_c), scale=ext))
    rough_cut = 0.03 if ex.cut and ex.cut['style'] == 'saw' else 0.35
    # opaque rock: diffuse under a Fresnel weighted dielectric gloss (F0 about 0.035); plain BSDFs keep the closure
    # count of surface plus volume inside Cycles' budget, which two Principled BSDFs exceed
    op_rough = nb.math('ADD', nb.math('MULTIPLY', on_cut, rough_cut - 0.7), 0.7) if plane else 0.7
    dif = nb.new('ShaderNodeBsdfDiffuse')
    nb.put(op_col, dif.inputs['Color'])
    gls = nb.new('ShaderNodeBsdfGlossy')
    nb.put([1.0, 1.0, 1.0], gls.inputs['Color'])
    nb.put(op_rough, gls.inputs['Roughness'])
    fres = nb.new('ShaderNodeFresnel')
    nb.put(1.45, fres.inputs['IOR'])
    op = nb.new('ShaderNodeMixShader')
    nb.put(fres.outputs[0], op.inputs[0])
    nb.put(dif.outputs[0], op.inputs[1])
    nb.put(gls.outputs[0], op.inputs[2])
    di = nb.new('ShaderNodeBsdfGlass')
    nb.put([1.0, 1.0, 1.0], di.inputs['Color'])
    nb.put(AGATE_IOR, di.inputs['IOR'])
    nb.put(nb.math('ADD', nb.math('MULTIPLY', on_cut, rough_cut - 0.25), 0.25) if plane else 0.25, di.inputs['Roughness'])
    mix = nb.new('ShaderNodeMixShader')
    nb.put(opaque, mix.inputs[0])
    nb.put(di.outputs[0], mix.inputs[1])
    nb.put(op.outputs[0], mix.inputs[2])
    nb.put(mix.outputs[0], out.inputs['Surface'])
    return m


QUARTZ_IOR = (1.5421, 1.5460, 1.5525)  # n_o at 650, 550, 450 nm (research 1.1, Ghosh 1999)


def quartz_material(ex, imgs, dispersion):
    """dispersion 'channels': one Glass BSDF whose IOR (node 'quartz_ior') is set per colour pass by render_to;
    'closures': three Glass BSDFs, one per channel and IOR, in one render (unbiased but very noisy through several
    interfaces); 'none': n_o at 550 nm."""
    m, nb = new_material('quartz')
    out = nb.new('ShaderNodeOutputMaterial')
    pos = nb.obj_coord()
    at = Atlas(nb, ex, pos)
    A, _ = at.sample(imgs['A'])
    C, _ = at.sample(imgs['C'])
    body, _, _ = nb.xyz(A)
    buried = nb.smooth(0.5, 0.6, body)   # inside the wall: the crystal is clipped there
    if dispersion == 'closures':
        add1 = nb.new('ShaderNodeAddShader')
        add2 = nb.new('ShaderNodeAddShader')
        gl = []
        for k, ior in enumerate(QUARTZ_IOR):
            g = nb.new('ShaderNodeBsdfGlass')
            col = [0.0, 0.0, 0.0]
            col[k] = 1.0
            nb.put(col, g.inputs['Color'])
            nb.put(ior, g.inputs['IOR'])
            nb.put(0.015, g.inputs['Roughness'])
            gl.append(g)
        nb.put(gl[0].outputs[0], add1.inputs[0])
        nb.put(gl[1].outputs[0], add1.inputs[1])
        nb.put(add1.outputs[0], add2.inputs[0])
        nb.put(gl[2].outputs[0], add2.inputs[1])
        glass = add2.outputs[0]
    else:
        iv = nb.new('ShaderNodeValue', name='quartz_ior', label='quartz_ior')
        iv.outputs[0].default_value = QUARTZ_IOR[1]
        g = nb.new('ShaderNodeBsdfGlass')
        nb.put([1.0, 1.0, 1.0], g.inputs['Color'])
        nb.put(iv.outputs[0], g.inputs['IOR'])
        nb.put(0.015, g.inputs['Roughness'])
        glass = g.outputs[0]
    tr = nb.new('ShaderNodeBsdfTransparent')
    mix = nb.new('ShaderNodeMixShader')
    nb.put(buried, mix.inputs[0])
    nb.put(glass, mix.inputs[1])
    nb.put(tr.outputs[0], mix.inputs[2])
    nb.put(mix.outputs[0], out.inputs['Surface'])
    # Beer-Lambert absorption per cm, none where the polyhedron is buried in the wall
    keep = nb.math('SUBTRACT', 1.0, buried)
    sig = nb.vmath('SCALE', C, scale=keep)
    # milky body from fine inclusions (web crystalMilk): amethyst zones keep a third, as in the shader (sigma.g 0.1 to 1.2)
    ss = milk_sigma_s(ex.look.get('crystalMilk', QUARTZ_MILK_DEFAULT), QUARTZ_MILK_PATH)
    _, cg, _ = nb.xyz(C)
    bleach = nb.smooth(0.1, 1.2, cg)
    fac = nb.math('ADD', 1.0, nb.math('MULTIPLY', bleach, AMETHYST_MILK_BLEACH - 1.0))
    ss_k = nb.math('MULTIPLY', nb.math('MULTIPLY', fac, keep), ss)
    sig_s = nb.vmath('SCALE', [1.0, 1.0, 1.0], scale=ss_k)
    nb.put(volume_from_coeffs(nb, sig_s, sig, 0.0), out.inputs['Volume'])
    return m


# Web milk term (sceneShader.ts): colour += exp(-sigma * path) * milk * E / pi, a Lambertian body of albedo `milk` seen
# through `path` cm of the crystal's own absorption (MILK_PATH 2.45 for quartz, 2.5 for calcite). Cycles gets the matching
# non-absorbing isotropic scatterer: the diffuse reflectance of a conservative slab of optical depth tau is, in the
# two-stream approximation, R = 0.75 tau / (1 + 0.75 tau). Setting R = milk at the web's reference path gives
# tau = (4/3) milk / (1 - milk) and sigma_s = tau / path per cm. For small milk this is 0.54 milk per cm (the old calcite
# estimate was 0.5 milk). Assumptions: isotropic, no extra absorption (the web milk does not dim the transmitted light
# either, so the Cycles crystal is a little darker in transmission than the web), a scatterer that is the same in every
# direction and wavelength, and the reference path standing for the crystal's thickness.
QUARTZ_MILK_PATH = 2.45
CALCITE_MILK_PATH = 2.5
QUARTZ_MILK_DEFAULT = 0.3          # look.ts: the value of most looks when the export has no crystalMilk
AMETHYST_MILK_BLEACH = 0.33        # minerals.ts quartz optics bleachC: coloured zones keep a third of the milk


def milk_sigma_s(milk, path):
    milk = min(max(float(milk), 0.0), 0.95)
    return (4.0 / 3.0) * milk / (1.0 - milk) / path


def calcite_material(ex, imgs):
    """Calcite crystals: one Glass BSDF at the mean index calciteIor (no birefringence, as in the web), Beer-Lambert
    absorption calciteSigma per cm and a grey scattering volume from calciteMilk (milk_sigma_s). Clipped by the wall like quartz."""
    L = ex.look
    sigma = [float(x) for x in L.get('calciteSigma', [0.03, 0.09, 0.28])]
    ior = float(L.get('calciteIor', 1.6))
    milk = float(L.get('calciteMilk', 0.1))
    m, nb = new_material('calcite')
    out = nb.new('ShaderNodeOutputMaterial')
    pos = nb.obj_coord()
    at = Atlas(nb, ex, pos)
    A, _ = at.sample(imgs['A'])
    body, _, _ = nb.xyz(A)
    buried = nb.smooth(0.5, 0.6, body)
    g = nb.new('ShaderNodeBsdfGlass')
    nb.put([1.0, 1.0, 1.0], g.inputs['Color'])
    nb.put(ior, g.inputs['IOR'])
    nb.put(0.015, g.inputs['Roughness'])
    tr = nb.new('ShaderNodeBsdfTransparent')
    mix = nb.new('ShaderNodeMixShader')
    nb.put(buried, mix.inputs[0])
    nb.put(g.outputs[0], mix.inputs[1])
    nb.put(tr.outputs[0], mix.inputs[2])
    nb.put(mix.outputs[0], out.inputs['Surface'])
    keep = nb.math('SUBTRACT', 1.0, buried)
    sig_a = nb.vmath('SCALE', [sigma[0], sigma[1], sigma[2]], scale=keep)
    ss = milk_sigma_s(milk, CALCITE_MILK_PATH)
    sig_s = nb.vmath('SCALE', [ss, ss, ss], scale=keep)
    nb.put(volume_from_coeffs(nb, sig_s, sig_a, 0.0), out.inputs['Volume'])
    return m


# --------------------------------------------------------------------------------------------------------- the meshes
def mesh_from_quads(name, verts, quads):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set('co', verts.astype(np.float32).ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set('vertex_index', quads.astype(np.int32).ravel())
    me.polygons.add(len(quads))
    me.polygons.foreach_set('loop_start', (np.arange(len(quads)) * 4).astype(np.int32))
    me.update(calc_edges=True)
    me.validate(verbose=False)
    return me


def shade(me, smooth, angle=None):
    try:
        if smooth:
            me.shade_smooth()
            if angle is not None:
                me.set_sharp_from_angle(angle=angle)
        else:
            me.shade_flat()
    except AttributeError:
        me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))


def body_mesh(ex, fields, side, plane_c):
    """Surface nets of the smoothed body occupancy, intersected with the kept half space (side +1 / -1 / 0)."""
    n = ex.n
    P = 2
    f = np.pad(fields.body_f, P, constant_values=0.0)
    if side != 0:
        nrm = np.array(plane_c['normal'])
        off = plane_c['offset_cells']
        ax = np.arange(-P, n + P) + 0.5 - n / 2
        X, Y, Z = np.meshgrid(ax, ax, ax, indexing='ij')
        sd = side * (nrm[0] * X + nrm[1] * Y + nrm[2] * Z - off)
        f = np.minimum(f, 0.5 + sd.astype(np.float32))
    verts, quads = surface_nets(f)
    v = verts - P + 0.5 - n / 2  # centred cell coordinates
    if side != 0:
        sdv = v @ nrm - off
        snap = np.abs(sdv) < 0.75
        v[snap] -= sdv[snap, None] * nrm[None, :]
    me = mesh_from_quads('body', v * ex.cm, quads)
    shade(me, True, math.radians(40))
    return me


def quartz_pieces(ex, side, plane_c, calcite_ids=None):
    """Convex polyhedra of all quartz crystals (or, with calcite_ids, those calcite crystals) that own cells, clipped
    by the cut plane, in cm."""
    q = ex.mat == 5
    owned = np.bincount(ex.cid[q].ravel(), minlength=len(ex.crf))
    if calcite_ids is not None:
        ids = calcite_ids
    else:
        ids = [i for i in np.nonzero(owned)[0] if i != 0 and ex.cru[i, 3] == 0]
    pieces = []
    for i in ids:
        N, D = crystal_planes(ex, i)
        if side != 0:
            nrm = np.array(plane_c['normal'], float)
            N = np.vstack([N, -side * nrm])
            D = np.append(D, -side * plane_c['offset_cells'])
        P, faces = convex_polytope(N, D)
        if P is None:
            continue
        pieces.append((int(i), P * ex.cm, faces))
    return pieces


def union_pieces(name, pieces, coll):
    """One mesh: the Manifold boolean union of all pieces (overlapping crystals become one dielectric)."""
    objs = []
    for i, P, faces in pieces:
        me = bpy.data.meshes.new(f'qz{i}')
        me.from_pydata(P.tolist(), [], faces)
        me.update()
        ob = bpy.data.objects.new(f'qz{i}', me)
        coll.objects.link(ob)
        objs.append(ob)
    if not objs:
        return None
    base = objs[0]
    ops = bpy.data.collections.new(name + '_ops')
    bpy.context.scene.collection.children.link(ops)
    for ob in objs[1:]:
        coll.objects.unlink(ob)
        ops.objects.link(ob)
    result = None
    for solver in ('MANIFOLD', 'EXACT'):
        mod = base.modifiers.new('union', 'BOOLEAN')
        mod.operation = 'UNION'
        mod.operand_type = 'COLLECTION'
        mod.collection = ops
        mod.solver = solver
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(base.evaluated_get(dg))
        base.modifiers.remove(mod)
        if len(me.polygons) > 0:
            result = me
            log(f'  union of {len(objs)} crystals with {solver}: {len(me.polygons)} faces')
            break
        bpy.data.meshes.remove(me)
        log(f'  union with {solver} gave nothing, trying the next solver')
    for ob in list(ops.objects) + [base]:
        bpy.data.objects.remove(ob)
    bpy.data.collections.remove(ops)
    if result is not None:
        result.name = name
        # triangles: Cycles' volume bounds (OpenVDB mesh to volume) trips over the n-gons of the union in some builds
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(result)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.to_mesh(result)
        bm.free()
        shade(result, False)
    return result


# ----------------------------------------------------------------------------------------------------- scene and look
WEB_TO_BLENDER = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # (x, y, z) web -> (x, -z, y), rotation about X


def mat4(R, t):
    from mathutils import Matrix
    M = Matrix.Identity(4)
    for r in range(3):
        for c in range(3):
            M[r][c] = R[r][c]
        M[r][3] = t[r]
    return M


def env_images(ex, size=(2048, 1024)):
    """The web studio (sceneShader envW at roughness 0 and the camera-ray background) baked to equirect images."""
    W, H = size
    cam = ex.cam
    R, U, F = (np.array(cam[k]) for k in ('right', 'up', 'fwd'))
    nrm = lambda v: v / np.linalg.norm(v)
    key, fill, rim = nrm(-R * 0.5 + U * 0.85 - F * 0.45), nrm(R * 0.9 + U * 0.1 - F * 0.55), nrm(U * 0.35 + F * 0.9 - R * 0.25)
    u = (np.arange(W) + 0.5) / W
    v = (np.arange(H) + 0.5) / H
    phi = (0.5 - u) * 2 * math.pi
    th = (v - 0.5) * math.pi
    PH, TH = np.meshgrid(phi, th)  # rows = v (bottom first, as Blender stores pixels)
    db = np.stack([np.cos(TH) * np.cos(PH), np.cos(TH) * np.sin(PH), np.sin(TH)], -1)
    d = db @ WEB_TO_BLENDER  # blender -> web: inverse of the rotation is its transpose
    up = d @ U
    c = np.array([0.03, 0.031, 0.036]) + (np.array([0.2, 0.21, 0.235]) - np.array([0.03, 0.031, 0.036])) * smoothstep(-0.8, 0.9, up)[..., None]

    def box(cdir, rad, soft):
        return smoothstep(math.cos(rad + soft), math.cos(max(rad - soft, 0.01)), d @ cdir)[..., None]

    s = 0.05
    c = c + np.array([8.0, 7.7, 7.2]) * box(key, 0.42, s) + np.array([2.6, 2.9, 3.2]) * box(fill, 0.5, s) + np.array([5.0, 5.2, 5.6]) * box(rim, 0.25, s)
    env = np.concatenate([c, np.ones_like(c[..., :1])], -1).astype(np.float32)
    bg = np.array(ex.look['background'])[None, None] * (1 + 0.6 * smoothstep(-0.5, 0.8, up))[..., None]
    bgi = np.concatenate([bg, np.ones_like(bg[..., :1])], -1).astype(np.float32)
    return env, bgi


def setup_world(env_img, bg_img):
    w = bpy.data.worlds.new('studio')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    nb = NB(nt)
    out = nb.new('ShaderNodeOutputWorld')
    e1 = nb.new('ShaderNodeTexEnvironment', image=env_img, interpolation='Linear')
    e2 = nb.new('ShaderNodeTexEnvironment', image=bg_img, interpolation='Linear')
    b1 = nb.new('ShaderNodeBackground')
    b2 = nb.new('ShaderNodeBackground')
    nb.put(e1.outputs['Color'], b1.inputs['Color'])
    nb.put(e2.outputs['Color'], b2.inputs['Color'])
    lp = nb.new('ShaderNodeLightPath')
    mix = nb.new('ShaderNodeMixShader')
    nb.put(lp.outputs['Is Camera Ray'], mix.inputs[0])
    nb.put(b1.outputs[0], mix.inputs[1])
    nb.put(b2.outputs[0], mix.inputs[2])
    nb.put(mix.outputs[0], out.inputs['Surface'])
    try:
        w.cycles.sampling_method = 'MANUAL'
        w.cycles.sample_map_resolution = 2048
    except AttributeError:
        pass


def setup_camera(ex, root):
    cam = ex.cam
    cd = bpy.data.cameras.new('web_camera')
    cd.sensor_fit = 'VERTICAL'
    cd.sensor_height = 24.0
    fov = math.radians(cam['orbit']['fovDeg'])
    cd.lens = 12.0 / math.tan(fov / 2)
    cd.clip_start = 0.1
    cd.clip_end = 2000
    ob = bpy.data.objects.new('web_camera', cd)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = root
    R = np.stack([np.array(cam['right']), np.array(cam['up']), -np.array(cam['fwd'])], 1)
    ob.matrix_basis = mat4(R, cam['eye'])
    bpy.context.scene.camera = ob
    return ob


def setup_device(pref):
    sc = bpy.context.scene
    prefs = bpy.context.preferences.addons['cycles'].preferences
    tried = []
    for t in (['OPTIX', 'CUDA'] if pref == 'auto' else [pref]):
        if t == 'CPU':
            break
        try:
            prefs.compute_device_type = t
        except TypeError:
            tried.append(f'{t}: not in this build')
            continue
        prefs.refresh_devices()
        devs = [d for d in prefs.devices if d.type == t]
        if devs:
            for d in prefs.devices:
                d.use = d.type == t
            sc.cycles.device = 'GPU'
            return t, tried
        tried.append(f'{t}: no device')
    sc.cycles.device = 'CPU'
    return 'CPU', tried


def setup_render(args, device):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.samples = args.samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.006
    # agate is a dense scatterer (mean free path 0.05 to 0.6 mm) with albedo close to 1: light only comes back out of
    # it after hundreds of volume bounces, so the volume budget has to be large or the bands render dark
    c.max_bounces = 2048
    c.diffuse_bounces = 4
    c.glossy_bounces = 16
    c.transmission_bounces = 32
    c.volume_bounces = 1024
    c.transparent_max_bounces = 64
    c.caustics_reflective = True
    c.caustics_refractive = True
    c.sample_clamp_indirect = 20.0
    c.sample_clamp_direct = 0.0
    den = [e.identifier for e in c.bl_rna.properties['denoiser'].enum_items]
    c.use_denoising = bool(den)
    if den:
        c.denoiser = 'OPTIX' if ('OPTIX' in den and device == 'OPTIX') else den[0]
    if args.threads:
        sc.render.threads_mode = 'FIXED'
        sc.render.threads = args.threads
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.display_settings.display_device = 'sRGB'
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.image_settings.color_depth = '8'
    return den


def render_to(path, w, h, samples, dispersion):
    """Renders scene-linear EXR (one per colour pass with 'channels' dispersion), merges the passes channel by channel
    and writes the PNG through the scene's view transform (AgX). Returns seconds spent rendering."""
    sc = bpy.context.scene
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.resolution_percentage = 100
    sc.cycles.samples = samples
    st = sc.render.image_settings
    st.file_format = 'OPEN_EXR'
    st.color_mode = 'RGBA'
    st.color_depth = '32'
    base = os.path.splitext(path)[0]
    passes = []
    t = time.time()
    node = bpy.data.materials['quartz'].node_tree.nodes.get('quartz_ior')
    if dispersion == 'channels' and node is not None:
        for k, ior in enumerate(QUARTZ_IOR):
            node.outputs[0].default_value = ior
            sc.render.filepath = f'{base}-n{ior:.4f}.exr'
            bpy.ops.render.render(write_still=True)
            passes.append(sc.render.filepath)
            log(f'  pass {k} (IOR {ior}) {time.time() - t:.0f}s')
        node.outputs[0].default_value = QUARTZ_IOR[1]
    else:
        sc.render.filepath = base + '.exr'
        bpy.ops.render.render(write_still=True)
        passes.append(sc.render.filepath)
    sec = time.time() - t
    ims = [bpy.data.images.load(p) for p in passes]
    w, h = ims[0].size  # smaller than the resolution when a border crop is set
    px = [np.empty(w * h * 4, np.float32) for _ in ims]
    for im, a in zip(ims, px):
        im.pixels.foreach_get(a)
    out = px[0].reshape(-1, 4).copy()
    if len(px) == 3:
        for k in range(3):
            out[:, k] = px[k].reshape(-1, 4)[:, k]
    merged = bpy.data.images.new('merged', w, h, alpha=True, float_buffer=True)
    merged.pixels.foreach_set(out.ravel())
    if len(px) == 3:
        merged.filepath_raw = base + '.exr'
        merged.file_format = 'OPEN_EXR'
        merged.save()
    st.file_format = 'PNG'
    st.color_mode = 'RGB'
    st.color_depth = '8'
    merged.save_render(path, scene=sc)
    # the same frame presented the web renderer's way (its AgX, saturation, vignette), for like-for-like comparison
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import web_tonemap
    look = sc.get('geode_look', {})
    rgb = out.reshape(h, w, 4)[..., :3].astype(float)
    web_tonemap.save_png(web_tonemap.present(rgb, look.get('exposure', 1.0), look.get('saturation', 1.12), warmth=look.get('warmth', 0.0)), base + '-webtm.png')
    for im in ims + [merged]:
        bpy.data.images.remove(im)
    return sec


# --------------------------------------------------------------------------------------------------------------- main
def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ex = Export(args.export)
    preset = ex.m.get('preset', 'geode')
    out_png = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    asset_dir = os.path.splitext(os.path.abspath(args.blend))[0] + '_assets' if args.blend else ''
    if asset_dir:
        os.makedirs(asset_dir, exist_ok=True)
    stats = {'preset': preset, 'export': os.path.abspath(args.export), 'blender': bpy.app.version_string}

    t = time.time()
    fields = Fields(ex)
    log('fields done')
    imgs = {k: make_atlas_image(f'atlas_{k}', v, asset_dir) for k, v in fields.atlas_src.items()}
    S = fields.bands[0].shape[0]
    band_imgs = (image_from_array('bands_scatter', fields.bands[0].reshape(1, S, 4), asset_dir),
                 image_from_array('bands_absorb', fields.bands[1].reshape(1, S, 4), asset_dir))
    env, bg = env_images(ex)
    env_img = image_from_array('studio_env', env, asset_dir)
    bg_img = image_from_array('studio_bg', bg, asset_dir)
    log('images done')

    root = bpy.data.objects.new('geode_root', None)
    bpy.context.scene.collection.objects.link(root)
    root.matrix_basis = mat4(WEB_TO_BLENDER, [0, 0, 0])
    coll = bpy.context.scene.collection

    plane_c = None
    plane_cm = None
    if ex.cut:
        nrm = np.array(ex.cut['plane']['normal'], float)
        nrm /= np.linalg.norm(nrm)
        plane_c = {'normal': nrm.tolist(), 'offset_cells': ex.cut['plane']['offset'] / ex.cm}
        plane_cm = {'normal': nrm.tolist(), 'offset_cm': ex.cut['plane']['offset']}
    mbody = body_material(ex, fields, imgs, band_imgs, plane_cm)
    mquartz = quartz_material(ex, imgs, args.dispersion)
    mcalcite = calcite_material(ex, imgs)

    halves = [(+1, 'A'), (-1, 'B')] if ex.cut else [(0, '')]
    keep = (ex.cut or {}).get('keep')
    stats['crystals'] = {}
    for side, name in halves:
        if keep and keep != name:
            continue
        holder = bpy.data.objects.new(f'half{name}' if name else 'whole', None)
        coll.objects.link(holder)
        holder.parent = root
        if name:
            h = ex.halves
            Rm = np.array(h['rot' + name], float).reshape(3, 3)
            hinge = np.array(h['hinge'], float)
            holder.matrix_basis = mat4(Rm, hinge - Rm @ hinge)
        tb = time.time()
        me = body_mesh(ex, fields, side, plane_c)
        me.materials.append(mbody)
        ob = bpy.data.objects.new(f'body{name}', me)
        coll.objects.link(ob)
        ob.parent = holder
        log(f'body {name}: {len(me.vertices)} verts, {len(me.polygons)} quads in {time.time() - tb:.1f}s')
        tq = time.time()
        pieces = quartz_pieces(ex, side, plane_c)
        qm = union_pieces(f'quartz{name}', pieces, coll)
        if qm is not None:
            qm.materials.clear()
            qm.materials.append(mquartz)
            qo = bpy.data.objects.new(f'quartz{name}', qm)
            coll.objects.link(qo)
            qo.parent = holder
        stats['crystals'][name or 'whole'] = len(pieces)
        log(f'quartz {name}: {len(pieces)} crystals in {time.time() - tq:.1f}s')
        tc = time.time()
        cpieces = quartz_pieces(ex, side, plane_c, fields.calcite_ids)
        cm_ = union_pieces(f'calcite{name}', cpieces, coll)
        if cm_ is not None:
            cm_.materials.clear()
            cm_.materials.append(mcalcite)
            co = bpy.data.objects.new(f'calcite{name}', cm_)
            coll.objects.link(co)
            co.parent = holder
        stats.setdefault('calciteCrystals', {})[name or 'whole'] = len(cpieces)
        log(f'calcite {name}: {len(cpieces)} crystals in {time.time() - tc:.1f}s')
    stats['buildSeconds'] = round(time.time() - t, 1)

    bpy.context.scene['geode_look'] = {'exposure': ex.look.get('exposure', 1.0), 'saturation': ex.look.get('saturation', 1.12)}
    setup_world(env_img, bg_img)
    setup_camera(ex, root)
    device, tried = setup_device(args.device)
    den = setup_render(args, device)
    if args.border:
        b = [float(x) for x in args.border.split(',')]
        sc = bpy.context.scene
        sc.render.use_border = True
        sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = b
    stats['device'] = device
    stats['devicesTried'] = tried
    stats['denoisers'] = den
    stats['silicaRange'] = fields.silica_range
    stats['quartzSigmaMean'] = fields.quartz_sigma_stats[1]
    log(f'device {device} (tried: {tried or "-"}), denoisers available: {den or "none"}')
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend))
        log('saved', args.blend)
    if not args.no_render:
        w, h = (int(x) for x in args.size.split('x'))
        stats['renders'] = []
        sec = render_to(out_png, w, h, args.samples, args.dispersion)
        stats['renders'].append({'file': out_png, 'size': [w, h], 'samples': args.samples, 'seconds': round(sec, 1)})
        log(f'rendered {out_png} {w}x{h} {args.samples} spp in {sec:.1f}s')
        if args.hero:
            hw, hh = (int(x) for x in args.hero.split('x'))
            hp = os.path.splitext(out_png)[0] + f'-{hw}x{hh}.png'
            hs = args.hero_samples or args.samples
            sec = render_to(hp, hw, hh, hs, args.dispersion)
            stats['renders'].append({'file': hp, 'size': [hw, hh], 'samples': hs, 'seconds': round(sec, 1)})
            log(f'rendered {hp} {hw}x{hh} {hs} spp in {sec:.1f}s')
    stats['totalSeconds'] = round(time.time() - T0, 1)
    with open(os.path.splitext(out_png)[0] + '.json', 'w') as f:
        json.dump(stats, f, indent=2)
    log('done', json.dumps(stats))


main()
