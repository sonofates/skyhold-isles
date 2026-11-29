#!/usr/bin/python3
"""GIF of the death clips with their particle FX, from qa/deathfx.mjs crops (game scale, 0.1 s steps).

usage: python3 qa/deathfxgif.py [frames_dir=/tmp/deathfx-qa] [quality=high]
Writes docs/omni-death-shots/deathfx-<quality>.gif (only the high one is kept in git) (healer, carrier, runner, burrower side by side)
and deathfx-<quality>-strip.jpg (every step of every clip, one row per foe).
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

src = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/deathfx-qa')
quality = sys.argv[2] if len(sys.argv) > 2 else 'high'
types = ['healer', 'carrier', 'runner', 'burrower']
out = Path('docs/omni-death-shots')
# the 300 x 300 QA crops have the feet at (150, 230); keep a 220 x 240 window round the foe (game scale)
CROP = (40, 20, 260, 260)


def load(p):
    return Image.open(p).convert('RGB').crop(CROP)


rows = {t: sorted((src / quality).glob(f'{t}-*.png')) for t in types}
types = [t for t in types if rows[t]]
n = min(len(rows[t]) for t in types)
w, h = CROP[2] - CROP[0], CROP[3] - CROP[1]
frames = []
for k in range(n):
    f = Image.new('RGB', (w * len(types), h + 18), (20, 20, 20))
    d = ImageDraw.Draw(f)
    for i, t in enumerate(types):
        f.paste(load(rows[t][k]), (i * w, 18))
        d.text((i * w + 4, 3), f'{t} t={k * 0.1:.1f}s {quality}', fill=(255, 230, 120))
    frames.append(f)
# hold the first and last frame a little
dur = [600] + [100] * (n - 2) + [900]
frames[0].save(out / f'deathfx-{quality}.gif', save_all=True, append_images=frames[1:], duration=dur, loop=0, optimize=True)
s = 0.6
tw, th = int(w * s), int(h * s)
strip = Image.new('RGB', (tw * n, th * len(types)), (20, 20, 20))
for r, t in enumerate(types):
    for k in range(n):
        strip.paste(load(rows[t][k]).resize((tw, th)), (k * tw, r * th))
strip.save(out / f'deathfx-{quality}-strip.jpg', quality=82)
print('wrote', out / f'deathfx-{quality}.gif', n, 'frames')
