"""Docs images for the death clips of the 15 chapter-1/2 foes (after qa/omnideaths.mjs), like
qa/omniunitgif.py:
- docs/omni-death-shots/death.gif: the 15 death clips at 12 fps and 0.6x game scale over a map crop
  from a zoo shot (flyers descend to the ground while the clip plays, as in EnemyLayer.advanceDeaths;
  the flight height is approximate), then the 0.2 s fade;
- docs/omni-death-shots/death-contact.jpg: every frame of each clip at 0.6x game scale on the same ground;
- docs/omni-death-shots/ingame-death-frames.jpg: in-game crop frames of each kill (headless
  SwiftShader screenshots are slow, so a few per clip, labelled with ms after the hit).
usage: python3 qa/omnideathgif.py [/tmp/omnideath-qa]
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

FR = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/omnideath-qa')
OUT = Path('docs/omni-death-shots')
ART = Path('public/art2d')
ANIM = ART / 'anim'
MAN = json.loads((ART / 'manifest.json').read_text())
FOES = [('grunt', 'raider'), ('runner', 'runner'), ('brute', 'brute'), ('flyer', 'kite'), ('healer', 'healer'),
        ('splitter', 'splitter'), ('warden', 'warden'), ('burrower', 'burrower'), ('carrier', 'carrier'), ('blinker', 'blinker'),
        ('golem', 'golem'), ('mite', 'mite'), ('hexer', 'hexer'), ('tempest', 'tempest'), ('boss', 'boss')]
FLYERS = {'kite', 'carrier'}
GAME_PPU = 50  # on-screen px per world unit in the 1280x800 zoo (the 1.2-unit runner is ~60 px)
PX_PER_UNIT = GAME_PPU * 0.6  # docs images at 0.6x game scale (keeps the GIF small)
FLY_LIFT = 2.4  # approx. flight height above the shadow in the zoo, world units


def cells(jpath):
    j = json.loads(jpath.read_text())
    im = Image.open(ANIM / j.get('image', jpath.with_suffix('.webp').name)).convert('RGBA')
    fw, fh, c = j['frameW'], j['frameH'], j['cols']
    return j, [im.crop(((k % c) * fw, (k // c) * fh, (k % c + 1) * fw, (k // c + 1) * fh)) for k in range(j['count'])]


def scale_of(art, ppu):
    e = MAN['enemies'][art]
    wj = json.loads((ART / e['sheet']['down']).read_text())
    return e['height'] * ppu / (wj['frameH'] * 0.94)


zoo = Image.open(sorted(OUT.glob('zoo-*-1280x800.jpg'))[0]).convert('RGBA')
TW, TH = 160, 130
bg = zoo.crop((10, 420, 10 + TW, 420 + TH))  # road + grass, clear of towers and the HUD
tiles = []
for type_, art in FOES:
    dj, dc = cells(ANIM / f'{art}-death.json')
    tiles.append((art, dc, scale_of(art, PX_PER_UNIT), dj['anchor']))

# 1) GIF: 5 x 3 tiles
COLS = 5
n = max(len(t[1]) for t in tiles) + 4
frames = []
for k in range(n):
    fr = Image.new('RGBA', (TW * COLS, TH * 3), (0, 0, 0, 255))
    d = ImageDraw.Draw(fr)
    for i, (art, dc, s, (ax, ay)) in enumerate(tiles):
        tile = bg.copy()
        idx = min(k, len(dc) - 1)
        t = (k + 1) / len(dc)
        alpha = 1.0 if k < len(dc) else max(0.0, 1 - (k - len(dc) + 1) / 2.4)
        c = dc[idx].resize((max(1, round(dc[idx].width * s)), max(1, round(dc[idx].height * s))), Image.LANCZOS)
        if alpha < 1:
            c.putalpha(c.getchannel('A').point(lambda v, f=alpha: int(v * f)))
        lift = FLY_LIFT * 0.9 * PX_PER_UNIT * (1 - min(1.0, t) ** 2) if art in FLYERS else 0
        tile.alpha_composite(c, (round(TW / 2 - ax * s), round(TH - 14 - ay * s - lift)))
        fr.alpha_composite(tile, ((i % COLS) * TW, (i // COLS) * TH))
        d.text(((i % COLS) * TW + 4, (i // COLS) * TH + 3), art, fill=(255, 255, 230, 255))
    frames.append(fr.convert('RGB').convert('P', palette=Image.ADAPTIVE, colors=128))
frames[0].save(OUT / 'death.gif', save_all=True, append_images=frames[1:], duration=83, loop=0)
print('gif', len(frames), 'frames', frames[0].size)

# 2) contact: every frame of each clip at 0.6x game scale (1x), one row per foe, src frame labels
rows = []
for art, dc, _, (ax, ay) in tiles:
    s = scale_of(art, PX_PER_UNIT)
    dj = json.loads((ANIM / f'{art}-death.json').read_text())
    cs = [c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.LANCZOS) for c in dc]
    cw = max(c.width for c in cs) + 4
    ch = max(c.height for c in cs) + 14
    row = Image.new('RGBA', (90 + cw * len(cs), ch), (0, 0, 0, 255))
    d = ImageDraw.Draw(row)
    d.text((4, ch // 2), art, fill=(255, 255, 230, 255))
    for k, c in enumerate(cs):
        cell = bg.crop((0, 0, cw, ch))
        cell.alpha_composite(c, (round(cw / 2 - ax * s), round(ch - 4 - ay * s)))
        row.alpha_composite(cell, (90 + k * cw, 0))
        d.text((92 + k * cw, 1), str(dj['frames'][k]), fill=(255, 240, 120, 255))
    rows.append(row)
sheet = Image.new('RGBA', (max(r.width for r in rows), sum(r.height for r in rows)), (0, 0, 0, 255))
y = 0
for r in rows:
    sheet.alpha_composite(r, (0, y)); y += r.height
sheet.convert('RGB').save(OUT / 'death-contact.jpg', quality=82)
print('contact', sheet.size)

# 3) in-game crop strip (every other frame, up to 7 per foe)
rows = []
for type_, art in FOES:
    fs = sorted(FR.glob(f'{type_}-*.png'), key=lambda f: int(f.stem.split('-')[1]))[::2][:7]
    ims = [Image.open(f).convert('RGB') for f in fs]
    if not ims:
        continue
    row = Image.new('RGB', (sum(i.width for i in ims), ims[0].height + 18), (30, 30, 30))
    d = ImageDraw.Draw(row)
    x = 0
    for f, im in zip(fs, ims):
        row.paste(im, (x, 18))
        d.text((x + 4, 3), f'{type_} +{f.stem.split("-")[-1]} ms', fill=(240, 240, 220))
        x += im.width
    rows.append(row)
if rows:
    strip = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), (30, 30, 30))
    y = 0
    for r in rows:
        strip.paste(r, (0, y)); y += r.height
    strip = strip.resize((strip.width * 3 // 4, strip.height * 3 // 4), Image.LANCZOS)
    strip.save(OUT / 'ingame-death-frames.jpg', quality=78)
    print('strip', strip.size)
