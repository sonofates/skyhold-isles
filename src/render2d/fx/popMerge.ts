/**
 * Gold-pop merging for crowded fights (sky6-feel). In a busy late wave many foes fall on the same
 * stretch of road within a fraction of a second, and their "+4" pops stack into an unreadable
 * "+4+4+4" smear (and the pop rate limit silently drops most of them). Under load this holds each
 * bounty for a moment and sums the ones that fall close together into one number ("+12"), so the
 * screen says how much the volley paid. In calm play (load under `MERGE_FROM_LOAD`) every pop goes
 * out at once, exactly as before.
 *
 * Pure and allocation-free: a fixed set of buckets, reused; the caller passes one emit callback
 * created once. Gold is never lost: every added amount leaves through `emit` exactly once (on
 * flush, on overflow, or on `drain`).
 */

/** Merging starts at this FX load (feelBudget `load`, 0..1). */
export const MERGE_FROM_LOAD = 0.3;
/** How long (sim s) a bucket stays open for nearby bounties. */
export const MERGE_WINDOW_SEC = 0.22;
/** Bounties this close (map px) to an open bucket join it. */
export const MERGE_RADIUS_PX = 56;
/** Open buckets at most; one more flushes the oldest early. */
export const MERGE_BUCKETS = 8;

export type PopEmit = (amount: number, x: number, y: number) => void;

export class PopMerger {
  private readonly amount = new Float64Array(MERGE_BUCKETS);
  private readonly x = new Float64Array(MERGE_BUCKETS);
  private readonly y = new Float64Array(MERGE_BUCKETS);
  private readonly openedAt = new Float64Array(MERGE_BUCKETS);
  private readonly count = new Uint16Array(MERGE_BUCKETS);
  private readonly emit: PopEmit;
  /** Pops sent out, and bounties folded into an earlier pop (QA). */
  readonly stats = { emitted: 0, merged: 0 };

  constructor(emit: PopEmit) {
    this.emit = emit;
  }

  /** A bounty at map px (x, y), sim clock `now`, current FX `load`. */
  add(amount: number, x: number, y: number, now: number, load: number): void {
    if (!(amount > 0)) return;
    if (load < MERGE_FROM_LOAD) {
      this.out(amount, x, y);
      return;
    }
    const r2 = MERGE_RADIUS_PX * MERGE_RADIUS_PX;
    let free = -1;
    let oldest = -1;
    for (let i = 0; i < MERGE_BUCKETS; i++) {
      if (this.count[i] === 0) {
        if (free < 0) free = i;
        continue;
      }
      const dx = this.x[i] - x;
      const dy = this.y[i] - y;
      if (dx * dx + dy * dy <= r2) {
        this.amount[i] += amount;
        this.count[i]++;
        this.stats.merged++;
        return;
      }
      if (oldest < 0 || this.openedAt[i] < this.openedAt[oldest]) oldest = i;
    }
    if (free < 0) {
      this.flushOne(oldest);
      free = oldest;
    }
    this.amount[free] = amount;
    this.x[free] = x;
    this.y[free] = y;
    this.openedAt[free] = now;
    this.count[free] = 1;
  }

  /** Sends out every bucket whose window closed by `now`. Call once per frame. */
  flush(now: number): void {
    for (let i = 0; i < MERGE_BUCKETS; i++) {
      if (this.count[i] > 0 && now - this.openedAt[i] >= MERGE_WINDOW_SEC) this.flushOne(i);
    }
  }

  /** Sends out everything still held (e.g. the island just ended). */
  drain(): void {
    for (let i = 0; i < MERGE_BUCKETS; i++) if (this.count[i] > 0) this.flushOne(i);
  }

  /** New run: drop what is held without showing it. */
  reset(): void {
    this.count.fill(0);
    this.stats.emitted = 0;
    this.stats.merged = 0;
  }

  /** Buckets holding a bounty right now. */
  get open(): number {
    let n = 0;
    for (let i = 0; i < MERGE_BUCKETS; i++) if (this.count[i] > 0) n++;
    return n;
  }

  private flushOne(i: number): void {
    const a = this.amount[i];
    this.count[i] = 0;
    this.out(a, this.x[i], this.y[i]);
  }

  private out(amount: number, x: number, y: number): void {
    this.stats.emitted++;
    this.emit(amount, x, y);
  }
}
