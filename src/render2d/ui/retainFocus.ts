const CONTROLS = 'button[data-testid], [tabindex][data-testid]'; // i18n-ignore (selector)

/**
 * Remember the control before a board redraws its rows. Without this, replacing a focused Buy /
 * tab / skill node leaves focus on the document and the next keyboard or pad press uses the
 * board's default action instead. If that control becomes disabled, use a nearby surviving one.
 */
export function retainFocus(root: HTMLElement): (fallbackId?: string) => void {
  const active = root.ownerDocument.activeElement;
  if (!(active instanceof HTMLElement) || !root.contains(active) || !active.dataset.testid) return () => undefined;
  const id = active.dataset.testid;
  const before = Array.from(root.querySelectorAll<HTMLElement>(CONTROLS));
  const at = before.indexOf(active);
  const neighbours = [...before.slice(at + 1), ...before.slice(0, at).reverse()].map((e) => e.dataset.testid);
  return (fallbackId): void => {
    // Do not steal focus if the render deliberately moved it or opened another board.
    const now = root.ownerDocument.activeElement;
    if (!root.isConnected || active.isConnected || (now !== root.ownerDocument.body && now !== null)) return;
    const controls = Array.from(root.querySelectorAll<HTMLElement>(CONTROLS));
    for (const key of [id, fallbackId, ...neighbours]) {
      if (!key) continue;
      const next = controls.find((e) => e.dataset.testid === key && !e.matches(':disabled') && !e.closest('[hidden], [inert]'));
      if (!next) continue;
      next.focus({ preventScroll: true });
      return;
    }
  };
}
