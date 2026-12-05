"""Sunspire source preparation and batch compositor; always run via .hrun.

python3 -B tools/map-compose/ch6.py prepare
python3 -B tools/map-compose/ch6.py bake i46 i47 i48 [--draft]
The existing compositor owns roads, plots, seated gates and their foreground layers.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / 'design/ch6/biomes/sunspire'
ART = ROOT / 'public/art2d'
LAYOUTS = ROOT / 'src/data/levels2d'


def prepare():
    icons = Image.open(ROOT / 'design/ch6/island-icons-source.png').convert('RGBA')
    manifest_path = ART / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    for n in range(9):
        x, y = n % 3, n // 3
        icon = icons.crop((round(x * icons.width / 3), round(y * icons.height / 3), round((x+1) * icons.width / 3), round((y+1) * icons.height / 3)))
        icon = icon.crop(icon.getbbox())
        icon.thumbnail((240, 240), Image.Resampling.LANCZOS)
        tile = Image.new('RGBA', (256, 256))
        tile.alpha_composite(icon, ((256-icon.width)//2, 248-icon.height))
        file = f'ui/island-i{46+n}.webp'
        tile.save(ART / file, quality=92)
        manifest['uiKit'][f'island-i{46+n}'] = file
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n')
    (KIT / 'kit.json').write_text(json.dumps({'baseKit': 'terraces', 'props': []}) + '\n')
    road = Image.open(KIT / 'road-source.png').convert('RGB')
    road.resize((768, 768), Image.Resampling.LANCZOS).save(KIT / 'tex-road.webp', quality=94)
    sheet = Image.open(KIT / 'gates-source.png').convert('RGBA')
    for index, facing in enumerate(('e', 's')):
        gate = sheet.crop((index * sheet.width // 2, 0, (index + 1) * sheet.width // 2, sheet.height))
        pixels = np.array(gate)
        pixels[..., 3] = np.clip((pixels[..., 3].astype(float) - 224) * (255 / 29), 0, 255).astype('uint8')
        gate = Image.fromarray(pixels)
        # The generator makes its pitch-black portal transparent. Restore its dark
        # interior before the compositor measures the threshold and cuts the front.
        portal = Image.new('RGBA', gate.size)
        d = ImageDraw.Draw(portal)
        if facing == 'e':
            d.polygon([(456, 781), (457, 537), (490, 478), (536, 454), (571, 491), (567, 750)], fill=(17, 12, 10, 255))
        else:
            d.polygon([(273, 812), (273, 572), (298, 514), (357, 479), (423, 484), (482, 521), (503, 580), (503, 812)], fill=(17, 12, 10, 255))
        portal.alpha_composite(gate)
        portal.crop(portal.getbbox()).save(KIT / f'gate-sun-arch-{facing}.webp', quality=94)
    for path in sorted(KIT.glob('i??-source.png')):
        lid = path.stem[:3]
        terrain = Image.open(path).convert('RGB').resize((1846, 852), Image.Resampling.LANCZOS)
        terrain.save(KIT / f'terrain-{lid}.webp', quality=94)
        if lid == 'i46':
            terrain.crop((700, 330, 1100, 620)).resize((512, 512)).save(KIT / 'tex-grass.webp', quality=90)
        land = Image.new('L', (1846, 852))
        # New southern roads leave room for the full phone item belt. i47/i48
        # use their already-authored translated plot positions.
        top = 170 if lid in ('i47', 'i48') else 190 if lid in ('i50', 'i54') else 210
        bottom = 720 if lid in ('i46', 'i47', 'i48') else 665
        ImageDraw.Draw(land).rectangle((300, top, 1525, bottom), fill=255)
        land.save(KIT / f'land-{lid}.webp', lossless=True)


def bake(ids, draft=False):
    for lid in ids:
        layout = LAYOUTS / f'{lid}.json'
        data = json.loads(layout.read_text())
        out = ART / f'map-{lid}-layered.webp'
        cmd = [sys.executable, '-B', 'tools/map-compose/compose.py', str(layout),
               'design/ch6/assets', str(out), '--bake']
        if data['plots']:
            cmd += ['--keep-plots']
        subprocess.run(cmd + ['--w', '1846' if draft else '3692', '--variants', '1,1.5', '--write-layout'], cwd=ROOT, check=True)
        if not draft:
            subprocess.run(cmd + ([] if data['plots'] else ['--keep-plots']) + ['--3x'], cwd=ROOT, check=True)
        manifest_path = ART / 'manifest.json'
        manifest = json.loads(manifest_path.read_text())
        for suffix in ('', '@1x', '@1.5x', '@3x'):
            file = f'map-{lid}-layered{suffix}.webp'
            if (ART / file).exists():
                manifest['maps'][file[:-5]] = file
        for file in sorted(ART.glob(f'map-{lid}-layered-gate-*.webp')):
            manifest['overlays'][file.stem] = file.name
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n')
        # Geometry lives in the layout JSON. Do not ship compositor sidecars.
        for suffix in ('.plots.json', '.gates.json'):
            out.with_name(out.name + suffix).unlink(missing_ok=True)


if __name__ == '__main__':
    if sys.argv[1] == 'prepare':
        prepare()
    elif sys.argv[1] == 'bake':
        bake([arg for arg in sys.argv[2:] if not arg.startswith('--')], '--draft' in sys.argv)
