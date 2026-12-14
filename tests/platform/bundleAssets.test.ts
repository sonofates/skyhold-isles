import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it, expect } from 'vitest';
import { checkBundle } from '../../scripts/checkBundle.mjs';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';

it('checks actual files and references inside an edition without making paid content a demo dependency', () => {
  const root = mkdtempSync(join(tmpdir(), 'skyhold-assets-'));
  const write = (key: string, value = 'x') => writeFileSync(join(root, key), value);
  try {
    mkdirSync(join(root, 'art2d/ui'), { recursive: true });
    const maps: Record<string, string> = {}, overlays: Record<string, string> = {};
    for (const level of LEVELS_2D.slice(0, 10)) {
      const layout = level.layout2d!;
      maps[layout.image] = layout.image + '.webp';
      write('art2d/' + maps[layout.image]);
      write('art2d/ui/island-' + level.id + '.webp');
      for (const gate of layout.gates ?? []) if (gate.front) {
        overlays[gate.front.art] = gate.front.art + '.webp';
        write('art2d/' + overlays[gate.front.art]);
      }
    }
    write('art2d/manifest.json', JSON.stringify({ maps, overlays }));
    write('counts.js');
    write('index.html', '<script src="main.js"></script>');
    write('main.js');
    write('2d.html');
    expect(() => checkBundle(root, 'demo')).not.toThrow();
    write('main.js', 'fetch("/art2d/map-i39-layered.webp")');
    write('2d.html', '<img src="/art2d/story-full/odo-cart.webp">');
    write('art2d/frames.json', '{"image":"missing.webp"}');
    write('main.css', 'div {background:url(/missing.png)}');
    for (const name of ['map-i39-layered.webp', 'odo-cart.webp', 'missing.webp', 'missing.png'])
      expect(() => checkBundle(root, 'demo')).toThrow(name);
    write('main.js', '');
    expect(() => checkBundle(root, 'demo')).toThrow('index.html -> main.js');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
