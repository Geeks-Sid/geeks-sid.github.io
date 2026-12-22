"""Cut a whole-slide image into the Deep Zoom pyramid the pathology section reads.

    pip install tifffile imagecodecs numpy scipy pillow
    python scripts/assets/tile_slide.py <slide.svs> public/slide

Slide in use: TCGA-06-1087-01Z-00-DX2 (glioblastoma, H&E, 20x, 0.5015 um/px), open access, NCI GDC,
file dd43c813-8113-4adb-8a35-d30ef7530199. The bare glass is replaced by the page colour.
"""
import math
import os
import sys

import numpy as np
import tifffile
from PIL import Image
from scipy import ndimage as ndi

PAGE = np.array([0xF1, 0xF1, 0xF3], np.float32)
TILE, OVERLAP, MPP = 512, 1, 0.5015
src, out = sys.argv[1], sys.argv[2]

a = tifffile.TiffFile(src).series[0].levels[0].asarray()[..., :3]

# Tissue mask at 1/16 scale: coloured pixels, largest pieces only, so dust on the glass goes.
s = np.asarray(Image.fromarray(a).resize((a.shape[1] // 16, a.shape[0] // 16), Image.BOX)).astype(np.float32)
mask = ndi.binary_closing((s.max(2) - s.min(2)) > 13, iterations=2)
labels, n = ndi.label(mask)
sizes = ndi.sum(mask, labels, range(1, n + 1))
mask = np.isin(labels, 1 + np.flatnonzero(sizes > sizes.max() * 0.004))
mask = ndi.binary_dilation(ndi.binary_fill_holes(mask), iterations=1)
ys, xs = np.where(mask)
pad = 14
y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, mask.shape[0])
x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, mask.shape[1])
a = a[y0 * 16 : y1 * 16, x0 * 16 : x1 * 16]
soft = ndi.gaussian_filter(mask[y0:y1, x0:x1].astype(np.float32), 1.0)
H, W = a.shape[:2]
soft = np.asarray(Image.fromarray(soft).resize((W, H), Image.BICUBIC)).clip(0, 1)

# Shift the glass white to the page colour everywhere, then fade to the page outside the tissue.
glass = np.percentile(s[~ndi.binary_dilation(mask, iterations=6)], 60, axis=0)
im = np.empty_like(a)
for y in range(0, H, 1024):
    b = a[y : y + 1024].astype(np.float32) * (PAGE / glass)
    m = soft[y : y + 1024, :, None]
    im[y : y + 1024] = (b * m + PAGE * (1 - m)).clip(0, 255).round()
img = Image.fromarray(im)

levels = math.ceil(math.log2(max(W, H)))
count = size = 0
for lv in range(levels, 7, -1):
    k = 2 ** (levels - lv)
    w, h = math.ceil(W / k), math.ceil(H / k)
    L = img if k == 1 else img.resize((w, h), Image.LANCZOS)
    d = f"{out}/slide_files/{lv}"
    os.makedirs(d, exist_ok=True)
    for r in range(math.ceil(h / TILE)):
        for c in range(math.ceil(w / TILE)):
            box = (max(c * TILE - OVERLAP, 0), max(r * TILE - OVERLAP, 0), min((c + 1) * TILE + OVERLAP, w), min((r + 1) * TILE + OVERLAP, h))
            p = f"{d}/{c}_{r}.webp"
            L.crop(box).save(p, quality=58 if k == 1 else 70, method=6)
            count, size = count + 1, size + os.path.getsize(p)
print("crop offset px", x0 * 16, y0 * 16, "tiles", count, size // 1024, "KB")
print(f"Copy into src/data/slide.ts: width: {W}, height: {H}, tileSize: {TILE}, tileOverlap: {OVERLAP}, minLevel: 8, maxLevel: {levels}, micronsPerPixel: {MPP}")
