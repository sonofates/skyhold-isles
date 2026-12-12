import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type Rollup } from 'vite';
import { listFilesAsUrls, planPrecache, readPublicFile, renderServiceWorker } from './scripts/pwa/swBuilder.ts';

const ROOT = fileURLToPath(new URL('.', import.meta.url));

type Bundle = Rollup.OutputBundle;

/**
 * Output files reachable only from the `from` HTML entry (not from `other`): JS chunks plus the
 * CSS/assets they import. Used to keep the 2D slice out of the 3D game's precache.
 */
function chunksOnlyReachableFrom(bundle: Bundle, from: string, other: string): Set<string> {
  const reach = (html: string): Set<string> => {
    const seen = new Set<string>();
    const stack: string[] = [];
    for (const [file, out] of Object.entries(bundle)) {
      if (out.type === 'chunk' && out.isEntry && out.facadeModuleId?.endsWith('/' + html)) stack.push(file);
    }
    while (stack.length > 0) {
      const f = stack.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      const out = bundle[f];
      if (!out || out.type !== 'chunk') continue;
      const meta = (out as { viteMetadata?: { importedCss?: Set<string>; importedAssets?: Set<string> } }).viteMetadata;
      for (const dep of [...out.imports, ...out.dynamicImports, ...(meta?.importedCss ?? []), ...(meta?.importedAssets ?? [])]) {
        stack.push(dep);
      }
    }
    return seen;
  };
  const a = reach(from);
  const b = reach(other);
  if (b.size === 0) return new Set();
  return new Set([...a].filter((f) => !b.has(f)));
}

/** Emits dist/sw.js (versioned by a hash of every shipped file) for offline play + update prompts. */
function skyholdServiceWorker(): Plugin {
  const publicDir = resolve(ROOT, 'public');
  return {
    name: 'skyhold-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const template = readFileSync(resolve(ROOT, 'pwa/sw.template.js'), 'utf8');
      // The 2D slice (2d.html, its chunks and public/art2d) is not part of the offline 3D game.
      const publicUrls = listFilesAsUrls(publicDir).filter((u) => u !== '/sw.js' && !u.startsWith('/art2d/'));
      const only2d = chunksOnlyReachableFrom(bundle, '2d.html', 'index.html');
      const plan = planPrecache({
        bundleFiles: Object.keys(bundle).filter((f) => f !== '2d.html' && !only2d.has(f)),
        publicUrls,
        publicContent: (u) => readPublicFile(publicDir, u),
        salt: template,
      });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: renderServiceWorker(template, plan) });
    },
  };
}

/**
 * Full-story paintings (`public/art2d/story-full/`, src/story/) ship only in the desktop build: every
 * other build drops the folder from its own output after Vite copied `public/`.
 */
function stripFullStoryArt(full: boolean): Plugin {
  return {
    name: 'skyhold-strip-full-story-art',
    apply: 'build',
    writeBundle({ dir }) {
      if (full || !dir) return;
      const output = resolve(ROOT, dir);
      if (output === resolve(ROOT, 'public')) throw new Error('Refusing to strip source artwork');
      rmSync(resolve(output, 'art2d/story-full'), { recursive: true, force: true });
    },
  };
}

export default defineConfig(({ mode }) => {
  // `vite build --mode desktop` (npm run build:desktop) = the Steam / desktop build: the full story is
  // compiled in (src/story/storyTier.ts). Web and mobile (`npm run build`) carry the short story only.
  const fullStory = mode === 'desktop';
  return {
    define: { __STORY_FULL__: JSON.stringify(fullStory) },
    plugins: [skyholdServiceWorker(), stripFullStoryArt(fullStory)],
    build: {
      rollupOptions: {
        // index.html = the Three.js game (unchanged); 2d.html = the Pixi 2D slice (art-2d P0).
        input: {
          main: resolve(ROOT, 'index.html'),
          slice2d: resolve(ROOT, '2d.html'),
        },
        output: {
          // Match only the named modules. Pulling their dependencies into the same group
          // would make the 2D title load renderer code through Vite's preload helper.
          // Leave Pixi's WebGL, WebGPU and canvas backends as separate on-demand imports.
          codeSplitting: {
            includeDependenciesRecursively: false,
            groups: [
              { name: 'preload', test: /vite\/preload-helper/, priority: 3 },
              { name: 'three-core', test: /\/three\/build\/three\.core\.js$/, priority: 2 },
              { name: 'three', test: /\/node_modules\/three\//, priority: 1 },
              { name: 'effects', test: /\/node_modules\/(postprocessing|n8ao)\// },
              { name: 'sim', test: /\/src\/sim\// },
              { name: 'battle-ui', test: /\/src\/render2d\/(hud|buildRing|uiKit|endPanel|hudText|qaText)\.ts$/ },
            ],
          },
        },
      },
    },
  };
});
