import { describe, expect, it } from "vitest";
import { TapConfirm, resolveBattleTap, type TapKind, type TapPlan } from "./touch";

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

describe("every battle action by two taps", () => {
  // The first tap aims, the second acts («первое касание — прицел, второе — действие»): for cast, heal, catapult and tactics placement.
  const cases: { kind: TapKind; first: TapPlan; other: TapPlan }[] = [
    { kind: "cast", first: { hex: { x: 6, y: 4 }, from: null, legal: true, kind: "cast", key: "magicArrow" }, other: { hex: { x: 7, y: 4 }, from: null, legal: true, kind: "cast", key: "magicArrow" } },
    { kind: "heal", first: { hex: { x: 2, y: 5 }, from: null, legal: true, kind: "heal", key: "4" }, other: { hex: { x: 2, y: 7 }, from: null, legal: true, kind: "heal", key: "5" } },
    { kind: "catapult", first: { hex: { x: 9, y: 5 }, from: null, legal: true, kind: "catapult", key: "gate" }, other: { hex: { x: 9, y: 3 }, from: null, legal: true, kind: "catapult", key: "upperMiddle" } },
    { kind: "tactics", first: { hex: { x: 1, y: 4 }, from: null, legal: true, kind: "tactics", key: "2" }, other: { hex: { x: 2, y: 6 }, from: null, legal: true, kind: "tactics", key: "2" } },
  ];
  for (const c of cases) {
    it(`${c.kind}-first-preview`, () => {
      expect(new TapConfirm().tap(c.first)).toBe("preview");
    });
    it(`${c.kind}-second-act`, () => {
      const taps = new TapConfirm();
      taps.tap(c.first);
      expect(taps.tap({ ...c.first })).toBe("act");
    });
    it(`${c.kind}-other-preview`, () => {
      const taps = new TapConfirm();
      taps.tap(c.first);
      expect(taps.tap(c.other)).toBe("preview");
      expect(taps.tap({ ...c.other })).toBe("act");
    });
  }

  it("the same hex aimed by another kind or key previews again", () => {
    const taps = new TapConfirm();
    taps.tap({ hex: { x: 1, y: 4 }, from: null, legal: true, kind: "tactics", key: "2" });
    expect(taps.tap({ hex: { x: 1, y: 4 }, from: null, legal: true, kind: "tactics", key: "3" })).toBe("preview");
    expect(taps.tap({ hex: { x: 1, y: 4 }, from: null, legal: true, kind: "move" })).toBe("preview");
  });
});
