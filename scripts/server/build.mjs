import { build } from 'esbuild';
await build({
  entryPoints: ['src/server/gateway.ts'],
  outfile: '.challenge/handler.mjs',
  platform: 'node',
  target: 'node22',
  format: 'esm',
  bundle: true,
  packages: 'external',
});
