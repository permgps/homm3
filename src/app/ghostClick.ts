// A tap on the map may open a window at once; the browser then sends the tap's click to whatever now lies under the
// finger. Such a click must answer nothing: a window opened from the map takes only a press that began on it, and
// the keyboard. (Cells with a long press of their own do the same in ui/hero/useLongPress.ts.)

/** The options that take a listener off: Node 24.24.0, where the tests run, ignores the short form `true` there. */
const CAPTURE = { capture: true };

/** Presses that come this soon (ms) after one another are one impatient click. */
const BURST_MS = 400;

/**
 * Called when a press has closed a window: the further presses of the same double click act on nothing, for they
 * would go to whatever lay under the window. Each taken press starts the time anew; the first one after it is an ordinary
 * press again. `now` is the time of the press in the clock of the events.
 */
export function swallowPresses(target: EventTarget, now = performance.now()): void {
  let last = now;
  let taken = false;
  const TYPES = ["pointerdown", "pointerup", "click", "dblclick", "contextmenu"];
  const onEvent = (e: Event) => {
    if (e.type === "pointerdown") {
      taken = e.timeStamp - last < BURST_MS;
      if (taken) last = e.timeStamp;
      else for (const type of TYPES) target.removeEventListener(type, onEvent, CAPTURE);
    }
    // What follows a taken press is its own; a click of the keyboard has no count.
    if (!taken || (e.type === "click" && (e as MouseEvent).detail === 0)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  for (const type of TYPES) target.addEventListener(type, onEvent, true);
}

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
    target.removeEventListener("pointerdown", down, CAPTURE);
    target.removeEventListener("click", click, CAPTURE);
  };
}
