// Stacks: experience and its ranks, merging, splitting, and what a merge does to a rank.
// docs/mechanics/stack-experience.md#formula
import { describe, expect, it } from "vitest";
import { MAX_ARMY_SLOTS, addStack, appendStack, joinStack, mergeLosses, mergeStacks, newStack, splitOff, stackFits, veteranRank, type ArmySlot } from ".";

const militia = (count: number, exp?: number): ArmySlot => (exp === undefined ? { creature: "militia", count } : { creature: "militia", count, exp });
/** An army with a stack in every slot, none of militia. */
const full = (): ArmySlot[] => ["archer", "bandit", "cultist", "sentinel", "marauder", "warden", "swordsman"].map((creature) => ({ creature, count: 2 }));

describe("veteranRank", () => {
  it("30, 80 and 150 points are one, two and three stars, a point less is not", () => {
    expect([undefined, 0, 29, 30, 79, 80, 149, 150, 5000].map(veteranRank)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3]);
  });
});

describe("newStack", () => {
  it("writes the experience only when there is some", () => {
    expect(newStack("militia", 3)).toStrictEqual({ creature: "militia", count: 3 });
    expect(newStack("militia", 3, 0)).toStrictEqual({ creature: "militia", count: 3 });
    expect(newStack("militia", 3, 30)).toStrictEqual({ creature: "militia", count: 3, exp: 30 });
  });
});

describe("mergeStacks", () => {
  it("10 with 80 and 10 recruits are 20 with 40, whichever comes first", () => {
    expect(mergeStacks(militia(10, 80), militia(10))).toStrictEqual(militia(20, 40));
    expect(mergeStacks(militia(10), militia(10, 80))).toStrictEqual(militia(20, 40));
  });

  it("the average is weighted by the numbers and rounded down", () => {
    // 800 / 11 = 72.7; (3 × 50 + 7 × 81) / 10 = 71.7; 29 / 30 = 0.97.
    expect(mergeStacks(militia(10, 80), militia(1))).toStrictEqual(militia(11, 72));
    expect(mergeStacks(militia(3, 50), militia(7, 81))).toStrictEqual(militia(10, 71));
    expect(mergeStacks(militia(1, 29), militia(29))).toStrictEqual(militia(30));
  });

  it("recruits with recruits stay without the field, equal ones keep theirs, an empty stack changes nothing", () => {
    expect(mergeStacks(militia(4), militia(5))).toStrictEqual(militia(9));
    expect(mergeStacks(militia(4, 90), militia(5, 90))).toStrictEqual(militia(9, 90));
    expect(mergeStacks(militia(0), militia(5, 90))).toStrictEqual(militia(5, 90));
    expect(mergeStacks(militia(0), militia(0))).toStrictEqual(militia(0));
  });

  it("changes neither of the two; joinStack changes the first", () => {
    const [a, b] = [militia(10, 80), militia(10)];
    mergeStacks(a, b);
    expect([a, b]).toStrictEqual([militia(10, 80), militia(10)]);
    joinStack(a, b);
    expect([a, b]).toStrictEqual([militia(20, 40), militia(10)]);
    const thin = militia(1, 5);
    joinStack(thin, militia(9));
    expect(thin).toStrictEqual(militia(10));
  });
});

describe("addStack", () => {
  it("merges into the first stack of the creature, else takes a free slot with a stack of its own", () => {
    const army = [militia(10, 80), militia(5, 150)];
    expect(addStack(army, militia(10))).toBe(true);
    expect(army).toStrictEqual([militia(20, 40), militia(5, 150)]);
    const joining = { creature: "archer", count: 3, exp: 31 };
    expect(addStack(army, joining)).toBe(true);
    expect(army[2]).toStrictEqual(joining);
    expect(army[2]).not.toBe(joining);
  });

  it("a full army takes a stack only when it has the creature; a refusal changes nothing", () => {
    const army = full();
    expect(army).toHaveLength(MAX_ARMY_SLOTS);
    expect([stackFits(army, "militia"), stackFits(army, "archer"), stackFits(army.slice(1), "militia")]).toEqual([false, true, true]);
    expect(addStack(army, militia(4, 90))).toBe(false);
    expect(army).toStrictEqual(full());
    expect(addStack(army, { creature: "archer", count: 1, exp: 90 })).toBe(true);
    expect(army[0]).toStrictEqual({ creature: "archer", count: 3, exp: 30 });
  });
});

describe("appendStack and splitOff", () => {
  it("a stack put into a free slot stays apart from another of its creature", () => {
    const army = [militia(10, 80)];
    expect(appendStack(army, militia(2, 7))).toBe(true);
    expect(army).toStrictEqual([militia(10, 80), militia(2, 7)]);
    const all = full();
    expect(appendStack(all, militia(1))).toBe(false);
    expect(all).toStrictEqual(full());
  });

  it("splitting keeps the experience in both parts, and joining them again gives the old stack", () => {
    const stack = militia(10, 83);
    const part = splitOff(stack, 4);
    expect([stack, part]).toStrictEqual([militia(6, 83), militia(4, 83)]);
    expect(mergeStacks(stack, part)).toStrictEqual(militia(10, 83));
    const recruits = militia(5);
    expect([splitOff(recruits, 1), recruits]).toStrictEqual([militia(1), militia(4)]);
  });
});

describe("mergeLosses", () => {
  it("names a merge that leaves a lower rank than the best of the merged stacks", () => {
    expect(mergeLosses([militia(10, 80)], [militia(10)])).toEqual([{ creature: "militia", from: 2, to: 1 }]);
    // The better one comes in: the merged stack is below its rank.
    expect(mergeLosses([militia(10)], [militia(10, 150)])).toEqual([{ creature: "militia", from: 3, to: 1 }]);
    expect(mergeLosses([militia(1, 30)], [militia(1)])).toEqual([{ creature: "militia", from: 1, to: 0 }]);
  });

  it("is empty when the rank stays, when nothing is merged and when there is no room", () => {
    expect(mergeLosses([militia(100, 85)], [militia(1)])).toEqual([]);
    expect(mergeLosses([militia(10, 29)], [militia(500)])).toEqual([]);
    expect(mergeLosses([militia(10, 80)], [{ creature: "archer", count: 5 }])).toEqual([]);
    expect(mergeLosses(full(), [militia(5)])).toEqual([]);
  });

  it("several stacks: one entry for each stack that falls, judged by the end of all merges; the armies stay as they were", () => {
    const army = [militia(10, 80), { creature: "archer", count: 10, exp: 150 }, { creature: "bandit", count: 10, exp: 80 }];
    const incoming = [militia(5), { creature: "archer", count: 1, exp: 0 }, militia(5, 80), { creature: "bandit", count: 10, exp: 80 }];
    const before = JSON.stringify([army, incoming]);
    // Militia (800 + 0 + 400) / 20 = 60; archers floor(1500 / 11) = 136.
    expect(mergeLosses(army, incoming)).toEqual([
      { creature: "militia", from: 2, to: 1 },
      { creature: "archer", from: 3, to: 2 },
    ]);
    expect(JSON.stringify([army, incoming])).toBe(before);
  });
});
