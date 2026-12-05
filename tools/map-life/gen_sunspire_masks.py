"""Sunspire procedural surface masks; excludes roads, plots and all gate fronts.
Run via .hrun: python3 -B tools/map-life/gen_sunspire_masks.py i46 i47 i48
"""
import json
import gzip
import hashlib
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools/map-compose'))
from ground import catmull


def fixture(path):
    image = Image.open(path).convert('L')
    stem = ROOT / f'tests/fixtures/{path.stem}-mask'
    stem.with_suffix('.json').write_text(json.dumps({'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}) + '\n')
    stem.with_suffix('.gray.gz').write_bytes(gzip.compress(f'{image.width} {image.height}\n'.encode() + image.tobytes(), mtime=0))


def bake(lid):
    layout = json.loads((ROOT / f'src/data/levels2d/{lid}.json').read_text())
    size = tuple(layout['imageSize'])
    free = Image.new('L', size, 255)
    d = ImageDraw.Draw(free)
    for path in layout['paths']:
        for points in (path, catmull(path)):
            d.line([tuple(p) for p in points], fill=0, width=100, joint='curve')
    for x, y in layout['plots']:
        d.ellipse((x-58, y-205, x+58, y+50), fill=0)
    for gate in [*(e['gate'] for e in layout['entrances']), layout['goalGate']]:
        x, y, w, h = gate['front']['rect']
        d.rectangle((x-20, y-20, x+w+20, y+h+20), fill=0)
    sand = Image.new('L', size)
    ImageDraw.Draw(sand).rectangle((330, 235, 1500, 690), fill=200)
    soft = ImageChops.darker(free, sand).filter(ImageFilter.GaussianBlur(3))
    soft = ImageChops.darker(soft, free)
    art = ROOT / 'public/art2d/life'
    art.mkdir(exist_ok=True)
    soft.resize((923, 426), Image.Resampling.BOX).save(art / f'{lid}-sand.webp', lossless=True)
    fixture(art / f'{lid}-sand.webp')
    config = {
        'island': lid,
        'heatHaze': {'mask': f'life/{lid}-sand.webp', 'strength': .32, 'dir': [.3, -1], 'speed': .8, 'warmth': .008},
        'dust': {'count': 4, 'dir': [1, -.12], 'speed': 32, 'alpha': .035, 'tint': '#f0d4a4', 'sizeRange': [180, 280]},
    }
    if lid in ('i46', 'i47', 'i50', 'i52'):
        config['wind'] = {'mask': f'life/{lid}-sand.webp', 'dir': [1, -.12], 'strength': .3,
                          'gustPeriod': 8.5, 'gustSpeed': 90, 'breezeFreq': .45, 'sheen': .012}
    if lid in ('i48', 'i51'):
        terrain = np.array(Image.open(ROOT / f'design/ch6/biomes/sunspire/terrain-{lid}.webp').convert('RGB')).astype(float)
        r, g, b = terrain.transpose(2, 0, 1)
        yy, xx = np.indices((size[1], size[0]))
        wet = (g > r * 1.05) & (b > r * .92) & (((yy < 225) & (xx > 300) & (xx < 1540)) | ((yy > 720) & (abs(xx-925) < 70)))
        water = ImageChops.darker(Image.fromarray((wet * 255).astype('uint8')), free)
        water = ImageChops.darker(water, water.filter(ImageFilter.GaussianBlur(2)))
        water.resize((923, 426), Image.Resampling.BOX).save(art / f'{lid}-water.webp', lossless=True)
        fixture(art / f'{lid}-water.webp')
        config['water'] = {'mask': f'life/{lid}-water.webp', 'strength': .48, 'dir': [0, 1], 'flowSpeed': .7,
                           'rippleScale': .8, 'glintColor': '#bdf3d8', 'glintStrength': .14, 'glintSpeed': .7}
    (ROOT / f'src/data/mapLife/{lid}.json').write_text(json.dumps(config, indent=2) + '\n')
    print(lid, 'surface masks written; renderer already disables motion on low/reduced motion')


if __name__ == '__main__':
    for island in sys.argv[1:]:
        bake(island)
