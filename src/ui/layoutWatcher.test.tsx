// The browser's listeners of the layout and the input mode. The runner takes *.test.ts alone, so
// ui/lands/turnWords.test.ts imports this file. The hook's one effect is run by hand, the window is a stand-in.
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { controller } from "../app/controller";
import { SWITCH_MS } from "../app/layout";
import { useLayoutWatcher } from "./useLayoutWatcher";

/** The slot React's hooks are asked through; a test that calls a hook by itself fills it. */
const hooks = (React as unknown as { __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: { H: unknown } }).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

describe("the input mode of a device with a mouse and a finger", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(["pointerup", "pointercancel"])("follows the finger once its press has ended (%s)", (end) => {
    vi.useFakeTimers();
    const listeners: Record<string, (e: unknown) => void> = {};
    vi.stubGlobal("window", {
      innerWidth: 1280,
      innerHeight: 800,
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      addEventListener: (type: string, listener: (e: unknown) => void) => (listeners[type] = listener),
      removeEventListener: () => {},
    });
    const set = vi.spyOn(controller, "setViewport").mockImplementation(() => {});
    const before = hooks.H;
    hooks.H = { useEffect: (effect: () => void) => effect() };
    try {
      useLayoutWatcher();
    } finally {
      hooks.H = before;
    }
    expect(set).toHaveBeenLastCalledWith("desktop", "mouse");
    listeners.pointerdown({ pointerType: "touch" });
    vi.advanceTimersByTime(SWITCH_MS * 3);
    // While the press holds nothing moves under the finger.
    expect(set).toHaveBeenCalledTimes(1);
    listeners[end]({});
    vi.advanceTimersByTime(SWITCH_MS);
    expect(set).toHaveBeenLastCalledWith("desktop", "touch");
  });
});
