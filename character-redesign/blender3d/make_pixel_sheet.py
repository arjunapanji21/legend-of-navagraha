"""Bangun character sheet PIXEL lengkap 8 arah dari frame yang sudah ada.
Sumber: idle = sheet-v1/dir-*.png (disetujui); walk E = frames-v2 (keluarga yang diterima
Arjuna); walk S = frames-s; walk 6 arah lain = sheet-v1/walk (ambil frame 0,2,4,6).
Semua dikonversi pixel deterministik: downscale premultiplied-alpha -> figur 120 px,
alpha biner, SATU palet bersama 48 warna untuk seluruh 40 gambar."""
import numpy as np
from PIL import Image
import os

CR = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign')
BASE = os.path.join(CR, 'sheet-2d-motion')
OUT = os.path.join(BASE, 'pixel', 'full')
os.makedirs(OUT, exist_ok=True)
DIRS = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw']
TARGET_H = 120

def src_idle(d):
    return os.path.join(CR, 'sheet-v1', f'dir-{d}.png')

def src_walk(d, k):
    if d == 'e':
        return os.path.join(BASE, 'frames-v2', f'e-{k}.png')
    if d == 's':
        return os.path.join(BASE, 'frames-s', f's-{k}.png')
    return os.path.join(CR, 'sheet-v1', 'walk', f'{d}-{k * 2}.png')

def downscale_premul(img, size):
    arr = np.asarray(img).astype(np.float32)
    a = arr[..., 3:4] / 255.0
    premul = arr[..., :3] * a
    chans = []
    for c in range(3):
        ch = Image.fromarray(np.clip(premul[..., c], 0, 255).astype(np.uint8), 'L')
        chans.append(np.asarray(ch.resize(size, Image.BILINEAR)).astype(np.float32))
    al = np.asarray(Image.fromarray((a[..., 0] * 255).astype(np.uint8), 'L').resize(size, Image.BILINEAR)).astype(np.float32)
    rgb = np.stack(chans, -1) / np.maximum(al[..., None] / 255.0, 1e-6)
    res = np.concatenate([np.clip(rgb, 0, 255), al[..., None]], -1).astype(np.uint8)
    res[..., 3] = np.where(res[..., 3] >= 110, 255, 0)
    return Image.fromarray(res, 'RGBA')

def clean_strays(img):
    """Buang komponen asing (sisa irisan pose tetangga): simpan komponen terbesar +
    komponen yang boksnya berjarak <=12 px dari boks komponen terbesar."""
    from scipy import ndimage
    arr = np.asarray(img).copy()
    a = arr[..., 3] > 10
    lab, n = ndimage.label(a)
    if n <= 1:
        return img, 0
    sizes = ndimage.sum(a, lab, range(1, n + 1))
    main = int(np.argmax(sizes)) + 1
    objs = ndimage.find_objects(lab)
    my0, my1 = objs[main - 1][0].start, objs[main - 1][0].stop
    mx0, mx1 = objs[main - 1][1].start, objs[main - 1][1].stop
    keep = [main]
    for i, sl in enumerate(objs, start=1):
        if i == main:
            continue
        dy = max(0, my0 - sl[0].stop, sl[0].start - my1)
        dx = max(0, mx0 - sl[1].stop, sl[1].start - mx1)
        if dx <= 12 and dy <= 12:
            keep.append(i)
    drop = ~np.isin(lab, keep) & (lab > 0)
    arr[..., 3] = np.where(drop, 0, arr[..., 3])
    return Image.fromarray(arr, 'RGBA'), int(drop.sum() > 0)

# kumpulkan semua gambar kecil dulu
items = {}  # (dir, kind, k) -> Image kecil
for d in DIRS:
    for kind, path in [('idle', src_idle(d))] + [(f'w{k}', src_walk(d, k)) for k in range(4)]:
        fr = Image.open(path).convert('RGBA')
        if 'sheet-v1' in path:
            fr, dropped = clean_strays(fr)
            if dropped:
                print('dibersihkan:', path)
        s = TARGET_H / 640.0
        size = (round(fr.width * s), round(fr.height * s))
        items[(d, kind)] = downscale_premul(fr, size)
print('terkumpul', len(items), 'gambar kecil, ukuran sel', items[('s', 'idle')].size)

# palet bersama
cw, chh = items[('s', 'idle')].size
strip = Image.new('RGB', (cw * 5, chh * 8), (0, 0, 0))
for r, d in enumerate(DIRS):
    for c, kind in enumerate(['idle', 'w0', 'w1', 'w2', 'w3']):
        f = items[(d, kind)]
        bg = Image.new('RGBA', f.size, (0, 0, 0, 255)); bg.paste(f, (0, 0), f)
        strip.paste(bg.convert('RGB'), (cw * c, chh * r))
pal_img = strip.quantize(colors=48, method=Image.MEDIANCUT)

# terapkan palet + simpan frame native + rakit atlas transparan
atlas = Image.new('RGBA', (cw * 5, chh * 8), (0, 0, 0, 0))
for r, d in enumerate(DIRS):
    for c, kind in enumerate(['idle', 'w0', 'w1', 'w2', 'w3']):
        f = items[(d, kind)]
        q = f.convert('RGB').quantize(palette=pal_img, dither=Image.NONE).convert('RGB').convert('RGBA')
        q.putalpha(f.getchannel('A'))
        name = f'{d}-idle.png' if kind == 'idle' else f'{d}-{kind}.png'
        q.save(os.path.join(OUT, name))
        atlas.paste(q, (cw * c, chh * r), q)
        items[(d, kind)] = q
atlas.save(os.path.join(BASE, 'pixel', 'atlas-hero-pixel-v1.png'))

DARK = (43, 40, 36, 255)
def on_dark(fr, scale):
    big = fr.resize((fr.width * scale, fr.height * scale), Image.NEAREST)
    t = Image.new('RGBA', big.size, DARK); t.paste(big, (0, 0), big)
    return t.convert('RGB')

# sheet tampil x3
sheet = Image.new('RGB', (cw * 5 * 3, chh * 8 * 3), (43, 40, 36))
for r, d in enumerate(DIRS):
    for c, kind in enumerate(['idle', 'w0', 'w1', 'w2', 'w3']):
        sheet.paste(on_dark(items[(d, kind)], 3), (cw * 3 * c, chh * 3 * r))
sheet.save(os.path.join(BASE, 'pixel', 'sheet-8arah-v1.jpg'), quality=92)

# GIF grid walk saja (8 baris x 4 kolom) x2
gif_frames = []
for k in range(4):
    grid = Image.new('RGB', (cw * 4 * 2, chh * 8 * 2), (43, 40, 36))
    for r, d in enumerate(DIRS):
        grid.paste(on_dark(items[(d, f'w{k}')], 2), (0, chh * 2 * r))
        # kolom diisi berurutan per frame k saja -> grid 1 kolom per frame tidak informatif;
    gif_frames.append(grid)
# GIF yang benar: tiap frame GIF = seluruh grid dengan kolom walk bergeser
gif_frames = []
for k in range(4):
    grid = Image.new('RGB', (cw * 4 * 2, chh * 8 * 2), (43, 40, 36))
    for r, d in enumerate(DIRS):
        for c in range(4):
            fr = items[(d, f'w{(k + c) % 4}')]
            grid.paste(on_dark(fr, 2), (cw * 2 * c, chh * 2 * r))
    gif_frames.append(grid)
gif_frames[0].save(os.path.join(BASE, 'pixel', 'qc-8arah-walk.gif'), save_all=True, append_images=gif_frames[1:], duration=170, loop=0)
print('SHEET 8 ARAH SELESAI')
