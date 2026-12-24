// The regions on 200 seeds. Oracle: docs/mechanics/war-of-lands.md#what-we-adopt (the pattern, the starts, the table of
// neutral regions). The expected values are written out here, not taken from the code.
import { describe, expect, it } from "vitest";
import type { Point } from "../core";
import { generateRegions, type RegionPlan } from "./index";

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const PAIRS: [string, string][] = [
  ["order", "forest"],
  ["forest", "order"],
  ["order", "order"],
];
const plansOf = (seed: number): RegionPlan[] => generateRegions(seed, PAIRS[seed % PAIRS.length]);

/** The weekly growth of the basic creatures of tiers 1 to 5. */
const GROWTH: Record<string, [string, number][]> = {
  order: [["slinger", 14], ["shieldbearer", 8], ["wolfhound", 7], ["crossbowman", 4], ["standardBearer", 3]],
  forest: [["hornetSwarm", 14], ["falconer", 8], ["boar", 7], ["brownBear", 4], ["druid", 3]],
};
/** The cells by number (row by row): neutral ones beside a starting region, away from them, in the middle; and the starts. */
const NEAR_START = [1, 3, 8, 10];
const EDGE = [2, 9];
const MIDDLE = [5, 6];
const LEFT_START = [0, 4];
const RIGHT_START = [11, 7];

const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
const strength = (plan: RegionPlan) => plan.garrison.map((s) => `${s.creature}:${s.count}`).join(",");
/** The number of the cell after a half turn: (c, r) to (3 - c, 2 - r). */
const turned = (i: number) => 11 - i;

describe("generateRegions on 200 seeds", () => {
  it("gives twelve regions in the pattern of four columns and three rows", () => {
    for (const seed of SEEDS) {
      const plans = plansOf(seed);
      expect(plans.map((p) => [p.cell.column, p.cell.row])).toEqual([[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2]]);
    }
  });

  it("joins them into a connected symmetrical graph with two to four neighbours each, only across a common side", () => {
    for (const seed of SEEDS) {
      const plans = plansOf(seed);
      expect(plans).toHaveLength(12);
      plans.forEach((p, i) => {
        expect(p.neighbours.length).toBeGreaterThanOrEqual(2);
        expect(p.neighbours.length).toBeLessThanOrEqual(4);
        expect(new Set(p.neighbours).size).toBe(p.neighbours.length);
        for (const n of p.neighbours) {
          expect(plans[n].neighbours).toContain(i);
          expect(Math.abs(plans[n].cell.column - p.cell.column) + Math.abs(plans[n].cell.row - p.cell.row)).toBe(1);
        }
      });
      const seen = new Set([0]);
      for (const i of seen) for (const n of plans[i].neighbours) seen.add(n);
      expect(seen.size).toBe(12);
    }
  });

  it("closes some borders on every seed, always in mirrored pairs, and not the same ones", () => {
    const graphs = new Set<string>();
    const counts = new Set<number>();
    for (const seed of SEEDS) {
      const plans = plansOf(seed);
      const roads = plans.reduce((n, p) => n + p.neighbours.length, 0) / 2;
      counts.add(roads);
      plans.forEach((p, i) => expect(sorted(plans[turned(i)].neighbours)).toEqual(sorted(p.neighbours.map(turned))));
      graphs.add(JSON.stringify(plans.map((p) => sorted(p.neighbours))));
    }
    // The open pattern has 17 borders (3 rows of 3 and 4 columns of 2); one or two pairs are closed.
    expect([...counts].sort()).toEqual([13, 15]);
    expect(graphs.size).toBeGreaterThan(3);
  });

  it("starts are equal: mirrored land, as many neighbours, garrisons beside them as strong; the seed swaps the sides", () => {
    const sides = new Set<number>();
    for (const seed of SEEDS) {
      const factions = PAIRS[seed % PAIRS.length];
      const plans = plansOf(seed);
      const first = plans[0].start!;
      sides.add(first);
      expect([...LEFT_START, ...RIGHT_START].map((i) => plans[i].start)).toEqual([first, first, 1 - first, 1 - first]);
      expect(plans.filter((p) => p.start !== null)).toHaveLength(4);
      for (const i of [...LEFT_START, ...RIGHT_START]) {
        expect(plans[i]).toMatchObject({ fortification: 1, garrison: [], faction: factions[plans[i].start!] });
      }
      expect([...LEFT_START, ...RIGHT_START].map((i) => plans[i].terrain)).toEqual(["grass", "dirt", "grass", "dirt"]);
      const beside = (start: number[]) => start.map((i) => ({ neighbours: plans[i].neighbours.length, garrisons: plans[i].neighbours.map((n) => strength(plans[n])).sort() }));
      expect(beside(LEFT_START)).toEqual(beside(RIGHT_START));
      plans.forEach((p, i) => {
        const other = plans[turned(i)];
        expect(other.terrain).toBe(p.terrain);
        expect(other.fortification).toBe(p.fortification);
        if (p.start === null) expect([other.faction, strength(other)]).toEqual([p.faction, strength(p)]);
      });
    }
    expect([...sides].sort()).toEqual([0, 1]);
  });

  it("neutral regions have the fortification and the garrison of the table", () => {
    const seen: Record<string, Set<number>> = { near: new Set(), edge: new Set(), middle: new Set() };
    const rows = [
      { name: "near", cells: NEAR_START, forts: [0, 1], tiers: 2, weeks: 1 },
      { name: "edge", cells: EDGE, forts: [1, 2], tiers: 3, weeks: 2 },
      { name: "middle", cells: MIDDLE, forts: [2, 3], tiers: 5, weeks: 2 },
    ];
    for (const seed of SEEDS) {
      const plans = plansOf(seed);
      for (const { name, cells, forts, tiers, weeks } of rows) {
        for (const i of cells) {
          const plan = plans[i];
          expect(plan.start).toBeNull();
          expect(forts).toContain(plan.fortification);
          seen[name].add(plan.fortification);
          expect(plan.garrison.map((s) => [s.creature, s.count])).toEqual(GROWTH[plan.faction].slice(0, tiers).map(([creature, growth]) => [creature, growth * weeks]));
          expect(["grass", "dirt", "rough", "swamp", "snow", "sand"]).toContain(plan.terrain);
        }
      }
    }
    expect(Object.values(seen).map((s) => [...s].sort())).toEqual([[0, 1], [1, 2], [2, 3]]);
  });

  it("each half has the four lands that no start has, once each, and neutral towns of every faction come up", () => {
    const factions = new Set<string>();
    const order = new Set<string>();
    for (const seed of SEEDS) {
      const plans = plansOf(seed);
      // The neutral cells of one half: 1, 2, 3 and 5; the others are their half turns.
      const lands = [1, 2, 3, 5].map((i) => plans[i].terrain);
      expect([...lands].sort()).toEqual(["rough", "sand", "snow", "swamp"]);
      order.add(lands.join());
      for (const i of [1, 2, 3, 5]) factions.add(plans[i].faction);
    }
    expect([...factions].sort()).toEqual(["forest", "order"]);
    expect(order.size).toBeGreaterThan(10);
  });

  it("outlines are simple closed polygons inside the pattern that cover it without gaps, with the points of a common side shared", () => {
    const key = (p: Point) => `${p.x};${p.y}`;
    const shapes = new Set<string>();
    for (const seed of SEEDS) {
      const plans = plansOf(seed);
      expect(plans).toHaveLength(12);
      shapes.add(JSON.stringify(plans[5].outline));
      plans.forEach((p, i) => {
        for (const { x, y } of p.outline) {
          expect(x >= 0 && x <= 4 && y >= 0 && y <= 3).toBe(true);
          expect([Math.round(x * 100) / 100, Math.round(y * 100) / 100]).toEqual([x, y]);
        }
        expect(new Set(p.outline.map(key)).size).toBe(p.outline.length);
        expect(crossings(p.outline)).toBe(0);
        expect(area(p.outline)).toBeGreaterThan(0.5);
        // The half turn of the outline is the outline of the mirrored region.
        const mirrored = p.outline.map(({ x, y }) => key({ x: Math.round((4 - x) * 100) / 100, y: Math.round((3 - y) * 100) / 100 }));
        expect(new Set(plans[turned(i)].outline.map(key))).toEqual(new Set(mirrored));
      });
      // Every side is walked by two neighbouring cells in opposite directions, or by one cell on the frame.
      const walked = new Map<string, number>();
      for (const p of plans) p.outline.forEach((a, i) => walked.set(`${key(a)}|${key(p.outline[(i + 1) % p.outline.length])}`, 1));
      const alone = [...walked.keys()].filter((side) => !walked.has(side.split("|").reverse().join("|")));
      const ends = alone.map((side) => side.split("|"));
      // What is left over is one closed frame.
      expect(new Set(ends.map(([a]) => a))).toEqual(new Set(ends.map(([, b]) => b)));
      for (const i of [1, 5, 10]) for (const n of [i - 1, i + 1]) expect(plans[i].outline.filter((a) => plans[n].outline.some((b) => key(a) === key(b))).length).toBeGreaterThanOrEqual(2);
    }
    expect(shapes.size).toBeGreaterThan(190);
  });

  it("the same seed gives the same regions, and nothing of the given pair is changed", () => {
    const factions: [string, string] = ["order", "forest"];
    expect(generateRegions(7, factions)).toEqual(generateRegions(7, factions));
    expect(generateRegions(7, factions)).not.toEqual(generateRegions(8, factions));
    expect(factions).toEqual(["order", "forest"]);
  });
});

function area(points: Point[]): number {
  return Math.abs(points.reduce((sum, a, i) => sum + a.x * points[(i + 1) % points.length].y - a.y * points[(i + 1) % points.length].x, 0)) / 2;
}

/** How many pairs of sides that do not meet at a corner cross each other. */
function crossings(points: Point[]): number {
  const side = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const n = points.length;
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [points[i], points[i + 1], points[j], points[(j + 1) % n]];
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) count++;
    }
  }
  return count;
}
