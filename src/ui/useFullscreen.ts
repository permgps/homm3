import { useSyncExternalStore } from "react";
import { isFullscreen, onFullscreenChange } from "../app/fullscreen";

/** True while the page is in fullscreen; re-renders on change. */
export function useFullscreen(): boolean {
  return useSyncExternalStore(onFullscreenChange, isFullscreen, () => false);
}
