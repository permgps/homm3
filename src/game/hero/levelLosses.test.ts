// What a merge costs a stack: an increase of its level or its readiness. docs/mechanics/creature-growth-paths.md#formula
import { afterEach, describe, expect, it } from "vitest";
import { MAX_ARMY_SLOTS, expOfLevel, type ArmySlot } from "../core";
import { LEVEL_INCREASES } from "../config";
import { installStageFaction, stageCreature } from "../testing";
import { mergeLosses } from ".";

const militia = (count: number, exp?: number): ArmySlot => ({ creature: "militia", count, ...(exp !== undefined && { exp }) });
const slingers = (count: number, exp?: number): ArmySlot => ({ ...militia(count, exp), creature: "slinger" });
const hurlers = (count: number, exp: number): ArmySlot => ({ creature: "hurler", count, exp });

describe("mergeLosses", () => {
  it("names a stack that ends without an increase the best of the merged had, whichever comes in", () => {
    // Level 15 is the second increase; (10 × 55 + 10 × 30) / 20 = 42: level 12.
    expect(mergeLosses([hurlers(10, 55)], [hurlers(10, 30)])).toEqual([{ creature: "hurler", from: 15, to: 12, readiness: false }]);
    expect(mergeLosses([hurlers(10, 30)], [hurlers(10, 55)])).toEqual([{ creature: "hurler", from: 15, to: 12, readiness: false }]);
    expect(mergeLosses([militia(1, 14)], [militia(1)])).toEqual([{ creature: "militia", from: 5, to: 3, readiness: false }]);
  });

  it("each increase is asked about on its own: a point below its level is a loss, its level is none", () => {
    for (const { level } of LEVEL_INCREASES) {
      const need = expOfLevel(level);
      const best: ArmySlot = { creature: "militia", count: 1, exp: need + 1 };
      expect(mergeLosses([best], [militia(1, need - 1)]), `${level} kept`).toEqual([]);
      expect(mergeLosses([best], [militia(1, need - 3)]), `${level} lost`).toMatchObject([{ from: level, to: level - 1 }]);
    }
  });

  it("the lost readiness is told also when no increase goes with it", () => {
    // Floor((10 × 30 + 1 × 0) / 11) = 27: level 9, still past level 5.
    expect(mergeLosses([slingers(10, 30)], [slingers(1)])).toEqual([{ creature: "slinger", from: 10, to: 9, readiness: true }]);
    // A creature of no faction is never ready.
    expect(mergeLosses([militia(10, 30)], [militia(1)])).toEqual([]);
  });

  it("is empty when nothing is lost, when nothing is merged and when there is no room", () => {
    // Levels 9 and 7 give what level 5 gives.
    expect(mergeLosses([slingers(10, 27)], [slingers(3, 14)])).toEqual([]);
    expect(mergeLosses([slingers(10, 13)], [slingers(500)])).toEqual([]);
    expect(mergeLosses([slingers(10, 30)], [militia(5)])).toEqual([]);
    const full = Array.from({ length: MAX_ARMY_SLOTS }, () => slingers(2, 30));
    expect(mergeLosses(full, [militia(5)])).toEqual([]);
  });

  it("several stacks: one entry each, judged by the end of all merges; the armies stay as they were", () => {
    const army = [militia(10, 30), hurlers(10, 80), slingers(10, 14)];
    const incoming = [militia(5), hurlers(1, 30), militia(5, 30), slingers(10, 14)];
    const before = JSON.stringify([army, incoming]);
    // Militia (300 + 0 + 150) / 20 = 22, level 7; hurlers floor(830 / 11) = 75, level 19.
    expect(mergeLosses(army, incoming)).toEqual([{ creature: "hurler", from: 20, to: 19, readiness: true }]);
    expect(JSON.stringify([army, incoming])).toBe(before);
  });
});

describe("mergeLosses of stacks with a path", () => {
  let remove = () => {};
  afterEach(() => remove());

  it("two paths to one creature are two stacks: nothing is lost", () => {
    remove = installStageFaction();
    const creature = stageCreature(1, 2, "onslaught");
    const via = (direction: "onslaught" | "fortitude", exp: number): ArmySlot => ({ creature, count: 10, exp, path: [stageCreature(1, 1, direction)] });
    expect(mergeLosses([via("onslaught", 150)], [via("fortitude", 80)])).toEqual([]);
    // Level 25 of stage II, floor((10 × 115 + 10 × 80) / 20) = 97: level 22.
    expect(mergeLosses([via("onslaught", 115)], [via("onslaught", 80)])).toEqual([{ creature, from: 25, to: 22, readiness: false }]);
  });
});
