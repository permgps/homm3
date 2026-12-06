import { describe, expect, it } from "vitest";
import { TapConfirm, resolveBattleTap, type TapPlan } from "./touch";

const plan = (x: number, y: number, from: [number, number] | null = null, legal = true): TapPlan => ({
  hex: { x, y },
  from: from ? { x: from[0], y: from[1] } : null,
  legal,
});

describe("resolveBattleTap", () => {
  it("the first tap only previews", () => {
    expect(resolveBattleTap(null, plan(3, 4))).toBe("preview");
  });

  it("a second tap on the same hex from the same side acts", () => {
    expect(resolveBattleTap({ hex: { x: 3, y: 4 }, from: { x: 2, y: 4 } }, plan(3, 4, [2, 4]))).toBe("act");
    expect(resolveBattleTap({ hex: { x: 5, y: 5 }, from: null }, plan(5, 5))).toBe("act");
  });

  it("the same hex from another side previews again", () => {
    expect(resolveBattleTap({ hex: { x: 3, y: 4 }, from: { x: 2, y: 4 } }, plan(3, 4, [4, 4]))).toBe("preview");
    expect(resolveBattleTap({ hex: { x: 3, y: 4 }, from: null }, plan(3, 4, [4, 4]))).toBe("preview");
  });

  it("another hex previews again", () => {
    expect(resolveBattleTap({ hex: { x: 3, y: 4 }, from: null }, plan(6, 4))).toBe("preview");
  });

  it("an illegal target never acts", () => {
    expect(resolveBattleTap({ hex: { x: 3, y: 4 }, from: null }, plan(3, 4, null, false))).toBe("preview");
  });
});

describe("TapConfirm", () => {
  it("acts on the confirming tap and forgets the preview afterwards", () => {
    const taps = new TapConfirm();
    expect(taps.tap(plan(1, 1))).toBe("preview");
    expect(taps.current).toEqual({ hex: { x: 1, y: 1 }, from: null });
    expect(taps.tap(plan(1, 1))).toBe("act");
    expect(taps.current).toBeNull();
    expect(taps.tap(plan(1, 1))).toBe("preview");
  });

  it("a cleared preview (turn changed) needs a new first tap", () => {
    const taps = new TapConfirm();
    taps.tap(plan(2, 2));
    taps.clear();
    expect(taps.tap(plan(2, 2))).toBe("preview");
  });

  it("an illegal tap drops the preview", () => {
    const taps = new TapConfirm();
    taps.tap(plan(2, 2));
    expect(taps.tap(plan(7, 7, null, false))).toBe("preview");
    expect(taps.current).toBeNull();
    expect(taps.tap(plan(2, 2))).toBe("preview");
  });

  it("switching the side keeps previewing until two taps agree", () => {
    const taps = new TapConfirm();
    taps.tap(plan(4, 4, [3, 4]));
    expect(taps.tap(plan(4, 4, [5, 4]))).toBe("preview");
    expect(taps.tap(plan(4, 4, [5, 4]))).toBe("act");
  });
});
