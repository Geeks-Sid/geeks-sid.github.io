"""Pack one patient's MRI and expert tumor outlines into the two WebP atlases the head reads.

    pip install nibabel numpy scipy pillow
    python scripts/assets/pack_tumor.py <folder with W5_t1c.nii.gz and W5_seg-UPenn.nii.gz> <template brain mask .nii> public/volume

Data: Pati et al. 2020, https://doi.org/10.7937/9j41-7d44, CC BY 3.0. The scan is turned and moved
to line up with the head template, never stretched.
"""
import math
import os
import sys

import nibabel as nib
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation

src, template, out = sys.argv[1:4]
CASE = "W5"


def load(path):
    return np.asarray(nib.as_closest_canonical(nib.load(path)).dataobj).astype(np.float32)


t1c, seg = load(f"{src}/{CASE}_t1c.nii.gz"), load(f"{src}/{CASE}_seg-UPenn.nii.gz").round()
target = load(template) > 0.5
size = np.array(target.shape)

# The brain without the specks that skull-stripping left around it.
brain = ndi.binary_opening(t1c > 0, iterations=2)
labels, n = ndi.label(brain)
brain = labels == 1 + np.argmax(ndi.sum(brain, labels, range(1, n + 1)))
brain = ndi.binary_fill_holes(ndi.binary_closing(brain, iterations=3)) | (seg > 0)


def move(a, p, order=1, shape=size, corner=(0, 0, 0), cval=0.0):
    """Resample onto the template grid after a turn (degrees) and a shift (mm)."""
    r = Rotation.from_euler("xyz", p[:3], degrees=True).as_matrix().T
    offset = c_brain - r @ (c_target + p[3:] - np.array(corner))
    return ndi.affine_transform(a, r, offset, output_shape=tuple(shape), order=order, cval=cval)


c_brain, c_target = np.array(ndi.center_of_mass(brain)), np.array(ndi.center_of_mass(target))
blur_b, blur_t = ndi.gaussian_filter(brain.astype(np.float32), 3), ndi.gaussian_filter(target.astype(np.float32), 3)
fit = minimize(lambda p: ((move(blur_b, p)[::3, ::3, ::3] - blur_t[::3, ::3, ::3]) ** 2).mean() * 1e3, np.zeros(6), method="Powell", options={"xtol": 0.05, "ftol": 1e-4}).x
inside = move(brain.astype(np.float32), fit) > 0.5
print("turn", fit[:3].round(1), "shift", fit[3:].round(1), "overlap with template (Dice)", round(2 * (inside & target).sum() / (inside.sum() + target.sum()), 3))


def box(m, pad):
    x = np.argwhere(m)
    lo, hi = np.maximum(x.min(0) - pad, 0), np.minimum(x.max(0) + pad + 1, size)
    return lo, hi - lo, tuple(slice(a, b) for a, b in zip(lo, hi))


def atlas(a, name, **kw):
    X, Y, Z = a.shape[:3]
    cols = math.ceil(math.sqrt(Z * Y / X))
    im = np.zeros((math.ceil(Z / cols) * Y, cols * X) + a.shape[3:], np.uint8)
    for z in range(Z):
        y0, x0 = (z // cols) * Y, (z % cols) * X
        im[y0 : y0 + Y, x0 : x0 + X] = np.swapaxes(a[:, :, z] * 255, 0, 1).round().clip(0, 255)
    path = f"{out}/{name}.webp"
    Image.fromarray(im).save(path, method=6, **kw)
    return cols, os.path.getsize(path) // 1024


# Scan in red, distance to the brain surface in green. Greys are set so that white matter is mid-grey
# and only what takes up contrast is white.
lo, shape, crop = box(inside, 5)
v = ndi.gaussian_filter(np.where(brain, t1c, 0), 0.45)
normal = v[ndi.binary_erosion(brain, iterations=6) & (ndi.binary_dilation(seg > 0, iterations=6) == 0)]
dark, white = np.percentile(normal, [2, 75])
v = move(v, fit)[crop]
v = np.interp(v, [0, dark, white, white * 1.7], [0, 0.22, 0.66, 1.0])
d = ndi.distance_transform_edt(~inside) - ndi.distance_transform_edt(inside)
d = ((ndi.gaussian_filter(d, 1.1)[crop] + 20) / 100).clip(0, 1)
print("scan", dict(size=shape.tolist(), at=lo.tolist()), "cols, KB:", atlas(v, "case-t1c", quality=82))
half = [(s // 2) / s for s in d.shape]
print("distance", dict(size=[s // 2 for s in d.shape]), "cols, KB:", atlas(ndi.zoom(d, half, order=1), "case-distance", quality=90))



def outline(m):
    """Signed distance in mm to the edge of a part, within each coronal slice, because that is how it is cut."""
    m = move(ndi.gaussian_filter(m.astype(np.float32), 0.6), fit) > 0.5
    labels, n = ndi.label(m)
    m = np.isin(labels, 1 + np.flatnonzero(ndi.sum(m, labels, range(1, n + 1)) > 60))  # no specks
    d = np.full(m.shape, 8.0, np.float32)
    for y in np.flatnonzero(m.any((0, 2))):
        d[:, y] = ndi.distance_transform_edt(~m[:, y]) - ndi.distance_transform_edt(m[:, y])
    return ndi.gaussian_filter(d.clip(-8, 8), (0.8, 0.6, 0.8))


# Three nested outlines: everything, the core with its bright rim, the dark centre.
s = np.stack([outline(np.isin(seg, k)) for k in ((1, 2, 4), (1, 4), (1,))], -1)
lo, shape, crop = box(s[..., 0] < 0, 9)
s = s[crop]
print("outlines", dict(size=shape.tolist(), at=lo.tolist()), "cols, KB:", atlas(((s + 8) / 16).clip(0, 1), "case-outlines", lossless=True, quality=100))
