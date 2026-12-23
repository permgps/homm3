// A tap on the map may open a window at once; the browser then sends the tap's click to whatever now lies under the
// finger. Such a click must answer nothing: a window opened from the map takes only a press that began on it, and
// the keyboard. (Cells with a long press of their own do the same in ui/hero/useLongPress.ts.)

/** Takes the guard on the window (or any target that hears the events first); returns the way to take it off. */
export function guardGhostClicks(target: EventTarget): () => void {
  let pressedMap: EventTarget | null = null;
  const isMap = (on: EventTarget | null) => (on as { tagName?: string } | null)?.tagName === "CANVAS";
  const down = (e: Event) => {
    pressedMap = isMap(e.target) ? e.target : null;
  };
  const click = (e: Event) => {
    // A click of the keyboard has no count.
    if ((e as MouseEvent).detail === 0 || pressedMap === null || e.target === pressedMap) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  target.addEventListener("pointerdown", down, true);
  target.addEventListener("click", click, true);
  return () => {
    target.removeEventListener("pointerdown", down, true);
    target.removeEventListener("click", click, true);
  };
}
