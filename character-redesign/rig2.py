#!/usr/bin/env python3
"""Rig kerangka v2 dari PARTS SHEET khusus (bagian tubuh digambar terpisah,
dua segmen untuk kaki dan lengan). Merakit karakter dari 8 bagian dengan
grafik adegan bertingkat (root -> torso -> kepala/syal/lengan/pedang;
root -> paha -> betis), lalu merender siklus jalan samping."""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

BASE = os.path.dirname(os.path.abspath(__file__))
PDIR = os.path.join(BASE, 'rig', 'parts2')
OUT = os.path.join(BASE, 'rig')
CW, CH = 520, 600
GROUND = 545
CX = 250

def load(name, dark=1.0):
    im = Image.open(os.path.join(PDIR, name + '.png')).convert('RGBA')
    if dark != 1.0:
        a = np.array(im).astype(float)
        a[:, :, :3] *= dark
        im = Image.fromarray(a.astype(np.uint8))
    return im

IMG = {n: load(n) for n in ['head', 'headPose', 'scarf', 'torso', 'upperArm', 'foreArm', 'thigh', 'shin', 'sword']}
IMG['upperArmF'] = load('upperArm', 0.84)
IMG['foreArmF'] = load('foreArm', 0.84)
IMG['thighF'] = load('thigh', 0.76)
IMG['shinF'] = load('shin', 0.76)

# node: (gambar, skala, pivot_di_gambar(px), induk, sendi_di_induk(px), urutan gambar)
# Jangkar torso = SABUK (146,395); sabuk diletakkan di (252, GROUND-221).
NODES = {
    'legFar':   ('thighF',   0.41, (118, 25),  'root',  (-16, -212), 0),
    'shinFar':  ('shinF',    0.38, (97, 14),   'legFar', (118, 300), 1),
    'scarf':    ('scarf',    0.32, (434, 82),  'torso', (140, 26),   2),
    'armFar':   ('upperArmF', 0.22, (70, 19),  'torso', (140, 94),   3),
    'foreFar':  ('foreArmF', 0.31, (74, 16),   'armFar', (68, 306),  4),
    'torso':    ('torso',    0.31, (146, 395), 'root', (2, -251),   5),
    'legNear':  ('thigh',    0.41, (118, 25),  'root',  (14, -212),  6),
    'shinNear': ('shin',     0.38, (97, 14),   'legNear', (118, 300), 7),
    'sword':    ('sword',    0.28, (75, 54),   'torso', (225, 398),  8),
    'armNear':  ('upperArm', 0.22, (70, 19),   'torso', (152, 98),   9),
    'foreNear': ('foreArm',  0.31, (74, 16),   'armNear', (68, 306), 10),
    'head':     ('headPose', 0.526, (90, 192), 'torso', (165, 14),   11),
}
ROOT_M = np.array([[1, 0, CX], [0, 1, GROUND], [0, 0, 1]], float)

def mat_t(x, y):
    return np.array([[1, 0, x], [0, 1, y], [0, 0, 1]], float)

def mat_r(deg):
    a = math.radians(deg)
    # PIL/koordinat layar (y ke bawah): rotasi positif = searah jarum jam visual
    return np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]], float)

def mat_s(s):
    return np.array([[s, 0, 0], [0, s, 0], [0, 0, 1]], float)

def warp(frame, img, M):
    """Gambar img ke frame dengan matriks input->output M (afine)."""
    Minv = np.linalg.inv(M)
    a, b, c = Minv[0]
    d, e, f = Minv[1]
    g, h = Minv[2, 0], Minv[2, 1]
    coeffs = (a, b, c, d, e, f, g, h)
    layer = img.transform((CW, CH), Image.PERSPECTIVE, coeffs, Image.BICUBIC)
    frame.alpha_composite(layer)

def render(rots, bob=0.0, t=0.0):
    """rots: dict nama node -> derajat rotasi sendi (relatif ke induk)."""
    frame = Image.new('RGBA', (CW, CH), (243, 236, 218, 255))
    d = ImageDraw.Draw(frame)
    d.rectangle([0, GROUND, CW, CH], fill=(222, 208, 175, 255))
    shift = (t * 320) % 52
    for x in range(-52, CW + 52, 52):
        d.line([(x - shift + 52, GROUND + 26), (x - shift + 78, GROUND + 26)], fill=(178, 158, 118), width=4)
    sh_w = 120 + 10 * bob
    d.ellipse([CX - sh_w / 2, GROUND - 8, CX + sh_w / 2, GROUND + 10], fill=(196, 182, 148, 255))
    # FK: simpan per node (posisi dunia pivot, rotasi total, skala, pivot gambar)
    state = {'root': ((CX, GROUND + bob), 0.0, 1.0, (0, 0))}
    worlds = {}
    HIER = ['legFar', 'shinFar', 'legNear', 'shinNear', 'torso', 'scarf',
            'armFar', 'foreFar', 'armNear', 'foreNear', 'sword', 'head']
    for name in HIER:
        img_key, s, piv, parent, joint, _ = NODES[name]
        (pp, pth, ps, ppiv) = state[parent]
        th = math.radians(pth)
        dx = (joint[0] - ppiv[0]) * ps
        dy = (joint[1] - ppiv[1]) * ps
        jw = (pp[0] + dx * math.cos(th) - dy * math.sin(th),
              pp[1] + dx * math.sin(th) + dy * math.cos(th))
        theta = pth + rots.get(name, 0)
        state[name] = (jw, theta, s, piv)
        worlds[name] = mat_t(*jw) @ mat_r(theta) @ mat_s(s) @ mat_t(-piv[0], -piv[1])
    for name in sorted(NODES, key=lambda n: NODES[n][5]):
        warp(frame, IMG[NODES[name][0]], worlds[name])
    return frame

KEYS_THIGH = [-24, -12, 2, 13, 22, 16, -2, -18]   # ayunan paha: kontak -24, tumpu menyapu ke +22
KEYS_SHIN = [4, 2, 0, 6, 18, 30, 28, 10]          # betis: lurus saat tumpu, terlipat saat ayun
KEYS_BOB = [4, 6, -2, -6, 4, 6, -2, -6]           # badan: terendah sesudah kontak, tertinggi saat lewat

def cr(keys, phi):
    """Interpolasi Catmull-Rom periodik atas 8 kunci (tiap pi/4)."""
    x = (phi % (2 * math.pi)) / (math.pi / 4)
    i = int(math.floor(x)) % 8
    u = x - math.floor(x)
    k0, k1, k2, k3 = keys[(i - 1) % 8], keys[i], keys[(i + 1) % 8], keys[(i + 2) % 8]
    return 0.5 * ((2 * k1) + (-k0 + k2) * u + (2 * k0 - 5 * k1 + 4 * k2 - k3) * u ** 2
                  + (-k0 + 3 * k1 - 3 * k2 + k3) * u ** 3)

def walk_rots(t):
    """Satu fase (phi) menggerakkan SEMUA bagian dengan jeda fase kecil —
    tidak ada lagi sinus independen yang saling bertabrakan."""
    phi = 2 * math.pi * t
    thigh_n = cr(KEYS_THIGH, phi)
    thigh_f = cr(KEYS_THIGH, phi + math.pi)
    return {
        'legNear': thigh_n, 'shinNear': cr(KEYS_SHIN, phi),
        'legFar': thigh_f * 0.95, 'shinFar': cr(KEYS_SHIN, phi + math.pi),
        'armNear': -0.55 * cr(KEYS_THIGH, phi - 0.3) + 2, 'foreNear': -8 - 4 * math.sin(phi - 0.5),
        'armFar': -0.5 * cr(KEYS_THIGH, phi + math.pi - 0.3) + 2, 'foreFar': -8 - 4 * math.sin(phi + math.pi - 0.5),
        'torso': -3 + 1.6 * math.sin(phi - 0.6),
        'head': 1.8 * math.sin(phi - 1.2),
        'scarf': -4 + 5 * math.sin(phi - 1.4),
        'sword': -150 + 2.5 * math.sin(phi - 0.9),
    }, cr(KEYS_BOB, phi)

if __name__ == '__main__':
    # pose berdiri netral (pedang tetap pada sudut gantungnya)
    stand = render({'sword': -150})
    stand.convert('RGB').save(os.path.join(OUT, 'qc-rig2-stand.jpg'), quality=88)
    frames = []
    for i in range(27):
        r, bob = walk_rots(i / 27)
        frames.append(render(r, bob, i / 27).convert('RGB'))
    frames[0].save(os.path.join(OUT, 'rig2-side-walk.gif'), save_all=True,
                   append_images=frames[1:] + frames, duration=33, loop=0)
    strip = Image.new('RGB', (CW * 9 // 2, CH // 2), (255, 255, 255))
    for i in range(9):
        strip.paste(frames[i * 3].resize((CW // 2, CH // 2)), (i * CW // 2, 0))
    strip.save(os.path.join(OUT, 'qc-rig2-strip.jpg'), quality=85)
    print('rig2: pose berdiri + GIF + strip selesai')
