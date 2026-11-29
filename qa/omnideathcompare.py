"""Old vs new attack sheets of the Dusk Hound and the Veilcaster (re-cut from the dh-attack2 /
vc-attack2 re-shoots, tools/sprites/omni_deaths.py), drawn like the renderer draws them: walk px scale
x figScale (attack frame 0 matched to the walk "down" frame 0 figure height), feet on one ground line.
Saves docs/omni-death-shots/attack-compare.jpg (every frame; yellow bar = contact frame, red text =
figure height relative to the walk figure) and attack-compare.gif (old | new, 12 fps, blow loop).
usage: python3 qa/omnideathcompare.py [old_rev]   (default 9591ff60, the base with the old cuts)
"""
import json, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw

REV = sys.argv[1] if len(sys.argv) > 1 else '9591ff60'
UNITS = [('duskhound', 1.57), ('veilcaster', 1.45)]
OLD = Path(tempfile.mkdtemp(prefix='omnideath-old-'))
for uid, _ in UNITS:
    for ext in ('json', 'webp'):
        data = subprocess.run(['git', 'show', f'{REV}:public/art2d/anim/{uid}-attack.{ext}'], capture_output=True, check=True).stdout
        (OLD / f'{uid}-attack.{ext}').write_bytes(data)
NEW = Path('public/art2d/anim')
OUT = Path('docs/omni-death-shots'); OUT.mkdir(parents=True, exist_ok=True)
GROUND = (128, 140, 104, 255)
PX_PER_UNIT = 60  # 2x the on-screen px per world unit at 1280x800


def frames(jpath, img):
    j = json.loads(jpath.read_text())
    im = Image.open(img).convert('RGBA')
    fw, fh, cols = j['frameW'], j['frameH'], j['cols']
    return j, [im.crop(((k % cols) * fw, (k // cols) * fh, (k % cols + 1) * fw, (k // cols + 1) * fh)) for k in range(j['count'])]


def fig_h(c):
    # renderer's figureHeight: alpha > 40 rows
    b = c.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox() or (0, 0, 0, 1)
    return b[3] - b[1]


rows = []
for uid, height in UNITS:
    wj, wd = frames(NEW / f'{uid}-walk-down.json', NEW / f'{uid}-walk-down.webp')
    base = height * PX_PER_UNIT / (wj['frameH'] * 0.94)
    for tag, d in (('OLD', OLD), ('NEW', NEW)):
        j, cs = frames(d / f'{uid}-attack.json', d / f'{uid}-attack.webp')
        fs = fig_h(wd[0]) / fig_h(cs[0])  # figScale
        s = base * fs
        sc = [c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.LANCZOS) for c in cs]
        rel = [fig_h(c) * fs / fig_h(wd[0]) for c in cs]
        rows.append((f'{tag} {uid}', sc, j['anchor'], s, j.get('impact'), j['fps'], rel,
                     [round(v) for v in j.get('frames', [])]))

cw = max(max(c.width for c in r[1]) for r in rows) + 6
up = max(max(r[2][1] * r[3] for _ in r[1]) for r in rows)
down = max(max(c.height - r[2][1] * r[3] for c in r[1]) for r in rows)
ch = int(up + down) + 30
per = max(len(r[1]) for r in rows)
W = 150 + per * cw
sheet = Image.new('RGBA', (W, ch * len(rows)), (34, 38, 34, 255))
d = ImageDraw.Draw(sheet)
for i, (label, sc, (ax, ay), s, imp, fps, rel, src) in enumerate(rows):
    y0 = i * ch
    d.text((6, y0 + ch // 2), f'{label}\n{len(sc)} f / {len(sc) / fps:.2f} s\nimpact {imp}', fill=(235, 235, 220, 255))
    gy = y0 + 16 + int(up)
    for k, c in enumerate(sc):
        x = 150 + k * cw
        cell = Image.new('RGBA', (cw - 4, ch - 4), GROUND)
        cell.alpha_composite(c, (round((cw - 4) / 2 - ax * s), round(gy - y0 - ay * s)))
        sheet.alpha_composite(cell, (x, y0))
        d.text((x + 3, y0 + 2), f'{src[k] if src else k}  {rel[k]:.2f}x', fill=(255, 120, 100, 255))
        if imp is not None and k == imp:
            d.rectangle((x, y0 + ch - 9, x + cw - 5, y0 + ch - 5), fill=(255, 210, 60, 255))
sheet.convert('RGB').save(OUT / 'attack-compare.jpg', quality=82)
print('contact', sheet.size)

# GIF: old | new per foe, both looping their blow at 12 fps
gif = []
GW = 150 + 2 * cw
for t in range(30):
    fr = Image.new('RGBA', (GW, ch * len(UNITS)), (34, 38, 34, 255))
    dd = ImageDraw.Draw(fr)
    for u in range(len(UNITS)):
        y0 = u * ch
        gy = y0 + 16 + int(up)
        dd.text((6, y0 + ch // 2), f'{UNITS[u][0]}\nold | new', fill=(235, 235, 220, 255))
        for j in range(2):
            label, sc, (ax, ay), s, imp, fps, rel, src = rows[u * 2 + j]
            k = int(t / 12 * fps) % len(sc)
            cell = Image.new('RGBA', (cw - 4, ch - 4), GROUND)
            cell.alpha_composite(sc[k], (round((cw - 4) / 2 - ax * s), round(gy - y0 - ay * s)))
            fr.alpha_composite(cell, (150 + j * cw, y0))
    gif.append(fr.convert('RGB').convert('P', palette=Image.ADAPTIVE, colors=128))
gif[0].save(OUT / 'attack-compare.gif', save_all=True, append_images=gif[1:], duration=83, loop=0)
print('gif', gif[0].size)
