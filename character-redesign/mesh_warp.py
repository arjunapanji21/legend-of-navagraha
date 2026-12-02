"""Deformasi mesh antar pose kunci: in-between via aliran optik piramida (block matching)
+ warp dua arah + blend. Menghasilkan frame antara yang merupakan deformasi nyata dari
gambar kunci — bukan crossfade — sehingga gerak kontinu dan jauh lebih halus."""
import numpy as np
from scipy import ndimage
from PIL import Image

def to_work(img):
    """RGBA -> (premultiplied float RGBA, komposit abu untuk matching)."""
    a = np.asarray(img).astype(np.float32)
    al = a[:, :, 3:4] / 255.0
    premul = np.concatenate([a[:, :, :3] * al, a[:, :, 3:4]], axis=2)
    gray = (premul[:, :, 0] * 0.299 + premul[:, :, 1] * 0.587 + premul[:, :, 2] * 0.114) + (1 - al[:, :, 0]) * 110.0
    return premul, gray

def block_flow(gA, gB, radius, block=24, stride=12):
    """Aliran kasar A->B ter-vektorisasi: SAD semua blok sekaligus per offset
    lewat integral image; offset terbaik per blok disimpan."""
    H, W = gA.shape
    ys = np.arange(0, H - block + 1, stride)
    xs = np.arange(0, W - block + 1, stride)
    best = np.full((len(ys), len(xs)), 1e18, np.float32)
    boff = np.zeros((len(ys), len(xs), 2), np.float32)
    Bp = np.pad(gB, radius)
    Y0, X0 = np.meshgrid(ys, xs, indexing='ij')
    for dy in range(-radius, radius + 1, 2):
        for dx in range(-radius, radius + 1, 2):
            Bs = Bp[radius + dy:radius + dy + H, radius + dx:radius + dx + W]
            D = np.abs(gA - Bs).astype(np.float32)
            I = np.zeros((H + 1, W + 1), np.float32)
            I[1:, 1:] = np.cumsum(np.cumsum(D, axis=0), axis=1)
            sums = (I[Y0 + block, X0 + block] - I[Y0, X0 + block]
                    - I[Y0 + block, X0] + I[Y0, X0])
            better = sums < best
            best[better] = sums[better]
            boff[better, 0] = dx; boff[better, 1] = dy
    return boff, xs, ys

def densify(flow, xs, ys, shape, med=5, sig=6):
    """Sebar aliran blok ke peta padat + haluskan (median lalu gaussian)."""
    H, W = shape
    dense = np.zeros((H, W, 2), np.float32)
    gy, gx = np.mgrid[0:H, 0:W]
    for c in range(2):
        pts = flow[:, :, c]
        # interpolasi bilinear manual dari grid blok
        fx = np.clip((gx - xs[0]) / (xs[1] - xs[0]), 0, len(xs) - 1.001)
        fy = np.clip((gy - ys[0]) / (ys[1] - ys[0]), 0, len(ys) - 1.001)
        x0, y0 = fx.astype(int), fy.astype(int)
        dx, dy = fx - x0, fy - y0
        dense[:, :, c] = (pts[y0, x0] * (1 - dx) * (1 - dy) + pts[y0, x0 + 1] * dx * (1 - dy)
                          + pts[y0 + 1, x0] * (1 - dx) * dy + pts[y0 + 1, x0 + 1] * dx * dy)
    for c in range(2):
        dense[:, :, c] = ndimage.median_filter(dense[:, :, c], size=med)
        dense[:, :, c] = ndimage.gaussian_filter(dense[:, :, c], sigma=sig)
    return dense

def warp_gray(gray, flow, t=1.0):
    H, W = flow.shape[:2]
    gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
    return ndimage.map_coordinates(gray, [gy - flow[:, :, 1] * t, gx - flow[:, :, 0] * t],
                                   order=1, mode='constant', cval=110.0)

def pyramid_flow(gA, gB):
    """Aliran padat A->B: kasar di 1/2 resolusi, disebarkan ke resolusi penuh,
    lalu DIMURNIKAN di resolusi penuh (aliran sisa antara A-terwarp dan B) —
    menajamkan keselarasan tepi kaki/syal sehingga in-between tidak lembek."""
    smallA = ndimage.zoom(gA, 0.5, order=1); smallB = ndimage.zoom(gB, 0.5, order=1)
    fl, xs, ys = block_flow(smallA, smallB, radius=26)
    dense_small = densify(fl, xs, ys, smallA.shape)
    H, W = gA.shape
    dense = np.stack([ndimage.zoom(dense_small[:, :, c], (H / smallA.shape[0], W / smallA.shape[1]), order=1) * 2.0
                      for c in range(2)], axis=2)
    wA = warp_gray(gA, dense, 1.0)
    fl2, xs2, ys2 = block_flow(wA, gB, radius=6, block=18, stride=9)
    resid = densify(fl2, xs2, ys2, gA.shape, med=3, sig=2.5)
    return dense + resid

def warp(premul, flow, t):
    """Warp gambar premultiplied dengan fraksi t dari aliran (sampling mundur euler)."""
    H, W = flow.shape[:2]
    gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
    sx = gx - flow[:, :, 0] * t
    sy = gy - flow[:, :, 1] * t
    out = np.stack([ndimage.map_coordinates(premul[:, :, c], [sy, sx], order=1, mode='constant', cval=0)
                    for c in range(4)], axis=2)
    return out

def blend(wA, wB):
    """Blend dua warp premultiplied berbobot alfa (hindari halo di tepi)."""
    aA = wA[:, :, 3:4]; aB = wB[:, :, 3:4]
    tot = aA + aB + 1e-6
    rgb = (wA[:, :, :3] * aA + wB[:, :, :3] * aB) / tot * np.minimum(tot, 255.0) / 255.0 * 255.0
    # rgb di atas dalam ruang premultiplied gabungan; kembalikan ke RGBA lurus:
    alpha = np.clip(tot, 0, 255)
    straight = np.where(alpha > 2, (wA[:, :, :3] * aA + wB[:, :, :3] * aB) / np.maximum(tot, 1e-6) * (alpha / 255.0) / np.maximum(alpha / 255.0, 1e-6), 0)
    # lebih sederhana & aman: rata-rata premultiplied lalu un-premultiply
    premul = (wA + wB) * 0.5
    al = premul[:, :, 3:4] / 255.0
    rgb2 = np.where(al > 0.004, premul[:, :, :3] / np.maximum(al, 1e-6), 0)
    return np.concatenate([np.clip(rgb2, 0, 255), premul[:, :, 3:4]], axis=2).astype(np.uint8)

def inbetween(imgA, imgB, t=0.5):
    pA, gA = to_work(imgA); pB, gB = to_work(imgB)
    fAB = pyramid_flow(gA, gB)
    fBA = pyramid_flow(gB, gA)
    wA = warp(pA, fAB, t)          # A bergerak menuju B sejauh t
    wB = warp(pB, fBA, 1.0 - t)    # B bergerak menuju A sejauh 1-t
    return Image.fromarray(blend(wA, wB))
