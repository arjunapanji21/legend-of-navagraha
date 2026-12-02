#!/usr/bin/env python3
"""Rig kerangka pose SAMPING dari SATU gambar (pose idle samping desain A).
Memotong gambar jadi bagian (kaki jauh/dekat, torso, pedang, lengan, syal,
kepala) lalu merender siklus jalan dengan rotasi sendi + bob — tanpa boiling
antar-frame karena semua bagian berasal dari gambar yang sama persis."""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, 'rig')
os.makedirs(os.path.join(OUT, 'parts-side'), exist_ok=True)

SRC = Image.open(os.path.join(BASE, 'rig-side-pose0.png')).convert('RGBA')
W, H = SRC.size
ALPHA = np.array(SRC)[:, :, 3] > 10

def P(fracs):
    return [(x * W, y * H) for x, y in fracs]

def mask_of(polys):
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    for poly in polys:
        d.polygon(P(poly), fill=255)
    return np.array(m) > 0

def inset(poly, pivot, f):
    return [(pivot[0] + (x - pivot[0]) * f, pivot[1] + (y - pivot[1]) * f) for x, y in poly]

# --- poligon bagian (fraksi terhadap pose) ---
ARM = [(0.315, 0.26), (0.56, 0.26), (0.60, 0.42), (0.55, 0.55), (0.50, 0.66), (0.38, 0.66), (0.33, 0.50), (0.315, 0.38)]
SWORD = [(0.585, 0.425), (0.66, 0.465), (0.175, 0.665), (0.115, 0.615)]
SCARF = [(0.0, 0.19), (0.62, 0.19), (0.60, 0.32), (0.40, 0.33), (0.30, 0.30), (0.28, 0.48), (0.06, 0.475), (0.0, 0.40)]
HEAD = [(0.14, 0.0), (1.0, 0.0), (1.0, 0.215), (0.14, 0.215)]
LEG_FAR = [(0.42, 0.56), (1.0, 0.56), (1.0, 1.0), (0.64, 1.0), (0.58, 0.78), (0.48, 0.68)]
LEG_NEAR = [(0.18, 0.56), (0.66, 0.56), (0.60, 0.76), (0.68, 1.0), (0.28, 1.0), (0.18, 0.78)]
TORSO_BAND = [(0.0, 0.20), (1.0, 0.20), (1.0, 0.615), (0.0, 0.615)]

PIVOTS = {  # (x, y) fraksi
    'legFar': (0.50, 0.585), 'legNear': (0.565, 0.585), 'torso': (0.52, 0.60),
    'sword': (0.615, 0.45), 'arm': (0.445, 0.295), 'scarf': (0.47, 0.225), 'head': (0.52, 0.205),
}

def cut(name, polys, minus=()):
    m = mask_of(polys) & ALPHA
    for mp in minus:
        m &= ~mask_of([mp])
    img = SRC.copy()
    a = np.array(img)
    keep = (m * 255).astype(np.uint8)
    keep_img = Image.fromarray(keep).filter(ImageFilter.GaussianBlur(0.7))
    a[:, :, 3] = np.minimum(a[:, :, 3], np.array(keep_img))
    img = Image.fromarray(a)
    img.save(os.path.join(OUT, 'parts-side', name + '.png'))
    return img

PARTS = {}
PARTS['legFar'] = cut('legFar', [LEG_FAR], minus=[SWORD])
PARTS['legNear'] = cut('legNear', [LEG_NEAR], minus=[SWORD])
PARTS['torso'] = cut('torso', [TORSO_BAND], minus=[inset(ARM, PIVOTS['arm'], 0.94), SWORD])
PARTS['sword'] = cut('sword', [SWORD])
PARTS['arm'] = cut('arm', [ARM])
PARTS['scarf'] = cut('scarf', [SCARF])
PARTS['head'] = cut('head', [HEAD])
ORDER = ['legFar', 'legNear', 'torso', 'sword', 'arm', 'scarf', 'head']
print('bagian terpotong:', list(PARTS))

# --- render siklus jalan ---
SCALE = 470 / H            # tinggi karakter di render ≈470 px
CW, CH = 520, 600
GROUND_Y = 545
OX = (CW - W * SCALE) / 2  # offset x kanvas

def render_frame(t):
    """t = fase siklus 0..1. Mengembalikan frame RGB."""
    s2 = 2 * math.pi * t
    bob = 0.006 * H * math.cos(2 * s2)            # dua kali per siklus
    rot = {
        'legNear': -21 * math.sin(s2),
        'legFar': -21 * math.sin(s2 + math.pi),
        'arm': 15 * math.sin(s2),
        'torso': -2 + 1.2 * math.sin(s2),
        'head': -1.6 * math.sin(s2 + 0.4),
        'scarf': 5 * math.sin(s2 - 1.2) + 2 * math.sin(2 * s2 - 0.6),
        'sword': 3 * math.sin(s2 - 0.8),
    }
    yoff = {'legNear': bob * 0.4, 'legFar': bob * 0.4, 'torso': bob, 'sword': bob,
            'arm': bob, 'scarf': bob, 'head': bob}
    frame = Image.new('RGBA', (CW, CH), (243, 236, 218, 255))
    d = ImageDraw.Draw(frame)
    # tanah + garis penanda yang bergeser (ilusi berjalan maju)
    d.rectangle([0, GROUND_Y, CW, CH], fill=(222, 208, 175, 255))
    stride_px = 138
    shift = (t * stride_px) % 52
    for x in range(-52, CW + 52, 52):
        d.line([(x - shift + 52, GROUND_Y + 26), (x - shift + 78, GROUND_Y + 26)], fill=(178, 158, 118), width=4)
    # bayangan kontak
    sh_w = 120 + 6 * math.cos(2 * s2)
    d.ellipse([CW / 2 - sh_w / 2, GROUND_Y - 8, CW / 2 + sh_w / 2, GROUND_Y + 10], fill=(196, 182, 148, 255))
    for name in ORDER:
        part = PARTS[name]
        px, py = PIVOTS[name][0] * W, PIVOTS[name][1] * H
        small = part.resize((int(W * SCALE), int(H * SCALE)), Image.LANCZOS)
        r = small.rotate(rot[name], resample=Image.BICUBIC, center=(px * SCALE, py * SCALE))
        frame.alpha_composite(r, (int(OX), int(GROUND_Y - H * SCALE + yoff[name] * SCALE)))
    return frame.convert('RGB')

frames = [render_frame(i / 27) for i in range(27)]
frames[0].save(os.path.join(OUT, 'rig-side-walk.gif'), save_all=True,
               append_images=frames[1:] + frames, duration=33, loop=0)
strip = Image.new('RGB', (CW * 9 // 2, CH // 2), (255, 255, 255))
for i in range(9):
    f = frames[i * 3].resize((CW // 2, CH // 2))
    strip.paste(f, (i * CW // 2, 0))
strip.save(os.path.join(OUT, 'qc-rig-strip.jpg'), quality=85)
print('render selesai: rig/rig-side-walk.gif + strip QC')
