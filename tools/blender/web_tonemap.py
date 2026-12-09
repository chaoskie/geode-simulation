# Presents a scene-linear Cycles EXR exactly the way the web renderer presents its frame (PRESENT_WGSL in
# src/render/sceneShader.ts: exposure, vignette, saturation, the three.js AgX, sRGB), so a comparison with the web image
# measures the scene radiance and not the difference between Blender's AgX and the web's.
#
#   blender -b --factory-startup -P tools/blender/web_tonemap.py -- in.exr out.png [--manifest export/manifest.json]
#                                                                  [--no-vignette] [--no-saturation]
# Exposure, saturation and warmth come from the manifest's look (defaults 1, 1.12 and 0), the vignette strength is the renderer's 0.35.
import argparse
import json
import sys

import bpy
import numpy as np

COLS = lambda *cols: np.array(cols, float).T  # WGSL mat3x3f(a, b, c) takes columns
TO2020 = COLS((0.6274, 0.0691, 0.0164), (0.3293, 0.9195, 0.0880), (0.0433, 0.0113, 0.8956))
FROM2020 = COLS((1.6605, -0.1246, -0.0182), (-0.5876, 1.1329, -0.1006), (-0.0728, -0.0083, 1.1187))
# columns, as the published AgX inset is written in GLSL mat3(vec3, vec3, vec3); a neutral grey must map to itself
INSET = COLS((0.856627153315983, 0.137318972929847, 0.11189821299995), (0.0951212405381588, 0.761241990602591, 0.0767994186031903),
             (0.0482516061458583, 0.101439036467562, 0.811302368396859))
OUTSET = COLS((1.1271005818144368, -0.1413297634984383, -0.14132976349843826), (-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
              (-0.016493938717834573, -0.016493938717834257, 1.2519364065950405))


def agx(c):
    c = c @ (INSET @ TO2020).T
    c = np.log2(np.maximum(c, 1e-10))
    lo, hi = -12.47393, 4.026069
    x = np.clip((c - lo) / (hi - lo), 0, 1)
    x2 = x * x
    x4 = x2 * x2
    c = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232
    c = c @ OUTSET.T
    c = np.maximum(c, 0) ** 2.2
    c = c @ FROM2020.T
    return np.clip(c, 0, 1)


def srgb(c):
    c = np.maximum(c, 0)
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def present(rgb, exposure=1.0, saturation=1.12, vignette=0.35, warmth=0.0):
    """rgb (h, w, 3) scene linear (row order does not matter, the vignette is symmetric) -> display sRGB 0..1.
    warmth is the look's white balance (PRESENT_WGSL: red times 1 + w, green 1 + 0.3 w, blue 1 - w, before the saturation)."""
    h, w = rgb.shape[:2]
    v = (np.arange(h) + 0.5) / h - 0.5
    u = (np.arange(w) + 0.5) / w - 0.5
    vig = 1 - vignette * (u[None, :] ** 2 + v[:, None] ** 2) * 1.6
    lin = rgb * exposure * vig[..., None] * np.array([1 + warmth, 1 + 0.3 * warmth, 1 - warmth])
    luma = lin @ np.array([0.2126, 0.7152, 0.0722])
    lin = np.maximum(luma[..., None] + (lin - luma[..., None]) * saturation, 0)
    return srgb(agx(lin))


def save_png(out, path):
    h, w = out.shape[:2]
    rgba = np.concatenate([out, np.ones((h, w, 1))], -1).astype(np.float32)
    o = bpy.data.images.new('webtm', w, h, alpha=False, float_buffer=False)
    o.pixels.foreach_set(rgba.ravel())
    o.filepath_raw = path
    o.file_format = 'PNG'
    o.save()
    bpy.data.images.remove(o)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    p = argparse.ArgumentParser()
    p.add_argument('inp')
    p.add_argument('out')
    p.add_argument('--manifest', default='')
    p.add_argument('--no-vignette', action='store_true')
    p.add_argument('--no-saturation', action='store_true')
    a = p.parse_args(argv)
    look = {}
    if a.manifest:
        with open(a.manifest) as f:
            look = json.load(f).get('look', {})
    im = bpy.data.images.load(a.inp)
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    rgb = px.reshape(h, w, 4)[..., :3].astype(float)
    sat = 1.0 if a.no_saturation else look.get('saturation', 1.12)
    out = present(rgb, look.get('exposure', 1.0), sat, 0.0 if a.no_vignette else 0.35, look.get('warmth', 0.0))
    save_png(out, a.out)
    print('wrote', a.out)


if __name__ == '__main__':
    main()
