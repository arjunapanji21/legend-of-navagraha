"""Rakit sheet v2: pose dari strip figur balok, desain dari sheet-v2.
Urutan sheet: kontak(06) -> passing(12) -> kontak sebaliknya(18) -> passing sebaliknya(00)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_sheet2d import remove_bg  # reuse flood-fill
from PIL import Image

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/sheet-2d-motion')
SRC = [
    'gen/media-generation-fix2d-06-contact-0-f87f7cbd-3ed9-43ef-8d53-379bd3bdb289.png',
    'gen/media-generation-fix2d-12-passing-0-4e6e55b8-9586-4d81-9c3a-4a474f67a923.png',
    'gen/media-generation-fix2d-18-contact-0-b8994fd2-6f55-46fb-80f1-92aa517013ea.png',
    'gen/media-generation-fix2d-00-passing-0-a0c25d20-db16-49a9-ac29-f28b612845e4.png',
]
OUTD = os.path.join(BASE, 'frames-v2')
os.makedirs(OUTD, exist_ok=True)

frames = []
for i, rel in enumerate(SRC):
    cut = remove_bg(Image.open(os.path.join(BASE, rel)))
    cut = cut.crop(cut.getbbox())
    s = 640 / cut.height
    cut = cut.resize((round(cut.width * s), 640), Image.LANCZOS)
    canvas = Image.new('RGBA', (560, 760), (0, 0, 0, 0))
    canvas.paste(cut, ((560 - cut.width) // 2, 60), cut)
    canvas.save(os.path.join(OUTD, f'e-{i}.png'))
    frames.append(canvas)
    print('frame', i, 'ok', cut.size)

strip = Image.new('RGBA', (560 * 4, 760), (43, 40, 36, 255))
for j, fr in enumerate(frames): strip.paste(fr, (560 * j, 0), fr)
strip.convert('RGB').save(os.path.join(BASE, 'sheet-e-4step-2d-v2.jpg'), quality=90)
bgc = Image.new('RGBA', (560, 760), (43, 40, 36, 255))
gif_frames = []
for fr in frames:
    t = bgc.copy(); t.paste(fr, (0, 0), fr); gif_frames.append(t.convert('RGB'))
gif_frames[0].save(os.path.join(BASE, 'qc-4step-2d-e-v2.gif'), save_all=True, append_images=gif_frames[1:], duration=170, loop=0)
print('SHEET V2 SELESAI')
