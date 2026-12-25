#!/usr/bin/env python3
"""Build mannequin idle sheets (male + female, 8 directions x 4) from Arjuna's
turnaround idle sheets (8 directions, 2 rows x 4: S/SE/E/NE, N/NW/W/SW).

All 8 direction sprites are extracted EXACTLY as supplied (both feet planted,
original pixel-art feet -- NO feet redraw; Arjuna 2026-12-15 rejected the
redrawn feet as "sangat jelek" and supplied these sheets). White-key with
white un-blending so no light fringe survives, scaled to sprite height
212px in a 256 cell, baseline y=216, anchor (0.5, 0.85), hard alpha.

Idle motion (programmatic, on top of the exact standing sprite):
  - breathing: head/shoulders/chest rise up to 3px, tapering to zero at
    the waist so shorts, legs, feet and baseline never move;
  - chest widens ~1.2% at full inhale (nearest-neighbour);
  - blink on frame 2 for face-visible directions S/SE/E/SW/W (eye boxes
    auto-detected per sprite); NE/N/NW show the back of the head, no blink.
Frames: breath [0, 0.6, 1.0, 0.35] -> smooth loop ~2.2s/cycle.
Outputs: idle sheets (white + transparent), per-direction GIFs, feet QC.
"""
import math
import pathlib

from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
CELL = 256
BASELINE = 216
SPRITE_H = 212
BREATH = [0.0, 0.6, 1.0, 0.35]
# Row order = client direction indices 0..7 (S/SE/E/NE/N/NW/W/SW);
# turnaround layout is 4x2: top S/SE/E/NE, bottom N/NW/W/SW.
TURN_CELLS = [(0, 0), (1, 0), (2, 0), (3, 0), (0, 1), (1, 1), (2, 1), (3, 1)]
NAMES = ["south", "southeast", "east", "northeast",
         "north", "northwest", "west", "southwest"]
BLINK_ROWS = {0, 1, 2, 6, 7}  # S/SE/E/W/SW: face (partly) visible
SKIN = (250, 205, 165, 255)
LID = (90, 45, 40, 255)


def white_key(cell):
    """White background -> transparency, un-blending white from edge pixels
    so no pale fringe remains; alpha hardened for crisp pixel edges."""
    rgba = cell.convert("RGBA")
    px = rgba.load()
    for yy in range(rgba.height):
        for xx in range(rgba.width):
            r, g, b, _ = px[xx, yy]
            a = max(0.0, min(1.0, (248 - min(r, g, b)) / 40.0))
            if a <= 0.45:
                px[xx, yy] = (0, 0, 0, 0)
            else:
                # un-blend: fg = (c - (1-a)*255) / a
                fr = max(0, min(255, round((r - (1 - a) * 255) / a)))
                fg = max(0, min(255, round((g - (1 - a) * 255) / a)))
                fb = max(0, min(255, round((b - (1 - a) * 255) / a)))
                px[xx, yy] = (fr, fg, fb, 255)
    return rgba


def extract_base(source, row):
    turn = Image.open(source).convert("RGB")
    cw, ch = turn.width // 4, turn.height // 2
    cx, cy = TURN_CELLS[row]
    cell = turn.crop((cx * cw, cy * ch, (cx + 1) * cw, (cy + 1) * ch))
    rgba = white_key(cell)
    rgba = rgba.crop(rgba.getchannel("A").getbbox())
    w = round(rgba.width * SPRITE_H / rgba.height)
    rgba = rgba.resize((w, SPRITE_H), Image.LANCZOS)
    rgba.putalpha(rgba.getchannel("A").point(lambda v: 255 if v > 110 else 0))
    base = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    base.alpha_composite(rgba, (CELL // 2 - w // 2, BASELINE - SPRITE_H))
    return base


def eye_boxes(base, row):
    """Detect dark eye clusters in the head zone (face-visible rows only)."""
    if row not in BLINK_ROWS:
        return []
    px = base.load()
    pts = [(x, y) for y in range(32, 62) for x in range(90, 170)
           if px[x, y][3] > 200 and max(px[x, y][:3]) < 85]
    if not pts:
        return []
    # cluster by x gaps > 12
    pts.sort()
    clusters, cur = [], [pts[0]]
    for p in pts[1:]:
        if p[0] - cur[-1][0] > 8:
            clusters.append(cur)
            cur = [p]
        else:
            cur.append(p)
    clusters.append(cur)
    boxes = []
    for c in clusters:
        if len(c) < 15:
            continue
        xs = [p[0] for p in c]
        ys = [p[1] for p in c]
        boxes.append((min(xs) - 2, min(ys) - 2, max(xs) + 3, max(ys) + 3))
    return boxes


def weight(y):
    if y <= 80:
        return 1.0
    if y >= 150:
        return 0.0
    t = (y - 80) / 70.0
    return 0.5 * (1.0 + math.cos(math.pi * t))


def idle_frame(base, eyes, breath, blink):
    src = base.load()
    out = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    dst = out.load()
    dy_top = -3.0 * breath
    cx = 128.0
    for y in range(CELL):
        iy = int(round(y - dy_top * weight(y)))
        if iy < 0 or iy >= CELL:
            continue
        widen = 1.0
        if 75 <= y <= 140:
            widen = 1.0 + 0.012 * breath * math.sin(math.pi * (y - 75) / 65.0)
        for x in range(CELL):
            ix = int(round(cx + (x - cx) / widen))
            if 0 <= ix < CELL:
                dst[x, y] = src[ix, iy]
    if blink:
        dy = int(round(dy_top))
        for (x0, y0, x1, y1) in eyes:
            # paint over the whole eye (white + iris) below the brow, then
            # a short closed-lid line
            for yy in range(y0 + 4 + dy, y1 + dy):
                for xx in range(x0 + 2, x1 - 2):
                    if dst[xx, yy][3] > 200:
                        dst[xx, yy] = SKIN
            lid_y = y0 + dy + (y1 - y0) // 2 + 2
            for xx in range(x0 + 3, x1 - 3):
                if dst[xx, lid_y][3] > 200:
                    dst[xx, lid_y] = LID
                    dst[xx, lid_y + 1] = LID
    return out


def build(gender, source_name, out_stem, gif_prefix):
    source = HERE / source_name
    sheet = Image.new("RGBA", (CELL * 4, CELL * 8), (0, 0, 0, 0))
    qc = Image.new("RGBA", (CELL * 8, 172), (90, 122, 74, 255))
    for row in range(8):
        base = extract_base(source, row)
        eyes = eye_boxes(base, row)
        print(gender, NAMES[row], "bbox", base.getchannel("A").getbbox(),
              "eyes", eyes)
        frames = []
        for i, b in enumerate(BREATH):
            f = idle_frame(base, eyes, b, blink=(i == 2))
            sheet.alpha_composite(f, (i * CELL, row * CELL))
            frames.append(f)
        gif_frames = []
        for f in frames:
            bg = Image.new("RGBA", (512, 512), (238, 242, 230, 255))
            bg.alpha_composite(f.resize((512, 512), Image.NEAREST))
            gif_frames.append(bg.convert("RGB"))
        out_gif = (HERE / "animation" / "per-direction"
                   / f"{gif_prefix}-{NAMES[row]}.gif")
        out_gif.parent.mkdir(parents=True, exist_ok=True)
        gif_frames[0].save(out_gif, save_all=True,
                           append_images=gif_frames[1:], duration=550, loop=0)
        # feet QC: lower body over ground line + shadow
        crop = frames[0].crop((64, 130, 192, 216)).resize((256, 172),
                                                           Image.NEAREST)
        qc.alpha_composite(crop, (row * CELL, 0))
    sheet.save(HERE / f"{out_stem}-transparent.png")
    white = Image.new("RGBA", sheet.size, (255, 255, 255, 255))
    white.alpha_composite(sheet)
    white.convert("RGB").save(HERE / f"{out_stem}.png")
    d = ImageDraw.Draw(qc)
    d.line([(0, 171), (qc.width, 171)], fill=(240, 240, 220, 255))
    qc.convert("RGB").save(HERE / "animation" / f"idle-feet-qc-{gender}.png")
    print(out_stem + "-transparent.png", sheet.size)


def main():
    build("male", "mannequin-idle-source-male.jpg",
          "mannequin-hero-idle-8d", "idle")
    build("female", "mannequin-idle-source-female.jpg",
          "mannequin-hero-idle-female-8d", "idle-female")


if __name__ == "__main__":
    main()
