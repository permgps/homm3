// Screen layout and primary input detection. Pure functions; the browser
// listeners live in src/ui/useLayoutWatcher.ts.
//
// desktop            — side panel on the right, resource bar at the bottom.
// compact-landscape  — phone held sideways: full-height map, action rail, drawer.
// portrait           — phone held upright: map on top, bottom action bar, sheet.

export type Layout = "desktop" | "compact-landscape" | "portrait";
export type InputMode = "mouse" | "touch";

/** Below this viewport height a landscape screen is too short for the desktop HUD. */
export const COMPACT_MAX_H = 560;
/** Upright screens narrower than this use the portrait layout. */
export const DESKTOP_MIN_W = 900;

export interface Viewport {
  width: number;
  height: number;
}

export function pickLayout({ width, height }: Viewport): Layout {
  if (height < COMPACT_MAX_H && width >= height) return "compact-landscape";
  if (width < height && width < DESKTOP_MIN_W) return "portrait";
  return "desktop";
}

/** `coarse` is the result of `matchMedia("(pointer: coarse)")`. */
export function primaryInput(coarse: boolean): InputMode {
  return coarse ? "touch" : "mouse";
}

export function isCompact(layout: Layout): boolean {
  return layout !== "desktop";
}
