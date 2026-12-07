// Army commands: moving, merging, swapping and splitting stacks, dismissal.
// Every refusal leaves the state unchanged.
import { describe, expect, it } from "vitest";
import { dismissHero, moveStack, splitArmyStack } from ".";
import type { ArmyRef, GameState, Hero } from "../core";
import { addHero, addTown, flatWorld } from "../testing";

const ref = (hero: Hero): ArmyRef => ({ kind: "hero", heroId: hero.id });

/** Two own heroes on adjacent tiles; the first has stacks of militia (10), archer (6) and bandit (4). */
function world(): { state: GameState; a: Hero; b: Hero } {
  const state = flatWorld(16, 16);
  const a = addHero(state, {
    x: 3,
    y: 8,
    army: [
      { creature: "militia", count: 10 },
      { creature: "archer", count: 6 },
      { creature: "bandit", count: 4 },
    ],
  });
  const b = addHero(state, { x: 4, y: 8, army: [{ creature: "militia", count: 3 }] });
  return { state, a, b };
}

function expectRefused(state: GameState, run: () => { ok: boolean }): void {
  const before = JSON.stringify(state);
  expect(run().ok).toBe(false);
  expect(JSON.stringify(state)).toBe(before);
}

describe("moveStack", () => {
  it("moves a stack to an empty slot: the army stays dense and the stack goes to its end", () => {
    const { state, a } = world();
    // Cell 5 is empty: the list holds 3 stacks, so any slot from 3 up names an empty one.
    expect(moveStack(state, ref(a), 0, ref(a), 5)).toEqual({ ok: true, events: [{ type: "stackMoved", from: ref(a), fromSlot: 0, to: ref(a), toSlot: 5 }] });
    expect(a.army).toEqual([
      { creature: "archer", count: 6 },
      { creature: "bandit", count: 4 },
      { creature: "militia", count: 10 },
    ]);
  });

  it("merges the same creature and swaps different creatures", () => {
    const { state, a, b } = world();
    // Merge: the militia of the second hero joins the first hero's militia (a different army, adjacent).
    b.army.push({ creature: "archer", count: 2 });
    expect(moveStack(state, ref(b), 0, ref(a), 0).ok).toBe(true);
    expect(a.army[0]).toEqual({ creature: "militia", count: 13 });
    expect(b.army).toEqual([{ creature: "archer", count: 2 }]);
    // Swap within one army.
    expect(moveStack(state, ref(a), 0, ref(a), 2).ok).toBe(true);
    expect(a.army.map((s) => s.creature)).toEqual(["bandit", "archer", "militia"]);
    // Merge within one army.
    a.army.push({ creature: "archer", count: 1 });
    expect(moveStack(state, ref(a), 3, ref(a), 1).ok).toBe(true);
    expect(a.army).toEqual([
      { creature: "bandit", count: 4 },
      { creature: "archer", count: 7 },
      { creature: "militia", count: 13 },
    ]);
  });

  it("moves a stack between two adjacent own heroes, swapping when the target cell holds another creature", () => {
    const { state, a, b } = world();
    expect(moveStack(state, ref(a), 1, ref(b), 4).ok).toBe(true);
    expect(b.army).toEqual([{ creature: "militia", count: 3 }, { creature: "archer", count: 6 }]);
    expect(a.army.map((s) => s.creature)).toEqual(["militia", "bandit"]);
    expect(moveStack(state, ref(a), 1, ref(b), 0).ok).toBe(true);
    expect(a.army.map((s) => s.creature)).toEqual(["militia", "militia"]);
    expect(b.army.map((s) => s.creature)).toEqual(["bandit", "archer"]);
  });

  it("is refused at a distance, for another owner's hero and for bad cells, leaving the state unchanged", () => {
    const { state, a } = world();
    const far = addHero(state, { x: 6, y: 8 });
    const foreign = addHero(state, { x: 3, y: 9, owner: 7 });
    expectRefused(state, () => moveStack(state, ref(a), 0, ref(far), 1));
    expectRefused(state, () => moveStack(state, ref(a), 0, ref(foreign), 1));
    expectRefused(state, () => moveStack(state, ref(a), 3, ref(a), 0)); // the source cell is empty
    expectRefused(state, () => moveStack(state, ref(a), 0, ref(a), 7)); // beyond the 7 cells
    expectRefused(state, () => moveStack(state, ref(a), 0, ref(a), 0)); // onto itself
    expectRefused(state, () => moveStack(state, ref(a), 0, { kind: "hero", heroId: 9999 }, 0));
  });

  it("refuses to leave a hero without a stack", () => {
    const { state, a, b } = world();
    // b's only stack to an empty cell, and merged into a's militia: both would empty b's army.
    expectRefused(state, () => moveStack(state, ref(b), 0, ref(a), 3));
    expectRefused(state, () => moveStack(state, ref(b), 0, ref(a), 0));
    // A swap leaves b one stack.
    expect(moveStack(state, ref(b), 0, ref(a), 1).ok).toBe(true);
    expect(b.army).toEqual([{ creature: "archer", count: 6 }]);
  });

  it("swaps instead of appending when the target army is full", () => {
    const { state, a, b } = world();
    a.army = ["militia", "archer", "bandit", "cultist", "sentinel", "marauder", "warden"].map((creature) => ({ creature, count: 2 }));
    b.army.push({ creature: "swordsman", count: 1 });
    // Every cell of a is occupied: slot 6 names the warden, so the move is a swap (still allowed), never an append.
    expect(moveStack(state, ref(b), 1, ref(a), 6).ok).toBe(true);
    expect(a.army).toHaveLength(7);
    expect(a.army[6]).toEqual({ creature: "swordsman", count: 1 });
  });
});

describe("splitArmyStack", () => {
  it("splits creatures off a stack into an empty slot, the new stack appended", () => {
    const { state, a } = world();
    expect(splitArmyStack(state, ref(a), 0, 3, 5)).toEqual({ ok: true, events: [{ type: "stackSplit", ref: ref(a), fromSlot: 0, toSlot: 3, count: 5 }] });
    expect(a.army).toEqual([
      { creature: "militia", count: 5 },
      { creature: "archer", count: 6 },
      { creature: "bandit", count: 4 },
      { creature: "militia", count: 5 },
    ]);
    // A slot beyond the list's length names an empty slot too.
    expect(splitArmyStack(state, ref(a), 1, 6, 1).ok).toBe(true);
    expect(a.army[4]).toEqual({ creature: "archer", count: 1 });
  });

  it("is refused for a count of 0 or the whole stack, into an occupied slot and with 7 stacks", () => {
    const { state, a } = world();
    expectRefused(state, () => splitArmyStack(state, ref(a), 0, 3, 0));
    expectRefused(state, () => splitArmyStack(state, ref(a), 0, 3, 10));
    expectRefused(state, () => splitArmyStack(state, ref(a), 0, 3, 11));
    expectRefused(state, () => splitArmyStack(state, ref(a), 0, 3, 2.5));
    expectRefused(state, () => splitArmyStack(state, ref(a), 0, 1, 2)); // slot 1 holds a stack
    expectRefused(state, () => splitArmyStack(state, ref(a), 9, 3, 1));
    a.army = ["militia", "archer", "bandit", "cultist", "sentinel", "marauder", "warden"].map((creature) => ({ creature, count: 4 }));
    expectRefused(state, () => splitArmyStack(state, ref(a), 0, 6, 1));
  });
});

describe("dismissHero", () => {
  it("removes the hero from the game", () => {
    const { state, a, b } = world();
    expect(dismissHero(state, a.id)).toEqual({ ok: true, events: [{ type: "heroDismissed", heroId: a.id, owner: a.owner }] });
    expect(state.heroes.map((h) => h.id)).toEqual([b.id]);
  });

  it("is refused for the last hero of a player who owns no town, and allowed with a town", () => {
    const { state, a, b } = world();
    state.heroes = [a];
    expectRefused(state, () => dismissHero(state, a.id));
    expect(dismissHero(state, a.id)).toEqual({ ok: false, reason: "rule" });
    addTown(state, "any", [], { x: 10, y: 10, owner: a.owner });
    state.heroes = [a];
    expect(dismissHero(state, a.id).ok).toBe(true);
    expect(state.heroes).toEqual([]);
    expect(b.army).toHaveLength(1);
  });

  it("is refused for an unknown hero", () => {
    const { state } = world();
    expectRefused(state, () => dismissHero(state, 424242));
  });
});
