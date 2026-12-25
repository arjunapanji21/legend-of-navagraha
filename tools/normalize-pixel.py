#!/usr/bin/env python3
"""Normalisasi pixel art Legend of Navagraha.

Pipeline (dari studi video Nano Banana, LEARNED-PIXEL-ART-TUTORIAL.md):
hasil generate bukan pixel art sungguhan -> kunci palette tetap + pulihkan
grid native: per kotak grid abaikan tepi, median pixel tengah, kuantisasi
ke warna palette terdekat, upscale integer NEAREST.

Contoh:
  # ekstrak palette terkunci dari sheet idle pria+wanita
  normalize-pixel.py palette --colors 48 --out character/palette-navagraha.json \
      character/mannequin-hero-idle-8d-transparent.png \
      character/mannequin-hero-idle-female-8d-transparent.png
  # normalisasi satu frame/sheet hasil generate berikutnya
  normalize-pixel.py normalize --palette character/palette-navagraha.json \
      --grid 3 frame-mentah.png frame-normal.png
  # deteksi ukuran kotak pixel native sebuah gambar
  normalize-pixel.py detect-grid character/mannequin-hero-idle-8d-transparent.png
"""
import argparse, json, sys
import numpy as np
from PIL import Image


def load_rgba(path):
    return np.array(Image.open(path).convert("RGBA"))


def extract_palette(paths, colors):
    """Palette dari pixel opak (alpha>=200) semua gambar, median-cut."""
    samples = []
    rng = np.random.default_rng(42)
    for p in paths:
        a = load_rgba(p)
        px = a[a[:, :, 3] >= 200][:, :3]
        if len(px) > 120_000:
            px = px[rng.choice(len(px), 120_000, replace=False)]
        samples.append(px)
    px = np.vstack(samples)
    strip = Image.fromarray(px.reshape(1, -1, 3).astype(np.uint8))
    # median-cut 256 dulu, lalu pilih `colors` yang paling menyebar
    # (farthest-point berbobot frekuensi) agar tidak habis untuk duplikat
    # nyaris sama di warna dominan (kulit) dan warna minor (outline,
    # pakaian abu) tetap terwakili.
    q = strip.quantize(colors=256, method=Image.MEDIANCUT)
    cand = np.array(q.getpalette()[: 256 * 3]).reshape(256, 3).astype(float)
    counts = np.bincount(np.array(q).ravel(), minlength=256).astype(float)
    keep = counts > 0
    cand, counts = cand[keep], counts[keep]
    sel = [int(np.argmax(counts))]
    dmin = ((cand - cand[sel[0]]) ** 2).sum(1)
    while len(sel) < colors:
        score = np.sqrt(counts) * np.sqrt(dmin)
        score[sel] = -1
        nxt = int(np.argmax(score))
        sel.append(nxt)
        dmin = np.minimum(dmin, ((cand - cand[nxt]) ** 2).sum(1))
    pal = cand[sel].astype(np.uint8)
    # urutkan gelap -> terang agar swatch enak dibaca
    order = np.argsort(pal @ np.array([0.299, 0.587, 0.114]))
    return pal[order]


def save_palette(pal, out_json):
    hexes = ["#%02x%02x%02x" % tuple(c) for c in pal]
    with open(out_json, "w") as f:
        json.dump({"colors": hexes}, f, indent=1)
    gpl = out_json.rsplit(".", 1)[0] + ".gpl"
    with open(gpl, "w") as f:
        f.write("GIMP Palette\nName: Navagraha locked\nColumns: 8\n#\n")
        for c, h in zip(pal, hexes):
            f.write(f"{c[0]:3d} {c[1]:3d} {c[2]:3d}\t{h}\n")
    return hexes, gpl


def load_palette(path):
    with open(path) as f:
        hexes = json.load(f)["colors"]
    return np.array([[int(h[i:i+2], 16) for i in (1, 3, 5)] for h in hexes],
                    dtype=np.float64)


def normalize(a, pal, grid):
    """a: RGBA uint8. Per kotak grid: median pixel tengah (tepi diabaikan),
    alpha median > 128 = opak, warna -> palette terdekat. Upscale integer."""
    h, w = a.shape[:2]
    ph, pw = (-h) % grid, (-w) % grid
    if ph or pw:
        a = np.pad(a, ((0, ph), (0, pw), (0, 0)))
    H, W = a.shape[:2]
    blocks = a.reshape(H // grid, grid, W // grid, grid, 4)
    # abaikan tepi kotak bila grid >= 3 (pixel tengah saja)
    inner = blocks[:, 1:-1, :, 1:-1, :] if grid >= 3 else blocks
    inner = inner.transpose(0, 2, 1, 3, 4)  # (blokY, blokX, dy, dx, rgba)
    med = np.median(inner.reshape(H // grid, W // grid, -1, 4), axis=2)
    alpha = (med[:, :, 3] > 128).astype(np.uint8) * 255
    rgb = np.clip(med[:, :, :3], 0, 255).astype(np.uint8)
    # warna palette terdekat via PIL quantize (tanpa dither)
    pal_img = Image.new("P", (1, 1))
    flat = pal.astype(np.uint8).ravel().tolist()
    flat += flat[-3:] * (256 - len(pal))  # sisa slot = warna terakhir
    pal_img.putpalette(flat)
    q = Image.fromarray(rgb).quantize(palette=pal_img, dither=Image.NONE)
    small = pal[np.minimum(np.array(q), len(pal) - 1)].astype(np.uint8)
    out_small = np.dstack([small, alpha])
    out = np.repeat(np.repeat(out_small, grid, axis=0), grid, axis=1)
    return out[:h, :w]


def detect_grid(a, max_grid=12):
    """Skor tiap ukuran kotak: seberapa seragam isi kotak (pixel asli = kotak
    seragam, batas kotak = lompatan warna). Skor = variansi dalam kotak /
    variansi total; makin kecil makin cocok. Hanya pixel opak."""
    gray = a[:, :, :3].astype(np.float64).mean(2)
    mask = a[:, :, 3] > 128
    scores = {}
    for g in range(2, max_grid + 1):
        h, w = (gray.shape[0] // g) * g, (gray.shape[1] // g) * g
        blocks = gray[:h, :w].reshape(h // g, g, w // g, g)
        m = mask[:h, :w].reshape(h // g, g, w // g, g)
        full = m.all(axis=(1, 3))
        if full.sum() < 50:
            continue
        var_in = blocks.var(axis=(1, 3))[full].mean()
        scores[g] = float(var_in)
    return scores


def unique_colors(a):
    px = a[a[:, :, 3] > 10][:, :3]
    return len(np.unique(px.reshape(-1, 3), axis=0))


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("palette", help="ekstrak palette terkunci")
    p.add_argument("images", nargs="+")
    p.add_argument("--colors", type=int, default=48)
    p.add_argument("--out", required=True)

    p = sub.add_parser("normalize", help="normalisasi gambar ke palette+grid")
    p.add_argument("input"); p.add_argument("output")
    p.add_argument("--palette", required=True)
    p.add_argument("--grid", type=int, default=3)

    p = sub.add_parser("detect-grid", help="deteksi ukuran kotak pixel native")
    p.add_argument("image")

    args = ap.parse_args()
    if args.cmd == "palette":
        pal = extract_palette(args.images, args.colors)
        hexes, gpl = save_palette(pal, args.out)
        print(f"palette {len(hexes)} warna -> {args.out} + {gpl}")
        print(" ".join(hexes))
    elif args.cmd == "normalize":
        a = load_rgba(args.input)
        out = normalize(a, load_palette(args.palette), args.grid)
        Image.fromarray(out).save(args.output)
        print(f"{args.input} -> {args.output} grid={args.grid} "
              f"warna unik {unique_colors(a)} -> {unique_colors(out)}")
    elif args.cmd == "detect-grid":
        scores = detect_grid(load_rgba(args.image))
        for g, s in sorted(scores.items(), key=lambda kv: kv[1]):
            print(f"grid {g}: variansi dalam kotak {s:.1f}")


if __name__ == "__main__":
    main()
