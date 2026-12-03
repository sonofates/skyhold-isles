"""Read-only validation of the final shipped Sunspire files. Run through .hrun."""
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'public/art2d'
manifest = json.loads((ART / 'manifest.json').read_text())
maps = fronts = 0
for n in range(46, 55):
    lid = f'i{n}'
    layout = json.loads((ROOT / f'src/data/levels2d/{lid}.json').read_text())
    for suffix, scale in (('', 2), ('@1x', 1), ('@1.5x', 1.5), ('@3x', 3)):
        path = ART / manifest['maps'][layout['image'] + suffix]
        with Image.open(path) as image:
            image.load()
            assert image.size == (round(1846 * scale), round(852 * scale)), path
        maps += 1
    gates = [*(e['gate'] for e in layout['entrances']), layout['goalGate']]
    for gate in gates:
        front = gate['front']
        for suffix, scale in (('', 2), ('@3x', 3)):
            path = ART / manifest['overlays'][front['art'] + suffix]
            with Image.open(path) as image:
                image.load()
                assert image.mode == 'RGBA', path
                assert abs(image.width - round(front['rect'][2] * scale)) <= 1, path
                assert abs(image.height - round(front['rect'][3] * scale)) <= 1, path
            fronts += 1
    with Image.open(ART / manifest['uiKit'][f'island-{lid}']) as image:
        image.load()
        assert image.size == (256, 256) and image.mode == 'RGBA', lid
    for size in ((1920, 1080), (932, 430)):
        path = ROOT / f'docs/sky6/shots/codex-ch6-isles/{lid}-{size[0]}x{size[1]}.jpg'
        with Image.open(path) as image:
            image.load()
            assert image.size == size and image.format == 'JPEG', path

sprites = [*manifest['towers']['sunlens']['tiers'], 'specializations/prism-split.webp', 'specializations/solar-flare.webp']
for file in sprites:
    with Image.open(ART / file) as image:
        image.load()
        assert image.height == 512 and image.mode == 'RGBA', file
        assert image.getchannel('A').getextrema() == (0, 255), file
with Image.open(ART / 'tower-sunlens-portrait.webp') as image:
    image.load()
    assert image.size == (512, 512)

shots = ROOT / 'docs/sky6/shots/codex-ch6-isles'
total = sum(p.stat().st_size for p in shots.glob('*.jpg'))
assert total < 8_000_000, total
print(f'PASS: {maps} map resolutions, {fronts} gate fronts, 9 icons, 6 tower images, 18 battle JPGs; all JPGs total {total:,} bytes.')
