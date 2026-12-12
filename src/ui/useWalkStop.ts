import { useEffect } from "react";
import { controller } from "../app/controller";

/**
 * While a hero walks, a press anywhere (map, panels, minimap; any mouse button, finger or pen) stops it and
 * does nothing else: it reaches neither the map's gestures nor the pressed button. Mount once.
 */
export function useWalkStop(): void {
  useEffect(() => {
    // The browser sends the click (and double click) of a taken press on its own: they are dropped as well.
    let taken = false;
    const onDown = (e: PointerEvent) => {
      taken = controller.pressDuringWalk(e.timeStamp);
      if (taken) e.stopPropagation();
    };
    const onClick = (e: MouseEvent) => {
      // detail 0: a button activated from the keyboard, not by a press.
      if (!taken || e.detail === 0) return;
      e.stopPropagation();
      e.preventDefault();
    };

    window.addEventListener("pointerdown", onDown, { capture: true });
    window.addEventListener("click", onClick, { capture: true });
    window.addEventListener("dblclick", onClick, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("dblclick", onClick, { capture: true });
    };
  }, []);
}
