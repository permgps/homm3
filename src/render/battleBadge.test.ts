// The badge of a stack on the battlefield keeps its number readable at the scale the field opens with.
import { describe, expect, it } from "vitest";
import { BADGE_FONT_PX, COMPACT_HEIGHT, MIN_BADGE_PX, badgeRoom, badgeScale, stageOfSign } from "./battleBadge";

/** The field's scale when it opens: a phone upright (393 px wide), one on its side (343 px high) and a wide window. */
const PORTRAIT = 393 / 963;
const LANDSCAPE = 343 / 556;

describe("badgeScale", () => {
  const onScreen = (field: number) => BADGE_FONT_PX * field * badgeScale(field);

  it("no number is lower than the smallest readable size", () => {
    for (const field of [0.3, PORTRAIT, LANDSCAPE, 0.8, 1, 1.6]) expect(onScreen(field)).toBeGreaterThanOrEqual(MIN_BADGE_PX - 1e-9);
    expect(MIN_BADGE_PX).toBeGreaterThanOrEqual(11);
  });

  it("a field that is large enough keeps the badge as it is, and so does a zoomed one", () => {
    expect([1, 1.08, 1.6].map(badgeScale)).toEqual([1, 1, 1]);
  });

  it("the badge of a two-digit number stays about as wide as a hex at the opening scale of an upright phone", () => {
    const hex = Math.sqrt(3) * 32 * PORTRAIT;
    expect(22 * PORTRAIT * badgeScale(PORTRAIT)).toBeLessThanOrEqual(hex);
  });
});

describe("badgeRoom", () => {
  /** The scale of the field on a tablet (1024 × 768) and on the smallest phones, upright and on its side. */
  const [TABLET, SMALL_PORTRAIT, SMALL_LANDSCAPE] = [0.751, 0.374, 0.452];
  /** The height of a row of hexes in field px: the plates of two stacks one under another must fit into it. */
  const ROW = 32 * 1.5;

  it("both plates stand where a figure keeps its room beside them: on a computer, a tablet and a field that is zoomed in", () => {
    for (const field of [TABLET, 1, 1.16, 1.6]) expect(badgeRoom(badgeScale(field))).toBe("full");
  });

  it("on a phone one low plate stands at the feet", () => {
    for (const field of [PORTRAIT, LANDSCAPE, SMALL_PORTRAIT, SMALL_LANDSCAPE]) expect(badgeRoom(badgeScale(field))).toBe("compact");
  });

  it("the low plate leaves room between two stacks one under another", () => {
    for (const field of [PORTRAIT, LANDSCAPE, SMALL_PORTRAIT, SMALL_LANDSCAPE]) expect(COMPACT_HEIGHT * badgeScale(field)).toBeLessThan(ROW);
  });
});

describe("stageOfSign", () => {
  it("counts the stage a sign stands for", () => {
    expect(["", "I", "II", "III", "IV"].map(stageOfSign)).toEqual([0, 1, 2, 3, 4]);
  });
});
