// Pointer gesture recognizer for the map canvas. DOM-free and clock-free: the
// renderer feeds it pointer samples (with their timestamps) and polls it from
// the ticker for long-presses, so every rule here is unit-tested.
//
// Gestures (touch contract, see docs/controls.md):
//   tap            press and release without moving more than the slop
//   info           long-press with a finger / pen, or a right-button click
//   panStart/pan/panEnd  one-finger (or any mouse button) drag
//   pinch          two fingers: zoom by `scale` around (x, y) and pan by (dx, dy)
//   cancel         the system took the pointer away (pointercancel)

export type PointerKind = "mouse" | "touch" | "pen";

export interface PointerSample {
  id: number;
  type: "down" | "move" | "up" | "cancel";
  x: number;
  y: number;
  /** Timestamp in milliseconds (any monotonic clock). */
  t: number;
  pointerType: PointerKind;
  /** Mouse button for down/up: 0 left, 1 middle, 2 right. */
  button?: number;
}

export type GestureEvent =
  | { type: "tap"; x: number; y: number; button: number; pointerType: PointerKind }
  | { type: "info"; x: number; y: number; via: "longPress" | "rightButton"; pointerType: PointerKind }
  | { type: "panStart"; x: number; y: number; pointerType: PointerKind }
  | { type: "pan"; dx: number; dy: number; pointerType: PointerKind }
  | { type: "panEnd"; pointerType: PointerKind }
  | { type: "pinch"; scale: number; x: number; y: number; dx: number; dy: number }
  | { type: "cancel" };

/** Movement (CSS px) a touch may make and still count as a tap or long-press. */
export const TAP_SLOP_PX = 10;
/** Same for a mouse, which is steadier. */
export const MOUSE_SLOP_PX = 6;
/** How long a finger must rest to open the info window (the touch right-click). */
export const LONG_PRESS_MS = 450;

interface Tracked {
  id: number;
  kind: PointerKind;
  button: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  downT: number;
  /** Moved past the slop with one pointer: a drag. */
  panning: boolean;
  /** Tap and long-press are no longer possible (second finger, long-press fired). */
  consumed: boolean;
  /** Long-press fired: further movement is ignored until release. */
  held: boolean;
}

export class GestureTracker {
  private pointers: Tracked[] = [];
  private pinchDist = 0;
  private pinchMid = { x: 0, y: 0 };
  /** Time of the previous poll (frame); -Infinity before the first. */
  private lastPoll = Number.NEGATIVE_INFINITY;

  /** True while any pointer is pressed (blocks edge scrolling). */
  get pressed(): boolean {
    return this.pointers.length > 0;
  }

  feed(s: PointerSample): GestureEvent[] {
    switch (s.type) {
      case "down":
        return this.down(s);
      case "move":
        return this.move(s);
      case "up":
        return this.up(s);
      case "cancel":
        return this.cancel(s);
    }
  }

  /**
   * Called every frame: fires a long-press once the finger has rested long
   * enough. The delay must already have passed at the previous frame, so a
   * release queued behind a slow frame is handled (as a tap) before this fires.
   */
  poll(t: number): GestureEvent[] {
    const prev = this.lastPoll;
    this.lastPoll = t;
    const p = this.single();
    if (!p || !this.longPressDue(p, prev)) return [];
    return [this.fireLongPress(p)];
  }

  /** Forgets every pointer (entering or leaving battle, window blur). */
  reset(): GestureEvent[] {
    const out = this.endPan();
    this.pointers = [];
    return out;
  }

  // ---------------------------------------------------------------------------

  private down(s: PointerSample): GestureEvent[] {
    if (this.find(s.id)) return [];
    if (this.pointers.length >= 2) return [];
    const first = this.pointers[0];
    if (first && (first.kind === "mouse" || s.pointerType === "mouse")) return [];
    const out: GestureEvent[] = [];
    if (first) {
      // Second finger: the one-finger gesture becomes a pinch.
      out.push(...this.endPan());
      first.consumed = true;
      first.held = false;
    }
    this.pointers.push({
      id: s.id,
      kind: s.pointerType,
      button: s.button ?? 0,
      startX: s.x,
      startY: s.y,
      x: s.x,
      y: s.y,
      downT: s.t,
      panning: false,
      consumed: first !== undefined,
      held: false,
    });
    if (this.pointers.length === 2) this.startPinch();
    return out;
  }

  private move(s: PointerSample): GestureEvent[] {
    const p = this.find(s.id);
    if (!p) return [];
    if (this.pointers.length === 2) {
      p.x = s.x;
      p.y = s.y;
      return this.pinchStep();
    }
    const out: GestureEvent[] = [];
    if (this.longPressDue(p, s.t)) out.push(this.fireLongPress(p));
    if (p.held) return out;
    const dx = s.x - p.x;
    const dy = s.y - p.y;
    p.x = s.x;
    p.y = s.y;
    if (!p.panning) {
      // A pointer left over from a pinch pans at once: no tap is possible anyway.
      const far = Math.hypot(s.x - p.startX, s.y - p.startY) > this.slop(p);
      if (!far && !p.consumed) return out;
      p.panning = true;
      p.consumed = true;
      out.push({ type: "panStart", x: p.startX, y: p.startY, pointerType: p.kind });
    }
    if (dx || dy) out.push({ type: "pan", dx, dy, pointerType: p.kind });
    return out;
  }

  private up(s: PointerSample): GestureEvent[] {
    const p = this.find(s.id);
    if (!p) return [];
    if (this.pointers.length === 2) {
      // Lifting one of two fingers ends the pinch; the other may keep panning.
      this.remove(p);
      const rest = this.pointers[0];
      rest.startX = rest.x;
      rest.startY = rest.y;
      return [];
    }
    const out: GestureEvent[] = [];
    if (this.longPressDue(p, s.t)) out.push(this.fireLongPress(p));
    if (p.panning) out.push({ type: "panEnd", pointerType: p.kind });
    else if (!p.consumed) out.push(this.release(p, s));
    this.remove(p);
    return out;
  }

  private cancel(s: PointerSample): GestureEvent[] {
    const p = this.find(s.id);
    if (!p) return [];
    const out = this.pointers.length === 1 ? this.endPan() : [];
    this.pointers = [];
    out.push({ type: "cancel" });
    return out;
  }

  // ---------------------------------------------------------------------------

  private release(p: Tracked, s: PointerSample): GestureEvent {
    if (p.kind === "mouse" && p.button === 2) {
      return { type: "info", x: s.x, y: s.y, via: "rightButton", pointerType: p.kind };
    }
    return { type: "tap", x: s.x, y: s.y, button: p.button, pointerType: p.kind };
  }

  private longPressDue(p: Tracked, t: number): boolean {
    return p.kind !== "mouse" && !p.consumed && !p.panning && t - p.downT >= LONG_PRESS_MS;
  }

  private fireLongPress(p: Tracked): GestureEvent {
    p.consumed = true;
    p.held = true;
    return { type: "info", x: p.x, y: p.y, via: "longPress", pointerType: p.kind };
  }

  private startPinch(): void {
    const [a, b] = this.pointers;
    this.pinchDist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    this.pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  private pinchStep(): GestureEvent[] {
    const [a, b] = this.pointers;
    const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const event: GestureEvent = {
      type: "pinch",
      scale: dist / this.pinchDist,
      x: mid.x,
      y: mid.y,
      dx: mid.x - this.pinchMid.x,
      dy: mid.y - this.pinchMid.y,
    };
    this.pinchDist = dist;
    this.pinchMid = mid;
    return [event];
  }

  private endPan(): GestureEvent[] {
    const p = this.single();
    if (!p?.panning) return [];
    p.panning = false;
    return [{ type: "panEnd", pointerType: p.kind }];
  }

  private single(): Tracked | undefined {
    return this.pointers.length === 1 ? this.pointers[0] : undefined;
  }

  private slop(p: Tracked): number {
    return p.kind === "mouse" ? MOUSE_SLOP_PX : TAP_SLOP_PX;
  }

  private find(id: number): Tracked | undefined {
    return this.pointers.find((p) => p.id === id);
  }

  private remove(p: Tracked): void {
    this.pointers = this.pointers.filter((q) => q !== p);
  }
}
