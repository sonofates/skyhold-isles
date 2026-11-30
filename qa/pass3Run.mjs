// Run an existing single-browser QA probe with an available cached headless shell.
// python3 qa/withPreview.py --port=4482 node --import tsx qa/pass3Run.mjs --probe=pass3Flow
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? `${homedir()}/.cache/ms-playwright`;
const explicit = process.argv.find(a => a.startsWith('--chromium='))?.slice(11);
let executablePath;
if (explicit || !existsSync(chromium.executablePath())) {
  const shell = explicit ?? readdirSync(cache).filter(n => n.startsWith('chromium_headless_shell-')).sort().reverse()
    .map(n => `${cache}/${n}/chrome-headless-shell-linux64/chrome-headless-shell`).find(existsSync);
  if (!shell) throw new Error(`No cached Chromium headless shell in ${cache}`);
  executablePath = shell;
}
// Full ANGLE SwiftShader flags select an unavailable context on this host's current Chromium.
// WebGL-only SwiftShader works; assert the renderer in the boot probe before measuring gameplay.
const launch = chromium.launch.bind(chromium);
chromium.launch = options => launch({ ...options, ...(executablePath ? { executablePath } : {}),
  args: [...(options?.args ?? []).filter(a => !a.startsWith('--use-gl=') && !a.startsWith('--use-angle=')),
    '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox'],
});
const probe = process.argv.find(a => a.startsWith('--probe='))?.slice(8);
if (!probe || !/^[a-zA-Z0-9]+$/.test(probe)) throw new Error('--probe=<QA script basename> is required');
await import(`./${probe}.mjs`);
