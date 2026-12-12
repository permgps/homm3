import { describe, expect, it } from "vitest";
import { STOP_BURST_MS, WalkStop } from "./walkStop";

describe("stopping the walking hero", () => {
  it("leaves a press alone while no hero walks", () => {
    const stop = new WalkStop();
    expect(stop.press(false, 0)).toBe(false);
    expect(stop.press(false, 1)).toBe(false);
  });

  it("takes a press while a hero walks", () => {
    expect(new WalkStop().press(true, 1000)).toBe(true);
  });

  it("takes the presses that follow at once, each one prolonging the burst", () => {
    const stop = new WalkStop();
    const step = STOP_BURST_MS - 1;
    stop.press(true, 1000);
    for (let i = 1; i <= 4; i++) expect(stop.press(false, 1000 + i * step)).toBe(true);
    expect(stop.press(false, 1000 + 4 * step + STOP_BURST_MS)).toBe(false);
  });

  it("an ordinary press after the burst starts no new one", () => {
    const stop = new WalkStop();
    stop.press(true, 1000);
    expect(stop.press(false, 1000 + STOP_BURST_MS)).toBe(false);
    expect(stop.press(false, 1001 + STOP_BURST_MS)).toBe(false);
  });

  it("forgets the burst on reset", () => {
    const stop = new WalkStop();
    stop.press(true, 1000);
    stop.reset();
    expect(stop.press(false, 1001)).toBe(false);
  });
});
