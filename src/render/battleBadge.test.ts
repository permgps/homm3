// The badge of a stack on the battlefield keeps its number readable at the scale the field opens with.
import { describe, expect, it } from "vitest";
import { BADGE_FONT_PX, MIN_BADGE_PX, badgeScale } from "./battleBadge";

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
