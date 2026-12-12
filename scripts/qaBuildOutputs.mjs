// Run after npm run build:desktop. Build a separate web report and verify both outputs.
import assert from 'node:assert/strict';
import { log } from 'node:console';
import { execPath } from 'node:process';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const paintings = root => readdirSync(join(root, 'art2d/story-full'), { recursive: true }).filter(f => f.endsWith('.webp')).sort();
const expected = paintings('public');
assert.ok(expected.length > 0);
assert.deepEqual(paintings('dist'), expected, 'Build the desktop version first');
const web = mkdtempSync(join(tmpdir(), 'skyhold-web-check-'));
try {
  const report = JSON.parse(execFileSync(execPath, [
    '--import', 'tsx', 'scripts/bundleReport.ts', '--check', '--json', '--out=' + web,
  ], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }));
  assert.deepEqual(paintings('dist'), expected, 'The web report changed the desktop build');
  assert.ok(!existsSync(join(web, 'art2d/story-full')), 'The custom web build contains desktop paintings');
  // Count every emitted JS file, including sw.js (an asset, not a module chunk).
  const sizes = readdirSync(web, { recursive: true }).filter(f => f.endsWith('.js'))
    .map(f => f.replaceAll('\\', '/'))
    .map(f => [f, statSync(join(web, f)).size]).sort((a, b) => b[1] - a[1]);
  assert.ok(sizes.length > 0);
  assert.deepEqual(report.chunks, sizes.slice(0, 12));
  assert.equal(report.rows['total emitted'].js, sizes.reduce((total, [, bytes]) => total + bytes, 0));
  log('Desktop paintings:', expected.length, 'Web paintings: 0. Verified JS files:', sizes.length, 'Largest:', sizes[0]);
} finally {
  rmSync(web, { recursive: true, force: true });
}
