#!/usr/bin/env python3
"""Mannequin as hero: clean 4x4 walk sheet from Arjuna's sheet.
Rows S/E/N/W x 4 frames. Head-axis alignment, baseline anchor (0.5,0.85),
cell 256, sprite height 214, NEAREST, hard alpha. White + transparent
sheet, per-direction GIFs, all-directions GIF."""
import os
import numpy as np
from PIL import Image

SRC = "/home/hatch/workspace/user/media_library/image/Gemini_Generated_Image_b45o42b45o42b45o.jpeg"
OUT = "/home/hatch/workspace/projects/legend-of-navagraha/character"
os.makedirs(f"{OUT}/animation", exist_ok=True)

im = Image.open(SRC).convert("RGB")
a = np.asarray(im).astype(int)
mask = a.min(axis=2) < 242


def bands(proj, n):
    idx = np.where(proj > 0)[0]
    groups, start, prev = [], idx[0], idx[0]
    for i in idx[1:]:
        if i - prev > 20:
            groups.append((start, prev)); start = i
        prev = i
    groups.append((start, prev))
    assert len(groups) == n, groups
    return groups


def head_axis(spr):
    alpha = np.asarray(spr)[:, :, 3] > 0
    top = alpha[: int(spr.height * 0.35)]
    ys, xs = np.where(top)
    return xs.mean()


rows = []
for (y0, y1) in bands(mask.sum(axis=1), 4):
    frames = []
    for (x0, x1) in bands(mask[y0:y1 + 1].sum(axis=0), 4):
        pad = 4
        crop = im.crop((max(0, x0 - pad), max(0, y0 - pad),
                        min(im.width, x1 + pad + 1), min(im.height, y1 + pad + 1))).convert("RGBA")
        arr = np.asarray(crop).astype(int)
        dist = 255 - arr[:, :, :3].min(axis=2)
        alpha = np.where(dist > 28, 255, 0).astype(np.uint8)
        frames.append(Image.fromarray(np.dstack([arr[:, :, :3].astype(np.uint8), alpha]), "RGBA"))
    rows.append(frames)

names = ["S", "E", "N", "W"]
CELL, H, BASE = 256, 214, 218
sheet = Image.new("RGBA", (CELL * 4, CELL * 4), (0, 0, 0, 0))
cells = {}
for r, name in enumerate(names):
    cells[name] = []
    for c, spr in enumerate(rows[r]):
        w = max(1, round(spr.width * H / spr.height))
        resized = spr.resize((w, H), Image.NEAREST)
        axis = head_axis(spr) * H / spr.height
        cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
        cell.alpha_composite(resized, (round(CELL / 2 - axis), BASE - H))
        cells[name].append(cell)
        sheet.alpha_composite(cell, (c * CELL, r * CELL))
    print(name, [f"{f.width}x{f.height}" for f in rows[r]])

sheet.save(f"{OUT}/mannequin-hero-walk-4x4-transparent.png")
white = Image.new("RGBA", sheet.size, (255, 255, 255, 255))
white.alpha_composite(sheet)
white.convert("RGB").save(f"{OUT}/mannequin-hero-walk-4x4.png")

BG = (255, 255, 255, 255)
for name in names:
    imgs = []
    for f in range(4):
        bg = Image.new("RGBA", (CELL, CELL), BG)
        bg.alpha_composite(cells[name][f])
        imgs.append(bg.convert("RGB"))
    imgs[0].save(f"{OUT}/animation/mannequin-hero-walk-{name}.gif",
                 save_all=True, append_images=imgs[1:], duration=150, loop=0)

imgs = []
for f in range(4):
    canvas = Image.new("RGBA", (CELL * 2, CELL * 2), BG)
    for i, name in enumerate(names):
        canvas.alpha_composite(cells[name][f], ((i % 2) * CELL, (i // 2) * CELL))
    imgs.append(canvas.convert("RGB"))
imgs[0].save(f"{OUT}/animation/mannequin-hero-walk-all.gif",
             save_all=True, append_images=imgs[1:], duration=150, loop=0)
print("saved mannequin hero sheet + animations")

# --- North fix (2026-12-14): original North frames repeat same raised leg
# (f1 and f3 both left leg raised), so gait limps. Rebuild North as
# N1, N2, mirror(N1), mirror(N2) for true left/right alternation,
# using only Arjuna's exact sprites. Other rows unchanged.
north = [rows[2][0], rows[2][1],
         rows[2][0].transpose(Image.FLIP_LEFT_RIGHT),
         rows[2][1].transpose(Image.FLIP_LEFT_RIGHT)]
sheet2 = Image.new("RGBA", (CELL * 4, CELL * 4), (0, 0, 0, 0))
cells2 = {}
all_rows = [rows[0], rows[1], north, rows[3]]
for r, name in enumerate(names):
    cells2[name] = []
    for c, spr in enumerate(all_rows[r]):
        w = max(1, round(spr.width * H / spr.height))
        resized = spr.resize((w, H), Image.NEAREST)
        axis = head_axis(spr) * H / spr.height
        cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
        cell.alpha_composite(resized, (round(CELL / 2 - axis), BASE - H))
        cells2[name].append(cell)
        sheet2.alpha_composite(cell, (c * CELL, r * CELL))
sheet2.save(f"{OUT}/mannequin-hero-walk-4x4-transparent.png")
white2 = Image.new("RGBA", sheet2.size, (255, 255, 255, 255))
white2.alpha_composite(sheet2)
white2.convert("RGB").save(f"{OUT}/mannequin-hero-walk-4x4.png")
for name in names:
    imgs = []
    for f in range(4):
        bg = Image.new("RGBA", (CELL, CELL), BG)
        bg.alpha_composite(cells2[name][f])
        imgs.append(bg.convert("RGB"))
    imgs[0].save(f"{OUT}/animation/mannequin-hero-walk-{name}.gif",
                 save_all=True, append_images=imgs[1:], duration=150, loop=0)
imgs = []
for f in range(4):
    canvas = Image.new("RGBA", (CELL * 2, CELL * 2), BG)
    for i, name in enumerate(names):
        canvas.alpha_composite(cells2[name][f], ((i % 2) * CELL, (i // 2) * CELL))
    imgs.append(canvas.convert("RGB"))
imgs[0].save(f"{OUT}/animation/mannequin-hero-walk-all.gif",
             save_all=True, append_images=imgs[1:], duration=150, loop=0)
print("north fixed: N1 N2 mirror(N1) mirror(N2)")
