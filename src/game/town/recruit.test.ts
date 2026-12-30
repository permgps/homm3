import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ArmySlot, Command, GameState, Rejection, Resources, Tier, TownObject } from "../core";
import { TEST_FACTION, addHero, addTown, flatWorld, installTestFaction, testCreature } from "../testing";
import { recruit } from "./recruit";

let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installTestFaction();
});
afterEach(() => cleanup());

const NONE: Resources = { gold: 0, wood: 0, ore: 0, mercury: 0, sulfur: 0, crystal: 0, gems: 0 };

/** A world with one test-faction town of player 0 with `built` and `gold` (plus 100 of every other resource). */
function testTown(built: string[], gold = 100_000): { state: GameState; town: TownObject } {
  const state = flatWorld(12, 12);
  state.players[0].resources = { ...NONE, gold, gems: 100, wood: 100, ore: 100 };
  const town = addTown(state, TEST_FACTION, ["villageHall", "fort", ...built], { x: 5, y: 5, owner: 0 });
  return { state, town };
}

/** A hero of player 0 standing at the town's entrance as its visiting hero. */
function visit(state: GameState, town: TownObject): number {
  const hero = addHero(state, { x: town.x, y: town.y, army: [{ creature: "militia", count: 1 }] });
  town.visitingHeroId = hero.id;
  return hero.id;
}

function cmd(townId: number, tier: Tier, count: number, opts: { upgraded?: boolean; to?: "garrison" | "visiting" } = {}): Extract<Command, { type: "recruit" }> {
  return { type: "recruit", townId, creature: testCreature(tier, opts.upgraded), count, to: opts.to ?? "garrison" };
}

function expectRefused(state: GameState, c: Extract<Command, { type: "recruit" }>, reason: Rejection): void {
  const before = JSON.stringify(state);
  expect(recruit(state, c)).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

describe("recruit", () => {
  it("charges cost × count: 5 tier-1 creatures for 500 gold, 2 tier-7 creatures for 6000 gold and 2 gems", () => {
    // brief: docs/mechanics/creature-growth.md#tests (recruitment cost); example prices 100 gold and 3000 gold + 1 gem
    const { state, town } = testTown(["dwelling1", "dwelling7"]);
    town.available[6] = 2;
    const r = recruit(state, cmd(town.id, 1, 5));
    expect(r).toEqual({ ok: true, events: [{ type: "creaturesRecruited", townId: town.id, creature: testCreature(1), count: 5, to: "garrison", cost: { gold: 500 } }] });
    expect(state.players[0].resources.gold).toBe(100_000 - 500);
    expect(recruit(state, cmd(town.id, 7, 2)).ok).toBe(true);
    expect(state.players[0].resources).toMatchObject({ gold: 100_000 - 500 - 6000, gems: 100 - 2 });
    expect(town.available).toEqual([14 - 5, 0, 0, 0, 0, 0, 0]);
  });

  it("puts the creatures in the garrison, or in the visiting hero's army, merging into a stack of the same creature", () => {
    // brief: docs/mechanics/creature-growth.md#tests (destination)
    const { state, town } = testTown(["dwelling1"]);
    expect(recruit(state, cmd(town.id, 1, 3)).ok).toBe(true);
    expect(town.garrison).toEqual([{ creature: testCreature(1), count: 3 }]);
    expect(recruit(state, cmd(town.id, 1, 2)).ok).toBe(true);
    expect(town.garrison).toEqual([{ creature: testCreature(1), count: 5 }]);

    const heroId = visit(state, town);
    expect(recruit(state, cmd(town.id, 1, 4, { to: "visiting" })).ok).toBe(true);
    expect(state.heroes.find((h) => h.id === heroId)!.army).toEqual([
      { creature: "militia", count: 1 },
      { creature: testCreature(1), count: 4 },
    ]);
    expect(town.available[0]).toBe(14 - 9);
  });

  it("with a garrison hero, the garrison destination is that hero's army", () => {
    // brief: docs/mechanics/garrison.md#what-we-adopt (the garrison row is the garrison hero's army)
    const { state, town } = testTown(["dwelling1"]);
    const hero = addHero(state, { x: town.x, y: town.y, army: [{ creature: "militia", count: 1 }] });
    town.garrisonHeroId = hero.id;
    expect(recruit(state, cmd(town.id, 1, 2)).ok).toBe(true);
    expect(hero.army).toEqual([
      { creature: "militia", count: 1 },
      { creature: testCreature(1), count: 2 },
    ]);
    expect(town.garrison).toEqual([]);
  });

  it("the upgraded dwelling hires the base creature alone, from the one stock of the tier", () => {
    // brief: docs/mechanics/creature-growth-paths.md (hiring)
    const { state, town } = testTown(["dwelling1", "dwelling1Upgrade1"]);
    expect(town.available[0]).toBe(14);
    expectRefused(state, cmd(town.id, 1, 4, { upgraded: true }), "rule");
    expect(recruit(state, cmd(town.id, 1, 14)).ok).toBe(true);
    expect(town.available[0]).toBe(0);
    expect(town.garrison).toEqual([{ creature: testCreature(1), count: 14 }]);
    expectRefused(state, cmd(town.id, 1, 1), "rule");
  });

  it("refuses more than the stock, too little gold, a full destination, a missing upgraded dwelling, an absent visiting hero, count 0", () => {
    // brief: docs/mechanics/creature-growth.md#tests (refusals, state unchanged); MAX_ARMY_SLOTS 7
    const stock = testTown(["dwelling2"]);
    expect(stock.town.available[1]).toBe(8);
    expectRefused(stock.state, cmd(stock.town.id, 2, 9), "rule");

    const poor = testTown(["dwelling1"], 499);
    expectRefused(poor.state, cmd(poor.town.id, 1, 5), "resources");

    const full = testTown(["dwelling1"]);
    full.town.garrison = [2, 3, 4, 5, 6, 7].map((t) => ({ creature: testCreature(t as Tier), count: 1 })).concat([{ creature: "militia", count: 1 }]);
    expectRefused(full.state, cmd(full.town.id, 1, 1), "rule");

    const noUpgrade = testTown(["dwelling1"]);
    expectRefused(noUpgrade.state, cmd(noUpgrade.town.id, 1, 1, { upgraded: true }), "rule");

    const away = testTown(["dwelling1"]);
    expectRefused(away.state, cmd(away.town.id, 1, 1, { to: "visiting" }), "rule");
    const heroId = visit(away.state, away.town);
    away.state.heroes.find((h) => h.id === heroId)!.x += 1; // one tile away from the entrance
    expectRefused(away.state, cmd(away.town.id, 1, 1, { to: "visiting" }), "rule");

    const zero = testTown(["dwelling1"]);
    expectRefused(zero.state, cmd(zero.town.id, 1, 0), "invalid");
    expectRefused(zero.state, cmd(zero.town.id, 8 as Tier, 1), "invalid");
    expectRefused(zero.state, cmd(999, 1, 1), "invalid");
    // Without the basic dwelling of the tier.
    expectRefused(zero.state, cmd(zero.town.id, 3, 1), "rule");
  });

  it("a full army still takes creatures that merge into one of its stacks", () => {
    // brief: docs/mechanics/creature-growth.md#tests (merge into a full army)
    const { state, town } = testTown(["dwelling1"]);
    town.garrison = [1, 2, 3, 4, 5, 6, 7].map((t) => ({ creature: testCreature(t as Tier), count: 1 }));
    expect(recruit(state, cmd(town.id, 1, 6)).ok).toBe(true);
    expect(town.garrison[0]).toEqual({ creature: testCreature(1), count: 7 });
    expect(town.garrison).toHaveLength(7);
  });
});

describe("hiring into a chosen place", () => {
  const start = (army: ArmySlot[]) => {
    const { state, town } = testTown(["dwelling1"]);
    town.garrison = army;
    return { state, town, hire: (toSlot: number) => recruit(state, { ...cmd(town.id, 1, 2), toSlot }) };
  };
  it("a free place gives a stack of their own beside the first of their kind, a stack of the kind takes them", () => {
    const base = testCreature(1);
    const { town, hire } = start([{ creature: base, count: 3, exp: 20 }]);
    expect(hire(1).ok).toBe(true);
    expect(town.garrison).toEqual([{ creature: base, count: 3, exp: 20 }, { creature: base, count: 2 }]);
    expect(hire(1).ok).toBe(true);
    expect(town.garrison).toEqual([{ creature: base, count: 3, exp: 20 }, { creature: base, count: 4 }]);
  });

  it("refuses the place of another creature, a free place of a full army and what is no place, and changes nothing", () => {
    const other = testCreature(2);
    for (const [army, toSlot] of [[[{ creature: other, count: 1 }], 0], [Array.from({ length: 7 }, () => ({ creature: other, count: 1 })), 6], [[], 7], [[], -1], [[], 0.5]] as [ArmySlot[], number][]) {
      const { state, hire } = start(army);
      const before = structuredClone(state);
      expect(hire(toSlot), `place ${toSlot}`).toMatchObject({ ok: false });
      expect(state).toEqual(before);
    }
  });
});
