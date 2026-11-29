#!/usr/bin/python3
"""Leftover magenta key colour ("pink fringe") in keyed sprite sheets: detect it and despill it.

The Omni / Veo clips are shot on a magenta backdrop. veo_to_sheet.py un-mixes the backdrop out of
semi-transparent pixels, but where the estimate is off (green light, white smoke and dust, swoosh
streaks, the anti-aliased silhouette) a faint pink or lilac rim survives: semi-transparent or edge
pixels with a magenta hue, R and B well above G.

  residue  = a visible pixel that is semi-transparent (alpha < 235) or touches a transparent pixel,
             with hue 285-340 deg (rose 340-350 is the anti-alias of red cloth on the plum outline), saturation > 0.18, R - G >= 25, B - G >= 12 and R >= 135 (the dark
             plum outline the art is painted with stays below 135), and whose neighbouring opaque
             paint (the mean colour of the opaque pixels within 3 px) is not itself magenta / lilac
             (the Veilcaster's lilac veil, the Shade's violet cloth: their own edges are paint).
  despill  = residue near opaque paint takes the colour of that paint (the rim becomes the outline's
             anti-alias); residue farther out (smoke, swoosh streaks, glow haze) turns to the grey of
             its own luminance. Alpha is kept. A slightly wider mask is fixed than is detected, so a
             despilled sheet scans clean.

  streaks  = (opt-in per sheet, STREAKS) opaque pink light too: a white swoosh or spark spray over the
             magenta keys as opaque pink paint; it turns to the grey of its luminance.

usage:
  python3 tools/sprites/key_fringe.py scan [--json] [--skip-exempt] [sheet.webp ...]
                                                                       residue count per sheet / frame
  python3 tools/sprites/key_fringe.py fix <sheet.webp> [--streaks]     despill one existing sheet in place
  python3 tools/sprites/key_fringe.py fix-all                          despill the IN_PLACE sheets (their
                                                                       clips are not kept); skips clean ones
  veo_to_sheet.py --despill / --despill-streaks                        the same despill inside a cut
In-place fixes re-encode at the highest WebP quality that keeps the sheet's old byte size.
Default scan set: every public/art2d/anim/*.webp.
"""
import glob, json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ANIM = os.path.join(ROOT, 'public/art2d/anim')
# Test limits (tests/render/keyFringe.test.ts): residue per 10k visible px of a sheet, and px in any
# one frame. Reference: the painted / procedural sheets that were never keyed (bellrunner, draftwing,
# kilnback, reedpiper) scan 0-0.65 / 10k and <= 2 px a frame; the cleanest Omni walk sheets as first
# cut (soldier, tempest, warden, brute) 0.1-0.8 / 10k and <= 6 px a frame.
LIMIT_PER10K = 1.0
LIMIT_FRAME = 12

# Foes whose own paint has a magenta / lilac / plum hue at its edges: never despilled, not tested.
EXEMPT = ('veilcaster', 'eclipse_shade', 'eclipse_sovereign', 'duskhound', 'hexer', 'blinker')
# Painted / procedural sheets that were never chroma-keyed (the scan's clean reference).
NOT_KEYED = ('bellrunner', 'draftwing', 'kilnback', 'reedpiper')
# Melee attack sheets (Omni, 2026-11-18) whose swoosh / spark spray keyed as opaque pink paint.
STREAKS = {f'{a}-attack' for a in ('boss', 'brute', 'burrower', 'golem', 'healer', 'mite', 'raider', 'runner',
                                   'soldier', 'splitter', 'tempest', 'warden')}
# Omni sheets whose source clips are not kept (walks 2026-11-17, attacks 2026-11-18): despilled in
# place by `fix-all`. Every other keyed sheet is re-cut with veo_to_sheet --despill (omni_deaths.py,
# omni_units.py, omni_bosses.py).
_FIRST = ('raider', 'runner', 'brute', 'kite', 'healer', 'splitter', 'warden', 'burrower', 'carrier', 'golem',
          'mite', 'tempest', 'boss', 'soldier')
IN_PLACE = ([f'{a}-walk-{d}' for a in _FIRST if a != 'raider' for d in ('down', 'up')]  # raider: omni12 / veo31q
            + ['raider-omni12-front', 'raider-omni12-back', 'raider-veo31q-front', 'raider-veo31q-back',
               'placeholder-walk-down', 'placeholder-walk-up']
            + sorted(STREAKS))
NEAR = 3  # px: the neighbourhood whose opaque paint decides "outline rim" vs "free light / smoke"
REGION = 8  # px: magenta with a quarter of this window opaque magenta paint is that paint's soft edge


def _box(a, r):
    """Sum over a (2r+1)^2 window (zero padded) of a 2-D float array."""
    p = np.pad(a, ((r + 1, r), (r + 1, r)))
    c = p.cumsum(0).cumsum(1)
    n = 2 * r + 1
    return c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]


def _hue_sat(rgb):
    hsv = np.array(Image.fromarray(np.ascontiguousarray(rgb.astype(np.uint8))).convert('HSV')).astype(float)
    return hsv[:, :, 0] * 360 / 255, hsv[:, :, 1] / 255


def _magenta(rgb, strict=True):
    r, g, b = (rgb[:, :, i].astype(float) for i in range(3))
    h, s = _hue_sat(rgb)
    if strict:
        return (h >= 285) & (h <= 340) & (s > 0.18) & (r - g >= 25) & (b - g >= 12) & (r >= 135)
    return (h >= 280) & (h <= 355) & (s > 0.12) & (r - g >= 16) & (b - g >= 6) & (r >= 110)


def _analyse(arr, strict=True):
    """(residue mask, neighbour paint colour, has-neighbour mask) of one RGBA cell."""
    a = arr[:, :, 3].astype(int)
    vis = a > 16
    t = ~vis
    nb = np.zeros_like(t)
    nb[1:] |= t[:-1]; nb[:-1] |= t[1:]; nb[:, 1:] |= t[:, :-1]; nb[:, :-1] |= t[:, 1:]
    edge_or_semi = vis & ((a < (235 if strict else 250)) | nb)
    cand = edge_or_semi & _magenta(arr[:, :, :3], strict)
    paint = (a >= 235) & ~cand
    w = _box(paint.astype(float), NEAR)
    col = np.stack([_box(arr[:, :, i].astype(float) * paint, NEAR) for i in range(3)], -1) / np.maximum(w, 1e-6)[:, :, None]
    near = w >= 1
    paint_mag = near & _magenta(np.clip(col, 0, 255), strict=False)
    # the soft edge of an opaque magenta / lilac region (a veil, a painted swoosh) is that region's
    # own edge, not key residue: within REGION px of opaque magenta paint
    own = (a >= 235) & _magenta(arr[:, :, :3], strict=False)
    in_region = _box(own.astype(float), REGION) >= 0.25 * (2 * REGION + 1) ** 2
    return cand & ~paint_mag & ~in_region, col, near


def residue(arr):
    """Residue mask (see the module docstring) of one RGBA cell (numpy uint8 H x W x 4)."""
    return _analyse(arr, True)[0]


def _lum(rgb):
    return (0.3 * rgb[:, :, 0] + 0.59 * rgb[:, :, 1] + 0.11 * rgb[:, :, 2])[:, :, None].repeat(3, -1)


def despill(arr, streaks=False):
    """Despilled copy of one RGBA cell (numpy uint8 H x W x 4).

    streaks: also neutralise opaque magenta light (a white swoosh, spark spray or dust burst that
    keyed as pink paint): every magenta pixel turns to the grey of its luminance, except opaque ones
    right next to other paint (a pink nose, a tongue). Only for foes with no pink / violet paint of
    their own (not the Hexer, Blinker, Veilcaster, Shade)."""
    out = arr.copy()
    if streaks:
        a = arr[:, :, 3].astype(int)
        rgb = arr[:, :, :3].astype(float)
        mag = (a > 16) & _magenta(arr[:, :, :3], strict=False)
        nonmag = (a >= 235) & ~mag
        by_paint = _box(nonmag.astype(float), 1) >= 1
        light = mag & ~((a >= 250) & by_paint)
        out[:, :, :3] = np.where(light[:, :, None], np.clip(_lum(rgb).round(), 0, 255), rgb).astype(np.uint8)
        arr = out
        out = arr.copy()
    mask, col, near = _analyse(arr, False)
    rgb = arr[:, :, :3].astype(float)
    fixed = np.where(near[:, :, None], col, _lum(rgb))
    out[:, :, :3] = np.where(mask[:, :, None], np.clip(fixed.round(), 0, 255), rgb).astype(np.uint8)
    return out


def cells(path):
    """[(x0, y0, w, h)] of the sheet's frames (its JSON next to it), or the whole image."""
    meta = path[:-5] + '.json'
    im = Image.open(path)
    if os.path.exists(meta):
        m = json.load(open(meta))
        if 'frameW' in m:
            fw, fh, cols = m['frameW'], m['frameH'], m.get('cols', 8)
            return [((k % cols) * fw, (k // cols) * fh, fw, fh) for k in range(m['count'])]
    return [(0, 0, im.width, im.height)]


def scan(path):
    arr = np.array(Image.open(path).convert('RGBA'))
    per = []
    for x, y, w, h in cells(path):
        per.append(int(residue(arr[y:y + h, x:x + w]).sum()))
    vis = int((arr[:, :, 3] > 16).sum())
    return {'sheet': os.path.basename(path), 'mode': mode_of(os.path.basename(path)[:-5]), 'residue': sum(per), 'visible': vis,
            'per10k': round(1e4 * sum(per) / max(1, vis), 2), 'perFrame': per}


def encode_clean(arr, quality, rects, rounds=8):
    """WebP bytes of a despilled sheet. Lossy WebP stores colour at half resolution (4:2:0), so the
    faint outer anti-alias of a figure can pick up the plum outline's chroma again and decode as a
    pink rim. Encode, decode, scan; the pixels that came out as residue are made transparent when they
    are faint (alpha < 96, the outer edge) or take their neighbouring paint colour, then encode again;
    edge pixels still pink after three rounds are cleared."""
    import io
    arr = arr.copy()
    data = b''
    for rnd in range(rounds + 1):
        b = io.BytesIO()
        Image.fromarray(arr, 'RGBA').save(b, 'WEBP', quality=quality, method=6)
        data = b.getvalue()
        dec = np.array(Image.open(io.BytesIO(data)).convert('RGBA'))
        hits = 0
        for x, y, w, h in rects:
            cell = dec[y:y + h, x:x + w]
            mask, col, near = _analyse(cell, True)
            if not mask.any():
                continue
            hits += int(mask.sum())
            src = arr[y:y + h, x:x + w]
            # from round 3 on, edge pixels the encoder keeps re-pinking are cleared whatever their alpha
            faint = mask & (src[:, :, 3] < (96 if rnd < 3 else 256))
            src[faint] = 0
            rest = mask & ~faint
            fixed = np.where(near[:, :, None], col, _lum(src[:, :, :3].astype(float)))
            src[:, :, :3] = np.where(rest[:, :, None], np.clip(fixed.round(), 0, 255), src[:, :, :3]).astype(np.uint8)
        if hits == 0:
            break
    return data


def encode_matching(arr, size_before, rects=None):
    """(quality, WebP bytes) of `arr` at the highest quality (75-95) whose file is no larger than
    `size_before` (the sheet as shipped: a re-encode keeps its byte budget and about its quality)."""
    import io

    def enc(q):
        b = io.BytesIO()
        Image.fromarray(arr, 'RGBA').save(b, 'WEBP', quality=q, method=6)
        return b.getvalue()

    if rects is not None:
        enc = lambda q: encode_clean(arr, q, rects)  # noqa: E731
    best = None
    lo, hi = 75, 95
    while lo <= hi:
        q = (lo + hi) // 2
        data = enc(q)
        if len(data) <= size_before:
            best, lo = (q, data), q + 1
        else:
            hi = q - 1
    return best or (75, enc(75))


def fix(path, streaks=False):
    """Despills an existing sheet in place (re-encoded within its old byte size). Returns the quality."""
    arr = np.array(Image.open(path).convert('RGBA'))
    for x, y, w, h in cells(path):
        arr[y:y + h, x:x + w] = despill(arr[y:y + h, x:x + w], streaks)
    q, data = encode_matching(arr, os.path.getsize(path), cells(path))
    with open(path, 'wb') as f:
        f.write(data)
    return q


def mode_of(sheet):
    """'exempt' | 'clean' | 'streaks' | 'rim' for a sheet name (no extension), see the tables above."""
    art = sheet.split('-')[0]
    if art in EXEMPT:
        return 'exempt'
    if art in NOT_KEYED:
        return 'clean'
    return 'streaks' if sheet in STREAKS else 'rim'


def passes(row):
    return row['per10k'] <= LIMIT_PER10K and max(row['perFrame']) <= LIMIT_FRAME


def main():
    args = sys.argv[1:]
    if args[:1] == ['fix']:
        print('quality', fix(args[1], '--streaks' in args), json.dumps(scan(args[1])))
        return
    if args[:1] == ['fix-all']:
        # one-off for the sheets whose clips are not kept (IN_PLACE); a sheet that already passes the
        # scan is skipped, so a second run changes nothing
        for sheet in IN_PLACE:
            path = os.path.join(ANIM, sheet + '.webp')
            before = scan(path)
            if passes(before):
                print(f'{sheet:30s} passes, skipped', flush=True)
                continue
            size = os.path.getsize(path)
            q = fix(path, mode_of(sheet) == 'streaks')
            after = scan(path)
            print(f"{sheet:30s} {mode_of(sheet):7s} residue {before['residue']:6d} -> {after['residue']:4d} "
                  f"q{q} {size} -> {os.path.getsize(path)} B", flush=True)
        return
    if args[:1] == ['scan']:
        args = args[1:]
    as_json = '--json' in args
    files = [a for a in args if not a.startswith('--')] or sorted(glob.glob(os.path.join(ANIM, '*.webp')))
    if '--skip-exempt' in args:
        files = [f for f in files if mode_of(os.path.basename(f)[:-5]) != 'exempt']
    rows = [scan(f) for f in files]
    if as_json:
        print(json.dumps({'limits': {'per10k': LIMIT_PER10K, 'frame': LIMIT_FRAME}, 'exempt': EXEMPT,
                          'notKeyed': NOT_KEYED, 'rows': rows}))
    else:
        for r in rows:
            print(f"{r['sheet']:34s} {r['residue']:6d} = {r['per10k']:7.2f}/10k  max/frame {max(r['perFrame'])}")


if __name__ == '__main__':
    main()
