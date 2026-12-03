import { afterEach, describe, expect, it } from 'vitest';
import {
  damageTint,
  FeelBudget,
  fxLoad,
  KILL_PUFFS,
  MASS_COOLDOWN_SEC,
  MASS_KILLS,
  resistedHit,
  TIER_RATES,
  TokenBucket,
} from '../../src/render2d/fx/feelBudget.ts';
import {
  DEFAULT_FEEL_PREFS,
  feelPrefsNow,
  momentsEnabled,
  parseShakeStrength,
  setFeelPrefs,
  SHAKE_STRENGTH_MUL,
  shakeMultiplier,
} from '../../src/render2d/fx/feelPrefs.ts';
import { defaultGraphics, graphicsEngineState, parseGraphics } from '../../src/render2d/ui/graphicsSettings.ts';
import { SLOWMO_MAX_SEC, SLOWMO_MIN_FLOOR, SlowMo } from '../../src/render2d/fx/slowMo.ts';

describe('feel prefs (sky6-feel)', () => {
  afterEach(() => setFeelPrefs(DEFAULT_FEEL_PREFS));

  it('defaults to a gentle shake with moments on', () => {
    expect(DEFAULT_FEEL_PREFS).toEqual({ shakeStrength: 'gentle', moments: true, reducedMotion: false });
    expect(SHAKE_STRENGTH_MUL.gentle).toBeLessThan(SHAKE_STRENGTH_MUL.strong);
    expect(SHAKE_STRENGTH_MUL.strong).toBe(1);
    expect(shakeMultiplier(DEFAULT_FEEL_PREFS, { cameraShake: true, tier: 'high', phone: false })).toBe(SHAKE_STRENGTH_MUL.gentle);
  });

  it('never shakes with the toggle off, with reduced motion, or on a low-tier phone', () => {
    const p = { ...DEFAULT_FEEL_PREFS, shakeStrength: 'strong' as const };
    expect(shakeMultiplier(p, { cameraShake: false, tier: 'high', phone: false })).toBe(0);
    expect(shakeMultiplier({ ...p, reducedMotion: true }, { cameraShake: true, tier: 'high', phone: false })).toBe(0);
    expect(shakeMultiplier(p, { cameraShake: true, tier: 'high', phone: false, reducedMotion: true })).toBe(0);
    expect(shakeMultiplier(p, { cameraShake: true, tier: 'low', phone: true })).toBe(0);
    // A low-tier desktop and a med-tier phone still shake.
    expect(shakeMultiplier(p, { cameraShake: true, tier: 'low', phone: false })).toBe(1);
    expect(shakeMultiplier(p, { cameraShake: true, tier: 'med', phone: true })).toBe(1);
  });

  it('turns the moments off with the setting or reduced motion', () => {
    expect(momentsEnabled(DEFAULT_FEEL_PREFS)).toBe(true);
    expect(momentsEnabled({ ...DEFAULT_FEEL_PREFS, moments: false })).toBe(false);
    expect(momentsEnabled({ ...DEFAULT_FEEL_PREFS, reducedMotion: true })).toBe(false);
    expect(momentsEnabled(DEFAULT_FEEL_PREFS, true)).toBe(false);
  });

  it('keeps unknown values out of the module state', () => {
    setFeelPrefs({ shakeStrength: 'ultra' as never, moments: 'yes' as never });
    expect(feelPrefsNow()).toEqual(DEFAULT_FEEL_PREFS);
    setFeelPrefs({ shakeStrength: 'strong', reducedMotion: true });
    expect(feelPrefsNow()).toEqual({ shakeStrength: 'strong', moments: true, reducedMotion: true });
    expect(parseShakeStrength('strong')).toBe('strong');
    expect(parseShakeStrength(undefined)).toBe('gentle');
    expect(parseShakeStrength(3)).toBe('gentle');
  });
});

describe('FX budget (sky6-feel)', () => {
  it('measures load from foes and pool occupancy', () => {
    expect(fxLoad(0, 0)).toBe(0);
    expect(fxLoad(60, 0.5)).toBe(0);
    expect(fxLoad(200, 0)).toBe(1);
    expect(fxLoad(400, 0)).toBe(1);
    expect(fxLoad(0, 0.9)).toBe(1);
    expect(fxLoad(130, 0)).toBeCloseTo(0.5, 5);
  });

  it('token bucket refills on time and caps', () => {
    const b = new TokenBucket(3);
    expect([b.take(), b.take(), b.take(), b.take()]).toEqual([true, true, true, false]);
    b.refill(0.5, 4);
    expect(b.take()).toBe(true);
    expect(b.take()).toBe(true);
    expect(b.take()).toBe(false);
    b.refill(100, 4);
    expect(b.tokens).toBe(3);
    b.refill(0, 0, 1);
    expect(b.tokens).toBe(1);
  });

  it('spends full bursts first, then lite, then trace; bosses always full', () => {
    const fb = new FeelBudget();
    const out: string[] = [];
    for (let i = 0; i < TIER_RATES.high.full + TIER_RATES.high.lite + 3; i++) out.push(fb.killDetail(false));
    expect(out.filter((d) => d === 'full')).toHaveLength(TIER_RATES.high.full);
    expect(out.filter((d) => d === 'lite')).toHaveLength(TIER_RATES.high.lite);
    expect(out.slice(-3)).toEqual(['trace', 'trace', 'trace']);
    expect(fb.killDetail(true)).toBe('full');
    expect(KILL_PUFFS.full).toBeGreaterThan(KILL_PUFFS.lite);
    expect(KILL_PUFFS.lite).toBeGreaterThan(KILL_PUFFS.trace);
  });

  it('caps full kill bursts per second, tighter under load and on low tiers', () => {
    const perSecond = (tier: 'high' | 'med' | 'low', foes: number): number => {
      const fb = new FeelBudget();
      fb.setTier(tier);
      // Drain the start-up bucket, then count one steady second (60 frames, 10 kills a frame).
      for (let i = 0; i < 100; i++) fb.killDetail(false);
      let full = 0;
      for (let f = 0; f < 60; f++) {
        fb.observe(1 / 60, foes, 0);
        for (let k = 0; k < 10; k++) if (fb.killDetail(false) === 'full') full++;
      }
      return full;
    };
    expect(perSecond('high', 0)).toBeLessThanOrEqual(TIER_RATES.high.full + 1);
    expect(perSecond('high', 0)).toBeGreaterThanOrEqual(TIER_RATES.high.full - 1);
    expect(perSecond('high', 250)).toBeLessThanOrEqual(Math.ceil(TIER_RATES.high.full * 0.2) + 1);
    expect(perSecond('low', 0)).toBeLessThanOrEqual(TIER_RATES.low.full + 1);
    expect(perSecond('med', 0)).toBeLessThan(perSecond('high', 0));
  });

  it('reports one mass moment per volley, then cools down', () => {
    const fb = new FeelBudget();
    const hits: boolean[] = [];
    for (let i = 0; i < MASS_KILLS; i++) {
      fb.observe(0.05, 10, 0);
      hits.push(fb.noteKill());
    }
    expect(hits.slice(0, -1).every((h) => !h)).toBe(true);
    expect(hits.at(-1)).toBe(true);
    // More kills straight after: still cooling down.
    for (let i = 0; i < MASS_KILLS; i++) expect(fb.noteKill()).toBe(false);
    fb.observe(MASS_COOLDOWN_SEC + 0.01, 10, 0);
    // Kills spread out over time never make a mass moment.
    let any = false;
    for (let i = 0; i < MASS_KILLS * 3; i++) {
      fb.observe(0.3, 10, 0);
      any = fb.noteKill() || any;
    }
    expect(any).toBe(false);
    expect(fb.stats.mass).toBe(1);
  });

  it('rate-limits armour clinks and has none on the low tier', () => {
    const fb = new FeelBudget();
    let n = 0;
    for (let i = 0; i < 50; i++) if (fb.clink()) n++;
    expect(n).toBe(TIER_RATES.high.clink);
    fb.setTier('low');
    fb.observe(5, 0, 0);
    expect(fb.clink()).toBe(false);
    expect(fb.stats.clinksSkipped).toBeGreaterThan(0);
  });

  it('a busy late wave (200+ foes, 30 kills/s) spends far fewer kill particles than the old fixed burst', () => {
    // Old: every kill = 7 puffs + 1 coin. New: the budget's detail per kill (coin dropped on trace).
    const spend = (tier: 'high' | 'med' | 'low', foes: number, occupancy: number): { perSec: number; old: number } => {
      const b = new FeelBudget();
      b.setTier(tier);
      const dt = 1 / 60;
      let particles = 0;
      let kills = 0;
      for (let f = 0; f < 60 * 10; f++) {
        b.observe(dt, foes, occupancy);
        if (f % 2 === 0) {
          const d = b.killDetail(false);
          particles += KILL_PUFFS[d] + (d === 'trace' ? 0 : 1);
          kills++;
        }
      }
      return { perSec: particles / 10, old: (kills * 8) / 10 };
    };
    const busy = spend('high', 220, 0.9);
    expect(busy.old).toBe(240);
    // Full load: 2 full + 9 lite + the rest trace per second (after the opening bucket drains).
    expect(busy.perSec).toBeLessThan(busy.old * 0.35);
    // Calm play still gets the full burst for every kill at a normal kill rate (10/s).
    const calm = new FeelBudget();
    let full = 0;
    for (let f = 0; f < 600; f++) {
      calm.observe(1 / 60, 20, 0.2);
      if (f % 6 === 0 && calm.killDetail(false) === 'full') full++;
    }
    expect(full).toBe(100);
    // Low tier spends least.
    expect(spend('low', 220, 0.9).perSec).toBeLessThan(busy.perSec);
  });

  it('tints a damage number grey only while armour turned every hit and it stayed small', () => {
    expect(damageTint(true, false, 4, 55)).toBe('resisted');
    // A boss number is heavy, but a fully turned blow on it still reads grey (that is the news).
    expect(damageTint(true, true, 8, 55)).toBe('resisted');
    // Merged hits that grew big are gold again; anything with a clean hit is not grey.
    expect(damageTint(true, true, 60, 55)).toBe('heavy');
    expect(damageTint(false, true, 8, 55)).toBe('heavy');
    expect(damageTint(false, false, 8, 55)).toBe('normal');
  });

  it('a clink needs real armour that turned most of the blow', () => {
    expect(resistedHit(0, 1)).toBe(false);
    expect(resistedHit(2, 1)).toBe(false);
    expect(resistedHit(11, 4)).toBe(true);
    expect(resistedHit(11, 5)).toBe(true);
    expect(resistedHit(11, 6)).toBe(false);
    expect(resistedHit(11, 11)).toBe(false);
    expect(resistedHit(11, 40)).toBe(false);
    expect(resistedHit(8, 0)).toBe(false);
  });
});

describe('slow-motion beat (sky6-feel)', () => {
  it('is idle at 1 and returns to 1 after the beat', () => {
    const s = new SlowMo();
    expect(s.step(1 / 60)).toBe(1);
    s.trigger(0.9, 0.35);
    let min = 1;
    let t = 0;
    while (s.active && t < 5) {
      min = Math.min(min, s.step(1 / 60));
      t += 1 / 60;
    }
    expect(min).toBeCloseTo(0.35, 2);
    expect(t).toBeLessThanOrEqual(0.9 + 1 / 30);
    expect(s.step(1 / 60)).toBe(1);
  });

  it('never goes below the floor or past the max length, even when re-triggered', () => {
    const s = new SlowMo();
    s.trigger(5, 0.01);
    let min = 1;
    let t = 0;
    for (let i = 0; i < 20; i++) s.trigger(1, 0.05);
    while (s.active && t < 10) {
      min = Math.min(min, s.step(1 / 60));
      t += 1 / 60;
      if (t < 1) s.trigger(1, 0.05);
    }
    expect(min).toBeGreaterThanOrEqual(SLOWMO_MIN_FLOOR - 1e-9);
    expect(t).toBeLessThanOrEqual(SLOWMO_MAX_SEC + 1 / 30);
  });

  it('ignores a no-op trigger and eases smoothly (no frame jumps more than the ease allows)', () => {
    const s = new SlowMo();
    s.trigger(0, 0.3);
    s.trigger(1, 1);
    expect(s.active).toBe(false);
    s.trigger(1, 0.3);
    let prev = 1;
    let worst = 0;
    while (s.active) {
      const v = s.step(1 / 120);
      worst = Math.max(worst, Math.abs(v - prev));
      prev = v;
    }
    expect(worst).toBeLessThan(0.2);
  });
});

describe('feel settings in Settings → Graphics (sky6-feel)', () => {
  it('defaults to Gentle + moments on, and old saves without the fields load that', () => {
    const d = defaultGraphics(false);
    expect(d.shakeStrength).toBe('gentle');
    expect(d.moments).toBe(true);
    // A save from before sky6-feel has neither field.
    const old = parseGraphics({ renderScale: null, effects: 'normal', fpsCap: 0, showFps: false, reducedMotion: false, uiScale: 1 }, d);
    expect(old.shakeStrength).toBe('gentle');
    expect(old.moments).toBe(true);
  });

  it('keeps valid choices and repairs junk', () => {
    const d = defaultGraphics(false);
    expect(parseGraphics({ shakeStrength: 'strong', moments: false }, d)).toMatchObject({ shakeStrength: 'strong', moments: false });
    expect(parseGraphics({ shakeStrength: 'earthquake', moments: 'yes' }, d)).toMatchObject({ shakeStrength: 'gentle', moments: true });
  });

  it('hands the renderer the feel prefs, with Reduced motion carried along', () => {
    const g = { ...defaultGraphics(false), shakeStrength: 'strong' as const, moments: false, reducedMotion: true };
    const feel = graphicsEngineState('auto', g, true).feel;
    expect(feel).toEqual({ shakeStrength: 'strong', moments: false, reducedMotion: true });
    expect(shakeMultiplier(feel, { cameraShake: true, tier: 'high', phone: false })).toBe(0);
    expect(momentsEnabled(feel)).toBe(false);
    const on = graphicsEngineState('auto', { ...g, reducedMotion: false, moments: true }, false).feel;
    expect(shakeMultiplier(on, { cameraShake: true, tier: 'high', phone: false })).toBe(1);
    expect(shakeMultiplier(on, { cameraShake: true, tier: 'low', phone: true })).toBe(0);
    expect(momentsEnabled(on)).toBe(true);
  });
});
