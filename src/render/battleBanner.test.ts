// The outline of the hexes a banner reaches: the outer edges of the group and no other.
import { describe, expect, it } from "vitest";
import { outlineEdges } from "./battleBanner";

const R = 32;
const center = (h: { x: number; y: number }) => ({ x: (h.x + (h.y & 1 ? 0.5 : 0)) * Math.sqrt(3) * R, y: h.y * 1.5 * R });
const edges = (...hexes: [number, number][]) => outlineEdges(hexes.map(([x, y]) => ({ x, y })), center, R);

describe("outlineEdges", () => {
  it("leaves out the edges between two hexes of the group", () => {
    expect(edges()).toEqual([]);
    expect(edges([5, 5])).toHaveLength(6);
    expect(edges([5, 5], [6, 5])).toHaveLength(10);
    // Apart: nothing in common.
    expect(edges([5, 5], [8, 5])).toHaveLength(12);
    // A hex with all six neighbours: 18 edges around the seven hexes, none inside.
    const flower = edges([5, 5], [6, 5], [4, 5], [5, 4], [6, 4], [5, 6], [6, 6]);
    expect(flower).toHaveLength(18);
    const c = center({ x: 5, y: 5 });
    for (const [a, b] of flower) expect(Math.hypot((a.x + b.x) / 2 - c.x, (a.y + b.y) / 2 - c.y)).toBeGreaterThan(R * 1.5);
  });
});
