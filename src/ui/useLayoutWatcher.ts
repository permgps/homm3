import { useEffect } from "react";
import { controller } from "../app/controller";
import { pickLayout, primaryInput } from "../app/layout";

/** Keeps the store's layout and input mode in step with the viewport and pointer type. Mount once. */
export function useLayoutWatcher(): void {
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)");
    let lastPointer: "mouse" | "touch" | null = null;

    const update = () => {
      // Layout viewport, not visualViewport: a page pinch-zoom must not flip the layout.
      const width = window.innerWidth;
      const height = window.innerHeight;
      controller.setViewport(pickLayout({ width, height }), lastPointer ?? primaryInput(coarse.matches));
    };
    // A hybrid device (touch laptop, tablet with a mouse) switches mode with the pointer actually used.
    const onPointer = (e: PointerEvent) => {
      const kind = e.pointerType === "mouse" ? "mouse" : e.pointerType ? "touch" : null;
      if (!kind || kind === lastPointer) return;
      lastPointer = kind;
      update();
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    coarse.addEventListener("change", update);
    window.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      coarse.removeEventListener("change", update);
      window.removeEventListener("pointerdown", onPointer, { capture: true });
    };
  }, []);
}
