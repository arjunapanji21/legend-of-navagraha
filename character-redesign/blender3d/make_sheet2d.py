"""Proses 4 pose 2D hasil restyle: hapus latar putih (flood-fill tepi), registrasi standar
sheet (tinggi 640, kaki y=700, kanvas 560x760), rakit sheet + GIF 4-step arah E."""
import os
from collections import deque
import numpy as np
from PIL import Image

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d/hero-walk/ref2d')
SRC = [
    'media-generation-step2d-00-passing-0-180a6c93-f326-4d70-9fe9-ed0c72731886.png',
    'media-generation-step2d-06-contact-0-ccf435f6-7b91-4992-9a6c-d883ff605ae3.png',
    'media-generation-step2d-12-passing-0-a181cccb-c8c0-4396-a076-6c68b5e43b58.png',
    'media-generation-step2d-18-contact-0-50281190-0d26-409a-84c7-d3a1f581516a.png',
]
OUTD = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/sheet-2d-motion')
os.makedirs(OUTD, exist_ok=True)

def remove_bg(img, tol=26):
    a = np.asarray(img.convert('RGB')).astype(np.int16)
    h, w, _ = a.shape
    edge = np.concatenate([a[0].reshape(-1, 3), a[-1].reshape(-1, 3), a[:, 0], a[:, -1]])
    bg = np.median(edge, axis=0)
    near = (np.abs(a - bg).max(axis=2) <= tol)
    seen = np.zeros((h, w), bool)
    q = deque()
    for xx in range(w):
        for yy in (0, h - 1):
            if near[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; q.append((yy, xx))
    for yy in range(h):
        for xx in (0, w - 1):
            if near[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; q.append((yy, xx))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    # bersihkan serpihan: komponen selain yang terbesar dibuang bila kecil
    from scipy import ndimage
    lab, n = ndimage.label(alpha > 0)
    if n > 1:
        sizes = ndimage.sum(alpha > 0, lab, range(1, n + 1))
        keep = (lab == (np.argmax(sizes) + 1)) | np.isin(lab, np.where(sizes > 0.004 * sizes.max())[0] + 1)
        alpha = np.where(keep, alpha, 0).astype(np.uint8)
    out = img.convert('RGBA')
    out.putalpha(Image.fromarray(alpha))
    return out

frames = []
for i, name in enumerate(SRC):
    cut = remove_bg(Image.open(os.path.join(BASE, name)))
    bb = cut.getbbox()
    cut = cut.crop(bb)
    s = 640 / cut.height
    cut = cut.resize((round(cut.width * s), 640), Image.LANCZOS)
    canvas = Image.new('RGBA', (560, 760), (0, 0, 0, 0))
    canvas.paste(cut, ((560 - cut.width) // 2, 60), cut)
    canvas.save(os.path.join(OUTD, f'e-{i}.png'))
    frames.append(canvas)
    print('frame', i, 'ok', cut.size)

strip = Image.new('RGBA', (560 * 4, 760), (43, 40, 36, 255))
for j, fr in enumerate(frames): strip.paste(fr, (560 * j, 0), fr)
strip.convert('RGB').save(os.path.join(OUTD, 'sheet-e-4step-2d-v1.jpg'), quality=90)
gif = [fr.copy() for fr in frames]
for g in gif: g.paste(Image.new('RGBA', g.size, (43, 40, 36, 255)), (0, 0))  # placeholder no-op
bgc = Image.new('RGBA', (560, 760), (43, 40, 36, 255))
gif_frames = []
for fr in frames:
    t = bgc.copy(); t.paste(fr, (0, 0), fr); gif_frames.append(t.convert('RGB'))
gif_frames[0].save(os.path.join(OUTD, 'qc-4step-2d-e-v1.gif'), save_all=True, append_images=gif_frames[1:], duration=170, loop=0)
print('SHEET 2D SELESAI ->', OUTD)
