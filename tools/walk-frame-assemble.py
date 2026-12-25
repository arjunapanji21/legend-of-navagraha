#!/usr/bin/env python3
"""Assemble normalized walk frames into 256 cells (baseline 216, height 212).

Usage:
  walk-frame-assemble.py cell normalized.png f1-cell.png
  walk-frame-assemble.py strip-gif outdir f1-cell.png f2-cell.png f3-cell.png f4-cell.png
Flood-fill keys the background connected to the image border (exact corner
color after palette normalization), crops to sprite, scales to height 212
NEAREST, centers horizontally, bottom at y=216.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage


def key_background(im):
    a = np.array(im.convert("RGBA"))
    bg = a[0, 0, :3].astype(int)
    near = np.abs(a[:, :, :3].astype(int) - bg).max(axis=2) <= 12
    labels, _ = ndimage.label(near)
    border = np.unique(np.concatenate(
        [labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]]))
    border = border[border != 0]
    a[np.isin(labels, border), 3] = 0
    return Image.fromarray(a)


def make_cell(src, dst):
    im = key_background(Image.open(src))
    bbox = im.getbbox()
    if not bbox:
        raise SystemExit(f"empty after keying: {src}")
    sprite = im.crop(bbox)
    scale = 212 / sprite.height
    sprite = sprite.resize((max(1, round(sprite.width * scale)), 212), Image.NEAREST)
    cell = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    cell.alpha_composite(sprite, ((256 - sprite.width) // 2, 216 - 212))
    cell.save(dst)
    print(dst, "sprite", sprite.size, "bbox", cell.getbbox())


def strip_gif(outdir, cells):
    ims = [Image.open(c).convert("RGBA") for c in cells]
    strip = Image.new("RGBA", (1024, 256), (255, 255, 255, 255))
    for i, im in enumerate(ims):
        strip.alpha_composite(im, (i * 256, 0))
    strip.convert("RGB").save(f"{outdir}/strip.png")
    frames = []
    for im in ims:
        bg = Image.new("RGBA", (256, 256), (255, 255, 255, 255))
        bg.alpha_composite(im)
        frames.append(bg.convert("P", palette=Image.ADAPTIVE, colors=128))
    frames[0].save(f"{outdir}/walk.gif", save_all=True, append_images=frames[1:],
                   duration=120, loop=0)
    print(f"{outdir}/strip.png + walk.gif")


if __name__ == "__main__":
    if sys.argv[1] == "cell":
        make_cell(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "strip-gif":
        strip_gif(sys.argv[2], sys.argv[3:7])
    else:
        raise SystemExit(__doc__)
