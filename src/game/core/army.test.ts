// Stacks: the levels by experience, the path through the stages, making, merging and splitting.
// docs/mechanics/creature-growth-paths.md#formula
import { describe, expect, it } from "vitest";
import { MAX_ARMY_SLOTS, MAX_STACK_LEVEL, addStack, appendStack, expOfLevel, joinStack, mergeStacks, newStack, replaceStack, sameKind, splitOff, stackFits, stackLevel, type ArmySlot } from ".";

const militia = (count: number, exp?: number): ArmySlot => (exp === undefined ? { creature: "militia", count } : { creature: "militia", count, exp });
/** An army with a stack in every slot, none of militia. */
const full = (): ArmySlot[] => ["archer", "bandit", "cultist", "sentinel", "marauder", "warden", "swordsman"].map((creature) => ({ creature, count: 2 }));

describe("stackLevel", () => {
  // The user's table: 1 to 30, with 30 points at level 10, 80 at 20 and 150 at 30.
  const TABLE = [0, 4, 7, 10, 14, 17, 20, 24, 27, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 87, 94, 101, 108, 115, 122, 129, 136, 143, 150];

  it("every level begins with its experience, and a point less is the level before", () => {
    expect(MAX_STACK_LEVEL).toBe(30);
    expect(TABLE.map((_, i) => expOfLevel(i + 1))).toEqual(TABLE);
    expect(TABLE.map(stackLevel)).toEqual(TABLE.map((_, i) => i + 1));
    expect(TABLE.slice(1).map((exp) => stackLevel(exp - 1))).toEqual(TABLE.slice(1).map((_, i) => i + 1));
  });

  it("no experience is level 1, beyond the last step it stays 30", () => {
    expect([undefined, 0, 151, 230, 5000].map(stackLevel)).toEqual([1, 1, 30, 30, 30]);
    expect([0, 31].map(expOfLevel)).toEqual([0, 150]);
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
    expect([stackFits(army, militia(1)), stackFits(army, { creature: "archer" }), stackFits(army.slice(1), militia(1))]).toEqual([false, true, true]);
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

describe("the path of a stack", () => {
  const walked = (count: number, path?: string[], exp = 80): ArmySlot => ({ creature: "warden", count, exp, ...(path && { path }) });

  it("is written only when there is one, as a list of its own", () => {
    const path = ["archer"];
    const stack = newStack("warden", 3, 80, path);
    expect(stack).toStrictEqual(walked(3, ["archer"]));
    path.push("bandit");
    expect(stack.path).toEqual(["archer"]);
    expect(newStack("warden", 3, 80, [])).toStrictEqual(walked(3));
  });

  it("tells two stacks of one creature apart", () => {
    expect(sameKind(walked(1, ["archer"]), walked(9, ["archer"], 0))).toBe(true);
    expect(sameKind(walked(1), { creature: "warden", path: [] })).toBe(true);
    for (const other of [undefined, ["bandit"], ["archer", "bandit"]]) expect(sameKind(walked(1, ["archer"]), walked(1, other)), `${other}`).toBe(false);
    expect(sameKind(walked(1, ["archer", "bandit"]), walked(1, ["bandit", "archer"]))).toBe(false);
  });

  it("stacks of different paths take two slots, of the same path one", () => {
    const army = [walked(2, ["archer"])];
    addStack(army, walked(4, ["bandit"], 90));
    addStack(army, walked(2, ["archer"], 100));
    expect(army).toStrictEqual([walked(4, ["archer"], 90), walked(4, ["bandit"], 90)]);
    const crowded = [walked(1, ["archer"]), ...full().filter((s) => s.creature !== "warden")];
    expect([stackFits(crowded, walked(1, ["archer"])), stackFits(crowded, walked(1, ["bandit"])), stackFits(crowded, walked(1))]).toEqual([true, false, false]);
    expect(addStack(crowded, walked(1, ["bandit"]))).toBe(false);
  });

  it("goes along with a split, a merge, a copy into a slot, and is shared by no two stacks", () => {
    const stack = walked(10, ["archer"], 83);
    const part = splitOff(stack, 4);
    expect([stack, part]).toStrictEqual([walked(6, ["archer"], 83), walked(4, ["archer"], 83)]);
    expect(mergeStacks(stack, part)).toStrictEqual(walked(10, ["archer"], 83));
    const army = [stack];
    appendStack(army, part);
    replaceStack(army, 0, part);
    expect(army).toStrictEqual([part, part]);
    army[0].path!.push("bandit");
    expect([army[1].path, part.path, stack.path]).toEqual([["archer"], ["archer"], ["archer"]]);
  });
});
