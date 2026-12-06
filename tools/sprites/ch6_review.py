#!/usr/bin/env python3
"""Validate delivered files and compose compact review JPGs. Run through ./.hrun."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'public/art2d'
OUT = ROOT / 'docs/sky6/shots/foe-art'
RAW = ROOT / 'design/ch6/foes/review'
IDS = ['mirage', 'mirage_double', 'glasswing', 'dune_wyrm', 'wyrm_coil']


def load_clip(ident, clip):
    spec = json.loads((ART / 'anim' / f'{ident}-{clip}.json').read_text())
    im = Image.open(ART / 'anim' / spec['image']).convert('RGBA')
    w, h = spec['frameW'], spec['frameH']
    assert im.size == (spec['cols'] * w, ((spec['count'] + spec['cols'] - 1) // spec['cols']) * h)
    frames = [im.crop(((i % spec['cols']) * w, (i // spec['cols']) * h,
                       (i % spec['cols'] + 1) * w, (i // spec['cols'] + 1) * h)) for i in range(spec['count'])]
    return spec, frames


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((ART / 'manifest.json').read_text())['enemies']
    report = {'ids': {}, 'failures': []}
    for ident in IDS:
        data = report['ids'][ident] = {}
        spec0, _ = load_clip(ident, 'walk-down')
        for view in ('', '-back'):
            im = Image.open(ART / f'enemy-{ident}{view}.webp')
            assert im.mode == 'RGBA' and im.getchannel('A').getextrema() == (0, 255)
        for clip in ('walk-down', 'walk-up', 'attack', 'death'):
            spec, frames = load_clip(ident, clip)
            assert spec['anchor'] == spec0['anchor']
            assert (spec['frameW'], spec['frameH']) == (spec0['frameW'], spec0['frameH'])
            suffix = '-back' if clip == 'walk-up' else ''
            still = np.asarray(Image.open(ART / f'enemy-{ident}{suffix}.webp').convert('RGBA'))
            assert np.array_equal(np.asarray(frames[0])[:, :, 3], still[:, :, 3]), f'{ident}/{clip}: entry silhouette changed'
            margins = []
            for im in frames:
                a = np.asarray(im)[:, :, 3]
                ys, xs = np.nonzero(a > 40)
                if len(xs):
                    margins.append(int(min(xs.min(), ys.min(), im.width - 1 - xs.max(), im.height - 1 - ys.max())))
            if min(margins) < 2:
                report['failures'].append(f'{ident}/{clip}: art touches frame edge')
            if clip == 'death':
                assert not frames[-1].getchannel('A').getbbox()
            arrays = [np.asarray(im).astype(float) for im in frames]
            changes = [float(np.abs(arrays[i] - arrays[(i + 1) % len(arrays)]).mean()) for i in range(len(arrays))]
            data[clip] = {'count': len(frames), 'canvas': frames[0].size, 'anchor': spec['anchor'],
                          'minEdgePx': min(margins), 'meanFrameDelta': round(float(np.mean(changes)), 3),
                          'loopSeamDelta': round(changes[-1], 3), 'maxAdjacentDelta': round(max(changes[:-1]), 3)}
            if clip.startswith('walk') and changes[-1] > max(changes[:-1]) * 1.4:
                report['failures'].append(f'{ident}/{clip}: loop seam exceeds adjacent motion')
    # Final encoded atlases, with exactly the renderer's height/(frameH*.94) formula.
    refs = ['veilcaster', 'duskhound', *IDS, 'eclipse_sovereign']
    board = Image.new('RGB', (1920, 600), '#e5cd9e')
    draw = ImageDraw.Draw(board)
    draw.text((24, 15), 'FINAL ATLAS SCALE / renderer sizing / 64 pixels per world unit', fill='#342824')
    for row, clip in enumerate(('walk-down', 'walk-up')):
        ground = 275 + row * 270
        draw.line((15, ground, 1900, ground), fill='#b99b6a')
        for i, ident in enumerate(refs):
            spec, frames = load_clip(ident, clip)
            im = frames[0]
            scale = manifest[ident]['height'] * 64 / (spec['frameH'] * .94)
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.Resampling.LANCZOS)
            ax, ay = spec['anchor']
            board.paste(im, (round(i * 240 + 120 - ax * scale), round(ground - ay * scale)), im)
            draw.text((i * 240 + 12, ground + 8), ident, fill='#342824')
    board.save(OUT / 'atlas-scale-front-back.jpg', quality=90)
    # Encoded action/death contact sheets; independent of generator review files.
    for clip in ('attack', 'death'):
        board = Image.new('RGB', (1600, 650), '#e5cd9e')
        draw = ImageDraw.Draw(board)
        for row, ident in enumerate(IDS):
            _, frames = load_clip(ident, clip)
            draw.text((8, row * 130 + 3), ident + ' / ' + clip, fill='#342824')
            for col in range(8):
                im = frames[round(col * (len(frames) - 1) / 7)].copy()
                im.thumbnail((192, 110), Image.Resampling.LANCZOS)
                board.paste(im, (col * 200, row * 130 + 20), im)
        board.save(OUT / f'atlas-{clip}.jpg', quality=87)
    for ident in IDS:
        for kind in ('motion', 'death-render', 'attack-render'):
            files = sorted(RAW.glob(f'{ident}-{kind}-*.jpg'))
            if not files:
                continue
            ims = [Image.open(f).convert('RGB') for f in files]
            board = Image.new('RGB', (sum(im.width for im in ims), max(im.height for im in ims)))
            x = 0
            for im in ims:
                board.paste(im, (x, 0))
                x += im.width
            if board.width > 1920:
                board.thumbnail((1920, 400), Image.Resampling.LANCZOS)
            board.save(OUT / f'{ident}-{kind}-sequence.jpg', quality=83)
    files = [p for p in ART.glob('enemy-*.webp') if any(p.name in (f'enemy-{i}.webp', f'enemy-{i}-back.webp') for i in IDS)]
    files += [p for i in IDS for p in (ART / 'anim').glob(f'{i}-*')]
    report['gameFiles'] = len(files)
    report['gameBytes'] = sum(p.stat().st_size for p in files)
    report['sourceBytes'] = sum(p.stat().st_size for p in (ROOT / 'design/ch6/foes').glob('*.webp'))
    report['jpgBytes'] = sum(p.stat().st_size for p in OUT.glob('*.jpg'))
    assert report['jpgBytes'] < 8 * 1024 * 1024
    (OUT / 'asset-validation.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))
    raise SystemExit(bool(report['failures']))


if __name__ == '__main__':
    main()
