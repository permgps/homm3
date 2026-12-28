// The places of the marks of an aimed strike. Oracle: docs/mechanics/battle-interface.md#aiming-a-strike.
import { describe, expect, it } from "vitest";
import { arrowPoints, freeSpot, nearestPair } from "./battleAim";

const C = { x: 0, y: 0 };

describe("the marks of an aimed strike", () => {
  it("the sign of the type stands over the target, else at a side or under it, where nothing is hidden", () => {
    expect(freeSpot(C, 40, [], 20)).toEqual({ x: 0, y: -40 });
    expect(freeSpot(C, 40, [{ x: 0, y: -48 }], 20)).toEqual({ x: 40, y: 0 });
    expect(freeSpot(C, 40, [{ x: 5, y: -48 }, { x: 30, y: 0 }], 20)).toEqual({ x: -40, y: 0 });
    // No free one: the freest.
    expect(freeSpot(C, 40, [{ x: 0, y: -40 }, { x: 40, y: 0 }, { x: -40, y: 0 }, { x: 0, y: 55 }], 20)).toEqual({ x: 0, y: 40 });
  });

  it("the arrow goes between the two nearest hexes of the bodies, its tip at the target", () => {
    const [a, b] = nearestPair([{ x: -100, y: 0 }, { x: -50, y: 0 }], [{ x: 0, y: 0 }, { x: 50, y: 0 }]);
    expect([a, b]).toEqual([{ x: -50, y: 0 }, { x: 0, y: 0 }]);
    const points = arrowPoints(a, b, 0.2, 0.9, 6);
    expect(Math.max(...points.map((p) => p.x))).toBeCloseTo(-5, 6);
    expect(Math.min(...points.map((p) => p.x))).toBeCloseTo(-40, 6);
  });
});
