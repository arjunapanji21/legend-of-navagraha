"""Sampel jalur 2 v3 (polesan): in-between rapat (interval besar 3, kecil 2) dengan aliran
yang dimurnikan di resolusi penuh + perataan bob garis sabuk di urutan akhir."""
import os
import numpy as np
from PIL import Image
import mesh_warp as MW

os.makedirs('sheet-v1/walk-mesh', exist_ok=True)
keys = [Image.open(f'sheet-v1/walk/e-{i}.png') for i in range(8)]

def kdiff(a, b):
    sa = np.asarray(a.resize((112, 152))).astype(int); sb = np.asarray(b.resize((112, 152))).astype(int)
    return float(np.abs(sa - sb).mean())

seq = []
for i in range(8):
    a, b = keys[i], keys[(i + 1) % 8]
    seq.append(a)
    d = kdiff(a, b)
    ts = [0.25, 0.5, 0.75] if d > 20 else [1 / 3, 2 / 3]
    for t in ts:
        seq.append(MW.inbetween(a, b, t))
    print(f'interval {i}: beda {d:.1f} -> {len(ts)} in-between', flush=True)

# --- ratakan bob: garis sabuk dipasangkan ke sinus 2 ketukan per siklus ---
def belt_y(img):
    a = np.array(img.convert('RGBA')).astype(int)
    al = a[:, :, 3]
    ys, xs = np.where(al > 40)
    top, bot = int(ys.min()), int(ys.max()); H = bot - top + 1
    R, G, B = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    gold = (R > 150) & (G > 95) & (G < 195) & (B < 115) & ((R - B) > 70) & (al > 200)
    gold[:top + int(H * 0.36), :] = False; gold[top + int(H * 0.62):, :] = False
    l, r = int(xs.min()), int(xs.max()); mid = slice(l + int((r - l) * 0.2), r - int((r - l) * 0.2))
    prof = gold[:, mid].sum(axis=1).astype(float)
    return float(np.average(np.arange(len(prof)), weights=prof + 1e-9)) if prof.max() > 0 else top + H * 0.48

n = len(seq)
belts = np.array([belt_y(f) for f in seq])
idx = np.arange(n)
A = np.stack([np.ones(n), np.cos(4 * np.pi * idx / n), np.sin(4 * np.pi * idx / n)], axis=1)
coef, *_ = np.linalg.lstsq(A, belts, rcond=None)
fit = A @ coef
shifts = np.clip(fit - belts, -6, 6)
final = []
for f, s in zip(seq, shifts):
    dy = int(round(s))
    if dy == 0: final.append(f)
    else:
        out = Image.new('RGBA', f.size, (0, 0, 0, 0)); out.alpha_composite(f, (0, dy)); final.append(out)
print('geseran bob:', shifts.astype(int), flush=True)

for i, f in enumerate(final):
    f.save(f'sheet-v1/walk-mesh/e3-{i:02d}.png')
bg = Image.new('RGBA', (560, 760), (58, 63, 74, 255))
gif = [Image.alpha_composite(bg, f).convert('P', palette=Image.ADAPTIVE) for f in final]
gif[0].save('sheet-v1/walk-mesh/qc-walkmesh-e3.gif', save_all=True, append_images=gif[1:], duration=40, loop=0)
strip = Image.new('RGB', (9 * 112, 3 * 152), (58, 63, 74))
for i, f in enumerate(final):
    th = f.resize((112, 152), Image.LANCZOS)
    strip.paste(th.convert('RGB'), ((i % 9) * 112, (i // 9) * 152), th)
strip.save('sheet-v1/walk-mesh/qc-walkmesh-e3-strip.jpg', quality=88)
small = [np.asarray(f.resize((112, 152))).astype(int) for f in final]
ds = [round(float(np.abs(small[i] - small[(i + 1) % n]).mean()), 1) for i in range(n)]
print(f'total frame {n} | beda langkah: min {min(ds)} maks {max(ds)} rasio {max(ds) / min(ds):.2f}')
print('SELESAI')
