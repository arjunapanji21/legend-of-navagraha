"""Sampel jalur 2 v2: in-between ADAPTIF — interval kunci berjarak besar dapat 2 in-between
(t=1/3, 2/3), interval kecil 1 (t=1/2). Langkah antar-frame jadi nyaris seragam."""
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
    if d > 15:
        seq.append(MW.inbetween(a, b, 1 / 3)); seq.append(MW.inbetween(a, b, 2 / 3))
        print(f'interval {i}: beda {d:.1f} -> 2 in-between', flush=True)
    else:
        seq.append(MW.inbetween(a, b, 0.5))
        print(f'interval {i}: beda {d:.1f} -> 1 in-between', flush=True)

bg = Image.new('RGBA', (560, 760), (58, 63, 74, 255))
gif = [Image.alpha_composite(bg, f).convert('P', palette=Image.ADAPTIVE) for f in seq]
gif[0].save('sheet-v1/walk-mesh/qc-walkmesh-e2.gif', save_all=True, append_images=gif[1:], duration=45, loop=0)
n = len(seq)
strip = Image.new('RGB', (10 * 112, 2 * 152), (58, 63, 74))
for i, f in enumerate(seq):
    th = f.resize((112, 152), Image.LANCZOS)
    strip.paste(th.convert('RGB'), ((i % 10) * 112, (i // 10) * 152), th)
strip.save('sheet-v1/walk-mesh/qc-walkmesh-e2-strip.jpg', quality=88)
small = [np.asarray(f.resize((112, 152))).astype(int) for f in seq]
ds = [round(float(np.abs(small[i] - small[(i + 1) % n]).mean()), 1) for i in range(n)]
print(f'total frame {n} | beda langkah: min {min(ds)} maks {max(ds)} rasio {max(ds) / min(ds):.2f}')
print('SELESAI')
