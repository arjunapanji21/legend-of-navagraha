"""Sampel jalur 2: facing E — 8 pose kunci + 8 in-between warp mesh = siklus 16 frame."""
import os
import numpy as np
from PIL import Image
import mesh_warp as MW

os.makedirs('sheet-v1/walk-mesh', exist_ok=True)
keys = [Image.open(f'sheet-v1/walk/e-{i}.png') for i in range(8)]
seq = []
for i in range(8):
    seq.append(keys[i])
    mid = MW.inbetween(keys[i], keys[(i + 1) % 8], 0.5)
    seq.append(mid)
    mid.save(f'sheet-v1/walk-mesh/e-m{i}.png')
    print(f'in-between {i}->{(i + 1) % 8} selesai', flush=True)

bg = Image.new('RGBA', (560, 760), (58, 63, 74, 255))
gif = [Image.alpha_composite(bg, f).convert('P', palette=Image.ADAPTIVE) for f in seq]
gif[0].save('sheet-v1/walk-mesh/qc-walkmesh-e.gif', save_all=True, append_images=gif[1:], duration=50, loop=0)
strip = Image.new('RGB', (8 * 140, 2 * 190), (58, 63, 74))
for i, f in enumerate(seq):
    th = f.resize((140, 190), Image.LANCZOS)
    strip.paste(th.convert('RGB'), ((i % 8) * 140, (i // 8) * 190), th)
strip.save('sheet-v1/walk-mesh/qc-walkmesh-e-strip.jpg', quality=88)

def diffs(frames):
    small = [np.asarray(f.resize((112, 152))).astype(int) for f in frames]
    return [round(float(np.abs(small[i] - small[(i + 1) % len(frames)]).mean()), 1) for i in range(len(frames))]
d_old = diffs(keys); d_new = diffs(seq)
print('beda antar-frame LAMA (8):', d_old, '| rasio maks/min', round(max(d_old) / min(d_old), 2))
print('beda antar-frame BARU (16):', d_new, '| rasio maks/min', round(max(d_new) / min(d_new), 2))
print('SELESAI')
