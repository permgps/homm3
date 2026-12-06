import { describe, expect, it } from "vitest";
import { COMPACT_MAX_H, DESKTOP_MIN_W, isCompact, pickLayout, primaryInput } from "./layout";

describe("pickLayout", () => {
  it.each([
    [1440, 900, "desktop"],
    [1024, 768, "desktop"], // tablet landscape
    [852, 393, "compact-landscape"], // phone landscape
    [640, 360, "compact-landscape"],
    [800, 450, "compact-landscape"], // small desktop window
    [393, 852, "portrait"], // phone portrait
    [360, 640, "portrait"],
  ] as const)("%i×%i → %s", (width, height, layout) => {
    expect(pickLayout({ width, height })).toBe(layout);
  });

  it("switches to compact exactly below the height threshold", () => {
    expect(pickLayout({ width: 1200, height: COMPACT_MAX_H - 1 })).toBe("compact-landscape");
    expect(pickLayout({ width: 1200, height: COMPACT_MAX_H })).toBe("desktop");
  });

  it("uses portrait only for upright screens narrower than the desktop width", () => {
    expect(pickLayout({ width: DESKTOP_MIN_W - 1, height: 1000 })).toBe("portrait");
    expect(pickLayout({ width: DESKTOP_MIN_W, height: 1000 })).toBe("desktop");
  });

  it("treats a square screen as landscape", () => {
    expect(pickLayout({ width: 500, height: 500 })).toBe("compact-landscape");
    expect(pickLayout({ width: 700, height: 700 })).toBe("desktop");
  });

  it("isCompact is true for phone layouts only", () => {
    expect(isCompact("desktop")).toBe(false);
    expect(isCompact("compact-landscape")).toBe(true);
    expect(isCompact("portrait")).toBe(true);
  });
});

describe("primaryInput", () => {
  it("maps a coarse pointer to touch", () => {
    expect(primaryInput(true)).toBe("touch");
    expect(primaryInput(false)).toBe("mouse");
  });
});
