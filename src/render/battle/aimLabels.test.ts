import { expect, it } from "vitest";
import { placeLabels } from "./aimLabels";

const box = (x: number, y: number, width = 60) => ({ x, y, width, height: 16 });

it("labels that would cover each other are stacked upward, the others stay", () => {
  expect(placeLabels([box(0, 100), box(50, 100), box(100, 100)])).toEqual([100, 84, 100]);
  expect(placeLabels([box(0, 100), box(20, 100), box(40, 100)])).toEqual([100, 84, 68]);
  expect(placeLabels([box(0, 100, 30), box(50, 100, 30), box(0, 50)])).toEqual([100, 100, 50]);
});
