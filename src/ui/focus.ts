/**
 * Gives a window's button the focus as `autoFocus` does, but leaves the window at its top: `autoFocus` scrolls a card
 * taller than a phone held sideways down to its button. A ref, stable by itself, so it acts once, when the button appears.
 */
export const focusStill = (button: HTMLElement | null): void => button?.focus({ preventScroll: true });
