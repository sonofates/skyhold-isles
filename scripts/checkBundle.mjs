import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { argv } from 'node:process';
import { log } from 'node:console';
import { DEMO_IDS } from '../src/challenge/ids.ts';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { storyBeats } from '../src/render2d/ui/storyBeats.ts';
import { FULL_STORY } from '../src/story/full/index.ts';

const asset = /\.(?:avif|webp|png|gif|jpe?g|svg|ico|json|webmanifest|otf|ttf|woff2?|mp[34]|webm|ogg|wav|m4a|wasm|js|css|html)$/i;

// Check the bytes that will ship. A file in public/ cannot satisfy a missing
// reference in an edition, nor can a neighbouring output directory.
export function checkBundle(dir, edition, inventory = []) {
  if (!['demo', 'web', 'desktop'].includes(edition)) throw Error('Unknown edition ' + edition);
  const demo = edition === 'demo';
  const desktop = edition === 'desktop';
  const files = new Set(readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile()).map(f => posix.relative(resolve(dir), resolve(f.parentPath, f.name))));
  const read = name => readFileSync(resolve(dir, name), 'utf8');
  const checked = new Set();
  const errors = new Set();
  function requireAsset(raw, owner, base = dirname(owner)) {
    if (!raw || /^(?:[a-z]+:|\/\/|#)/i.test(raw)) return;
    const path = decodeURIComponent(raw.split(/[?#]/)[0]);
    if (!path) return;
    const key = posix.normalize(path.startsWith('/') ? path.slice(1) : posix.join(base, path));
    if (!files.has(key) || statSync(resolve(dir, key)).size === 0) errors.add(owner + ' -> ' + key);
    checked.add(key);
  }
  function visit(data, owner, base) {
    if (typeof data === 'string' && asset.test(data.split(/[?#]/)[0])) requireAsset(data, owner, base);
    else if (data && typeof data === 'object') {
      for (const [key, value] of Object.entries(data)) {
        // Animator metadata records the source video, never loaded by the game.
        if (key !== 'source' || !data.image) visit(value, owner, base);
      }
    }
  }
  for (const name of files) {
    if (name.startsWith('models/kenney/') || (!desktop && name.startsWith('art2d/story-full/')))
      errors.add('Unexpected ' + name);
    if (/\.(json|webmanifest)$/.test(name)) {
      visit(JSON.parse(read(name)), name, dirname(name));
      continue;
    }
    if (!/\.(html|css|js|svg)$/.test(name)) continue;
    const src = read(name);
    if (name.endsWith('.html') || name.endsWith('.svg')) {
      for (const [, path] of src.matchAll(/\b(?:src|href|poster)=["']([^"']+)["']/gi)) {
        if (asset.test(path.split(/[?#]/)[0])) requireAsset(path, name);
      }
      for (const [, path] of src.matchAll(/<meta [^>]*(?:og:image|twitter:image)["'][^>]*content=["']([^"']+)/gi)) {
        requireAsset(path.replace(/^https:\/\/skyhold-isles-rescue-stage\.vercel\.app\//, '/'), name);
      }
    }
    for (const [, path] of src.matchAll(/\burl\(\s*["']?([^'"\s)]+)["']?\s*\)/gi)) {
      if (asset.test(path.split(/[?#]/)[0])) requireAsset(path, name);
    }
    if (name.endsWith('.js')) {
      // Vite import chunks, URL literals, embedded island tables and the SW precache.
      for (const token of src.matchAll(/["'\x60]((?:\/|\.\.?\/)?[\w@./-]+\.[a-z0-9]+(?:[?#][^"'\x60\s]*)?)["'\x60]/gi)) {
        const path = token[1];
        if (!asset.test(path.split(/[?#]/)[0]) || !/[\w-]\./.test(path)) continue;
        // Vite's JSON glob keys point to lazy JS chunks, checked separately.
        if (/^\.\.\/data\/(mapAnim|mapLife|ambientFx)\/\w+\.json$/.test(path) &&
            src[token.index + token[0].length] === ':') continue;
        // Pixi's export filename is a download target.
        if (path === 'image.png' && src.slice(token.index - 60, token.index).includes('.download=')) continue;
        const base = /^(assets|fonts|icons|art2d)\//.test(path) ? '.' :
          path.startsWith('.') || /\.(js|css|html)$/.test(path) ? dirname(name) : 'art2d';
        requireAsset(path, name, base);
      }
    }
  }
  for (const file of ['2d.html', 'index.html', 'art2d/manifest.json', ...(demo ? ['counts.js'] : ['sw.js'])])
    requireAsset(file, 'entry', '.');
  // Includes dynamically resolved sprites, UI variants, fonts and lazy tables.
  // Demo inventory is deliberately restricted to its build allowlist.
  if (!demo) {
    for (const file of readdirSync('public', { recursive: true, withFileTypes: true })) {
      if (!file.isFile()) continue;
      const name = posix.relative(resolve('public'), resolve(file.parentPath, file.name));
      if (name.startsWith('models/kenney/') || name === 'art2d/ui/title/logo-tr.webp' ||
          (!desktop && name.startsWith('art2d/story-full/'))) continue;
      if (asset.test(name)) requireAsset(name, 'public', '.');
    }
  }
  for (const path of inventory) requireAsset(path, 'demo allowlist', '.');
  const art = JSON.parse(read('art2d/manifest.json'));
  // Resolve dynamic paths with the same content tables the game uses.
  for (const level of LEVELS_2D) {
    const { id, layout2d: layout } = level;
    if (demo && !DEMO_IDS.includes(id)) {
      if (art.maps[layout.image] || files.has('art2d/' + layout.image + '.webp')) errors.add('Unexpected demo map ' + id);
      continue;
    }
    if (!art.maps[layout.image]) errors.add(id + ' -> missing map ' + layout.image);
    for (const gate of layout.gates ?? []) {
      if (gate.front && !art.overlays[gate.front.art]) errors.add(id + ' -> missing overlay ' + gate.front.art);
    }
    requireAsset('/art2d/ui/island-' + id + '.webp', id);
    if (!demo) for (const part of ['intro', 'outro']) {
      visit(storyBeats(level, part), id, '.');
    }
  }
  if (desktop) visit(FULL_STORY, 'desktop story', '.');
  if (errors.size) throw Error(edition + ' bundle has ' + errors.size + ' invalid references:\n' + [...errors].sort().join('\n'));
  log(edition, checked.size, 'asset paths verified');
}

if (argv[1] && resolve(argv[1]) === fileURLToPath(import.meta.url)) checkBundle(argv[3], argv[2]);
