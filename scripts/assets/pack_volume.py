"""Pack the ICBM 2009a T1 head template into the two AVIF slice atlases the hero reads.

    pip install nibabel numpy scipy 'pillow>=11.3'
    python scripts/assets/pack_volume.py <folder with mni_icbm152_*_sym_09a.nii> public/volume

Data: https://www.bic.mni.mcgill.ca/ServicesAtlases/ICBM152NLin2009 (licence in public/volume/LICENSE.txt)
"""
import math
import os
import sys

import nibabel as nib
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

src, out = sys.argv[1], sys.argv[2]


def load(name):
    return np.asarray(nib.load(f"{src}/mni_icbm152_{name}_nlin_sym_09a.nii").dataobj).astype(np.float32)


t1 = load("t1_tal")
brain = np.asarray(nib.load(f"{src}/mni_icbm152_t1_tal_nlin_sym_09a_mask.nii").dataobj) > 0.5
tissue = (load("gm_tal") + load("wm_tal")).clip(0, 1)

# A smooth, solid head. Background haze stays under 10 and skin is above 25, so 20 splits them.
head = ndi.binary_opening(t1 > 20, iterations=2)
labels, n = ndi.label(head)
head = labels == 1 + np.argmax(ndi.sum(head, labels, range(1, n + 1)))
head = ndi.binary_closing(np.pad(head, 12), iterations=3)
for axis in (2, 1, 0):
    for i in range(head.shape[axis]):
        s = tuple(i if k == axis else slice(None) for k in range(3))
        head[s] = ndi.binary_fill_holes(head[s])
solid = ndi.gaussian_filter(head.astype(np.float32), 1.6)[12:-12, 12:-12, 12:-12]

v = (t1 / np.percentile(t1[brain], 99.7)).clip(0, 1)
inside = ndi.gaussian_filter(brain.astype(np.float32), 0.8)
# Inside the brain, suppress fluid so the folds open up. Outside it, lift the scan onto a floor of
# 0.2 so that bone stays solid; the shader takes the floor off again when it shows a cut.
cortex = v * (0.12 + 0.88 * ndi.gaussian_filter(tissue, 0.55))
shell = (0.2 + 0.8 * ndi.gaussian_filter(v, 0.8)) * solid
v = cortex * inside + shell * (1 - inside)

# Signed distance to the brain surface in mm, stored as (d + 20) / 100.
d = ndi.distance_transform_edt(~brain) - ndi.distance_transform_edt(brain)
d = ((ndi.gaussian_filter(d, 0.9) + 20) / 100).clip(0, 1)


def atlas(a, name, quality):
    X, Y, Z = a.shape
    cols = math.ceil(math.sqrt(Z * Y / X))
    im = np.zeros((math.ceil(Z / cols) * Y, cols * X), np.uint8)
    for z in range(Z):
        y0, x0 = (z // cols) * Y, (z % cols) * X
        im[y0 : y0 + Y, x0 : x0 + X] = (a[:, :, z].T * 255).round().clip(0, 255)
    path = f"{out}/{name}.avif"
    Image.fromarray(im).convert("RGB").save(path, quality=quality, speed=2)
    print(name, "size", a.shape, "cols", cols, os.path.getsize(path) // 1024, "KB")


atlas(v, "t1", 58)
atlas(ndi.zoom(d, [(s // 2) / s for s in d.shape], order=1), "brain-distance", 65)
