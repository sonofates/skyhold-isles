import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The short-story build (src/story/storyTier.ts); tests inject the full story where they need it.
  define: { __STORY_FULL__: 'false' },
  test: {
    environment: 'node',
    // Hermes runs Vitest with CI=true. One gate per run, never per worker.
    globalSetup: process.env.CI && process.env.CI !== 'false' ? ['tests/setup/determinism.ts'] : [],
    include: ['tests/**/*.test.ts'],
    // Lazy per-island tables (src/render2d/islandTable.ts) loaded up front for the sync getters.
    setupFiles: ['tests/setup/islandTables.ts'],
  },
});
