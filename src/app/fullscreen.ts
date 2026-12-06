// Fullscreen toggle (Fullscreen API with the webkit-prefixed fallback). On
// iPhone Safari there is no API: the installable web app is the way there.
// Failures are silent; the UI reads the real state after every change.

type FsDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type LockableOrientation = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

const doc = () => document as FsDocument;

export function canFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  return !!(doc().fullscreenEnabled || doc().webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  return !!(doc().fullscreenElement ?? doc().webkitFullscreenElement);
}

/** Running as an installed web app (home-screen icon): already without browser bars. */
export function isStandalone(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
}

/**
 * Enters or leaves fullscreen. A phone held sideways is also locked to landscape
 * while in fullscreen, so a tilt does not flip the layout mid-turn.
 */
export async function toggleFullscreen(lockLandscape: boolean): Promise<void> {
  try {
    if (isFullscreen()) {
      await (document.exitFullscreen ? document.exitFullscreen() : doc().webkitExitFullscreen?.());
      return;
    }
    const root = document.documentElement as FsElement;
    await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen?.());
    if (lockLandscape) await (screen.orientation as LockableOrientation | undefined)?.lock?.("landscape");
  } catch {
    // Refused (no user gesture, not supported, orientation lock unavailable): keep the current state.
  }
}

export function onFullscreenChange(fn: () => void): () => void {
  document.addEventListener("fullscreenchange", fn);
  document.addEventListener("webkitfullscreenchange", fn);
  return () => {
    document.removeEventListener("fullscreenchange", fn);
    document.removeEventListener("webkitfullscreenchange", fn);
  };
}
