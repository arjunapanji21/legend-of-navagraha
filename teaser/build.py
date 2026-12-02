import json, math, random, subprocess, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

T = os.path.expanduser('~/workspace/game-mmorpg-turnbase/teaser')
A = T + '/assets'; W = T + '/work'
random.seed(42)
Wpx, Hpx = 1080, 1920

# ---------- 1) Aset gambar (PIL) ----------
def starfield(path, hero_star=True):
    img = Image.new('RGB', (Wpx, Hpx), (5, 8, 20))
    px = img.load()
    for y in range(Hpx):
        t = y / Hpx
        r = int(5 + 8 * t); g = int(8 + 10 * t); b = int(20 + 22 * t)
        for x in range(0, Wpx, 8):
            for xx in range(x, min(x + 8, Wpx)): px[xx, y] = (r, g, b)
    small = Image.new('RGB', (135, 240), (0, 0, 0))
    sd = ImageDraw.Draw(small)
    sd.ellipse([5, 15, 85, 95], fill=(16, 62, 84))
    sd.ellipse([62, 108, 140, 185], fill=(66, 46, 12))
    sd.ellipse([16, 165, 95, 245], fill=(38, 18, 68))
    neb = small.resize((Wpx, Hpx), Image.BICUBIC).filter(ImageFilter.GaussianBlur(60))
    img = Image.blend(img, neb, 0.42)
    d = ImageDraw.Draw(img, 'RGBA')
    for _ in range(520):
        x, y = random.uniform(0, Wpx), random.uniform(0, Hpx)
        r = random.choice([1, 1, 1, 2, 2, 3])
        a = random.randint(70, 235)
        warm = random.random() < 0.25
        col = (255, 230, 190, a) if warm else (215, 232, 255, a)
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)
    if hero_star:
        cx, cy = int(Wpx * 0.68), int(Hpx * 0.27)
        for rr, aa in [(90, 26), (55, 48), (28, 90), (12, 160)]:
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(160, 210, 255, aa))
        d.line([cx - 150, cy, cx + 150, cy], fill=(190, 225, 255, 110), width=3)
        d.line([cx, cy - 150, cx, cy + 150], fill=(190, 225, 255, 110), width=3)
        d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=(255, 255, 255, 255))
    img.save(path)

starfield(A + '/stars.png')
starfield(A + '/stars-plain.png', hero_star=False)

# Hero di kanvas kertas
hero = Image.open(os.path.expanduser('~/workspace/suikoden-hero/media-generation-hero-original-concept-0-da9242ab-97e1-454e-8c69-06b537f63424.webp')).convert('RGB')
canvas = Image.new('RGB', (Wpx, Hpx), (246, 242, 233))
hh = 1560; hw = int(hero.width * hh / hero.height)
hero_r = hero.resize((hw, hh))
canvas.paste(hero_r, ((Wpx - hw) // 2, 210))
canvas.save(A + '/hero.png')

# Bingkai potret untuk tangkapan lanskap (latar blur + gambar utuh)
def framed(src, path):
    im = Image.open(src).convert('RGB')
    bg = ImageOps.fit(im, (Wpx, Hpx)).filter(ImageFilter.GaussianBlur(46))
    bg = ImageEnhancerDim(bg)
    fg = im.copy(); fg.thumbnail((Wpx, Wpx))
    bg.paste(fg, (0, (Hpx - fg.height) // 2))
    bg.save(path)

def ImageEnhancerDim(im):
    from PIL import ImageEnhance
    return ImageEnhance.Brightness(im).enhance(0.55)

framed(os.path.expanduser('~/workspace/game-mmorpg-turnbase/phase1/captures/04-battle.png'), A + '/battle.png')
framed(os.path.expanduser('~/workspace/game-mmorpg-turnbase/phase1/captures/03e-koin-dekat.png'), A + '/monster.png')
Image.open(os.path.expanduser('~/workspace/game-mmorpg-turnbase/phase1/client/assets/field.webp')).convert('RGB').save(A + '/field.png')
Image.open(os.path.expanduser('~/workspace/game-mmorpg-turnbase/phase1/client/assets/town2.webp')).convert('RGB').save(A + '/town.png')

# Kartu judul (end card) dirender penuh di PIL
def text_glow(base, xy, text, font, fill, glow_col, blur=14, anchor='mm', spacing=0):
    ov = Image.new('RGBA', base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    if spacing:
        x, y = xy; total = sum(d.textlength(ch, font=font) + spacing for ch in text) - spacing
        cx = x - total / 2
        for ch in text:
            d.text((cx, y), ch, font=font, fill=glow_col, anchor='lm')
            cx += d.textlength(ch, font=font) + spacing
        base.alpha_composite(ov.filter(ImageFilter.GaussianBlur(blur))) if base.mode == 'RGBA' else None
        ov2 = Image.new('RGBA', base.size, (0, 0, 0, 0)); d2 = ImageDraw.Draw(ov2)
        cx = x - total / 2
        for ch in text:
            d2.text((cx, y), ch, font=font, fill=fill, anchor='lm')
            cx += d2.textlength(ch, font=font) + spacing
        return ov2
    d.text(xy, text, font=font, fill=glow_col, anchor=anchor)
    return ov

end = Image.open(A + '/stars-plain.png').convert('RGBA')
serif = '/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf'
serifb = '/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf'
sansb = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf'
f_small = ImageFont.truetype(serif, 62)
f_title = ImageFont.truetype(serifb, 126)
f_tag = ImageFont.truetype(serif, 47)
f_soon = ImageFont.truetype(sansb, 42)
layers = []
layers.append(text_glow(end, (Wpx // 2, 700), 'L E G E N D   O F', f_small, (235, 240, 255, 255), (140, 180, 255, 160)))
layers.append(text_glow(end, (Wpx // 2, 850), 'NAVAGRAHA', f_title, (255, 205, 92, 255), (255, 160, 40, 170), blur=20))
d = ImageDraw.Draw(end)
d.line([Wpx // 2 - 260, 985, Wpx // 2 + 260, 985], fill=(255, 205, 92, 220), width=3)
for L in layers: end.alpha_composite(L)
d = ImageDraw.Draw(end)
d.text((Wpx // 2, 1075), 'Takdirnya tidak tertulis di bintang.', font=f_tag, fill=(215, 226, 250, 255), anchor='mm')
layers2 = text_glow(end, (Wpx // 2, 1560), 'SEGERA HADIR', f_soon, (170, 235, 255, 255), (60, 160, 220, 150), spacing=10)
end.alpha_composite(layers2)
end.convert('RGB').save(A + '/endcard.png')
print('aset PIL selesai')

# ---------- 2) Pemetaan kata naskah <-> waktu Whisper ----------
words = json.load(open(W + '/words.json'))
SCRIPT = [
    ('Dahulu,', 'S1'), ('sembilan', 'S1'), ('bintang', 'S1'), ('menjaga', 'S1'), ('dunia.', 'S1'),
    ('Lalu', 'S2'), ('Gerhana', 'S2'), ('Besar', 'S2'), ('datang,', 'S2'), ('dan', 'S2'), ('mencerai-beraikan', 'S2'), ('cahaya', 'S2'), ('mereka.', 'S2'),
    ('Kini', 'S3'), ('monster', 'S3'), ('bangkit', 'S3'), ('dari', 'S3'), ('kawah', 'S3'), ('jatuhnya', 'S3'), ('bintang,', 'S3'), ('dan', 'S3'), ('para', 'S3'), ('dewa', 'S3'), ('tak', 'S3'), ('mampu', 'S3'), ('lagi', 'S3'), ('membaca', 'S3'), ('masa', 'S3'), ('depan.', 'S3'),
    ('Kecuali', 'S4'), ('satu', 'S4'), ('orang', 'S4'), ('yang', 'S4'), ('takdirnya', 'S4'), ('tidak', 'S4'), ('tertulis', 'S4'), ('di', 'S4'), ('bintang.', 'S4'),
    ('Kumpulkan', 'S5'), ('pasukanmu.', 'S5'),
    ('Bangun', 'S6'), ('formasi', 'S6'), ('terbaikmu.', 'S6'),
    ('Bergurulah', 'S7'), ('pada', 'S7'), ('satu', 'S7'), ('Graha,', 'S7'), ('dan', 'S7'), ('rebut', 'S7'), ('kembali', 'S7'), ('langit.', 'S7'),
    ('Legend', 'S8'), ('of', 'S8'), ('Navagraha.', 'S8'),
    ('Segera', 'S9'), ('hadir.', 'S9'),
]
assert len(SCRIPT) == 56 and len(words) == 56, (len(SCRIPT), len(words))
timed = []
wi = 0
skip = False
for text, sent in SCRIPT:
    if skip:
        skip = False
        continue
    if text == 'mencerai-beraikan':
        timed.append({'t': text, 'sent': sent, 's': words[wi]['s'], 'e': words[wi + 1]['e']}); wi += 2
    elif text == 'di':
        s0, e0 = words[wi]['s'], words[wi]['e']; wi += 1
        mid_e = s0 + (e0 - s0) * 0.35
        timed.append({'t': 'di', 'sent': sent, 's': s0, 'e': mid_e})
        timed.append({'t': 'bintang.', 'sent': sent, 's': mid_e, 'e': e0})
        skip = True
    else:
        timed.append({'t': text, 'sent': sent, 's': words[wi]['s'], 'e': words[wi]['e']}); wi += 1
assert wi == 56, wi
json.dump(timed, open(W + '/timed.json', 'w'), ensure_ascii=False, indent=1)

# Batas kalimat (waktu VO)
sents = {}
for w in timed:
    sents.setdefault(w['sent'], []).append(w)
bounds = {k: (v[0]['s'], v[-1]['e']) for k, v in sents.items()}
VO_OFF = 0.9
def mid(a, b): return (a + b) / 2 + VO_OFF
TOTAL = 39.2
cuts = [
    ('stars',   0.0,                    mid(bounds['S1'][1], bounds['S2'][0])),
    ('eclipse', mid(bounds['S1'][1], bounds['S2'][0]), mid(bounds['S2'][1], bounds['S3'][0])),
    ('monster', mid(bounds['S2'][1], bounds['S3'][0]), mid(bounds['S3'][1], bounds['S4'][0])),
    ('hero',    mid(bounds['S3'][1], bounds['S4'][0]), mid(bounds['S4'][1], bounds['S5'][0])),
    ('battle',  mid(bounds['S4'][1], bounds['S5'][0]), mid(bounds['S6'][1], bounds['S7'][0])),
    ('town',    mid(bounds['S6'][1], bounds['S7'][0]), mid(bounds['S7'][1], bounds['S8'][0])),
    ('endcard', mid(bounds['S7'][1], bounds['S8'][0]), TOTAL),
]
json.dump({'cuts': cuts, 'bounds': {k: [v[0] + VO_OFF, v[1] + VO_OFF] for k, v in bounds.items()}, 'total': TOTAL, 'vo_off': VO_OFF},
          open(W + '/scenes.json', 'w'), indent=1)
print('adegan:', [(c[0], round(c[1], 2), round(c[2], 2)) for c in cuts])

# ---------- 3) Karaoke ASS (frasa <= 4 kata, kata aktif sian) ----------
PHRASES = [
    ['Dahulu,', 'sembilan', 'bintang'], ['menjaga', 'dunia.'],
    ['Lalu', 'Gerhana', 'Besar', 'datang,'], ['dan', 'mencerai-beraikan'], ['cahaya', 'mereka.'],
    ['Kini', 'monster', 'bangkit'], ['dari', 'kawah', 'jatuhnya', 'bintang,'], ['dan', 'para', 'dewa'], ['tak', 'mampu', 'lagi'], ['membaca', 'masa', 'depan.'],
    ['Kecuali', 'satu', 'orang'], ['yang', 'takdirnya', 'tidak'], ['tertulis', 'di', 'bintang.'],
    ['Kumpulkan', 'pasukanmu.'], ['Bangun', 'formasi', 'terbaikmu.'],
    ['Bergurulah', 'pada', 'satu', 'Graha,'], ['dan', 'rebut', 'kembali', 'langit.'],
]
flat = [w for p in PHRASES for w in p]
script_flat = [t for t, _ in SCRIPT if t not in ('Legend', 'of', 'Navagraha.', 'Segera', 'hadir.')]
assert flat == script_flat, [ (a, b) for a, b in zip(flat, script_flat) if a != b ]
by_text = {}
for w in timed: by_text.setdefault(w['t'], []).append(w)
used = {}
def take(text):
    i = used.get(text, 0); used[text] = i + 1
    return by_text[text][i]
def ts(sec):
    h = int(sec // 3600); m = int(sec % 3600 // 60); s = sec % 60
    return f'{h}:{m:02d}:{s:05.2f}'
events = []
for p in PHRASES:
    ws = [take(t) for t in p]
    for i, w in enumerate(ws):
        start = w['s'] + VO_OFF
        end = (ws[i + 1]['s'] if i + 1 < len(ws) else w['e'] + 0.14) + VO_OFF
        parts = []
        for j, t in enumerate(p):
            parts.append('{\\c&HFFE500&}' + t + '{\\c&HFFFFFF&}' if j == i else t)
        events.append(f"Dialogue: 0,{ts(start)},{ts(end)},Karaoke,,0,0,0,,{' '.join(parts)}")
ass = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Karaoke,Noto Sans,56,&HFFFFFF,&HFFFFFF,&H2A1408,&H64000000,-1,0,0,0,100,100,0,0,1,3,1,2,60,60,215,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + '\n'.join(events) + '\n'
open(W + '/karaoke.ass', 'w').write(ass)
print('ASS karaoke:', len(events), 'event')
