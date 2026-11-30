/** Static inventory of the exact enemy subset selected at battle boot (no renderer or sim run). */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { enemyArtKeys, runEnemyTypes } from '../src/render2d/enemyArtSet.ts';
import { parseManifest, parseSheetJson } from '../src/render2d/manifest.ts';

const root = resolve(import.meta.dirname, '../public/art2d');
const manifest = parseManifest(JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')));
const missing = new Set<string>();

function filesFor(keys: Iterable<string>): Set<string> {
  const files = new Set<string>();
  const add = (file: string | null | undefined): void => { if (file) files.add(file); };
  const sheet = (file: string | null | undefined): void => {
    if (!file) return;
    add(file);
    if (!existsSync(join(root, file))) return;
    const data = parseSheetJson(JSON.parse(readFileSync(join(root, file), 'utf8')), file.slice(file.lastIndexOf('/') + 1).replace(/\.json$/, '.png'));
    add(join(dirname(file), data.image));
  };
  for (const key of keys) {
    const art = manifest.enemies[key];
    add(art.file);
    add(art.back);
    add(art.mound);
    for (const file of art.frames ?? []) add(file);
    sheet(art.attack);
    sheet(art.death);
    sheet(art.sheet?.down);
    sheet(art.sheet?.up);
    sheet(art.sheet?.side);
  }
  return files;
}

function bytes(files: Iterable<string>): number {
  let total = 0;
  for (const file of files) {
    const path = join(root, file);
    if (existsSync(path)) total += statSync(path).size;
    else missing.add(file);
  }
  return total;
}

const allFiles = filesFor(Object.keys(manifest.enemies));
const allBytes = bytes(allFiles);
const islands = LEVELS_2D.map(level => {
  const types = runEnemyTypes(level);
  const keys = enemyArtKeys(manifest, types);
  const files = filesFor(keys);
  const payloadBytes = bytes(files);
  return {
    id: level.id,
    waves: level.waves.length,
    types: [...types].sort(),
    artKeys: [...keys].sort(),
    files: files.size,
    payloadBytes,
    savedComparedWithFullRosterBytes: allBytes - payloadBytes,
  };
});

console.log(JSON.stringify({
  note: 'Enemy art only: JSON descriptors and compressed image files, including spawn closure, default stand-in and soldiers. Excludes towers, maps, UI, heroes and GPU decoded memory. Network cache can reduce transfer bytes.',
  fullRoster: { keys: Object.keys(manifest.enemies).length, files: allFiles.size, payloadBytes: allBytes },
  missing: [...missing].sort(),
  islands,
}, null, 2));
if (missing.size) process.exitCode = 1;
