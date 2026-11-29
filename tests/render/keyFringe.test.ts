import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * Leftover magenta key colour ("pink fringe") in the keyed sprite sheets (tools/sprites/key_fringe.py,
 * docs/handoff-omni-deaths.md). Residue = semi-transparent or edge pixels with a magenta hue
 * (285-340 deg), saturated, R and B well above G and R >= 135, whose neighbouring paint is not itself
 * magenta. The limits come from the sheets known to be clean: the painted / procedural sheets that
 * were never keyed scan 0-0.65 per 10k visible px (<= 2 px a frame), the cleanest Omni walk cuts
 * 0.1-0.8 (<= 6 px). Before the despill the Omni death / attack sheets scanned 40-640 per 10k.
 * The scan decodes the WebP, so it also catches pink that lossy encoding brings back.
 */
const ROOT = resolve(import.meta.dirname, '../..');
const PYTHON = process.env.PYTHON ?? 'python3';
const hasPil = (() => {
  try {
    execFileSync(PYTHON, ['-c', 'import PIL, numpy'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

interface Row {
  sheet: string;
  mode: 'exempt' | 'clean' | 'streaks' | 'rim';
  residue: number;
  visible: number;
  per10k: number;
  perFrame: number[];
}

describe.skipIf(!hasPil)('key fringe (pink key residue) in the anim sheets', () => {
  let scan: { limits: { per10k: number; frame: number }; exempt: string[]; notKeyed: string[]; rows: Row[] } | null = null;
  const run = () => {
    // the exempt foes are skipped (their own paint is magenta-hued, see EXEMPT in key_fringe.py)
    scan ??= JSON.parse(execFileSync(PYTHON, ['-B', 'tools/sprites/key_fringe.py', 'scan', '--json', '--skip-exempt'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    })) as NonNullable<typeof scan>;
    return scan;
  };

  // one scan of ~90 sheets (about a minute on 1 core)
  beforeAll(() => {
    run();
  }, 600_000);

  it('keeps the documented limits', () => {
    const { limits } = run();
    expect(limits.per10k).toBeLessThanOrEqual(1);
    expect(limits.frame).toBeLessThanOrEqual(12);
  });

  it('exempts only the foes whose own paint is violet / lilac / plum', () => {
    const { exempt } = run();
    expect([...exempt].sort()).toEqual(['blinker', 'duskhound', 'eclipse_shade', 'eclipse_sovereign', 'hexer', 'veilcaster']);
  });

  const over = (rows: Row[], limits: { per10k: number; frame: number }) =>
    rows
      .filter((r) => r.per10k > limits.per10k || Math.max(...r.perFrame) > limits.frame)
      .map((r) => `${r.sheet} ${r.per10k}/10k, max ${Math.max(...r.perFrame)} px/frame`);

  it('the never-keyed reference sheets are within the limits', () => {
    const { rows, limits, notKeyed } = run();
    const refs = rows.filter((r) => r.mode === 'clean');
    expect(new Set(refs.map((r) => r.sheet.split('-')[0]))).toEqual(new Set(notKeyed));
    expect(over(refs, limits)).toEqual([]);
  });

  it('every keyed sheet scans as clean as the never-keyed references', () => {
    const { rows, limits } = run();
    const keyed = rows.filter((r) => r.mode === 'rim' || r.mode === 'streaks');
    expect(keyed.length).toBeGreaterThan(60);
    // the 13 non-exempt Omni death clips and every walk / attack sheet of the first foes are covered
    for (const art of ['raider', 'runner', 'brute', 'kite', 'healer', 'splitter', 'warden', 'burrower', 'carrier', 'golem', 'mite', 'tempest', 'boss']) {
      expect(keyed.some((r) => r.sheet === `${art}-death.webp`), art).toBe(true);
    }
    expect(over(keyed, limits)).toEqual([]);
  });

  it('healer-death frame 2 (src 12) has lost the pink rim round the lantern', () => {
    const { rows, limits } = run();
    const row = rows.find((r) => r.sheet === 'healer-death.webp')!;
    // was 950 px of residue in that frame before the despill
    expect(row.perFrame[2]).toBeLessThanOrEqual(limits.frame);
  });
});
