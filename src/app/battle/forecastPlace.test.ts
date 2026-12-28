// The place of the forecast window: a field of 500 × 300 px, a window of 160 × 80 px.
import { describe, expect, it } from "vitest";
import { placeForecast, type Box, type ForecastSurroundings } from "./forecastPlace";

const FIELD: Box = { left: 0, top: 50, right: 500, bottom: 350 };
const bar = (top: number, bottom: number): Box => ({ left: 0, top, right: 500, bottom });
const place = (more: Partial<ForecastSurroundings>) =>
  placeForecast({ field: FIELD, size: { width: 160, height: 80 }, line: bar(350, 374), others: [], target: [], near: [], prefer: "bottom", ...more });

describe("the place of the forecast window", () => {
  it("is the middle of the bottom, just above the status line, or of the top", () => {
    expect(place({})).toEqual({ x: 170, y: 262 });
    expect(place({ prefer: "top" })).toEqual({ x: 170, y: 58 });
  });

  it("goes up by as many lines as the status line grows", () => {
    expect(place({ line: bar(334, 374) }).y).toBe(246);
    expect(place({ line: bar(299, 374) }).y).toBe(211);
  });

  it("stands under a line at the top, also when only one of the two is there", () => {
    expect(place({ line: bar(50, 90), prefer: "top" }).y).toBe(98);
    expect(place({ line: bar(50, 90), prefer: "bottom" }).y).toBe(262);
  });

  it("keeps clear of toasts, however many, and of a window above the line", () => {
    const toasts: Box = { left: 150, top: 62, right: 350, bottom: 140 };
    expect(place({ line: bar(50, 74), others: [toasts], prefer: "top" }).y).toBe(148);
    expect(place({ others: [{ left: 100, top: 290, right: 400, bottom: 340 }] }).y).toBe(202);
  });

  it("goes to the other end, else to a side, rather than cover the target or its neighbour", () => {
    const low = { x: 250, y: 300, r: 20 };
    const high = { x: 250, y: 100, r: 20 };
    expect(place({ target: [low] })).toEqual({ x: 170, y: 58 });
    expect(place({ target: [low], near: [high] })).toEqual({ x: 8, y: 262 });
    expect(place({ target: [low, high], near: [{ x: 90, y: 300, r: 20 }] })).toEqual({ x: 332, y: 262 });
  });

  it("keeps off the place of the attacker and the other places offered as off the target", () => {
    expect(place({ places: [{ x: 250, y: 300, r: 20 }] })).toEqual({ x: 170, y: 58 });
    expect(place({ target: [{ x: 250, y: 100, r: 20 }], places: [{ x: 250, y: 300, r: 20 }] })).toEqual({ x: 8, y: 262 });
  });

  it("on a field with no room left keeps the line clear and lets the toasts be covered", () => {
    const small: Box = { left: 0, top: 0, right: 300, bottom: 160 };
    const at = place({ field: small, line: { left: 0, top: 0, right: 300, bottom: 60 }, others: [{ left: 50, top: 12, right: 250, bottom: 130 }], prefer: "top" });
    expect(at.y).toBe(68);
  });
});
