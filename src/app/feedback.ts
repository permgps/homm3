// Player feedback outside the scenes: modal dialogs, toasts and the status
// line. Writes to the UI store and plays the matching sounds.
import { audio } from "./audio";
import { useUI, type Dialog } from "./store";

const TOAST_MS = 3200;
const MAX_TOASTS = 4;
let toastId = 0;

export function showDialog(dialog: Dialog): void {
  audio.play("open", 0.5);
  useUI.setState({ dialog });
}

/** Shows a dialog and resolves after a button was pressed (and its action ran). */
export function ask(dialog: Dialog): Promise<void> {
  return new Promise((resolve) => {
    showDialog({
      ...dialog,
      buttons: dialog.buttons.map((b) => ({
        ...b,
        action: () => {
          b.action?.();
          resolve();
        },
      })),
    });
  });
}

export function closeDialog(button?: { action?: () => void }): void {
  useUI.setState({ dialog: null });
  audio.play("close", 0.5);
  button?.action?.();
}

/** `hero` (a HEROES key) puts that hero's portrait in place of the icon. */
export function toast(text: string, icon?: string, hero?: string): void {
  const id = ++toastId;
  useUI.setState((s) => ({ toasts: [...s.toasts.slice(-(MAX_TOASTS - 1)), { id, text, icon, hero }] }));
  setTimeout(() => useUI.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), TOAST_MS);
}

export function setStatus(status: string): void {
  if (useUI.getState().status !== status) useUI.setState({ status });
}
