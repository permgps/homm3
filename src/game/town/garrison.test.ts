import { describe, expect, it } from "vitest";
import type { ArmyRef, ArmySlot, GameState, Hero, TownObject } from "../core";
import { ARTIFACTS, TOWN_BUILDINGS, type ArtifactDef } from "../content";
import { planRoute, stepHero } from "../adventure";
import { heroBonuses, total } from "../bonus";
import { moveStack, splitArmyStack, transferArtifact } from "../hero";
import { addHero, addTown, flatWorld } from "../testing";
import { createWorld } from "../world";
import { townDefenders } from "./defense";
import { heroesOnMap, swapTownHeroes } from "./garrison";
import { hireHero, refreshTavern } from "./tavern";

/** A town of player 0 with two garrison stacks (example). */
function scene(): { state: GameState; town: TownObject } {
  const state = flatWorld(12, 12);
  const town = addTown(state, "order", ["villageHall", "fort"], { x: 5, y: 5, owner: 0 });
  town.garrison = [
    { creature: "militia", count: 12 },
    { creature: "archer", count: 4 },
  ];
  return { state, town };
}

describe("defenders", () => {
  it("garrison only: no hero, the garrison stacks in garrison order", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: garrison only)
    const { state, town } = scene();
    const d = townDefenders(state, town.id);
    expect(d).toEqual({ heroId: null, army: town.garrison });
    expect(d.army).not.toBe(town.garrison);
  });

  it("garrison hero only: that hero, whose army already holds the garrison, and []", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: garrison hero only)
    const { state, town } = scene();
    const hero = addHero(state, { x: town.x, y: town.y, army: town.garrison });
    town.garrison = [];
    town.garrisonHeroId = hero.id;
    expect(townDefenders(state, town.id)).toEqual({ heroId: hero.id, army: [] });
  });

  it("visiting hero only: that hero and a copy of the garrison", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: visiting hero only)
    const { state, town } = scene();
    const hero = addHero(state, { x: town.x, y: town.y });
    town.visitingHeroId = hero.id;
    const d = townDefenders(state, town.id);
    expect(d).toEqual({ heroId: hero.id, army: town.garrison });
    expect(d.army[0]).not.toBe(town.garrison[0]);
  });

  it("both heroes: the visiting hero first, then the garrison hero once the visitor is gone", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: both)
    const { state, town } = scene();
    const inside = addHero(state, { x: town.x, y: town.y, army: town.garrison });
    town.garrison = [];
    town.garrisonHeroId = inside.id;
    const visitor = addHero(state, { x: town.x, y: town.y });
    town.visitingHeroId = visitor.id;
    expect(townDefenders(state, town.id)).toEqual({ heroId: visitor.id, army: [] });
    // The visitor lost its battle (example): it leaves the map.
    state.heroes = state.heroes.filter((h) => h.id !== visitor.id);
    expect(townDefenders(state, town.id)).toEqual({ heroId: inside.id, army: [] });
  });

  it("an unknown town has no defenders", () => {
    const { state } = scene();
    expect(townDefenders(state, 999)).toEqual({ heroId: null, army: [] });
  });
});

// --- Stack moves between the rows, and the two heroes (docs/mechanics/garrison.md#tests) ---

const stacks = (...pairs: [string, number][]): ArmySlot[] => pairs.map(([creature, count]) => ({ creature, count }));
const heroRef = (h: Hero): ArmyRef => ({ kind: "hero", heroId: h.id });

/** An own town (with a tavern) whose visiting hero has `army`; the garrison holds `garrison`. Player 0 is rich. */
function rows(army: ArmySlot[], garrison: ArmySlot[] = []): { state: GameState; town: TownObject; visitor: Hero; g: ArmyRef } {
  const state = flatWorld(16, 16);
  state.players[0].resources.gold = 100_000;
  const town = addTown(state, "order", ["villageHall", "tavern"], { x: 6, y: 6, owner: 0 });
  town.garrison = garrison;
  const visitor = addHero(state, { x: town.x, y: town.y, army });
  town.visitingHeroId = visitor.id;
  return { state, town, visitor, g: { kind: "garrison", townId: town.id } };
}

function expectRefused(state: GameState, run: () => { ok: boolean; reason?: string }, reason?: string): void {
  const before = JSON.stringify(state);
  const result = run();
  expect(result.ok).toBe(false);
  if (reason) expect(result).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

/** Puts `n` more heroes of player 0 on the map, away from the town. */
function crowd(state: GameState, n: number): void {
  for (let i = 0; i < n; i++) addHero(state, { x: 1 + i, y: 14 });
}

describe("garrison rows", () => {
  it("moves a stack from the visiting hero into an empty garrison slot and back", () => {
    // brief: docs/mechanics/garrison.md#tests (move)
    const { state, visitor, g } = rows(stacks(["militia", 10], ["archer", 6]));
    expect(moveStack(state, heroRef(visitor), 1, g, 0)).toEqual({ ok: true, events: [{ type: "stackMoved", from: heroRef(visitor), fromSlot: 1, to: g, toSlot: 0 }] });
    expect(visitor.army).toEqual(stacks(["militia", 10]));
    expect(state.objects.find((o) => o.kind === "town")).toMatchObject({ garrison: stacks(["archer", 6]) });
    // Both ways: the garrison's stack goes back to the hero.
    expect(moveStack(state, g, 0, heroRef(visitor), 3).ok).toBe(true);
    expect(visitor.army).toEqual(stacks(["militia", 10], ["archer", 6]));
  });

  it("merges the same creature: 10 onto 5 make 15 in the garrison", () => {
    // brief: docs/mechanics/garrison.md#tests (merge)
    const { state, town, visitor, g } = rows(stacks(["archer", 2], ["militia", 10]), stacks(["militia", 5]));
    expect(moveStack(state, heroRef(visitor), 1, g, 0).ok).toBe(true);
    expect(town.garrison).toEqual(stacks(["militia", 15]));
    expect(visitor.army).toEqual(stacks(["archer", 2]));
  });

  it("swaps different creatures, counts unchanged, and swaps the hero's last stack", () => {
    // brief: docs/mechanics/garrison.md#tests (swap, last stack)
    const { state, town, visitor, g } = rows(stacks(["militia", 10]), stacks(["archer", 4]));
    expect(moveStack(state, heroRef(visitor), 0, g, 0).ok).toBe(true);
    expect(visitor.army).toEqual(stacks(["archer", 4]));
    expect(town.garrison).toEqual(stacks(["militia", 10]));
  });

  it("refuses to leave the hero without a stack; the garrison without a hero may empty", () => {
    // brief: docs/mechanics/garrison.md#tests (last stack)
    const { state, town, visitor, g } = rows(stacks(["militia", 10]), stacks(["militia", 3]));
    expectRefused(state, () => moveStack(state, heroRef(visitor), 0, g, 1), "rule");
    expectRefused(state, () => moveStack(state, heroRef(visitor), 0, g, 0), "rule");
    expect(moveStack(state, g, 0, heroRef(visitor), 0).ok).toBe(true);
    expect(town.garrison).toEqual([]);
    expect(visitor.army).toEqual(stacks(["militia", 13]));
  });

  it("splits within the garrison row and within the hero, then moves the part across: 4 of 10 leave 6", () => {
    // brief: docs/mechanics/garrison.md#tests (split)
    const { state, town, visitor, g } = rows(stacks(["militia", 10], ["archer", 2]), stacks(["bandit", 8]));
    expect(splitArmyStack(state, heroRef(visitor), 0, 2, 4).ok).toBe(true);
    expect(moveStack(state, heroRef(visitor), 2, g, 1).ok).toBe(true);
    expect(visitor.army).toEqual(stacks(["militia", 6], ["archer", 2]));
    expect(town.garrison).toEqual(stacks(["bandit", 8], ["militia", 4]));
    expect(splitArmyStack(state, g, 0, 2, 3)).toEqual({ ok: true, events: [{ type: "stackSplit", ref: g, fromSlot: 0, toSlot: 2, count: 3 }] });
    expect(town.garrison).toEqual(stacks(["bandit", 5], ["militia", 4], ["bandit", 3]));
  });

  it("refuses a new creature into a full garrison row without a target stack", () => {
    // brief: docs/mechanics/garrison.md#tests (full row: 7 different stacks, example)
    const seven = ["militia", "archer", "bandit", "cultist", "sentinel", "marauder", "warden"].map((c) => ({ creature: c, count: 2 }));
    const { state, visitor, g } = rows(stacks(["swordsman", 3], ["militia", 1]), seven);
    expectRefused(state, () => moveStack(state, heroRef(visitor), 0, g, 7));
    // Onto a chosen stack it swaps.
    expect(moveStack(state, heroRef(visitor), 0, g, 6).ok).toBe(true);
  });

  it("moves stacks within the garrison row with no hero in the town", () => {
    const { state, town, visitor, g } = rows(stacks(["militia", 1]), stacks(["archer", 4], ["bandit", 2]));
    town.visitingHeroId = null;
    visitor.x = 1;
    expect(moveStack(state, g, 0, g, 1).ok).toBe(true);
    expect(town.garrison).toEqual(stacks(["bandit", 2], ["archer", 4]));
  });

  it("refuses moves between the garrison and a hero who is not in the town, or another player's garrison", () => {
    const { state, town, visitor, g } = rows(stacks(["militia", 10], ["archer", 6]), stacks(["bandit", 2]));
    const outside = addHero(state, { x: town.x + 1, y: town.y + 1, army: stacks(["militia", 3], ["archer", 1]) });
    expectRefused(state, () => moveStack(state, heroRef(outside), 0, g, 1), "invalid");
    const foreign = addTown(state, "order", ["villageHall"], { x: 12, y: 12, owner: 1 });
    foreign.garrison = stacks(["bandit", 1]);
    expectRefused(state, () => moveStack(state, heroRef(visitor), 0, { kind: "garrison", townId: foreign.id }, 1), "invalid");
    expectRefused(state, () => moveStack(state, g, 0, { kind: "garrison", townId: 424242 }, 0), "invalid");
  });
});

describe("swapTownHeroes", () => {
  it("moves the visiting hero into the garrison with the garrison's stacks; the visiting place is free for a hire", () => {
    // brief: docs/mechanics/garrison.md#tests (hero into the garrison: 3 + 2 stacks, example)
    const { state, town, visitor } = rows(stacks(["militia", 5], ["archer", 3], ["bandit", 2]), stacks(["cultist", 4], ["militia", 1]));
    expect(swapTownHeroes(state, { townId: town.id })).toEqual({
      ok: true,
      events: [{ type: "townHeroesSwapped", townId: town.id, garrisonHeroId: visitor.id, visitingHeroId: null }],
    });
    expect(town).toMatchObject({ garrisonHeroId: visitor.id, visitingHeroId: null, garrison: [] });
    expect(visitor.army).toEqual(stacks(["militia", 6], ["archer", 3], ["bandit", 2], ["cultist", 4]));
    // The garrison row is now the garrison hero's army.
    expect(townDefenders(state, town.id)).toEqual({ heroId: visitor.id, army: [] });
    refreshTavern(state, 0);
    expect(hireHero(state, { townId: town.id, slot: 0 }).ok).toBe(true);
  });

  it("a hero takes what fits in seven slots, the rest stays in the garrison and the event names it", () => {
    // brief: docs/mechanics/garrison.md#tests (5 + 3 different stacks)
    const { state, town, visitor } = rows(
      stacks(["militia", 1], ["archer", 1], ["bandit", 1], ["cultist", 1], ["sentinel", 1]),
      stacks(["marauder", 1], ["warden", 1], ["swordsman", 4], ["militia", 2]),
    );
    expect(swapTownHeroes(state, { townId: town.id })).toEqual({
      ok: true,
      events: [{ type: "townHeroesSwapped", townId: town.id, garrisonHeroId: visitor.id, visitingHeroId: null, stayed: 4 }],
    });
    expect(visitor.army).toEqual(stacks(["militia", 3], ["archer", 1], ["bandit", 1], ["cultist", 1], ["sentinel", 1], ["marauder", 1], ["warden", 1]));
    expect(town.garrison).toEqual(stacks(["swordsman", 4]));
    // Seven stacks of the hero leave no place in a battle to the rest; with one place free it fights beside the hero.
    expect(townDefenders(state, town.id)).toEqual({ heroId: visitor.id, army: [] });
    visitor.army.pop();
    expect(townDefenders(state, town.id)).toEqual({ heroId: visitor.id, army: stacks(["swordsman", 4]) });
    // The hero leaves with its army, the rest stays where it is.
    expect(swapTownHeroes(state, { townId: town.id }).ok).toBe(true);
    expect([town.garrisonHeroId, town.garrison, visitor.army.length]).toEqual([null, stacks(["swordsman", 4]), 6]);
  });

  it("brings the garrison hero out with its whole army; refused at 8 heroes on the map, allowed at 7", () => {
    // brief: docs/mechanics/garrison.md#tests (hero out; 7 and 8 heroes on the map, example)
    const { state, town, visitor } = rows(stacks(["militia", 5], ["archer", 3]));
    expect(swapTownHeroes(state, { townId: town.id }).ok).toBe(true);
    crowd(state, 7);
    expect(heroesOnMap(state, 0)).toBe(7);
    const atEight = JSON.parse(JSON.stringify(state)) as GameState;
    crowd(atEight, 1);
    expectRefused(atEight, () => swapTownHeroes(atEight, { townId: town.id }), "rule");
    expect(swapTownHeroes(state, { townId: town.id })).toEqual({
      ok: true,
      events: [{ type: "townHeroesSwapped", townId: town.id, garrisonHeroId: null, visitingHeroId: visitor.id }],
    });
    expect(town).toMatchObject({ garrisonHeroId: null, visitingHeroId: visitor.id, garrison: [] });
    expect(visitor.army).toEqual(stacks(["militia", 5], ["archer", 3]));
    expect(heroesOnMap(state, 0)).toBe(8);
  });

  it("refuses to bring the garrison hero out while another hero stands at the entrance", () => {
    const { state, town } = rows(stacks(["militia", 5]));
    expect(swapTownHeroes(state, { townId: town.id }).ok).toBe(true);
    addHero(state, { x: town.x, y: town.y });
    expectRefused(state, () => swapTownHeroes(state, { townId: town.id }), "rule");
  });

  it("swaps the two heroes, each with its own army; the map count is unchanged and it is allowed at 8", () => {
    // brief: docs/mechanics/garrison.md#tests (swap the heroes)
    const { state, town, visitor } = rows(stacks(["militia", 5]));
    expect(swapTownHeroes(state, { townId: town.id }).ok).toBe(true);
    const second = addHero(state, { x: town.x, y: town.y, army: stacks(["archer", 9]) });
    town.visitingHeroId = second.id;
    crowd(state, 7);
    expect(heroesOnMap(state, 0)).toBe(8);
    expect(swapTownHeroes(state, { townId: town.id }).ok).toBe(true);
    expect(town).toMatchObject({ garrisonHeroId: second.id, visitingHeroId: visitor.id });
    expect(visitor.army).toEqual(stacks(["militia", 5]));
    expect(second.army).toEqual(stacks(["archer", 9]));
    expect(heroesOnMap(state, 0)).toBe(8);
  });

  it("is refused for a town without heroes and for an unknown town", () => {
    const { state, town, visitor } = rows(stacks(["militia", 5]));
    town.visitingHeroId = null;
    visitor.x = 1;
    expectRefused(state, () => swapTownHeroes(state, { townId: town.id }), "rule");
    expectRefused(state, () => swapTownHeroes(state, { townId: 424242 }), "invalid");
  });

  it("takes the garrison hero off the map: another own hero steps onto the entrance, and the garrison hero cannot move", () => {
    const { state, town, visitor } = rows(stacks(["militia", 5]));
    expect(swapTownHeroes(state, { townId: town.id }).ok).toBe(true);
    const walker = addHero(state, { x: town.x, y: town.y + 2 });
    const world = createWorld(state);
    expect(world.occ.heroAt[town.y * state.map.width + town.x]).toBe(-1);
    expect(planRoute(world, walker.id, { x: town.x, y: town.y })).toBe(true);
    for (let i = 0; i < 5 && walker.path.length > 0; i++) expect(stepHero(world, walker.id).ok).toBe(true);
    expect(walker).toMatchObject({ x: town.x, y: town.y });
    expect(town.visitingHeroId).toBe(walker.id);
    visitor.path = [{ x: town.x, y: town.y + 1 }];
    const before = JSON.stringify(state);
    expect(stepHero(world, visitor.id)).toEqual({ ok: false, reason: "rule" });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("the two heroes of a town", () => {
  it("pass an artifact between the garrison hero and the visiting hero", () => {
    // brief: docs/mechanics/garrison.md#what-we-adopt (artifacts between the two heroes)
    const { state, town, visitor } = rows(stacks(["militia", 5]));
    expect(swapTownHeroes(state, { townId: town.id }).ok).toBe(true);
    const second = addHero(state, { x: town.x, y: town.y });
    town.visitingHeroId = second.id;
    // Test-only artifact, injected into ARTIFACTS for this case.
    const table = ARTIFACTS as Record<string, ArtifactDef>;
    table.testTrinket = { slot: "misc", class: "minor", value: 1000, bonuses: [] };
    try {
      visitor.artifacts.backpack.push("testTrinket");
      expect(transferArtifact(state, visitor.id, second.id, { backpack: 0 }, { backpack: 0 }).ok).toBe(true);
      expect(second.artifacts.backpack).toEqual(["testTrinket"]);
      expect(transferArtifact(state, second.id, visitor.id, { backpack: 0 }, { slot: "misc1" }).ok).toBe(true);
      expect(visitor.artifacts.equipped.misc1).toBe("testTrinket");
    } finally {
      delete table.testTrinket;
    }
  });

  it("every hero of the owner has the bonus of a building with a heroBonus effect", () => {
    // Test-only building with an owner-wide effect, injected into the order tree.
    TOWN_BUILDINGS.order.testHeroBonus = {
      kind: "special",
      cost: {},
      requires: [],
      effects: [{ kind: "heroBonus", bonus: { type: "attack", value: 2, mode: "add", duration: { kind: "permanent" } } }],
    };
    try {
      const state = flatWorld(16, 16);
      state.players.push({ ...state.players[0], id: 1, color: "red", isHuman: false });
      const mine = addHero(state, { x: 2, y: 2 });
      const theirs = addHero(state, { x: 4, y: 4, owner: 1 });
      const base = total(heroBonuses(state, mine.id), "attack");
      const theirBase = total(heroBonuses(state, theirs.id), "attack");
      addTown(state, "order", ["villageHall", "testHeroBonus"], { x: 10, y: 10, owner: 0 });
      expect(total(heroBonuses(state, mine.id), "attack")).toBe(base + 2);
      expect(heroBonuses(state, mine.id).some((b) => b.source.kind === "building" && b.source.id === "testHeroBonus")).toBe(true);
      expect(total(heroBonuses(state, theirs.id), "attack")).toBe(theirBase);
    } finally {
      delete TOWN_BUILDINGS.order.testHeroBonus;
    }
  });
});
