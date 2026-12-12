/**
 * Big storybook call-out in the middle of the screen when a wave matters: a boss marching in
 * ("Boss incoming" + its name) or the island's final wave. Lettering only (cream with the kit's
 * dark outline, a red / gold glow), it scales in, holds and fades — no box over the battlefield.
 * Pointer-transparent. Reduced motion: it just fades.
 */
import './waveBanner2d.css';
import type { EnemyType } from '../../core/types.ts';
import { ENEMY_DEFS } from '../../data/enemies.ts';
import { enemyName } from '../../i18n/data.ts';
import { t } from '../../i18n/index.ts';
import { el } from './dom.ts';
import { rhythmPlan, type RhythmCallout, type RhythmWave } from '../fx/waveRhythm.ts';

export type WaveCallout =
  | { readonly kind: 'boss'; readonly name: string }
  | { readonly kind: 'final'; readonly boss?: string }
  // [sky6-feel] the calmer wave-rhythm beats (fx/waveRhythm.ts)
  | { readonly kind: 'air' }
  | { readonly kind: 'horde' }
  | { readonly kind: 'half'; readonly left: number }
  | null;

/** [sky6-feel] Head and sub lines of a call-out. */
export function calloutLines(c: NonNullable<WaveCallout>): { head: string; sub: string } {
  switch (c.kind) {
    case 'boss':
      return { head: t('callout.boss'), sub: c.name };
    case 'final':
      return { head: t('callout.final'), sub: c.boss ? t('callout.finalBoss', { name: c.boss }) : t('callout.finalSub') };
    case 'air':
      return { head: t('feel.rhythm.air'), sub: t('feel.rhythm.airSub') };
    case 'horde':
      return { head: t('feel.rhythm.horde'), sub: t('feel.rhythm.hordeSub') };
    case 'half':
      return { head: t('feel.rhythm.half'), sub: t('feel.rhythm.halfSub', { n: c.left }) };
  }
}

/**
 * What a starting wave deserves: a boss wave names its boss, the island's last wave is "final"
 * (naming the boss that leads it, most islands end on one); ordinary and Endless waves get none.
 */
export function waveCallout(types: readonly EnemyType[], waveIndex: number, storyWaves: number, endless: boolean): WaveCallout {
  const boss = types.find((ty) => ty === 'boss' || ENEMY_DEFS[ty]?.isBoss === true);
  const final = !endless && storyWaves > 1 && waveIndex === storyWaves - 1;
  if (final) return boss ? { kind: 'final', boss: enemyName(boss) } : { kind: 'final' };
  if (boss) return { kind: 'boss', name: enemyName(boss) };
  return null;
}

/** [sky6-feel] One rhythm plan per island's wave list (computed on its first wave). */
const rhythmPlans = new WeakMap<readonly RhythmWave[], RhythmCallout[]>();

/**
 * [sky6-feel] The call-out a marching wave gets: boss / final first (`waveCallout`), else the
 * island's wave-rhythm beat (fx/waveRhythm.ts), never on Endless waves.
 */
export function waveCalloutFor(waves: readonly RhythmWave[], types: readonly EnemyType[], waveIndex: number, endless: boolean): WaveCallout {
  const big = waveCallout(types, waveIndex, waves.length, endless);
  if (big || endless) return big;
  let plan = rhythmPlans.get(waves);
  if (!plan) {
    plan = rhythmPlan(waves);
    rhythmPlans.set(waves, plan);
  }
  return plan[waveIndex] ?? null;
}

export interface WaveBanner2D {
  show(c: WaveCallout): void;
  avoidCard(bottom: number): void;
  /** QA: show the last call-out again (screenshots on slow software GL). */
  again(): void;
  debug(): { text: string; shown: boolean; count: number };
}

export function mountWaveBanner(): WaveBanner2D {
  const root = el('div', 'pu pu-wave-callout', { 'aria-live': 'assertive', 'data-testid': 'wave2d-callout' });
  const head = el('div', 'pu-wave-callout-head pu-letter');
  const sub = el('div', 'pu-wave-callout-sub pu-letter');
  root.append(head, sub);
  root.style.display = 'none';
  document.body.append(root);
  let timer = 0;
  let count = 0;
  let last: WaveCallout = null;
  let cardBottom = -1;
  return {
    show(c) {
      if (!c) return;
      count++;
      last = c;
      const lines = calloutLines(c);
      head.textContent = lines.head;
      sub.textContent = lines.sub;
      // A boss leading the final wave gets the boss's red glow.
      root.dataset.kind = c.kind === 'final' && c.boss ? 'boss' : c.kind;
      root.style.display = '';
      cardBottom = -1;
      root.classList.remove('go');
      void root.offsetWidth;
      root.classList.add('go');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        root.style.display = 'none';
      }, 2600);
    },
    avoidCard(bottom) {
      if (root.style.display === 'none' || cardBottom === bottom) return;
      cardBottom = bottom;
      // The opening scale peaks at 1.35. Leave room for both lines and their painted stroke.
      root.style.top = bottom ? `max(34%, ${bottom + Math.ceil(root.offsetHeight * 0.68) + 5}px)` : '';
    },
    again() {
      if (last) this.show(last);
    },
    debug: () => ({ text: `${head.textContent} ${sub.textContent}`, shown: root.style.display !== 'none', count }),
  };
}
