"""Draw the pictures of the blog, one per post.

    pip install nibabel numpy scipy scikit-image tifffile imagecodecs 'pillow>=11.3'
    python scripts/assets/blog_figures.py <folder with W*_t1c.nii.gz and W*_seg-UPenn.nii.gz> <folder with TCGA .svs files> src/content/blog/images [name ...]

Brain scans and outlines: Pati et al. 2020, https://doi.org/10.7937/9j41-7d44, CC BY 3.0.
Slides: TCGA, open access, NCI Genomic Data Commons. Numbers: the paper that each post links to.
"""
import glob
import os
import sys

import nibabel as nib
import numpy as np
import tifffile
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from scipy.optimize import linear_sum_assignment
from skimage import color, feature, filters, measure, segmentation

mri, slides, out = sys.argv[1:4]
wanted = sys.argv[4:]
W, H, K = 1200, 720, 2  # drawn at twice the size, then reduced
PAGE, DEEP, INK, SOFT, RULE = "#f1f1f3", "#e4e3e9", "#1b1626", "#5c5568", "#bdb9c8"
STAIN, EOSIN, ORANGE = "#4a2f86", "#b8446f", "#e39a35"
MAIN = f"{slides}/dd43c813-8113-4adb-8a35-d30ef7530199.svs"
FONT = "node_modules/@fontsource/mona-sans/files/mona-sans-latin-{}-normal.woff"
MADE = {}


def figure(f):
    MADE[f.__name__.replace("_", "-")] = f
    return f


class Board:
    def __init__(self):
        self.im = Image.new("RGB", (W * K, H * K), PAGE)
        self.d = ImageDraw.Draw(self.im)

    def text(self, x, y, s, size=40, color=INK, bold=False, anchor="lm"):
        self.d.text((x * K, y * K), s, color, ImageFont.truetype(FONT.format(600 if bold else 400), size * K), anchor=anchor, align="center")

    def image(self, a, x, y, w, h, radius=8, outline=None, width=0, smooth=True):
        im = Image.fromarray(a) if isinstance(a, np.ndarray) else a
        im = im.convert("RGB").resize((round(w * K), round(h * K)), Image.LANCZOS if smooth else Image.NEAREST)
        mask = Image.new("L", im.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius * K, 255)
        self.im.paste(im, (round(x * K), round(y * K)), mask)
        if outline:
            self.box(x, y, w, h, None, radius, outline, width)

    def box(self, x, y, w, h, fill=None, radius=8, outline=None, width=0):
        self.d.rounded_rectangle((x * K, y * K, (x + w) * K, (y + h) * K), radius * K, fill, outline, round(width * K))

    def dot(self, x, y, r, fill, outline=None, width=0):
        self.d.ellipse(((x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K), fill, outline, round(width * K))

    def line(self, *points, color=INK, width=3):
        self.d.line([(x * K, y * K) for x, y in points], color, round(width * K), joint="curve")

    def arrow(self, x0, y0, x1, y1, color=INK, width=4, head=15):
        v = np.array([x1 - x0, y1 - y0], float)
        v /= np.hypot(*v)
        n = np.array([-v[1], v[0]])
        tip = np.array([x1, y1])
        self.line((x0, y0), tuple(tip - v * head * 0.8), color=color, width=width)
        self.d.polygon([tuple(p * K) for p in (tip, tip - v * head + n * head * 0.55, tip - v * head - n * head * 0.55)], color)


def scan(case):
    """The axial slice with the most tumor, the outlines on it, both seen from below, as radiologists do."""
    load = lambda name: np.asarray(nib.as_closest_canonical(nib.load(f"{mri}/{case}_{name}.nii.gz")).dataobj).astype(np.float32)
    t1c, seg = load("t1c"), load("seg-UPenn").round()
    z = int(np.isin(seg, (1, 4)).sum((0, 1)).argmax())
    v, s = t1c[:, :, z], seg[:, :, z]
    lo, hi = np.percentile(v[v > 0], [1, 99.3])
    x, y = np.where(ndi.binary_opening(v > 0, iterations=2))
    side = max(np.ptp(x), np.ptp(y)) + 14
    cx, cy = (x.min() + x.max()) // 2, (y.min() + y.max()) // 2
    pad = side // 2 + 2
    cut = lambda a: np.pad(a, pad)[cx + pad - side // 2 : cx + pad + side // 2, cy + pad - side // 2 : cy + pad + side // 2].T[::-1, ::-1]
    g = cut(np.where(v > 0, ((v - lo) / (hi - lo)).clip(0, 1) * 0.9 + 0.06, np.nan) - 1e-9)
    empty = cut((v > 0).astype(np.float32)) == 0
    return np.nan_to_num(g), cut(s), empty, z


def grey(g, empty, size=900):
    """The slice in grey on the page color."""
    big = np.asarray(Image.fromarray(g).resize((size, size), Image.BICUBIC)).clip(0, 1)
    edge = ndi.gaussian_filter(np.asarray(Image.fromarray((~empty).astype(np.float32)).resize((size, size), Image.BICUBIC)), 2).clip(0, 1)[..., None]
    page = np.array([0xF1, 0xF1, 0xF3])
    return ((big[..., None] * 255) * edge + page * (1 - edge)).clip(0, 255).astype(np.uint8)


def big_mask(m, size=900):
    return ndi.gaussian_filter(np.asarray(Image.fromarray(m.astype(np.float32)).resize((size, size), Image.BICUBIC)), 5) > 0.5


def paint(im, m, rgb, fill=0.35, edge=6):
    rgb = np.array([int(rgb[i : i + 2], 16) for i in (1, 3, 5)])
    im = im.astype(np.float32)
    im[m] = im[m] * (1 - fill) + rgb * fill
    im[m & ~ndi.binary_erosion(m, iterations=edge)] = rgb
    return im.astype(np.uint8)


_slide = {}


def slide(path=MAIN):
    if path not in _slide:
        _slide[path] = tifffile.TiffFile(path).series[0].levels[0].asarray()[..., :3]
    return _slide[path]


def tissue(a, k=16):
    s = np.asarray(Image.fromarray(a).resize((a.shape[1] // k, a.shape[0] // k), Image.BOX)).astype(np.float32)
    m = ndi.binary_closing(s.max(2) - s.min(2) > 13, iterations=2)
    labels, n = ndi.label(m)
    sizes = ndi.sum(m, labels, range(1, n + 1))
    return ndi.binary_fill_holes(np.isin(labels, 1 + np.flatnonzero(sizes > sizes.max() * 0.01)))


@figure
def measure_every_pixel():
    b = Board()
    g, s, empty, _ = scan("W5")
    base = grey(g, empty)
    core, whole = big_mask(np.isin(s, (1, 4))), ndi.binary_fill_holes(big_mask(s > 0))
    # The old way: the longest line across the bright part, and the longest one at a right angle to it.
    pts = measure.find_contours(core.astype(float), 0.5)[0]
    pts = pts[:: max(len(pts) // 240, 1)]
    d = np.hypot(*(pts[:, None] - pts[None]).transpose(2, 0, 1))
    i, j = np.unravel_index(d.argmax(), d.shape)
    v = (pts[j] - pts[i]) / d.max()
    across = np.abs(np.einsum("ijk,k->ij", pts[:, None] - pts[None], v)) < 6
    k, l = np.unravel_index((d * across).argmax(), d.shape)
    size, y = 530, 40
    f = size / 900
    b.image(base, 45, y, size, size, 0)
    for p, q in ((i, j), (k, l)):
        ends = [(45 + pts[n][1] * f, y + pts[n][0] * f) for n in (p, q)]
        b.line(*ends, color=ORANGE, width=6)
        for e in ends:
            b.dot(*e, 8, ORANGE)
    full = paint(paint(base, whole, ORANGE, 0.42), core, EOSIN, 0.45)
    b.image(full, 625, y, size, size, 0)
    b.text(45 + size / 2, 635, "Two lines", 46, bold=True, anchor="mm")
    b.text(625 + size / 2, 635, "Every pixel", 46, bold=True, anchor="mm")
    return b


@figure
def one_word_per_slide():
    b = Board()
    a = slide()
    m = tissue(a)
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min() * 16, ys.max() * 16, xs.min() * 16, xs.max() * 16
    a, m = a[y0:y1, x0:x1], m[ys.min() : ys.max(), xs.min() : xs.max()]
    h = 600
    w = round(h * a.shape[1] / a.shape[0])
    n = 13
    t = a.shape[0] // n
    cols = a.shape[1] // t + 1
    small = Image.fromarray(a).resize((w * K, h * K), Image.LANCZOS)
    soft = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize(small.size, Image.BICUBIC)).astype(np.float32)[..., None] / 255
    clean = (np.asarray(small) * soft + np.array([0xF1, 0xF1, 0xF3]) * (1 - soft)).astype(np.uint8)
    b.image(clean, 60, 60, w, h, 0)
    b.box(60 + w + 20, 300, 178, 74, INK, 37)
    b.text(60 + w + 109, 337, "Tumor", 42, "#ffffff", True, "mm")
    right = W - 60 - w
    b.arrow(60 + w + 215, 337, right - 14, 337)
    score = {}
    for r in range(n):
        for c in range(cols):
            tile = a[r * t : (r + 1) * t, c * t : (c + 1) * t]
            inside = m[r * t // 16 : (r + 1) * t // 16, c * t // 16 : (c + 1) * t // 16]
            if tile.shape[1] > t * 0.6 and inside.size and inside.mean() > 0.55:
                score[r, c] = (tile[::3, ::3].astype(np.float32).mean(2) < 125).mean()
    top = sorted(score, key=score.get)[-14:]
    side = t / a.shape[0] * h
    for (r, c) in score:
        x, y = c * side, r * side
        part = Image.fromarray(clean).crop([round(q * K) for q in (x, y, min(x + side, w), y + side)])
        if (r, c) not in top:
            part = Image.blend(part, Image.new("RGB", part.size, PAGE), 0.62)
        b.image(part, right + x + 1.5, 60 + y + 1.5, part.width / K - 3, side - 3, 3, EOSIN if (r, c) in top else None, 4)
    return b


def tiles_of(path, n, size=512, seed=3, white=0.12):
    """Random tiles that are full of tissue."""
    a, rng, found = slide(path), np.random.default_rng(seed), []
    m = tissue(a)
    for _ in range(4000):
        y, x = rng.integers(0, a.shape[0] - size), rng.integers(0, a.shape[1] - size)
        if m[y // 16 : (y + size) // 16, x // 16 : (x + size) // 16].mean() < 0.99:
            continue
        t = a[y : y + size, x : x + size]
        sharp = ndi.laplace(t[::2, ::2].astype(np.float32).mean(2)).std() > 9
        if sharp and (t[::4, ::4].min(2) > 215).mean() < white and t[::4, ::4].std() > 18:
            found.append(t)
        if len(found) == n:
            break
    return found


@figure
def same_or_different():
    b = Board()
    one, two = tiles_of(MAIN, 40)[12], tiles_of(sorted(glob.glob(f"{slides}/*.svs"))[3], 12)[5]
    hsv = lambda t, h, s, v: (color.hsv2rgb((color.rgb2hsv(t) * [1, s, v] + [h, 0, 0]) % [1.0001, 9, 9]).clip(0, 1) * 255).astype(np.uint8)
    size = 310
    left = [(one, 445, 40)]
    b.image(one, 445, 30, size, size)
    b.image(hsv(one[40:330, 30:320], 0.93, 0.8, 1.05), 60, 380, size, size, outline=STAIN, width=7)
    b.image(hsv(one[190:500, 180:490][:, ::-1], 0.04, 1.25, 0.95), 445, 380, size, size, outline=STAIN, width=7)
    b.image(two, 830, 380, size, size, outline=ORANGE, width=7)
    b.arrow(435, 250, 260, 368, STAIN)
    b.arrow(600, 345, 600, 370, STAIN)
    b.text(230, 170, "One picture,\nchanged twice", 42, STAIN, True, "mm")
    b.text(985, 330, "A stranger", 42, "#9a5f0c", True, "mm")
    for x, c in ((407.5, STAIN), (792.5, "#9a5f0c")):  # equal, not equal
        b.dot(x, 535, 34, c)
        for y in (527, 543):
            b.line((x - 15, y), (x + 15, y), color="#ffffff", width=5)
    b.line((792.5 - 9, 553), (792.5 + 9, 517), color="#ffffff", width=5)
    return b


@figure
def picture_as_words():
    b = Board()
    g, s, empty, _ = scan("W5")
    base = grey(g, empty, 960)
    n, size = 6, 440
    p = 960 // n
    for r in range(n):
        for c in range(n):
            b.image(base[r * p : (r + 1) * p, c * p : (c + 1) * p], 50 + c * (size + 30) / n, 50 + r * (size + 30) / n, size / n, size / n, 4)
    b.arrow(545, 285, 640, 285)
    full = lambda r, c: (base[r * p : (r + 1) * p, c * p : (c + 1) * p].min(2) < 235).mean() > 0.9
    words = [(r, c) for r in range(n) for c in range(n) if full(r, c)][:16]
    for i, (r, c) in enumerate(words):
        x, y = 675 + (i % 4) * 122, 50 + (i // 4) * 120
        b.image(base[r * p : (r + 1) * p, c * p : (c + 1) * p], x, y, 104, 104, 6)
    b.text(50 + (size + 25) / 2, 610, "A picture", 46, bold=True, anchor="mm")
    b.text(675 + 235, 610, "A sentence of pieces", 46, bold=True, anchor="mm")
    return b


@figure
def recipe_that_sets_itself():
    b = Board()
    steps = [("Measure\nthe scans", STAIN), ("Set the\ndials", EOSIN), ("Train", STAIN), ("Keep\nthe best", STAIN)]
    w, gap = 246, 32
    for i, (s, c) in enumerate(steps):
        x = 60 + i * (w + gap)
        b.box(x, 130, w, 440, DEEP, 16)
        cx, cy = x + w / 2, 280
        if i == 0:
            b.box(cx - 74, cy - 58, 148, 116, None, 6, c, 6)
            for k in range(1, 6):
                b.line((cx - 74 + k * 24.6, cy + 58), (cx - 74 + k * 24.6, cy + (24 if k % 2 else 36)), color=c, width=5)
        if i == 1:
            for k, at in enumerate((0.72, 0.3, 0.55)):
                y = cy - 48 + k * 48
                b.line((cx - 76, y), (cx + 76, y), color=RULE, width=8)
                b.line((cx - 76, y), (cx - 76 + 152 * at, y), color=c, width=8)
                b.dot(cx - 76 + 152 * at, y, 17, c)
        if i == 2:
            x_ = np.linspace(0, 1, 40)
            b.line((cx - 76, cy - 62), (cx - 76, cy + 60), (cx + 78, cy + 60), color=RULE, width=6)
            b.line(*[(cx - 64 + 136 * q, cy - 52 + 96 * (1 - np.exp(-4 * q))) for q in x_], color=c, width=7)
        if i == 3:
            for k, (h_, col) in enumerate(((58, RULE), (112, c), (80, RULE))):
                b.box(cx - 72 + k * 52, cy + 60 - h_, 40, h_, col, 5)
        b.text(cx, 465, s, 42, bold=True, anchor="mm")
        if i < 3:
            b.arrow(x + w + 3, 350, x + w + gap - 3, 350, width=4, head=14)
    return b


@figure
def pictures_and_captions():
    b = Board()
    g, s, empty, _ = scan("W5")
    head = Image.open("public/volume/poster.webp").convert("RGBA")
    page = Image.new("RGBA", head.size, DEEP)
    page.alpha_composite(head)
    brain = grey(g, empty).astype(np.float32) * (np.array([0xE4, 0xE3, 0xE9]) / np.array([0xF1, 0xF1, 0xF3]))
    pics = [page, brain.clip(0, 255).astype(np.uint8), tiles_of(MAIN, 40)[12]]
    names = ["a person’s\nhead", "a brain\nscan", "cells under a\nmicroscope"]
    size, x0, y0 = 170, 300, 140
    for i in range(3):
        x = x0 + i * 290
        b.text(x + 125, 75, names[i], 38, bold=True, anchor="mm")
        y = y0 + i * 190
        b.image(pics[i], 70, y, size, size, 10)
        for j in range(3):
            on = i == j
            b.box(x0 + j * 290, y, 250, size, STAIN if on else DEEP, 10)
            cx, cy = x0 + j * 290 + 125, y + size / 2
            if on:
                b.line((cx - 30, cy + 2), (cx - 8, cy + 24), (cx + 34, cy - 26), color="#ffffff", width=11)
            else:
                b.line((cx - 16, cy - 16), (cx + 16, cy + 16), color=RULE, width=7)
                b.line((cx + 16, cy - 16), (cx - 16, cy + 16), color=RULE, width=7)
    return b


@figure
def letters_words_pages():
    b = Board()
    a = slide()
    m = tissue(a)
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min() * 16, ys.max() * 16, xs.min() * 16, xs.max() * 16
    # From the inside out: one crowded cell, its patch, its region, the slide.
    cy, cx = y0 + int((y1 - y0) * 0.62), x0 + int((x1 - x0) * 0.42)
    patch = a[cy - 128 : cy + 128, cx - 128 : cx + 128].astype(np.float32).mean(2)
    dark = ndi.gaussian_filter(patch, 5)[24:232, 24:232]
    dy, dx = np.unravel_index(dark.argmin(), dark.shape)
    ny, nx = cy - 104 + dy, cx - 104 + dx
    ry, rx = np.clip(cy - 2048, y0, y1 - 4096), np.clip(cx - 2048, x0, max(x1 - 4096, x0))
    h = 440
    w = round(h * (x1 - x0) / (y1 - y0))
    top, size = 90, 232
    xs_ = [45 + (i and w + 40 + (i - 1) * (size + 38)) for i in range(4)]
    whole = Image.fromarray(a[y0:y1, x0:x1]).resize((w * K, h * K), Image.LANCZOS)
    mask = Image.fromarray((m[ys.min() : ys.max(), xs.min() : xs.max()] * 255).astype(np.uint8)).resize(whole.size, Image.BICUBIC)
    b.im.paste(whole, (xs_[0] * K, top * K), mask)
    f = h / (y1 - y0)
    boxes = [(xs_[0] + (rx - x0) * f, top + (ry - y0) * f, 4096 * f)]
    y = top + (h - size) / 2
    crops = [a[ry : ry + 4096, rx : rx + 4096], a[cy - 128 : cy + 128, cx - 128 : cx + 128], a[ny - 8 : ny + 8, nx - 8 : nx + 8]]
    boxes += [(xs_[1] + (cx - 128 - rx) * size / 4096, y + (cy - 128 - ry) * size / 4096, 256 * size / 4096), (xs_[2] + (nx - 8 - cx + 128) * size / 256, y + (ny - 8 - cy + 128) * size / 256, 16 * size / 256)]
    for i, c in enumerate(crops):
        b.image(c, xs_[i + 1], y, size, size, 6, STAIN, 5, smooth=i < 2)
    for i, (bx, by, bs) in enumerate(boxes):
        b.box(bx, by, bs, bs, None, 2, STAIN, 5)
        b.line((bx + bs, by), (xs_[i + 1], y + 3), color=STAIN, width=2.5)
        b.line((bx + bs, by + bs), (xs_[i + 1], y + size - 3), color=STAIN, width=2.5)
    for x, wide, s in zip(xs_, (w, size, size, size), ("Slide", "Region", "Patch", "Cell")):
        b.text(x + wide / 2, 610, s, 46, bold=True, anchor="mm")
    return b


@figure
def hospitals_keep_their_scans():
    b = Board()
    cx, cy = W / 2, H / 2
    spots = [(200, 130), (600, 118), (1000, 130), (200, 590), (600, 602), (1000, 590)]
    for (x, y), case in zip(spots, ("W5", "W32", "W38", "W39", "W53", "W54")):
        g, s, empty, _ = scan(case)
        v = np.array([cx - x, cy - y])
        r = np.hypot(*v)
        u, n = v / r, np.array([-v[1], v[0]]) / r * 13
        start, stop = np.array([x, y]) + u * (118 if x != 600 else 112), np.array([cx, cy]) - u * (98 if x == 600 else 128)
        b.arrow(*(start + n), *(stop + n), STAIN, 5, 18)
        b.arrow(*(stop - n), *(start - n), EOSIN, 5, 18)
        b.box(x - 100, y - 100, 200, 200, DEEP, 18)
        tint = grey(g, empty).astype(np.float32) * (np.array([0xE4, 0xE3, 0xE9]) / np.array([0xF1, 0xF1, 0xF3]))
        b.image(tint.clip(0, 255).astype(np.uint8), x - 84, y - 84, 168, 168, 0)
    b.box(cx - 125, cy - 76, 250, 152, STAIN, 24)
    b.text(cx, cy, "Shared\nmodel", 46, "#ffffff", True, "mm")
    return b


@figure
def one_click():
    b = Board()
    best, pick = 0, None
    for t in tiles_of(MAIN, 160, 256, 11, 0.3):  # the tile whose cells are easiest to tell apart
        haem = ndi.gaussian_filter(color.rgb2hed(t)[..., 0], 1.2)
        fg = ndi.binary_opening(ndi.binary_fill_holes(haem > filters.threshold_otsu(haem)), iterations=2)
        dist = ndi.gaussian_filter(ndi.distance_transform_edt(fg), 1.2)
        peaks = feature.peak_local_max(dist, min_distance=7, labels=measure.label(fg))
        seeds = np.zeros(fg.shape, int)
        seeds[tuple(peaks.T)] = np.arange(1, len(peaks) + 1)
        lab = segmentation.watershed(-dist, seeds, mask=fg)
        good = [q for q in measure.regionprops(lab) if q.area > 70 and q.solidity > 0.88]
        clear = sum(q.area for q in good) / max(fg.sum(), 1) * (12 <= len(good) <= 40) * (haem[fg].mean() - haem[~fg].mean()) / haem.std()
        if clear > best:
            best, pick = clear, (t, lab, good)
    t, lab, good = pick
    size = 520
    f = size / 256
    target = min(good, key=lambda p: np.hypot(p.centroid[0] - 128, p.centroid[1] - 128) - p.area / 12)
    for k, x in enumerate((50, 630)):
        b.image(t, x, 40, size, size, 10)
        for p in [target] if k == 0 else good:
            c = measure.find_contours(ndi.gaussian_filter(np.pad((lab == p.label).astype(float), 1), 0.9), 0.5)[0] - 1
            b.line(*[(x + q[1] * f + f / 2, 40 + q[0] * f + f / 2) for q in c], color="#ffffff", width=8)
            b.line(*[(x + q[1] * f + f / 2, 40 + q[0] * f + f / 2) for q in c], color=STAIN if p is target or k == 0 else ORANGE, width=5)
        if k == 0:
            cy, cx = target.centroid
            b.dot(x + cx * f, 40 + cy * f, 12, EOSIN, "#ffffff", 4)
    b.text(310, 635, "One click, one cell", 46, bold=True, anchor="mm")
    b.text(890, 635, "Then the next one", 46, bold=True, anchor="mm")
    return b


def bars(b, x, y, w, rows, top, unit="%", pitch=74, thick=44, label=250):
    for i, (name, v, c) in enumerate(rows):
        yy = y + i * pitch
        b.text(x, yy + thick / 2, name, 38)
        b.box(x + label, yy, max((w - label - 150) * v / top, 6), thick, c, 5)
        b.text(x + label + (w - label - 150) * v / top + 16, yy + thick / 2, f"{v:,}{unit}", 40, bold=True)


@figure
def graded_by_doctors():
    b = Board()
    for y, title, vals in ((50, "Answers that agree with medical science", (61.9, 92.6, 92.9)), (390, "Answers that could cause harm", (29.7, 5.9, 5.7))):
        b.text(60, y + 20, title, 44, bold=True)
        bars(b, 60, y + 70, 1110, list(zip(("General AI", "Medical AI", "Doctors"), vals, (RULE, STAIN, INK))), 100)
    return b


@figure
def look_alikes():
    b = Board()
    cols, rows = 14, 8
    pool = []
    for i, path in enumerate(sorted(glob.glob(f"{slides}/*.svs"))):
        pool += tiles_of(path, 11, 384, i + 1, 0.35)
        if path != MAIN:
            _slide.pop(path, None)
    pool = pool[: cols * rows]
    feats = []
    for t in pool:
        hed = color.rgb2hed(t[::2, ::2])
        lab = color.rgb2lab(t[::2, ::2])
        feats.append([*lab.mean((0, 1)), *lab.std((0, 1)), hed[..., 0].std() * 50, ndi.gaussian_filter(lab[..., 0], 4).std()])
    f = np.array(feats)
    f = (f - f.mean(0)) / f.std(0)
    u, s, _ = np.linalg.svd(f, full_matrices=False)
    p = (u * s)[:, :2].argsort(0).argsort(0) / len(f)
    grid = np.array([[(c + 0.5) / cols, (r + 0.5) / rows] for r in range(rows) for c in range(cols)])
    cost = ((p[:, None] - grid[None]) ** 2).sum(-1)
    for i, j in zip(*linear_sum_assignment(cost)):
        r, c = divmod(j, cols)
        b.image(pool[i], 47 + c * 79, 44 + r * 79, 75, 75, 5)
    return b


@figure
def whole_slide():
    b = Board()
    b.text(60, 70, "Slides in each study", 44, bold=True)
    bars(b, 60, 150, 1110, [("One word, 2019", 44732, RULE), ("HIPT, 2022", 10678, RULE), ("UNI, 2024", 100426, RULE), ("GigaPath, 2024", 171189, STAIN)], 171189, "", 122, 76, 320)
    return b


@figure
def one_more_in_a_thousand():
    b = Board()
    rng = np.random.default_rng(8)
    order = rng.permutation(1000)
    for x0, n, title in ((60, 6, "Without AI: 6"), (640, 7, "With AI: 7")):
        for i in range(1000):
            r, c = divmod(i, 40)
            b.dot(x0 + 6 + c * 12.55, 70 + r * 20, 3.6, RULE)
        for i in order[:n]:
            r, c = divmod(int(i), 40)
            b.dot(x0 + 6 + c * 12.55, 70 + r * 20, 12, EOSIN)
        b.text(x0 + 250, 635, title, 46, bold=True, anchor="mm")
    return b


@figure
def after_the_help_is_gone():
    b = Board()
    for x0, n, title in ((95, 28, "Before AI: 28"), (675, 22, "After AI: 22")):
        for i in range(100):
            r, c = divmod(i, 10)
            b.dot(x0 + 22 + c * 43, 80 + r * 50, 16, STAIN if i < n else "#d9d6e1")
        b.text(x0 + 215, 635, title, 46, bold=True, anchor="mm")
    return b


@figure
def whole_exam():
    b = Board()
    load = lambda name: np.asarray(nib.as_closest_canonical(nib.load(f"{mri}/W5_{name}.nii.gz")).dataobj).astype(np.float32)
    v, seg = load("t1c"), load("seg-UPenn")
    x, y, z = [slice(q.min() - 4, q.max() + 5) for q in np.where(ndi.binary_opening(v > 0, iterations=2))]
    v = v[x, y, z]
    lo, hi = np.percentile(v[v > 0], [1, 99.3])
    v = np.where(v > 0, ((v - lo) / (hi - lo)).clip(0, 1) * 0.9 + 0.06, 0)
    at = np.linspace(0.16, 0.9, 20)
    n = 5
    for i, q in enumerate(at):
        s = v[:, :, int(q * v.shape[2])].T[::-1, ::-1]
        side = max(s.shape)
        s = np.pad(s, [((side - d) // 2, side - d - (side - d) // 2) for d in s.shape])
        r, c = divmod(i, n)
        b.image((s * 255).astype(np.uint8), 50 + c * 134, 92 + r * 136, 128, 130, 6)
    b.arrow(735, 361, 815, 361)
    for i, (s, c) in enumerate((("Look now", EOSIN), ("Look soon", ORANGE), ("Can wait", RULE))):
        y = 92 + i * 182
        b.box(845, y, 305, 170, DEEP, 14)
        b.box(845, y, 18, 170, c, 7)
        b.text(890, y + 85, s, 44, bold=True)
    return b


@figure
def same_wait():
    b = Board()
    b.text(60, 80, "Days from chest X-ray to CT scan", 44, bold=True)
    for y, name, c in ((170, "AI sorts the line", STAIN), (420, "Normal line", RULE)):
        b.text(60, y + 25, name, 42)
        b.box(60, y + 65, 900, 100, c, 8)
        b.text(985, y + 115, "53 days", 48, bold=True)
    return b


for name, draw in MADE.items():
    if wanted and name not in wanted:
        continue
    im = draw().im.resize((W, H), Image.LANCZOS)
    im.save(f"{out}/{name}.webp", quality=90, method=6)
    print(name, os.path.getsize(f"{out}/{name}.webp") // 1024, "KB")
