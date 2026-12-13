import { execFileSync } from 'node:child_process';

// Run outside the Vitest transform graph so Node uses the headless TS engine
// and each Playwright browser gets its own independently bundled simulation.
export default function setup() {
  execFileSync('npm', ['run', 'test:determinism'], { stdio: 'inherit' });
}
