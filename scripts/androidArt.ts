// Capacitor runs this hook after copying dist into the native project's generated
// assets. Only the Android copy should change. Touch clients cap maps at 2x.
import { existsSync, readFileSync, realpathSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Manifest = Record<'maps' | 'overlays', Record<string, string>>;

/** Return a new manifest and the desktop-only bakes with a paired master. */
export function androidArt(source: Manifest): { manifest: Manifest; omit: string[] } {
  const manifest = { ...source, maps: { ...source.maps }, overlays: { ...source.overlays } };
  const omit: string[] = [];
  for (const files of [manifest.maps, manifest.overlays]) {
    for (const [key, file] of Object.entries(files)) {
      if (!key.endsWith('@3x')) continue;
      const master = key.slice(0, -3);
      if (!/^map-[\w-]+$/.test(master) || files[master] !== master + '.webp' || file !== key + '.webp') {
        throw new Error('Unexpected Android art pair: ' + key);
      }
      delete files[key];
      omit.push(file);
    }
  }
  return { manifest, omit };
}

if (process.env.CAPACITOR_PLATFORM_NAME === 'android' && process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const dir = resolve(root, 'android/app/src/main/assets/public/art2d');
  const index = join(dir, 'manifest.json');
  if (realpathSync(index) !== index) throw new Error('Expected a generated Android copy');
  const { manifest, omit } = androidArt(JSON.parse(readFileSync(index, 'utf8')));
  for (const file of omit) {
    if (!existsSync(join(dir, file.replace('@3x', '')))) throw new Error('Missing master for ' + file);
  }
  const bytes = omit.reduce((sum, file) => sum + statSync(join(dir, file)).size, 0);
  writeFileSync(index, JSON.stringify(manifest));
  for (const file of omit) unlinkSync(join(dir, file));
  console.log('Android: omitted ' + omit.length + ' desktop textures (' + bytes + ' bytes)');
}
