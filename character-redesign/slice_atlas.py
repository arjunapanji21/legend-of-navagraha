#!/usr/bin/env python3
"""Potong character sheet desain A menjadi atlas v7 (layout sama persis dengan v6).

Pipeline sesuai skill proyek: floodfill kertas dari tepi (BUKAN masker jarak-warna
global), bersihkan kantong kertas tertutup dengan ambang ketat, komponen ->
kelompok pose per irisan-x, normalisasi tinggi pose berdiri + garis tanah, sel 448.
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage

BASE = os.path.dirname(os.path.abspath(__file__))
CELL = 448
TARGET_H = 424          # tinggi pose berdiri di dalam sel
GROUND_Y = 436          # garis tanah di dalam sel

SHEETS = {
    'idle':    'media-generation-sheet-front-idle5-0-46add9a1-a928-4f5a-bc60-1ae350ede8b5.webp',
    'walk':    'media-generation-sheet-front-walk8-0-08da0736-95c5-4cef-b04b-10d70e348d84.webp',
    'actions': 'media-generation-sheet-actions5-0-823b3a39-b52f-4f1a-b01a-5c408ce93d18.webp',
    'back':    'media-generation-sheet-back5-0-4c903fcb-c237-4717-a6da-fd3e7d87ddef.webp',
    'side':    'media-generation-sheet-side5-0-fa871939-00c6-478e-9439-1c93a82f5c58.webp',
}

def paper_like(rgb, minv, satv):
    mx = rgb.max(axis=2); mn = rgb.min(axis=2)
    return (mn > minv) & ((mx - mn) < satv)

def extract_poses(path, expected):
    img = Image.open(path).convert('RGB')
    a = np.asarray(img).astype(np.int32)
    loose = paper_like(a, 200, 42)
    # floodfill latar dari tepi melalui piksel mirip-kertas (longgar)
    seed = np.zeros(loose.shape, bool)
    seed[0, :] = seed[-1, :] = True; seed[:, 0] = seed[:, -1] = True
    bg = ndimage.binary_propagation(seed & loose, mask=loose)
    fg = ~bg
    # kantong kertas tertutup: mirip-kertas KETAT yang belum jadi latar -> transparan
    strict = paper_like(a, 230, 20)
    fg = fg & ~(strict & ~bg)
    lab, n = ndimage.label(fg, structure=np.ones((3, 3)))
    if n == 0: return img, []
    sizes = ndimage.sum_labels(fg, lab, np.arange(1, n + 1))
    keep = np.zeros(n + 1, bool); keep[1:] = sizes >= 400
    fg2 = keep[lab]
    lab, n = ndimage.label(fg2, structure=np.ones((3, 3)))
    sizes = ndimage.sum_labels(fg2, lab, np.arange(1, n + 1))
    boxes = ndimage.find_objects(lab)
    comps = []
    for i, sl in enumerate(boxes):
        if sl is None: continue
        comps.append({'lid': i + 1, 'x0': sl[1].start, 'x1': sl[1].stop, 'y0': sl[0].start, 'y1': sl[0].stop,
                      'size': int(sizes[i]), 'cx': (sl[1].start + sl[1].stop) / 2})
    # jangkar pose = N komponen terbesar (badan); komponen lain (syal terpisah,
    # busur tebasan, pedang) menempel ke badan dengan pusat-x terdekat.
    # Satelit yang nyaris seluruhnya terang + tak jenuh = noda kertas -> buang.
    def is_stain(c):
        sl = boxes[c['lid'] - 1]
        region = (lab[sl] == c['lid'])
        px = a[sl][region].astype(np.int32)
        # noda kertas: tidak punya piksel gelap sama sekali + rata-rata tak jenuh
        return px.min() > 130 and (px.max(axis=1) - px.min(axis=1)).mean() < 28
    comps.sort(key=lambda c: -c['size'])
    bodies = sorted(comps[:expected], key=lambda c: c['cx'])
    body_lids = {b['lid'] for b in bodies}
    maxdist = img.width / expected * 0.75
    groups = [dict(x0=b['x0'], x1=b['x1'], y0=b['y0'], y1=b['y1'], lids=[b['lid']]) for b in bodies]
    for c in comps[expected:]:
        if c['lid'] in body_lids or is_stain(c): continue
        j = min(range(len(bodies)), key=lambda k: abs(bodies[k]['cx'] - c['cx']))
        if abs(bodies[j]['cx'] - c['cx']) > maxdist: continue
        g = groups[j]
        g['x0'] = min(g['x0'], c['x0']); g['x1'] = max(g['x1'], c['x1'])
        g['y0'] = min(g['y0'], c['y0']); g['y1'] = max(g['y1'], c['y1'])
        g['lids'].append(c['lid'])
    poses = []
    rgb = a.astype(np.uint8)
    for g in groups:
        # alfa HANYA dari komponen milik pose ini (bbox antar-pose bisa tumpang tindih)
        mine = np.isin(lab, g['lids'])
        alpha = np.where(mine, 255, 0).astype(np.uint8)
        rgba = np.dstack([rgb, alpha])
        crop = rgba[g['y0']:g['y1'], g['x0']:g['x1']]
        poses.append({'img': Image.fromarray(crop, 'RGBA'), 'w': g['x1'] - g['x0'], 'h': g['y1'] - g['y0']})
    return img, poses

def extract_poses_seeded(path, seeds):
    """Partisi Voronoi per-piksel dari titik benih pose — untuk sheet yang
    posenya SALING MENYENTUH (aksi: tebasan-kena-tumbang menyatu satu komponen)."""
    img = Image.open(path).convert('RGB')
    a = np.asarray(img).astype(np.int32)
    loose = paper_like(a, 200, 42)
    seed = np.zeros(loose.shape, bool)
    seed[0, :] = seed[-1, :] = True; seed[:, 0] = seed[:, -1] = True
    bg = ndimage.binary_propagation(seed & loose, mask=loose)
    fg = ~bg
    strict = paper_like(a, 230, 20)
    fg = fg & ~(strict & ~bg)
    H, W = fg.shape
    dists = []
    for fx, fy in seeds:
        m = np.ones((H, W), bool); m[int(fy * H), int(fx * W)] = False
        dists.append(ndimage.distance_transform_edt(m))
    owner = np.argmin(np.stack(dists), axis=0)
    rgb = a.astype(np.uint8)
    poses = []
    for k in range(len(seeds)):
        mine = fg & (owner == k)
        ys, xs = np.where(mine)
        if len(xs) == 0: raise RuntimeError('pose kosong')
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        alpha = np.where(mine, 255, 0).astype(np.uint8)
        rgba = np.dstack([rgb, alpha])
        poses.append({'img': Image.fromarray(rgba[y0:y1, x0:x1], 'RGBA'), 'w': x1 - x0, 'h': y1 - y0})
    return img, poses

def clean_atlas(atlas, rows):
    """Sapuan akhir per sel: buang komponen yang JAUH SECARA PIKSEL dari tubuh
    utama (jarak piksel asli via EDT, tumbuh iteratif 8 px — rantai bilah pedang
    yang terpisah tipis tetap selamat; noda kertas & serpihan tetangga gugur)."""
    a = np.asarray(atlas).copy()
    alpha = a[:, :, 3] > 0
    S8 = np.ones((3, 3))
    for idx in range(rows * 5):
        cx, cy = (idx % 5) * CELL, (idx // 5) * CELL
        sub = alpha[cy:cy + CELL, cx:cx + CELL]
        if not sub.any(): continue
        lab, n = ndimage.label(sub, structure=S8)
        if n <= 1: continue
        sz = ndimage.sum_labels(sub, lab, np.arange(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[int(np.argmax(sz)) + 1] = True
        # tambalan kertas yang menempel dekat tubuh: pikselnya nyaris semua
        # mirip-kertas (terang, tak jenuh) — beda dari bilah pedang/kain jenuh
        rgb = a[cy:cy + CELL, cx:cx + CELL].astype(np.int32)
        stain = np.zeros(n + 1, bool)
        for i in range(1, n + 1):
            if keep[i] or sz[i - 1] >= 2500: continue
            px = rgb[lab == i]
            pl = (px.min(axis=1) > 200) & ((px.max(axis=1) - px.min(axis=1)) < 42)
            if pl.mean() > 0.97: stain[i] = True
        changed = True
        while changed:
            changed = False
            kept_mask = keep[lab] & (lab > 0)
            dist = ndimage.distance_transform_edt(~kept_mask)
            for i in range(1, n + 1):
                if keep[i] or stain[i]: continue
                if dist[lab == i].min() <= 8:
                    keep[i] = True; changed = True
        drop = (lab > 0) & ~keep[lab]
        cell = a[cy:cy + CELL, cx:cx + CELL]
        cell[drop] = 0
        a[cy:cy + CELL, cx:cx + CELL] = cell
    return Image.fromarray(a, 'RGBA')

def place(pose_img, scale):
    w = max(1, round(pose_img.width * scale)); h = max(1, round(pose_img.height * scale))
    if h > GROUND_Y:
        r = GROUND_Y / h; w = max(1, round(w * r)); h = GROUND_Y
    if w > 440:
        r = 440 / w; w = 440; h = max(1, round(h * r))
    im = pose_img.resize((w, h), Image.LANCZOS)
    cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    cell.alpha_composite(im, ((CELL - w) // 2, GROUND_Y - h))
    return cell

def main():
    EXPECT = {'idle': 5, 'walk': 8, 'actions': 5, 'back': 5, 'side': 5}
    # benih (x, y) relatif untuk sheet aksi: siap, tebas, kena, tumbang, menang
    SEEDS_ACTIONS = [(0.13, 0.53), (0.33, 0.50), (0.55, 0.45), (0.68, 0.80), (0.87, 0.48)]
    data = {}
    for key, fn in SHEETS.items():
        if key == 'actions':
            _, poses = extract_poses_seeded(os.path.join(BASE, fn), SEEDS_ACTIONS)
        else:
            _, poses = extract_poses(os.path.join(BASE, fn), EXPECT[key])
        data[key] = poses
        print(f"{key}: {len(poses)} pose, tinggi:", [p['h'] for p in poses])
    # referensi tinggi berdiri = median pose idle
    href = float(np.median([p['h'] for p in data['idle']]))
    print('href (idle):', href)
    def scale_for(key, standing_idx):
        med = float(np.median([data[key][i]['h'] for i in standing_idx]))
        return (TARGET_H / href) * (href / med)
    sc = {
        'idle': TARGET_H / href,
        'walk': scale_for('walk', range(len(data['walk']))),
        'actions': scale_for('actions', [0, 1, 2, 4]),
        'back': scale_for('back', range(len(data['back']))),
        'side': scale_for('side', range(len(data['side']))),
    }
    print('skala:', {k: round(v, 3) for k, v in sc.items()})

    # ---- atlas depan 5x4 (layout v6) ----
    atlas = Image.new('RGBA', (CELL * 5, CELL * 4), (0, 0, 0, 0))
    def put(idx, pose_img, scale):
        cell = place(pose_img, scale)
        atlas.alpha_composite(cell, ((idx % 5) * CELL, (idx // 5) * CELL))
    for i in range(5): put(i, data['idle'][i]['img'], sc['idle'])
    walk = data['walk']
    # pilih 4 frame siklus dari 8 pose jalan: urutan bawaan 2,4,0,6 dicoba dulu;
    # sisanya mengisi slot 9-13 (tidak dipakai game, tapi atlas tidak kosong)
    picks = [2, 4, 0, 6]
    rest = [i for i in range(len(walk)) if i not in picks]
    for j, pi in enumerate(picks): put(5 + j, walk[pi]['img'], sc['walk'])
    for j, pi in enumerate(rest[:5]): put(9 + j, walk[pi]['img'], sc['walk'])
    for j, name in enumerate(['ready', 'slash', 'hurt', 'defeated', 'victory']):
        put(14 + j, data['actions'][j]['img'], sc['actions'])
    atlas = clean_atlas(atlas, 4)
    atlas.save(os.path.join(BASE, 'hero-frames-atlas-v7.png'))
    atlas.save(os.path.join(BASE, 'hero-frames-atlas-v7.webp'), quality=90)

    # ---- atlas arah 5x2 ----
    d = Image.new('RGBA', (CELL * 5, CELL * 2), (0, 0, 0, 0))
    def putd(idx, pose_img, scale):
        cell = place(pose_img, scale)
        d.alpha_composite(cell, ((idx % 5) * CELL, (idx // 5) * CELL))
    for i in range(5): putd(i, data['back'][i]['img'], sc['back'])
    for i in range(5): putd(5 + i, data['side'][i]['img'], sc['side'])
    d = clean_atlas(d, 2)
    d.save(os.path.join(BASE, 'hero-dir-atlas-v2.png'))
    d.save(os.path.join(BASE, 'hero-dir-atlas-v2.webp'), quality=90)

    meta = {'cell': CELL, 'front': {'size': [CELL * 5, CELL * 4], 'walkPicks': picks},
            'dir': {'size': [CELL * 5, CELL * 2]}}
    json.dump(meta, open(os.path.join(BASE, 'hero-frames-v7.json'), 'w'), indent=1)
    print('atlas tersimpan.')

if __name__ == '__main__':
    main()
