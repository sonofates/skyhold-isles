"""Compare two qa/ui4kshots.mjs runs (docs/handoff-ui4k.md).

Usage: python3 qa/ui4kcompare.py [--raw=/tmp/ui4k-qa] [--before=before] [--after=after] [--out=docs/ui4k-shots]

Per screen x size:
  layout  — the layout fingerprints (every visible DOM box + font size, `--s`, the Pixi HUD pieces and
            slots) are identical before / after
  dom px  — differing pixels of the DOM-only screenshots (canvas hidden, CSS animations off)
  full    — mean absolute difference of the full screenshots (the canvas animates: never 0, informational)
Proportionality (after run): every DOM box at 3840x2160 / 2560x1440 against the 1920x1080 box x 2 / x 4/3.
Writes <out>/<screen>-<size>.jpg (before | after side by side, scaled) and <out>/report.md.
"""
import json
import os
import sys

from PIL import Image, ImageChops, ImageStat

args = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
RAW = args.get('raw', '/tmp/ui4k-qa')
B = os.path.join(RAW, args.get('before', 'before'))
A = os.path.join(RAW, args.get('after', 'after'))
OUT = args.get('out', 'docs/ui4k-shots')
SCREENS = (args.get('screens') or 'title,map,brief,battle,pause,settings,end').split(',')
SIZES = ['1366x768', '1920x1080', '2560x1440', '3840x2160', '932x430']
os.makedirs(OUT, exist_ok=True)


def load(d, name):
    p = os.path.join(d, name)
    return json.load(open(p)) if os.path.exists(p) else None


def layout_same(fb, fa):
    if fb is None or fa is None:
        return None, 'missing'
    if round(fb['units']['s'], 4) != round(fa['units']['s'], 4):
        return False, f"--s {fb['units']['s']:.3f} -> {fa['units']['s']:.3f}"
    if fb['hud'] != fa['hud']:
        return False, 'Pixi HUD layout differs'
    bb, ba = fb['boxes'], fa['boxes']
    if [b['n'] for b in bb] != [b['n'] for b in ba]:
        nb, na = [b['n'] for b in bb], [b['n'] for b in ba]
        gone = [n for n in dict.fromkeys(nb) if nb.count(n) > na.count(n)]
        new = [n for n in dict.fromkeys(na) if na.count(n) > nb.count(n)]
        return False, f'{len(bb)} -> {len(ba)} boxes; fewer {gone[:4]} more {new[:4]}'
    diff = [(x, y) for x, y in zip(bb, ba) if x != y]
    if diff:
        worst = max(max(abs(x[p] - y[p]) for p in ('x', 'y', 'w', 'h')) for x, y in diff)
        names = list(dict.fromkeys(x['n'] for x, _ in diff))
        return False, f"{len(diff)}/{len(bb)} boxes moved (max {worst:.2f}px): {', '.join(names[:5])}"
    return True, f'{len(bb)} boxes'


def dom_diff(pb, pa):
    if not (os.path.exists(pb) and os.path.exists(pa)):
        return None
    ib, ia = Image.open(pb).convert('RGB'), Image.open(pa).convert('RGB')
    if ib.size != ia.size:
        return -1
    d = ImageChops.difference(ib, ia).convert('L').point(lambda v: 255 if v > 0 else 0)
    return d.histogram()[255]


def full_mad(pb, pa):
    if not (os.path.exists(pb) and os.path.exists(pa)):
        return None
    ib, ia = Image.open(pb).convert('RGB'), Image.open(pa).convert('RGB')
    if ib.size != ia.size:
        return None
    return sum(ImageStat.Stat(ImageChops.difference(ib, ia)).mean) / 3


def side_by_side(pb, pa, out):
    if not (os.path.exists(pb) and os.path.exists(pa)):
        return
    ib, ia = Image.open(pb).convert('RGB'), Image.open(pa).convert('RGB')
    w = 800 if ib.width >= ib.height else 400
    k = w / ib.width
    ib = ib.resize((w, round(ib.height * k)), Image.LANCZOS)
    ia = ia.resize((w, round(ia.height * k)), Image.LANCZOS)
    g = Image.new('RGB', (w * 2 + 8, ib.height), (255, 255, 255))
    g.paste(ib, (0, 0))
    g.paste(ia, (w + 8, 0))
    g.save(out, quality=72)


def proportion(screen, size, k):
    fr, fa = load(A, f'{screen}-1920x1080.json'), load(A, f'{screen}-{size}.json')
    if fr is None or fa is None:
        return None
    # Match boxes by name + occurrence; names whose count differs between the sizes (map labels,
    # chapter dots that depend on the screen) are skipped.
    def groups(boxes):
        g = {}
        for b in boxes:
            g.setdefault(b['n'], []).append(b)
        return g
    gr, ga = groups(fr['boxes']), groups(fa['boxes'])
    pairs, skipped = [], 0
    for n, lst in gr.items():
        if len(ga.get(n, [])) == len(lst):
            pairs += list(zip(lst, ga[n]))
        else:
            skipped += len(lst)
    bad = []
    for r, a in pairs:
        for p in ('w', 'h'):
            want = r[p] * k
            if abs(a[p] - want) > max(3, 0.04 * want):
                bad.append(f"{a['n']}.{p} {a[p]:.0f} (want {want:.0f})")
        if r['f'] and abs(a['f'] - r['f'] * k) > max(1, 0.06 * r['f'] * k):
            bad.append(f"{a['n']} font {a['f']:.1f} (want {r['f'] * k:.1f})")
    s = f"--s {fa['units']['s']:.2f} = {fa['units']['s'] / fr['units']['s']:.3f}x; {len(pairs)} boxes matched ({skipped} skipped), {len(bad)} off"
    if bad:
        s += ': ' + '; '.join(list(dict.fromkeys(bad))[:6])
    return s


rows = ['| screen | size | layout before = after | DOM-layer px differing | full-shot mean diff |', '|---|---|---|---|---|']
for sc in SCREENS:
    for sz in SIZES:
        name = f'{sc}-{sz}'
        same, why = layout_same(load(B, name + '.json'), load(A, name + '.json'))
        dd = dom_diff(os.path.join(B, name + '-dom.png'), os.path.join(A, name + '-dom.png'))
        mad = full_mad(os.path.join(B, name + '.png'), os.path.join(A, name + '.png'))
        side_by_side(os.path.join(B, name + '.png'), os.path.join(A, name + '.png'), os.path.join(OUT, name + '.jpg'))
        lay = 'missing' if same is None else ('identical' if same else 'CHANGED')
        rows.append(f"| {sc} | {sz} | {lay} ({why}) | {'-' if dd is None else dd} | {'-' if mad is None else f'{mad:.2f}'} |")
prop = ['| screen | 2560x1440 vs 1080p x 4/3 | 3840x2160 vs 1080p x 2 |', '|---|---|---|']
for sc in SCREENS:
    prop.append(f'| {sc} | {proportion(sc, "2560x1440", 4 / 3)} | {proportion(sc, "3840x2160", 2)} |')
report = '# UI 4K: before / after\n\n' + '\n'.join(rows) + '\n\n## Proportionality (after)\n\n' + '\n'.join(prop) + '\n'
open(os.path.join(OUT, 'report.md'), 'w').write(report)
print(report)
