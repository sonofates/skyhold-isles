#!/usr/bin/python3
"""Cut the Omni death clips of the 15 chapter-1/2 regular foes, plus the Dusk Hound / Veilcaster
attack re-shoots, into the game's sheets.

usage: python3 tools/sprites/omni_deaths.py <clip_dir> [job ...]
  <clip_dir>  the 17 Omni 1.2 Flash clips (grunt-death.mp4 ... boss-death.mp4, dh-attack2.mp4,
              vc-attack2.mp4; see docs/handoff-omni-deaths.md). They are not in git (17 × 3-5 MB).
  job         <art>-death for the 15 arts below, dh-attack2, vc-attack2 (default: all)

Same pattern as tools/sprites/omni_units.py. Writes public/art2d/anim/<art>-death.{webp,json} and
duskhound-attack / veilcaster-attack.{webp,json}; the PNG and preview GIF of each cut stay in a temp
folder (printed). Every flag is documented in tools/sprites/veo_to_sheet.py.

- Deaths: hand-picked source frames (24 fps) from the collapse to the first settled frame, played
  at 12 fps, ending on the still pile. --fig-px = the walk "down" sheet's median figure height:
  the renderer draws a death with the walk sprite's px scale (EnemyLayer.playDeath).
  --core 1 keeps small debris near the pile (pebbles, shell bits) and drops the clip's cast shadow.
- Flyers (kite, carrier): the renderer lowers the death clip from the flight height to the shadow,
  so --track-y takes the clip's own fall out (each frame's bottom sits on the anchor).
- Attacks: frame 0 close to the walk pose (the renderer scales attack frame 0 to the walk figure,
  figScale), count / 12 <= the ENEMY_MELEE interval (hound 0.87 s, caster 1.25 s), `impact` = the
  contact frame.
"""
import json, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / 'tools/sprites/veo_to_sheet.py'
ART = ROOT / 'public/art2d'
ANIM = ART / 'anim'

DTH = ['--unmix', '--max-seconds', '6', '--core', '1', '--fixed-anchor', '--play-fps', '12', '--alpha-floor', '6']
# --despill (tools/sprites/key_fringe.py) on every death but the violet foes, whose pink-hued edges are
# their own paint (Hexer robes and orb, Blinker rift wisps); see key_fringe.EXEMPT
NO_DESPILL = {'hexer-death', 'blinker-death'}
ATK = ['--unmix', '--max-seconds', '8', '--core', '3', '--fixed-anchor', '--play-fps', '12']

# job: (manifest art id, source clip, extra flags). Comments: what the picked frames show.
JOBS = {
    # staggers back, drops the sword (~44), kneels, topples onto the glider pack (settled ~104)
    'raider-death': ('raider', 'grunt-death.mp4', ['--pick', '0,8,16,26,36,42,46,50,56,64,72,80,84,88,92,96,100,104']),
    # trips, falls forward (the clip's somersault at src 28-37 is skipped: it pops upright at 36),
    # dives, sprawls face down, the scarf settles (settled ~78). The clip is 12 fps doubled: even
    # frames. Src 50-56 are skipped: a pink-white dust burst at the landing keys as pink paint
    'runner-death': ('runner', 'runner-death.mp4', ['--pick', '0,8,14,20,22,24,26,40,42,44,46,48,58,62,66,70,76,84']),
    # reels, the shield slips and falls flat (~56), one knee, crashes forward onto it (settled ~104)
    'brute-death': ('brute', 'brute-death.mp4', ['--pick', '0,8,16,26,36,42,46,50,54,60,68,76,82,86,90,94,99,104']),
    # canopy tears (~28) and folds in, rider goes limp, kite and rider crash into a heap (settled ~76).
    # The rider's red scarf drifts down from the top edge of the clip (src 55-68) and lands on the heap:
    # --drop-floating clears it while it is still apart (it entered cut by the clip edge)
    'kite-death': ('kite', 'kite-death.mp4', ['--track-y', '--drop-floating', '55,57,59,61,63,65', '--pick',
                                              '20,28,31,34,38,42,46,50,53,55,57,59,61,63,65,76,80']),
    # the lantern's green glow goes dark, leans on the staff, crumples on its side (settled ~107). The
    # glow flare (src 14-36) keys with a pink ring round the green light (also with --glow, which is
    # for warm light): skipped, the lantern goes dark between src 12 and 38
    'healer-death': ('healer', 'healer-death.mp4', ['--pick', '0,6,12,38,44,50,56,62,68,72,76,80,83,86,90,96,102,108']),
    # glowing cracks spread, the shell bursts (~56) into cooling pieces, the glow fades (settled ~128).
    # --glow keeps the burst flash and sparks as warm light (not salmon paint)
    'splitter-death': ('splitter', 'splitter-death.mp4', ['--glow', '--glow-reach', '24', '--pick',
                                                          '0,16,32,46,52,56,59,62,65,68,72,77,83,90,100,112,126']),
    # the blue rune flickers and dims (~56), staggers, drops to the knees, falls over the shield (settled ~96)
    'warden-death': ('warden', 'warden-death.mp4', ['--pick', '0,10,20,30,38,48,56,64,70,74,78,81,84,87,90,94,100']),
    # the clip turns the mole to face the camera and ~1.2x bigger at src 32 (the top-down walk pose is
    # src 0-28): the cut starts there, so --fig-px scales that pose (and the pile) to the walking mole.
    # wobbles, rolls onto its side, claws curled (settled ~84)
    'burrower-death': ('burrower', 'burrower-death.mp4', ['--pick', '32,35,38,42,46,50,53,56,59,62,65,68,71,74,77,80,84,88']),
    # punctured, wrinkles, deflates and slumps over the basket (settled ~83). The puncture's smoke
    # puff (src 8-42) keys pink and pushed the frame up: skipped, the cut jumps from the hover to the
    # deflating balloon (the kill puff covers it)
    # --clip-box: the wicker bits falling off (src 44-54) would hang below the ground line and widen
    # the frame; they fade out at the box sides and are cut at the ground
    'carrier-death': ('carrier', 'carrier-death.mp4', ['--track-y', '--clip-box', '-140,-400,140,6', '--pick', '0,4,44,46,48,50,52,54,57,60,63,66,69,72,75,78,81,84']),
    # rift wisps sputter out, clutches the chest, knees, falls on the side, dagger beside (settled ~108)
    'blinker-death': ('blinker', 'blinker-death.mp4', ['--pick', '0,8,16,24,32,42,52,60,68,76,84,88,92,96,100,104,108,112']),
    # lava cracks flare and go dark (~40), sways, breaks into a boulder pile (settled ~104). The flare
    # is kept as paint: --glow turned its aura into a dark haze; --edge 1 drops the pale rim the
    # flare leaves on the silhouette
    'golem-death': ('golem', 'golem-death.mp4', ['--edge', '1', '--pick',
                                                 '0,10,18,24,28,32,38,46,54,62,68,74,80,86,92,98,104,108']),
    # jolts (src 10-14, a white hit-flash starburst, are skipped), flips on its back, legs twitch and
    # curl (settled ~100)
    'mite-death': ('mite', 'mite-death.mp4', ['--pick', '0,6,16,24,28,31,34,37,40,48,58,68,78,86,90,94,98,104']),
    # the staff's violet glow fizzles, doubles over, the staff falls (~52), crumples into robes (settled ~88)
    'hexer-death': ('hexer', 'hexer-death.mp4', ['--pick', '0,10,20,30,38,44,48,52,56,62,68,72,75,78,81,84,88,92']),
    # last lightning crackle (16-28), dies out, the storm body thins, the armour plates clatter into a
    # pile (settled ~84)
    'tempest-death': ('tempest', 'tempest-death.mp4', ['--pick', '0,8,16,20,24,28,34,42,50,55,59,62,65,68,71,74,78,84']),
    # roars, staggers, drops the axe (~56), falls to the knees, topples forward under the banner (settled ~120)
    'boss-death': ('boss', 'boss-death.mp4', ['--pick', '0,10,20,32,44,52,56,60,64,70,78,88,98,102,105,108,111,114,118,124']),
}
for name, (art, clip, extra) in list(JOBS.items()):
    JOBS[name] = (f'{art}-death', clip, DTH + ([] if name in NO_DESPILL else ['--despill']) + extra + ['--fig-px', f'FIG:{art}'])

# Attack re-shoots (replace the omni_units.py cuts dh-attack / vc-attack, see the handoff).
# Hound: three-quarter stance (src 2, the start plate = walk pose), turns to profile, coils low
# (src 14-25, kept now: the hound stays the same size), lunges sideways, jaws snap at src 38, then
# the second cycle's step back to the stance (src 170, 180). 10 = 0.83 s (blow every 0.87 s).
JOBS['dh-attack2'] = ('duskhound-attack', 'dh-attack2.mp4',
                      ATK + ['--glow', '--glow-reach', '30', '--pick', '2,14,20,25,29,33,38,42,170,180', '--impact', '6'])
# Caster: three-quarter throughout (no straight-to-camera frames): stance, raises the staff (src
# 12-32), thrusts (veil whips out, contact src 45), holds, lowers back (src 92). 15 = 1.25 s (every 1.25 s)
JOBS['vc-attack2'] = ('veilcaster-attack', 'vc-attack2.mp4',
                      ATK + ['--pick', '0,12,18,23,28,32,36,40,45,50,58,68,76,84,92', '--impact', '8'])


# WebP quality: 85 (the ch4/5 cuts used 90, but these figures are cut at the larger walk px scale of
# the first 15 foes, 210-260 px tall, so 90 gave 450-800 KB sheets); lower for the widest ones.
# --alpha-floor 6 drops the invisible haze (< 2.4 % opacity) the resize leaves: ~6-12 % smaller, so the
# kite (the widest canopy) fits 450 KiB at q80 (441 KiB; it was 471 KiB at q78 without the floor).
QUALITY = {'splitter-death': 80, 'kite-death': 80, 'hexer-death': 82, 'dh-attack2': 90, 'vc-attack2': 90}


def walk_fig(art: str) -> int:
    """Median figure height (alpha > 128 bbox) of the art's walk "down" sheet, in sheet px."""
    from PIL import Image
    manifest = json.loads((ART / 'manifest.json').read_text())
    sheet_json = ART / manifest['enemies'][art]['sheet']['down']
    meta = json.loads(sheet_json.read_text())
    if meta.get('figureH'):
        return int(meta['figureH'])
    img = Image.open(ANIM / meta.get('image', sheet_json.with_suffix('.webp').name)).convert('RGBA')
    fw, fh, cols = meta['frameW'], meta['frameH'], meta['cols']
    hs = []
    for k in range(meta['count']):
        cell = img.crop(((k % cols) * fw, (k // cols) * fh, (k % cols + 1) * fw, (k // cols + 1) * fh))
        bb = cell.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()
        if bb:
            hs.append(bb[3] - bb[1])
    return sorted(hs)[len(hs) // 2]


def main():
    clips = Path(sys.argv[1])
    which = sys.argv[2:] or list(JOBS)
    tmp = Path(tempfile.mkdtemp(prefix='omni-deaths-'))
    for name in which:
        out, clip, flags = JOBS[name]
        flags = list(flags)
        for i, f in enumerate(flags):
            if f.startswith('FIG:'):
                flags[i] = str(walk_fig(f[4:]))
        q = QUALITY.get(name, 85)
        subprocess.run(['python3', str(TOOL), str(clips / clip), str(tmp / out), *flags, '--webp', str(q)], check=True,
                       stdout=subprocess.DEVNULL)
        meta = json.loads((tmp / f'{out}.json').read_text())
        meta.pop('loop', None); meta.pop('loopScore', None)  # hand-picked frames: record them instead
        meta['frames'] = [int(v) for v in flags[flags.index('--pick') + 1].split(',')]
        if '--fig-px' in flags:  # the walk "down" figure height the first frame was scaled to
            meta['figPx'] = int(flags[flags.index('--fig-px') + 1])
        meta['image'] = f'{out}.webp'
        (ANIM / f'{out}.webp').write_bytes((tmp / f'{out}.webp').read_bytes())
        (ANIM / f'{out}.json').write_text(json.dumps(meta, indent=1) + '\n')
        print(name, json.dumps({k: meta.get(k) for k in ('frameW', 'frameH', 'count', 'fps', 'anchor', 'impact', 'figureH')}),
              (ANIM / f'{out}.webp').stat().st_size, 'bytes', flush=True)
    print('pngs + preview gifs:', tmp)


if __name__ == '__main__':
    main()
