import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { listFilesAsUrls, planPrecache, readPublicFile, renderServiceWorker } from './scripts/pwa/swBuilder.ts';

const ROOT = fileURLToPath(new URL('.', import.meta.url));

/** Emits dist/sw.js (versioned by a hash of every shipped file) for offline play + update prompts. */
function skyholdServiceWorker(): Plugin {
  const publicDir = resolve(ROOT, 'public');
  return {
    name: 'skyhold-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const template = readFileSync(resolve(ROOT, 'pwa/sw.template.js'), 'utf8');
      const publicUrls = listFilesAsUrls(publicDir).filter(
        u => u !== '/sw.js' && !u.startsWith('/art2d/') && !u.startsWith('/models/kenney/'),
      );
      const plan = planPrecache({
        bundleFiles: Object.keys(bundle),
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
      if (!dir) return;
      const output = resolve(ROOT, dir);
      if (output === resolve(ROOT, 'public')) throw new Error('Refusing to strip source artwork');
      copyFileSync(resolve(output, '2d.html'), resolve(output, 'index.html'));
      rmSync(resolve(output, 'models/kenney'), { recursive: true, force: true });
      rmSync(resolve(output, 'art2d/ui/title/logo-tr.webp'), { force: true });
      if (!full) rmSync(resolve(output, 'art2d/story-full'), { recursive: true, force: true });
      execFileSync(process.execPath, ['--import', 'tsx', 'scripts/checkBundle.mjs', full ? 'desktop' : 'web', output], {
        cwd: ROOT, stdio: 'inherit',
      });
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
        input: { slice2d: resolve(ROOT, '2d.html') },
        output: {
          // Match only the named modules. Pulling their dependencies into the same group
          // would make the 2D title load renderer code through Vite's preload helper.
          // Leave Pixi's WebGL, WebGPU and canvas backends as separate on-demand imports.
          codeSplitting: {
            includeDependenciesRecursively: false,
            groups: [
              { name: 'preload', test: /vite\/preload-helper/, priority: 3 },
              { name: 'sim', test: /\/src\/sim\// },
              { name: 'battle-ui', test: /\/src\/render2d\/(hud|buildRing|uiKit|endPanel|hudText|qaText)\.ts$/ },
            ],
          },
        },
      },
    },
  };
});
