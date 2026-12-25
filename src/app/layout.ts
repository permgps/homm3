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

/** How long after a press ends the input mode follows it (ms): the click of the press comes before that. */
export const SWITCH_MS = 400;

/**
 * The input mode of a device with both a mouse and a finger: the one of the pointer used last. The mode decides how
 * large the targets are and where they stand, so it changes only after the press that showed the new pointer has ended
 * and its click has come: the press acts on what the player aimed at.
 */
export class PointerMode {
  /** The pointer used last, or null before the first press (then the device's primary pointer counts). */
  current: InputMode | null = null;
  private next: InputMode | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly onChange: () => void) {}

  /** A press began; `pointerType` as in PointerEvent. */
  down(pointerType: string): void {
    if (!pointerType) return;
    this.stop();
    this.next = pointerType === "mouse" ? "mouse" : "touch";
  }

  /** The press ended or was cancelled. */
  up(): void {
    if (this.next === null || this.next === this.current) return;
    this.stop();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.current = this.next;
      this.onChange();
    }, SWITCH_MS);
  }

  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
