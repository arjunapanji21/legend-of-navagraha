"""Iris sheet jalan RO (satu baris) -> frame teregistrasi + GIF + strip QC.
Latar abu terang dibuang via flood-fill tepi; figur dipisah labeling komponen;
komponen ganda (dua figur menempel) dibelah di kolom lembah.
Registrasi standar proyek: tinggi figur 640, kaki y=700, kanvas 560x760."""
import numpy as np
from PIL import Image
from scipy import ndimage
import glob, os

D = os.path.dirname(os.path.abspath(__file__))
src = sorted(glob.glob(os.path.join(D, 'media-generation-run-se-source-*.webp')))[-1]
img = Image.open(src).convert('RGB')
arr = np.asarray(img).astype(int)
H, W = arr.shape[:2]

lum = arr.mean(axis=2)
bg = (lum > 225) & (np.abs(arr[..., 0] - arr[..., 2]) < 14)
lab, n = ndimage.label(bg)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
alpha = np.where(np.isin(lab, list(edge)), 0, 255).astype(np.uint8)

lab2, n2 = ndimage.label(alpha > 0)
sizes = ndimage.sum(alpha > 0, lab2, range(1, n2 + 1))
objs = ndimage.find_objects(lab2)

raw = []  # (x_start, slice, mask_lokal)
for i, s in enumerate(sizes):
    if s <= 3000:
        continue
    sl = objs[i]
    raw.append((sl[1].start, sl, lab2[sl] == i + 1))
widths = sorted(m.shape[1] for _, _, m in raw)
median_w = widths[len(widths) // 2]

def split_wide(m):
    """Belah berulang di lembah kolom sampai semua bagian selebar figur tunggal."""
    parts = [m]
    while any(p.shape[1] > median_w * 1.45 for p in parts):
        new = []
        for p in parts:
            if p.shape[1] > median_w * 1.45:
                sm = np.convolve(p.sum(axis=0).astype(float), np.ones(9) / 9, 'same')
                lo, hi = int(p.shape[1] * 0.25), int(p.shape[1] * 0.75)
                cut = lo + int(np.argmin(sm[lo:hi]))
                new += [p[:, :cut], p[:, cut:]]
            else:
                new.append(p)
        parts = new
    return parts

masks = []  # mask global bool
for _, sl, m in raw:
    for part in split_wide(m):
        ys, xs = np.where(part)
        g = np.zeros((H, W), bool)
        g[sl[0].start + ys.min():sl[0].start + ys.max() + 1,
          sl[1].start + xs.min():sl[1].start + xs.max() + 1] = \
            part[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        masks.append(ndimage.binary_fill_holes(g))
masks.sort(key=lambda g: np.where(g)[1].min())
print('figur ditemukan:', len(masks))

rgba = np.dstack([np.asarray(img), alpha])
frames = []
for idx, g in enumerate(masks):
    ys, xs = np.where(g)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    crop = rgba[y0:y1 + 1, x0:x1 + 1].copy()
    lg = g[y0:y1 + 1, x0:x1 + 1]
    crop[~lg] = 0
    crop[..., 3] = np.where(lg, 255, 0).astype(np.uint8)
    fim = Image.fromarray(crop, 'RGBA')
    s = 640 / fim.height
    fim = fim.resize((round(fim.width * s), 640), Image.LANCZOS)
    canvas = Image.new('RGBA', (560, 760), (0, 0, 0, 0))
    canvas.paste(fim, ((560 - fim.width) // 2, 700 - 640), fim)
    # bersihkan sisa latar yang ikut terpotong: flood dari tepi kanvas lewat
    # piksel transparan / piksel latar (terang nyaris netral)
    ca = np.asarray(canvas).astype(int)
    bgtest = (ca[..., :3].mean(axis=2) > 228) & (np.abs(ca[..., 0] - ca[..., 2]) < 12) & (ca[..., 3] > 0)
    walk = (ca[..., 3] == 0) | bgtest
    wl, _ = ndimage.label(walk)
    border = set(np.unique(np.concatenate([wl[0], wl[-1], wl[:, 0], wl[:, -1]]))) - {0}
    flood = np.isin(wl, list(border))
    ca[..., 3] = np.where(flood & bgtest, 0, ca[..., 3])
    canvas = Image.fromarray(ca.astype(np.uint8), 'RGBA')
    canvas.save(os.path.join(D, f'e-{idx}.png'))
    frames.append(canvas)
print('frame tersimpan:', len(frames))

strip = Image.new('RGB', (280 * len(frames), 380), (43, 40, 36))
for i, f in enumerate(frames):
    t = f.resize((280, 380), Image.LANCZOS)
    strip.paste(t, (280 * i, 0), t)
strip.save(os.path.join(D, 'sheet-run-se-ro-v1.jpg'), quality=92)

gif_frames = []
for f in frames:
    t = Image.new('RGBA', f.size, (240, 236, 228, 255)); t.paste(f, (0, 0), f)
    gif_frames.append(t.convert('RGB'))
gif_frames[0].save(os.path.join(D, 'qc-run-se-inplace.gif'), save_all=True, append_images=gif_frames[1:], duration=70, loop=0)
print('SELESAI')
