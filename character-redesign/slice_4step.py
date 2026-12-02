"""Iris sheet walk E 4-step: buang latar putih via flood-fill tepi (aman untuk kain krem),
ambil 4 figur, registrasi kunci-presisi (tinggi 640, kaki 700, pivot = pusat sabuk x=280)."""
import os
import numpy as np
from scipy import ndimage
from PIL import Image

SRC = 'sheet-v2/media-generation-walk-e-4step-source-0-ea729afa-5cc1-4005-ae6b-c05389d2f349.webp'
os.makedirs('sheet-v2/walk', exist_ok=True)
img = Image.open(SRC).convert('RGB')
a = np.asarray(img).astype(int)
H, W = a.shape[:2]
dist_white = 255 - a.min(axis=2)          # 0 = putih murni
near_white = dist_white < 42
bg = np.zeros((H, W), bool)
# flood fill dari keempat tepi melalui area nyaris-putih
seed = np.zeros((H, W), bool)
seed[0, :] = seed[-1, :] = True; seed[:, 0] = seed[:, -1] = True
bg = ndimage.binary_propagation(seed & near_white, mask=near_white)
alpha = np.where(bg, 0, 255).astype(np.uint8)
alpha = ndimage.binary_closing(alpha > 0, np.ones((3, 3)))  # tutup lubang kecil di figur
alpha = np.where(alpha, 255, 0).astype(np.uint8)
lab, n = ndimage.label(alpha > 0)
sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
order = np.argsort(sizes)[::-1][:4]
comps = []
for idx in order:
    m = lab == idx + 1
    ys, xs = np.where(m)
    comps.append((xs.min(), m))
comps.sort(key=lambda c: c[0])
rgba_src = np.dstack([a.astype(np.uint8), alpha])

def belt_x(crop_rgba):
    arr = crop_rgba.astype(int)
    al = arr[:, :, 3]; R, G, B = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    ys, xs = np.where(al > 40)
    top, bot = ys.min(), ys.max(); h = bot - top + 1
    gold = (R > 150) & (G > 95) & (G < 195) & (B < 115) & ((R - B) > 70) & (al > 200)
    gold[:top + int(h * 0.36), :] = False; gold[top + int(h * 0.62):, :] = False
    if gold.sum() < 20: return (xs.min() + xs.max()) / 2
    gx, gy = np.meshgrid(np.arange(arr.shape[1]), np.arange(arr.shape[0]))
    return float((gx * gold).sum() / gold.sum())

frames = []
for k, (_, m) in enumerate(comps):
    m2 = ndimage.binary_dilation(m, np.ones((3, 3)))
    ys, xs = np.where(m2)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    crop = rgba_src[y0:y1, x0:x1].copy()
    crop[:, :, 3] = np.where(m2[y0:y1, x0:x1], crop[:, :, 3], 0)
    h = y1 - y0
    s = 640 / h
    nw, nh = int(round(crop.shape[1] * s)), 640
    crop = np.asarray(Image.fromarray(crop).resize((nw, nh), Image.LANCZOS))
    bx = belt_x(crop) * 1.0
    canvas = Image.new('RGBA', (560, 760), (0, 0, 0, 0))
    px = int(round(280 - bx)); py = 700 - 640
    canvas.alpha_composite(Image.fromarray(crop), (px, py))
    canvas.save(f'sheet-v2/walk/e-{k}.png')
    frames.append(canvas)
    print(f'pose {k}: sumber lebar {x1 - x0}px -> skala {s:.3f}, geser x {px}')

bgc = Image.new('RGBA', (560, 760), (58, 63, 74, 255))
gif = [Image.alpha_composite(bgc, f).convert('P', palette=Image.ADAPTIVE) for f in frames]
gif[0].save('sheet-v2/walk/qc-4step-e.gif', save_all=True, append_images=gif[1:], duration=160, loop=0)
strip = Image.new('RGB', (4 * 168, 228), (58, 63, 74))
for i, f in enumerate(frames):
    th = f.resize((168, 228), Image.LANCZOS)
    strip.paste(th.convert('RGB'), (i * 168, 0), th)
strip.save('sheet-v2/walk/qc-4step-e-strip.jpg', quality=90)
print('SELESAI')
