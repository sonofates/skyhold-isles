// This id belongs to the installation. It deliberately stays outside portable/cloud saves.
const KEY = 'skyhold_isles_market_writer';
let fallback: string | undefined;
function newWriterId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
}
/**
 * Settings → Reset progress: the next market write gets a fresh writer id. Market merges take the
 * max per writer, so keeping the old id would let a pre-reset save code max-merge two unrelated
 * histories of one writer (and lower the wallet).
 */
export function resetMarketWriter(): void {
  fallback = undefined;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // storage blocked: the in-memory fallback was dropped above
  }
}

export function marketWriter(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && /^[a-z0-9-]{8,64}$/i.test(saved)) return saved;
    const id = newWriterId();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return fallback ??= newWriterId();
  }
}
