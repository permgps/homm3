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

  // Authority of level 1 is 107; a paladin is of the sixth level and stage I and weighs 17, a hurler 1.
  it("a last stack that fits only in part is refused with the number that fits, and that number goes", () => {
    const { state, a, b } = world();
    a.army = [{ creature: "paladin", count: 15, exp: 40 }];
    for (const count of [undefined, 15]) {
      expectRefused(state, () => moveStack(state, ref(a), 0, ref(b), 1, count));
      expect(moveStack(state, ref(a), 0, ref(b), 1, count)).toEqual({ ok: false, reason: "authority", most: 6 });
    }
    expect(moveStack(state, ref(a), 0, ref(b), 1, 6).ok).toBe(true);
    expect([a.army, b.army]).toEqual([[{ creature: "paladin", count: 9, exp: 40 }], [{ creature: "militia", count: 3 }, { creature: "paladin", count: 6, exp: 40 }]]);
    // Into its equal stack: 5 of the 107 are free beside 102.
    a.army = [{ creature: "hurler", count: 30, exp: 30 }];
    b.army = [{ creature: "paladin", count: 6, exp: 40 }];
    b.army.push({ creature: "hurler", count: 2, exp: 30 });
    expect(moveStack(state, ref(a), 0, ref(b), 1)).toEqual({ ok: false, reason: "authority", most: 3 });
    expect(moveStack(state, ref(a), 0, ref(b), 1, 3).ok).toBe(true);
    expect([a.army[0].count, b.army[1].count]).toEqual([27, 5]);
  });

  it("a last stack of which no part may go, or which fits whole, is refused by the rule of the last stack", () => {
    const { state, a, b } = world();
    // Not one paladin fits beside six.
    a.army = [{ creature: "paladin", count: 15, exp: 40 }];
    b.army = [{ creature: "paladin", count: 6, exp: 40 }];
    expect(moveStack(state, ref(a), 0, ref(b), 1)).toEqual({ ok: false, reason: "rule" });
    expect(moveStack(state, ref(a), 0, ref(b), 0)).toEqual({ ok: false, reason: "rule" });
    // All of them fit; so does a single creature, and one that is too heavy has no part.
    b.army = [{ creature: "militia", count: 3 }];
    for (const count of [6, 1]) {
      a.army = [{ creature: "paladin", count, exp: 40 }];
      expect(moveStack(state, ref(a), 0, ref(b), 1)).toEqual({ ok: false, reason: "rule" });
    }
    b.army = [{ creature: "paladin", count: 6, exp: 40 }];
    expect(moveStack(state, ref(a), 0, ref(b), 1)).toEqual({ ok: false, reason: "rule" });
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

describe("garrison row", () => {
  /** An own town with a garrison of bandits (4) whose visiting hero is `a` (militia 10, archer 6, bandit 4). */
  function townWorld(): { state: GameState; a: Hero; b: Hero; g: ArmyRef; town: ReturnType<typeof addTown> } {
    const { state, a, b } = world();
    const town = addTown(state, "order", ["villageHall"], { x: a.x, y: a.y, owner: a.owner });
    if (town.kind === "town") {
      town.visitingHeroId = a.id;
      town.garrison = [{ creature: "bandit", count: 4 }];
    }
    return { state, a, b, g: { kind: "garrison", townId: town.id }, town };
  }

  it("moves, merges and swaps stacks both ways between the visiting hero and the garrison", () => {
    const { state, a, g, town } = townWorld();
    const garrison = () => (town.kind === "town" ? town.garrison : []);
    // Merge: the hero's bandits join the garrison's.
    expect(moveStack(state, ref(a), 2, g, 0)).toEqual({ ok: true, events: [{ type: "stackMoved", from: ref(a), fromSlot: 2, to: g, toSlot: 0 }] });
    expect(garrison()).toEqual([{ creature: "bandit", count: 8 }]);
    // Move to an empty garrison cell, and back.
    expect(moveStack(state, ref(a), 1, g, 5).ok).toBe(true);
    expect(garrison()).toEqual([{ creature: "bandit", count: 8 }, { creature: "archer", count: 6 }]);
    expect(moveStack(state, g, 1, ref(a), 3).ok).toBe(true);
    expect(a.army).toEqual([{ creature: "militia", count: 10 }, { creature: "archer", count: 6 }]);
    // Swap: the garrison's bandits for the hero's militia.
    expect(moveStack(state, g, 0, ref(a), 0).ok).toBe(true);
    expect(a.army[0]).toEqual({ creature: "bandit", count: 8 });
    expect(garrison()).toEqual([{ creature: "militia", count: 10 }]);
  });

  it("keeps one stack with the hero and lets the garrison row empty", () => {
    const { state, a, g, town } = townWorld();
    a.army = [{ creature: "militia", count: 10 }];
    expectRefused(state, () => moveStack(state, ref(a), 0, g, 3));
    expect(moveStack(state, ref(a), 0, g, 3)).toEqual({ ok: false, reason: "rule" });
    expect(moveStack(state, g, 0, ref(a), 4).ok).toBe(true);
    expect(town.kind === "town" && town.garrison).toEqual([]);
  });

  it("splits a garrison stack within the row", () => {
    const { state, g, town } = townWorld();
    expect(splitArmyStack(state, g, 0, 1, 1).ok).toBe(true);
    expect(town.kind === "town" && town.garrison).toEqual([{ creature: "bandit", count: 3 }, { creature: "bandit", count: 1 }]);
    expectRefused(state, () => splitArmyStack(state, g, 0, 0, 1));
  });

  it("refuses moves with a hero who is not one of the town's heroes", () => {
    const { state, b, g } = townWorld();
    // b stands next to the town's entrance but is not its visiting hero.
    expectRefused(state, () => moveStack(state, ref(b), 0, g, 1));
    expectRefused(state, () => moveStack(state, g, 0, ref(b), 1));
  });

  it("while a hero leads the garrison its own stacks only go out, to a hero in the town", () => {
    const { state, a, b, g, town } = townWorld();
    if (town.kind !== "town") return;
    Object.assign(town, { garrisonHeroId: a.id, visitingHeroId: b.id, garrison: [{ creature: "cultist", count: 5 }, { creature: "bandit", count: 2 }] });
    Object.assign(b, { x: a.x, y: a.y, army: [{ creature: "militia", count: 3 }, { creature: "bandit", count: 1 }] });
    const refusedMoves: [ArmyRef, number, ArmyRef, number][] = [
      [ref(a), 0, g, 2], // a free place
      [ref(b), 1, g, 1], // an equal stack
      [g, 0, ref(a), 0], // a swap out
      [g, 0, g, 1], // within the rest
    ];
    for (const [from, fromSlot, to, toSlot] of refusedMoves) {
      expectRefused(state, () => moveStack(state, from, fromSlot, to, toSlot));
      expect(moveStack(state, from, fromSlot, to, toSlot)).toEqual({ ok: false, reason: "garrisonRest" });
    }
    expect(splitArmyStack(state, g, 0, 2, 1)).toEqual({ ok: false, reason: "garrisonRest" });
    expect(moveStack(state, g, 0, ref(b), 2, 2).ok).toBe(true);
    expect(town.garrison).toEqual([{ creature: "cultist", count: 3 }, { creature: "bandit", count: 2 }]);
    expect(moveStack(state, g, 1, ref(b), 1).ok).toBe(true);
    expect(moveStack(state, g, 0, ref(a), 3).ok).toBe(true);
    expect(town.garrison).toEqual([]);
    expect(b.army).toEqual([{ creature: "militia", count: 3 }, { creature: "bandit", count: 3 }, { creature: "cultist", count: 2 }]);
    // The garrison hero's army is named by the hero: a's militia swap with b's cultists.
    expect(moveStack(state, ref(a), 0, ref(b), 2).ok).toBe(true);
    expect(a.army[0]).toEqual({ creature: "cultist", count: 2 });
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
