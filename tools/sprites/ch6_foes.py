#!/usr/bin/env python3
"""Offline anchored motion from ImageGen paintings. Run ONLY via ./.hrun.

Import raw PNGs once: python3 tools/sprites/ch6_foes.py --import-raw
Rebuild from committed small sources: python3 tools/sprites/ch6_foes.py
No runtime shader/mesh/particles are added; every motion is baked to WebP.
"""
import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'design/ch6/foes'
OUT = ROOT / 'public/art2d'
REVIEW = SRC / 'review'
IDS = ('mirage', 'mirage_double', 'glasswing', 'dune_wyrm', 'wyrm_coil')
# width, height, painted height, anchor x, anchor y. Same canvas for all clips/views.
RIGS = {
    'mirage': (288, 256, 218, 164, 242),
    'mirage_double': (288, 256, 218, 164, 242),
    'glasswing': (304, 256, 214, 162, 240),
    'dune_wyrm': (384, 256, 212, 168, 241),
    'wyrm_coil': (320, 224, 180, 160, 208),
}


def webp(im, path, source=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, 'WEBP', quality=94 if source else 90, method=6,
            lossless=source, exact=True)


def import_sources():
    for ident in IDS:
        for view in ('front', 'back'):
            arr = np.array(Image.open(SRC / 'raw' / f'{ident}-{view}.png').convert('RGBA'))
            a = arr[:, :, 3].astype(float)
            # The boss generator included low-alpha outer light. Keep the opaque
            # painted contour, not the halo. Other figures retain their soft edges.
            if ident == 'dune_wyrm':
                a = np.clip((a - 180) / 60, 0, 1) * 255
            else:
                a = np.clip((a - 12) / 240, 0, 1) * 255
            # Remove isolated generator speckles. Keep all substantial components
            # (fans/scarf tips/sand) and a two-pixel antialiased perimeter.
            n, labels, stats, _ = cv2.connectedComponentsWithStats((a > 100).astype('uint8'))
            keep = np.zeros(a.shape, 'uint8')
            for i in range(1, n):
                if stats[i, cv2.CC_STAT_AREA] >= 32:
                    keep[labels == i] = 1
            keep = cv2.dilate(keep, np.ones((5, 5), 'uint8'))
            arr[:, :, 3] = (a * keep).astype('uint8')
            arr[arr[:, :, 3] == 0] = 0
            im = Image.fromarray(arr)
            box = im.getchannel('A').getbbox()
            assert box, (ident, view)
            im = im.crop(box)
            im.thumbnail((768, 768), Image.Resampling.LANCZOS)
            webp(im, SRC / f'{ident}-{view}.webp', source=True)


def base_frame(ident, view):
    w, h, fh, ax, ay = RIGS[ident]
    source = Image.open(SRC / f'{ident}-{view}.webp').convert('RGBA')
    scale = min(fh / source.height, (w - 56) / source.width)
    source = source.resize((round(source.width * scale), round(source.height * scale)), Image.Resampling.LANCZOS)
    # Feet/burrow point follows lower body mass, never a trailing scarf or horn.
    a = np.array(source)[:, :, 3].astype(float)
    weights = a[round(source.height * .83):].sum(axis=0)
    foot_x = np.average(np.arange(source.width), weights=weights)
    if ident == 'wyrm_coil':
        foot_x = source.width / 2
    x = round(ax - foot_x)
    x = max(20, min(w - source.width - 20, x))
    im = Image.new('RGBA', (w, h))
    im.alpha_composite(source, (x, ay - source.height))
    return im


def import_cast():
    arr = np.array(Image.open(SRC / 'raw/mirage-cast.png').convert('RGBA'))
    a = arr[:, :, 3].astype(float)
    arr[:, :, 3] = (np.clip((a - 180) / 60, 0, 1) * 255).astype('uint8')
    arr[arr[:, :, 3] == 0] = 0
    webp(Image.fromarray(arr), SRC / 'mirage-cast.webp', source=True)


def cast_frames(ident, rest):
    plate = Image.open(SRC / 'mirage-cast.webp').convert('RGBA')
    cells = []
    for i in range(6):
        cell = plate.crop((i % 3 * plate.width // 3, i // 3 * plate.height // 2,
                           (i % 3 + 1) * plate.width // 3, (i // 3 + 1) * plate.height // 2))
        box = cell.getchannel('A').point(lambda a: 255 if a > 80 else 0).getbbox()
        cells.append(cell.crop(box))
    w, h, _, ax, ay = RIGS[ident]
    box = rest.getchannel('A').point(lambda a: 255 if a > 80 else 0).getbbox()
    # ONE scale for every pose, measured from the neutral painting. Raised hands
    # and spinning skirts change silhouette naturally; never fit each pose anew.
    scale = (box[3] - box[1]) / cells[0].height
    poses = []
    for cell in cells:
        cell = cell.resize((round(cell.width * scale), round(cell.height * scale)), Image.Resampling.LANCZOS)
        arr = np.array(cell)
        weights = arr[round(cell.height * .88):, :, 3].astype(float).sum(axis=0)
        foot = np.average(np.arange(cell.width), weights=weights)
        if ident == 'mirage_double':
            # The same painted spin with a baked heat-haze color treatment.
            arr[:, :, :3] = (arr[:, :, :3].astype(float) * .7 + np.array([255, 214, 181]) * .3).astype('uint8')
            cell = Image.fromarray(arr)
        frame = Image.new('RGBA', (w, h))
        frame.alpha_composite(cell, (round(ax - foot), ay - cell.height))
        poses.append(frame)
    poses[0] = rest.copy()
    poses[-1] = rest.copy()
    return [poses[i] for i in (0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 0)]


def remap(im, sx, sy):
    # Premultiplied interpolation avoids dark/colored fringes during mesh warps.
    arr = np.asarray(im).astype('float32') / 255
    arr[:, :, :3] *= arr[:, :, 3:4]
    out = cv2.remap(arr, sx.astype('float32'), sy.astype('float32'), cv2.INTER_CUBIC,
                    borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    out = np.clip(out, 0, 1)
    out[:, :, :3] /= np.maximum(out[:, :, 3:4], 1 / 255)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8'))


def posed(ident, im, phase, attack=False):
    w, h, fh, ax, ay = RIGS[ident]
    yy, xx = np.mgrid[:h, :w].astype('float32')
    u, v = (xx - ax) / fh, (ay - yy) / fh
    pin = np.clip(v * 5, 0, 1)  # bottom pixels stay pinned to the ground
    dx, dy = np.zeros_like(xx), np.zeros_like(yy)
    s, c = math.sin(phase), math.cos(phase)
    if ident.startswith('mirage'):
        # Upper body sway + independent scarf and skirt waves, no whole-sprite bob.
        cloth = np.clip((-u + .03) * 2.6, 0, 1) * pin
        dx = (2.2 * s * v + 4.5 * np.sin(phase - v * 4) * cloth) * pin
        dy = 2 * (1 - c) * np.clip(v, 0, 1) + 3.5 * s * cloth
        hem = np.exp(-((v - .2) / .17) ** 2)
        dx += 2.3 * np.sin(phase * 2 + u * 8) * hem * pin
        if attack:
            lift = math.sin(phase / 2) ** 2
            # Fans and forearms lift together through soft shoulder influence.
            fans = np.exp(-((u + .43) / .27) ** 2 - ((v - .58) / .28) ** 2)
            fans += np.exp(-((u - .3) / .25) ** 2 - ((v - .79) / .25) ** 2)
            dy -= 19 * lift * fans
            dx += 8 * math.sin(phase) * v * pin
        if ident == 'mirage_double':
            dx += 1.5 * np.sin(phase + yy * .13) * np.clip(1 - v, 0, 1) * pin
    elif ident == 'glasswing':
        wing = np.clip((v - .48) * 6, 0, 1)
        tips = np.minimum(1, np.abs(u) * 2)
        dy = 6 * s * wing * tips + 1.5 * s * (1 - wing)
        dx = 2.5 * s * u * wing
        tail = np.clip((-u - .15) * 4, 0, 1)
        dy += 4.5 * np.sin(phase - u * 4) * tail
        if attack:
            dy += 9 * math.sin(phase / 2) ** 2 * (1 - wing)
            dx += 6 * math.sin(phase) * wing
    else:
        # Traveling wave through the neck / arch, planted where it enters sand.
        dx = 4.5 * np.sin(phase - v * 4) * pin * v
        dy = 3 * (1 - c) * v * pin + 2 * np.sin(phase + u * 5) * pin
        if attack:
            strike = math.sin(phase / 2) ** 4
            dx += (21 if ident == 'dune_wyrm' else 15) * strike * v * pin
            dy += (10 if ident == 'dune_wyrm' else 6) * strike * v * pin
    # phase=0 is always the exact still: subtracting the rest deformation ensures
    # clean walk/attack/death entry and stable atlas scale calibration.
    if not attack:
        if ident.startswith('mirage'):
            dx -= 4.5 * np.sin(-v * 4) * np.clip((-u + .03) * 2.6, 0, 1) * pin**2
            dx -= 2.3 * np.sin(u * 8) * np.exp(-((v - .2) / .17) ** 2) * pin
            if ident == 'mirage_double':
                dx -= 1.5 * np.sin(yy * .13) * np.clip(1 - v, 0, 1) * pin
        elif ident == 'glasswing':
            dy -= 4.5 * np.sin(-u * 4) * np.clip((-u - .15) * 4, 0, 1)
        else:
            dx -= 4.5 * np.sin(-v * 4) * pin * v
            dy -= 2 * np.sin(u * 5) * pin
    return remap(im, xx - dx, yy - dy)


def fragments(im, ident, t):
    """Shatter the painted glass into moving Voronoi facets; pilot tumbles intact."""
    w, h = im.size
    rng = np.random.default_rng(61)
    yy, xx = np.mgrid[:h, :w]
    pts = rng.uniform([30, 20], [w - 30, h * .53], (18, 2))
    regions = np.argmin((xx[:, :, None] - pts[:, 0]) ** 2 + (yy[:, :, None] - pts[:, 1]) ** 2, axis=2)
    source = np.array(im)
    result = Image.new('RGBA', (w, h))
    for i, (cx, cy) in enumerate(pts):
        arr = source.copy()
        arr[:, :, 3] = (arr[:, :, 3] * ((regions == i) & (yy < h * .54)) * (1 - t)**.7).astype('uint8')
        tile = Image.fromarray(arr)
        angle = (i % 2 * 2 - 1) * t * 38
        tile = tile.rotate(angle, Image.Resampling.BICUBIC, center=(float(cx), float(cy)))
        result.alpha_composite(tile, (round((cx - w / 2) * t * .24), round(-12 * t + 44 * t * t)))
    pilot = source.copy()
    pilot[:, :, 3] = (pilot[:, :, 3] * (yy >= h * .54) * (1 - t)**1.2).astype('uint8')
    tile = Image.fromarray(pilot).rotate(t * -32, Image.Resampling.BICUBIC, center=(w * .55, h * .7))
    result.alpha_composite(tile, (round(8 * t), round(20 * t * t)))
    return result


def death_frame(ident, im, t):
    if t == 0:
        return im.copy()
    if t >= 1:
        return Image.new('RGBA', im.size)
    if ident == 'glasswing':
        return fragments(im, ident, t)
    w, h, fh, ax, ay = RIGS[ident]
    yy, xx = np.mgrid[:h, :w].astype('float32')
    sink = t * t
    if ident.startswith('mirage'):
        squash = max(.15, 1 - .82 * sink)
        sy = ay - (ay - yy) / squash
        sx = xx - 8 * t * np.sin(yy * .15 + t * 8)
    else:
        sy = yy - fh * sink
        sx = ax + (xx - ax) / (1 + .08 * math.sin(t * math.pi))
        if ident == 'wyrm_coil':
            sx += np.sign(xx - ax) * 8 * t
    frame = np.array(remap(im, sx, sy))
    frame[:, :, 3] = (frame[:, :, 3] * (1 - t)**.7 * (yy <= ay)).astype('uint8')
    # Pixel-grain breakup, seeded once so material erodes without random flicker.
    rng = np.random.default_rng(6)
    grains = cv2.resize(rng.random((h // 3 + 1, w // 3 + 1)).astype('float32'), (w, h), interpolation=cv2.INTER_NEAREST)
    erosion = np.clip((grains - max(0, t - .35)) * 8, 0, 1)
    frame[:, :, 3] = (frame[:, :, 3] * erosion).astype('uint8')
    return Image.fromarray(frame)


def atlas(ident, clip, frames, fps):
    w, h, fh, ax, ay = RIGS[ident]
    cols = 4
    sheet = Image.new('RGBA', (w * cols, h * math.ceil(len(frames) / cols)))
    for i, im in enumerate(frames):
        sheet.alpha_composite(im, ((i % cols) * w, (i // cols) * h))
    stem = f'{ident}-{clip}'
    webp(sheet, OUT / 'anim' / f'{stem}.webp')
    spec = dict(frameW=w, frameH=h, count=len(frames), cols=cols, fps=fps,
                anchor=[ax, ay], figureH=fh, image=f'{stem}.webp',
                source=f'ImageGen + tools/sprites/ch6_foes.py ({ident})')
    if clip.startswith('walk'):
        spec['loop'] = [0, len(frames)]
    if clip == 'attack':
        spec['impact'] = 6
    (OUT / 'anim' / f'{stem}.json').write_text(json.dumps(spec, indent=1) + '\n')
    # Review all frames at game-ish scale, on sand, as a compact filmstrip.
    small = Image.new('RGB', (len(frames) * 96, 100), '#e5cd9e')
    for i, frame in enumerate(frames):
        thumb = frame.copy()
        thumb.thumbnail((96, 90), Image.Resampling.LANCZOS)
        small.paste(thumb, (i * 96, 10), thumb)
    small.save(REVIEW / f'{stem}.jpg', quality=88)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--import-raw', action='store_true')
    cli.add_argument('--import-cast', action='store_true')
    cli.add_argument('--cast-only', action='store_true')
    args = cli.parse_args()
    REVIEW.mkdir(parents=True, exist_ok=True)
    if args.import_raw:
        import_sources()
    if args.import_cast:
        import_cast()
    if args.cast_only:
        for ident in ('mirage', 'mirage_double'):
            atlas(ident, 'attack', cast_frames(ident, base_frame(ident, 'front')), 14)
        return
    board = Image.new('RGB', (1400, 620), '#dfc390')
    draw = ImageDraw.Draw(board)
    for idx, ident in enumerate(IDS):
        front, back = (base_frame(ident, v) for v in ('front', 'back'))
        for view, base in [('front', front), ('back', back)]:
            suffix = '' if view == 'front' else '-back'
            webp(base, OUT / f'enemy-{ident}{suffix}.webp')
            preview = base.copy()
            preview.thumbnail((270, 260))
            board.paste(preview, (idx * 280, 20 if view == 'front' else 300), preview)
        draw.text((idx * 280 + 12, 580), ident, fill='#392c28')
        for clip, base in [('walk-down', front), ('walk-up', back)]:
            frames = [base.copy()] + [posed(ident, base, i / 16 * math.tau) for i in range(1, 16)]
            atlas(ident, clip, frames, 12)
        frames = cast_frames(ident, front) if ident.startswith('mirage') else [front.copy()] + [posed(ident, front, i / 12 * math.tau, True) for i in range(1, 12)] + [front.copy()]
        atlas(ident, 'attack', frames, 14)
        count = 6 if ident == 'mirage_double' else 16
        atlas(ident, 'death', [death_frame(ident, front, i / (count - 1)) for i in range(count)], 14)
        print('packed', ident, flush=True)
    board.save(REVIEW / 'stills.jpg', quality=92)


if __name__ == '__main__':
    main()
