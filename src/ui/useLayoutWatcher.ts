import { useEffect } from "react";
import { controller } from "../app/controller";
import { PointerMode, pickLayout, primaryInput } from "../app/layout";

/** Keeps the store's layout and input mode in step with the viewport and pointer type. Mount once. */
export function useLayoutWatcher(): void {
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)");

    const update = () => {
      // Layout viewport, not visualViewport: a page pinch-zoom must not flip the layout.
      const width = window.innerWidth;
      const height = window.innerHeight;
      controller.setViewport(pickLayout({ width, height }), pointer.current ?? primaryInput(coarse.matches));
    };
    // A hybrid device (touch laptop, tablet with a mouse) switches mode with the pointer actually used.
    const pointer = new PointerMode(update);
    const onDown = (e: PointerEvent) => pointer.down(e.pointerType);
    const onUp = () => pointer.up();

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    coarse.addEventListener("change", update);
    window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    window.addEventListener("pointerup", onUp, { capture: true, passive: true });
    window.addEventListener("pointercancel", onUp, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      coarse.removeEventListener("change", update);
      window.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("pointerup", onUp, { capture: true });
      window.removeEventListener("pointercancel", onUp, { capture: true });
      pointer.stop();
    };
  }, []);
}
