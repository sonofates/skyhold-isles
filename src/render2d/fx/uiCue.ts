/**
 * Running counts the DOM battle UI bumps at its two silent moments: a refused press (the "nope"
 * shake on an ability / hero skill / item / hero portrait) and a cooldown ending ("ready-pop").
 * The run scene's per-frame `UiTickWatch` turns the changes into sound, so the UI modules need no
 * audio import. Import-free (the UI modules stay light).
 */
export const uiCues = { nope: 0, ready: 0 };

/** A press was refused (cooldown, no gold, hero down, paused). */
export function cueNope(): void {
  uiCues.nope++;
}

/** An ability / hero skill came off cooldown. */
export function cueReady(): void {
  uiCues.ready++;
}
