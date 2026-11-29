#!/usr/bin/python3
"""Before / after crops for docs/omni-death-shots (docs/handoff-omni-deaths.md):

  healer-rim-before-after.png   healer-death frame 2 (src 12): the lantern, 4x, over grass and over
                                dark ground; left = the sheet at <base> (pink rim), right = now
  burrower-blend.png            the kill transition of the burrower at game scale (walk sheet px scale
                                x 0.45): top = hard cut (walk frame, then death frame 0), bottom = the
                                renderer's crossfade (deathBlendAlphas, 0.18 s) at the 60 fps frames
usage: python3 qa/deathfxcompare.py [base=5b4425a2]
"""
import io, json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ANIM = ROOT / 'public/art2d/anim'
OUT = ROOT / 'docs/omni-death-shots'
base = sys.argv[1] if len(sys.argv) > 1 else '5b4425a2'
GRASS, DIRT = (86, 122, 64), (92, 70, 48)


def cell(img, meta, k):
    fw, fh, cols = meta['frameW'], meta['frameH'], meta.get('cols', 8)
    return img.crop(((k % cols) * fw, (k // cols) * fh, (k % cols + 1) * fw, (k // cols + 1) * fh))


def on(bg, im):
    return Image.alpha_composite(Image.new('RGBA', im.size, bg + (255,)), im).convert('RGB')


# 1) healer rim
meta = json.loads((ANIM / 'healer-death.json').read_text())
old = Image.open(io.BytesIO(subprocess.run(['git', 'show', f'{base}:public/art2d/anim/healer-death.webp'], cwd=ROOT,
                                           capture_output=True, check=True).stdout)).convert('RGBA')
new = Image.open(ANIM / 'healer-death.webp').convert('RGBA')
box = (222, 52, 304, 142)
tiles = []
for im in (old, new):
    c = cell(im, meta, 2).crop(box)
    col = Image.new('RGB', (c.width * 4, c.height * 8 + 6), (0, 0, 0))
    col.paste(on(GRASS, c).resize((c.width * 4, c.height * 4), Image.NEAREST), (0, 0))
    col.paste(on(DIRT, c).resize((c.width * 4, c.height * 4), Image.NEAREST), (0, c.height * 4 + 6))
    tiles.append(col)
W = tiles[0].width
sheet = Image.new('RGB', (W * 2 + 10, tiles[0].height + 20), (0, 0, 0))
d = ImageDraw.Draw(sheet)
for i, (t, label) in enumerate(zip(tiles, (f'before ({base})', 'after (despilled)'))):
    sheet.paste(t, (i * (W + 10), 20))
    d.text((i * (W + 10) + 4, 4), f'healer-death frame 2 (src 12) - {label}', fill=(255, 230, 120))
sheet.save(OUT / 'healer-rim-before-after.png')

# 2) burrower transition
man = json.loads((ROOT / 'public/art2d/manifest.json').read_text())['enemies']['burrower']
wmeta = json.loads((ROOT / 'public/art2d' / man['sheet']['down']).read_text())
walk = cell(Image.open(ANIM / wmeta.get('image', 'burrower-walk-down.webp')).convert('RGBA'), wmeta, 0)
dmeta = json.loads((ANIM / 'burrower-death.json').read_text())
dimg = Image.open(ANIM / 'burrower-death.webp').convert('RGBA')
d0, d1 = cell(dimg, dmeta, 0), cell(dimg, dmeta, 1)
S = 0.45  # ~ game scale at 1280 x 800
CW, CH = 220, 170
FEET = (CW // 2, CH - 20)


def place(canvas, im, anchor, alpha):
    im = im.resize((round(im.width * S), round(im.height * S)), Image.LANCZOS)
    if alpha < 1:
        a = im.getchannel('A').point(lambda v: int(v * alpha))
        im.putalpha(a)
    x = round(FEET[0] - anchor[0] * S)
    y = round(FEET[1] - anchor[1] * S)
    layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    layer.paste(im, (x, y))
    return Image.alpha_composite(canvas, layer)


wa = wmeta.get('anchor', [wmeta['frameW'] / 2, wmeta['frameH']])
da = dmeta['anchor']
blend = man.get('deathBlend', 0.12)


def frame(walk_a, death_a, death_img=d0):
    c = Image.new('RGBA', (CW, CH), GRASS + (255,))
    if walk_a > 0:
        c = place(c, walk, wa, walk_a)
    if death_a > 0:
        c = place(c, death_img, da, death_a)
    return c.convert('RGB')


before = [('walk', frame(1, 0)), ('kill: death f0', frame(0, 1)), ('death f0', frame(0, 1)), ('f1', frame(0, 1, d1))]
after = []
for t in (0, 1 / 60, 3 / 60, 5 / 60, 7 / 60, 9 / 60, 11 / 60):
    k = min(1, t / blend)
    after.append((f't={t:.3f}s', frame(1 - k, k * (2 - k), d0 if t < 1 / 12 else d1)))
cols = max(len(before), len(after))
img = Image.new('RGB', (cols * (CW + 4), 2 * (CH + 18) + 4), (0, 0, 0))
d = ImageDraw.Draw(img)
for r, (row, title) in enumerate(((before, 'hard cut (before)'), (after, f'crossfade {blend} s (after)'))):
    for i, (lab, im) in enumerate(row):
        x, y = i * (CW + 4), r * (CH + 18 + 4)
        img.paste(im, (x, y + 18))
        d.text((x + 3, y + 3), (title + ': ' if i == 0 else '') + lab, fill=(255, 230, 120))
img.save(OUT / 'burrower-blend.png')
print('wrote', OUT / 'healer-rim-before-after.png', OUT / 'burrower-blend.png')
