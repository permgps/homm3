// The click that follows the tap which opened the build grid on touch must not reach the grid.
import { describe, expect, it, vi } from "vitest";

vi.mock("../../app/controller", () => ({ controller: {} }));

const { GHOST_CLICK_MS, GhostClickGuard } = await import("./BuildScreen");

describe("ghost click guard", () => {
  it("swallows a click that comes right after the grid opened without a pointerdown of its own", () => {
    const guard = new GhostClickGuard(1000);
    expect(guard.allowsClick(1000)).toBe(false);
    expect(guard.allowsClick(1000 + GHOST_CLICK_MS - 1)).toBe(false);
  });

  it("lets a click through once the leftover window is over", () => {
    const guard = new GhostClickGuard(1000);
    expect(guard.allowsClick(1000 + GHOST_CLICK_MS)).toBe(true);
  });

  it("lets a click through at once after a pointerdown inside the grid", () => {
    const guard = new GhostClickGuard(1000);
    guard.pointerDown();
    expect(guard.allowsClick(1010)).toBe(true);
  });

  it("the window is a few hundred milliseconds", () => {
    expect(GHOST_CLICK_MS).toBeGreaterThanOrEqual(300);
    expect(GHOST_CLICK_MS).toBeLessThanOrEqual(500);
  });
});
