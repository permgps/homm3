// The geometry of the zone marks: hatching stays inside its hex, the teeth of the outline look inside, the way of a
// flyer is one arc. Expected values follow from a hexagon of radius 10 with its corners up and down.
import { describe, expect, it } from "vitest";
import { outlineEdges } from "../battleBanner";
import { hatchChord, sawEdge, wayPoints } from "./battleZones";

const R = 10;
const center = (h: { x: number; y: number }) => ({ x: h.x * Math.sqrt(3) * R + (h.y & 1 ? (Math.sqrt(3) * R) / 2 : 0), y: h.y * 1.5 * R });

describe("the marks of the zones", () => {
  it("a hatching line runs from side to side of the hexagon and misses it far from the centre", () => {
    const [a, b] = hatchChord(0, R)!;
    for (const p of [a, b]) {
      expect(p.x + p.y).toBeCloseTo(0);
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(R);
      expect(Math.hypot(p.x, p.y)).toBeGreaterThan(8.6);
    }
    expect(hatchChord(2 * R, R)).toBeNull();
  });

  it("every point of the saw lies nearer to the hex's centre than the edge it follows", () => {
    const edges = outlineEdges([{ x: 2, y: 3 }], center, R);
    expect(edges).toHaveLength(6);
    const c = center({ x: 2, y: 3 });
    for (const edge of edges) {
      const mid = { x: (edge[0].x + edge[1].x) / 2, y: (edge[0].y + edge[1].y) / 2 };
      // How far a point is from the centre along the way to the middle of the edge.
      const out = (p: { x: number; y: number }) => ((p.x - c.x) * (mid.x - c.x) + (p.y - c.y) * (mid.y - c.y)) / Math.hypot(mid.x - c.x, mid.y - c.y);
      const depth = sawEdge(edge, R).map((p) => out(mid) - out(p));
      depth.forEach((d, i) => expect(d).toBeCloseTo(i % 2 ? 3.2 : 1.2));
    }
  });

  it("a walker's way passes through every hex, a flyer's is an arc that ends on the hex", () => {
    const way = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }];
    const walked = wayPoints(way, false, 10);
    expect(walked).toContainEqual({ x: 100, y: 0 });
    expect(walked.at(-1)).toEqual({ x: 100, y: 50 });
    const flown = wayPoints([way[0], way[1]], true, 10);
    expect(Math.min(...flown.map((p) => p.y))).toBeLessThan(-30);
    expect(flown.at(-1)!.y).toBeCloseTo(0);
  });
});
