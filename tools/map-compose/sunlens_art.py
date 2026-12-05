"""Package Codex ImageGen Sun Lens sources on the shipped plot (run through .hrun)."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ringfit import measure_ring, template_iou

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'design/ch6/sunlens'
ART = ROOT / 'public/art2d'
plot = Image.open(ART / 'plot-base.webp').convert('RGBA')
plot_ring = measure_ring(plot)
specs = [('t1', 360, 1315), ('t2', 330, 1375), ('t3', 300, 1440),
         ('prism-split', 300, 1405), ('solar-flare', 310, 1400)]
rings = []
sprites = []
for name, width, foot in specs:
    source = Image.open(SRC / f'{name}-source.png').convert('RGBA')
    rgba = np.array(source)
    # The generated alpha includes a soft halo. Preserve only the painted object and
    # its antialiasing, then replace the generated footing with the real game plot.
    rgba[..., 3] = np.clip((rgba[..., 3].astype(float) - 224) * (255 / 29), 0, 255).astype('uint8')
    source = Image.fromarray(rgba).crop((0, 0, source.width, foot))
    bbox = source.getbbox()
    source = source.crop((bbox[0], bbox[1], bbox[2], foot))
    canvas = Image.new('RGBA', (width, 512))
    pw = width - 8
    ph = round(plot.height * pw / plot.width)
    base = plot.resize((pw, ph), Image.Resampling.LANCZOS)
    base_y = 510 - ph
    canvas.alpha_composite(base, (4, base_y))
    # Common foot at 66% down the base; body width never exceeds its inner bowl.
    scale = min(426 / source.height, pw * .84 / source.width)
    body = source.resize((round(source.width * scale), round(source.height * scale)), Image.Resampling.LANCZOS)
    foot_y = round(base_y + ph * .69)
    canvas.alpha_composite(body, ((width - body.width) // 2, foot_y - body.height))
    # Shared front stones cover the joint; this keeps every lower-ring alpha exact.
    front = base.copy()
    mask = front.getchannel('A')
    ImageDraw.Draw(mask).rectangle((0, 0, pw, round(ph * .72)), fill=0)
    front.putalpha(mask)
    canvas.alpha_composite(front, (4, base_y))
    ring = measure_ring(canvas)
    iou = template_iou(canvas, ring, plot, plot_ring)
    assert iou > .97, (name, iou)
    out = ART / (f'tower-sunlens-{name}.webp' if name.startswith('t') else f'specializations/{name}.webp')
    out.parent.mkdir(exist_ok=True)
    canvas.save(out, quality=92, method=6)
    rings.append(ring)
    sprites.append(canvas)
    print(name, canvas.size, ring, 'ring IoU', round(iou, 4))

portrait = Image.open(SRC / 'portrait-source.png').convert('RGB').resize((512, 512), Image.Resampling.LANCZOS)
portrait.save(ART / 'tower-sunlens-portrait.webp', quality=90, method=6)
manifest_path = ART / 'manifest.json'
manifest = json.loads(manifest_path.read_text())
manifest['towers']['sunlens'] = {
    'tiers': [f'tower-sunlens-t{t}.webp' for t in (1, 2, 3)],
    'height': 3, 'anchor': [0.5, 0.9], 'flipToTarget': False,
    'muzzle': 2.4, 'muzzleFrac': 0.86, 'ring': rings[:3],
    'portrait': 'tower-sunlens-portrait.webp',
}
for name, ring in zip(('prism-split', 'solar-flare'), rings[3:]):
    manifest['towerSpecializations'][name] = {'portrait': f'specializations/{name}.webp', 'ring': ring}
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n')
sheet = Image.new('RGB', (1250, 580), '#24444a')
d = ImageDraw.Draw(sheet)
for i, (spec, sprite) in enumerate(zip(specs, sprites)):
    sprite.thumbnail((225, 480), Image.Resampling.LANCZOS)
    sheet.paste(sprite, (i * 250 + (250 - sprite.width) // 2, 530 - sprite.height), sprite)
    d.text((i * 250 + 60, 550), spec[0], fill='white')
sheet.save(ROOT / 'docs/sky6/shots/codex-ch6-isles/sunlens-contact.jpg', quality=88)
