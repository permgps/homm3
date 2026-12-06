// Short vibrations on phones (Vibration API). A no-op when the player turned
// them off, and on devices without the API (iOS Safari, desktops).
import { useUI } from "./store";

export type HapticKind = "tick" | "error" | "success";

/** Vibration patterns in ms: a tick for a recognised long-press, a double buzz for a refused action. */
const PATTERNS: Record<HapticKind, number | number[]> = {
  tick: 12,
  error: [30, 40, 30],
  success: [20, 60, 40],
};

export function canVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export function haptic(kind: HapticKind): void {
  if (!useUI.getState().settings.haptics || !canVibrate()) return;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Blocked (no user gesture yet, permissions policy): vibration is optional.
  }
}
