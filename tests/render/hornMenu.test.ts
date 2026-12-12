import { Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import type { LoadedArt } from '../../src/render2d/assets2d.ts';
import { Hud } from '../../src/render2d/hud.ts';
import { hornSideBox } from '../../src/render2d/hornSpot.ts';
import { evenAngles, layoutRadial, NO_INSETS } from '../../src/render2d/uiLayout.ts';

function phoneHud(): Hud {
  const t = Texture.EMPTY;
  const hud = new Hud({ ui: { plaque: t, heart: t, gold: t, banner: t, button: t, horn: t } } as LoadedArt);
  const horn = { x: 806, y: 300, r: 24 };
  const hornBox = hornSideBox(horn.x, horn.y, horn.r, { labelW: 52, labelH: 20, secsH: 16 }, 'left');
  hud.setHornPlacement({ horn, hornBox, shape: 'left' });
  return hud;
}

describe('tower menu over the wave horn', () => {
  it('removes the covered wave target on the rightmost plot and restores it on close', () => {
    const hud = phoneHud();
    const { x, y } = hud.hornPosition;
    const ring = layoutRadial(725, 216, evenAngles(8), 25, 25 * 0.62, 844, 390, NO_INSETS, []);
    expect(hud.hit(x, y)).toBe('horn');
    hud.syncHornVisibility({ box: ring.box, tooltip: null });
    expect(hud.hornVisible).toBe(false);
    expect(hud.hit(x, y)).toBeNull();
    hud.syncHornVisibility(null);
    expect(hud.hornVisible).toBe(true);
    expect(hud.hit(x, y)).toBe('horn');
  });

  it('keeps a distant horn usable unless the menu tooltip obscures its Start or bonus label', () => {
    const hud = phoneHud();
    const { x, y } = hud.hornPosition;
    const box = { x: 280, y: 116, w: 220, h: 212 };
    hud.syncHornVisibility({ box, tooltip: null });
    expect(hud.hit(x, y)).toBe('horn');
    hud.syncHornVisibility({ box, tooltip: { x: 510, y: 165, w: 220, h: 142 } });
    expect(hud.hit(x, y)).toBeNull();
    hud.syncHornVisibility({ box, tooltip: null });
    expect(hud.hit(x, y)).toBe('horn');
  });
});
