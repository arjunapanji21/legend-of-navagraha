#!/usr/bin/env python3
"""Atlas v8: siklus jalan 8 frame semua arah (sheet jalan baru), idle diurutkan
TSP agar putarannya mulus, aksi tetap dari sheet v7. Layout depan sama seperti
v6/v7 (sel 448); atlas arah kini 5x4: 0 idle blk, 1-8 jalan blk, 9 idle smp,
10-17 jalan smp."""
import itertools, os
import numpy as np
from PIL import Image
import slice_atlas as S

BASE = S.BASE
CELL, GROUND_Y, TARGET_H = S.CELL, S.GROUND_Y, S.TARGET_H

NEW = {
    'fwalk': 'media-generation-sheet-front-walk8b-0-29bcbebb-25e1-4cf8-9d43-edb04c883b05.webp',
    'bwalk': 'media-generation-sheet-back-walk8-0-2d4507be-66bc-466d-a8d4-fc23c064f043.webp',
    'swalkA': 'media-generation-sheet-side-walk4a-0-98af95bf-738a-4b2f-8801-c7062b9a84ae.webp',
    'swalkB': 'media-generation-sheet-side-walk4b-0-e1e38a97-86ca-45da-b49e-ec1931be5ddb.webp',
}

def strict_cells(atlas, rows, max_dist=26):
    """Per sel: simpan hanya komponen terbesar + yang berjarak <= max_dist px
    darinya. Membuang serpihan pose tetangga yang lolos partisi Voronoi."""
    from scipy import ndimage
    A = np.array(atlas); H, W = A.shape[:2]
    ch = H // rows; cw = W // 5
    out = np.zeros_like(A)
    for r in range(rows):
        for c in range(5):
            cell = A[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
            m = cell[:, :, 3] > 10
            if not m.any(): continue
            lab, n = ndimage.label(m, structure=np.ones((3, 3)))
            if n == 0: continue
            sizes = ndimage.sum(m, lab, range(1, n + 1))
            keep = np.zeros_like(m); keep[lab == (int(np.argmax(sizes)) + 1)] = True
            dist = ndimage.distance_transform_edt(~keep)
            cand = m & (dist <= max_dist)
            lab2, n2 = ndimage.label(cand, structure=np.ones((3, 3)))
            for i in range(1, n2 + 1):
                comp = lab2 == i
                if (comp & keep).any(): keep |= comp
            cell[~keep] = 0
            out[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] = cell
    return Image.fromarray(out)

def cells_of(poses, scale):
    return [S.place(p['img'], scale) for p in poses]

def diffmat(cells):
    small = [np.asarray(c.resize((112, 112))).astype(int) for c in cells]
    n = len(cells)
    D = np.zeros((n, n))
    for i in range(n):
        for j in range(n):
            if i != j: D[i, j] = np.abs(small[i] - small[j]).mean()
    return D

def best_cycle(D):
    """Siklus dengan total lompatan terkecil (urutan putar paling mulus)."""
    n = len(D)
    best, bestcost = None, 1e18
    for perm in itertools.permutations(range(1, n)):
        cyc = (0,) + perm
        cost = sum(D[cyc[i], cyc[(i + 1) % n]] for i in range(n))
        if cost < bestcost: bestcost, best = cost, cyc
    return list(best), bestcost

def sheet_order_cost(D):
    n = len(D)
    return sum(D[i, (i + 1) % n] for i in range(n))

def order_poses(poses, scale, label):
    cells = cells_of(poses, scale)
    D = diffmat(cells)
    cyc, c_tsp = best_cycle(D)
    c_sheet = sheet_order_cost(D)
    if c_sheet <= c_tsp:
        order, chosen = list(range(len(poses))), 'urutan sheet'
    else:
        order, chosen = cyc, 'urutan TSP'
    steps = [round(float(D[order[i], order[(i + 1) % len(order)]]), 1) for i in range(len(order))]
    print(f"{label}: {chosen}; beda antar-frame: {steps}")
    return [cells[i] for i in order]

def order_path_minimax(poses, scale, label):
    """Urutan JALUR (bukan siklus) dengan lompatan maksimum terkecil — untuk
    idle yang diputar yoyo (maju lalu mundur), jadi tak ada lompatan putar."""
    cells = cells_of(poses, scale)
    D = diffmat(cells)
    n = len(poses)
    best, bestkey = None, None
    for perm in itertools.permutations(range(n)):
        edges = [D[perm[i], perm[i + 1]] for i in range(n - 1)]
        key = (max(edges), sum(edges))
        if bestkey is None or key < bestkey: bestkey, best = key, perm
    steps = [round(float(D[best[i], best[i + 1]]), 1) for i in range(n - 1)]
    print(f"{label}: jalur minimax {list(best)}; beda antar-frame: {steps}")
    return [cells[i] for i in best]

def main():
    # --- muat pose lama (idle, aksi, idle arah) dari pipeline v7 ---
    _, idle = S.extract_poses(os.path.join(BASE, S.SHEETS['idle']), 5)
    _, actions = S.extract_poses_seeded(os.path.join(BASE, S.SHEETS['actions']),
                                        [(0.13, 0.53), (0.33, 0.50), (0.55, 0.45), (0.68, 0.80), (0.87, 0.48)])
    _, back_old = S.extract_poses(os.path.join(BASE, S.SHEETS['back']), 5)
    _, side_old = S.extract_poses(os.path.join(BASE, S.SHEETS['side']), 5)
    # --- sheet jalan baru ---
    _, fwalk = S.extract_poses(os.path.join(BASE, NEW['fwalk']), 8)
    seeds_back = [((i + 0.5) / 8, 0.50) for i in range(8)]
    _, bwalk = S.extract_poses_seeded(os.path.join(BASE, NEW['bwalk']), seeds_back)
    _, sw_a = S.extract_poses(os.path.join(BASE, NEW['swalkA']), 4)
    _, sw_b = S.extract_poses(os.path.join(BASE, NEW['swalkB']), 4)
    swalk = sw_a + sw_b
    for k, v in [('fwalk', fwalk), ('bwalk', bwalk), ('swalk', swalk)]:
        print(k, len(v), 'pose; tinggi:', [p['h'] for p in v])

    href = float(np.median([p['h'] for p in idle]))
    def sc(poses, standing=None):
        med = float(np.median([poses[i]['h'] for i in (standing if standing is not None else range(len(poses)))]))
        return TARGET_H / med
    sc_idle = TARGET_H / href
    sc_act = sc(actions, [0, 1, 2, 4])

    idle_cells = order_path_minimax(idle, sc_idle, 'idle depan')
    fw_cells = order_poses(fwalk, sc(fwalk), 'jalan depan')
    bw_cells = order_poses(bwalk, sc(bwalk), 'jalan belakang')
    sw_cells = order_poses(swalk, sc(swalk), 'jalan samping')
    act_cells = cells_of(actions, sc_act)
    back_idle = S.place(back_old[0]['img'], sc(back_old))
    side_idle = S.place(side_old[0]['img'], sc(side_old))

    # --- atlas depan v8 (5x4, layout v6) ---
    A = Image.new('RGBA', (CELL * 5, CELL * 4), (0, 0, 0, 0))
    def put(atlas, idx, cell):
        atlas.alpha_composite(cell, ((idx % 5) * CELL, (idx // 5) * CELL))
    for i, c in enumerate(idle_cells): put(A, i, c)
    for i, c in enumerate(fw_cells): put(A, 5 + i, c)
    put(A, 13, fw_cells[2])
    for i, c in enumerate(act_cells): put(A, 14 + i, c)
    A = strict_cells(S.clean_atlas(A, 4), 4)
    A.save(os.path.join(BASE, 'hero-frames-atlas-v8.png'))
    A.save(os.path.join(BASE, 'hero-frames-atlas-v8.webp'), quality=90)

    # --- atlas arah v3 (5x4) ---
    D = Image.new('RGBA', (CELL * 5, CELL * 4), (0, 0, 0, 0))
    put(D, 0, back_idle)
    for i, c in enumerate(bw_cells): put(D, 1 + i, c)
    put(D, 9, side_idle)
    for i, c in enumerate(sw_cells): put(D, 10 + i, c)
    D = strict_cells(S.clean_atlas(D, 4), 4)
    D.save(os.path.join(BASE, 'hero-dir-atlas-v3.png'))
    D.save(os.path.join(BASE, 'hero-dir-atlas-v3.webp'), quality=90)
    print('atlas v8 + dir v3 tersimpan.')

if __name__ == '__main__':
    main()
