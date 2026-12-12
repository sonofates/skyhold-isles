import { describe, expect, it } from 'vitest';
import { ObjectPool } from '../../src/core/pool.ts';
import { createEnemyEntity } from '../../src/sim/entities.ts';
import { WyrmGuard } from '../../src/render2d/fx/wyrmGuard.ts';
import { BOSS_BAR_MAX_W, BOSS_BAR_MIN_W, BOSS_TRACK_MAX, armourPips, bossBarSlot, fitBossBar, BossTrack, isWarlord, stepTrail, TRAIL_DELAY, type BossBarSlot } from '../../src/render2d/fx/bossBar.ts';

const out = (): BossBarSlot => ({ x: 0, y: 0, w: 0 });

describe('boss bar (fx/bossBar.ts)', () => {
  it('sits centred between the info cards and the buttons, capped', () => {
    // Desktop 1280×720: info card top-left, buttons top-right.
    const s = bossBarSlot(1280, { x: 14, y: 8, w: 216, h: 80 }, { x: 1010, y: 8, w: 256, h: 70 }, 8, 12, BOSS_BAR_MAX_W, BOSS_BAR_MIN_W, out());
    expect(s).not.toBeNull();
    expect(s!.x).toBe(640);
    expect(s!.w).toBe(BOSS_BAR_MAX_W);
    expect(s!.x - s!.w / 2).toBeGreaterThanOrEqual(14 + 216 + 12);
    expect(s!.x + s!.w / 2).toBeLessThanOrEqual(1010 - 12);
  });

  it('shrinks to the narrower side of the gap and hides when too little fits', () => {
    // Phone 915 wide, buttons from 600: half = 600 - 12 - 457.5 = 130.5 (the left side has more).
    const s = bossBarSlot(915, { x: 8, y: 6, w: 140, h: 60 }, { x: 600, y: 6, w: 300, h: 60 }, 6, 12, BOSS_BAR_MAX_W, BOSS_BAR_MIN_W, out());
    expect(s).not.toBeNull();
    expect(s!.x + s!.w / 2).toBeLessThanOrEqual(600 - 12);
    expect(s!.w).toBe(261);
    expect(s!.w).toBeLessThan(BOSS_BAR_MAX_W);
    // A very narrow phone: nothing.
    expect(bossBarSlot(568, { x: 8, y: 6, w: 150, h: 60 }, { x: 380, y: 6, w: 180, h: 60 }, 6, 12, BOSS_BAR_MAX_W, BOSS_BAR_MIN_W, out())).toBeNull();
    // 4K: the cap grows with the screen.
    const big = bossBarSlot(3840, { x: 40, y: 20, w: 640, h: 240 }, { x: 3030, y: 20, w: 770, h: 210 }, 20, 36, BOSS_BAR_MAX_W * 2, BOSS_BAR_MIN_W * 2, out());
    expect(big!.w).toBe(BOSS_BAR_MAX_W * 2);
  });

  it('tracks living scales through the molt, including an exposed head', () => {
    expect([3, 2, 1, 0, 1].map(n => armourPips('dune_wyrm', n))).toEqual([3, 2, 1, 0, 1]);
    expect(armourPips('mirage', 2)).toBeNull();
    expect(armourPips('wyrm_coil', 1)).toBeNull();
    expect(armourPips('boss', 0)).toBeNull();
  });

  it.each([667, 844, 932])('clears the actual phone toast at %i', width => {
    const slot = fitBossBar(width, { x: 8, y: 6, w: 320, h: 90 }, { x: width - 223, y: 6, w: 215, h: 48 }, 6, 1, out())!;
    expect(slot.x - slot.w / 2).toBeGreaterThanOrEqual(340);
    expect(slot.x + slot.w / 2).toBeLessThanOrEqual(width - 235);
  });

  it('the trail holds after a hit, then slides to the health; jumps up at once', () => {
    const st = { hold: 0 };
    let tr = 1;
    tr = stepTrail(tr, 0.7, 1 / 60, st, false);
    expect(tr).toBe(1);
    for (let t = 0; t < TRAIL_DELAY; t += 1 / 60) tr = stepTrail(tr, 0.7, 1 / 60, st, false);
    for (let i = 0; i < 6; i++) tr = stepTrail(tr, 0.7, 1 / 60, st, false);
    expect(tr).toBeLessThan(1);
    expect(tr).toBeGreaterThan(0.7);
    for (let i = 0; i < 120; i++) tr = stepTrail(tr, 0.7, 1 / 60, st, false);
    expect(tr).toBe(0.7);
    // A new boss / heal: the trail follows up immediately.
    expect(stepTrail(0.2, 0.9, 1 / 60, st, false)).toBe(0.9);
    // Reduced motion: no trail at all.
    expect(stepTrail(1, 0.4, 1 / 60, { hold: 0 }, true)).toBe(0.4);
  });

  it('pairs only the two native Grand Skyhold warlords', () => {
    expect(isWarlord('i09', 'boss', false)).toBe(true);
    expect(isWarlord('i09', 'boss', true)).toBe(false);
    for (const type of ['mite', 'shadow_half', 'dune_wyrm', 'wyrm_coil']) expect(isWarlord('i09', type, false)).toBe(false);
    expect(isWarlord('i16', 'boss', false)).toBe(false);
  });

  it('tracks a few bosses by uid and forgets the ones gone from the road', () => {
    const tr = new BossTrack();
    tr.add(11);
    tr.add(12);
    tr.add(11);
    expect(tr.count).toBe(2);
    expect(tr.indexOf(12)).toBe(1);
    tr.keep(0b10);
    expect(tr.count).toBe(1);
    expect(tr.has(11)).toBe(false);
    expect(tr.has(12)).toBe(true);
    for (let i = 0; i < 10; i++) tr.add(100 + i);
    expect(tr.count).toBe(BOSS_TRACK_MAX);
    tr.reset();
    expect(tr.count).toBe(0);
  });
});

describe('Wyrm armour, after the final simulation tick', () => {
  const setup = () => {
    const pool = new ObjectPool(12, createEnemyEntity);
    const add = (linkIndex: number, linkUid = 41) =>
      Object.assign(pool.acquire()!, { type: 'wyrm_coil' as const, linkUid, linkIndex, hp: 100 });
    const guard = new WyrmGuard();
    guard.reset(41);
    return { pool, add, guard };
  };

  it('keeps a middle gap and gives exactly that slot to the returning coil', () => {
    const { pool, add, guard } = setup();
    const first = add(1);
    const middle = add(2);
    add(3);
    guard.scan(pool, 0);
    expect(guard.mask).toBe(0b111);
    middle.hp = 0;
    guard.breakCoil();
    guard.scan(pool, 0.1);
    expect(guard.mask).toBe(0b101);
    expect(guard.exposed).toBe(0);
    guard.regrow(1);
    const replacement = add(4);
    expect(guard.scan(pool, 0.1)).toBe(replacement);
    expect(guard.returned).toBe(0b010);
    first.hp = 0;
    guard.scan(pool, 0.55);
    expect(guard.mask).toBe(0b110);
    expect(guard.takeChime()).toBe(false);
    guard.scan(pool, 0.12);
    expect(guard.takeChime()).toBe(true);
    expect(guard.takeChime()).toBe(false);
    guard.scan(pool, 1);
    expect(guard.gather).toBe(0);
    expect(guard.mask).toBe(0b110);
  });

  it('never counts a second wyrm or orphan crumbles as a final break', () => {
    const { pool, add, guard } = setup();
    const other = new WyrmGuard();
    other.reset(52);
    const last = add(2);
    add(1, 52);
    add(3, 52);
    guard.scan(pool, 0.1);
    other.scan(pool, 0.1);
    expect([guard.mask, other.mask]).toEqual([2, 5]);
    last.hp = 0;
    guard.breakCoil();
    guard.scan(pool, 0.1);
    expect(guard.exposed).toBeGreaterThan(0);
    expect(guard.pips).toBe(0);
    pool.clear();
    other.scan(pool, 0.1);
    expect(other.exposed).toBe(0);
    guard.scan(pool, 0);
    expect(guard.exposed).toBeCloseTo(0.85);
    guard.reset();
    expect([guard.uid, guard.mask, guard.exposed, guard.gather]).toEqual([0, 0, 0, 0]);
  });

  it('needs both a real regrowth event and a living replacement to play the cue', () => {
    const { pool, add, guard } = setup();
    const replacement = add(4);
    guard.regrow(0);
    guard.scan(pool, 0.05);
    expect(guard.gather).toBe(0);
    replacement.hp = 0;
    guard.regrow(1);
    guard.scan(pool, 0.05);
    expect(guard.gather).toBe(0);
    expect(guard.takeChime()).toBe(false);
    guard.regrow(1);
    replacement.hp = 50;
    guard.scan(pool, 0.05);
    expect(guard.gather).toBeGreaterThan(0);
    replacement.hp = 0;
    guard.scan(pool, 0.75);
    expect(guard.takeChime()).toBe(false);
    expect(guard.returned).toBe(0);
  });
});
