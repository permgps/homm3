// How the field comes closer to a strike aimed by a finger, on numbers written by hand, and the view it moves.
// Oracle: docs/mechanics/battle-interface.md#aiming-a-strike (Small field).
import { describe, expect, it } from "vitest";
import { FieldView } from "../../render/battle/fieldView";
import { frameClash, type ClashFrame } from "./aimFrame";
import type { HexSpot } from "./forecastPlace";

const HEX = 50;
/** A field of 800 × 600 with hexes 50 wide on an upright phone of 400 × 600: fitted at 0.5, a hex is 25 px. */
const phone = () => {
  const view = new FieldView({ width: 800, height: 600, hex: HEX, trim: 0 });
  view.layout(400, 600, "portrait");
  return view;
};
/** The spots of field points as the view shows them. */
const spots = (view: FieldView, points: [number, number][]): HexSpot[] => points.map(([x, y]) => ({ x: view.place.x + x * view.place.scale, y: view.place.y + y * view.place.scale, r: (HEX / Math.sqrt(3)) * view.place.scale }));
const frame = (view: FieldView, clash: [number, number][], more: Partial<ClashFrame> = {}): ClashFrame => ({
  screen: { width: 400, height: 600 },
  bars: [{ left: 0, top: 560, right: 400, bottom: 600 }],
  window: { width: 200, height: 80 },
  now: view.place,
  clash: spots(view, clash),
  wish: [],
  clamp: (p) => view.clamp(p),
  ...more,
});
const RING: [number, number][] = [[400, 300], [350, 300], [450, 300], [375, 257], [425, 257], [375, 343], [425, 343]];
const settle = (view: FieldView) => {
  for (let i = 0; i < 100 && view.step(16); i++);
};

describe("frameClash", () => {
  it("brings a small field to hexes of 44 to 60 px with the clash on the screen beside the bar and the window", () => {
    const view = phone();
    expect(view.place.scale).toBe(0.5);
    view.focus(frameClash(frame(view, RING))!);
    settle(view);
    const hex = view.place.scale * HEX;
    expect(hex).toBeGreaterThanOrEqual(44);
    expect(hex).toBeLessThanOrEqual(60);
    // The window of 80 px has room over or under the clash, and nothing of it lies under the bar.
    const ys = spots(view, RING).flatMap((s) => [s.y - s.r, s.y + s.r]);
    const xs = spots(view, RING).flatMap((s) => [s.x - s.r * 0.87, s.x + s.r * 0.87]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(400);
    expect(Math.max(Math.min(...ys), 560 - Math.max(...ys))).toBeGreaterThanOrEqual(96);
  });

  it("leaves a view alone that is large enough and shows everything", () => {
    const view = phone();
    view.focus(frameClash(frame(view, RING))!);
    settle(view);
    expect(frameClash(frame(view, RING))).toBeNull();
    // Dragged until a place is off the screen, it comes back.
    view.panBy(-140, 0);
    expect(frameClash(frame(view, RING))).not.toBeNull();
  });

  it("a shooter is kept in sight only when there is room for it too", () => {
    const view = phone();
    const near = frameClash(frame(view, [[400, 300]], { wish: spots(view, [[250, 300]]) }))!;
    const far = frameClash(frame(view, [[700, 300]], { wish: spots(view, [[50, 300]]) }))!;
    const x = (p: typeof near, at: number) => p.x + at * p.scale;
    expect(x(near, 250)).toBeGreaterThan(20);
    expect(x(near, 400)).toBeLessThan(380);
    expect(x(far, 700)).toBeGreaterThan(20);
    expect(x(far, 700)).toBeLessThan(380);
  });

  it("nothing to show: nothing to do", () => {
    expect(frameClash(frame(phone(), []))).toBeNull();
  });
});

describe("the view of the field", () => {
  const near = { x: -200, y: -100, scale: 1 };

  it("goes closer smoothly and comes back to what it was", () => {
    const view = phone();
    const before = view.place;
    view.focus(near);
    view.step(16);
    expect(view.place.scale).toBeGreaterThan(0.5);
    expect(view.place.scale).toBeLessThan(1);
    settle(view);
    expect(view.place.scale).toBe(1);
    // Another clash meanwhile: the way back is still to the first view.
    view.focus({ x: -400, y: 0, scale: 1.1 });
    settle(view);
    view.release();
    settle(view);
    expect(view.place).toEqual(before);
  });

  it("comes back to a view the player had enlarged before", () => {
    const view = phone();
    view.zoomAt(1.6, 100, 200);
    const before = view.place;
    view.focus({ ...near, scale: 1.1 });
    settle(view);
    view.release();
    settle(view);
    for (const k of ["x", "y", "scale"] as const) expect(view.place[k]).toBeCloseTo(before[k], 6);
  });

  it("stays where the player has pinched or dragged it meanwhile", () => {
    for (const touch of [(v: FieldView) => v.zoomAt(1.05, 200, 300), (v: FieldView) => v.panBy(-20, 10)]) {
      const view = phone();
      view.focus(near);
      settle(view);
      expect(touch(view)).toBe(true);
      const mine = view.place;
      view.release();
      settle(view);
      expect(view.place).toEqual(mine);
    }
  });

  it("keeps its zoom when the phone is turned, and never leaves the screen or passes a hex of 60 px", () => {
    const view = phone();
    view.zoomAt(1.8, 200, 150);
    view.layout(600, 400, "compact");
    expect(view.zoom).toBeCloseTo(Math.min(1.8, 60 / HEX / (400 / 600)), 6);
    view.zoomAt(100, 0, 0);
    expect(view.place.scale * HEX).toBeCloseTo(60, 6);
    view.panBy(9999, 9999);
    expect([view.place.x, view.place.y]).toEqual([0, 0]);
    view.zoomAt(0.001, 0, 0);
    expect(view.zoom).toBe(1);
  });

  it("follows the acting stack in an enlarged view only", () => {
    const view = phone();
    const fitted = view.place;
    view.keepInView({ x: 780, y: 590 });
    expect(view.place).toBe(fitted);
    view.zoomAt(2, 0, 0);
    view.keepInView({ x: 780, y: 300 });
    expect(view.place.x + 780 * view.place.scale).toBeLessThanOrEqual(400);
  });
});
