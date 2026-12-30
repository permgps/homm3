import { useRef, type MouseEvent, type PointerEvent } from "react";

/** How long a press must last to count as a long press (ms). */
const HOLD_MS = 500;
/** A finger or pointer that travels farther than this (CSS px) is scrolling, not pressing. */
const MOVE_PX = 10;

/**
 * Handlers for an element with two meanings: a tap or click, and a long press
 * (an information card). A long press also answers a right click, so the mouse
 * reaches the same card; after a long press the click that follows it is
 * swallowed. A right click has no click after it, so there is nothing to
 * swallow and it opens the card every time.
 *
 * A pointer click counts only when its press began on this element: a tap
 * that opens a screen (a map tap, say) is followed by the browser's
 * compatibility click, which lands on whatever now lies under the finger and
 * must not act there. Keyboard activation (Enter or Space, a click with
 * `detail` 0) always counts. Spread the result onto the element.
 */
export function useLongPress(onHold: () => void, onTap?: () => void) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  const pressed = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);

  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };

  return {
    onPointerDown: (e: PointerEvent) => {
      fired.current = false;
      if (e.pointerType === "mouse" && e.button !== 0) {
        pressed.current = false;
        return;
      }
      pressed.current = true;
      start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = window.setTimeout(() => {
        timer.current = null;
        fired.current = true;
        onHold();
      }, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      const s = start.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX) clear();
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: () => {
      clear();
      pressed.current = false;
    },
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      if (fired.current) return;
      clear();
      // Only a press that began here (a finger, Ctrl and the main button) may still end in a click.
      fired.current = pressed.current;
      onHold();
    },
    onClick: (e: MouseEvent) => {
      const ownPress = pressed.current;
      pressed.current = false;
      if (fired.current) {
        fired.current = false;
        if (e.detail !== 0) return;
      }
      // A pointer click without a press on this element is a ghost of a tap elsewhere.
      if (e.detail !== 0 && !ownPress) return;
      onTap?.();
    },
  };
}
