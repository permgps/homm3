const FOCUSABLE = "button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex='-1'])";

/** `Tab` inside a window that covers others: the focus goes round its own controls and never reaches those under it. */
export function keepFocusIn(root: Element, e: KeyboardEvent): void {
  const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  if (all.length === 0) return;
  const at = all.indexOf(document.activeElement as HTMLElement);
  const next = at < 0 ? (e.shiftKey ? all.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + all.length) % all.length;
  all[next].focus();
  e.preventDefault();
}

/**
 * Gives a window's button the focus as `autoFocus` does, but leaves the window at its top: `autoFocus` scrolls a card
 * taller than a phone held sideways down to its button. A ref, stable by itself, so it acts once, when the button appears.
 */
export const focusStill = (button: HTMLElement | null): void => button?.focus({ preventScroll: true });
